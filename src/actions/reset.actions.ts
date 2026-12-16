"use server";

import { revalidatePath } from "next/cache";
import { requireHouseholdSession } from "@/lib/auth-session";
import {
  factoryResetHouseholdSchema,
  resetCurrentMonthSchema,
  type FactoryResetHouseholdInput,
  type ResetCurrentMonthInput,
} from "@/lib/validators/reset.validator";
import {
  factoryResetHousehold,
  resetCurrentMonth,
} from "@/services/reset.service";

export async function resetCurrentMonthAction(
  rawInput: ResetCurrentMonthInput
) {
  const session = await requireHouseholdSession();
  const parsed = resetCurrentMonthSchema.parse(rawInput);
  const result = await resetCurrentMonth(session.householdId, parsed);

  revalidatePath("/");
  revalidatePath("/historico");
  revalidatePath("/planejamento");
  return result;
}

export async function factoryResetHouseholdAction(
  rawInput: FactoryResetHouseholdInput
) {
  const session = await requireHouseholdSession();
  const parsed = factoryResetHouseholdSchema.parse(rawInput);
  const result = await factoryResetHousehold(session.householdId, parsed);

  revalidatePath("/");
  revalidatePath("/historico");
  revalidatePath("/planejamento");
  revalidatePath("/config");
  return result;
}
