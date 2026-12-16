import React from "react";
import { requireHouseholdSession } from "@/lib/auth-session";
import {
  getDashboardMonthData,
  getHouseholdShellData,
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

  const [shell, initialMonthData] = await Promise.all([
    getHouseholdShellData(session.householdId),
    getDashboardMonthData(session.householdId, currentMonth, currentYear),
  ]);

  const initialBuckets = initialMonthData.buckets.map((b) => ({
    id: b.id,
    bucketRuleId: b.bucketRuleId,
    name: b.name,
    icon: b.icon,
    remaining: b.remaining,
    storageAccountName: b.storageAccountName,
    isClosed: b.isClosed,
  }));

  return (
    <DashboardProvider
      initialMonth={currentMonth}
      initialYear={currentYear}
      initialBuckets={initialBuckets}
    >
      <div className="mx-auto min-h-screen max-w-md bg-[#FAF9F6] pb-24">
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
