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
} from "@/services/bucket.service";
import { createExpense, deleteExpense } from "@/services/expense.service";
import { toCents } from "@/lib/money";

const HOUSEHOLD_ID = "hh_qa_audit";
const USER_JHON = "usr_jhon";
const USER_NATH = "usr_nath";

function buildQaFixture() {
  return createMockPrisma({
    storageAccounts: [
      {
        id: "acc_inter",
        name: "Inter - Conta Corrente",
        ownerName: "Conjunta",
        householdId: HOUSEHOLD_ID,
      },
      {
        id: "acc_caixinha_pets",
        name: "Nubank Jhon - Caixinha",
        ownerName: "Jhonathan",
        householdId: HOUSEHOLD_ID,
      },
      {
        id: "acc_reserva",
        name: "Nubank - Reserva de Emergência",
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
        name: "Cartão Crédito Nubank Jhon",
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
        id: "rule_pets",
        name: "Pets",
        icon: "🐾",
        categoryType: BucketCategory.VARIABLE,
        defaultAmount: new Prisma.Decimal("300.00"),
        dueDay: null,
        rolloverPolicy: RolloverPolicy.ACCUMULATE,
        isEmergencyFund: false,
        isActive: true,
        storageAccountId: "acc_caixinha_pets",
        householdId: HOUSEHOLD_ID,
      },
      {
        id: "rule_reserva",
        name: "Reserva de Emergência",
        icon: "🛡️",
        categoryType: BucketCategory.VARIABLE,
        defaultAmount: new Prisma.Decimal("500.00"),
        dueDay: null,
        rolloverPolicy: RolloverPolicy.ACCUMULATE,
        isEmergencyFund: true,
        isActive: true,
        storageAccountId: "acc_reserva",
        householdId: HOUSEHOLD_ID,
      },
    ],
  });
}

describe("Auditoria QA — Concorrência & Integridade Financeira", () => {
  it("dispara dois gastos simultâneos (Promise.all) no mesmo balde e mantém saldo e checklist exatos ao centavo", async () => {
    const { db, state } = buildQaFixture();
    const buckets = await ensureMonthlySnapshot(HOUSEHOLD_ID, 12, 2026, db);
    const pets = buckets.find((b) => b.bucketRuleId === "rule_pets")!;

    // Jhonathan e Nathalia lançam ao mesmo tempo no balde Pets (custódia Caixinha) pagando no Débito Inter
    await Promise.all([
      createExpense(
        HOUSEHOLD_ID,
        {
          description: "Ração (Jhonathan)",
          amount: 123.45,
          date: new Date("2026-12-16"),
          month: 12,
          year: 2026,
          monthlyBucketId: pets.id,
          paymentMethodId: "pm_debit_inter",
          paidByUserId: USER_JHON,
          status: ExpenseStatus.CONFIRMED,
          totalInstallments: 1,
        },
        db
      ),
      createExpense(
        HOUSEHOLD_ID,
        {
          description: "Petisco (Nathalia)",
          amount: 76.55,
          date: new Date("2026-12-16"),
          month: 12,
          year: 2026,
          monthlyBucketId: pets.id,
          paymentMethodId: "pm_debit_inter",
          paidByUserId: USER_NATH,
          status: ExpenseStatus.CONFIRMED,
          totalInstallments: 1,
        },
        db
      ),
    ]);

    expect(state.expenses).toHaveLength(2);
    expect(state.checklistItems).toHaveLength(2);
    expect(
      state.checklistItems.every((c) => c.type === ChecklistType.ACCOUNT_TRANSFER)
    ).toBe(true);

    const balance = calculateBucketBalance(
      pets.allocatedAmount,
      pets.carriedOver,
      state.expenses
    );

    // 300.00 - (123.45 + 76.55) = 100.00 exatos (10000 centavos)
    expect(balance.spentCents).toBe(20000);
    expect(balance.remainingCents).toBe(10000);

    const checklistTotalCents = state.checklistItems.reduce(
      (acc, item) => acc + toCents(item.amount),
      0
    );
    expect(checklistTotalCents).toBe(20000);
  });

  it("cria compra de R$ 100,00 em 3x em 3 baldes diferentes, apaga apenas 1 parcela e preserva saldo/checklist dos outros 2 meses", async () => {
    const { db, state } = buildQaFixture();
    const decBuckets = await ensureMonthlySnapshot(HOUSEHOLD_ID, 12, 2026, db);
    const mercadoDec = decBuckets.find((b) => b.bucketRuleId === "rule_mercado")!;

    const created = await createExpense(
      HOUSEHOLD_ID,
      {
        description: "Compra Multi-Balde",
        amount: 100,
        date: new Date("2026-12-16"),
        month: 12,
        year: 2026,
        monthlyBucketId: mercadoDec.id,
        paymentMethodId: "pm_credit_nubank",
        paidByUserId: USER_JHON,
        status: ExpenseStatus.CONFIRMED,
        totalInstallments: 3,
        installments: [
          { installmentNumber: 1, bucketRuleId: "rule_mercado" },
          { installmentNumber: 2, bucketRuleId: "rule_pets" },
          { installmentNumber: 3, bucketRuleId: "rule_reserva" },
        ],
      },
      db
    );

    expect(created.expenses).toHaveLength(3);
    expect(state.checklistItems).toHaveLength(3);

    // Apaga apenas a parcela 2 (R$ 33,33 em Pets - Jan/2027)
    const parcela2 = created.expenses[1];
    const del = await deleteExpense(
      HOUSEHOLD_ID,
      { expenseId: parcela2.id, deleteAllInstallments: false },
      db
    );

    expect(del.deletedCount).toBe(1);
    expect(state.expenses).toHaveLength(2);
    expect(state.checklistItems).toHaveLength(2);

    // Nenhum ChecklistItem órfão para a parcela 2
    expect(
      state.checklistItems.find((c) => c.expenseId === parcela2.id)
    ).toBeUndefined();

    // Parcela 1 (R$ 33,34 em Mercado Dez/2026) e Parcela 3 (R$ 33,33 em Reserva Fev/2027) intactas
    const remainingSumCents = state.expenses.reduce(
      (acc, e) => acc + toCents(e.amount),
      0
    );
    expect(remainingSumCents).toBe(6667);

    const remainingChecklistCents = state.checklistItems.reduce(
      (acc, c) => acc + toCents(c.amount),
      0
    );
    expect(remainingChecklistCents).toBe(6667);
  });
});
