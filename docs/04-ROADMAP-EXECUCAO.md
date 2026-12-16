# 04. Roadmap de Execução (4 Etapas para o Antigravity)

Execute as etapas nesta ordem exata para evitar conflitos e garantir estabilidade:

## Etapa 1: Fundação & Banco de Dados
- Inicializar Next.js (App Router, TypeScript, Tailwind, `src/`).
- Instalar dependências (`prisma`, `@prisma/client`, `zod`, `lucide-react`, `@supabase/supabase-js`, `@supabase/ssr`, `vitest`).
- Inicializar `shadcn/ui` e instalar componentes base (`drawer`, `button`, `card`, `input`, `label`, `select`, `switch`, `tabs`, `badge`, `progress`, `checkbox`, `sonner`).
- Configurar `src/lib/prisma.ts`, `src/lib/supabase/` e validar `prisma/schema.prisma`.
- Criar `prisma/seed.ts` com dados iniciais de exemplo para Jhonathan & Nathalia (Contas, Cartões, Baldes Fixos e Variáveis).

## Etapa 2: Motor de Regras & Testes Automatizados
- Implementar validadores Zod em `src/lib/validators/`.
- Implementar serviços em `src/services/`:
  - `expense.service.ts` (criação, parcelamento por balde, checklist automático, exclusão em cascata).
  - `bucket.service.ts` (snapshot mensal, cálculo de saldos, remanejamento).
  - `rollover.service.ts` (virada de mês acumulativo vs reserva + fallback de estouro).
  - `reset.service.ts` (limpeza do mês atual e reset de fábrica).
- Criar testes unitários com Vitest cobrindo todas as regras e rodar `npm test` até 100% passarem.
- Criar Server Actions em `src/actions/`.

## Etapa 3: UI/UX Core Mobile-First
- Construir layout `(dashboard)` com Bottom Navigation Bar e botão flutuante `+`.
- Construir Tela Principal (`page.tsx`): Resumo do Mês, Checklist dinâmico, Carrossel Horizontal de Baldes (`scroll-snap-x`) e Lista de Contas Fixas.
- Construir `NewExpenseDrawer` com suporte completo a parcelamento flexível por balde e toggle de Receita.

## Etapa 4: Telas Complementares, Tempo Real & PWA
- Construir Tela de Histórico (filtros + exclusão pontual/lote).
- Construir Tela de Planejamento (Receitas Previstas/Confirmadas + CRUD de Baldes).
- Construir Tela de Configurações (Contas, Cartões, Convite Casal, Fechamento de Mês e Reset de Testes).
- Implementar Auth (Supabase) + `useRealtimeSync` + endpoint base `/api/webhooks/notification`.
- Ativar `public/manifest.json` e meta tags PWA no `app/layout.tsx`.
