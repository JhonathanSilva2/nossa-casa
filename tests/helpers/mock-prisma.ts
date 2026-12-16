import {
  BucketCategory,
  ChecklistType,
  ExpenseStatus,
  PaymentType,
  Prisma,
  PrismaClient,
  RolloverPolicy,
} from "@prisma/client";

let idCounter = 1;
const nextId = (prefix: string) => `${prefix}_${idCounter++}`;

export interface MockDbState {
  storageAccounts: Array<{
    id: string;
    name: string;
    ownerName: string;
    householdId: string;
  }>;
  paymentMethods: Array<{
    id: string;
    name: string;
    type: PaymentType;
    closingDay: number | null;
    dueDay: number | null;
    linkedAccountId: string | null;
    householdId: string;
  }>;
  bucketRules: Array<{
    id: string;
    name: string;
    icon: string;
    categoryType: BucketCategory;
    defaultAmount: Prisma.Decimal;
    dueDay: number | null;
    rolloverPolicy: RolloverPolicy;
    isEmergencyFund: boolean;
    isActive: boolean;
    storageAccountId: string;
    householdId: string;
  }>;
  monthlyBuckets: Array<{
    id: string;
    month: number;
    year: number;
    name: string;
    icon: string;
    categoryType: BucketCategory;
    allocatedAmount: Prisma.Decimal;
    carriedOver: Prisma.Decimal;
    dueDay: number | null;
    isPaid: boolean;
    rolloverPolicy: RolloverPolicy;
    isClosed: boolean;
    storageAccountId: string;
    bucketRuleId: string;
    householdId: string;
  }>;
  expenses: Array<{
    id: string;
    description: string;
    amount: Prisma.Decimal;
    status: ExpenseStatus;
    date: Date;
    installmentGroup: string | null;
    installmentNumber: number | null;
    totalInstallments: number | null;
    monthlyBucketId: string;
    paymentMethodId: string;
    paidByUserId: string;
    householdId: string;
  }>;
  incomes: Array<{
    id: string;
    description: string;
    amount: Prisma.Decimal;
    month: number;
    year: number;
    userId: string;
    householdId: string;
  }>;
  checklistItems: Array<{
    id: string;
    title: string;
    subtitle: string | null;
    amount: Prisma.Decimal;
    type: ChecklistType;
    isCompleted: boolean;
    month: number;
    year: number;
    expenseId: string | null;
    householdId: string;
    createdAt: Date;
  }>;
}

function matchesWhere<T extends Record<string, unknown>>(
  row: T,
  where?: Record<string, unknown>
): boolean {
  if (!where) return true;
  return Object.entries(where).every(([key, cond]) => {
    if (cond === undefined) return true;
    const val = row[key];
    if (cond && typeof cond === "object" && "in" in cond) {
      return (cond as { in: unknown[] }).in.includes(val);
    }
    return val === cond;
  });
}

