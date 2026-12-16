import {
  ChecklistType,
  PrismaClient,
  RolloverPolicy,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { addMonths, formatBRL, fromCents, toCents } from "@/lib/money";
import { CloseMonthInput } from "@/lib/validators/rollover.validator";
import {
  calculateBucketBalance,
  ensureMonthlySnapshot,
} from "@/services/bucket.service";

/**
 * Executa o fechamento do mês (virada de mês):
 * 1. Congela todos os MonthlyBuckets do mês (isClosed = true).
 * 2. Garante snapshot do mês seguinte.
 * 3. Aplica a política de rollover para sobras positivas e fallback automático para estouros:
 *    - ACCUMULATE: carrega saldo positivo ou negativo para `carriedOver` do mês seguinte.
 *    - TRANSFER_TO_EMERGENCY: transfere sobra positiva para a Reserva de Emergência
 *      (gerando ChecklistItem se custódias forem diferentes) ou abate estouro negativo
 *      diretamente da Reserva de Emergência.
 */
export async function closeMonth(
  householdId: string,
  input: CloseMonthInput,
  db: PrismaClient = prisma
) {
  return db.$transaction(async (tx) => {
    const currentBuckets = await tx.monthlyBucket.findMany({
      where: { householdId, month: input.month, year: input.year },
      include: {
        expenses: true,
        bucketRule: true,
        storageAccount: true,
      },
    });

    if (currentBuckets.length === 0) {
      throw new Error("Nenhum balde encontrado para este mês.");
    }

    if (currentBuckets.every((b) => b.isClosed)) {
      throw new Error("Este mês já está fechado.");
    }

    const { month: nextMonth, year: nextYear } = addMonths(
      input.month,
      input.year,
      1
    );

    await ensureMonthlySnapshot(householdId, nextMonth, nextYear, tx);

    const nextBuckets = await tx.monthlyBucket.findMany({
      where: { householdId, month: nextMonth, year: nextYear },
      include: {
        bucketRule: true,
        storageAccount: true,
      },
    });

    const nextByRuleId = new Map(nextBuckets.map((b) => [b.bucketRuleId, b]));
    const emergencyNextBucket = nextBuckets.find(
      (b) => b.bucketRule.isEmergencyFund
    );

    const createdChecklistItems = [];
    let emergencyDeltaCents = 0;

    for (const bucket of currentBuckets) {
      if (bucket.isClosed) continue;

      const { remainingCents } = calculateBucketBalance(
        bucket.allocatedAmount,
        bucket.carriedOver,
        bucket.expenses
      );

      // Congela o snapshot do mês atual
      await tx.monthlyBucket.update({
        where: { id: bucket.id },
        data: { isClosed: true },
      });

      if (remainingCents === 0) continue;

      const nextSameBucket = nextByRuleId.get(bucket.bucketRuleId);

      // Se for a própria Reserva de Emergência, acumula no delta consolidado
      if (bucket.bucketRule.isEmergencyFund) {
        emergencyDeltaCents += remainingCents;
        continue;
      }

      if (bucket.rolloverPolicy === RolloverPolicy.ACCUMULATE) {
        if (nextSameBucket) {
          const newCarriedOver =
            toCents(nextSameBucket.carriedOver) + remainingCents;
          await tx.monthlyBucket.update({
            where: { id: nextSameBucket.id },
            data: { carriedOver: fromCents(newCarriedOver) },
          });
        }
      } else if (
        bucket.rolloverPolicy === RolloverPolicy.TRANSFER_TO_EMERGENCY
      ) {
        if (!emergencyNextBucket) {
          throw new Error(
            "Balde de Reserva de Emergência não encontrado para receber transferência de fechamento."
          );
        }

        emergencyDeltaCents += remainingCents;

        // Gera ChecklistItem se as contas de custódia forem diferentes
        if (bucket.storageAccountId !== emergencyNextBucket.storageAccountId) {
          const absCents = Math.abs(remainingCents);
          const isPositive = remainingCents > 0;

          const item = await tx.checklistItem.create({
            data: {
              title: isPositive
                ? `Transferir sobra de ${formatBRL(fromCents(absCents))}: ${bucket.storageAccount.name} → ${emergencyNextBucket.storageAccount.name}`
                : `Cobrir estouro de ${formatBRL(fromCents(absCents))}: ${emergencyNextBucket.storageAccount.name} → ${bucket.storageAccount.name}`,
              subtitle: `Fechamento ${String(input.month).padStart(2, "0")}/${input.year} · Balde: ${bucket.name}`,
              amount: fromCents(absCents),
              type: ChecklistType.ACCOUNT_TRANSFER,
              isCompleted: false,
              month: nextMonth,
              year: nextYear,
              householdId,
            },
          });
          createdChecklistItems.push(item);
        }
      }
    }

    if (emergencyNextBucket && emergencyDeltaCents !== 0) {
      const updatedCarriedOver =
        toCents(emergencyNextBucket.carriedOver) + emergencyDeltaCents;
      await tx.monthlyBucket.update({
        where: { id: emergencyNextBucket.id },
        data: { carriedOver: fromCents(updatedCarriedOver) },
      });
    }

    return {
      closedMonth: input.month,
      closedYear: input.year,
      nextMonth,
      nextYear,
      checklistItemsCreated: createdChecklistItems,
    };
  });
}
