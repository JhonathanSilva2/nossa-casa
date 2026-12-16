# 01. Regras de Negócio — Nossa Casa

Este documento consolida todas as regras financeiras definidas para o aplicativo de controle de casal (**Jhonathan & Nathalia**).

---

## 1. Fluxo de Entradas: Receitas Previstas vs. Confirmadas
- No início do mês (dia 1º), o casal pode lançar **Receitas Previstas** (`status: EXPECTED`, ex: *Salário Jhonathan dia 05*, *Salário Nathalia dia 15*) para conseguir planejar e distribuir todos os baldes do mês inteiro antecipadamente.
- Quando o dinheiro realmente cair na conta, basta tocar em **Confirmar Entrada** (`status: CONFIRMED`), podendo ajustar o valor real recebido.
- O painel exibe sempre:
  - `Total de Receitas (Confirmadas / Previstas)`
  - `Total Distribuído nos Baldes`
  - `Livre para Alocar` (avisa se a soma dos baldes ultrapassar a receita do mês).
- **Rendimentos de Caixinhas:** Ignorados no fluxo mensal para manter a operação simples e sem ruído.

---

## 2. Baldes Unificados (Fixos e Variáveis)
- Tanto **Orçamentos Variáveis** (ex: *Mercado*, *Pets*, *Lazer*, *Combustível*) quanto **Contas Fixas** (ex: *Aluguel*, *Luz*, *Internet*) são a **mesma entidade de negócio (`BucketRule` / `MonthlyBucket`)**.
- A única diferença é o campo `categoryType`:
  - `VARIABLE`: Exibido no **Carrossel Horizontal** com barra de progresso.
  - `FIXED_BILL`: Exibido na lista de **Contas Fixas do Mês** com dia de vencimento (`dueDay`) e botão de baixa rápida (`isPaid`).
- Todo balde possui:
  - Valor mensal planejado (`defaultAmount`).
  - **Local de Custódia (`storageAccountId`)**: Onde o dinheiro daquele balde fica guardado (pode ser uma *Conta Corrente* ou uma *Caixinha*, ex: `Inter - Conta Corrente`, `Nubank Jhon - Caixinha`).
  - **Política de Sobra (`rolloverPolicy`)**: `ACCUMULATE` ou `TRANSFER_TO_EMERGENCY`.

---

## 3. Lançamento de Gastos Reais & Parcelamento Flexível
- Todo gasto real exige: **Valor**, **Balde de Origem**, **Meio de Pagamento** (Débito/Pix de uma conta ou Cartão de Crédito) e **Quem Pagou**.
- **Modo Envelope Rígido com Alocação Flexível por Parcela:**
  - Compras parceladas (ex: R$ 150 em 3x) geram `N` registros independentes de `Expense` nos meses correspondentes, travando imediatamente os orçamentos futuros.
  - Por padrão, todas as parcelas herdam o balde principal selecionado, mas o usuário pode **escolher um balde diferente para cada parcela** (ex: `Parcela 1 -> Pets`, `Parcela 2 -> Pets`, `Parcela 3 -> Reserva de Emergência`).

---

## 4. Checklist Automático de Movimentação (Conciliação)
O sistema compara automaticamente a **Custódia do Balde** com o **Meio de Pagamento** utilizado e gera tarefas no Checklist em **4 condições exatas**:

1. **Débito/Pix em conta diferente da custódia do balde:**
   - *Exemplo:* Balde *Pets* fica na `Caixinha Nubank Jhon`, mas pagou R$ 150 no `Débito Conta Corrente`.
   - *Tarefa:* `Resgatar R$ 150,00 da Caixinha Nubank Jhon → Conta Corrente (Ref: Pets)`.
2. **Gasto no Cartão de Crédito (Reserva para Fatura):**
   - *Exemplo:* Passou R$ 150 de *Mercado* no `Crédito Nubank Jhon`.
   - *Ação:* Desconta do balde na hora e gera tarefa agrupada no mês da fatura: `Separar R$ 150,00 para Fatura Cartão Jhon (Sair de: Inter - Conta Corrente)`.
   - Em compras parceladas, a tarefa é gerada **no mês de vencimento de cada parcela**, puxando da custódia do balde daquela parcela.
3. **Remanejamento manual entre baldes de custódias diferentes:**
   - Se cobrir um estouro tirando saldo de um balde guardado em outra conta/caixinha, gera tarefa de transferência entre as contas.
4. **Fechamento de mês com transferência para Reserva de Emergência (`TRANSFER_TO_EMERGENCY`):**
   - Se a sobra for enviada para a Reserva e a custódia for diferente, gera tarefa de transferência bancária.

*Não gera tarefa quando:* paga no Débito/Pix da mesma conta da custódia, remaneja dentro da mesma conta, ou sobra em balde `ACCUMULATE`.

---

## 5. Estouro de Balde (Regra Híbrida: Alerta A → Fallback B)
- **Durante o mês (Opção A):** Se um balde passar de 80%, barra fica amarela. Se passar de 100% (negativo), fica vermelho e entra em alerta no topo do painel para o casal **remanejar saldo manualmente** de outro balde ou do saldo *Livre para Alocar*.
- **No fechamento do mês (Opção B - Fallback automático):** Se o mês fechar sem remanejamento manual:
  - Balde `ACCUMULATE`: O valor negativo é descontado do orçamento do mês seguinte (`carriedOver` negativo).
  - Balde `TRANSFER_TO_EMERGENCY`: O valor negativo é abatido diretamente da **Reserva de Emergência**.

---

## 6. Virada de Mês & Histórico Imutável
- Cada mês gera um snapshot congelado (`MonthlyBucket`).
- Editar uma `BucketRule` (valor, custódia ou regra de sobra) afeta **apenas o mês atual e os próximos**. Meses fechados (`isClosed = true`) permanecem intactos para preservar a confiabilidade histórica.

---

## 7. Exclusão Pontual e Reset de Testes
- **Exclusão Pontual:** Apagar um gasto no Histórico reverte o saldo do balde e apaga automaticamente o `ChecklistItem` vinculado. Em compras parceladas, pergunta se deseja apagar *apenas esta parcela* ou *todas as parcelas da compra*.
- **Limpeza de Testes (Configurações):**
  - *Zerar Mês Atual:* Limpa gastos, receitas e checklist do mês atual, mantendo Contas, Cartões e Regras dos Baldes.
  - *Reset de Fábrica:* Limpa todos os dados da casa (exige digitar `"ZERAR"`).

---

## 8. Preparação para Automação Futura (Fora do MVP)
- A tabela `Expense` já possui `status: CONFIRMED | DRAFT`.
- Futuramente, um webhook (`POST /api/webhooks/notification`) receberá notificações do Android (via MacroDroid/Tasker ou serviço nativo) e criará despesas como `DRAFT` para o usuário apenas escolher o balde e confirmar.
