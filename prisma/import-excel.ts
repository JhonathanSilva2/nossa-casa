import {
  BucketCategory,
  ExpenseStatus,
  IncomeStatus,
  PaymentType,
  Prisma,
  PrismaClient,
  RolloverPolicy,
} from "@prisma/client";
import { randomUUID } from "crypto";

const prisma = new PrismaClient();
const IS_DRY_RUN = process.argv.includes("--dry-run");

interface RawRow {
  month: number;
  year: number;
  type: "Despesa" | "Receita";
  description: string;
  amount: number;
  dueDay?: number;
  paid: boolean;
  paymentRaw?: string;
}

const BUCKET_RULES_DEF: Array<{
  name: string;
  icon: string;
  categoryType: BucketCategory;
  defaultAmount: string;
  dueDay: number | null;
  rolloverPolicy: RolloverPolicy;
  isEmergencyFund: boolean;
  isActive: boolean;
}> = [
  // Ativos - Contas Fixas
  { name: "Condomínio", icon: "🏢", categoryType: BucketCategory.FIXED_BILL, defaultAmount: "100.00", dueDay: 10, rolloverPolicy: RolloverPolicy.TRANSFER_TO_EMERGENCY, isEmergencyFund: false, isActive: true },
  { name: "Água, Gás e Luz", icon: "💡", categoryType: BucketCategory.FIXED_BILL, defaultAmount: "351.93", dueDay: 20, rolloverPolicy: RolloverPolicy.ACCUMULATE, isEmergencyFund: false, isActive: true },
  { name: "Água Mineral", icon: "💧", categoryType: BucketCategory.FIXED_BILL, defaultAmount: "52.00", dueDay: 10, rolloverPolicy: RolloverPolicy.TRANSFER_TO_EMERGENCY, isEmergencyFund: false, isActive: true },
  { name: "Seguro Moto", icon: "🏍️", categoryType: BucketCategory.FIXED_BILL, defaultAmount: "197.28", dueDay: 10, rolloverPolicy: RolloverPolicy.ACCUMULATE, isEmergencyFund: false, isActive: true },
  { name: "Internet (ALTERNATIVA)", icon: "🌐", categoryType: BucketCategory.FIXED_BILL, defaultAmount: "109.99", dueDay: 10, rolloverPolicy: RolloverPolicy.TRANSFER_TO_EMERGENCY, isEmergencyFund: false, isActive: true },
  { name: "Vivo Jhon", icon: "📱", categoryType: BucketCategory.FIXED_BILL, defaultAmount: "35.00", dueDay: 17, rolloverPolicy: RolloverPolicy.TRANSFER_TO_EMERGENCY, isEmergencyFund: false, isActive: true },
  { name: "NuCell Nat", icon: "📱", categoryType: BucketCategory.FIXED_BILL, defaultAmount: "30.00", dueDay: 19, rolloverPolicy: RolloverPolicy.TRANSFER_TO_EMERGENCY, isEmergencyFund: false, isActive: true },
  { name: "FACULDADE", icon: "🎓", categoryType: BucketCategory.FIXED_BILL, defaultAmount: "267.14", dueDay: 10, rolloverPolicy: RolloverPolicy.TRANSFER_TO_EMERGENCY, isEmergencyFund: false, isActive: true },
  // Ativos - Variáveis
  { name: "Mercado", icon: "🛒", categoryType: BucketCategory.VARIABLE, defaultAmount: "1000.00", dueDay: null, rolloverPolicy: RolloverPolicy.TRANSFER_TO_EMERGENCY, isEmergencyFund: false, isActive: true },
  { name: "Pets", icon: "🐾", categoryType: BucketCategory.VARIABLE, defaultAmount: "250.00", dueDay: null, rolloverPolicy: RolloverPolicy.ACCUMULATE, isEmergencyFund: false, isActive: true },
  { name: "Farmácia", icon: "💊", categoryType: BucketCategory.VARIABLE, defaultAmount: "100.00", dueDay: null, rolloverPolicy: RolloverPolicy.ACCUMULATE, isEmergencyFund: false, isActive: true },
  { name: "Padaria", icon: "🥖", categoryType: BucketCategory.VARIABLE, defaultAmount: "50.00", dueDay: null, rolloverPolicy: RolloverPolicy.TRANSFER_TO_EMERGENCY, isEmergencyFund: false, isActive: true },
  { name: "IPVA", icon: "🛵", categoryType: BucketCategory.VARIABLE, defaultAmount: "40.00", dueDay: null, rolloverPolicy: RolloverPolicy.ACCUMULATE, isEmergencyFund: false, isActive: true },
  { name: "IPTU", icon: "🏠", categoryType: BucketCategory.VARIABLE, defaultAmount: "100.00", dueDay: null, rolloverPolicy: RolloverPolicy.ACCUMULATE, isEmergencyFund: false, isActive: true },
  { name: "Reserva de Emergência", icon: "🛡️", categoryType: BucketCategory.VARIABLE, defaultAmount: "0.00", dueDay: null, rolloverPolicy: RolloverPolicy.ACCUMULATE, isEmergencyFund: true, isActive: true },
  // Inativos
  { name: "CrunchRoll", icon: "🍥", categoryType: BucketCategory.FIXED_BILL, defaultAmount: "14.00", dueDay: 10, rolloverPolicy: RolloverPolicy.TRANSFER_TO_EMERGENCY, isEmergencyFund: false, isActive: false },
  { name: "YouTube", icon: "▶️", categoryType: BucketCategory.FIXED_BILL, defaultAmount: "53.00", dueDay: 19, rolloverPolicy: RolloverPolicy.TRANSFER_TO_EMERGENCY, isEmergencyFund: false, isActive: false },
];

