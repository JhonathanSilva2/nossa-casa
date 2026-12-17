"use client";

import React, { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import {
  deleteExpenseAction,
  updateExpenseAction,
} from "@/actions/expense.actions";

export interface HistoryExpenseItem {
  id: string;
  description: string;
  amount: number;
  date: string;
  installmentGroup: string | null;
  installmentNumber: number | null;
  totalInstallments: number | null;
  bucketId: string;
  bucketName: string;
  bucketIcon: string;
  isBucketClosed: boolean;
  paymentMethodId: string;
  paymentMethodName: string;
  paidByUserId: string;
  paidByUserName: string;
}

function formatBRL(v: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(v);
}

function formatDateGroup(iso: string) {
  const d = new Date(iso);
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "short",
  }).format(d);
}

function toDateInputValue(iso: string) {
  const d = new Date(iso);
  return d.toISOString().slice(0, 10);
}

export function HistoryClient({
  expenses,
  users,
  paymentMethods,
  buckets,
}: {
  expenses: HistoryExpenseItem[];
  users: Array<{ id: string; name: string }>;
  paymentMethods: Array<{ id: string; name: string }>;
  buckets: Array<{ id: string; name: string; icon: string }>;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [selectedUser, setSelectedUser] = useState<string>("ALL");
  const [selectedBucket, setSelectedBucket] = useState<string>("ALL");
  const [confirmItem, setConfirmItem] = useState<HistoryExpenseItem | null>(
    null
  );

  // Estado da Drawer de Edição
  const [editingItem, setEditingItem] = useState<HistoryExpenseItem | null>(
    null
  );
  const [editDesc, setEditDesc] = useState("");
  const [editAmount, setEditAmount] = useState("");
  const [editDate, setEditDate] = useState("");
  const [editBucketId, setEditBucketId] = useState("");
  const [editPaymentId, setEditPaymentId] = useState("");
  const [editUserId, setEditUserId] = useState("");

  const openEdit = (item: HistoryExpenseItem) => {
    setEditingItem(item);
    setEditDesc(item.description);
    setEditAmount(item.amount.toFixed(2).replace(".", ","));
    setEditDate(toDateInputValue(item.date));
    setEditBucketId(item.bucketId);
    setEditPaymentId(item.paymentMethodId);
    setEditUserId(item.paidByUserId);
  };

  const uniqueBuckets = useMemo(() => {
    const map = new Map<string, { name: string; icon: string }>();
    for (const e of expenses) {
      map.set(e.bucketName, { name: e.bucketName, icon: e.bucketIcon });
    }
    return Array.from(map.values());
  }, [expenses]);

  const filtered = useMemo(() => {
    return expenses.filter((e) => {
      if (selectedUser !== "ALL" && e.paidByUserId !== selectedUser)
        return false;
      if (selectedBucket !== "ALL" && e.bucketName !== selectedBucket)
        return false;
      return true;
    });
  }, [expenses, selectedUser, selectedBucket]);

  const grouped = useMemo(() => {
    const map = new Map<string, HistoryExpenseItem[]>();
    for (const e of filtered) {
      const key = formatDateGroup(e.date);
      const list = map.get(key) ?? [];
      list.push(e);
      map.set(key, list);
    }
    return Array.from(map.entries());
  }, [filtered]);

  const handleDelete = (expenseId: string, deleteAllInstallments: boolean) => {
    startTransition(async () => {
      try {
        await deleteExpenseAction({ expenseId, deleteAllInstallments });
        toast.success(
          deleteAllInstallments
            ? "Todas as parcelas foram removidas!"
            : "Lançamento excluído!"
        );
        setConfirmItem(null);
        router.refresh();
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : "Erro ao excluir lançamento."
        );
      }
    });
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    const parsedAmount = Number(
      editAmount.replace(/[^\d.,]/g, "").replace(",", ".")
    );
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      toast.error("Informe um valor maior que zero.");
      return;
    }
    if (!editDesc.trim()) {
      toast.error("Informe uma descrição.");
      return;
    }

    startTransition(async () => {
      try {
        await updateExpenseAction({
          expenseId: editingItem.id,
          description: editDesc.trim(),
          amount: parsedAmount,
          date: new Date(`${editDate}T12:00:00`),
          monthlyBucketId: editBucketId,
          paymentMethodId: editPaymentId,
          paidByUserId: editUserId,
        });
        toast.success("Gasto atualizado com sucesso!");
        setEditingItem(null);
        router.refresh();
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : "Erro ao atualizar gasto."
        );
      }
    });
  };

  return (
    <div className="space-y-4">
      {/* Filtros horizontais */}
      <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <button
          type="button"
          onClick={() => {
            setSelectedUser("ALL");
            setSelectedBucket("ALL");
          }}
          className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold border ${
            selectedUser === "ALL" && selectedBucket === "ALL"
              ? "bg-emerald-600 text-white border-emerald-600"
              : "bg-card text-muted-foreground border-border"
          }`}
        >
          Todos
        </button>

        {users.map((u) => (
          <button
            key={u.id}
            type="button"
            onClick={() =>
              setSelectedUser(selectedUser === u.id ? "ALL" : u.id)
            }
            className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold border ${
              selectedUser === u.id
                ? "bg-emerald-600 text-white border-emerald-600"
                : "bg-card text-muted-foreground border-border"
            }`}
          >
            {u.name}
          </button>
        ))}

        {uniqueBuckets.map((b) => (
          <button
            key={b.name}
            type="button"
            onClick={() =>
              setSelectedBucket(selectedBucket === b.name ? "ALL" : b.name)
            }
            className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold border ${
              selectedBucket === b.name
                ? "bg-emerald-600 text-white border-emerald-600"
                : "bg-card text-muted-foreground border-border"
            }`}
          >
            {b.icon} {b.name}
          </button>
        ))}
      </div>

      {/* Lista agrupada por data */}
      {grouped.length === 0 ? (
        <div className="rounded-2xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
          Nenhum lançamento encontrado neste mês.
        </div>
      ) : (
        <div className="space-y-4">
          {grouped.map(([dateLabel, items]) => (
            <div key={dateLabel} className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground px-1">
                {dateLabel}
              </p>
              <div className="rounded-2xl border border-border bg-card divide-y divide-border/60 shadow-sm overflow-hidden">
                {items.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 p-3.5"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted text-lg">
                        {item.bucketIcon}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-foreground truncate">
                          {item.description}
                        </p>
                        <p className="text-[11px] text-muted-foreground truncate">
                          {item.bucketName} · {item.paymentMethodName} ·{" "}
                          {item.paidByUserName}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <span className="text-sm font-bold tabular-nums text-foreground mr-1">
                        {formatBRL(item.amount)}
                      </span>
                      {!item.isBucketClosed && (
                        <>
                          <button
                            type="button"
                            onClick={() => openEdit(item)}
                            aria-label="Editar lançamento"
                            className="rounded-lg p-1.5 text-muted-foreground hover:bg-emerald-50 dark:bg-emerald-950/50 hover:text-emerald-700 dark:text-emerald-400 transition"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmItem(item)}
                            aria-label="Excluir lançamento"
                            className="rounded-lg p-1.5 text-muted-foreground hover:bg-red-50 dark:bg-red-950/40 hover:text-red-600 transition"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Drawer de Edição de Gasto */}
      <Drawer
        open={Boolean(editingItem)}
        onOpenChange={(open) => {
          if (!open) setEditingItem(null);
        }}
      >
        <DrawerContent className="flex flex-col max-h-[88dvh] max-w-md mx-auto bg-card">
          <DrawerHeader className="shrink-0 pb-2">
            <DrawerTitle className="text-center text-base font-semibold">
              Editar Gasto
            </DrawerTitle>
          </DrawerHeader>

          <form
            onSubmit={handleSaveEdit}
            className="flex flex-col flex-1 min-h-0"
          >
            <div className="flex-1 overflow-y-auto px-4 pb-4 space-y-3">
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Descrição</Label>
                <Input
                  maxLength={160}
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Valor (R$)</Label>
                  <Input
                    inputMode="decimal"
                    value={editAmount}
                    onChange={(e) => setEditAmount(e.target.value)}
                    className="tabular-nums font-semibold"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Data</Label>
                  <Input
                    type="date"
                    value={editDate}
                    onChange={(e) => setEditDate(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Balde</Label>
                <select
                  value={editBucketId}
                  onChange={(e) => setEditBucketId(e.target.value)}
                  className="w-full h-10 rounded-md border border-border bg-muted px-2.5 text-sm"
                >
                  {buckets.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.icon} {b.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">
                    Meio de Pagamento
                  </Label>
                  <select
                    value={editPaymentId}
                    onChange={(e) => setEditPaymentId(e.target.value)}
                    className="w-full h-10 rounded-md border border-border bg-muted px-2 text-xs"
                  >
                    {paymentMethods.map((pm) => (
                      <option key={pm.id} value={pm.id}>
                        {pm.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Quem pagou?</Label>
                  <select
                    value={editUserId}
                    onChange={(e) => setEditUserId(e.target.value)}
                    className="w-full h-10 rounded-md border border-border bg-muted px-2 text-xs"
                  >
                    {users.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="shrink-0 border-t border-border/60 bg-card px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
              <Button
                type="submit"
                disabled={isPending}
                className="w-full h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
              >
                {isPending ? "Salvando..." : "Salvar Alterações"}
              </Button>
            </div>
          </form>
        </DrawerContent>
      </Drawer>

      {/* Confirmação de exclusão */}
      {confirmItem && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-card p-5 space-y-4 shadow-xl">
            <div>
              <h3 className="text-base font-bold text-foreground">
                Excluir lançamento?
              </h3>
              <p className="text-xs text-muted-foreground mt-1">
                {confirmItem.description} ({formatBRL(confirmItem.amount)}) — o
                saldo do balde e o checklist vinculado serão revertidos.
              </p>
            </div>

            <div className="space-y-2">
              <Button
                type="button"
                disabled={isPending}
                onClick={() => handleDelete(confirmItem.id, false)}
                variant="destructive"
                className="w-full"
              >
                {confirmItem.installmentGroup
                  ? "Apagar só esta parcela"
                  : "Confirmar exclusão"}
              </Button>

              {confirmItem.installmentGroup && (
                <Button
                  type="button"
                  disabled={isPending}
                  onClick={() => handleDelete(confirmItem.id, true)}
                  variant="outline"
                  className="w-full border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-400 hover:bg-red-50"
                >
                  Apagar todas as {confirmItem.totalInstallments} parcelas
                </Button>
              )}

              <Button
                type="button"
                variant="ghost"
                onClick={() => setConfirmItem(null)}
                className="w-full"
              >
                Cancelar
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
