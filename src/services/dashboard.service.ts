import { cache } from "react";
import { ExpenseStatus, IncomeStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { centsToNumber, toCents } from "@/lib/money";
import {
  calculateBucketBalance,
  ensureMonthlySnapshot,
} from "@/services/bucket.service";

export const getHouseholdShellData = cache(async (householdId: string) => {
  const [household, users, accounts, paymentMethods, bucketRules] =
    await Promise.all([
      prisma.household.findUnique({
        where: { id: householdId },
        select: { id: true, name: true, inviteCode: true },
      }),
      prisma.user.findMany({
        where: { householdId },
        orderBy: { name: "asc" },
        select: { id: true, name: true, email: true, avatarUrl: true },
      }),
      prisma.storageAccount.findMany({
        where: { householdId },
        orderBy: { name: "asc" },
      }),
      prisma.paymentMethod.findMany({
        where: { householdId },
        include: { linkedAccount: true },
        orderBy: { name: "asc" },
      }),
      prisma.bucketRule.findMany({
        where: { householdId, isActive: true },
        include: { storageAccount: true },
        orderBy: [{ categoryType: "asc" }, { name: "asc" }],
      }),
    ]);

  return {
    household,
    users,
    accounts,
    paymentMethods: paymentMethods.map((pm) => ({
      id: pm.id,
      name: pm.name,
      type: pm.type,
      closingDay: pm.closingDay,
      dueDay: pm.dueDay,
      linkedAccountId: pm.linkedAccountId,
      linkedAccountName: pm.linkedAccount?.name ?? null,
    })),
    bucketRules: bucketRules.map((r) => ({
      id: r.id,
      name: r.name,
      icon: r.icon,
      categoryType: r.categoryType,
      defaultAmount: centsToNumber(toCents(r.defaultAmount)),
      dueDay: r.dueDay,
      rolloverPolicy: r.rolloverPolicy,
      isEmergencyFund: r.isEmergencyFund,
      storageAccountId: r.storageAccountId,
      storageAccountName: r.storageAccount.name,
    })),
  };
});

export const getDashboardMonthData = cache(
  async (householdId: string, month: number, year: number) => {
    const bucketInclude = {
      storageAccount: true,
      bucketRule: true,
      expenses: {
        include: {
          paidByUser: { select: { id: true, name: true } },
        },
        orderBy: { date: "desc" as const },
      },
    };

    const [initialBuckets, incomes, checklistItems, activeRuleCount] =
      await Promise.all([
        prisma.monthlyBucket.findMany({
          where: { householdId, month, year },
          include: bucketInclude,
          orderBy: [
            { categoryType: "asc" },
            { dueDay: "asc" },
            { name: "asc" },
          ],
        }),
        prisma.income.findMany({
          where: { householdId, month, year },
          include: { user: { select: { id: true, name: true } } },
          orderBy: [{ status: "asc" }, { expectedDay: "asc" }],
        }),
        prisma.checklistItem.findMany({
          where: { householdId, month, year },
          orderBy: [{ isCompleted: "asc" }, { createdAt: "desc" }],
        }),
        prisma.bucketRule.count({
          where: { householdId, isActive: true },
        }),
      ]);

    let buckets = initialBuckets;
    if (buckets.length < activeRuleCount) {
      await ensureMonthlySnapshot(householdId, month, year);
      buckets = await prisma.monthlyBucket.findMany({
        where: { householdId, month, year },
        include: bucketInclude,
        orderBy: [{ categoryType: "asc" }, { dueDay: "asc" }, { name: "asc" }],
      });
    }

  let totalBudgetCents = 0;
  let totalSpentCents = 0;

  const formattedBuckets = buckets.map((b) => {
    const balance = calculateBucketBalance(
      b.allocatedAmount,
      b.carriedOver,
      b.expenses
    );
    totalBudgetCents += balance.totalBudgetCents;
    totalSpentCents += balance.spentCents;

    const latestConfirmed = b.expenses.find(
      (e) => e.status === ExpenseStatus.CONFIRMED
    );

    return {
      id: b.id,
      bucketRuleId: b.bucketRuleId,
      month: b.month,
      year: b.year,
      name: b.name,
      icon: b.icon,
      categoryType: b.categoryType,
      allocatedAmount: centsToNumber(balance.allocatedCents),
      carriedOver: centsToNumber(balance.carriedOverCents),
      totalBudget: centsToNumber(balance.totalBudgetCents),
      spent: centsToNumber(balance.spentCents),
      remaining: centsToNumber(balance.remainingCents),
      usagePercent: balance.usagePercent,
      isWarning: balance.isWarning,
      isOverBudget: balance.isOverBudget,
      dueDay: b.dueDay,
      isPaid: b.isPaid || (b.categoryType === "FIXED_BILL" && balance.spentCents >= balance.totalBudgetCents && balance.totalBudgetCents > 0),
      paidByName: latestConfirmed?.paidByUser.name ?? null,
      rolloverPolicy: b.rolloverPolicy,
      isClosed: b.isClosed,
      isEmergencyFund: b.bucketRule.isEmergencyFund,
      storageAccountId: b.storageAccountId,
      storageAccountName: b.storageAccount.name,
    };
  });

  const confirmedIncomeCents = incomes
    .filter((i) => i.status === IncomeStatus.CONFIRMED)
    .reduce((acc, i) => acc + toCents(i.amount), 0);

  const totalIncomeCents = incomes.reduce(
    (acc, i) => acc + toCents(i.amount),
    0
  );

  return {
    month,
    year,
    summary: {
      availableToSpend: centsToNumber(totalBudgetCents - totalSpentCents),
      totalBudget: centsToNumber(totalBudgetCents),
      totalSpent: centsToNumber(totalSpentCents),
      confirmedIncome: centsToNumber(confirmedIncomeCents),
      totalIncome: centsToNumber(totalIncomeCents),
      freeToAllocate: centsToNumber(totalIncomeCents - totalBudgetCents),
    },
    buckets: formattedBuckets,
    incomes: incomes.map((i) => ({
      id: i.id,
      description: i.description,
      amount: centsToNumber(toCents(i.amount)),
      status: i.status,
      expectedDay: i.expectedDay,
      userId: i.userId,
      userName: i.user.name,
    })),
    checklistItems: checklistItems.map((c) => ({
      id: c.id,
      title: c.title,
      subtitle: c.subtitle,
      amount: centsToNumber(toCents(c.amount)),
      type: c.type,
      isCompleted: c.isCompleted,
    })),
  };
});

export async function getMonthExpensesHistory(
  householdId: string,
  month: number,
  year: number
) {
  const expenses = await prisma.expense.findMany({
    where: {
      householdId,
      monthlyBucket: { month, year },
    },
    include: {
      monthlyBucket: {
        select: { id: true, name: true, icon: true, isClosed: true },
      },
      paymentMethod: {
        select: { id: true, name: true, type: true },
      },
      paidByUser: {
        select: { id: true, name: true },
      },
    },
    orderBy: [{ date: "desc" }, { id: "desc" }],
  });

  return expenses.map((e) => ({
    id: e.id,
    description: e.description,
    amount: centsToNumber(toCents(e.amount)),
    status: e.status,
    date: e.date.toISOString(),
    installmentGroup: e.installmentGroup,
    installmentNumber: e.installmentNumber,
    totalInstallments: e.totalInstallments,
    bucketId: e.monthlyBucket.id,
    bucketName: e.monthlyBucket.name,
    bucketIcon: e.monthlyBucket.icon,
    isBucketClosed: e.monthlyBucket.isClosed,
    paymentMethodId: e.paymentMethod.id,
    paymentMethodName: e.paymentMethod.name,
    paymentMethodType: e.paymentMethod.type,
    paidByUserId: e.paidByUser.id,
    paidByUserName: e.paidByUser.name,
  }));
}
