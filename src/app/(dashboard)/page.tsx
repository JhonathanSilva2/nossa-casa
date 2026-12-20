import React from "react";
import Link from "next/link";
import { BucketCategory, RolloverPolicy } from "@prisma/client";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { requireHouseholdSession } from "@/lib/auth-session";
import {
  getDashboardMonthData,
  getHouseholdShellData,
} from "@/services/dashboard.service";
import { addMonths } from "@/lib/money";
import { ChecklistCard } from "@/components/dashboard/checklist-card";
import { BucketCarousel } from "@/components/dashboard/bucket-carousel";
import { FixedBillsList } from "@/components/dashboard/fixed-bills-list";
import { MonthSync } from "@/components/dashboard/month-sync";
import { ThemeToggle } from "@/components/theme-toggle";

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

function formatBRL(v: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(v);
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; year?: string }>;
}) {
  const params = await searchParams;
  const now = new Date();
  const month = Number(params.month) || now.getMonth() + 1;
  const year = Number(params.year) || now.getFullYear();

  const session = await requireHouseholdSession();
  const [shell, data] = await Promise.all([
    getHouseholdShellData(session.householdId),
    getDashboardMonthData(session.householdId, month, year),
  ]);

  const prev = addMonths(month, year, -1);
  const next = addMonths(month, year, 1);

  // Exibe todos os baldes variáveis + contas fixas que funcionam como caixinha acumulável (ex: Água, Gás e Luz, Seguro Moto)
  const variableBuckets = data.buckets.filter(
    (b) =>
      b.categoryType === BucketCategory.VARIABLE ||
      b.rolloverPolicy === RolloverPolicy.ACCUMULATE
  );
  // Todos os baldes com meta mensal > 0 aparecem no Checklist do Mês para lembrar de pagar/depositar
  const checklistBills = data.buckets.filter((b) => b.allocatedAmount > 0);
  const overBudgetBuckets = data.buckets.filter((b) => b.isOverBudget);

  return (
    <main className="px-4 pt-5 space-y-5">
      <MonthSync
        month={month}
        year={year}
        buckets={data.buckets.map((b) => ({
          id: b.id,
          bucketRuleId: b.bucketRuleId,
          name: b.name,
          icon: b.icon,
          remaining: b.remaining,
          storageAccountName: b.storageAccountName,
          isClosed: b.isClosed,
        }))}
      />

      {/* Cabeçalho */}
      <header className="flex items-center justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
            {shell.household?.name ?? "Nossa Casa"}
          </p>
          <div className="flex items-center gap-1.5 mt-0.5">
            <Link
              href={`/?month=${prev.month}&year=${prev.year}`}
              className="rounded-full p-1 text-muted-foreground hover:bg-muted"
              aria-label="Mês anterior"
            >
              <ChevronLeft className="h-4 w-4" />
            </Link>
            <h1 className="text-base font-bold text-foreground">
              {MONTH_NAMES[month - 1]} {year}
            </h1>
            <Link
              href={`/?month=${next.month}&year=${next.year}`}
              className="rounded-full p-1 text-muted-foreground hover:bg-muted"
              aria-label="Próximo mês"
            >
              <ChevronRight className="h-4 w-4" />
            </Link>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <ThemeToggle />
          <div className="flex -space-x-2">
            {shell.users.map((u) => (
              <div
                key={u.id}
                title={u.name}
                className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-background bg-emerald-100 dark:bg-emerald-950 text-xs font-bold text-emerald-800 dark:text-emerald-300"
              >
                {u.name.charAt(0).toUpperCase()}
              </div>
            ))}
          </div>
        </div>
      </header>

      {/* Card de Resumo do Mês */}
      <section className="rounded-2xl border border-amber-200/70 dark:border-emerald-800/40 bg-gradient-to-br from-amber-50/80 via-white to-orange-50/50 dark:from-emerald-950/60 dark:via-[#151A22] dark:to-teal-950/40 p-5 shadow-sm space-y-3">
        <div>
          <p className="text-xs font-medium text-muted-foreground">
            Disponível para gastar
          </p>
          <p
            className={`text-3xl font-extrabold tabular-nums tracking-tight mt-0.5 ${
              data.summary.availableToSpend < 0
                ? "text-red-600 dark:text-red-400"
                : "text-foreground"
            }`}
          >
            {formatBRL(data.summary.availableToSpend)}
          </p>
        </div>

        <div className="flex items-center gap-3 text-xs text-muted-foreground tabular-nums">
          <span>
            Orçado:{" "}
            <strong className="text-foreground">
              {formatBRL(data.summary.totalBudget)}
            </strong>
          </span>
          <span>·</span>
          <span>
            Gasto Real:{" "}
            <strong className="text-foreground">
              {formatBRL(data.summary.totalSpent)}
            </strong>
          </span>
        </div>

        <div className="inline-flex items-center rounded-full bg-card/90 border border-border px-3 py-1 text-[11px] font-medium text-muted-foreground tabular-nums">
          Receitas Confirmadas:{" "}
          <strong className="ml-1 text-emerald-600 dark:text-emerald-400">
            {formatBRL(data.summary.confirmedIncome)}
          </strong>{" "}
          / {formatBRL(data.summary.totalIncome)}
        </div>
      </section>

      {/* Bloco Dinâmico: Checklist de Conciliação & Estouro */}
      <ChecklistCard
        items={data.checklistItems}
        overBudgetBuckets={overBudgetBuckets}
      />

      {/* Carrossel Horizontal: Orçamentos Recorrentes */}
      <BucketCarousel buckets={variableBuckets} />

      {/* Lista: Checklist do Mês (Contas Fixas e Depósitos em Baldes) */}
      <FixedBillsList bills={checklistBills} month={month} year={year} />
    </main>
  );
}
