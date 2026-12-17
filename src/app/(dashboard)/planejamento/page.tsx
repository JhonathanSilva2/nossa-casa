import React from "react";
import { requireHouseholdSession } from "@/lib/auth-session";
import {
  getDashboardMonthData,
  getHouseholdShellData,
} from "@/services/dashboard.service";
import { PlanningClient } from "@/components/planning/planning-client";

export default async function PlanejamentoPage() {
  const now = new Date();
  const month = now.getMonth() + 1;
  const year = now.getFullYear();

  const session = await requireHouseholdSession();
  const [shell, data] = await Promise.all([
    getHouseholdShellData(session.householdId),
    getDashboardMonthData(session.householdId, month, year),
  ]);

  return (
    <main className="px-4 pt-5 space-y-4">
      <header>
        <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
          Orçamento
        </p>
        <h1 className="text-lg font-bold text-foreground">Planejamento</h1>
      </header>

      <PlanningClient
        month={month}
        year={year}
        summary={data.summary}
        incomes={data.incomes}
        bucketRules={shell.allBucketRules}
        accounts={shell.accounts}
      />
    </main>
  );
}
