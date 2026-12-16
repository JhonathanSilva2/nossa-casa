import { z } from "zod";
import { BucketCategory, RolloverPolicy } from "@prisma/client";

export const ensureMonthlySnapshotSchema = z.object({
  month: z.number().int().min(1).max(12),
  year: z.number().int().min(2020).max(2100),
});

export type EnsureMonthlySnapshotInput = z.infer<
  typeof ensureMonthlySnapshotSchema
>;

export const reallocateBudgetSchema = z
  .object({
    fromMonthlyBucketId: z.string().min(1, "Balde de origem é obrigatório"),
    toMonthlyBucketId: z.string().min(1, "Balde de destino é obrigatório"),
    amount: z.number().positive("Valor do remanejamento deve ser positivo"),
  })
  .refine((data) => data.fromMonthlyBucketId !== data.toMonthlyBucketId, {
    message: "Balde de origem e destino devem ser diferentes.",
  });

export type ReallocateBudgetInput = z.infer<typeof reallocateBudgetSchema>;

export const updateBucketRuleSchema = z.object({
  bucketRuleId: z.string().min(1),
  name: z.string().trim().min(1).max(80).optional(),
  icon: z.string().trim().min(1).max(16).optional(),
  categoryType: z.nativeEnum(BucketCategory).optional(),
  defaultAmount: z.number().nonnegative().optional(),
  dueDay: z.number().int().min(1).max(31).nullable().optional(),
  rolloverPolicy: z.nativeEnum(RolloverPolicy).optional(),
  storageAccountId: z.string().min(1).optional(),
  isActive: z.boolean().optional(),
  currentMonth: z.number().int().min(1).max(12),
  currentYear: z.number().int().min(2020).max(2100),
});

export type UpdateBucketRuleInput = z.infer<typeof updateBucketRuleSchema>;
