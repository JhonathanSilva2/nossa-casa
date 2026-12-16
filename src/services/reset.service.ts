import { PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  FactoryResetHouseholdInput,
  ResetCurrentMonthInput,
} from "@/lib/validators/reset.validator";

/**
 * Zera as movimentações do mês atual (gastos, receitas e checklist),
 * preservando StorageAccount, PaymentMethod e BucketRule.
 */
export async function resetCurrentMonth(
  householdId: string,
  input: ResetCurrentMonthInput,
  db: PrismaClient = prisma
) {
  return db.$transaction(async (tx) => {
    const monthBuckets = await tx.monthlyBucket.findMany({
      where: { householdId, month: input.month, year: input.year },
      select: { id: true },
    });

    const bucketIds = monthBuckets.map((b) => b.id);

    const deletedChecklist = await tx.checklistItem.deleteMany({
      where: { householdId, month: input.month, year: input.year },
    });

    const deletedExpenses =
      bucketIds.length > 0
        ? await tx.expense.deleteMany({
            where: { householdId, monthlyBucketId: { in: bucketIds } },
          })
        : { count: 0 };

    const deletedIncomes = await tx.income.deleteMany({
      where: { householdId, month: input.month, year: input.year },
    });

    if (bucketIds.length > 0) {
      await tx.monthlyBucket.updateMany({
        where: { householdId, id: { in: bucketIds } },
        data: { isPaid: false, isClosed: false },
      });
    }

    return {
      deletedExpenses: deletedExpenses.count,
      deletedIncomes: deletedIncomes.count,
      deletedChecklist: deletedChecklist.count,
    };
  });
}

/**
 * Reset de fábrica da casa: remove todo o histórico, planos, regras,
 * contas e meios de pagamento, preservando apenas Household e User.
 */
export async function factoryResetHousehold(
  householdId: string,
  input: FactoryResetHouseholdInput,
  db: PrismaClient = prisma
) {
  if (input.confirmationText !== "ZERAR") {
    throw new Error('Confirmação inválida. Digite "ZERAR" para continuar.');
  }

  return db.$transaction(async (tx) => {
    await tx.checklistItem.deleteMany({ where: { householdId } });
    await tx.expense.deleteMany({ where: { householdId } });
    await tx.income.deleteMany({ where: { householdId } });
    await tx.monthlyBucket.deleteMany({ where: { householdId } });
    await tx.bucketRule.deleteMany({ where: { householdId } });
    await tx.paymentMethod.deleteMany({ where: { householdId } });
    await tx.storageAccount.deleteMany({ where: { householdId } });

    return { success: true };
  });
}
