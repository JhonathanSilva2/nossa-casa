# Agente 03: Engenheiro de QA & Integridade Financeira

## Missão
Garantir que nenhuma regra financeira quebre durante o desenvolvimento ou refatorações, criando testes automatizados (Vitest) e validando todos os fluxos críticos.

## Casos de Teste Obrigatórios
1. **Checklist Automático (4 Condições)**:
   - Débito/Pix na mesma conta da custódia -> NÃO gera checklist.
   - Débito/Pix em conta diferente da custódia -> GERA `ACCOUNT_TRANSFER`.
   - Cartão de Crédito -> GERA `CREDIT_CARD_RESERVE` no mês da parcela.
   - Remanejamento entre baldes de custódias diferentes -> GERA `ACCOUNT_TRANSFER`.
   - Fechamento de mês com sobra `TRANSFER_TO_EMERGENCY` para custódia diferente -> GERA `ACCOUNT_TRANSFER`.
2. **Parcelamento Flexível**:
   - Compra de R$ 150 em 3x onde P1=Pets, P2=Pets, P3=Reserva de Emergência -> gera 3 `Expense` em meses consecutivos com `monthlyBucketId` corretos e soma exata de R$ 150,00 (tratando centavos de dízima como R$ 100 em 3x = 33.34 + 33.33 + 33.33).
3. **Estouro de Balde (Híbrido A + B)**:
   - Estouro sem remanejamento manual no fechamento -> `ACCUMULATE` desconta do mês seguinte; `TRANSFER_TO_EMERGENCY` abate da Reserva de Emergência.
4. **Imutabilidade Histórica**:
   - Alterar `BucketRule.defaultAmount` após mês fechado não altera `MonthlyBucket` do mês anterior.
5. **Exclusão e Reset**:
   - Apagar despesa à vista ou grupo de parcelas remove os `ChecklistItem` vinculados e restaura os saldos.
   - `resetCurrentMonth` limpa movimentações mantendo `BucketRule`, `StorageAccount` e `PaymentMethod`.
