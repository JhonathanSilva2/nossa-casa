"use server";

import { revalidatePath } from "next/cache";
import { BucketCategory, PaymentType, RolloverPolicy } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { fromCents, toCents } from "@/lib/money";
import { requireHouseholdSession } from "@/lib/auth-session";

const createStorageAccountSchema = z.object({
  name: z.string().trim().min(1).max(80),
  ownerName: z.string().trim().min(1).max(60),
});

const createPaymentMethodSchema = z.object({
  name: z.string().trim().min(1).max(80),
  type: z.nativeEnum(PaymentType),
  closingDay: z.number().int().min(1).max(31).nullable().optional(),
  dueDay: z.number().int().min(1).max(31).nullable().optional(),
  linkedAccountId: z.string().min(1).nullable().optional(),
});

const createBucketRuleSchema = z.object({
  name: z.string().trim().min(1).max(80),
  icon: z.string().trim().min(1).max(16).default("📦"),
  categoryType: z.nativeEnum(BucketCategory),
  defaultAmount: z.number().nonnegative(),
  initialBalance: z.number().nonnegative().default(0),
  dueDay: z.number().int().min(1).max(31).nullable().optional(),
  rolloverPolicy: z.nativeEnum(RolloverPolicy),
  storageAccountId: z.string().min(1),
  isEmergencyFund: z.boolean().default(false),
  month: z.number().int().min(1).max(12).optional(),
  year: z.number().int().min(2020).max(2100).optional(),
});

export async function createStorageAccountAction(
  rawInput: z.infer<typeof createStorageAccountSchema>
) {
  const session = await requireHouseholdSession();
  const parsed = createStorageAccountSchema.parse(rawInput);

  const duplicate = await prisma.storageAccount.findFirst({
    where: {
      householdId: session.householdId,
      name: { equals: parsed.name, mode: "insensitive" },
    },
  });
  if (duplicate) {
    throw new Error(`Já existe uma conta/caixinha chamada "${duplicate.name}".`);
  }

  await prisma.storageAccount.create({
    data: {
      name: parsed.name,
      ownerName: parsed.ownerName,
      householdId: session.householdId,
    },
  });

  revalidatePath("/config");
  revalidatePath("/planejamento");
  return { success: true };
}

export async function deleteStorageAccountAction(id: string) {
  const session = await requireHouseholdSession();
  await prisma.storageAccount.deleteMany({
    where: { id, householdId: session.householdId },
  });

  revalidatePath("/config");
  return { success: true };
}

export async function createPaymentMethodAction(
  rawInput: z.infer<typeof createPaymentMethodSchema>
) {
  const session = await requireHouseholdSession();
  const parsed = createPaymentMethodSchema.parse(rawInput);

  const duplicate = await prisma.paymentMethod.findFirst({
    where: {
      householdId: session.householdId,
      name: { equals: parsed.name, mode: "insensitive" },
    },
  });
  if (duplicate) {
    throw new Error(
      `Já existe um meio de pagamento chamado "${duplicate.name}".`
    );
  }

  await prisma.paymentMethod.create({
    data: {
      name: parsed.name,
      type: parsed.type,
      closingDay: parsed.type === PaymentType.CREDIT_CARD ? parsed.closingDay ?? null : null,
      dueDay: parsed.type === PaymentType.CREDIT_CARD ? parsed.dueDay ?? null : null,
      linkedAccountId:
        parsed.type === PaymentType.DEBIT_PIX ? parsed.linkedAccountId ?? null : null,
      householdId: session.householdId,
    },
  });

  revalidatePath("/config");
  revalidatePath("/");
  return { success: true };
}

export async function deletePaymentMethodAction(id: string) {
  const session = await requireHouseholdSession();
  await prisma.paymentMethod.deleteMany({
    where: { id, householdId: session.householdId },
  });

  revalidatePath("/config");
  return { success: true };
}

export async function createBucketRuleAction(
  rawInput: z.input<typeof createBucketRuleSchema>
) {
  const session = await requireHouseholdSession();
  const parsed = createBucketRuleSchema.parse(rawInput);

  const duplicate = await prisma.bucketRule.findFirst({
    where: {
      householdId: session.householdId,
      isActive: true,
      name: { equals: parsed.name, mode: "insensitive" },
    },
  });
  if (duplicate) {
    throw new Error(`Já existe um balde chamado "${duplicate.name}".`);
  }

  const createdRule = await prisma.bucketRule.create({
    data: {
      name: parsed.name,
      icon: parsed.icon,
      categoryType: parsed.categoryType,
      defaultAmount: fromCents(toCents(parsed.defaultAmount)),
      dueDay:
        parsed.categoryType === BucketCategory.FIXED_BILL
          ? parsed.dueDay ?? null
          : null,
      rolloverPolicy: parsed.rolloverPolicy,
      storageAccountId: parsed.storageAccountId,
      isEmergencyFund: parsed.isEmergencyFund,
      householdId: session.householdId,
    },
  });

  // Cria imediatamente o snapshot do mês atual já com o saldo inicial informado (carriedOver)
  const now = new Date();
  const targetMonth = parsed.month ?? now.getMonth() + 1;
  const targetYear = parsed.year ?? now.getFullYear();

  await prisma.monthlyBucket.create({
    data: {
      month: targetMonth,
      year: targetYear,
      name: createdRule.name,
      icon: createdRule.icon,
      categoryType: createdRule.categoryType,
      allocatedAmount: createdRule.defaultAmount,
      carriedOver: fromCents(toCents(parsed.initialBalance)),
      dueDay: createdRule.dueDay,
      isPaid: false,
      rolloverPolicy: createdRule.rolloverPolicy,
      isClosed: false,
      storageAccountId: createdRule.storageAccountId,
      bucketRuleId: createdRule.id,
      householdId: session.householdId,
    },
  });

  revalidatePath("/", "layout");
  return { success: true };
}
