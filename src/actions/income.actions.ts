"use server";

import { revalidatePath } from "next/cache";
import { IncomeStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { fromCents, toCents } from "@/lib/money";
import { requireHouseholdSession } from "@/lib/auth-session";

const createIncomeSchema = z.object({
  description: z.string().trim().min(1, "Descrição é obrigatória").max(120),
  amount: z.number().positive("Valor deve ser maior que zero"),
  status: z.nativeEnum(IncomeStatus).default(IncomeStatus.EXPECTED),
  isRecurring: z.boolean().default(false),
  expectedDay: z.number().int().min(1).max(31).nullable().optional(),
  month: z.number().int().min(1).max(12),
  year: z.number().int().min(2020).max(2100),
  userId: z.string().min(1),
});

const confirmIncomeSchema = z.object({
  id: z.string().min(1),
  amount: z.number().positive().optional(),
});

export async function createIncomeAction(
  rawInput: z.input<typeof createIncomeSchema>
) {
  const session = await requireHouseholdSession();
  const parsed = createIncomeSchema.parse(rawInput);

  const created = await prisma.income.create({
    data: {
      description: parsed.description,
      amount: fromCents(toCents(parsed.amount)),
      status: parsed.status,
      isRecurring: parsed.isRecurring,
      expectedDay: parsed.expectedDay ?? null,
      month: parsed.month,
      year: parsed.year,
      userId: parsed.userId,
      householdId: session.householdId,
    },
  });

  revalidatePath("/", "layout");
  return { id: created.id };
}

export async function confirmIncomeAction(
  rawInput: z.infer<typeof confirmIncomeSchema>
) {
  const session = await requireHouseholdSession();
  const parsed = confirmIncomeSchema.parse(rawInput);

  await prisma.income.updateMany({
    where: { id: parsed.id, householdId: session.householdId },
    data: {
      status: IncomeStatus.CONFIRMED,
      ...(parsed.amount !== undefined
        ? { amount: fromCents(toCents(parsed.amount)) }
        : {}),
    },
  });

  revalidatePath("/");
  revalidatePath("/planejamento");
  return { success: true };
}

export async function deleteIncomeAction(id: string) {
  const session = await requireHouseholdSession();
  await prisma.income.deleteMany({
    where: { id, householdId: session.householdId },
  });

  revalidatePath("/");
  revalidatePath("/planejamento");
  return { success: true };
}
