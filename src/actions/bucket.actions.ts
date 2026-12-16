"use server";

import { revalidatePath } from "next/cache";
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

  revalidatePath("/");
  revalidatePath("/planejamento");
  return { success: true, id: result.id };
}
