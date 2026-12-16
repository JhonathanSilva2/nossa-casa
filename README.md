# Nossa Casa — Blueprint Completo para Google Antigravity

Este pacote contém toda a documentação de **Regras de Negócio**, **Arquitetura**, **Especificação de UI/UX Mobile-First**, **Schema do Banco de Dados (Prisma)**, **Manifesto PWA** e os **Agentes/Regras do Antigravity** para construir o aplicativo de controle financeiro de casal (**Jhonathan & Nathalia**).

---

## Como usar no Google Antigravity (Zero Trabalho Manual)

1. Extraia este arquivo `.zip` em uma pasta vazia (ex: `nossa-casa-app`).
2. Abra a pasta no **Google Antigravity**.
3. Cole o prompt abaixo no chat do Antigravity e deixe o agente trabalhar:

```text
Leia todos os arquivos em `.agents/rules/architecture.md`, `.agents/agents/`, `docs/` e `prisma/schema.prisma`.

Quero que você execute o setup completo deste projeto do zero seguindo rigorosamente a documentação:
1. Inicialize um projeto Next.js (App Router, TypeScript, Tailwind CSS, ESLint, src/ directory) nesta pasta, preservando os arquivos já existentes em `.agents/`, `docs/`, `prisma/schema.prisma`, `public/manifest.json` e `.env.example`.
2. Instale todas as dependências necessárias: `prisma`, `@prisma/client`, `zod`, `lucide-react`, `@supabase/supabase-js`, `@supabase/ssr`, `vitest` (dev) e inicialize o `shadcn/ui` (instalando os componentes: button, card, input, label, select, switch, drawer, tabs, badge, progress, separator, checkbox, toast/sonner).
3. Crie o repositório Git local (`git init`), configure `.gitignore` adequado e faça o primeiro commit ("chore: initial blueprint and Next.js setup").
4. Siga o roadmap em `docs/04-ROADMAP-EXECUCAO.md` etapa por etapa, começando pela Etapa 1 (Fundação) e Etapa 2 (Motor de Regras em `src/services/` + testes unitários com Vitest).
5. Me avise apenas quando precisar das chaves reais do `.env` (Supabase) ou da URL do repositório remoto no GitHub para fazer o `git push`.
```

---

## Estrutura do Pacote

* `.agents/rules/architecture.md` — Regras globais invioláveis para o Antigravity.
* `.agents/agents/01-architect-backend.md` — Persona/instruções para Backend, Prisma e Motor de Regras.
* `.agents/agents/02-ui-ux-mobile.md` — Persona/instruções para Frontend, PWA e UI/UX Mobile-First.
* `.agents/agents/03-qa-tester.md` — Persona/instruções para Testes Automatizados e Integridade Financeira.
* `docs/01-REGRAS-DE-NEGOCIO.md` — Todas as regras financeiras detalhadas.
* `docs/02-ARQUITETURA-E-HOSPEDAGEM.md` — Stack, sincronização em tempo real, hospedagem grátis e webhook futuro.
* `docs/03-UI-UX-ESPECIFICACAO.md` — Especificação completa de cada tela, carrossel, modais e design system.
* `docs/04-ROADMAP-EXECUCAO.md` — Plano de execução em 4 etapas.
* `prisma/schema.prisma` — Modelagem definitiva do PostgreSQL.
* `public/manifest.json` — Configuração PWA para Android.
* `.env.example` — Variáveis de ambiente necessárias.
