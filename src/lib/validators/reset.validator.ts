import { z } from "zod";

export const resetCurrentMonthSchema = z.object({
  month: z.number().int().min(1).max(12),
  year: z.number().int().min(2020).max(2100),
});

export type ResetCurrentMonthInput = z.infer<typeof resetCurrentMonthSchema>;

export const factoryResetHouseholdSchema = z.object({
  confirmationText: z.literal("ZERAR", {
    message: 'Digite exatamente "ZERAR" para confirmar o reset de fábrica.',
  }),
});

export type FactoryResetHouseholdInput = z.infer<
  typeof factoryResetHouseholdSchema
>;
