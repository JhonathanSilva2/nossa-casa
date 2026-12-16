"use server";

import { revalidatePath } from "next/cache";
import { requireHouseholdSession } from "@/lib/auth-session";
import {
  createExpenseSchema,
  deleteExpenseSchema,
  updateExpenseSchema,
  type CreateExpenseInput,
  type DeleteExpenseInput,
  type UpdateExpenseInput,
} from "@/lib/validators/expense.validator";
import {
  createExpense,
  deleteExpense,
  updateExpense,
} from "@/services/expense.service";

export async function createExpenseAction(rawInput: CreateExpenseInput) {
  const session = await requireHouseholdSession();
  const parsed = createExpenseSchema.parse(rawInput);
  const result = await createExpense(session.householdId, parsed);

  revalidatePath("/", "layout");
  return {
    success: true,
    expenseCount: result.expenses.length,
    checklistCount: result.checklistItems.length,
  };
}

export async function updateExpenseAction(rawInput: UpdateExpenseInput) {
  const session = await requireHouseholdSession();
  const parsed = updateExpenseSchema.parse(rawInput);
  const result = await updateExpense(session.householdId, parsed);

  revalidatePath("/", "layout");
  return { success: true, id: result.id };
}

export async function deleteExpenseAction(rawInput: DeleteExpenseInput) {
  const session = await requireHouseholdSession();
  const parsed = deleteExpenseSchema.parse(rawInput);
  const result = await deleteExpense(session.householdId, parsed);

  revalidatePath("/", "layout");
  return result;
}
