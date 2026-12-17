"use client";

import React, { useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowLeftRight } from "lucide-react";
import { toast } from "sonner";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { toggleChecklistItemAction } from "@/actions/checklist.actions";
import { useDashboard } from "@/components/dashboard/dashboard-context";

interface ChecklistEntry {
  id: string;
  title: string;
  subtitle: string | null;
  amount: number;
  isCompleted: boolean;
}

interface OverBudgetAlert {
  id: string;
  name: string;
  icon: string;
  remaining: number;
}

function formatBRL(v: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(v);
}

export function ChecklistCard({
  items,
  overBudgetBuckets,
}: {
  items: ChecklistEntry[];
  overBudgetBuckets: OverBudgetAlert[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const { openReallocate } = useDashboard();

  const pendingItems = items.filter((i) => !i.isCompleted);

  if (pendingItems.length === 0 && overBudgetBuckets.length === 0) {
    return null;
  }

  const handleToggle = (id: string, checked: boolean) => {
    startTransition(async () => {
      try {
        await toggleChecklistItemAction({ id, isCompleted: checked });
        toast.success("Movimentação conciliada!");
        router.refresh();
      } catch {
        toast.error("Erro ao atualizar checklist.");
      }
    });
  };

  return (
    <section className="rounded-2xl border border-amber-200 dark:border-amber-800/50 bg-amber-50/70 dark:bg-amber-950/35 p-4 space-y-3 shadow-sm">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          <h2 className="text-sm font-bold text-amber-950 dark:text-amber-200">
            Conciliação & Alertas
          </h2>
        </div>
        <span className="rounded-full bg-amber-200/70 dark:bg-amber-900/60 px-2 py-0.5 text-[11px] font-semibold text-amber-900 dark:text-amber-200">
          {pendingItems.length + overBudgetBuckets.length} pendente(s)
        </span>
      </div>

      {overBudgetBuckets.length > 0 && (
        <div className="space-y-2">
          {overBudgetBuckets.map((b) => (
            <div
              key={b.id}
              className="flex items-center justify-between gap-2 rounded-xl border border-red-200 dark:border-red-800/50 bg-red-50/90 dark:bg-red-950/40 px-3 py-2"
            >
              <div className="min-w-0">
                <p className="text-xs font-bold text-red-900 dark:text-red-200 truncate">
                  {b.icon} {b.name} estourou em{" "}
                  <span className="tabular-nums">
                    {formatBRL(Math.abs(b.remaining))}
                  </span>
                </p>
                <p className="text-[11px] text-red-700 dark:text-red-300">
                  Remaneje saldo de outro balde para equilibrar o mês.
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => openReallocate(b.id)}
                className="shrink-0 h-8 border-red-300 dark:border-red-700 bg-card text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/60 text-xs"
              >
                <ArrowLeftRight className="h-3.5 w-3.5 mr-1" />
                Remanejar
              </Button>
            </div>
          ))}
        </div>
      )}

      {pendingItems.length > 0 && (
        <div className="space-y-2">
          {pendingItems.map((item) => (
            <label
              key={item.id}
              className="flex items-start gap-3 rounded-xl border border-amber-200/80 dark:border-amber-800/40 bg-card p-3 cursor-pointer"
            >
              <Checkbox
                disabled={isPending}
                checked={item.isCompleted}
                onCheckedChange={(checked) =>
                  handleToggle(item.id, Boolean(checked))
                }
                className="mt-0.5"
              />
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-foreground leading-snug">
                  {item.title}
                </p>
                {item.subtitle && (
                  <p className="text-[11px] text-muted-foreground mt-0.5 truncate">
                    {item.subtitle}
                  </p>
                )}
              </div>
              <span className="shrink-0 text-xs font-bold tabular-nums text-amber-900 dark:text-amber-300">
                {formatBRL(item.amount)}
              </span>
            </label>
          ))}
        </div>
      )}
    </section>
  );
}
