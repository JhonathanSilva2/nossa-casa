"use client";

import React, { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useDashboard } from "@/components/dashboard/dashboard-context";
import { reallocateBudgetAction } from "@/actions/bucket.actions";

export function ReallocateDrawer() {
  const {
    isReallocateOpen,
    setReallocateOpen,
    reallocateToBucketId,
    activeBuckets,
  } = useDashboard();

  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [fromId, setFromId] = useState("");
  const [toId, setToId] = useState("");
  const [amountStr, setAmountStr] = useState("");

  const openBuckets = activeBuckets.filter((b) => !b.isClosed);

  useEffect(() => {
    if (!isReallocateOpen) return;
    const target = reallocateToBucketId ?? openBuckets[0]?.id ?? "";
    const source = openBuckets.find((b) => b.id !== target)?.id ?? "";
    setToId(target);
    setFromId(source);
    setAmountStr("");
  }, [isReallocateOpen, reallocateToBucketId, openBuckets]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(amountStr.replace(",", "."));
    if (!Number.isFinite(amount) || amount <= 0) {
      toast.error("Informe um valor válido.");
      return;
    }
    startTransition(async () => {
      try {
        await reallocateBudgetAction({
          fromMonthlyBucketId: fromId,
          toMonthlyBucketId: toId,
          amount,
        });
        toast.success("Saldo remanejado com sucesso!");
        setReallocateOpen(false);
        router.refresh();
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : "Erro ao remanejar saldo."
        );
      }
    });
  };

  return (
    <Drawer open={isReallocateOpen} onOpenChange={setReallocateOpen}>
      <DrawerContent className="max-w-md mx-auto bg-card">
        <DrawerHeader>
          <DrawerTitle className="text-center text-base">
            Remanejar Saldo entre Baldes
          </DrawerTitle>
        </DrawerHeader>
        <form onSubmit={handleSubmit} className="px-4 pb-6 space-y-4">
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Tirar de qual balde?</Label>
            <select
              value={fromId}
              onChange={(e) => setFromId(e.target.value)}
              className="w-full rounded-xl border border-border bg-muted p-2.5 text-sm"
            >
              {openBuckets.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.icon} {b.name} (Resta R$ {b.remaining.toFixed(2)})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Enviar para qual balde?</Label>
            <select
              value={toId}
              onChange={(e) => setToId(e.target.value)}
              className="w-full rounded-xl border border-border bg-muted p-2.5 text-sm"
            >
              {openBuckets.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.icon} {b.name} (Resta R$ {b.remaining.toFixed(2)})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Valor (R$)</Label>
            <Input
              type="text"
              inputMode="decimal"
              placeholder="0,00"
              value={amountStr}
              onChange={(e) => setAmountStr(e.target.value)}
              className="text-lg font-semibold tabular-nums"
            />
          </div>

          <Button
            type="submit"
            disabled={isPending}
            className="w-full h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
          >
            {isPending ? "Remanejando..." : "Confirmar Remanejamento"}
          </Button>
        </form>
      </DrawerContent>
    </Drawer>
  );
}
