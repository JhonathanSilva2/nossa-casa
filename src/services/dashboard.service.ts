import { cache } from "react";
import { ExpenseStatus, IncomeStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { centsToNumber, toCents } from "@/lib/money";
import {
  calculateBucketBalance,
  ensureMonthlySnapshot,
} from "@/services/bucket.service";

/**
 * Dados leves do shell global (Household, Users, Accounts, PaymentMethods, BucketRules).
 * Evita joins redundantes em StorageAccount resolvendo os nomes em memória via Map.
 */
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
        select: { id: true, name: true, ownerName: true },
      }),
      prisma.paymentMethod.findMany({
        where: { householdId },
        orderBy: { name: "asc" },
        select: {
          id: true,
          name: true,
          type: true,
          closingDay: true,
          dueDay: true,
          linkedAccountId: true,
        },
      }),
      prisma.bucketRule.findMany({
        where: { householdId },
        orderBy: [{ isActive: "desc" }, { categoryType: "asc" }, { name: "asc" }],
        select: {
          id: true,
          name: true,
          icon: true,
          categoryType: true,
          defaultAmount: true,
          dueDay: true,
          rolloverPolicy: true,
          isEmergencyFund: true,
          isActive: true,
          storageAccountId: true,
        },
      }),
    ]);

  const accountNameById = new Map(accounts.map((a) => [a.id, a.name]));

  const allBucketRules = bucketRules.map((r) => ({
    id: r.id,
    name: r.name,
    icon: r.icon,
    categoryType: r.categoryType,
    defaultAmount: centsToNumber(toCents(r.defaultAmount)),
    dueDay: r.dueDay,
    rolloverPolicy: r.rolloverPolicy,
    isEmergencyFund: r.isEmergencyFund,
    isActive: r.isActive,
    storageAccountId: r.storageAccountId,
    storageAccountName: accountNameById.get(r.storageAccountId) ?? "",
  }));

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
      linkedAccountName: pm.linkedAccountId
        ? accountNameById.get(pm.linkedAccountId) ?? null
        : null,
    })),
    bucketRules: allBucketRules.filter((r) => r.isActive),
    allBucketRules,
  };
});

/**
 * Consulta ultra-leve usada apenas pelo Layout global para popular a NewExpenseDrawer
 * sem disparar queries de Income, ChecklistItem ou Expense em rotas como /config.
 */
export const getQuickBucketOptions = cache(
  async (householdId: string, month: number, year: number) => {
    const [shell, buckets] = await Promise.all([
      getHouseholdShellData(householdId),
      prisma.monthlyBucket.findMany({
        where: { householdId, month, year },
        select: {
          id: true,
          bucketRuleId: true,
          name: true,
          icon: true,
          allocatedAmount: true,
          carriedOver: true,
          isClosed: true,
          storageAccountId: true,
        },
        orderBy: [{ categoryType: "asc" }, { name: "asc" }],
      }),
    ]);

    const accountNameById = new Map(shell.accounts.map((a) => [a.id, a.name]));

    return buckets.map((b) => ({
      id: b.id,
      bucketRuleId: b.bucketRuleId,
      name: b.name,
      icon: b.icon,
      remaining: centsToNumber(
        toCents(b.allocatedAmount) + toCents(b.carriedOver)
      ),
      storageAccountName: accountNameById.get(b.storageAccountId) ?? "",
      isClosed: b.isClosed,
    }));
  }
);

export const getDashboardMonthData = cache(
  async (householdId: string, month: number, year: number) => {
    const bucketInclude = {
      expenses: {
        select: {
          amount: true,
          status: true,
          paidByUser: { select: { id: true, name: true } },
        },
        orderBy: { date: "desc" as const },
      },
    };

    const [shell, initialBuckets, incomes, checklistItems] = await Promise.all([
      getHouseholdShellData(householdId),
      prisma.monthlyBucket.findMany({
        where: { householdId, month, year },
        include: bucketInclude,
        orderBy: [{ categoryType: "asc" }, { dueDay: "asc" }, { name: "asc" }],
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
    ]);

    let buckets = initialBuckets;
    if (buckets.length < shell.bucketRules.length) {
      await ensureMonthlySnapshot(householdId, month, year);
      buckets = await prisma.monthlyBucket.findMany({
        where: { householdId, month, year },
        include: bucketInclude,
        orderBy: [{ categoryType: "asc" }, { dueDay: "asc" }, { name: "asc" }],
      });
    }

    // Se o mês ainda não possui receitas, copia automaticamente as receitas recorrentes do mês anterior mais recente
    let resolvedIncomes = incomes;
    if (resolvedIncomes.length === 0) {
      const targetKey = year * 12 + month;
      const previousRecurring = await prisma.income.findMany({
        where: { householdId, isRecurring: true },
        orderBy: [{ year: "desc" }, { month: "desc" }],
      });

      const priorOnes = previousRecurring.filter(
        (i) => i.year * 12 + i.month < targetKey
      );

      if (priorOnes.length > 0) {
        const latestYear = priorOnes[0].year;
        const latestMonth = priorOnes[0].month;
        const toCopy = priorOnes.filter(
          (i) => i.year === latestYear && i.month === latestMonth
        );

        await prisma.income.createMany({
          data: toCopy.map((i) => ({
            description: i.description,
            amount: i.amount,
            status: IncomeStatus.EXPECTED,
            isRecurring: true,
            expectedDay: i.expectedDay,
            month,
            year,
            userId: i.userId,
            householdId,
          })),
        });

        resolvedIncomes = await prisma.income.findMany({
          where: { householdId, month, year },
          include: { user: { select: { id: true, name: true } } },
          orderBy: [{ status: "asc" }, { expectedDay: "asc" }],
        });
      }
    }

    const accountNameById = new Map(shell.accounts.map((a) => [a.id, a.name]));
    const emergencyRuleIds = new Set(
      shell.bucketRules.filter((r) => r.isEmergencyFund).map((r) => r.id)
    );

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
        isPaid:
          b.isPaid ||
          (b.categoryType === "FIXED_BILL" &&
            balance.spentCents >= balance.totalBudgetCents &&
            balance.totalBudgetCents > 0),
        paidByName: latestConfirmed?.paidByUser.name ?? null,
        rolloverPolicy: b.rolloverPolicy,
        isClosed: b.isClosed,
        isEmergencyFund: emergencyRuleIds.has(b.bucketRuleId),
        storageAccountId: b.storageAccountId,
        storageAccountName: accountNameById.get(b.storageAccountId) ?? "",
      };
    });

    const confirmedIncomeCents = resolvedIncomes
      .filter((i) => i.status === IncomeStatus.CONFIRMED)
      .reduce((acc, i) => acc + toCents(i.amount), 0);

    const totalIncomeCents = resolvedIncomes.reduce(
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
      incomes: resolvedIncomes.map((i) => ({
        id: i.id,
        description: i.description,
        amount: centsToNumber(toCents(i.amount)),
        status: i.status,
        isRecurring: i.isRecurring,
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
  }
);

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
