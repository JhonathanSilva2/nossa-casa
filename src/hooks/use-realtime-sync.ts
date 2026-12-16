"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

/**
 * Assina mudanças em tempo real nas tabelas financeiras da casa via Supabase Realtime
 * e dispara `router.refresh()` para atualizar os Server Components automaticamente.
 */
export function useRealtimeSync(householdId: string) {
  const router = useRouter();

  useEffect(() => {
    if (
      !householdId ||
      !process.env.NEXT_PUBLIC_SUPABASE_URL ||
      !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    ) {
      return;
    }

    const supabase = createClient();
    const tables = ["Expense", "MonthlyBucket", "Income", "ChecklistItem"];

    const channel = supabase.channel(`household-sync-${householdId}`);

    for (const table of tables) {
      channel.on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table,
          filter: `householdId=eq.${householdId}`,
        },
        () => {
          router.refresh();
        }
      );
    }

    channel.subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [householdId, router]);
}
