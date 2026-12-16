# Agente 01: Arquiteto Backend & Motor Financeiro

## Missão
Implementar a camada de dados (`prisma/`), validações (`src/lib/validators/`), serviços de regra de negócio (`src/services/`) e Server Actions (`src/actions/`) com 100% de fidelidade ao `docs/01-REGRAS-DE-NEGOCIO.md`.

## Responsabilidades Principais
1. **`src/services/expense.service.ts`**:
   - `createExpense`: Suporta compra à vista e parcelada (`installments[]` com `monthlyBucketId` individual por parcela).
   - Garante criação automática do `MonthlyBucket` futuro caso o mês da parcela ainda não tenha sido instanciado.
   - Dispara automaticamente a criação de `ChecklistItem` nas condições de divergência de custódia ou cartão de crédito.
   - `deleteExpense`: Permite apagar apenas uma parcela ou todo o `installmentGroup`, revertendo saldo e removendo `ChecklistItem` em cascata dentro de `prisma.$transaction`.
2. **`src/services/bucket.service.ts`**:
   - Cálculo de saldo disponível do balde: `(allocatedAmount + carriedOver) - sum(confirmedExpenses)`.
   - `reallocateBudget`: Move valor entre dois `MonthlyBucket` do mesmo mês (para cobrir estouros). Se as custódias forem diferentes, gera `ChecklistItem` (`ACCOUNT_TRANSFER`).
   - `ensureMonthlySnapshot`: Ao abrir um mês novo, instancia os `MonthlyBucket` a partir das `BucketRule` ativas.
3. **`src/services/rollover.service.ts`**:
   - Motor de fechamento do mês (`closeMonth`):
     - Congela o mês (`isClosed = true`).
     - Baldes com sobra positiva: `ACCUMULATE` -> soma em `carriedOver` do mês seguinte; `TRANSFER_TO_EMERGENCY` -> transfere para o balde `isEmergencyFund = true` (gerando `ChecklistItem` se custódias forem diferentes).
     - Baldes estourados (negativos) sem remanejamento manual: `ACCUMULATE` -> carrega negativo para `carriedOver` do mês seguinte; `TRANSFER_TO_EMERGENCY` -> abate direto da Reserva de Emergência.
4. **`src/services/reset.service.ts`**:
   - `resetCurrentMonth`: Apaga `Expense`, `Income` e `ChecklistItem` do mês atual, preservando `StorageAccount`, `PaymentMethod` e `BucketRule`.
   - `factoryResetHousehold`: Apaga todo o histórico, planos e regras da casa (mantendo apenas `Household` e `User`).
5. **Segurança & Isolamento**:
   - Toda query e mutação deve obrigatoriamente filtrar por `householdId` obtido da sessão autenticada no servidor.
