# 03. Especificação Detalhada de UI/UX (Mobile-First)

## 1. Identidade Visual & Design System
- **Estilo:** Limpo, moderno, acolhedor e focado em leitura rápida com uma mão só (thumb-friendly).
- **Paleta de Cores:**
  - Fundo principal: Creme suave / Off-white (`#FAF9F6`)
  - Superfície de cards: Branco puro (`#FFFFFF`) com borda sutil (`#E5E7EB`) e sombra leve (`shadow-sm`).
  - Primária (Ações, Botão `+`, Status Pago): Verde Esmeralda (`#059669` / `#10B981`).
  - Destaque suave (Card Resumo): Gradiente creme/pêssego muito leve (`from-amber-50/60 to-orange-50/40`).
  - Alertas: Âmbar (`#F59E0B`) para balde >= 80% ou pendência de checklist; Vermelho (`#EF4444`) para balde estourado (>100%).
- **Tipografia:** Sans-serif geométrica (`Inter` ou `Plus Jakarta Sans`), sempre usando `tabular-nums` em valores financeiros para alinhamento perfeito.
- **PWA / Sensação Nativa:**
  - `overscroll-behavior-y: contain`
  - Inputs de dinheiro com `inputMode="decimal"` (abre teclado numérico nativo no Android).
  - Barra inferior fixa com `pb-[env(safe-area-inset-bottom)]`.

---

## 2. Navegação Inferior (Bottom Navigation Bar)
5 posições equilibradas:
1. **Painel** (ícone `LayoutGrid`)
2. **Histórico** (ícone `History`)
3. **Botão Central `+` (Lançar)** — Círculo verde esmeralda elevado (`-mt-4`), abre a gaveta de lançamento rápido.
4. **Planejamento** (ícone `CalendarRange`)
5. **Config.** (ícone `Settings`)

---

## 3. Detalhamento das 4 Telas Principais

### Tela 1: Painel Principal (`src/app/(dashboard)/page.tsx`)
1. **Cabeçalho:** Nome da casa (`Nossa Casa`), seletor de mês (`< Dezembro 2026 >`) e avatares do casal (`J & N`) à direita.
2. **Card de Resumo do Mês:**
   - Destaque principal grande: **Disponível para gastar** (ex: `R$ 1.610,00`).
   - Linha secundária: `Orçado: R$ 4.500,00` · `Gasto Real: R$ 2.890,00`.
   - Pill discreta: `Receitas Confirmadas: R$ 3.800 / R$ 5.400`.
3. **Bloco Dinâmico: Checklist de Movimentação (Conciliação):**
   - Fundo âmbar claro (`bg-amber-50/70 border-amber-200`).
   - **Regra de visibilidade:** Só aparece quando houver itens pendentes (`isCompleted = false`) ou alertas de balde estourado.
   - Cada item tem checkbox interativo, título (ex: `Resgatar da Caixinha Pets → Conta Corrente`), subtítulo (`Ref: Ração paga no débito Jhonathan`) e valor à direita.
4. **Carrossel Horizontal: Orçamentos Recorrentes (Baldes Variáveis):**
   - Container horizontal deslizável (`flex gap-3 overflow-x-auto snap-x snap-mandatory pb-2`).
   - Largura dos cards calculada (`min-w-[165px]` ou `w-[44vw]`) para exibir **2 cards inteiros + a borda do 3º card** indicando rolagem lateral.
   - Cabeçalho da seção com link discreto `"Ver todos"`.
   - Conteúdo de cada card:
     - Ícone + Nome (ex: `🛒 Mercado`).
     - Barra de progresso (verde <80%, âmbar 80-100%, vermelha >100%).
     - Valores: `Restam R$ 250,00` (em destaque) e `R$ 950 / R$ 1.200` (menor).
     - Rodapé do card: Tag de custódia (`📍 Inter - Conta`) e badge da política (`🔄 Acumula` ou `🛡️ Vai p/ Reserva`).
