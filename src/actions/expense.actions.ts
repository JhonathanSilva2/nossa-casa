"use server";

import { revalidatePath } from "next/cache";
import { requireHouseholdSession } from "@/lib/auth-session";
import {
  createExpenseSchema,
  deleteExpenseSchema,
  type CreateExpenseInput,
  type DeleteExpenseInput,
} from "@/lib/validators/expense.validator";
import { createExpense, deleteExpense } from "@/services/expense.service";

export async function createExpenseAction(rawInput: CreateExpenseInput) {
  const session = await requireHouseholdSession();
  const parsed = createExpenseSchema.parse(rawInput);
  const result = await createExpense(session.householdId, parsed);

  revalidatePath("/");
  revalidatePath("/historico");
  return {
    success: true,
    expenseCount: result.expenses.length,
    checklistCount: result.checklistItems.length,
  };
}

export async function deleteExpenseAction(rawInput: DeleteExpenseInput) {
  const session = await requireHouseholdSession();
  const parsed = deleteExpenseSchema.parse(rawInput);
  const result = await deleteExpense(session.householdId, parsed);

  revalidatePath("/");
  revalidatePath("/historico");
  return result;
}
