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
