"use client";

import React, { useState, useTransition } from "react";
import { PaymentType } from "@prisma/client";
import { Copy, Lock, Plus, Trash2, AlertOctagon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  createPaymentMethodAction,
  createStorageAccountAction,
  deletePaymentMethodAction,
  deleteStorageAccountAction,
} from "@/actions/config.actions";
import { closeMonthAction } from "@/actions/rollover.actions";
import {
  factoryResetHouseholdAction,
  resetCurrentMonthAction,
} from "@/actions/reset.actions";

export function ConfigClient({
  month,
  year,
  household,
  users,
  accounts,
  paymentMethods,
}: {
  month: number;
  year: number;
  household: { id: string; name: string; inviteCode: string } | null;
  users: Array<{ id: string; name: string; email: string }>;
  accounts: Array<{ id: string; name: string; ownerName: string }>;
  paymentMethods: Array<{
    id: string;
    name: string;
    type: PaymentType;
    closingDay: number | null;
    dueDay: number | null;
    linkedAccountName: string | null;
  }>;
}) {
  const [isPending, startTransition] = useTransition();

  // Nova conta
  const [accName, setAccName] = useState("");
  const [accOwner, setAccOwner] = useState("Conjunta");

  // Novo meio de pagamento
  const [pmName, setPmName] = useState("");
  const [pmType, setPmType] = useState<PaymentType>(PaymentType.DEBIT_PIX);
  const [pmAccountId, setPmAccountId] = useState(accounts[0]?.id ?? "");
  const [pmClosing, setPmClosing] = useState("");
  const [pmDue, setPmDue] = useState("");

  // Reset de fábrica
  const [zerarText, setZerarText] = useState("");

  const copyInvite = async () => {
    if (!household?.inviteCode) return;
    await navigator.clipboard.writeText(household.inviteCode);
    toast.success("Código de convite copiado!");
  };

  const handleAddAccount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!accName.trim()) return;
    startTransition(async () => {
      try {
        await createStorageAccountAction({
          name: accName.trim(),
          ownerName: accOwner.trim() || "Conjunta",
        });
        setAccName("");
        toast.success("Conta/Caixinha adicionada!");
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Erro ao adicionar.");
      }
    });
  };

  const handleAddPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pmName.trim()) return;
    startTransition(async () => {
      try {
        await createPaymentMethodAction({
          name: pmName.trim(),
          type: pmType,
          linkedAccountId:
            pmType === PaymentType.DEBIT_PIX ? pmAccountId || null : null,
          closingDay:
            pmType === PaymentType.CREDIT_CARD && pmClosing
              ? Number(pmClosing)
              : null,
          dueDay:
            pmType === PaymentType.CREDIT_CARD && pmDue ? Number(pmDue) : null,
        });
        setPmName("");
        setPmClosing("");
        setPmDue("");
        toast.success("Meio de pagamento adicionado!");
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Erro ao adicionar.");
      }
    });
  };

  const handleCloseMonth = () => {
    startTransition(async () => {
      try {
        await closeMonthAction({ month, year });
        toast.success(`Mês ${month}/${year} fechado e virada executada!`);
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : "Erro ao fechar o mês."
        );
      }
    });
  };

  const handleResetMonth = () => {
    startTransition(async () => {
      try {
        await resetCurrentMonthAction({ month, year });
        toast.success("Movimentações do mês atual limpas!");
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Erro ao limpar mês.");
      }
    });
  };

  const handleFactoryReset = () => {
    startTransition(async () => {
      try {
        await factoryResetHouseholdAction({
          confirmationText: zerarText as "ZERAR",
        });
        setZerarText("");
        toast.success("Reset de fábrica concluído.");
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : 'Digite "ZERAR" para confirmar.'
        );
      }
    });
  };

  return (
    <div className="space-y-5">
      {/* Casal / Nossa Casa */}
      <section className="rounded-2xl border border-border bg-card p-4 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-foreground">
              {household?.name ?? "Nossa Casa"}
            </h2>
            <p className="text-xs text-muted-foreground">
              {users.map((u) => u.name).join(" & ")}
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={copyInvite}
            className="h-8 text-xs"
          >
            <Copy className="h-3.5 w-3.5 mr-1" />
            Convite
          </Button>
        </div>
      </section>

      {/* Contas & Caixinhas */}
      <section className="rounded-2xl border border-border bg-card p-4 shadow-sm space-y-3">
        <h2 className="text-sm font-bold text-foreground">
          Contas & Caixinhas (Custódia)
        </h2>

        <div className="divide-y divide-border/60">
          {accounts.map((a) => (
            <div
              key={a.id}
              className="flex items-center justify-between py-2 text-sm"
            >
              <div>
                <p className="font-medium text-foreground">{a.name}</p>
                <p className="text-[11px] text-muted-foreground">{a.ownerName}</p>
              </div>
              <button
                type="button"
                disabled={isPending}
                onClick={() =>
                  startTransition(async () => {
                    await deleteStorageAccountAction(a.id);
                    toast.success("Conta removida.");
                  })
                }
                className="p-1.5 text-muted-foreground hover:text-red-600"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>

        <form onSubmit={handleAddAccount} className="grid grid-cols-3 gap-2 pt-1">
          <Input
            placeholder="Nome da conta/caixinha"
            value={accName}
            onChange={(e) => setAccName(e.target.value)}
            className="col-span-2 h-9 text-xs"
          />
          <Button
            type="submit"
            disabled={isPending}
            size="sm"
            className="h-9 bg-emerald-600 hover:bg-emerald-700 text-white text-xs"
          >
            <Plus className="h-3.5 w-3.5 mr-1" />
            Add
          </Button>
        </form>
      </section>

      {/* Meios de Pagamento */}
      <section className="rounded-2xl border border-border bg-card p-4 shadow-sm space-y-3">
        <h2 className="text-sm font-bold text-foreground">Meios de Pagamento</h2>

        <div className="divide-y divide-border/60">
          {paymentMethods.map((pm) => (
            <div
              key={pm.id}
              className="flex items-center justify-between py-2 text-sm"
            >
              <div>
                <p className="font-medium text-foreground">{pm.name}</p>
                <p className="text-[11px] text-muted-foreground">
                  {pm.type === PaymentType.CREDIT_CARD
                    ? `Crédito · Fecha dia ${pm.closingDay ?? "-"} · Vence dia ${pm.dueDay ?? "-"}`
                    : `Débito/Pix · ${pm.linkedAccountName ?? "Sem conta"}`}
                </p>
              </div>
              <button
                type="button"
                disabled={isPending}
                onClick={() =>
                  startTransition(async () => {
                    await deletePaymentMethodAction(pm.id);
                    toast.success("Meio de pagamento removido.");
                  })
                }
                className="p-1.5 text-muted-foreground hover:text-red-600"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>

        <form onSubmit={handleAddPayment} className="space-y-2 pt-1">
          <div className="grid grid-cols-2 gap-2">
            <Input
              placeholder="Ex: Crédito Itaú"
              value={pmName}
              onChange={(e) => setPmName(e.target.value)}
              className="h-9 text-xs"
            />
            <select
              value={pmType}
              onChange={(e) => setPmType(e.target.value as PaymentType)}
              className="h-9 rounded-md border border-border px-2 text-xs"
            >
              <option value={PaymentType.DEBIT_PIX}>Débito / Pix</option>
              <option value={PaymentType.CREDIT_CARD}>Cartão de Crédito</option>
            </select>
          </div>

          {pmType === PaymentType.DEBIT_PIX ? (
            <select
              value={pmAccountId}
              onChange={(e) => setPmAccountId(e.target.value)}
              className="w-full h-9 rounded-md border border-border px-2 text-xs"
            >
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  Conta vinculada: {a.name}
                </option>
              ))}
            </select>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <Input
                type="number"
                placeholder="Dia fechamento"
                value={pmClosing}
                onChange={(e) => setPmClosing(e.target.value)}
                className="h-9 text-xs"
              />
              <Input
                type="number"
                placeholder="Dia vencimento"
                value={pmDue}
                onChange={(e) => setPmDue(e.target.value)}
                className="h-9 text-xs"
              />
            </div>
          )}

          <Button
            type="submit"
            disabled={isPending}
            size="sm"
            className="w-full h-9 bg-emerald-600 hover:bg-emerald-700 text-white text-xs"
          >
            <Plus className="h-3.5 w-3.5 mr-1" />
            Adicionar Meio de Pagamento
          </Button>
        </form>
      </section>

      {/* Fechamento do Mês */}
      <section className="rounded-2xl border border-border bg-card p-4 shadow-sm space-y-2.5">
        <div className="flex items-center gap-2">
          <Lock className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
          <h2 className="text-sm font-bold text-foreground">
            Fechamento do Mês ({String(month).padStart(2, "0")}/{year})
          </h2>
        </div>
        <p className="text-xs text-muted-foreground">
          Congela o histórico deste mês e transfere sobras/estouros para o mês
          seguinte ou Reserva de Emergência.
        </p>
        <Button
          type="button"
          disabled={isPending}
          onClick={handleCloseMonth}
          className="w-full bg-stone-900 hover:bg-stone-800 text-white text-xs"
        >
          Executar Virada de Mês
        </Button>
      </section>

      {/* Zona de Perigo (Testes) */}
      <section className="rounded-2xl border border-red-200 dark:border-red-900/60 bg-red-50/60 dark:bg-red-950/35 p-4 space-y-3">
        <div className="flex items-center gap-2">
          <AlertOctagon className="h-4 w-4 text-red-600" />
          <h2 className="text-sm font-bold text-red-900 dark:text-red-200">
            Zona de Perigo (Testes)
          </h2>
        </div>

        <Button
          type="button"
          variant="outline"
          disabled={isPending}
          onClick={handleResetMonth}
          className="w-full border-red-200 dark:border-red-900/60 bg-card text-red-700 dark:text-red-400 hover:bg-red-50 dark:bg-red-950/40 text-xs"
        >
          Limpar movimentações do mês atual
        </Button>

        <div className="space-y-2 pt-2 border-t border-red-200 dark:border-red-900/60/70">
          <Label className="text-[11px] text-red-800 dark:text-red-300">
            Reset de Fábrica (digite <strong>ZERAR</strong>):
          </Label>
          <div className="flex gap-2">
            <Input
              placeholder="ZERAR"
              value={zerarText}
              onChange={(e) => setZerarText(e.target.value)}
              className="h-9 bg-card text-xs"
            />
            <Button
              type="button"
              variant="destructive"
              disabled={isPending || zerarText !== "ZERAR"}
              onClick={handleFactoryReset}
              className="h-9 text-xs shrink-0"
            >
              Resetar Tudo
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
