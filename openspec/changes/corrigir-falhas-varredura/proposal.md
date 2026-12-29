# Proposal

## Why

Uma varredura das regras encontrou quatro falhas que deixam números ou saldos
errados sem aviso: totais que somam receitas como dívida, reajustes que mudam o
passado, dinheiro que some em caixinha inativa e ajustes maiores que o próprio
lançamento. Todas foram reproduzidas e nenhuma é coberta pelos testes atuais.

## What Changes

- **Totais de Recorrentes:** "Compromisso recorrente / mês" e "Dívida parcelada
  restante" passam a somar somente despesas.
- **Mudança de valor de um compromisso:** passa a alterar somente os meses
  futuros não pagos que vieram do compromisso. O mês corrente e o anterior
  mantêm o valor que já tinham, em despesas e em receitas.
- **Caixinha inativa (PJ):** editar, excluir ou ajustar um lançamento que
  envolve uma caixinha inativa passa a ser recusado, com orientação para
  reativá-la antes.
- **Limite do ajuste (PJ):** a soma do lançamento original com os seus ajustes
  não pode ficar abaixo de zero. Anular o lançamento por completo continua
  permitido. O limite vale também ao editar ou excluir um ajuste.

## Non-goals

- Restringir lançamentos da PJ com data em meses passados: a regra fica como
  está por enquanto.
- Os pontos médios e menores da varredura, entre eles o mês apagado que volta
  ao editar o compromisso e a sobra de valores ao mudar o período.
- Corrigir dados já gravados.

## Capabilities

### New Capabilities

- Nenhuma.

### Modified Capabilities

- `financas-pessoais`: totais de dívida só com despesas e alcance da mudança de
  valor de um compromisso.
- `financas-pj`: correção de lançamentos com caixinha inativa e limite do
  lançamento de ajuste.

## Impact

- Código: `financeiro/src/modulos/financas-pessoais/servico.ts` e
  `financeiro/src/modulos/financas-pj/movimentos.ts`.
- Testes: `financeiro/tests/financas-pessoais.test.ts` e
  `financeiro/tests/financas-pj.test.ts`.
- Documentos: `regras_de_negocio.md` e `docs/manual-do-usuario.md`.
- Sem mudança no banco de dados, nas telas ou nas dependências.
