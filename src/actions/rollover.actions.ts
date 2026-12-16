"use server";

import { revalidatePath } from "next/cache";
import { requireHouseholdSession } from "@/lib/auth-session";
import {
  closeMonthSchema,
  type CloseMonthInput,
} from "@/lib/validators/rollover.validator";
import { closeMonth } from "@/services/rollover.service";

export async function closeMonthAction(rawInput: CloseMonthInput) {
  const session = await requireHouseholdSession();
  const parsed = closeMonthSchema.parse(rawInput);
  const result = await closeMonth(session.householdId, parsed);

  revalidatePath("/");
  revalidatePath("/planejamento");
  revalidatePath("/config");
  return {
    success: true,
    closedMonth: result.closedMonth,
    closedYear: result.closedYear,
    nextMonth: result.nextMonth,
    nextYear: result.nextYear,
    checklistItemsCreated: result.checklistItemsCreated.length,
  };
}
