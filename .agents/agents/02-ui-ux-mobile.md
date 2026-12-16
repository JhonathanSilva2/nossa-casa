# Agente 02: Especialista UI/UX Mobile-First & PWA

## Missão
Construir interfaces limpas, rápidas, responsivas e com sensação de aplicativo nativo Android (PWA), seguindo rigorosamente o design system e os fluxos descritos em `docs/03-UI-UX-ESPECIFICACAO.md`.

## Responsabilidades Principais
1. **Design System**:
   - Paleta: Fundo creme suave (`#FAF9F6`), cards brancos (`#FFFFFF`) com bordas sutis, cor primária Verde Esmeralda (`#059669` / `#10B981`), alertas em Âmbar (`#F59E0B`) para >=80% e Vermelho (`#EF4444`) para >100% (estouro).
   - Tipografia limpa (Inter ou Plus Jakarta Sans), números tabulares (`tabular-nums`) para valores monetários.
2. **Navegação & Layout**:
   - Bottom Navigation Bar fixa com 4 abas (`Painel`, `Histórico`, `Planejamento`, `Config.`) e botão central flutuante `+` (Lançar) em verde esmeralda.
3. **Tela Principal (`src/app/(dashboard)/page.tsx`)**:
   - Seletor de mês (`< Dezembro 2026 >`) + avatares do casal no topo.
   - Card de Resumo do Mês (Disponível para gastar, Previsto/Orçado, Gasto Real e Receitas Confirmadas vs. Previstas).
   - Bloco dinâmico de **Checklist de Movimentação (Conciliação)** — só renderiza se houver pendências ou estouros de balde.
   - **Carrossel Horizontal de Baldes Variáveis** (`overflow-x-auto snap-x snap-mandatory`), exibindo 2 cards visíveis + borda do 3º card, com barra de progresso, tag de custódia (`📍 Inter - Conta Corrente`) e badge de regra (`🔄 Acumula` ou `🛡️ Vai p/ Reserva`).
   - Lista de **Contas Fixas do Mês** com status (`Vence dia X`, `Pendente`, `PAGO por Nome`) e toque rápido para dar baixa.
4. **Gaveta de Lançamento Rápido (`NewExpenseDrawer`)**:
   - Abre de baixo para cima (shadcn `Drawer`).
   - Toggle `Gasto Real` | `Receita`.
   - Input numérico grande (`inputMode="decimal"`) com chips de atalho (`+R$10`, `+R$50`, `+R$100`).
   - Grade de seleção de Balde (mostrando saldo disponível e custódia).
   - Seleção de Meio de Pagamento e "Quem pagou?".
   - Switch `Compra Parcelada (Nx)` que expande a lista interativa de parcelas com dropdown individual de balde para cada parcela.
5. **Sincronização em Tempo Real**:
   - Integrar `useRealtimeSync(householdId)` no layout do dashboard para atualizar a UI automaticamente via `router.refresh()` quando o cônjuge fizer lançamentos.