5. **Lista: Contas Fixas do Mês (`FIXED_BILL`):**
   - Lista vertical limpa com ícone, nome da conta, tag da custódia, valor à direita e badge de status:
     - Pago: `✓ PAGO por Jhonathan` (verde).
     - Pendente: `Vence dia 20` (laranja/cinza).
   - Tocar em uma conta pendente abre o `NewExpenseDrawer` já preenchido com aquele balde e valor para dar baixa com 1 toque.

---

### Tela 2: Histórico (`src/app/(dashboard)/historico/page.tsx`)
- Barra de filtros horizontais (chips): `Todos`, por Balde, por Pessoa (`Jhonathan` / `Nathalia`), por Meio de Pagamento.
- Lista agrupada por data (ex: *Hoje, 16 Dez*, *Ontem, 15 Dez*).
- Cada item exibe ícone do balde, descrição, meio de pagamento, avatar de quem pagou e valor.
- Ação de **Editar** ou **Excluir** (com diálogo de confirmação; se for parcela, oferece *"Apagar só esta parcela"* ou *"Apagar todas as N parcelas"*).

---

### Tela 3: Planejamento (`src/app/(dashboard)/planejamento/page.tsx`)
- **Card Planejamento do Mês:**
  - Barra segmentada mostrando `Receitas Confirmadas` vs `Receitas Previstas`.
  - Comparativo: `Distribuído nos Baldes` vs `Livre para Alocar` (com botão `+ Distribuir`).
- **Seção Receitas do Mês:**
  - Lista de entradas com status (`✓ Recebido` em verde ou `⏱ Previsto` em âmbar com botão rápido `[Confirmar]`).
- **Seção Distribuição de Baldes (Regras Recorrentes):**
  - Lista de todos os baldes (Fixos e Variáveis) com valor, custódia, política de sobra e botão `[Editar]` / `[+ Novo Balde]`.
  - Aviso claro na edição: *"Alterações valem a partir do mês atual, preservando meses fechados."*

---

### Tela 4: Configurações (`src/app/(dashboard)/config/page.tsx`)
- **Casal / Nossa Casa:** Nome da casa, membros conectados e botão para copiar link/código de convite.
- **Contas & Caixinhas (Custódia):** CRUD de locais onde o dinheiro fica guardado (ex: `Inter - Conta Corrente`, `Nubank Jhon - Caixinha`).
- **Meios de Pagamento:** CRUD de Débito/Pix (vinculado a uma conta) e Cartões de Crédito (com dia de fechamento e vencimento).
- **Fechamento do Mês:** Botão para revisar e executar a virada do mês (`closeMonth`).
- **Zona de Perigo (Testes):**
  - Botão `Limpar movimentações do mês atual`.
  - Botão `Resetar Tudo (Fábrica)` (exige digitar `ZERAR`).

---

## 4. Gavetas Rápidas (Drawers)

### Gaveta `+` Lançar Gasto Real (`NewExpenseDrawer`)
1. **Topo:** Toggle segmentado `Gasto Real` | `Receita`.
2. **Valor:** Input central grande (`R$ 0,00`) + chips de soma rápida (`+R$10`, `+R$50`, `+R$100`).
3. **Balde de Origem:** Grade 2x2 (ou rolável) mostrando nome, saldo disponível e custódia de cada balde.
4. **Meio de Pagamento:** Chips com ícones (`💳 Crédito Nubank Jhon`, `📱 Débito Inter`, etc.).
5. **Quem pagou?:** Toggle grande 50/50 (`Jhonathan` | `Nathalia`).
6. **Switch `Compra Parcelada (Nx)`:**
   - Quando ativado, exibe seletor de parcelas (`2x`, `3x`, `4x`, `6x`, `10x`, `12x`).
   - Renderiza uma lista vertical onde cada linha mostra `Parcela X/N · Mês/Ano · Valor` e um **dropdown individual de balde** à direita (já pré-preenchido com o balde principal, editável com 1 toque).
7. **Descrição (opcional)** + **Data** (Hoje por padrão).
8. **Botão Full-Width Verde Esmeralda:** `Confirmar Gasto`.
