# Proposal

## Why

Finanças pessoais hoje é uma única tela: a planilha anual concentra cadastro de
linhas, lançamento de valores, status de pagamento, totais e saldo acumulado.
Para o uso do dia a dia isso obriga a navegar por uma grade de 12 meses só para
responder "o que preciso pagar neste mês" ou "quanto tenho guardado". A PJ já
resolveu esse problema com submenus (Painel, Despesas do mês, Caixinhas); o
pessoal precisa da mesma separação, além de um lugar próprio para as reservas
pessoais, que hoje não existem.

## What Changes

- Criar o submenu de **Finanças pessoais**, no mesmo padrão do submenu da PJ:
  **Painel**, **Despesas do mês**, **Contas** e **Planilha anual**.
- **BREAKING** — `/pessoal` passa a ser o novo **Painel**; a planilha anual
  atual muda para `/pessoal/planilha`, sem perder nenhuma função.
- **Painel** (`/pessoal`): cartões do mês corrente com despesas, receitas,
  resultado, saldo acumulado (projeção) e total guardado nas Contas; alertas de
  despesas vencidas ou vencendo em até 5 dias; lista de Contas com saldo; resumo
  de despesas pagas × pendentes.
- **Despesas do mês** (`/pessoal/despesas`): lista das despesas do mês
  selecionado com vencimento, tipo/origem, valor e status (`Pago`, `Pendente`,
  `Vencido`); permite marcar/desmarcar o pagamento e editar o valor daquele
  mês. Meses fora da janela de edição ficam somente leitura. Continua sendo
  possível criar/editar linhas, definir valor padrão, encerrar e lançar
  receitas na Planilha anual.
- **Contas** (`/pessoal/contas`): caixinhas pessoais com nome, descrição,
  saldo calculado pelas movimentações, histórico na própria tela e operações
  **Guardar** e **Resgatar**. Saldo nunca negativo; Conta com saldo não pode ser
  excluída nem inativada; Conta com histórico só pode ser inativada. Os
  lançamentos podem ser editados ou excluídos, revalidando o saldo.
- Os lançamentos das Contas são **independentes da planilha**: guardar ou
  resgatar não altera resultado nem saldo acumulado. O total nas Contas aparece
  separado do saldo acumulado no Painel.
- Atualizar o manual do usuário e as regras de negócio.

## Capabilities

### New Capabilities

- Nenhuma. As novas telas fazem parte do módulo existente de Finanças pessoais.

### Modified Capabilities

- `financas-pessoais`: separa definição, ocorrência mensal e reservas; adiciona
  as Contas pessoais (caixinhas), a visão mensal de despesas e o Painel, mantendo
  a planilha anual e suas regras atuais.
- `navegacao-interface`: adiciona o submenu de Finanças pessoais e ajusta a
  navegação para as novas rotas, mantendo o comportamento responsivo.

## Impact

- **Banco de dados:** novos modelos `ContaPessoal` e `MovimentacaoContaPessoal`
  e nova migração Prisma. Nenhum modelo da PJ é alterado.
- **Serviço:** novo submódulo de Contas pessoais e consultas de Painel e de
  Despesas do mês em `src/modulos/financas-pessoais/`.
- **Rotas e interface:** `/pessoal` vira Painel (arquivo atual move para
  `/pessoal/planilha`); novas páginas `/pessoal/despesas` e `/pessoal/contas`;
  submenu em `src/components/shell.tsx`; ações de servidor para as Contas.
- **Testes:** casos de saldo, Guardar/Resgatar, edição/exclusão de lançamento,
  regras de exclusão/inativação, leitura do mês e agregações do Painel.
- **Documentação:** `docs/manual-do-usuario.md` (seções de Finanças pessoais e
  glossário) e `regras_de_negocio.md`.
- **Compatibilidade:** a planilha anual e seus dados permanecem iguais; apenas
  a rota muda. Nenhum saldo acumulado existente é recalculado por causa das
  Contas.
