import {
  ChecklistType,
  ExpenseStatus,
  Prisma,
  PrismaClient,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { fromCents, toCents, DecimalLike, formatBRL } from "@/lib/money";
import {
  ReallocateBudgetInput,
  UpdateBucketRuleInput,
} from "@/lib/validators/bucket.validator";

export type PrismaDb = PrismaClient | Prisma.TransactionClient;

export interface BucketBalanceSummary {
  allocatedCents: number;
  carriedOverCents: number;
  totalBudgetCents: number;
  spentCents: number;
  remainingCents: number;
  usagePercent: number;
  isWarning: boolean;
  isOverBudget: boolean;
}

/**
 * Calcula o saldo disponível de um MonthlyBucket considerando apenas
 * despesas com status CONFIRMED (despesas DRAFT não descontam do saldo).
 */
export function calculateBucketBalance(
  allocatedAmount: DecimalLike,
  carriedOver: DecimalLike,
  expenses: Array<{ amount: DecimalLike; status: ExpenseStatus }>
): BucketBalanceSummary {
  const allocatedCents = toCents(allocatedAmount);
  const carriedOverCents = toCents(carriedOver);
  const totalBudgetCents = allocatedCents + carriedOverCents;

  const spentCents = expenses
    .filter((e) => e.status === ExpenseStatus.CONFIRMED)
    .reduce((acc, e) => acc + toCents(e.amount), 0);

  const remainingCents = totalBudgetCents - spentCents;

  const usagePercent =
    totalBudgetCents > 0
      ? Math.round((spentCents / totalBudgetCents) * 100)
      : spentCents > 0
        ? 100
        : 0;

  return {
    allocatedCents,
    carriedOverCents,
    totalBudgetCents,
    spentCents,
    remainingCents,
    usagePercent,
    isWarning: usagePercent >= 80 && remainingCents >= 0,
    isOverBudget: remainingCents < 0,
  };
}

/**
 * Garante que todas as BucketRules ativas da casa possuam um snapshot
 * MonthlyBucket instanciado para (month, year).
 */
export async function ensureMonthlySnapshot(
  householdId: string,
  month: number,
  year: number,
  db: PrismaDb = prisma
) {
  const activeRules = await db.bucketRule.findMany({
    where: { householdId, isActive: true },
  });

  const existing = await db.monthlyBucket.findMany({
    where: { householdId, month, year },
  });

  const existingRuleIds = new Set(existing.map((b) => b.bucketRuleId));
  const missingRules = activeRules.filter((r) => !existingRuleIds.has(r.id));

  if (missingRules.length === 0) {
    return existing;
  }

  await db.monthlyBucket.createMany({
    data: missingRules.map((rule) => ({
      month,
      year,
      name: rule.name,
      icon: rule.icon,
      categoryType: rule.categoryType,
      allocatedAmount: rule.defaultAmount,
      carriedOver: fromCents(0),
      dueDay: rule.dueDay,
      isPaid: false,
      rolloverPolicy: rule.rolloverPolicy,
      isClosed: false,
      storageAccountId: rule.storageAccountId,
      bucketRuleId: rule.id,
      householdId,
    })),
    skipDuplicates: true,
  });

  return db.monthlyBucket.findMany({
    where: { householdId, month, year },
  });
}

/**
 * Atualiza uma BucketRule e propaga as alterações apenas para snapshots
 * ABERTOS (isClosed = false) do mês atual em diante, preservando o histórico.
 */
export async function updateBucketRule(
  householdId: string,
  input: UpdateBucketRuleInput,
  db: PrismaClient = prisma
) {
  return db.$transaction(async (tx) => {
    const existingRule = await tx.bucketRule.findFirst({
      where: { id: input.bucketRuleId, householdId },
    });

    if (!existingRule) {
      throw new Error("Regra de balde não encontrada para esta casa.");
    }

    const updatedRule = await tx.bucketRule.update({
      where: { id: existingRule.id },
      data: {
        ...(input.name !== undefined && { name: input.name }),
        ...(input.icon !== undefined && { icon: input.icon }),
        ...(input.categoryType !== undefined && {
          categoryType: input.categoryType,
        }),
        ...(input.defaultAmount !== undefined && {
          defaultAmount: fromCents(toCents(input.defaultAmount)),
        }),
        ...(input.dueDay !== undefined && { dueDay: input.dueDay }),
        ...(input.rolloverPolicy !== undefined && {
          rolloverPolicy: input.rolloverPolicy,
        }),
        ...(input.storageAccountId !== undefined && {
          storageAccountId: input.storageAccountId,
        }),
        ...(input.isActive !== undefined && { isActive: input.isActive }),
      },
    });

    // Propaga apenas para meses abertos >= (currentYear, currentMonth)
    const openSnapshots = await tx.monthlyBucket.findMany({
      where: {
        householdId,
        bucketRuleId: existingRule.id,
        isClosed: false,
      },
    });

    const currentKey = input.currentYear * 12 + input.currentMonth;
    const eligibleSnapshots = openSnapshots.filter(
      (s) => s.year * 12 + s.month >= currentKey
    );

    for (const snap of eligibleSnapshots) {
      await tx.monthlyBucket.update({
        where: { id: snap.id },
        data: {
          name: updatedRule.name,
          icon: updatedRule.icon,
          categoryType: updatedRule.categoryType,
          allocatedAmount: updatedRule.defaultAmount,
          dueDay: updatedRule.dueDay,
          rolloverPolicy: updatedRule.rolloverPolicy,
          storageAccountId: updatedRule.storageAccountId,
        },
      });
    }

    return updatedRule;
  });
}

/**
 * Remaneja orçamento entre dois MonthlyBuckets do mesmo mês.
 * Se as contas de custódia forem diferentes, gera um ChecklistItem (ACCOUNT_TRANSFER).
 */
export async function reallocateBudget(
  householdId: string,
  input: ReallocateBudgetInput,
  db: PrismaClient = prisma
) {
  const amountCents = toCents(input.amount);
  if (amountCents <= 0) {
    throw new Error("Valor do remanejamento deve ser maior que zero.");
  }

  return db.$transaction(async (tx) => {
    const [fromBucket, toBucket] = await Promise.all([
      tx.monthlyBucket.findFirst({
        where: { id: input.fromMonthlyBucketId, householdId },
        include: { storageAccount: true },
      }),
      tx.monthlyBucket.findFirst({
        where: { id: input.toMonthlyBucketId, householdId },
        include: { storageAccount: true },
      }),
    ]);

    if (!fromBucket || !toBucket) {
      throw new Error("Balde de origem ou destino não encontrado.");
    }

    if (fromBucket.isClosed || toBucket.isClosed) {
      throw new Error("Não é possível remanejar saldo em meses fechados.");
    }

    if (
      fromBucket.month !== toBucket.month ||
      fromBucket.year !== toBucket.year
    ) {
      throw new Error(
        "Remanejamento só é permitido entre baldes do mesmo mês."
      );
    }

    const updatedFrom = await tx.monthlyBucket.update({
      where: { id: fromBucket.id },
      data: {
        allocatedAmount: fromCents(
          toCents(fromBucket.allocatedAmount) - amountCents
        ),
      },
    });

    const updatedTo = await tx.monthlyBucket.update({
      where: { id: toBucket.id },
      data: {
        allocatedAmount: fromCents(
          toCents(toBucket.allocatedAmount) + amountCents
        ),
      },
    });

    let checklistItem = null;
    if (fromBucket.storageAccountId !== toBucket.storageAccountId) {
      checklistItem = await tx.checklistItem.create({
        data: {
          title: `Transferir ${formatBRL(fromCents(amountCents))} de ${fromBucket.storageAccount.name} → ${toBucket.storageAccount.name}`,
          subtitle: `Remanejamento: ${fromBucket.name} → ${toBucket.name}`,
          amount: fromCents(amountCents),
          type: ChecklistType.ACCOUNT_TRANSFER,
          isCompleted: false,
          month: fromBucket.month,
          year: fromBucket.year,
          householdId,
        },
      });
    }

    return {
      fromBucket: updatedFrom,
      toBucket: updatedTo,
      checklistItem,
    };
  });
}

/**
 * Alterna o status `isPaid` de uma Conta Fixa (`MonthlyBucket`) no mês.
 */
export async function toggleFixedBillPaid(
  householdId: string,
  input: { monthlyBucketId: string; isPaid: boolean },
  db: PrismaClient = prisma
) {
  const bucket = await db.monthlyBucket.findFirst({
    where: { id: input.monthlyBucketId, householdId },
  });

  if (!bucket) {
    throw new Error("Conta fixa não encontrada para esta casa.");
  }

  if (bucket.isClosed) {
    throw new Error("Não é possível alterar contas de um mês fechado.");
  }

  const updated = await db.monthlyBucket.update({
    where: { id: bucket.id },
    data: { isPaid: input.isPaid },
  });

  return { id: updated.id, isPaid: updated.isPaid };
}