const DEC_2026_CARRIED_OVER: Record<string, string> = {
  "Reserva de Emergência": "804.00",
  IPTU: "465.27",
  Pets: "322.30",
  "Seguro Moto": "306.67",
  "Água, Gás e Luz": "169.52",
  IPVA: "167.55",
  Farmácia: "30.25",
  Mercado: "0.00",
  Padaria: "0.00",
};

const DEC_2026_FIXED_INCOMES = [
  { description: "Salário Nat", amount: "700.00", expectedDay: 10, owner: "Nathalia" },
  { description: "Bolsa Familia", amount: "864.00", expectedDay: 28, owner: "Nathalia" },
  { description: "Rayane", amount: "13.50", expectedDay: 10, owner: "Jhonathan" },
  { description: "Loiza e Guilherme", amount: "13.50", expectedDay: 10, owner: "Jhonathan" },
];

// Todos os lançamentos extraídos da aba "Lançamentos" de Controle Financeiro.xlsx
const RAW_LANÇAMENTOS: RawRow[] = [
  // 02-2027 & 01-2027
  { month: 2, year: 2027, type: "Despesa", description: "IPVA 8/7", amount: 40.0, paid: false, paymentRaw: "Caixinha" },
  { month: 1, year: 2027, type: "Despesa", description: "IPVA 7/7", amount: 40.0, paid: false, paymentRaw: "Caixinha" },
  // 12-2026
  { month: 12, year: 2026, type: "Despesa", description: "Ingresso Apresentação Nath", amount: 30.0, dueDay: 10, paid: false },
  { month: 12, year: 2026, type: "Despesa", description: "Sapatilha Nathalia", amount: 55.05, dueDay: 19, paid: false, paymentRaw: "Crédito NuBank" },
  { month: 12, year: 2026, type: "Despesa", description: "IPVA 6/7", amount: 40.0, paid: false, paymentRaw: "Caixinha" },
  // 11-2026
  { month: 11, year: 2026, type: "Despesa", description: "Vestido", amount: 106.9, dueDay: 10, paid: true, paymentRaw: "Mercado Pago" },
  { month: 11, year: 2026, type: "Despesa", description: "Star+", amount: 26.23, dueDay: 10, paid: true, paymentRaw: "Crédito NuBank" },
  { month: 11, year: 2026, type: "Despesa", description: "Ana Carolina Vaz", amount: 1.99, dueDay: 10, paid: true, paymentRaw: "Crédito NuBank" },
  { month: 11, year: 2026, type: "Despesa", description: "Geraldinho", amount: 16.07, dueDay: 10, paid: true, paymentRaw: "Crédito NuBank" },
  { month: 11, year: 2026, type: "Despesa", description: "Sapatilha 1/2", amount: 55.05, dueDay: 10, paid: true, paymentRaw: "Crédito NuBank" },
  { month: 11, year: 2026, type: "Despesa", description: "Mercado e Padaria Campomar", amount: 26.68, dueDay: 10, paid: true, paymentRaw: "Crédito NuBank" },
  { month: 11, year: 2026, type: "Despesa", description: "Hortifrute", amount: 4.98, dueDay: 10, paid: true, paymentRaw: "Crédito NuBank" },
  { month: 11, year: 2026, type: "Despesa", description: "Batel Papelaria (Cabelo Maluco)", amount: 13.8, dueDay: 10, paid: true, paymentRaw: "Crédito NuBank" },
  { month: 11, year: 2026, type: "Despesa", description: "Doce Gatinho", amount: 4.5, dueDay: 10, paid: true, paymentRaw: "Crédito NuBank" },
  { month: 11, year: 2026, type: "Despesa", description: "Restaurante", amount: 21.0, dueDay: 10, paid: true, paymentRaw: "Crédito NuBank" },
  { month: 11, year: 2026, type: "Despesa", description: "Doce Gatinho", amount: 19.5, dueDay: 10, paid: true, paymentRaw: "Crédito NuBank" },
  { month: 11, year: 2026, type: "Despesa", description: "Raquel Miranda", amount: 52.0, dueDay: 10, paid: true, paymentRaw: "Crédito NuBank" },
  { month: 11, year: 2026, type: "Despesa", description: "Mercado", amount: 197.01, dueDay: 10, paid: true, paymentRaw: "Crédito NuBank" },
  { month: 11, year: 2026, type: "Despesa", description: "Anida Modas", amount: 36.0, dueDay: 10, paid: true, paymentRaw: "Crédito NuBank" },
  { month: 11, year: 2026, type: "Despesa", description: "Simone da Cunha", amount: 16.0, dueDay: 10, paid: true, paymentRaw: "Crédito NuBank" },
  { month: 11, year: 2026, type: "Despesa", description: "Farmacia", amount: 100.0, dueDay: 10, paid: true, paymentRaw: "Boleto" },
  { month: 11, year: 2026, type: "Despesa", description: "Condomínio", amount: 100.0, dueDay: 10, paid: false, paymentRaw: "Boleto" },
  { month: 11, year: 2026, type: "Receita", description: "Conta de Água (RIO+)", amount: 203.2, dueDay: 22, paid: true, paymentRaw: "Boleto" }, // Corrigido para Despesa!
  { month: 11, year: 2026, type: "Despesa", description: "Conta de Luz (ENEL)", amount: 177.63, dueDay: 20, paid: true, paymentRaw: "Boleto" },
  { month: 11, year: 2026, type: "Despesa", description: "Gás", amount: 20.0, dueDay: 10, paid: true, paymentRaw: "Caixinha" },
  { month: 11, year: 2026, type: "Despesa", description: "Água Mineral", amount: 52.0, dueDay: 10, paid: true, paymentRaw: "Caixinha" },
  { month: 11, year: 2026, type: "Despesa", description: "Seguro Moto", amount: 134.0, dueDay: 10, paid: true, paymentRaw: "Boleto" },
  { month: 11, year: 2026, type: "Despesa", description: "Internet (ALTERNATIVA)", amount: 109.99, dueDay: 10, paid: true, paymentRaw: "Boleto" },
  { month: 11, year: 2026, type: "Despesa", description: "Vivo Jhon", amount: 35.0, dueDay: 17, paid: false, paymentRaw: "Boleto" },
  { month: 11, year: 2026, type: "Despesa", description: "NuCell Nat", amount: 30.0, dueDay: 1, paid: true, paymentRaw: "Crédito NuBank" },
  { month: 11, year: 2026, type: "Despesa", description: "FACULDADE", amount: 267.14, dueDay: 10, paid: false, paymentRaw: "Boleto" },
  { month: 11, year: 2026, type: "Despesa", description: "YouTube", amount: 53.1, dueDay: 1, paid: true, paymentRaw: "Crédito NuBank" },
  { month: 11, year: 2026, type: "Receita", description: "Salário Nat", amount: 700.0, dueDay: 10, paid: false, paymentRaw: "Pix" },
  { month: 11, year: 2026, type: "Receita", description: "Bolsa Familia", amount: 864.0, dueDay: 28, paid: false, paymentRaw: "Pix" },
  { month: 11, year: 2026, type: "Despesa", description: "Mercado", amount: 1000.0, dueDay: 1, paid: false, paymentRaw: "Pix" },
  { month: 11, year: 2026, type: "Despesa", description: "Pets", amount: 250.0, dueDay: 1, paid: true, paymentRaw: "Caixinha" },
  { month: 11, year: 2026, type: "Despesa", description: "Padaria", amount: 100.0, dueDay: 1, paid: false, paymentRaw: "Caixinha" },
  { month: 11, year: 2026, type: "Despesa", description: "IPVA 5/7", amount: 40.0, paid: false, paymentRaw: "Caixinha" },
  { month: 11, year: 2026, type: "Despesa", description: "IPTU 4/5", amount: 100.0, dueDay: 5, paid: false, paymentRaw: "Caixinha" },
  // 10-2026
  { month: 10, year: 2026, type: "Despesa", description: "NuCell Nat", amount: 30.0, paid: true },
  { month: 10, year: 2026, type: "Despesa", description: "PADARIA", amount: 50.0, dueDay: 5, paid: true },
  { month: 10, year: 2026, type: "Despesa", description: "CrunchRoll", amount: 14.0, dueDay: 5, paid: true },
  { month: 10, year: 2026, type: "Despesa", description: "Youtube", amount: 15.0, dueDay: 5, paid: true },
  { month: 10, year: 2026, type: "Despesa", description: "INTERNET RESIDENCIAL", amount: 109.99, dueDay: 10, paid: true },
  { month: 10, year: 2026, type: "Despesa", description: "Vivo Jhon", amount: 35.88, paid: true },
  { month: 10, year: 2026, type: "Despesa", description: "FARMÁCIA", amount: 100.0, dueDay: 5, paid: true },
  { month: 10, year: 2026, type: "Despesa", description: "FACULDADE", amount: 267.14, paid: true },
  { month: 10, year: 2026, type: "Despesa", description: "IPVA 4/7", amount: 40.0, dueDay: 5, paid: true, paymentRaw: "Caixinha" },
  { month: 10, year: 2026, type: "Despesa", description: "IPTU 4/5", amount: 100.0, dueDay: 5, paid: true, paymentRaw: "Caixinha" },
  { month: 10, year: 2026, type: "Despesa", description: "GASTOS COM ANIMAIS", amount: 250.0, dueDay: 5, paid: true },
  { month: 10, year: 2026, type: "Despesa", description: "SEGURO DA MOTO", amount: 197.28, dueDay: 13, paid: true },
  { month: 10, year: 2026, type: "Despesa", description: "ÁGUA MINERAL", amount: 52.0, dueDay: 5, paid: true },
  { month: 10, year: 2026, type: "Despesa", description: "GÁS", amount: 20.0, dueDay: 5, paid: true },
  { month: 10, year: 2026, type: "Despesa", description: "LUZ (ENEL+)", amount: 124.54, dueDay: 15, paid: true },
  { month: 10, year: 2026, type: "Despesa", description: "ÁGUA (RIO+)", amount: 203.4, dueDay: 24, paid: true, paymentRaw: "Boleto" },
  { month: 10, year: 2026, type: "Despesa", description: "SUPERMERCADO", amount: 1000.0, dueDay: 5, paid: true, paymentRaw: "Pix" },
  { month: 10, year: 2026, type: "Receita", description: "SALÁRIO LÍQUIDO DE NATH", amount: 1400.0, paid: true, paymentRaw: "Pix" },
  // 09-2026
  { month: 9, year: 2026, type: "Receita", description: "SALÁRIO LÍQUIDO DE NATH", amount: 1400.0, paid: true },
  { month: 9, year: 2026, type: "Despesa", description: "CONDOMÍNIO", amount: 100.0, dueDay: 5, paid: true },
  { month: 9, year: 2026, type: "Despesa", description: "SUPERMERCADO", amount: 1000.0, dueDay: 5, paid: true },
  { month: 9, year: 2026, type: "Despesa", description: "ÁGUA (RIO+)", amount: 203.4, dueDay: 24, paid: true },
  { month: 9, year: 2026, type: "Despesa", description: "LUZ (ENEL+)", amount: 124.54, dueDay: 15, paid: true },
  { month: 9, year: 2026, type: "Despesa", description: "GÁS", amount: 20.0, dueDay: 5, paid: true },
  { month: 9, year: 2026, type: "Despesa", description: "ÁGUA MINERAL", amount: 52.0, dueDay: 5, paid: true },
  { month: 9, year: 2026, type: "Despesa", description: "SEGURO DA MOTO", amount: 197.28, dueDay: 13, paid: true },
  { month: 9, year: 2026, type: "Despesa", description: "GASTOS COM ANIMAIS", amount: 250.0, dueDay: 5, paid: true },
  { month: 9, year: 2026, type: "Despesa", description: "IPTU 3/5", amount: 100.0, dueDay: 5, paid: true, paymentRaw: "Caixinha" },
  { month: 9, year: 2026, type: "Despesa", description: "IPVA 3/7", amount: 40.0, dueDay: 5, paid: true, paymentRaw: "Caixinha" },
  { month: 9, year: 2026, type: "Despesa", description: "CARTÃO DE CRÉDITO (EVITE USAR!)", amount: 2300.0, paid: true },
  { month: 9, year: 2026, type: "Despesa", description: "FACULDADE", amount: 267.14, paid: true },
  { month: 9, year: 2026, type: "Despesa", description: "FARMÁCIA", amount: 100.0, dueDay: 5, paid: true },
  { month: 9, year: 2026, type: "Despesa", description: "INTERNET RESIDENCIAL", amount: 109.99, dueDay: 10, paid: true },
  { month: 9, year: 2026, type: "Despesa", description: "PADARIA", amount: 50.0, dueDay: 5, paid: true },
  { month: 9, year: 2026, type: "Despesa", description: "CrunchRoll", amount: 14.0, dueDay: 5, paid: true },
  { month: 9, year: 2026, type: "Despesa", description: "Youtube", amount: 15.0, dueDay: 5, paid: true },
  // 08-2026
  { month: 8, year: 2026, type: "Receita", description: "SALÁRIO LÍQUIDO DE NATH", amount: 1400.0, paid: true },
  { month: 8, year: 2026, type: "Receita", description: "SALÁRIO LÍQUIDO DE JHON", amount: 2500.0, paid: true },
  { month: 8, year: 2026, type: "Despesa", description: "CONDOMÍNIO", amount: 100.0, dueDay: 5, paid: true },
  { month: 8, year: 2026, type: "Despesa", description: "SUPERMERCADO", amount: 1000.0, dueDay: 5, paid: true },
  { month: 8, year: 2026, type: "Despesa", description: "ÁGUA (RIO+)", amount: 203.33, dueDay: 24, paid: true },
  { month: 8, year: 2026, type: "Despesa", description: "LUZ (ENEL+)", amount: 142.04, dueDay: 15, paid: true },
  { month: 8, year: 2026, type: "Despesa", description: "GÁS", amount: 20.0, dueDay: 5, paid: true },
  { month: 8, year: 2026, type: "Despesa", description: "ÁGUA MINERAL", amount: 52.0, dueDay: 5, paid: true },
  { month: 8, year: 2026, type: "Despesa", description: "SEGURO DA MOTO", amount: 197.28, dueDay: 13, paid: true },
  { month: 8, year: 2026, type: "Despesa", description: "GASTOS COM ANIMAIS", amount: 250.0, dueDay: 5, paid: true },
  { month: 8, year: 2026, type: "Despesa", description: "IPTU 2/5", amount: 100.0, dueDay: 5, paid: true, paymentRaw: "Caixinha" },
  { month: 8, year: 2026, type: "Despesa", description: "IPVA 2/7", amount: 40.0, dueDay: 5, paid: true, paymentRaw: "Caixinha" },
  { month: 8, year: 2026, type: "Despesa", description: "FACULDADE", amount: 237.61, paid: true },
  { month: 8, year: 2026, type: "Despesa", description: "FARMÁCIA", amount: 100.0, dueDay: 5, paid: true },
  { month: 8, year: 2026, type: "Despesa", description: "INTERNET RESIDENCIAL", amount: 122.51, dueDay: 10, paid: true },
  { month: 8, year: 2026, type: "Despesa", description: "TELEFONIA/CELULAR", amount: 80.0, paid: true },
  { month: 8, year: 2026, type: "Despesa", description: "PADARIA", amount: 50.0, dueDay: 5, paid: true },
  { month: 8, year: 2026, type: "Despesa", description: "LAZER", amount: 200.0, dueDay: 5, paid: true },
  { month: 8, year: 2026, type: "Despesa", description: "CrunchRoll", amount: 14.0, dueDay: 5, paid: true },
  { month: 8, year: 2026, type: "Despesa", description: "Youtube", amount: 15.0, dueDay: 5, paid: true },
  { month: 8, year: 2026, type: "Despesa", description: "Manutenção da moto", amount: 100.0, paid: true },
  // 07-2026
  { month: 7, year: 2026, type: "Receita", description: "SALÁRIO LÍQUIDO DE NATH", amount: 1400.0, paid: true },
  { month: 7, year: 2026, type: "Receita", description: "SALÁRIO LÍQUIDO DE JHON", amount: 2500.0, paid: true },
  { month: 7, year: 2026, type: "Despesa", description: "CONDOMÍNIO", amount: 100.0, dueDay: 5, paid: true },
  { month: 7, year: 2026, type: "Despesa", description: "SUPERMERCADO", amount: 1000.0, dueDay: 5, paid: true },
  { month: 7, year: 2026, type: "Despesa", description: "ÁGUA (RIO+)", amount: 198.18, dueDay: 24, paid: true },
  { month: 7, year: 2026, type: "Despesa", description: "LUZ (ENEL+)", amount: 128.53, dueDay: 15, paid: true },
  { month: 7, year: 2026, type: "Despesa", description: "GÁS", amount: 20.0, dueDay: 5, paid: true },
  { month: 7, year: 2026, type: "Despesa", description: "ÁGUA MINERAL", amount: 52.0, dueDay: 5, paid: true },
  { month: 7, year: 2026, type: "Despesa", description: "SEGURO DA MOTO", amount: 197.28, dueDay: 13, paid: true },
  { month: 7, year: 2026, type: "Despesa", description: "GASTOS COM ANIMAIS", amount: 250.0, dueDay: 5, paid: true },
  { month: 7, year: 2026, type: "Despesa", description: "IPTU 1/5", amount: 100.0, dueDay: 5, paid: true, paymentRaw: "Caixinha" },
  { month: 7, year: 2026, type: "Despesa", description: "IPVA 1/7", amount: 40.0, dueDay: 5, paid: true, paymentRaw: "Caixinha" },
  { month: 7, year: 2026, type: "Despesa", description: "FARMÁCIA", amount: 100.0, dueDay: 5, paid: true },
  { month: 7, year: 2026, type: "Despesa", description: "INTERNET RESIDENCIAL", amount: 122.51, dueDay: 10, paid: true },
  { month: 7, year: 2026, type: "Despesa", description: "TELEFONIA/CELULAR", amount: 80.0, paid: true },
  { month: 7, year: 2026, type: "Despesa", description: "PADARIA", amount: 50.0, dueDay: 5, paid: true },
  { month: 7, year: 2026, type: "Despesa", description: "LAZER", amount: 200.0, dueDay: 5, paid: true },
  { month: 7, year: 2026, type: "Despesa", description: "CrunchRoll", amount: 14.0, dueDay: 5, paid: true },
  { month: 7, year: 2026, type: "Despesa", description: "Youtube", amount: 15.0, dueDay: 5, paid: true },
  { month: 7, year: 2026, type: "Despesa", description: "Manutenção da moto", amount: 100.0, paid: true },
  { month: 7, year: 2026, type: "Despesa", description: "Manutenção da Janela", amount: 350.0, paid: true },
  { month: 7, year: 2026, type: "Despesa", description: "IPVA ATRASADO", amount: 114.74, paid: true, paymentRaw: "Caixinha" },
];

