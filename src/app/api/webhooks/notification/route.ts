import { NextRequest, NextResponse } from "next/server";
import { ExpenseStatus } from "@prisma/client";
import { z } from "zod";
import { createExpense } from "@/services/expense.service";

const webhookNotificationSchema = z.object({
  householdId: z.string().min(1),
  description: z.string().min(1).max(160),
  amount: z.number().positive(),
  monthlyBucketId: z.string().min(1),
  paymentMethodId: z.string().min(1),
  paidByUserId: z.string().min(1),
  date: z.coerce.date().optional(),
});

/**
 * Endpoint base preparado para automação futura (MacroDroid / Tasker / Android).
 * Cria despesas com status DRAFT (não descontam do saldo nem geram checklist até confirmação).
 */
export async function POST(request: NextRequest) {
  const secret = process.env.WEBHOOK_SECRET;
  const headerSecret = request.headers.get("x-webhook-secret");

  if (!secret || headerSecret !== secret) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = webhookNotificationSchema.parse(body);
    const date = parsed.date ?? new Date();

    const result = await createExpense(parsed.householdId, {
      description: parsed.description,
      amount: parsed.amount,
      date,
      month: date.getMonth() + 1,
      year: date.getFullYear(),
      monthlyBucketId: parsed.monthlyBucketId,
      paymentMethodId: parsed.paymentMethodId,
      paidByUserId: parsed.paidByUserId,
      status: ExpenseStatus.DRAFT,
      totalInstallments: 1,
    });

    return NextResponse.json(
      { ok: true, expenseId: result.expenses[0]?.id },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Invalid payload" },
      { status: 400 }
    );
  }
}
