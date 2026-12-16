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

  return (
    <section className="space-y-2.5">
      <h2 className="text-sm font-bold text-stone-800 px-1">
        Contas Fixas do Mês
      </h2>

      <div className="rounded-2xl border border-stone-200/80 bg-white divide-y divide-stone-100 shadow-sm overflow-hidden">
        {bills.length === 0 ? (
          <p className="p-4 text-center text-xs text-stone-500">
            Nenhuma conta fixa cadastrada.
          </p>
        ) : (
          bills.map((bill) => (
            <button
              key={bill.id}
              type="button"
              disabled={bill.isClosed}
              onClick={() => {
                if (!bill.isPaid && !bill.isClosed) {
                  openNewExpense({
                    mode: "expense",
                    monthlyBucketId: bill.id,
                    amount: bill.totalBudget,
                    description: bill.name,
                    month,
                    year,
                  });
                }
              }}
              className="w-full flex items-center justify-between gap-3 p-3.5 text-left hover:bg-stone-50/80 active:bg-stone-100/60 transition disabled:opacity-60"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-lg">
                  {bill.icon}
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-stone-800 truncate">
                    {bill.name}
                  </p>
                  <p className="text-[11px] text-stone-500 truncate">
                    📍 {bill.storageAccountName}
                  </p>
                </div>
              </div>

              <div className="text-right shrink-0">
                <p className="text-sm font-bold tabular-nums text-stone-900">
                  {formatBRL(bill.totalBudget)}
                </p>
                {bill.isPaid ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                    <CheckCircle2 className="h-3 w-3" />
                    PAGO{bill.paidByName ? ` por ${bill.paidByName}` : ""}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700">
                    <Clock className="h-3 w-3" />
                    {bill.dueDay ? `Vence dia ${bill.dueDay}` : "Pendente"}
                  </span>
                )}
              </div>
            </button>
          ))
        )}
      </div>
    </section>
  );
}
