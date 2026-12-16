import { z } from "zod";
import { ExpenseStatus } from "@prisma/client";

export const installmentAllocationSchema = z.object({
  installmentNumber: z.number().int().min(1),
  /**
   * Pode informar o bucketRuleId (recomendado, pois permite instanciar
   * automaticamente o MonthlyBucket de meses futuros) ou um monthlyBucketId já existente.
   */
  bucketRuleId: z.string().min(1).optional(),
  monthlyBucketId: z.string().min(1).optional(),
}).refine(
  (data) => Boolean(data.bucketRuleId || data.monthlyBucketId),
  { message: "Cada parcela deve informar bucketRuleId ou monthlyBucketId." }
);

export const createExpenseSchema = z.object({
  description: z.string().trim().min(1, "Descrição é obrigatória").max(160),
  amount: z.number().positive("Valor deve ser maior que zero"),
  date: z.coerce.date().default(() => new Date()),
  month: z.number().int().min(1).max(12),
  year: z.number().int().min(2020).max(2100),
  monthlyBucketId: z.string().min(1, "Balde de origem é obrigatório"),
  paymentMethodId: z.string().min(1, "Meio de pagamento é obrigatório"),
  paidByUserId: z.string().min(1, "Usuário pagador é obrigatório"),
  status: z.nativeEnum(ExpenseStatus).default(ExpenseStatus.CONFIRMED),
  totalInstallments: z.number().int().min(1).max(48).default(1),
  installments: z.array(installmentAllocationSchema).optional(),
});

export type CreateExpenseInput = z.input<typeof createExpenseSchema>;
export type CreateExpenseParsed = z.infer<typeof createExpenseSchema>;

export const deleteExpenseSchema = z.object({
  expenseId: z.string().min(1),
  deleteAllInstallments: z.boolean().default(false),
});

export type DeleteExpenseInput = z.infer<typeof deleteExpenseSchema>;

export const updateExpenseSchema = z.object({
  expenseId: z.string().min(1),
  description: z.string().trim().min(1, "Descrição é obrigatória").max(160),
  amount: z.number().positive("Valor deve ser maior que zero"),
  date: z.coerce.date(),
  monthlyBucketId: z.string().min(1, "Balde é obrigatório"),
  paymentMethodId: z.string().min(1, "Meio de pagamento é obrigatório"),
  paidByUserId: z.string().min(1, "Pagador é obrigatório"),
});

export type UpdateExpenseInput = z.input<typeof updateExpenseSchema>;
export type UpdateExpenseParsed = z.infer<typeof updateExpenseSchema>;
