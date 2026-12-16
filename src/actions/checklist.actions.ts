"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireHouseholdSession } from "@/lib/auth-session";

const toggleChecklistSchema = z.object({
  id: z.string().min(1),
  isCompleted: z.boolean(),
});

export async function toggleChecklistItemAction(
  rawInput: z.infer<typeof toggleChecklistSchema>
) {
  const session = await requireHouseholdSession();
  const parsed = toggleChecklistSchema.parse(rawInput);

  await prisma.checklistItem.updateMany({
    where: { id: parsed.id, householdId: session.householdId },
    data: { isCompleted: parsed.isCompleted },
  });

  revalidatePath("/");
  return { success: true };
}
