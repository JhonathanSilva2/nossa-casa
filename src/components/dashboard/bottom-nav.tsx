"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarRange,
  History,
  LayoutGrid,
  Plus,
  Settings,
} from "lucide-react";
import { useDashboard } from "@/components/dashboard/dashboard-context";
import { useRealtimeSync } from "@/hooks/use-realtime-sync";

export function BottomNav({ householdId }: { householdId: string }) {
  const pathname = usePathname();
  const { openNewExpense } = useDashboard();

  useRealtimeSync(householdId);

  const navItem = (href: string, label: string, Icon: React.ElementType) => {
    const active = pathname === href;
    return (
      <Link
        href={href}
        prefetch={true}
        className={`flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-medium transition ${
          active
            ? "text-emerald-600 dark:text-emerald-400"
            : "text-muted-foreground hover:text-foreground"
        }`}
      >
        <Icon className={`h-5 w-5 ${active ? "stroke-[2.25]" : ""}`} />
        <span>{label}</span>
      </Link>
    );
  };

  return (
    <nav className="fixed bottom-0 inset-x-0 z-40 border-t border-border bg-card/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto grid max-w-md grid-cols-5 items-center px-2">
        {navItem("/", "Painel", LayoutGrid)}
        {navItem("/historico", "Histórico", History)}

        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => openNewExpense({ mode: "expense" })}
            aria-label="Novo Lançamento"
            className="-mt-6 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-600 dark:bg-emerald-500 text-white shadow-lg shadow-emerald-600/30 ring-4 ring-background active:scale-95 transition"
          >
            <Plus className="h-7 w-7 stroke-[2.5]" />
          </button>
        </div>

        {navItem("/planejamento", "Planejar", CalendarRange)}
        {navItem("/config", "Config.", Settings)}
      </div>
    </nav>
  );
}
