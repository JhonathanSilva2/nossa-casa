import React from "react";
import { requireHouseholdSession } from "@/lib/auth-session";
import { getHouseholdShellData } from "@/services/dashboard.service";
import { ConfigClient } from "@/components/config/config-client";

export default async function ConfigPage() {
  const now = new Date();
  const month = now.getMonth() + 1;
  const year = now.getFullYear();

  const session = await requireHouseholdSession();
  const shell = await getHouseholdShellData(session.householdId);

  return (
    <main className="px-4 pt-5 space-y-4">
      <header>
        <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
          Ajustes
        </p>
        <h1 className="text-lg font-bold text-foreground">Configurações</h1>
      </header>

      <ConfigClient
        month={month}
        year={year}
        household={shell.household}
        users={shell.users}
        accounts={shell.accounts}
        paymentMethods={shell.paymentMethods}
      />
    </main>
  );
}
