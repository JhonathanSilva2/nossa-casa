import {
  ChecklistType,
  ExpenseStatus,
  PaymentType,
  PrismaClient,
} from "@prisma/client";
import { randomUUID } from "crypto";
import { prisma } from "@/lib/prisma";
import {
  addMonths,
  formatBRL,
  fromCents,
  splitInstallments,
  toCents,
} from "@/lib/money";
import {
  CreateExpenseParsed,
  DeleteExpenseInput,
  UpdateExpenseParsed,
} from "@/lib/validators/expense.validator";
import { ensureMonthlySnapshot } from "@/services/bucket.service";

/**
 * Cria uma despesa à vista ou parcelada (com suporte a balde individual por parcela).
 * Garante snapshot automático para meses futuros e gera ChecklistItem automaticamente
 * quando status === CONFIRMED e houver divergência de custódia ou uso de cartão de crédito.
 */
export async function createExpense(
  householdId: string,
  input: CreateExpenseParsed,
  db: PrismaClient = prisma
) {
  return db.$transaction(
    async (tx) => {
    const paymentMethod = await tx.paymentMethod.findFirst({
      where: { id: input.paymentMethodId, householdId },
      include: { linkedAccount: true },
    });

    if (!paymentMethod) {
      throw new Error("Meio de pagamento não encontrado para esta casa.");
    }

    const primaryBucket = await tx.monthlyBucket.findFirst({
      where: { id: input.monthlyBucketId, householdId },
      include: { storageAccount: true },
    });

    if (!primaryBucket) {
      throw new Error("Balde de origem não encontrado para esta casa.");
    }

    const totalInstallments = input.totalInstallments ?? 1;
    const installmentAmounts = splitInstallments(input.amount, totalInstallments);
    const installmentGroup = totalInstallments > 1 ? randomUUID() : null;

    const createdExpenses = [];
    const createdChecklistItems = [];

    for (let i = 0; i < totalInstallments; i++) {
      const installmentNumber = i + 1;
      const { month: targetMonth, year: targetYear } = addMonths(
        input.month,
        input.year,
        i
      );

      // Resolve o MonthlyBucket de destino para esta parcela
      const customAllocation = input.installments?.find(
        (item) => item.installmentNumber === installmentNumber
      );

      let targetBucket = null;

      if (
        i === 0 &&
        !customAllocation?.monthlyBucketId &&
        (!customAllocation?.bucketRuleId ||
          customAllocation.bucketRuleId === primaryBucket.bucketRuleId) &&
        primaryBucket.month === targetMonth &&
        primaryBucket.year === targetYear
      ) {
        // Reutiliza o balde já carregado sem queries extras
        targetBucket = primaryBucket;
      } else if (customAllocation?.monthlyBucketId) {
        targetBucket = await tx.monthlyBucket.findFirst({
          where: { id: customAllocation.monthlyBucketId, householdId },
          include: { storageAccount: true },
        });
      } else {
        const targetRuleId =
          customAllocation?.bucketRuleId ?? primaryBucket.bucketRuleId;

        // Garante que o snapshot do mês futuro existe
        await ensureMonthlySnapshot(householdId, targetMonth, targetYear, tx);

        targetBucket = await tx.monthlyBucket.findFirst({
          where: {
            householdId,
            bucketRuleId: targetRuleId,
            month: targetMonth,
            year: targetYear,
          },
          include: { storageAccount: true },
        });
      }

      if (!targetBucket) {
        throw new Error(
          `Balde não encontrado para a parcela ${installmentNumber}/${totalInstallments} (${targetMonth}/${targetYear}).`
        );
      }

      if (targetBucket.isClosed) {
        throw new Error(
          `Não é possível lançar despesas em um mês fechado (${targetBucket.month}/${targetBucket.year}).`
        );
      }

      const installmentAmount = installmentAmounts[i];
      const baseDescription =
        input.description?.trim() || `Gasto em ${targetBucket.name}`;
      const installmentLabel =
        totalInstallments > 1
          ? `${baseDescription} (${installmentNumber}/${totalInstallments})`
          : baseDescription;

      const expense = await tx.expense.create({
        data: {
          description: installmentLabel,
          amount: installmentAmount,
          status: input.status,
          date: input.date,
          installmentGroup,
          installmentNumber: totalInstallments > 1 ? installmentNumber : null,
          totalInstallments: totalInstallments > 1 ? totalInstallments : null,
          monthlyBucketId: targetBucket.id,
          paymentMethodId: paymentMethod.id,
          paidByUserId: input.paidByUserId,
          householdId,
        },
      });

      createdExpenses.push(expense);

      // Checklist automático apenas para despesas CONFIRMED
      if (input.status === ExpenseStatus.CONFIRMED) {
        if (
          paymentMethod.type === PaymentType.DEBIT_PIX &&
          paymentMethod.linkedAccountId &&
          paymentMethod.linkedAccountId !== targetBucket.storageAccountId
        ) {
          const destAccountName =
            paymentMethod.linkedAccount?.name ?? paymentMethod.name;
          const item = await tx.checklistItem.create({
            data: {
              title: `Resgatar ${formatBRL(installmentAmount)} de ${targetBucket.storageAccount.name} → ${destAccountName}`,
              subtitle: `Ref: ${installmentLabel} (${targetBucket.name})`,
              amount: installmentAmount,
              type: ChecklistType.ACCOUNT_TRANSFER,
              isCompleted: false,
              month: targetBucket.month,
              year: targetBucket.year,
              expenseId: expense.id,
              householdId,
            },
          });
          createdChecklistItems.push(item);
        } else if (paymentMethod.type === PaymentType.CREDIT_CARD) {
          const item = await tx.checklistItem.create({
            data: {
              title: `Separar ${formatBRL(installmentAmount)} para Fatura ${paymentMethod.name}`,
              subtitle: `Sair de: ${targetBucket.storageAccount.name} · Ref: ${installmentLabel}`,
              amount: installmentAmount,
              type: ChecklistType.CREDIT_CARD_RESERVE,
              isCompleted: false,
              month: targetBucket.month,
              year: targetBucket.year,
              expenseId: expense.id,
              householdId,
            },
          });
          createdChecklistItems.push(item);
        }
      }
    }

    return {
      expenses: createdExpenses,
      checklistItems: createdChecklistItems,
    };
  },
  { maxWait: 10000, timeout: 15000 }
  );
}

