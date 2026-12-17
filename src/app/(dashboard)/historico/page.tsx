import React from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { requireHouseholdSession } from "@/lib/auth-session";
import {
  getDashboardMonthData,
  getHouseholdShellData,
  getMonthExpensesHistory,
} from "@/services/dashboard.service";
import { addMonths } from "@/lib/money";
import { HistoryClient } from "@/components/history/history-client";

const MONTH_NAMES = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

export default async function HistoricoPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; year?: string }>;
}) {
  const params = await searchParams;
  const now = new Date();
  const month = Number(params.month) || now.getMonth() + 1;
  const year = Number(params.year) || now.getFullYear();

  const session = await requireHouseholdSession();
  const [shell, monthData, expenses] = await Promise.all([
    getHouseholdShellData(session.householdId),
    getDashboardMonthData(session.householdId, month, year),
    getMonthExpensesHistory(session.householdId, month, year),
  ]);

  const prev = addMonths(month, year, -1);
  const next = addMonths(month, year, 1);

  return (
    <main className="px-4 pt-5 space-y-4">
      <header className="flex items-center justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
            Extrato
          </p>
          <h1 className="text-lg font-bold text-foreground">Histórico</h1>
        </div>
        <div className="flex items-center gap-1 rounded-full border border-border bg-card px-2 py-1 text-xs font-semibold text-foreground/90">
          <Link href={`/historico?month=${prev.month}&year=${prev.year}`}>
            <ChevronLeft className="h-4 w-4" />
          </Link>
          <span className="px-1">
            {MONTH_NAMES[month - 1]} {year}
          </span>
          <Link href={`/historico?month=${next.month}&year=${next.year}`}>
            <ChevronRight className="h-4 w-4" />
          </Link>
        </div>
      </header>

      <HistoryClient
        expenses={expenses}
        users={shell.users}
        paymentMethods={shell.paymentMethods.map((pm) => ({
          id: pm.id,
          name: pm.name,
        }))}
        buckets={monthData.buckets
          .filter((b) => !b.isClosed)
          .map((b) => ({
            id: b.id,
            name: b.name,
            icon: b.icon,
          }))}
      />
    </main>
  );
}
