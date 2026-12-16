# Regras Globais de Arquitetura — Nossa Casa (Antigravity)

Estas regras são **invioláveis** durante todo o desenvolvimento do projeto.

## 1. Stack Obrigatória
- **Framework:** Next.js (App Router) + TypeScript (`strict: true`).
- **Estilo & UI:** Tailwind CSS + `shadcn/ui` + `lucide-react`.
- **Banco de Dados:** PostgreSQL (Supabase) via **Prisma ORM**.
- **Validação:** `zod` em todas as Server Actions e rotas de API.
- **Autenticação & Tempo Real:** Supabase Auth + Supabase Realtime.

## 2. Separação Estrita de Camadas
- **NUNCA** importe ou chame `prisma` diretamente dentro de componentes React (`src/components/`) ou páginas client-side.
- Toda regra de negócio complexa (criação de gasto, parcelamento por balde, geração de checklist, virada de mês, exclusão em cascata e reset) deve residir exclusivamente em `src/services/`.
- `src/actions/` (Server Actions) apenas valida o payload com Zod, verifica a sessão do usuário/householdId e delega para `src/services/`.
- `src/app/api/` é reservado para integrações externas (como o futuro webhook de notificações Android).

## 3. Regras Financeiras Invioláveis
1. **Precisão Decimal:** Nunca use `Float` ou operações aritméticas soltas em ponto flutuante JS para dinheiro. Use `Decimal` do Prisma no banco e arredondamento seguro em centavos nos cálculos.
2. **Imutabilidade Histórica (Snapshot):** Editar uma `BucketRule` altera apenas o `MonthlyBucket` do mês atual e futuros. Meses com `isClosed = true` são somente leitura.
3. **Unificação de Baldes:** Contas Fixas e Orçamentos Variáveis são a mesma entidade (`BucketRule` / `MonthlyBucket`), diferenciadas apenas por `categoryType` (`VARIABLE` vs `FIXED_BILL`).
4. **Parcelamento Flexível:** Compras parceladas geram `N` registros independentes de `Expense` nos meses subsequentes (ligados por `installmentGroup`), permitindo um `monthlyBucketId` diferente para cada parcela.
5. **Checklist Automático:** Toda `Expense` com `status = CONFIRMED` dispara verificação de divergência entre `MonthlyBucket.storageAccountId` e `PaymentMethod`:
   - `DEBIT_PIX` de conta diferente da custódia do balde -> gera `ChecklistItem` (`ACCOUNT_TRANSFER`).
   - `CREDIT_CARD` -> gera `ChecklistItem` (`CREDIT_CARD_RESERVE`) no mês da parcela.
6. **Transações Atômicas:** Criação de gasto + checklist, remanejamento entre baldes, virada de mês e exclusão de lançamentos devem sempre rodar dentro de `prisma.$transaction()`.
7. **Suporte Futuro a Webhook:** Manter `status: ExpenseStatus` (`CONFIRMED` | `DRAFT`) em `Expense`. Registros `DRAFT` não descontam do saldo do balde até serem confirmados.

## 4. Diretrizes Mobile-First & PWA
- Toda tela deve ser desenhada primeiro para viewport mobile (`375px` a `430px`).
- Formulários de ação rápida devem usar **Drawer (gaveta inferior)** em vez de modais centralizados.
- Inputs de valor monetário devem usar `inputMode="decimal"` e máscara de Real (`R$ 0,00`).
- Respeitar `env(safe-area-inset-bottom)` na barra de navegação inferior.

## Regras de Segurança e Execução Autônoma
- Você tem permissão total para criar/editar arquivos dentro deste workspace, instalar pacotes (`npm install`, `shadcn`), rodar testes (`npm test`), build (`npm run build`) e fazer commits locais (`git commit`).
- PROIBIDO sem aprovação explícita do usuário:
  1. Executar `git push` para qualquer repositório remoto.
  2. Executar comandos com `sudo` ou modificar arquivos fora da pasta raiz do projeto.
  3. Ler, imprimir no terminal ou commitar o arquivo `.env` (sempre garantir que `.env` está no `.gitignore`).
  4. Rodar comandos destrutivos de banco de dados (`--force-reset`, `migrate reset`) após o ambiente de produção estar configurado.
