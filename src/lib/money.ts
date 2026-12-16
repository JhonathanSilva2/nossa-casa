import { Prisma } from "@prisma/client";

export type DecimalLike = Prisma.Decimal | number | string;

/**
 * Converte um valor monetário (Decimal, number ou string) para centavos inteiros.
 * Evita erros de ponto flutuante em operações financeiras.
 */
export function toCents(value: DecimalLike): number {
  const str =
    typeof value === "number"
      ? value.toFixed(2)
      : typeof value === "string"
        ? value.trim()
        : value.toFixed(2);

  const normalized = str.replace(",", ".");
  const parsed = Number(normalized);

  if (!Number.isFinite(parsed)) {
    throw new Error(`Valor monetário inválido: ${String(value)}`);
  }

  return Math.round(parsed * 100);
}

/**
 * Converte centavos inteiros para Prisma.Decimal com 2 casas decimais.
 */
export function fromCents(cents: number): Prisma.Decimal {
  if (!Number.isInteger(cents)) {
    throw new Error(`Centavos deve ser um inteiro, recebido: ${cents}`);
  }
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  const reais = Math.floor(abs / 100);
  const remainder = abs % 100;
  return new Prisma.Decimal(`${sign}${reais}.${String(remainder).padStart(2, "0")}`);
}

/**
 * Converte centavos inteiros para número com 2 casas decimais (uso em UI/DTO).
 */
export function centsToNumber(cents: number): number {
  return Number((cents / 100).toFixed(2));
}

/**
 * Formata centavos ou Decimal em Real brasileiro (R$ 1.234,56).
 */
export function formatBRL(value: DecimalLike): string {
  const cents = toCents(value);
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(cents / 100);
}

/**
 * Divide um valor total em N parcelas exatas em centavos.
 * Centavos restantes (ex: R$ 100,00 em 3x) são alocados nas primeiras parcelas
 * (ex: 33.34, 33.33, 33.33), garantindo soma exata.
 */
export function splitInstallments(
  totalAmount: DecimalLike,
  totalInstallments: number
): Prisma.Decimal[] {
  if (!Number.isInteger(totalInstallments) || totalInstallments < 1) {
    throw new Error("Número de parcelas deve ser um inteiro >= 1.");
  }

  const totalCents = toCents(totalAmount);
  if (totalCents <= 0) {
    throw new Error("Valor total deve ser maior que zero.");
  }

  const baseCents = Math.floor(totalCents / totalInstallments);
  const remainder = totalCents % totalInstallments;

  return Array.from({ length: totalInstallments }, (_, index) => {
    const cents = baseCents + (index < remainder ? 1 : 0);
    return fromCents(cents);
  });
}

/**
 * Avança (month, year) em `offsetMonths` meses.
 */
export function addMonths(
  month: number,
  year: number,
  offsetMonths: number
): { month: number; year: number } {
  const zeroBased = year * 12 + (month - 1) + offsetMonths;
  const nextYear = Math.floor(zeroBased / 12);
  const nextMonth = (zeroBased % 12) + 1;
  return { month: nextMonth, year: nextYear };
}
