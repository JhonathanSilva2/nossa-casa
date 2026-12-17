"use client";

import React from "react";
import Link from "next/link";
import { RolloverPolicy } from "@prisma/client";

export interface VariableBucketCardData {
  id: string;
  name: string;
  icon: string;
  totalBudget: number;
  spent: number;
  remaining: number;
  usagePercent: number;
  isWarning: boolean;
  isOverBudget: boolean;
  storageAccountName: string;
  rolloverPolicy: RolloverPolicy;
}

function formatBRL(v: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(v);
}

export function BucketCarousel({
  buckets,
}: {
  buckets: VariableBucketCardData[];
}) {
  return (
    <section className="space-y-2.5">
      <div className="flex items-center justify-between px-1">
        <h2 className="text-sm font-bold text-foreground">
          Orçamentos Recorrentes
        </h2>
        <Link
          href="/planejamento"
          className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
        >
          Ver todos
        </Link>
      </div>

      <div className="flex gap-3 overflow-x-auto snap-x snap-mandatory pb-2 -mx-4 px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {buckets.map((b) => {
          const barColor = b.isOverBudget
            ? "bg-red-500"
            : b.isWarning
              ? "bg-amber-500"
              : "bg-emerald-500";
          const clampedPercent = Math.min(100, Math.max(0, b.usagePercent));

          return (
            <div
              key={b.id}
              className="snap-start shrink-0 w-[44vw] min-w-[168px] max-w-[190px] rounded-2xl border border-border bg-card p-3.5 shadow-sm flex flex-col justify-between gap-2.5"
            >
              <div className="flex items-center gap-1.5">
                <span className="text-lg">{b.icon}</span>
                <h3 className="text-sm font-bold text-foreground truncate">
                  {b.name}
                </h3>
              </div>

              <div className="space-y-1.5">
                <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${barColor}`}
                    style={{ width: `${clampedPercent}%` }}
                  />
                </div>
                <div>
                  <p
                    className={`text-sm font-bold tabular-nums ${
                      b.isOverBudget
                        ? "text-red-600 dark:text-red-400"
                        : "text-foreground"
                    }`}
                  >
                    {b.isOverBudget
                      ? `Estourou ${formatBRL(Math.abs(b.remaining))}`
                      : `Resta ${formatBRL(b.remaining)}`}
                  </p>
                  <p className="text-[11px] tabular-nums text-muted-foreground">
                    {formatBRL(b.spent)} / {formatBRL(b.totalBudget)}
                  </p>
                </div>
              </div>

              <div className="space-y-1 pt-1 border-t border-border/60">
                <p className="text-[10px] text-muted-foreground truncate">
                  📍 {b.storageAccountName}
                </p>
                <span className="inline-block rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                  {b.rolloverPolicy === RolloverPolicy.ACCUMULATE
                    ? "🔄 Acumula"
                    : "🛡️ Vai p/ Reserva"}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
