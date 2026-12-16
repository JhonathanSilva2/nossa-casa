import { describe, it, expect } from "vitest";
import {
  BucketCategory,
  ChecklistType,
  ExpenseStatus,
  PaymentType,
  Prisma,
  RolloverPolicy,
} from "@prisma/client";
import { createMockPrisma } from "./helpers/mock-prisma";
import {
  calculateBucketBalance,
  ensureMonthlySnapshot,
  reallocateBudget,
  updateBucketRule,
} from "@/services/bucket.service";
import { createExpense, deleteExpense } from "@/services/expense.service";
import { closeMonth } from "@/services/rollover.service";
import {
  factoryResetHousehold,
  resetCurrentMonth,
} from "@/services/reset.service";
import { splitInstallments, toCents } from "@/lib/money";

const HOUSEHOLD_ID = "hh_nossa_casa";
const USER_JHON = "usr_jhon";

function buildBaseFixture() {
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

describe("Motor Financeiro — Nossa Casa", () => {
  describe("1. Checklist Automático (4 Condições)", () => {
    it("Débito/Pix na mesma conta da custódia NÃO gera checklist", async () => {
      const { db, state } = buildBaseFixture();
      const buckets = await ensureMonthlySnapshot(HOUSEHOLD_ID, 12, 2026, db);
      const mercado = buckets.find((b) => b.bucketRuleId === "rule_mercado")!;

      const res = await createExpense(
        HOUSEHOLD_ID,
        {
          description: "Supermercado",
          amount: 200,
          date: new Date("2026-12-10"),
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

      expect(res.expenses).toHaveLength(1);
      expect(res.checklistItems).toHaveLength(0);
      expect(state.checklistItems).toHaveLength(0);
    });

    it("Débito/Pix em conta diferente da custódia GERA ACCOUNT_TRANSFER", async () => {
      const { db, state } = buildBaseFixture();
      const buckets = await ensureMonthlySnapshot(HOUSEHOLD_ID, 12, 2026, db);
      const pets = buckets.find((b) => b.bucketRuleId === "rule_pets")!;

      const res = await createExpense(
        HOUSEHOLD_ID,
        {
          description: "Ração",
          amount: 150,
          date: new Date("2026-12-10"),
          month: 12,
          year: 2026,
          monthlyBucketId: pets.id,
          paymentMethodId: "pm_debit_inter",
          paidByUserId: USER_JHON,
          status: ExpenseStatus.CONFIRMED,
          totalInstallments: 1,
        },
        db
      );

      expect(res.checklistItems).toHaveLength(1);
      expect(res.checklistItems[0].type).toBe(ChecklistType.ACCOUNT_TRANSFER);
      expect(toCents(res.checklistItems[0].amount)).toBe(15000);
      expect(state.checklistItems[0].expenseId).toBe(res.expenses[0].id);
    });

    it("Cartão de Crédito GERA CREDIT_CARD_RESERVE no mês da parcela", async () => {
      const { db } = buildBaseFixture();
      const buckets = await ensureMonthlySnapshot(HOUSEHOLD_ID, 12, 2026, db);
      const mercado = buckets.find((b) => b.bucketRuleId === "rule_mercado")!;

      const res = await createExpense(
        HOUSEHOLD_ID,
        {
          description: "Compra mensal",
          amount: 250,
          date: new Date("2026-12-10"),
          month: 12,
          year: 2026,
          monthlyBucketId: mercado.id,
          paymentMethodId: "pm_credit_nubank",
          paidByUserId: USER_JHON,
          status: ExpenseStatus.CONFIRMED,
          totalInstallments: 1,
        },
        db
      );

      expect(res.checklistItems).toHaveLength(1);
      expect(res.checklistItems[0].type).toBe(
        ChecklistType.CREDIT_CARD_RESERVE
      );
      expect(res.checklistItems[0].month).toBe(12);
      expect(res.checklistItems[0].year).toBe(2026);
    });

    it("Despesa DRAFT não desconta do saldo e não gera checklist", async () => {
      const { db } = buildBaseFixture();
      const buckets = await ensureMonthlySnapshot(HOUSEHOLD_ID, 12, 2026, db);
      const pets = buckets.find((b) => b.bucketRuleId === "rule_pets")!;

      const res = await createExpense(
        HOUSEHOLD_ID,
        {
          description: "Notificação pendente",
          amount: 100,
          date: new Date("2026-12-10"),
          month: 12,
          year: 2026,
          monthlyBucketId: pets.id,
          paymentMethodId: "pm_credit_nubank",
          paidByUserId: USER_JHON,
          status: ExpenseStatus.DRAFT,
          totalInstallments: 1,
        },
        db
      );

      expect(res.checklistItems).toHaveLength(0);
      const balance = calculateBucketBalance(
        pets.allocatedAmount,
        pets.carriedOver,
        res.expenses
      );
      expect(balance.spentCents).toBe(0);
      expect(balance.remainingCents).toBe(30000);
    });

    it("Remanejamento entre baldes de custódias diferentes GERA ACCOUNT_TRANSFER", async () => {
      const { db } = buildBaseFixture();
      const buckets = await ensureMonthlySnapshot(HOUSEHOLD_ID, 12, 2026, db);
      const mercado = buckets.find((b) => b.bucketRuleId === "rule_mercado")!;
      const pets = buckets.find((b) => b.bucketRuleId === "rule_pets")!;

      const res = await reallocateBudget(
        HOUSEHOLD_ID,
        {
          fromMonthlyBucketId: pets.id,
          toMonthlyBucketId: mercado.id,
          amount: 100,
        },
        db
      );

      expect(toCents(res.fromBucket.allocatedAmount)).toBe(20000);
      expect(toCents(res.toBucket.allocatedAmount)).toBe(110000);
      expect(res.checklistItem).not.toBeNull();
      expect(res.checklistItem?.type).toBe(ChecklistType.ACCOUNT_TRANSFER);
      expect(toCents(res.checklistItem!.amount)).toBe(10000);
    });
  });

  describe("2. Parcelamento Flexível & Precisão em Centavos", () => {
    it("divide R$ 100,00 em 3x exatamente como 33.34 + 33.33 + 33.33", () => {
      const parts = splitInstallments(100, 3);
      expect(parts.map((p) => p.toFixed(2))).toEqual([
        "33.34",
        "33.33",
        "33.33",
      ]);
      const sumCents = parts.reduce((acc, p) => acc + toCents(p), 0);
      expect(sumCents).toBe(10000);
    });

    it("compra de R$ 150 em 3x com P1=Pets, P2=Pets, P3=Reserva gera 3 despesas em meses consecutivos com baldes corretos", async () => {
      const { db, state } = buildBaseFixture();
      const decBuckets = await ensureMonthlySnapshot(HOUSEHOLD_ID, 12, 2026, db);
      const petsDec = decBuckets.find((b) => b.bucketRuleId === "rule_pets")!;

      const res = await createExpense(
        HOUSEHOLD_ID,
        {
          description: "Veterinário",
          amount: 150,
          date: new Date("2026-12-10"),
          month: 12,
          year: 2026,
          monthlyBucketId: petsDec.id,
          paymentMethodId: "pm_credit_nubank",
          paidByUserId: USER_JHON,
          status: ExpenseStatus.CONFIRMED,
          totalInstallments: 3,
          installments: [
            { installmentNumber: 1, bucketRuleId: "rule_pets" },
            { installmentNumber: 2, bucketRuleId: "rule_pets" },
            { installmentNumber: 3, bucketRuleId: "rule_reserva" },
          ],
        },
        db
      );

      expect(res.expenses).toHaveLength(3);
      expect(res.checklistItems).toHaveLength(3);

      // Todas compartilham o mesmo installmentGroup
      const group = res.expenses[0].installmentGroup;
      expect(group).toBeTruthy();
      expect(res.expenses.every((e) => e.installmentGroup === group)).toBe(true);

      // Verifica meses consecutivos: 12/2026, 01/2027, 02/2027 e baldes corretos
      const b1 = state.monthlyBuckets.find(
        (b) => b.id === res.expenses[0].monthlyBucketId
      )!;
      const b2 = state.monthlyBuckets.find(
        (b) => b.id === res.expenses[1].monthlyBucketId
      )!;
      const b3 = state.monthlyBuckets.find(
        (b) => b.id === res.expenses[2].monthlyBucketId
      )!;

      expect({ m: b1.month, y: b1.year, rule: b1.bucketRuleId }).toEqual({
        m: 12,
        y: 2026,
        rule: "rule_pets",
      });
      expect({ m: b2.month, y: b2.year, rule: b2.bucketRuleId }).toEqual({
        m: 1,
        y: 2027,
        rule: "rule_pets",
      });
      expect({ m: b3.month, y: b3.year, rule: b3.bucketRuleId }).toEqual({
        m: 2,
        y: 2027,
        rule: "rule_reserva",
      });
    });
  });

  describe("3. Fechamento de Mês, Sobra e Estouro (Híbrido A + B)", () => {
    it("sobra TRANSFER_TO_EMERGENCY transfere para Reserva e gera ACCOUNT_TRANSFER se custódias forem diferentes", async () => {
      const { db, state } = buildBaseFixture();
      const decBuckets = await ensureMonthlySnapshot(HOUSEHOLD_ID, 12, 2026, db);
      const mercado = decBuckets.find((b) => b.bucketRuleId === "rule_mercado")!;
      const pets = decBuckets.find((b) => b.bucketRuleId === "rule_pets")!;

      // Gasta 800 de 1000 em Mercado (sobra +200, TRANSFER_TO_EMERGENCY, acc_inter != acc_reserva)
      await createExpense(
        HOUSEHOLD_ID,
        {
          description: "Compras",
          amount: 800,
          date: new Date("2026-12-10"),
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

      // Gasta 350 de 300 em Pets (estouro -50, ACCUMULATE)
      await createExpense(
        HOUSEHOLD_ID,
        {
          description: "Banho e Tosa",
          amount: 350,
          date: new Date("2026-12-12"),
          month: 12,
          year: 2026,
          monthlyBucketId: pets.id,
          paymentMethodId: "pm_debit_inter",
          paidByUserId: USER_JHON,
          status: ExpenseStatus.CONFIRMED,
          totalInstallments: 1,
        },
        db
      );

      const closeRes = await closeMonth(
        HOUSEHOLD_ID,
        { month: 12, year: 2026 },
        db
      );

      expect(closeRes.nextMonth).toBe(1);
      expect(closeRes.nextYear).toBe(2027);

      // Pets (ACCUMULATE) carrega -50 para janeiro
      const petsJan = state.monthlyBuckets.find(
        (b) => b.month === 1 && b.year === 2027 && b.bucketRuleId === "rule_pets"
      )!;
      expect(toCents(petsJan.carriedOver)).toBe(-5000);

      // Reserva recebe +500 (própria sobra de dez) + 200 (sobra de Mercado) = +700
      const reservaJan = state.monthlyBuckets.find(
        (b) =>
          b.month === 1 && b.year === 2027 && b.bucketRuleId === "rule_reserva"
      )!;
      expect(toCents(reservaJan.carriedOver)).toBe(70000);

      // Checklist de transferência gerado para a sobra de Mercado (acc_inter -> acc_reserva)
      expect(closeRes.checklistItemsCreated).toHaveLength(1);
      expect(closeRes.checklistItemsCreated[0].type).toBe(
        ChecklistType.ACCOUNT_TRANSFER
      );
      expect(toCents(closeRes.checklistItemsCreated[0].amount)).toBe(20000);
    });

    it("estouro em balde TRANSFER_TO_EMERGENCY abate da Reserva de Emergência no fechamento", async () => {
      const { db, state } = buildBaseFixture();
      const decBuckets = await ensureMonthlySnapshot(HOUSEHOLD_ID, 12, 2026, db);
      const mercado = decBuckets.find((b) => b.bucketRuleId === "rule_mercado")!;

      // Estoura Mercado em R$ 150 (gasta 1150 de 1000)
      await createExpense(
        HOUSEHOLD_ID,
        {
          description: "Compras extras",
          amount: 1150,
          date: new Date("2026-12-15"),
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

      await closeMonth(HOUSEHOLD_ID, { month: 12, year: 2026 }, db);

      // Reserva tinha +500 de sobra em dez, menos 150 de estouro do Mercado = +350
      const reservaJan = state.monthlyBuckets.find(
        (b) =>
          b.month === 1 && b.year === 2027 && b.bucketRuleId === "rule_reserva"
      )!;
      expect(toCents(reservaJan.carriedOver)).toBe(35000);
    });
  });

  describe("4. Imutabilidade Histórica", () => {
    it("alterar BucketRule.defaultAmount após mês fechado NÃO altera MonthlyBucket do mês fechado", async () => {
      const { db, state } = buildBaseFixture();
      await ensureMonthlySnapshot(HOUSEHOLD_ID, 12, 2026, db);
      await closeMonth(HOUSEHOLD_ID, { month: 12, year: 2026 }, db);

      await updateBucketRule(
        HOUSEHOLD_ID,
        {
          bucketRuleId: "rule_mercado",
          defaultAmount: 1500,
          currentMonth: 1,
          currentYear: 2027,
        },
        db
      );

      const mercadoDec = state.monthlyBuckets.find(
        (b) =>
          b.month === 12 && b.year === 2026 && b.bucketRuleId === "rule_mercado"
      )!;
      const mercadoJan = state.monthlyBuckets.find(
        (b) =>
          b.month === 1 && b.year === 2027 && b.bucketRuleId === "rule_mercado"
      )!;

      expect(toCents(mercadoDec.allocatedAmount)).toBe(100000);
      expect(toCents(mercadoJan.allocatedAmount)).toBe(150000);
    });
  });

  describe("5. Exclusão em Cascata e Reset de Testes", () => {
    it("apagar grupo de parcelas remove todas as despesas e ChecklistItems vinculados", async () => {
      const { db, state } = buildBaseFixture();
      const decBuckets = await ensureMonthlySnapshot(HOUSEHOLD_ID, 12, 2026, db);
      const petsDec = decBuckets.find((b) => b.bucketRuleId === "rule_pets")!;

      const created = await createExpense(
        HOUSEHOLD_ID,
        {
          description: "Cirurgia Pet",
          amount: 300,
          date: new Date("2026-12-10"),
          month: 12,
          year: 2026,
          monthlyBucketId: petsDec.id,
          paymentMethodId: "pm_credit_nubank",
          paidByUserId: USER_JHON,
          status: ExpenseStatus.CONFIRMED,
          totalInstallments: 3,
        },
        db
      );

      expect(state.expenses).toHaveLength(3);
      expect(state.checklistItems).toHaveLength(3);

      const del = await deleteExpense(
        HOUSEHOLD_ID,
        {
          expenseId: created.expenses[0].id,
          deleteAllInstallments: true,
        },
        db
      );

      expect(del.deletedCount).toBe(3);
      expect(state.expenses).toHaveLength(0);
      expect(state.checklistItems).toHaveLength(0);
    });

    it("resetCurrentMonth limpa movimentações mantendo BucketRule, StorageAccount e PaymentMethod", async () => {
      const { db, state } = buildBaseFixture();
      const decBuckets = await ensureMonthlySnapshot(HOUSEHOLD_ID, 12, 2026, db);
      const petsDec = decBuckets.find((b) => b.bucketRuleId === "rule_pets")!;

      await createExpense(
        HOUSEHOLD_ID,
        {
          description: "Teste",
          amount: 50,
          date: new Date("2026-12-10"),
          month: 12,
          year: 2026,
          monthlyBucketId: petsDec.id,
          paymentMethodId: "pm_credit_nubank",
          paidByUserId: USER_JHON,
          status: ExpenseStatus.CONFIRMED,
          totalInstallments: 1,
        },
        db
      );

      const res = await resetCurrentMonth(
        HOUSEHOLD_ID,
        { month: 12, year: 2026 },
        db
      );

      expect(res.deletedExpenses).toBe(1);
      expect(res.deletedChecklist).toBe(1);
      expect(state.bucketRules).toHaveLength(3);
      expect(state.storageAccounts).toHaveLength(3);
      expect(state.paymentMethods).toHaveLength(2);
    });

    it("factoryResetHousehold limpa tudo da casa exigindo ZERAR", async () => {
      const { db, state } = buildBaseFixture();
      await ensureMonthlySnapshot(HOUSEHOLD_ID, 12, 2026, db);

      await factoryResetHousehold(
        HOUSEHOLD_ID,
        { confirmationText: "ZERAR" },
        db
      );

      expect(state.monthlyBuckets).toHaveLength(0);
      expect(state.bucketRules).toHaveLength(0);
      expect(state.storageAccounts).toHaveLength(0);
      expect(state.paymentMethods).toHaveLength(0);
    });
  });
});
