# 02. Arquitetura Técnica e Hospedagem Gratuita

## 1. Stack Escolhida
- **Frontend & Backend:** Next.js (App Router) + TypeScript (`strict`)
- **Estilização:** Tailwind CSS + `shadcn/ui` + `lucide-react`
- **Banco de Dados:** PostgreSQL gerenciado no **Supabase**
- **ORM:** Prisma ORM (usando PgBouncer/Connection Pooling em produção)
- **Autenticação:** Supabase Auth (Google Login ou Magic Link)
- **Tempo Real (Casal):** Supabase Realtime (WebSockets)
- **Distribuição Mobile:** PWA (Progressive Web App) instalável direto no Android via Chrome.

---

## 2. Hospedagem 100% Gratuita (Custo Zero)
| Camada | Serviço | Plano | Observação |
| :--- | :--- | :--- | :--- |
| **App Web / API** | Vercel | Hobby (Free) | Deploy automático via GitHub com HTTPS. |
| **Banco + Auth + Realtime** | Supabase | Free Tier | 500 MB PostgreSQL. Pausa após 7 dias sem uso (uso diário do casal evita pausa). |

---

## 3. Sincronização Simultânea (Você + Esposa)
1. Ambos fazem login com suas contas individuais, mas compartilham o mesmo `householdId` (via código/link de convite na tela de Configurações).
2. O hook `src/hooks/use-realtime-sync.ts` assina mudanças nas tabelas `Expense`, `MonthlyBucket`, `Income` e `ChecklistItem` filtradas pelo `householdId`.
3. Sempre que um dos dois confirmar um gasto, dar check no checklist ou confirmar receita, o outro aparelho recebe o evento via WebSocket e dispara `router.refresh()` para atualizar os Server Components em menos de 1 segundo.

---

## 4. Estrutura de Pastas do Projeto
```text
src/
├── app/
│   ├── (auth)/login/page.tsx
│   ├── (dashboard)/
│   │   ├── layout.tsx              # Bottom Nav + Floating '+' + Realtime Sync
│   │   ├── page.tsx                # Tela 1: Painel Principal
│   │   ├── historico/page.tsx      # Tela 2: Extrato e Exclusão
│   │   ├── planejamento/page.tsx   # Tela 3: Receitas e Gestão de Baldes
│   │   └── config/page.tsx         # Tela 4: Contas, Cartões, Convite e Reset
│   └── api/webhooks/notification/route.ts
├── actions/                        # Server Actions (Zod + Auth + Services)
├── services/                       # Regras de negócio puras + Prisma Transactions
├── components/
│   ├── ui/                         # shadcn/ui
│   ├── dashboard/                  # BucketCarousel, ChecklistCard, FixedBillsList
│   └── forms/                      # NewExpenseDrawer, NewIncomeDrawer, ReallocateDrawer
├── hooks/
│   └── use-realtime-sync.ts
└── lib/
    ├── prisma.ts
    ├── supabase/
    └── validators/
```