function normalizeDescription(desc: string): string {
  const trimmed = desc.trim();
  if (/^IPVA (\d)\/7$/i.test(trimmed)) {
    return trimmed.replace(/\/7$/, "/8");
  }
  if (/^farm[aá]cia$/i.test(trimmed)) return "Farmácia";
  if (/^youtube$/i.test(trimmed)) return "YouTube";
  if (/^sal[aá]rio l[ií]quido de nath$/i.test(trimmed)) return "Salário Nat";
  return trimmed;
}

function resolveBucketName(desc: string): string {
  const d = desc.toLowerCase();
  if (d.includes("condom")) return "Condomínio";
  if (d.includes("água mineral") || d.includes("agua mineral")) return "Água Mineral";
  if (d.includes("água") || d.includes("agua") || d.includes("luz") || d.includes("enel") || d.includes("gás") || d.includes("gas")) return "Água, Gás e Luz";
  if (d.includes("seguro") || d.includes("moto")) return "Seguro Moto";
  if (d.includes("internet")) return "Internet (ALTERNATIVA)";
  if (d.includes("vivo") || d.includes("telefonia")) return "Vivo Jhon";
  if (d.includes("nucell")) return "NuCell Nat";
  if (d.includes("faculdade")) return "FACULDADE";
  if (d.includes("mercado") || d.includes("hortifrute")) return "Mercado";
  if (d.includes("pet") || d.includes("animais") || d.includes("gatinho")) return "Pets";
  if (d.includes("farm")) return "Farmácia";
  if (d.includes("padaria")) return "Padaria";
  if (d.includes("ipva")) return "IPVA";
  if (d.includes("iptu")) return "IPTU";
  if (d.includes("crunchroll")) return "CrunchRoll";
  if (d.includes("youtube")) return "YouTube";
  return "Reserva de Emergência";
}