/**
 * Exclui uma despesa pontual ou todo o grupo de parcelas, removendo
 * automaticamente os ChecklistItems vinculados dentro de uma transação atômica.
 */
export async function deleteExpense(
  householdId: string,
  input: DeleteExpenseInput,
  db: PrismaClient = prisma
) {
  return db.$transaction(async (tx) => {
    const expense = await tx.expense.findFirst({
      where: { id: input.expenseId, householdId },
      include: { monthlyBucket: true },
    });

    if (!expense) {
      throw new Error("Despesa não encontrada para esta casa.");
    }

    if (expense.monthlyBucket.isClosed) {
      throw new Error("Não é possível excluir despesas de um mês fechado.");
    }

    if (input.deleteAllInstallments && expense.installmentGroup) {
      const groupExpenses = await tx.expense.findMany({
        where: {
          householdId,
          installmentGroup: expense.installmentGroup,
        },
        include: { monthlyBucket: true },
      });

      const hasClosedMonth = groupExpenses.some(
        (item) => item.monthlyBucket.isClosed
      );
      if (hasClosedMonth) {
        throw new Error(
          "Não é possível excluir todas as parcelas pois há parcela em mês fechado."
        );
      }

      const expenseIds = groupExpenses.map((e) => e.id);

      await tx.checklistItem.deleteMany({
        where: { householdId, expenseId: { in: expenseIds } },
      });

      const deleted = await tx.expense.deleteMany({
        where: { householdId, id: { in: expenseIds } },
      });

      return { deletedCount: deleted.count };
    }

    await tx.checklistItem.deleteMany({
      where: { householdId, expenseId: expense.id },
    });

    await tx.expense.delete({
      where: { id: expense.id },
    });

    return { deletedCount: 1 };
  },
  { maxWait: 10000, timeout: 15000 }
  );
}

