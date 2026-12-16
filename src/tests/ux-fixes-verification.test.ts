import { describe, it, expect } from "vitest";
import {
  BucketCategory,
  ChecklistType,
  ExpenseStatus,
  PaymentType,
  Prisma,
  RolloverPolicy,
} from "@prisma/client";
import { createMockPrisma } from "../../tests/helpers/mock-prisma";
import {
  calculateBucketBalance,
  ensureMonthlySnapshot,
  toggleFixedBillPaid,
} from "@/services/bucket.service";
import { createExpense, updateExpense } from "@/services/expense.service";
import { toCents } from "@/lib/money";

const HOUSEHOLD_ID = "hh_ux_verify";
const USER_JHON = "usr_jhon";

function buildFixture() {
  return createMockPrisma({
    storageAccounts: [
      {
        id: "acc_inter",
        name: "Inter - Conta Corrente",
        ownerName: "Conjunta",
        householdId: HOUSEHOLD_ID,
      },
    ],
    paymentMethods: [
      {
        id: "pm_debit_inter",
        name: "Débito Inter",
        type: PaymentType.DEBIT_PIX,
        closingDay: null,
        dueDay: null,
        linkedAccountId: "acc_inter",
        householdId: HOUSEHOLD_ID,
      },
      {
        id: "pm_credit_nubank",
        name: "Cartão Crédito Nubank",
        type: PaymentType.CREDIT_CARD,
        closingDay: 5,
        dueDay: 12,
        linkedAccountId: null,
        householdId: HOUSEHOLD_ID,
      },
    ],
    bucketRules: [
      {
        id: "rule_mercado",
        name: "Mercado",
        icon: "🛒",
        categoryType: BucketCategory.VARIABLE,
        defaultAmount: new Prisma.Decimal("1000.00"),
        dueDay: null,
        rolloverPolicy: RolloverPolicy.TRANSFER_TO_EMERGENCY,
        isEmergencyFund: false,
        isActive: true,
        storageAccountId: "acc_inter",
        householdId: HOUSEHOLD_ID,
      },
      {
        id: "rule_aluguel",
        name: "Aluguel",
        icon: "🏠",
        categoryType: BucketCategory.FIXED_BILL,
        defaultAmount: new Prisma.Decimal("1800.00"),
        dueDay: 10,
        rolloverPolicy: RolloverPolicy.TRANSFER_TO_EMERGENCY,
        isEmergencyFund: false,
        isActive: true,
        storageAccountId: "acc_inter",
        householdId: HOUSEHOLD_ID,
      },
    ],
  });
}

describe("Verificação das 6 Correções de UX & Funcionalidade", () => {
  it("1. Edição de Despesa (updateExpense): recalcula saldo e sincroniza ChecklistItem ao alternar Débito <-> Cartão", async () => {
    const { db, state } = buildFixture();
    const buckets = await ensureMonthlySnapshot(HOUSEHOLD_ID, 12, 2026, db);
    const mercado = buckets.find((b) => b.bucketRuleId === "rule_mercado")!;

    // 1) Cria gasto de R$ 50,00 no Débito (mesma custódia -> sem ChecklistItem)
    const created = await createExpense(
      HOUSEHOLD_ID,
      {
        description: "Mercado Original",
        amount: 50,
        date: new Date("2026-12-16"),
        month: 12,
        year: 2026,
        monthlyBucketId: mercado.id,
        paymentMethodId: "pm_debit_inter",
        paidByUserId: USER_JHON,
        status: ExpenseStatus.CONFIRMED,
        totalInstallments: 1,
      },
      db
    );

    expect(state.checklistItems).toHaveLength(0);
    const expenseId = created.expenses[0].id;

    // 2) Edita para R$ 80,00, "Mercado Editado", Cartão de Crédito
    await updateExpense(
      HOUSEHOLD_ID,
      {
        expenseId,
        description: "Mercado Editado",
        amount: 80,
        date: new Date("2026-12-16"),
        monthlyBucketId: mercado.id,
        paymentMethodId: "pm_credit_nubank",
        paidByUserId: USER_JHON,
      },
      db
    );

    const balanceAfterCredit = calculateBucketBalance(
      mercado.allocatedAmount,
      mercado.carriedOver,
      state.expenses
    );
    expect(balanceAfterCredit.spentCents).toBe(8000); // -80,00 (e não -130,00)
    expect(state.expenses[0].description).toBe("Mercado Editado");
    expect(state.checklistItems).toHaveLength(1);
    expect(state.checklistItems[0].type).toBe(ChecklistType.CREDIT_CARD_RESERVE);
    expect(toCents(state.checklistItems[0].amount)).toBe(8000);

    // 3) Edita novamente voltando para Débito na mesma custódia -> remove ChecklistItem
    await updateExpense(
      HOUSEHOLD_ID,
      {
        expenseId,
        description: "Mercado Editado",
        amount: 80,
        date: new Date("2026-12-16"),
        monthlyBucketId: mercado.id,
        paymentMethodId: "pm_debit_inter",
        paidByUserId: USER_JHON,
      },
      db
    );

    expect(state.checklistItems).toHaveLength(0);
  });

  it("2. Descrição Opcional / Fallback: descrição vazia ou só espaços gera 'Gasto em [Nome do Balde]'", async () => {
    const { db, state } = buildFixture();
    const buckets = await ensureMonthlySnapshot(HOUSEHOLD_ID, 12, 2026, db);
    const mercado = buckets.find((b) => b.bucketRuleId === "rule_mercado")!;

    await createExpense(
      HOUSEHOLD_ID,
      {
        description: "   ",
        amount: 35,
        date: new Date("2026-12-16"),
        month: 12,
        year: 2026,
        monthlyBucketId: mercado.id,
        paymentMethodId: "pm_debit_inter",
        paidByUserId: USER_JHON,
        status: ExpenseStatus.CONFIRMED,
        totalInstallments: 1,
      },
      db
    );

    expect(state.expenses[0].description).toBe("Gasto em Mercado");
  });

  it("3. Baixa Rápida de Conta Fixa (toggleFixedBillPaid): alterna isPaid true <-> false", async () => {
    const { db, state } = buildFixture();
    const buckets = await ensureMonthlySnapshot(HOUSEHOLD_ID, 12, 2026, db);
    const aluguel = buckets.find((b) => b.bucketRuleId === "rule_aluguel")!;

    expect(aluguel.isPaid).toBe(false);

    const paid = await toggleFixedBillPaid(
      HOUSEHOLD_ID,
      { monthlyBucketId: aluguel.id, isPaid: true },
      db
    );
    expect(paid.isPaid).toBe(true);
    expect(state.monthlyBuckets.find((b) => b.id === aluguel.id)?.isPaid).toBe(
      true
    );

    const unpaid = await toggleFixedBillPaid(
      HOUSEHOLD_ID,
      { monthlyBucketId: aluguel.id, isPaid: false },
      db
    );
    expect(unpaid.isPaid).toBe(false);
    expect(state.monthlyBuckets.find((b) => b.id === aluguel.id)?.isPaid).toBe(
      false
    );
  });
});
