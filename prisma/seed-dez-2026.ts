import {
  BucketCategory,
  IncomeStatus,
  PaymentType,
  Prisma,
  PrismaClient,
  RolloverPolicy,
} from "@prisma/client";

const prisma = new PrismaClient();

const BUCKETS_DEZ_2026: Array<{
  name: string;
  icon: string;
  categoryType: BucketCategory;
  rolloverPolicy: RolloverPolicy;
  monthlyGoal: number;
  currentBalance: number;
  isPaid: boolean;
  dueDay: number | null;
  isCaixinha: boolean;
  isEmergencyFund?: boolean;
}> = [
  // Caixinhas (S)
  { name: "Alimentação", icon: "🛒", categoryType: BucketCategory.VARIABLE, rolloverPolicy: RolloverPolicy.ACCUMULATE, monthlyGoal: 1000.0, currentBalance: 606.0, isPaid: true, dueDay: 10, isCaixinha: true },
  { name: "Água - Rio+", icon: "💧", categoryType: BucketCategory.FIXED_BILL, rolloverPolicy: RolloverPolicy.ACCUMULATE, monthlyGoal: 250.0, currentBalance: 0.0, isPaid: true, dueDay: 10, isCaixinha: true },
  { name: "Luz - Enel", icon: "⚡", categoryType: BucketCategory.FIXED_BILL, rolloverPolicy: RolloverPolicy.ACCUMULATE, monthlyGoal: 250.0, currentBalance: 0.0, isPaid: true, dueDay: 10, isCaixinha: true },
  { name: "Água e Gás", icon: "🔥", categoryType: BucketCategory.FIXED_BILL, rolloverPolicy: RolloverPolicy.ACCUMULATE, monthlyGoal: 65.0, currentBalance: 0.0, isPaid: true, dueDay: 10, isCaixinha: true },
  { name: "Meus Pets", icon: "🐾", categoryType: BucketCategory.VARIABLE, rolloverPolicy: RolloverPolicy.ACCUMULATE, monthlyGoal: 200.0, currentBalance: 466.69, isPaid: true, dueDay: 10, isCaixinha: true },
  { name: "Farmácia / Higiene", icon: "💊", categoryType: BucketCategory.VARIABLE, rolloverPolicy: RolloverPolicy.ACCUMULATE, monthlyGoal: 150.0, currentBalance: 180.37, isPaid: true, dueDay: 10, isCaixinha: true },
  { name: "Padaria", icon: "🥖", categoryType: BucketCategory.VARIABLE, rolloverPolicy: RolloverPolicy.ACCUMULATE, monthlyGoal: 50.0, currentBalance: 8.75, isPaid: false, dueDay: 10, isCaixinha: true },
  { name: "IPVA", icon: "🛵", categoryType: BucketCategory.VARIABLE, rolloverPolicy: RolloverPolicy.ACCUMULATE, monthlyGoal: 23.33, currentBalance: 207.74, isPaid: true, dueDay: 10, isCaixinha: true },
  { name: "IPTU", icon: "🏠", categoryType: BucketCategory.VARIABLE, rolloverPolicy: RolloverPolicy.ACCUMULATE, monthlyGoal: 41.67, currentBalance: 505.77, isPaid: true, dueDay: 10, isCaixinha: true },
  { name: "Reserva de Emergência", icon: "🛡️", categoryType: BucketCategory.VARIABLE, rolloverPolicy: RolloverPolicy.ACCUMULATE, monthlyGoal: 0.0, currentBalance: 805.65, isPaid: true, dueDay: null, isCaixinha: true, isEmergencyFund: true },
  // Contas Diretas sem Caixinha (N)
  { name: "Internet", icon: "🌐", categoryType: BucketCategory.FIXED_BILL, rolloverPolicy: RolloverPolicy.TRANSFER_TO_EMERGENCY, monthlyGoal: 109.99, currentBalance: 0.0, isPaid: true, dueDay: 10, isCaixinha: false },
  { name: "Cell Jhon", icon: "📱", categoryType: BucketCategory.FIXED_BILL, rolloverPolicy: RolloverPolicy.TRANSFER_TO_EMERGENCY, monthlyGoal: 35.0, currentBalance: 0.0, isPaid: true, dueDay: 10, isCaixinha: false },
  { name: "Faculdade", icon: "🎓", categoryType: BucketCategory.FIXED_BILL, rolloverPolicy: RolloverPolicy.TRANSFER_TO_EMERGENCY, monthlyGoal: 267.14, currentBalance: 0.0, isPaid: true, dueDay: 10, isCaixinha: false },
  { name: "YouTube", icon: "▶️", categoryType: BucketCategory.FIXED_BILL, rolloverPolicy: RolloverPolicy.TRANSFER_TO_EMERGENCY, monthlyGoal: 53.9, currentBalance: 0.0, isPaid: true, dueDay: 10, isCaixinha: false },
];

