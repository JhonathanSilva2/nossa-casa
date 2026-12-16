import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";

export interface HouseholdSession {
  userId: string;
  householdId: string;
  email: string;
  name: string;
  isFallbackSession: boolean;
}

/**
 * Obtém a sessão autenticada do Supabase e resolve o User + householdId no banco.
 * Enquanto o Supabase Auth não estiver ativado, utiliza automaticamente o usuário/casa
 * criado pelo `db:seed` como fallback de desenvolvimento.
 */
export async function requireHouseholdSession(): Promise<HouseholdSession> {
  try {
    if (
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    ) {
      const supabase = await createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user?.email) {
        const dbUser = await prisma.user.findUnique({
          where: { email: user.email },
          select: {
            id: true,
            name: true,
            email: true,
            householdId: true,
          },
        });

        if (dbUser) {
          return {
            userId: dbUser.id,
            householdId: dbUser.householdId,
            email: dbUser.email,
            name: dbUser.name,
            isFallbackSession: false,
          };
        }
      }
    }
  } catch {
    // Fallback silencioso para ambiente sem Auth configurado
  }

  const fallbackUser = await prisma.user.findFirst({
    orderBy: { email: "asc" },
    select: {
      id: true,
      name: true,
      email: true,
      householdId: true,
    },
  });

  if (!fallbackUser) {
    throw new Error(
      "Nenhum usuário encontrado no banco. Execute `npm run db:seed` primeiro."
    );
  }

  return {
    userId: fallbackUser.id,
    householdId: fallbackUser.householdId,
    email: fallbackUser.email,
    name: fallbackUser.name,
    isFallbackSession: true,
  };
}
