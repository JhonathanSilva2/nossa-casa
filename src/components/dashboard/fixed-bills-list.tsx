"use client";

import React, { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RolloverPolicy } from "@prisma/client";
import { CheckCircle2, PlusCircle, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Checkbox } from "@/components/ui/checkbox";
import { useDashboard } from "@/components/dashboard/dashboard-context";
import {
  removeMonthlyBucketAction,
  toggleFixedBillPaidAction,
} from "@/actions/bucket.actions";

export interface FixedBillItem {
  id: string;
  name: string;
  icon: string;
  allocatedAmount: number;
  totalBudget: number;
  dueDay: number | null;
  isPaid: boolean;
  paidByName: string | null;
  storageAccountName: string;
  rolloverPolicy: RolloverPolicy;
  isClosed: boolean;
}

function formatBRL(v: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(v);
}

export function FixedBillsList({
  bills,
  month,
  year,
}: {
  bills: FixedBillItem[];
  month: number;
  year: number;
}) {
  const router = useRouter();
  const { openNewExpense } = useDashboard();
  const [isPending, startTransition] = useTransition();
  const [optimisticPaid, setOptimisticPaid] = useState<Record<string, boolean>>(
    {}
  );
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);

  const handleToggleCheck = (bill: FixedBillItem, nextPaid: boolean) => {
    if (bill.isClosed) return;
    setOptimisticPaid((prev) => ({ ...prev, [bill.id]: nextPaid }));

    startTransition(async () => {
      try {
        await toggleFixedBillPaidAction({
          monthlyBucketId: bill.id,
          isPaid: nextPaid,
        });
        const isBucketDeposit =
          bill.rolloverPolicy === RolloverPolicy.ACCUMULATE;
        toast.success(
          nextPaid
            ? isBucketDeposit
              ? `${bill.name} confirmado na caixinha!`
              : `${bill.name} marcado como pago!`
            : `${bill.name} desmarcado.`
        );
        router.refresh();
      } catch (err) {
        setOptimisticPaid((prev) => ({ ...prev, [bill.id]: bill.isPaid }));
        toast.error(
          err instanceof Error ? err.message : "Erro ao atualizar status."
        );
      }
    });
  };

  const handleLaunchExpense = (bill: FixedBillItem) => {
    if (bill.isClosed) return;
    openNewExpense({
      mode: "expense",
      monthlyBucketId: bill.id,
      amount: bill.allocatedAmount,
      description: bill.name,
      month,
      year,
    });
  };

  const handleRemoveFromMonth = (id: string, name: string) => {
    startTransition(async () => {
      try {
        await removeMonthlyBucketAction(id);
        toast.success(`${name} removido apenas deste mês.`);
        setConfirmRemoveId(null);
        router.refresh();
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : "Erro ao remover conta do mês."
        );
      }
    });
  };

  const paidCount = bills.filter(
    (b) => optimisticPaid[b.id] ?? b.isPaid
  ).length;

  return (
    <section className="space-y-2.5">
      <div className="flex items-center justify-between px-1">
        <h2 className="text-sm font-bold text-foreground">
          Checklist — Contas & Depósitos do Mês
        </h2>
        <span className="text-[11px] font-semibold tabular-nums text-muted-foreground">
          {paidCount}/{bills.length} confirmadas
        </span>
      </div>

      <div className="rounded-2xl border border-border bg-card divide-y divide-border/60 shadow-sm overflow-hidden">
        {bills.length === 0 ? (
          <p className="p-4 text-center text-xs text-muted-foreground">
            Nenhuma conta fixa neste mês.
          </p>
        ) : (
          bills.map((bill) => {
            const isChecked = optimisticPaid[bill.id] ?? bill.isPaid;
            const isCaixinha =
              bill.rolloverPolicy === RolloverPolicy.ACCUMULATE;

            return (
              <div key={bill.id} className="p-3 space-y-2">
                <div className="flex items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Checkbox
                      disabled={bill.isClosed || isPending}
                      checked={isChecked}
                      onCheckedChange={(checked) =>
                        handleToggleCheck(bill, Boolean(checked))
                      }
                      aria-label={`Confirmar ${bill.name}`}
                      className="h-5 w-5"
                    />
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-muted text-base">
                      {bill.icon}
                    </span>
                    <div className="min-w-0">
                      <p
                        className={`text-sm font-semibold truncate ${
                          isChecked
                            ? "text-muted-foreground line-through"
                            : "text-foreground"
                        }`}
                      >
                        {bill.name}
                      </p>
                      <p className="text-[11px] text-muted-foreground truncate">
                        {isCaixinha ? "📦 Caixinha" : "📄 Conta"}
                        {bill.dueDay ? ` · Dia ${bill.dueDay}` : ""}
                        {isChecked && (
                          <span className="ml-1.5 text-emerald-600 dark:text-emerald-400 font-semibold">
                            · {isCaixinha ? "Na caixinha" : "Pago"}
                          </span>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <div className="text-right mr-1">
                      <p className="text-sm font-bold tabular-nums text-foreground">
                        {formatBRL(bill.allocatedAmount)}
                      </p>
                      {isChecked && (
                        <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                          <CheckCircle2 className="h-3 w-3" />
                          OK
                        </span>
                      )}
                    </div>

                    {!bill.isClosed && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleLaunchExpense(bill)}
                          title="Lançar gasto neste balde"
                          className="rounded-lg p-1.5 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 transition"
                        >
                          <PlusCircle className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmRemoveId(
                              confirmRemoveId === bill.id ? null : bill.id
                            )
                          }
                          title="Remover conta deste mês"
                          className="rounded-lg p-1.5 text-muted-foreground hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-red-600 dark:hover:text-red-400 transition"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {confirmRemoveId === bill.id && (
                  <div className="flex items-center justify-between gap-2 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 px-3 py-2 text-xs">
                    <span className="text-red-800 dark:text-red-300">
                      Remover <strong>{bill.name}</strong> só deste mês?
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setConfirmRemoveId(null)}
                        className="rounded-md px-2 py-1 text-muted-foreground hover:bg-muted"
                      >
                        Não
                      </button>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() =>
                          handleRemoveFromMonth(bill.id, bill.name)
                        }
                        className="rounded-md bg-red-600 px-2.5 py-1 font-semibold text-white hover:bg-red-700"
                      >
                        Remover
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