async function main() {
  const hh = await prisma.household.findFirst({ include: { users: true } });
  if (!hh) throw new Error("Household não encontrado.");

  const jhon =
    hh.users.find((u) => u.name.toLowerCase().includes("jhon")) ?? hh.users[0];
  const nath =
    hh.users.find((u) => u.name.toLowerCase().includes("nath")) ?? hh.users[0];

  // Limpa tudo preservando Household e Users
  await prisma.checklistItem.deleteMany({ where: { householdId: hh.id } });
  await prisma.expense.deleteMany({ where: { householdId: hh.id } });
  await prisma.income.deleteMany({ where: { householdId: hh.id } });
  await prisma.monthlyBucket.deleteMany({ where: { householdId: hh.id } });
  await prisma.bucketRule.deleteMany({ where: { householdId: hh.id } });
  await prisma.paymentMethod.deleteMany({ where: { householdId: hh.id } });
  await prisma.storageAccount.deleteMany({ where: { householdId: hh.id } });

  // Contas de Custódia
  const accCaixinhas = await prisma.storageAccount.create({
    data: { name: "Nubank - Caixinhas", ownerName: "Conjunta", householdId: hh.id },
  });
  const accConta = await prisma.storageAccount.create({
    data: { name: "Nubank - Conta Corrente", ownerName: "Conjunta", householdId: hh.id },
  });

  // Meios de Pagamento
  await prisma.paymentMethod.createMany({
    data: [
      {
        name: "Pix / Débito Nubank",
        type: PaymentType.DEBIT_PIX,
        linkedAccountId: accCaixinhas.id,
        householdId: hh.id,
      },
      {
        name: "Boleto",
        type: PaymentType.DEBIT_PIX,
        linkedAccountId: accConta.id,
        householdId: hh.id,
      },
      {
        name: "Crédito Nubank",
        type: PaymentType.CREDIT_CARD,
        closingDay: 5,
        dueDay: 12,
        householdId: hh.id,
      },
    ],
  });

  // BucketRules em lote
  await prisma.bucketRule.createMany({
    data: BUCKETS_DEZ_2026.map((b) => ({
      name: b.name,
      icon: b.icon,
      categoryType: b.categoryType,
      defaultAmount: new Prisma.Decimal(b.monthlyGoal.toFixed(2)),
      dueDay: b.dueDay,
      rolloverPolicy: b.rolloverPolicy,
      isEmergencyFund: Boolean(b.isEmergencyFund),
      isActive: true,
      storageAccountId: b.isCaixinha ? accCaixinhas.id : accConta.id,
      householdId: hh.id,
    })),
  });

  const rules = await prisma.bucketRule.findMany({
    where: { householdId: hh.id },
  });
  const ruleByName = new Map(rules.map((r) => [r.name, r]));

  // MonthlyBuckets de Dezembro/2026 com saldo exato batendo com o Nubank
  await prisma.monthlyBucket.createMany({
    data: BUCKETS_DEZ_2026.map((b) => {
      const rule = ruleByName.get(b.name)!;
      // Para o saldo "Na Caixinha" = carriedOver + (isPaid ? allocatedAmount : 0) bater exato com currentBalance:
      const carriedOver = b.isPaid
        ? Number((b.currentBalance - b.monthlyGoal).toFixed(2))
        : b.currentBalance;

      return {
        month: 12,
        year: 2026,
        name: b.name,
        icon: b.icon,
        categoryType: b.categoryType,
        allocatedAmount: new Prisma.Decimal(b.monthlyGoal.toFixed(2)),
        carriedOver: new Prisma.Decimal(carriedOver.toFixed(2)),
        dueDay: b.dueDay,
        isPaid: b.isPaid,
        rolloverPolicy: b.rolloverPolicy,
        isClosed: false,
        storageAccountId: rule.storageAccountId,
        bucketRuleId: rule.id,
        householdId: hh.id,
      };
    }),
  });

  // Receitas Dez/2026 (todas já recebidas + recorrentes) e Jan/2027 (YouTube já recebido)
  await prisma.income.createMany({
    data: [
      // Dez/2026
      { description: "Auxílio", amount: new Prisma.Decimal("864.00"), status: IncomeStatus.CONFIRMED, isRecurring: true, expectedDay: 10, month: 12, year: 2026, userId: nath.id, householdId: hh.id },
      { description: "Salário", amount: new Prisma.Decimal("700.00"), status: IncomeStatus.CONFIRMED, isRecurring: true, expectedDay: 10, month: 12, year: 2026, userId: nath.id, householdId: hh.id },
      { description: "YouTube Loiza", amount: new Prisma.Decimal("13.48"), status: IncomeStatus.CONFIRMED, isRecurring: true, expectedDay: 10, month: 12, year: 2026, userId: jhon.id, householdId: hh.id },
      { description: "YouTube Guilherme", amount: new Prisma.Decimal("13.48"), status: IncomeStatus.CONFIRMED, isRecurring: true, expectedDay: 10, month: 12, year: 2026, userId: jhon.id, householdId: hh.id },
      { description: "YouTube Rayane", amount: new Prisma.Decimal("13.48"), status: IncomeStatus.CONFIRMED, isRecurring: true, expectedDay: 10, month: 12, year: 2026, userId: jhon.id, householdId: hh.id },
      // Jan/2027
      { description: "Auxílio", amount: new Prisma.Decimal("864.00"), status: IncomeStatus.EXPECTED, isRecurring: true, expectedDay: 10, month: 1, year: 2027, userId: nath.id, householdId: hh.id },
      { description: "Salário", amount: new Prisma.Decimal("700.00"), status: IncomeStatus.EXPECTED, isRecurring: true, expectedDay: 10, month: 1, year: 2027, userId: nath.id, householdId: hh.id },
      { description: "YouTube Loiza", amount: new Prisma.Decimal("13.48"), status: IncomeStatus.CONFIRMED, isRecurring: true, expectedDay: 10, month: 1, year: 2027, userId: jhon.id, householdId: hh.id },
      { description: "YouTube Guilherme", amount: new Prisma.Decimal("13.48"), status: IncomeStatus.CONFIRMED, isRecurring: true, expectedDay: 10, month: 1, year: 2027, userId: jhon.id, householdId: hh.id },
      { description: "YouTube Rayane", amount: new Prisma.Decimal("13.48"), status: IncomeStatus.CONFIRMED, isRecurring: true, expectedDay: 10, month: 1, year: 2027, userId: jhon.id, householdId: hh.id },
    ],
  });

  console.log("Base real de Dezembro/2026 carregada com sucesso (14 baldes, 10 receitas Dez+Jan)!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
