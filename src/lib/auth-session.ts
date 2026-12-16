import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";

export interface HouseholdSession {
  userId: string;
  householdId: string;
  email: string;
  name: string;
}

/**
 * Obtém a sessão autenticada do Supabase e resolve o User + householdId no banco.
 * Lança erro se não houver sessão válida ou usuário vinculado a uma casa.
 */
export async function requireHouseholdSession(): Promise<HouseholdSession> {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user?.email) {
    throw new Error("Não autenticado. Faça login para continuar.");
  }

  const dbUser = await prisma.user.findUnique({
    where: { email: user.email },
    select: {
      id: true,
      name: true,
      email: true,
      householdId: true,
    },
  });

  if (!dbUser) {
    throw new Error("Usuário não vinculado a nenhuma casa.");
  }

  return {
    userId: dbUser.id,
    householdId: dbUser.householdId,
    email: dbUser.email,
    name: dbUser.name,
  };
}
