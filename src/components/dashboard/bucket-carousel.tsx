"use client";

import React, { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { RolloverPolicy } from "@prisma/client";
import { ArrowDownToLine, CheckCircle2, LayoutGrid, Rows3 } from "lucide-react";
import { toast } from "sonner";
import { toggleFixedBillPaidAction } from "@/actions/bucket.actions";

export interface VariableBucketCardData {
  id: string;
  name: string;
  icon: string;
  allocatedAmount: number;
  carriedOver: number;
  totalBudget: number;
  spent: number;
  remaining: number;
  usagePercent: number;
  isWarning: boolean;
  isOverBudget: boolean;
  isPaid: boolean;
  isClosed: boolean;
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
  const router = useRouter();
  const [viewMode, setViewMode] = useState<"grid" | "carousel">("grid");
  const [isPending, startTransition] = useTransition();
  const [optimisticFunded, setOptimisticFunded] = useState<
    Record<string, boolean>
  >({});

  const handleToggleFund = (b: VariableBucketCardData, nextPaid: boolean) => {
    if (b.isClosed) return;
    setOptimisticFunded((prev) => ({ ...prev, [b.id]: nextPaid }));

    startTransition(async () => {
      try {
        await toggleFixedBillPaidAction({
          monthlyBucketId: b.id,
          isPaid: nextPaid,
        });
        toast.success(
          nextPaid
            ? `${formatBRL(b.allocatedAmount)} enviado para ${b.name}!`
            : `Envio do mês desfeito em ${b.name}.`
        );
        router.refresh();
      } catch (err) {
        setOptimisticFunded((prev) => ({ ...prev, [b.id]: b.isPaid }));
        toast.error(
          err instanceof Error ? err.message : "Erro ao atualizar envio."
        );
      }
    });
  };

  return (
    <section className="space-y-2.5">
      <div className="flex items-center justify-between px-1">
        <h2 className="text-sm font-bold text-foreground">
          Baldes & Caixinhas ({buckets.length})
        </h2>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              setViewMode((v) => (v === "grid" ? "carousel" : "grid"))
            }
            className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-2 py-1 text-[11px] font-medium text-muted-foreground hover:text-foreground transition"
            title={
              viewMode === "grid"
                ? "Mudar para carrossel horizontal"
                : "Ver todos em grade"
            }
          >
            {viewMode === "grid" ? (
              <>
                <Rows3 className="h-3 w-3" />
                Carrossel
              </>
            ) : (
              <>
                <LayoutGrid className="h-3 w-3" />
                Grade
              </>
            )}
          </button>
          <Link
            href="/planejamento"
            className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
          >
            Gerenciar
          </Link>
        </div>
      </div>

      <div
        className={
          viewMode === "grid"
            ? "grid grid-cols-2 gap-3"
            : "flex gap-3 overflow-x-auto snap-x snap-mandatory pb-2 -mx-4 px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        }
      >
        {buckets.map((b) => {
          const isFunded = optimisticFunded[b.id] ?? b.isPaid;
          const fundedTotal =
            b.carriedOver + (isFunded ? b.allocatedAmount : 0);
          const inCaixinha = Number((fundedTotal - b.spent).toFixed(2));
          const isNegative = inCaixinha < 0;
          const pct =
            fundedTotal > 0
              ? Math.min(100, Math.max(0, Math.round((b.spent / fundedTotal) * 100)))
              : b.spent > 0
                ? 100
                : 0;
          const barColor = isNegative
            ? "bg-red-500"
            : pct >= 80
              ? "bg-amber-500"
              : "bg-emerald-500";

          return (
            <div
              key={b.id}
              className={`${
                viewMode === "carousel"
                  ? "snap-start shrink-0 w-[44vw] min-w-[168px] max-w-[190px]"
                  : "w-full"
              } rounded-2xl border border-border bg-card p-3.5 shadow-sm flex flex-col justify-between gap-2.5`}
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
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <div>
                  <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                    {isNegative ? "Saldo Negativo" : "Na Caixinha"}
                  </p>
                  <p
                    className={`text-base font-extrabold tabular-nums ${
                      isNegative
                        ? "text-red-600 dark:text-red-400"
                        : "text-emerald-600 dark:text-emerald-400"
                    }`}
                  >
                    {formatBRL(inCaixinha)}
                  </p>
                  <p className="text-[11px] tabular-nums text-muted-foreground mt-0.5">
                    Gasto:{" "}
                    <strong className="text-foreground">
                      {formatBRL(b.spent)}
                    </strong>
                  </p>
                  <p className="text-[10px] tabular-nums text-muted-foreground/80">
                    Meta mês: {formatBRL(b.allocatedAmount)}
                  </p>
                </div>
              </div>

              {!b.isClosed && b.allocatedAmount > 0 && (
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => handleToggleFund(b, !isFunded)}
                  className={`w-full inline-flex items-center justify-center gap-1 rounded-xl px-2 py-1.5 text-[11px] font-semibold transition active:scale-95 ${
                    isFunded
                      ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60"
                      : "bg-emerald-600 hover:bg-emerald-700 text-white"
                  }`}
                >
                  {isFunded ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Enviado
                    </>
                  ) : (
                    <>
                      <ArrowDownToLine className="h-3.5 w-3.5" />
                      Enviar {formatBRL(b.allocatedAmount)}
                    </>
                  )}
                </button>
              )}

              <div className="pt-1 border-t border-border/60">
                <p className="text-[10px] text-muted-foreground truncate">
                  📍 {b.storageAccountName}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