export function createMockPrisma(initial?: Partial<MockDbState>) {
  idCounter = 1;
  const state: MockDbState = {
    storageAccounts: initial?.storageAccounts ?? [],
    paymentMethods: initial?.paymentMethods ?? [],
    bucketRules: initial?.bucketRules ?? [],
    monthlyBuckets: initial?.monthlyBuckets ?? [],
    expenses: initial?.expenses ?? [],
    incomes: initial?.incomes ?? [],
    checklistItems: initial?.checklistItems ?? [],
  };

  const attachMonthlyBucketIncludes = (
    row: MockDbState["monthlyBuckets"][number],
    include?: Record<string, boolean>
  ) => {
    const out: Record<string, unknown> = { ...row };
    if (include?.storageAccount) {
      out.storageAccount = state.storageAccounts.find(
        (a) => a.id === row.storageAccountId
      );
    }
    if (include?.bucketRule) {
      out.bucketRule = state.bucketRules.find(
        (r) => r.id === row.bucketRuleId
      );
    }
    if (include?.expenses) {
      out.expenses = state.expenses.filter(
        (e) => e.monthlyBucketId === row.id
      );
    }
    return out;
  };

  const mock = {
    $transaction: async <T>(fn: (tx: PrismaClient) => Promise<T>) => {
      return fn(mock as unknown as PrismaClient);
    },
    storageAccount: {
      deleteMany: async ({ where }: { where?: Record<string, unknown> }) => {
        const before = state.storageAccounts.length;
        state.storageAccounts = state.storageAccounts.filter(
          (r) => !matchesWhere(r, where)
        );
        return { count: before - state.storageAccounts.length };
      },
    },
    paymentMethod: {
      findFirst: async ({
        where,
        include,
      }: {
        where?: Record<string, unknown>;
        include?: Record<string, boolean>;
      }) => {
        const found = state.paymentMethods.find((r) => matchesWhere(r, where));
        if (!found) return null;
        return {
          ...found,
          ...(include?.linkedAccount
            ? {
                linkedAccount:
                  state.storageAccounts.find(
                    (a) => a.id === found.linkedAccountId
                  ) ?? null,
              }
            : {}),
        };
      },
      deleteMany: async ({ where }: { where?: Record<string, unknown> }) => {
        const before = state.paymentMethods.length;
        state.paymentMethods = state.paymentMethods.filter(
          (r) => !matchesWhere(r, where)
        );
        return { count: before - state.paymentMethods.length };
      },
    },
    bucketRule: {
      findMany: async ({ where }: { where?: Record<string, unknown> }) =>
        state.bucketRules.filter((r) => matchesWhere(r, where)),
      findFirst: async ({ where }: { where?: Record<string, unknown> }) =>
        state.bucketRules.find((r) => matchesWhere(r, where)) ?? null,
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: Partial<MockDbState["bucketRules"][number]>;
      }) => {
        const idx = state.bucketRules.findIndex((r) => r.id === where.id);
        state.bucketRules[idx] = { ...state.bucketRules[idx], ...data };
        return state.bucketRules[idx];
      },
      deleteMany: async ({ where }: { where?: Record<string, unknown> }) => {
        const before = state.bucketRules.length;
        state.bucketRules = state.bucketRules.filter(
          (r) => !matchesWhere(r, where)
        );
        return { count: before - state.bucketRules.length };
      },
    },
    monthlyBucket: {
      findMany: async ({
        where,
        include,
      }: {
        where?: Record<string, unknown>;
        include?: Record<string, boolean>;
      }) =>
        state.monthlyBuckets
          .filter((r) => matchesWhere(r, where))
          .map((r) => attachMonthlyBucketIncludes(r, include)),
      findFirst: async ({
        where,
        include,
      }: {
        where?: Record<string, unknown>;
        include?: Record<string, boolean>;
      }) => {
        const found = state.monthlyBuckets.find((r) => matchesWhere(r, where));
        if (!found) return null;
        return attachMonthlyBucketIncludes(found, include);
      },
      create: async ({
        data,
      }: {
        data: Omit<MockDbState["monthlyBuckets"][number], "id">;
      }) => {
        const created = { id: nextId("mb"), ...data };
        state.monthlyBuckets.push(created);
        return created;
      },
      createMany: async ({
        data,
        skipDuplicates,
      }: {
        data: Array<Omit<MockDbState["monthlyBuckets"][number], "id">>;
        skipDuplicates?: boolean;
      }) => {
        let count = 0;
        for (const item of data) {
          const exists = state.monthlyBuckets.some(
            (b) =>
              b.bucketRuleId === item.bucketRuleId &&
              b.month === item.month &&
              b.year === item.year
          );
          if (exists && skipDuplicates) continue;
          state.monthlyBuckets.push({ id: nextId("mb"), ...item });
          count++;
        }
        return { count };
      },
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: Partial<MockDbState["monthlyBuckets"][number]>;
      }) => {
        const idx = state.monthlyBuckets.findIndex((r) => r.id === where.id);
        state.monthlyBuckets[idx] = { ...state.monthlyBuckets[idx], ...data };
        return state.monthlyBuckets[idx];
      },
      updateMany: async ({
        where,
        data,
      }: {
        where?: Record<string, unknown>;
        data: Partial<MockDbState["monthlyBuckets"][number]>;
      }) => {
        let count = 0;
        state.monthlyBuckets = state.monthlyBuckets.map((r) => {
          if (matchesWhere(r, where)) {
            count++;
            return { ...r, ...data };
          }
          return r;
        });
        return { count };
      },
      deleteMany: async ({ where }: { where?: Record<string, unknown> }) => {
        const before = state.monthlyBuckets.length;
        state.monthlyBuckets = state.monthlyBuckets.filter(
          (r) => !matchesWhere(r, where)
        );
        return { count: before - state.monthlyBuckets.length };
      },
    },
    expense: {
      findMany: async ({
        where,
        include,
      }: {
        where?: Record<string, unknown>;
        include?: Record<string, boolean>;
      }) =>
        state.expenses
          .filter((r) => matchesWhere(r, where))
          .map((r) => ({
            ...r,
            ...(include?.monthlyBucket
              ? {
                  monthlyBucket: state.monthlyBuckets.find(
                    (b) => b.id === r.monthlyBucketId
                  ),
                }
              : {}),
          })),
      findFirst: async ({
        where,
        include,
      }: {
        where?: Record<string, unknown>;
        include?: Record<string, boolean>;
      }) => {
        const found = state.expenses.find((r) => matchesWhere(r, where));
        if (!found) return null;
        return {
          ...found,
          ...(include?.monthlyBucket
            ? {
                monthlyBucket: state.monthlyBuckets.find(
                  (b) => b.id === found.monthlyBucketId
                ),
              }
            : {}),
        };
      },
      create: async ({
        data,
      }: {
        data: Omit<MockDbState["expenses"][number], "id">;
      }) => {
        const created = { id: nextId("exp"), ...data };
        state.expenses.push(created);
        return created;
      },
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: Partial<MockDbState["expenses"][number]>;
      }) => {
        const idx = state.expenses.findIndex((r) => r.id === where.id);
        state.expenses[idx] = { ...state.expenses[idx], ...data };
        return state.expenses[idx];
      },
      delete: async ({ where }: { where: { id: string } }) => {
        const idx = state.expenses.findIndex((r) => r.id === where.id);
        const [removed] = state.expenses.splice(idx, 1);
        return removed;
      },
      deleteMany: async ({ where }: { where?: Record<string, unknown> }) => {
        const before = state.expenses.length;
        state.expenses = state.expenses.filter((r) => !matchesWhere(r, where));
        return { count: before - state.expenses.length };
      },
    },
    income: {
      deleteMany: async ({ where }: { where?: Record<string, unknown> }) => {
        const before = state.incomes.length;
        state.incomes = state.incomes.filter((r) => !matchesWhere(r, where));
        return { count: before - state.incomes.length };
      },
    },
    checklistItem: {
      create: async ({
        data,
      }: {
        data: Omit<MockDbState["checklistItems"][number], "id" | "createdAt">;
      }) => {
        const created = {
          id: nextId("chk"),
          createdAt: new Date(),
          ...data,
        };
        state.checklistItems.push(created);
        return created;
      },
      deleteMany: async ({ where }: { where?: Record<string, unknown> }) => {
        const before = state.checklistItems.length;
        state.checklistItems = state.checklistItems.filter(
          (r) => !matchesWhere(r, where)
        );
        return { count: before - state.checklistItems.length };
      },
    },
  };

  return {
    db: mock as unknown as PrismaClient,
    state,
  };
}
