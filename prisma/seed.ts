import {
  PrismaClient,
  BucketCategory,
  RolloverPolicy,
  PaymentType,
} from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("Iniciando seed de Nossa Casa (Jhonathan & Nathalia)...");

  const household = await prisma.household.upsert({
    where: { inviteCode: "nossa-casa-demo" },
    update: {},
    create: {
      name: "Nossa Casa",
      inviteCode: "nossa-casa-demo",
    },
  });

  // Usuários do casal
  await prisma.user.upsert({
    where: { email: "jhonathan@nossacasa.local" },
    update: {},
    create: {
      name: "Jhonathan",
      email: "jhonathan@nossacasa.local",
      householdId: household.id,
    },
  });

  await prisma.user.upsert({
    where: { email: "nathalia@nossacasa.local" },
    update: {},
    create: {
      name: "Nathalia",
      email: "nathalia@nossacasa.local",
      householdId: household.id,
    },
  });

  // Contas de Custódia (StorageAccount)
  const existingAccounts = await prisma.storageAccount.findMany({
    where: { householdId: household.id },
  });

  if (existingAccounts.length === 0) {
    const interCC = await prisma.storageAccount.create({
      data: {
        name: "Inter - Conta Corrente",
        ownerName: "Conjunta",
        householdId: household.id,
      },
    });

    const nubankJhonCaixinha = await prisma.storageAccount.create({
      data: {
        name: "Nubank Jhon - Caixinha",
        ownerName: "Jhonathan",
        householdId: household.id,
      },
    });

    const nubankReserva = await prisma.storageAccount.create({
      data: {
        name: "Nubank - Reserva de Emergência",
        ownerName: "Conjunta",
        householdId: household.id,
      },
    });

    // Meios de Pagamento (PaymentMethod)
    await prisma.paymentMethod.createMany({
      data: [
        {
          name: "Débito / Pix Inter",
          type: PaymentType.DEBIT_PIX,
          linkedAccountId: interCC.id,
          householdId: household.id,
        },
        {
          name: "Cartão Crédito Nubank Jhon",
          type: PaymentType.CREDIT_CARD,
          closingDay: 5,
          dueDay: 12,
          householdId: household.id,
        },
        {
          name: "Cartão Crédito Inter Nathalia",
          type: PaymentType.CREDIT_CARD,
          closingDay: 10,
          dueDay: 17,
          householdId: household.id,
        },
      ],
    });

    // Regras de Baldes (Variáveis, Contas Fixas e Reserva de Emergência)
    await prisma.bucketRule.createMany({
      data: [
        {
          name: "Mercado",
          icon: "🛒",
          categoryType: BucketCategory.VARIABLE,
          defaultAmount: "1200.00",
          rolloverPolicy: RolloverPolicy.TRANSFER_TO_EMERGENCY,
          isEmergencyFund: false,
          storageAccountId: interCC.id,
          householdId: household.id,
        },
        {
          name: "Pets",
          icon: "🐾",
          categoryType: BucketCategory.VARIABLE,
          defaultAmount: "350.00",
          rolloverPolicy: RolloverPolicy.ACCUMULATE,
          isEmergencyFund: false,
          storageAccountId: nubankJhonCaixinha.id,
          householdId: household.id,
        },
        {
          name: "Lazer",
          icon: "🍕",
          categoryType: BucketCategory.VARIABLE,
          defaultAmount: "500.00",
          rolloverPolicy: RolloverPolicy.TRANSFER_TO_EMERGENCY,
          isEmergencyFund: false,
          storageAccountId: interCC.id,
          householdId: household.id,
        },
        {
          name: "Reserva de Emergência",
          icon: "🛡️",
          categoryType: BucketCategory.VARIABLE,
          defaultAmount: "800.00",
          rolloverPolicy: RolloverPolicy.ACCUMULATE,
          isEmergencyFund: true,
          storageAccountId: nubankReserva.id,
          householdId: household.id,
        },
        {
          name: "Aluguel",
          icon: "🏠",
          categoryType: BucketCategory.FIXED_BILL,
          defaultAmount: "1800.00",
          dueDay: 10,
          rolloverPolicy: RolloverPolicy.TRANSFER_TO_EMERGENCY,
          isEmergencyFund: false,
          storageAccountId: interCC.id,
          householdId: household.id,
        },
        {
          name: "Energia Elétrica",
          icon: "⚡",
          categoryType: BucketCategory.FIXED_BILL,
          defaultAmount: "250.00",
          dueDay: 15,
          rolloverPolicy: RolloverPolicy.TRANSFER_TO_EMERGENCY,
          isEmergencyFund: false,
          storageAccountId: interCC.id,
          householdId: household.id,
        },
        {
          name: "Internet",
          icon: "🌐",
          categoryType: BucketCategory.FIXED_BILL,
          defaultAmount: "120.00",
          dueDay: 20,
          rolloverPolicy: RolloverPolicy.TRANSFER_TO_EMERGENCY,
          isEmergencyFund: false,
          storageAccountId: interCC.id,
          householdId: household.id,
        },
      ],
    });
  }

  console.log("Seed concluído com sucesso!");
}

main()
  .catch((error) => {
    console.error("Erro ao executar seed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
