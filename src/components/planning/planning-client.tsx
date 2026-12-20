"use client";

import React, { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { BucketCategory, IncomeStatus, RolloverPolicy } from "@prisma/client";
import { Check, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useDashboard } from "@/components/dashboard/dashboard-context";
import {
  confirmIncomeAction,
  deleteIncomeAction,
} from "@/actions/income.actions";
import { createBucketRuleAction } from "@/actions/config.actions";
import {
  deleteBucketRuleAction,
  toggleBucketRuleActiveAction,
  updateBucketRuleAction,
} from "@/actions/bucket.actions";

function formatBRL(v: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(v);
}

export function PlanningClient({
  month,
  year,
  summary,
  incomes,
  bucketRules,
  accounts,
}: {
  month: number;
  year: number;
  summary: {
    confirmedIncome: number;
    totalIncome: number;
    totalBudget: number;
    freeToAllocate: number;
  };
  incomes: Array<{
    id: string;
    description: string;
    amount: number;
    status: IncomeStatus;
    isRecurring: boolean;
    expectedDay: number | null;
    userName: string;
  }>;
  bucketRules: Array<{
    id: string;
    name: string;
    icon: string;
    categoryType: BucketCategory;
    defaultAmount: number;
    dueDay: number | null;
    rolloverPolicy: RolloverPolicy;
    isActive: boolean;
    storageAccountId: string;
    storageAccountName: string;
  }>;
  accounts: Array<{ id: string; name: string }>;
}) {
  const router = useRouter();
  const { openNewExpense } = useDashboard();
  const [isPending, startTransition] = useTransition();

  const [showNewBucket, setShowNewBucket] = useState(false);
  const [name, setName] = useState("");
  const [icon, setIcon] = useState("📦");
  const [categoryType, setCategoryType] = useState<BucketCategory>(
    BucketCategory.VARIABLE
  );
  const [defaultAmount, setDefaultAmount] = useState("");
  const [initialBalance, setInitialBalance] = useState("");
  const [dueDay, setDueDay] = useState("");
  const [rolloverPolicy, setRolloverPolicy] = useState<RolloverPolicy>(
    RolloverPolicy.TRANSFER_TO_EMERGENCY
  );
  const [storageAccountId, setStorageAccountId] = useState(
    accounts[0]?.id ?? ""
  );

  const [editingRuleId, setEditingRuleId] = useState<string | null>(null);
  const [editAmount, setEditAmount] = useState("");
  const [confirmDeleteRuleId, setConfirmDeleteRuleId] = useState<string | null>(
    null
  );

  const handleConfirmIncome = (id: string) => {
    startTransition(async () => {
      try {
        await confirmIncomeAction({ id });
        toast.success("Receita confirmada!");
      } catch {
        toast.error("Erro ao confirmar receita.");
      }
    });
  };

  const handleDeleteIncome = (id: string) => {
    startTransition(async () => {
      try {
        await deleteIncomeAction(id);
        toast.success("Receita removida.");
      } catch {
        toast.error("Erro ao remover receita.");
      }
    });
  };

  const handleCreateBucket = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(defaultAmount.replace(",", "."));
    const initial = initialBalance.trim()
      ? Number(initialBalance.replace(",", "."))
      : 0;
    if (!name.trim() || !Number.isFinite(amount) || amount < 0) {
      toast.error("Preencha nome e valor mensal válido.");
      return;
    }
    if (!Number.isFinite(initial) || initial < 0) {
      toast.error("Informe um saldo inicial válido (ou deixe em branco).");
      return;
    }
    if (!storageAccountId) {
      toast.error(
        "Cadastre primeiro uma Conta/Caixinha na aba Config. antes de criar um balde."
      );
      return;
    }
    startTransition(async () => {
      try {
        await createBucketRuleAction({
          name: name.trim(),
          icon: icon.trim() || "📦",
          categoryType,
          defaultAmount: amount,
          initialBalance: initial,
          dueDay: dueDay ? Number(dueDay) : null,
          rolloverPolicy,
          storageAccountId,
          month,
          year,
        });
        toast.success("Balde criado com sucesso!");
        setShowNewBucket(false);
        setName("");
        setDefaultAmount("");
        setInitialBalance("");
        router.refresh();
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : "Erro ao criar balde."
        );
      }
    });
  };

  const handleToggleActive = (bucketRuleId: string, isActive: boolean) => {
    startTransition(async () => {
      try {
        await toggleBucketRuleActiveAction({ bucketRuleId, isActive });
        toast.success(isActive ? "Balde ativado!" : "Balde inativado!");
        router.refresh();
      } catch {
        toast.error("Erro ao alterar status do balde.");
      }
    });
  };

  const handleDeleteRule = (bucketRuleId: string, ruleName: string) => {
    startTransition(async () => {
      try {
        await deleteBucketRuleAction(bucketRuleId);
        toast.success(`Balde "${ruleName}" excluído!`);
        setConfirmDeleteRuleId(null);
        router.refresh();
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : "Erro ao excluir balde."
        );
      }
    });
  };

  const handleSaveEditRule = (bucketRuleId: string) => {
    const amount = Number(editAmount.replace(",", "."));
    if (!Number.isFinite(amount) || amount < 0) {
      toast.error("Informe um valor válido.");
      return;
    }
    startTransition(async () => {
      try {
        await updateBucketRuleAction({
          bucketRuleId,
          defaultAmount: amount,
          currentMonth: month,
          currentYear: year,
        });
        toast.success("Balde atualizado a partir do mês atual!");
        setEditingRuleId(null);
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : "Erro ao atualizar balde."
        );
      }
    });
  };

  const confirmedPct =
    summary.totalIncome > 0
      ? Math.min(100, Math.round((summary.confirmedIncome / summary.totalIncome) * 100))
      : 0;

  return (
    <div className="space-y-5">
      {/* Card Resumo de Planejamento */}
      <section className="rounded-2xl border border-border bg-card p-4 shadow-sm space-y-3">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-muted-foreground">
            Receitas Confirmadas vs. Previstas
          </span>
          <span className="font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
            {confirmedPct}%
          </span>
        </div>
        <div className="h-2.5 w-full rounded-full bg-amber-100 overflow-hidden">
          <div
            className="h-full bg-emerald-600 rounded-full transition-all"
            style={{ width: `${confirmedPct}%` }}
          />
        </div>
        <div className="grid grid-cols-2 gap-3 pt-1">
          <div className="rounded-xl bg-muted p-2.5">
            <p className="text-[11px] text-muted-foreground">Distribuído nos Baldes</p>
            <p className="text-sm font-bold tabular-nums text-foreground">
              {formatBRL(summary.totalBudget)}
            </p>
          </div>
          <div
            className={`rounded-xl p-2.5 ${
              summary.freeToAllocate < 0 ? "bg-red-50" : "bg-emerald-50/70 dark:bg-emerald-950/50"
            }`}
          >
            <p className="text-[11px] text-muted-foreground">Livre para Alocar</p>
            <p
              className={`text-sm font-bold tabular-nums ${
                summary.freeToAllocate < 0
                  ? "text-red-700 dark:text-red-400"
                  : "text-emerald-800 dark:text-emerald-300"
              }`}
            >
              {formatBRL(summary.freeToAllocate)}
            </p>
          </div>
        </div>
      </section>

      {/* Seção Receitas */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-sm font-bold text-foreground">Receitas do Mês</h2>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => openNewExpense({ mode: "income", month, year })}
            className="h-8 text-xs border-emerald-200 text-emerald-700 dark:text-emerald-400"
          >
            <Plus className="h-3.5 w-3.5 mr-1" />
            Nova Receita
          </Button>
        </div>

        <div className="rounded-2xl border border-border bg-card divide-y divide-border/60 shadow-sm">
          {incomes.length === 0 ? (
            <p className="p-4 text-center text-xs text-muted-foreground">
              Nenhuma receita lançada neste mês.
            </p>
          ) : (
            incomes.map((inc) => (
              <div
                key={inc.id}
                className="flex items-center justify-between gap-2 p-3.5"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-foreground truncate">
                    {inc.description}
                    {inc.isRecurring && (
                      <span className="ml-1.5 rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                        🔄 Todo mês
                      </span>
                    )}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {inc.userName} ·{" "}
                    {inc.status === IncomeStatus.CONFIRMED ? (
                      <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                        ✓ Recebido
                      </span>
                    ) : (
                      <span className="text-amber-700 dark:text-amber-400 font-semibold">
                        ⏱ Previsto
                      </span>
                    )}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-sm font-bold tabular-nums text-foreground">
                    {formatBRL(inc.amount)}
                  </span>
                  {inc.status === IncomeStatus.EXPECTED && (
                    <Button
                      type="button"
                      size="sm"
                      disabled={isPending}
                      onClick={() => handleConfirmIncome(inc.id)}
                      className="h-7 px-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs"
                    >
                      <Check className="h-3.5 w-3.5 mr-1" />
                      Confirmar
                    </Button>
                  )}
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleDeleteIncome(inc.id)}
                    className="p-1 text-muted-foreground hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Seção Regras de Baldes */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-sm font-bold text-foreground">
            Baldes Recorrentes
          </h2>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setShowNewBucket((v) => !v)}
            className="h-8 text-xs border-emerald-200 text-emerald-700 dark:text-emerald-400"
          >
            <Plus className="h-3.5 w-3.5 mr-1" />
            Novo Balde
          </Button>
        </div>

        {showNewBucket && (
          <form
            onSubmit={handleCreateBucket}
            className="rounded-2xl border border-emerald-200 bg-card p-4 space-y-3 shadow-sm"
          >
            <div className="grid grid-cols-4 gap-2">
              <div>
                <Label className="text-xs">Ícone</Label>
                <Input value={icon} onChange={(e) => setIcon(e.target.value)} />
              </div>
              <div className="col-span-3">
                <Label className="text-xs">Nome do Balde</Label>
                <Input
                  placeholder="Ex: Combustível"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label className="text-xs">Meta Mensal (R$)</Label>
                <Input
                  inputMode="decimal"
                  placeholder="250,00"
                  value={defaultAmount}
                  onChange={(e) => setDefaultAmount(e.target.value)}
                />
              </div>
              <div>
                <Label className="text-xs">Já tem na caixinha (R$)</Label>
                <Input
                  inputMode="decimal"
                  placeholder="0,00 (opcional)"
                  value={initialBalance}
                  onChange={(e) => setInitialBalance(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label className="text-xs">Tipo</Label>
                <select
                  value={categoryType}
                  onChange={(e) =>
                    setCategoryType(e.target.value as BucketCategory)
                  }
                  className="w-full h-9 rounded-md border border-border bg-card px-2 text-xs"
                >
                  <option value={BucketCategory.VARIABLE}>Variável</option>
                  <option value={BucketCategory.FIXED_BILL}>Conta Fixa</option>
                </select>
              </div>
              <div>
                <Label className="text-xs">Política de Sobra</Label>
                <select
                  value={rolloverPolicy}
                  onChange={(e) =>
                    setRolloverPolicy(e.target.value as RolloverPolicy)
                  }
                  className="w-full h-9 rounded-md border border-border bg-card px-2 text-xs"
                >
                  <option value={RolloverPolicy.TRANSFER_TO_EMERGENCY}>
                    Vai p/ Reserva
                  </option>
                  <option value={RolloverPolicy.ACCUMULATE}>Acumula</option>
                </select>
              </div>
            </div>

            <div>
              <Label className="text-xs">Onde o dinheiro fica (Custódia)</Label>
              {accounts.length === 0 ? (
                <p className="mt-1 rounded-md border border-amber-300 bg-amber-50 dark:bg-amber-950/40 px-2 py-1.5 text-[11px] text-amber-800 dark:text-amber-300">
                  Nenhuma conta. Cadastre em{" "}
                  <a href="/config" className="underline font-semibold">
                    Config.
                  </a>
                </p>
              ) : (
                <select
                  value={storageAccountId}
                  onChange={(e) => setStorageAccountId(e.target.value)}
                  className="w-full h-9 rounded-md border border-border bg-card px-2 text-xs"
                >
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {categoryType === BucketCategory.FIXED_BILL && (
              <div>
                <Label className="text-xs">Dia de Vencimento</Label>
                <Input
                  type="number"
                  min={1}
                  max={31}
                  placeholder="10"
                  value={dueDay}
                  onChange={(e) => setDueDay(e.target.value)}
                />
              </div>
            )}

            <Button
              type="submit"
              disabled={isPending}
              className="w-full bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              Criar Balde
            </Button>
          </form>
        )}

        <p className="text-[11px] text-muted-foreground px-1">
          Alterações de valor valem a partir do mês atual, preservando meses
          fechados.
        </p>

        <div className="rounded-2xl border border-border bg-card divide-y divide-border/60 shadow-sm">
          {bucketRules.map((rule) => (
            <div
              key={rule.id}
              className={`p-3.5 space-y-2 transition ${
                rule.isActive ? "" : "opacity-55 bg-muted/70"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-foreground truncate">
                    {rule.icon} {rule.name}{" "}
                    {!rule.isActive && (
                      <span className="ml-1 rounded bg-stone-200 px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                        Inativo
                      </span>
                    )}
                  </p>
                  <p className="text-[11px] text-muted-foreground truncate">
                    📍 {rule.storageAccountName} ·{" "}
                    {rule.rolloverPolicy === RolloverPolicy.ACCUMULATE
                      ? "🔄 Acumula"
                      : "🛡️ Vai p/ Reserva"}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-sm font-bold tabular-nums text-foreground">
                    {formatBRL(rule.defaultAmount)}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setEditingRuleId(
                        editingRuleId === rule.id ? null : rule.id
                      );
                      setEditAmount(String(rule.defaultAmount));
                    }}
                    className="h-7 px-2 text-xs text-emerald-700 dark:text-emerald-400"
                  >
                    Editar
                  </Button>
                  <Switch
                    disabled={isPending}
                    checked={rule.isActive}
                    onCheckedChange={(checked) =>
                      handleToggleActive(rule.id, Boolean(checked))
                    }
                    aria-label={`Ativar ou inativar ${rule.name}`}
                  />
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() =>
                      setConfirmDeleteRuleId(
                        confirmDeleteRuleId === rule.id ? null : rule.id
                      )
                    }
                    aria-label={`Excluir ${rule.name}`}
                    className="p-1 text-muted-foreground hover:text-red-600 dark:hover:text-red-400 transition"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {confirmDeleteRuleId === rule.id && (
                <div className="flex items-center justify-between gap-2 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 px-3 py-2 text-xs">
                  <span className="text-red-800 dark:text-red-300">
                    Excluir <strong>{rule.name}</strong> permanentemente?
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteRuleId(null)}
                      className="rounded-md px-2 py-1 text-muted-foreground hover:bg-muted"
                    >
                      Não
                    </button>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleDeleteRule(rule.id, rule.name)}
                      className="rounded-md bg-red-600 px-2.5 py-1 font-semibold text-white hover:bg-red-700"
                    >
                      Excluir
                    </button>
                  </div>
                </div>
              )}

              {editingRuleId === rule.id && (
                <div className="flex items-center gap-2 pt-1">
                  <Input
                    inputMode="decimal"
                    value={editAmount}
                    onChange={(e) => setEditAmount(e.target.value)}
                    className="h-8 text-xs tabular-nums"
                  />
                  <Button
                    type="button"
                    size="sm"
                    disabled={isPending}
                    onClick={() => handleSaveEditRule(rule.id)}
                    className="h-8 bg-emerald-600 text-white text-xs"
                  >
                    Salvar
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
