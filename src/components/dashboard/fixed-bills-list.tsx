"use client";

import React from "react";
import { CheckCircle2, Clock } from "lucide-react";
import { useDashboard } from "@/components/dashboard/dashboard-context";

export interface FixedBillItem {
  id: string;
  name: string;
  icon: string;
  totalBudget: number;
  dueDay: number | null;
  isPaid: boolean;
  paidByName: string | null;
  storageAccountName: string;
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
  const { openNewExpense } = useDashboard();

  const handlePayBill = (bill: FixedBillItem) => {
    if (bill.isPaid || bill.isClosed) return;
    openNewExpense({
      mode: "expense",
      monthlyBucketId: bill.id,
      amount: bill.totalBudget,
      description: bill.name,
      month,
      year,
    });
  };

  return (
    <section className="space-y-2.5">
      <h2 className="text-sm font-bold text-foreground px-1">
        Contas Fixas do Mês
      </h2>

      <div className="rounded-2xl border border-border bg-card divide-y divide-border/60 shadow-sm overflow-hidden">
        {bills.length === 0 ? (
          <p className="p-4 text-center text-xs text-muted-foreground">
            Nenhuma conta fixa cadastrada.
          </p>
        ) : (
          bills.map((bill) => (
            <div
              key={bill.id}
              className="flex items-center justify-between gap-3 p-3.5"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted text-lg">
                  {bill.icon}
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-foreground truncate">
                    {bill.name}
                  </p>
                  <p className="text-[11px] text-muted-foreground truncate">
                    📍 {bill.storageAccountName}
                    {bill.dueDay && !bill.isPaid
                      ? ` · Vence dia ${bill.dueDay}`
                      : ""}
                  </p>
                </div>
              </div>

              <div className="flex flex-col items-end gap-1 shrink-0">
                <p className="text-sm font-bold tabular-nums text-foreground">
                  {formatBRL(bill.totalBudget)}
                </p>
                {bill.isPaid ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-950/70 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="h-3 w-3" />
                    PAGO{bill.paidByName ? ` · ${bill.paidByName}` : ""}
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={bill.isClosed}
                    onClick={() => handlePayBill(bill)}
                    className="inline-flex items-center gap-1 rounded-full border border-emerald-600 dark:border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-600 hover:text-white active:scale-95 transition disabled:opacity-50"
                  >
                    <Clock className="h-3 w-3" />
                    Dar baixa
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
