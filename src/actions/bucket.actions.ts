"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireHouseholdSession } from "@/lib/auth-session";
import {
  ensureMonthlySnapshotSchema,
  reallocateBudgetSchema,
  updateBucketRuleSchema,
  type EnsureMonthlySnapshotInput,
  type ReallocateBudgetInput,
  type UpdateBucketRuleInput,
} from "@/lib/validators/bucket.validator";
import {
  ensureMonthlySnapshot,
  reallocateBudget,
  toggleFixedBillPaid,
  updateBucketRule,
} from "@/services/bucket.service";

export async function ensureMonthlySnapshotAction(
  rawInput: EnsureMonthlySnapshotInput
) {
  const session = await requireHouseholdSession();
  const parsed = ensureMonthlySnapshotSchema.parse(rawInput);
  const result = await ensureMonthlySnapshot(
    session.householdId,
    parsed.month,
    parsed.year
  );

  revalidatePath("/");
  revalidatePath("/planejamento");
  return { success: true, count: result.length };
}

export async function reallocateBudgetAction(rawInput: ReallocateBudgetInput) {
  const session = await requireHouseholdSession();
  const parsed = reallocateBudgetSchema.parse(rawInput);
  const result = await reallocateBudget(session.householdId, parsed);

  revalidatePath("/");
  revalidatePath("/planejamento");
  return {
    success: true,
    createdChecklist: Boolean(result.checklistItem),
  };
}

export async function updateBucketRuleAction(rawInput: UpdateBucketRuleInput) {
  const session = await requireHouseholdSession();
  const parsed = updateBucketRuleSchema.parse(rawInput);
  const result = await updateBucketRule(session.householdId, parsed);

  revalidatePath("/", "layout");
  return { success: true, id: result.id };
}

const toggleBucketRuleActiveSchema = z.object({
  bucketRuleId: z.string().min(1),
  isActive: z.boolean(),
});

export async function toggleBucketRuleActiveAction(
  rawInput: z.infer<typeof toggleBucketRuleActiveSchema>
) {
  const session = await requireHouseholdSession();
  const parsed = toggleBucketRuleActiveSchema.parse(rawInput);

  await prisma.bucketRule.updateMany({
    where: { id: parsed.bucketRuleId, householdId: session.householdId },
    data: { isActive: parsed.isActive },
  });

  revalidatePath("/", "layout");
  return { success: true };
}

const toggleFixedBillPaidSchema = z.object({
  monthlyBucketId: z.string().min(1),
  isPaid: z.boolean(),
});

export async function toggleFixedBillPaidAction(
  rawInput: z.infer<typeof toggleFixedBillPaidSchema>
) {
  const session = await requireHouseholdSession();
  const parsed = toggleFixedBillPaidSchema.parse(rawInput);

  const result = await toggleFixedBillPaid(session.householdId, parsed);

  revalidatePath("/", "layout");
  return { success: true, isPaid: result.isPaid };
}

export async function removeMonthlyBucketAction(monthlyBucketId: string) {
  const session = await requireHouseholdSession();

  const bucket = await prisma.monthlyBucket.findFirst({
    where: { id: monthlyBucketId, householdId: session.householdId },
    select: { id: true, isClosed: true },
  });

  if (!bucket) {
    throw new Error("Conta não encontrada neste mês.");
  }
  if (bucket.isClosed) {
    throw new Error("Não é possível remover contas de um mês fechado.");
  }

  await prisma.monthlyBucket.delete({
    where: { id: bucket.id },
  });

  revalidatePath("/", "layout");
  return { success: true };
}

export async function deleteBucketRuleAction(bucketRuleId: string) {
  const session = await requireHouseholdSession();

  const rule = await prisma.bucketRule.findFirst({
    where: { id: bucketRuleId, householdId: session.householdId },
    select: { id: true },
  });

  if (!rule) {
    throw new Error("Balde não encontrado.");
  }

  await prisma.$transaction(
    async (tx) => {
      await tx.monthlyBucket.deleteMany({
        where: { bucketRuleId: rule.id, householdId: session.householdId },
      });
      await tx.bucketRule.delete({
        where: { id: rule.id },
      });
    },
    { maxWait: 10000, timeout: 15000 }
  );

  revalidatePath("/", "layout");
  return { success: true };
}
