"use client";

import React, { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { IncomeStatus, PaymentType } from "@prisma/client";
import { CreditCard, Smartphone } from "lucide-react";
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
import { Switch } from "@/components/ui/switch";
import {
  useDashboard,
  type ShellBucketRule,
  type ShellPaymentMethod,
  type ShellUser,
} from "@/components/dashboard/dashboard-context";
import { createExpenseAction } from "@/actions/expense.actions";
import { createIncomeAction } from "@/actions/income.actions";

const INSTALLMENT_PRESETS = [2, 3, 4, 6, 10, 12];
const MONTH_SHORT = [
  "Jan",
  "Fev",
  "Mar",
  "Abr",
  "Mai",
  "Jun",
  "Jul",
  "Ago",
  "Set",
  "Out",
  "Nov",
  "Dez",
];

function formatCurrency(val: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(val);
}

function addMonthsLabel(month: number, year: number, offset: number) {
  const zero = year * 12 + (month - 1) + offset;
  const y = Math.floor(zero / 12);
  const m = zero % 12;
  return `${MONTH_SHORT[m]}/${String(y).slice(-2)}`;
}

export function NewExpenseDrawer({
  users,
  paymentMethods,
  bucketRules,
  currentUserId,
}: {
  users: ShellUser[];
  paymentMethods: ShellPaymentMethod[];
  bucketRules: ShellBucketRule[];
  currentUserId: string;
}) {
  const {
    isExpenseDrawerOpen,
    setExpenseDrawerOpen,
    prefill,
    activeMonth,
    activeYear,
    activeBuckets,
  } = useDashboard();

  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const submittingRef = useRef(false);
  const [mode, setMode] = useState<"expense" | "income">("expense");
  const [amountStr, setAmountStr] = useState("");
  const [description, setDescription] = useState("");
  const [selectedBucketId, setSelectedBucketId] = useState("");
  const [selectedPaymentId, setSelectedPaymentId] = useState(
    paymentMethods[0]?.id ?? ""
  );
  const [paidByUserId, setPaidByUserId] = useState(
    currentUserId || users[0]?.id || ""
  );
  const [isInstallment, setIsInstallment] = useState(false);
  const [totalInstallments, setTotalInstallments] = useState(2);
  const [installmentRuleMap, setInstallmentRuleMap] = useState<
    Record<number, string>
  >({});
  const [incomeStatus, setIncomeStatus] = useState<IncomeStatus>(
    IncomeStatus.CONFIRMED
  );
  const [isRecurringIncome, setIsRecurringIncome] = useState(false);

  const openBuckets = useMemo(
    () => activeBuckets.filter((b) => !b.isClosed),
    [activeBuckets]
  );

  useEffect(() => {
    if (!isExpenseDrawerOpen) return;
    setMode(prefill?.mode ?? "expense");
    setAmountStr(prefill?.amount ? String(prefill.amount).replace(".", ",") : "");
    setDescription(prefill?.description ?? "");
    const defaultBucket =
      prefill?.monthlyBucketId ?? openBuckets[0]?.id ?? "";
    setSelectedBucketId(defaultBucket);
    setSelectedPaymentId(paymentMethods[0]?.id ?? "");
    setPaidByUserId(currentUserId || users[0]?.id || "");
    setIsInstallment(false);
    setTotalInstallments(2);
    setInstallmentRuleMap({});
    setIncomeStatus(IncomeStatus.CONFIRMED);
    setIsRecurringIncome(false);
  }, [
    isExpenseDrawerOpen,
    prefill,
    openBuckets,
    paymentMethods,
    currentUserId,
    users,
  ]);

  const parsedAmount = useMemo(() => {
    const cleaned = amountStr.replace(/[^\d.,]/g, "").replace(",", ".");
    const num = Number(cleaned);
    return Number.isFinite(num) && num > 0 ? num : 0;
  }, [amountStr]);

  const primaryBucket = openBuckets.find((b) => b.id === selectedBucketId);

  const addQuickAmount = (delta: number) => {
    const next = parsedAmount + delta;
    setAmountStr(next.toFixed(2).replace(".", ","));
  };

  const installmentRows = useMemo(() => {
    if (!isInstallment || totalInstallments < 2) return [];
    const totalCents = Math.round(parsedAmount * 100);
    const base = Math.floor(totalCents / totalInstallments);
    const rem = totalCents % totalInstallments;
    const defaultRuleId =
      primaryBucket?.bucketRuleId ?? bucketRules[0]?.id ?? "";

    return Array.from({ length: totalInstallments }, (_, i) => {
      const num = i + 1;
      const cents = base + (i < rem ? 1 : 0);
      return {
        installmentNumber: num,
        label: addMonthsLabel(activeMonth, activeYear, i),
        amount: cents / 100,
        bucketRuleId: installmentRuleMap[num] ?? defaultRuleId,
      };
    });
  }, [
    isInstallment,
    totalInstallments,
    parsedAmount,
    activeMonth,
    activeYear,
    installmentRuleMap,
    primaryBucket,
    bucketRules,
  ]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current || isPending) return;

    if (amountStr.includes("-")) {
      toast.error("O valor não pode ser negativo.");
      return;
    }
    if (parsedAmount <= 0) {
      toast.error("Informe um valor maior que zero.");
      return;
    }
    if (description.trim().length > 160) {
      toast.error("A descrição deve ter no máximo 160 caracteres.");
      return;
    }

    submittingRef.current = true;
    startTransition(async () => {
      try {
        if (mode === "income") {
          await createIncomeAction({
            description: description.trim() || "Receita",
            amount: parsedAmount,
            status: incomeStatus,
            isRecurring: isRecurringIncome,
            month: prefill?.month ?? activeMonth,
            year: prefill?.year ?? activeYear,
            userId: paidByUserId,
          });
          toast.success(
            isRecurringIncome
              ? "Receita recorrente salva (repetirá todo mês)!"
              : "Receita lançada com sucesso!"
          );
        } else {
          if (!selectedBucketId) {
            toast.error("Selecione o balde de origem.");
            return;
          }
          if (!selectedPaymentId) {
            toast.error("Selecione o meio de pagamento.");
            return;
          }
          const finalDesc =
            description.trim() ||
            `Gasto em ${primaryBucket?.name ?? "Geral"}`;

          await createExpenseAction({
            description: finalDesc,
            amount: parsedAmount,
            date: new Date(),
            month: prefill?.month ?? activeMonth,
            year: prefill?.year ?? activeYear,
            monthlyBucketId: selectedBucketId,
            paymentMethodId: selectedPaymentId,
            paidByUserId,
            totalInstallments: isInstallment ? totalInstallments : 1,
            installments: isInstallment
              ? installmentRows.map((row) => ({
                  installmentNumber: row.installmentNumber,
                  bucketRuleId: row.bucketRuleId,
                }))
              : undefined,
          });
          toast.success(
            isInstallment
              ? `Compra em ${totalInstallments}x registrada!`
              : "Gasto registrado com sucesso!"
          );
        }
        setExpenseDrawerOpen(false);
        router.refresh();
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : "Erro ao salvar lançamento."
        );
      } finally {
        submittingRef.current = false;
      }
    });
  };

  return (
    <Drawer open={isExpenseDrawerOpen} onOpenChange={setExpenseDrawerOpen}>
      <DrawerContent className="flex flex-col max-h-[88dvh] max-w-md mx-auto bg-card">
        <DrawerHeader className="shrink-0 pb-2">
          <DrawerTitle className="text-center text-base font-semibold text-foreground">
            Novo Lançamento
          </DrawerTitle>
          <div className="mt-2 grid grid-cols-2 rounded-xl bg-muted p-1">
            <button
              type="button"
              onClick={() => setMode("expense")}
              className={`rounded-lg py-2 text-sm font-semibold transition ${
                mode === "expense"
                  ? "bg-card text-emerald-700 dark:text-emerald-400 shadow-sm"
                  : "text-muted-foreground"
              }`}
            >
              Gasto Real
            </button>
            <button
              type="button"
              onClick={() => setMode("income")}
              className={`rounded-lg py-2 text-sm font-semibold transition ${
                mode === "income"
                  ? "bg-card text-emerald-700 dark:text-emerald-400 shadow-sm"
                  : "text-muted-foreground"
              }`}
            >
              Receita
            </button>
          </div>
        </DrawerHeader>

        <form
          onSubmit={handleSubmit}
          className="flex flex-col flex-1 min-h-0"
        >
          <div className="flex-1 overflow-y-auto px-4 pb-4 space-y-4">
          {/* Valor */}
          <div className="text-center space-y-2">
            <div className="relative flex items-center justify-center">
              <span className="text-xl font-semibold text-muted-foreground mr-1">
                R$
              </span>
              <input
                type="text"
                inputMode="decimal"
                placeholder="0,00"
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                className="w-44 text-center text-4xl font-bold tabular-nums text-foreground bg-transparent outline-none placeholder:text-muted-foreground/50"
              />
            </div>
            <div className="flex justify-center gap-2">
              {[10, 50, 100].map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => addQuickAmount(v)}
                  className="rounded-full border border-border bg-muted px-3 py-1 text-xs font-medium text-foreground/90 active:scale-95"
                >
                  +R$ {v}
                </button>
              ))}
            </div>
          </div>

          {/* Descrição */}
          <div className="space-y-1">
            <Label htmlFor="desc" className="text-xs text-muted-foreground">
              Descrição (opcional)
            </Label>
            <Input
              id="desc"
              maxLength={160}
              placeholder={
                mode === "income"
                  ? "Ex: Salário, Freela..."
                  : "Ex: Supermercado, Ração... (se vazio, usa o balde)"
              }
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="bg-muted border-border"
            />
          </div>

          {mode === "income" ? (
            <div className="space-y-3">
              <div className="space-y-2">
                <Label className="text-xs text-muted-foreground">Status da Entrada</Label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setIncomeStatus(IncomeStatus.CONFIRMED)}
                    className={`rounded-xl border p-2.5 text-sm font-medium ${
                      incomeStatus === IncomeStatus.CONFIRMED
                        ? "border-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300"
                        : "border-border text-muted-foreground"
                    }`}
                  >
                    ✓ Recebida
                  </button>
                  <button
                    type="button"
                    onClick={() => setIncomeStatus(IncomeStatus.EXPECTED)}
                    className={`rounded-xl border p-2.5 text-sm font-medium ${
                      incomeStatus === IncomeStatus.EXPECTED
                        ? "border-amber-500 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300"
                        : "border-border text-muted-foreground"
                    }`}
                  >
                    ⏱ Prevista
                  </button>
                </div>
              </div>

              <div
                onClick={() => setIsRecurringIncome((v) => !v)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setIsRecurringIncome((v) => !v);
                  }
                }}
                className={`flex items-center justify-between rounded-xl border p-3 cursor-pointer select-none transition ${
                  isRecurringIncome
                    ? "border-emerald-500 bg-emerald-50/40 dark:bg-emerald-950/40 ring-1 ring-emerald-500/30"
                    : "border-border bg-muted/70"
                }`}
              >
                <div>
                  <p className="text-sm font-semibold text-foreground">
                    Receita recorrente (todo mês)
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Aparece automaticamente como prevista nos próximos meses
                  </p>
                </div>
                <div onClick={(e) => e.stopPropagation()}>
                  <Switch
                    checked={isRecurringIncome}
                    onCheckedChange={setIsRecurringIncome}
                  />
                </div>
              </div>
            </div>
          ) : (
            <>
              {/* Balde de Origem */}
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Balde de Origem</Label>
                <div className="grid grid-cols-2 gap-2 max-h-40 overflow-y-auto pr-1">
                  {openBuckets.map((b) => {
                    const selected = b.id === selectedBucketId;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => setSelectedBucketId(b.id)}
                        className={`rounded-xl border p-2.5 text-left transition ${
                          selected
                            ? "border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/50 ring-1 ring-emerald-600"
                            : "border-border bg-card"
                        }`}
                      >
                        <div className="flex items-center gap-1.5 text-sm font-semibold text-foreground truncate">
                          <span>{b.icon}</span>
                          <span className="truncate">{b.name}</span>
                        </div>
                        <div className="text-xs tabular-nums text-muted-foreground mt-0.5">
                          Resta {formatCurrency(b.remaining)}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Meio de Pagamento */}
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">
                  Meio de Pagamento
                </Label>
                <div className="flex flex-wrap gap-2">
                  {paymentMethods.map((pm) => {
                    const selected = pm.id === selectedPaymentId;
                    return (
                      <button
                        key={pm.id}
                        type="button"
                        onClick={() => setSelectedPaymentId(pm.id)}
                        className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                          selected
                            ? "border-emerald-600 bg-emerald-600 text-white"
                            : "border-border bg-card text-foreground/90"
                        }`}
                      >
                        {pm.type === PaymentType.CREDIT_CARD ? (
                          <CreditCard className="h-3.5 w-3.5" />
                        ) : (
                          <Smartphone className="h-3.5 w-3.5" />
                        )}
                        {pm.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Parcelamento Flexível */}
              <div
                onClick={() => setIsInstallment((v) => !v)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setIsInstallment((v) => !v);
                  }
                }}
                className={`rounded-xl border p-3 space-y-3 transition-all cursor-pointer select-none ${
                  isInstallment
                    ? "border-emerald-500 bg-emerald-50/40 dark:bg-emerald-950/40 ring-1 ring-emerald-500/30"
                    : "border-border bg-muted/70 hover:border-stone-300"
                }`}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      Compra Parcelada (Nx)
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {isInstallment
                        ? "Escolha o balde individual para cada parcela abaixo"
                        : "Toque aqui para parcelar entre 2x e 12x"}
                    </p>
                  </div>
                  <div onClick={(e) => e.stopPropagation()}>
                    <Switch
                      checked={isInstallment}
                      onCheckedChange={setIsInstallment}
                    />
                  </div>
                </div>

                {isInstallment && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="space-y-3 pt-1 animate-in fade-in slide-in-from-top-1 duration-150"
                  >
                    <div className="flex flex-wrap gap-1.5">
                      {INSTALLMENT_PRESETS.map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setTotalInstallments(n)}
                          className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                            totalInstallments === n
                              ? "bg-emerald-600 text-white"
                              : "bg-card border border-border text-foreground/90"
                          }`}
                        >
                          {n}x
                        </button>
                      ))}
                    </div>

                    <div className="space-y-1.5 max-h-36 overflow-y-auto">
                      {installmentRows.map((row) => (
                        <div
                          key={row.installmentNumber}
                          className="flex items-center justify-between gap-2 rounded-lg bg-card border border-border px-2.5 py-1.5 text-xs"
                        >
                          <div className="min-w-0">
                            <span className="font-semibold text-foreground">
                              {row.installmentNumber}/{totalInstallments}
                            </span>{" "}
                            <span className="text-muted-foreground">
                              · {row.label}
                            </span>
                            <div className="tabular-nums font-medium text-emerald-700 dark:text-emerald-400">
                              {formatCurrency(row.amount)}
                            </div>
                          </div>
                          <select
                            value={row.bucketRuleId}
                            onChange={(e) =>
                              setInstallmentRuleMap((prev) => ({
                                ...prev,
                                [row.installmentNumber]: e.target.value,
                              }))
                            }
                            className="rounded-md border border-border bg-muted px-2 py-1 text-xs text-foreground max-w-[140px]"
                          >
                            {bucketRules.map((rule) => (
                              <option key={rule.id} value={rule.id}>
                                {rule.icon} {rule.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </>
          )}

          {/* Quem pagou / recebeu */}
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">
              {mode === "income" ? "Quem recebeu?" : "Quem pagou?"}
            </Label>
            <div className="grid grid-cols-2 gap-2">
              {users.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => setPaidByUserId(u.id)}
                  className={`rounded-xl border py-2.5 text-sm font-semibold transition ${
                    paidByUserId === u.id
                      ? "border-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300"
                      : "border-border bg-card text-muted-foreground"
                  }`}
                >
                  {u.name}
                </button>
              ))}
            </div>
          </div>

          </div>

          <div className="shrink-0 border-t border-border/60 bg-card px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <Button
              type="submit"
              disabled={isPending}
              className="w-full h-12 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-base font-semibold"
            >
              {isPending
                ? "Salvando..."
                : mode === "income"
                  ? "Salvar Receita"
                  : "Confirmar Gasto"}
            </Button>
          </div>
        </form>
      </DrawerContent>
    </Drawer>
  );
}
