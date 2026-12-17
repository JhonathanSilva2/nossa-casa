import React from "react";
import { requireHouseholdSession } from "@/lib/auth-session";
import {
  getHouseholdShellData,
  getQuickBucketOptions,
} from "@/services/dashboard.service";
import { DashboardProvider } from "@/components/dashboard/dashboard-context";
import { BottomNav } from "@/components/dashboard/bottom-nav";
import { NewExpenseDrawer } from "@/components/forms/new-expense-drawer";
import { ReallocateDrawer } from "@/components/forms/reallocate-drawer";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireHouseholdSession();
  const now = new Date();
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();

  const [shell, initialBuckets] = await Promise.all([
    getHouseholdShellData(session.householdId),
    getQuickBucketOptions(session.householdId, currentMonth, currentYear),
  ]);

  return (
    <DashboardProvider
      initialMonth={currentMonth}
      initialYear={currentYear}
      initialBuckets={initialBuckets}
    >
      <div className="mx-auto min-h-screen max-w-md bg-[#FAF9F6] dark:bg-stone-950 pb-24">
        {children}
      </div>

      <BottomNav householdId={session.householdId} />

      <NewExpenseDrawer
        users={shell.users}
        paymentMethods={shell.paymentMethods}
        bucketRules={shell.bucketRules}
        currentUserId={session.userId}
      />

      <ReallocateDrawer />
    </DashboardProvider>
  );
}
