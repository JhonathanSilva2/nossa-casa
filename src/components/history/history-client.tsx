"use client";

import React, { useMemo, useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { deleteExpenseAction } from "@/actions/expense.actions";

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

export function HistoryClient({
  expenses,
  users,
}: {
  expenses: HistoryExpenseItem[];
  users: Array<{ id: string; name: string }>;
}) {
  const [isPending, startTransition] = useTransition();
  const [selectedUser, setSelectedUser] = useState<string>("ALL");
  const [selectedBucket, setSelectedBucket] = useState<string>("ALL");
  const [confirmItem, setConfirmItem] = useState<HistoryExpenseItem | null>(
    null
  );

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
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : "Erro ao excluir lançamento."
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
              : "bg-white text-stone-600 border-stone-200"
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
                : "bg-white text-stone-600 border-stone-200"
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
                : "bg-white text-stone-600 border-stone-200"
            }`}
          >
            {b.icon} {b.name}
          </button>
        ))}
      </div>

      {/* Lista agrupada por data */}
      {grouped.length === 0 ? (
        <div className="rounded-2xl border border-stone-200 bg-white p-8 text-center text-sm text-stone-500">
          Nenhum lançamento encontrado neste mês.
        </div>
      ) : (
        <div className="space-y-4">
          {grouped.map(([dateLabel, items]) => (
            <div key={dateLabel} className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-stone-400 px-1">
                {dateLabel}
              </p>
              <div className="rounded-2xl border border-stone-200/80 bg-white divide-y divide-stone-100 shadow-sm overflow-hidden">
                {items.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 p-3.5"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-lg">
                        {item.bucketIcon}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-stone-800 truncate">
                          {item.description}
                        </p>
                        <p className="text-[11px] text-stone-500 truncate">
                          {item.paymentMethodName} · {item.paidByUserName}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-sm font-bold tabular-nums text-stone-900">
                        {formatBRL(item.amount)}
                      </span>
                      {!item.isBucketClosed && (
                        <button
                          type="button"
                          onClick={() => setConfirmItem(item)}
                          aria-label="Excluir lançamento"
                          className="rounded-lg p-1.5 text-stone-400 hover:bg-red-50 hover:text-red-600 transition"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Confirmação de exclusão */}
      {confirmItem && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 space-y-4 shadow-xl">
            <div>
              <h3 className="text-base font-bold text-stone-900">
                Excluir lançamento?
              </h3>
              <p className="text-xs text-stone-500 mt-1">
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
                  className="w-full border-red-200 text-red-700 hover:bg-red-50"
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