/**
 * Atualiza uma despesa existente e recalcula automaticamente o ChecklistItem vinculado
 * caso o balde, valor ou meio de pagamento tenha mudado.
 */
export async function updateExpense(
  householdId: string,
  input: UpdateExpenseParsed,
  db: PrismaClient = prisma
) {
  return db.$transaction(
    async (tx) => {
      const existing = await tx.expense.findFirst({
        where: { id: input.expenseId, householdId },
        include: { monthlyBucket: true },
      });

      if (!existing) {
        throw new Error("Despesa não encontrada para esta casa.");
      }

      if (existing.monthlyBucket.isClosed) {
        throw new Error("Não é possível editar despesas de um mês fechado.");
      }

      const [targetBucket, paymentMethod] = await Promise.all([
        tx.monthlyBucket.findFirst({
          where: { id: input.monthlyBucketId, householdId },
          include: { storageAccount: true },
        }),
        tx.paymentMethod.findFirst({
          where: { id: input.paymentMethodId, householdId },
          include: { linkedAccount: true },
        }),
      ]);

      if (!targetBucket) {
        throw new Error("Balde de destino não encontrado.");
      }
      if (targetBucket.isClosed) {
        throw new Error("Não é possível mover despesa para um mês fechado.");
      }
      if (!paymentMethod) {
        throw new Error("Meio de pagamento não encontrado.");
      }

      const amountDecimal = fromCents(toCents(input.amount));

      const updated = await tx.expense.update({
        where: { id: existing.id },
        data: {
          description: input.description,
          amount: amountDecimal,
          date: input.date,
          monthlyBucketId: targetBucket.id,
          paymentMethodId: paymentMethod.id,
          paidByUserId: input.paidByUserId,
        },
      });

      // Recalcula ChecklistItem vinculado
      await tx.checklistItem.deleteMany({
        where: { householdId, expenseId: existing.id },
      });

      if (updated.status === ExpenseStatus.CONFIRMED) {
        if (
          paymentMethod.type === PaymentType.DEBIT_PIX &&
          paymentMethod.linkedAccountId &&
          paymentMethod.linkedAccountId !== targetBucket.storageAccountId
        ) {
          const destAccountName =
            paymentMethod.linkedAccount?.name ?? paymentMethod.name;
          await tx.checklistItem.create({
            data: {
              title: `Resgatar ${formatBRL(amountDecimal)} de ${targetBucket.storageAccount.name} → ${destAccountName}`,
              subtitle: `Ref: ${input.description} (${targetBucket.name})`,
              amount: amountDecimal,
              type: ChecklistType.ACCOUNT_TRANSFER,
              isCompleted: false,
              month: targetBucket.month,
              year: targetBucket.year,
              expenseId: updated.id,
              householdId,
            },
          });
        } else if (paymentMethod.type === PaymentType.CREDIT_CARD) {
          await tx.checklistItem.create({
            data: {
              title: `Separar ${formatBRL(amountDecimal)} para Fatura ${paymentMethod.name}`,
              subtitle: `Sair de: ${targetBucket.storageAccount.name} · Ref: ${input.description}`,
              amount: amountDecimal,
              type: ChecklistType.CREDIT_CARD_RESERVE,
              isCompleted: false,
              month: targetBucket.month,
              year: targetBucket.year,
              expenseId: updated.id,
              householdId,
            },
          });
        }
      }

      return { id: updated.id };
    },
    { maxWait: 10000, timeout: 15000 }
  );
}