function resolvePaymentMethodName(raw?: string): string {
  if (!raw) return "Pix / Débito NuBank";
  const r = raw.toLowerCase();
  if (r.includes("crédito") || r.includes("credito")) return "Crédito NuBank";
  if (r.includes("boleto")) return "Boleto";
  return "Pix / Débito NuBank";
}

async function main() {
  const normalizedRows = RAW_LANÇAMENTOS.map((row) => {
    const isRioAgua = row.description.toLowerCase().includes("conta de água");
    const type: "Despesa" | "Receita" = isRioAgua ? "Despesa" : row.type;
    const description = normalizeDescription(row.description);
    const ipvaMatch = /^IPVA (\d)\/8$/i.exec(description);

    return {
      ...row,
      type,
      description,
      bucketName: type === "Despesa" ? resolveBucketName(description) : null,
      paymentMethodName: resolvePaymentMethodName(row.paymentRaw),
      installmentNumber: ipvaMatch ? Number(ipvaMatch[1]) : null,
      totalInstallments: ipvaMatch ? 8 : null,
    };
  });

  const expensesToImport = normalizedRows.filter((r) => r.type === "Despesa");
  const historicalIncomes = normalizedRows.filter((r) => r.type === "Receita");

  const activeBuckets = BUCKET_RULES_DEF.filter((b) => b.isActive).length;
  const inactiveBuckets = BUCKET_RULES_DEF.filter((b) => !b.isActive).length;

  console.log("=== RESUMO DA IMPORTAÇÃO (Controle Financeiro.xlsx) ===");
  console.log(`Modo: ${IS_DRY_RUN ? "DRY-RUN (nenhuma alteração no banco)" : "EXECUÇÃO REAL"}`);
  console.log(`Contas de Custódia: 2 (Nubank (Conta / Caixinhas), Caixinha Crédito)`);
  console.log(`Meios de Pagamento: 3 (Crédito NuBank, Pix / Débito NuBank, Boleto)`);
  console.log(`Regras de Baldes: ${BUCKET_RULES_DEF.length} (${activeBuckets} ativos, ${inactiveBuckets} inativos)`);
  console.log(`Despesas a importar: ${expensesToImport.length} (jul/2026 a fev/2027)`);
  console.log(`Receitas históricas (jul–nov/2026): ${historicalIncomes.length}`);
  console.log(`Receitas fixas (dez/2026): ${DEC_2026_FIXED_INCOMES.length}`);
  console.log(`Saldos iniciais (carriedOver) em dez/2026:`);
  for (const [k, v] of Object.entries(DEC_2026_CARRIED_OVER)) {
    console.log(`  - ${k}: R$ ${v}`);
  }

  if (IS_DRY_RUN) {
    console.log("\nDry-run concluído com sucesso. Nenhuma alteração foi gravada no banco.");
    return;
  }

  const household = await prisma.household.findFirst({
    include: { users: true },
  });
  if (!household) {
    throw new Error("Household não encontrado. Rode `npm run db:seed` primeiro.");
  }

  const jhon = household.users.find((u) => u.name.toLowerCase().includes("jhon")) ?? household.users[0];
  const nath = household.users.find((u) => u.name.toLowerCase().includes("nath")) ?? household.users[0];

  // 1. Limpa dados anteriores da casa (mantendo Household e User)
  await prisma.checklistItem.deleteMany({ where: { householdId: household.id } });
  await prisma.expense.deleteMany({ where: { householdId: household.id } });
  await prisma.income.deleteMany({ where: { householdId: household.id } });
  await prisma.monthlyBucket.deleteMany({ where: { householdId: household.id } });
  await prisma.bucketRule.deleteMany({ where: { householdId: household.id } });
  await prisma.paymentMethod.deleteMany({ where: { householdId: household.id } });
  await prisma.storageAccount.deleteMany({ where: { householdId: household.id } });

  // 2. Contas de Custódia
  const nubankMain = await prisma.storageAccount.create({
    data: { name: "Nubank (Conta / Caixinhas)", ownerName: "Conjunta", householdId: household.id },
  });
  const caixinhaCredito = await prisma.storageAccount.create({
    data: { name: "Caixinha Crédito", ownerName: "Conjunta", householdId: household.id },
  });

  // 3. Meios de Pagamento
  const pmCredit = await prisma.paymentMethod.create({
    data: {
      name: "Crédito NuBank",
      type: PaymentType.CREDIT_CARD,
      closingDay: 5,
      dueDay: 12,
      linkedAccountId: caixinhaCredito.id,
      householdId: household.id,
    },
  });
  const pmPix = await prisma.paymentMethod.create({
    data: {
      name: "Pix / Débito NuBank",
      type: PaymentType.DEBIT_PIX,
      linkedAccountId: nubankMain.id,
      householdId: household.id,
    },
  });
  const pmBoleto = await prisma.paymentMethod.create({
    data: {
      name: "Boleto",
      type: PaymentType.DEBIT_PIX,
      linkedAccountId: nubankMain.id,
      householdId: household.id,
    },
  });

  const pmByName: Record<string, string> = {
    "Crédito NuBank": pmCredit.id,
    "Pix / Débito NuBank": pmPix.id,
    Boleto: pmBoleto.id,
  };

  // 4. Regras de Baldes (em lote)
  await prisma.bucketRule.createMany({
    data: BUCKET_RULES_DEF.map((def) => ({
      name: def.name,
      icon: def.icon,
      categoryType: def.categoryType,
      defaultAmount: new Prisma.Decimal(def.defaultAmount),
      dueDay: def.dueDay,
      rolloverPolicy: def.rolloverPolicy,
      isEmergencyFund: def.isEmergencyFund,
      isActive: def.isActive,
      storageAccountId: nubankMain.id,
      householdId: household.id,
    })),
  });

  const createdRules = await prisma.bucketRule.findMany({
    where: { householdId: household.id },
  });
  const defByName = new Map(BUCKET_RULES_DEF.map((d) => [d.name, d]));
  const ruleByName = new Map(
    createdRules.map((r) => [r.name, { id: r.id, def: defByName.get(r.name)! }])
  );

  // 5. Instancia MonthlyBuckets para jul/2026..fev/2027 (em lote)
  const months = [
    { month: 7, year: 2026, isClosed: true },
    { month: 8, year: 2026, isClosed: true },
    { month: 9, year: 2026, isClosed: true },
    { month: 10, year: 2026, isClosed: true },
    { month: 11, year: 2026, isClosed: true },
    { month: 12, year: 2026, isClosed: false },
    { month: 1, year: 2027, isClosed: false },
    { month: 2, year: 2027, isClosed: false },
  ];

  const monthlyBucketsPayload = [];
  for (const m of months) {
    for (const [name, { id: ruleId, def }] of ruleByName.entries()) {
      // Meses futuros/abertos só recebem baldes ativos
      if (!m.isClosed && !def.isActive) continue;
      const carried =
        m.month === 12 && m.year === 2026
          ? DEC_2026_CARRIED_OVER[name] ?? "0.00"
          : "0.00";
      monthlyBucketsPayload.push({
        month: m.month,
        year: m.year,
        name: def.name,
        icon: def.icon,
        categoryType: def.categoryType,
        allocatedAmount: new Prisma.Decimal(def.defaultAmount),
        carriedOver: new Prisma.Decimal(carried),
        dueDay: def.dueDay,
        isPaid: m.isClosed,
        rolloverPolicy: def.rolloverPolicy,
        isClosed: m.isClosed,
        storageAccountId: nubankMain.id,
        bucketRuleId: ruleId,
        householdId: household.id,
      });
    }
  }

  await prisma.monthlyBucket.createMany({ data: monthlyBucketsPayload });

  const allMonthlyBuckets = await prisma.monthlyBucket.findMany({
    where: { householdId: household.id },
    select: { id: true, year: true, month: true, name: true },
  });
  const mbMap = new Map(
    allMonthlyBuckets.map((mb) => [`${mb.year}-${mb.month}-${mb.name}`, mb.id])
  );

  // 6. Importa Despesas (sem gerar ChecklistItem para meses históricos jul–nov/2026)
  const ipvaGroupId = randomUUID();
  await prisma.expense.createMany({
    data: expensesToImport.map((e) => {
      const mbId = mbMap.get(`${e.year}-${e.month}-${e.bucketName}`);
      if (!mbId) {
        throw new Error(`MonthlyBucket não encontrado: ${e.year}-${e.month}-${e.bucketName}`);
      }
      const day = Math.min(28, e.dueDay ?? 10);
      return {
        description: e.description,
        amount: new Prisma.Decimal(e.amount.toFixed(2)),
        status: ExpenseStatus.CONFIRMED,
        date: new Date(e.year, e.month - 1, day, 12, 0, 0),
        installmentGroup: e.installmentNumber ? ipvaGroupId : null,
        installmentNumber: e.installmentNumber,
        totalInstallments: e.totalInstallments,
        monthlyBucketId: mbId,
        paymentMethodId: pmByName[e.paymentMethodName],
        paidByUserId: jhon.id,
        householdId: household.id,
      };
    }),
  });

  // 7. Importa Receitas Históricas (jul–nov/2026) + Receitas Fixas de dez/2026
  await prisma.income.createMany({
    data: [
      ...historicalIncomes.map((inc) => ({
        description: inc.description,
        amount: new Prisma.Decimal(inc.amount.toFixed(2)),
        status: IncomeStatus.CONFIRMED,
        expectedDay: inc.dueDay ?? null,
        month: inc.month,
        year: inc.year,
        userId: inc.description.toLowerCase().includes("jhon") ? jhon.id : nath.id,
        householdId: household.id,
      })),
      ...DEC_2026_FIXED_INCOMES.map((inc) => ({
        description: inc.description,
        amount: new Prisma.Decimal(inc.amount),
        status: IncomeStatus.EXPECTED,
        expectedDay: inc.expectedDay,
        month: 12,
        year: 2026,
        userId: inc.owner === "Jhonathan" ? jhon.id : nath.id,
        householdId: household.id,
      })),
    ],
  });

  console.log("\nImportação real concluída com sucesso!");
}

main()
  .catch((err) => {
    console.error("Erro na importação:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
