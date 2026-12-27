# Proposal

## Why

Na tela **Anual**, "R$ 0,00" em negrito se repete em quase todos os meses e
chama mais atenção que os valores reais. Dezembro fica cortado mesmo em Full HD,
o destaque do mês de referência some nas linhas de total, e em monitores largos
sobra espaço vazio dos lados.

## What Changes

- "R$" aparece uma única vez, no cabeçalho; zeros e meses sem valor viram um
  traço discreto.
- O total de cada grupo passa para a linha do próprio grupo (Despesas e
  Receitas).
- O percentual sai da coluna própria e fica abaixo do nome da despesa.
- O mês de referência é destacado de cima a baixo e escolhido no cabeçalho. O
  seletor com o botão "Aplicar" é removido.
- Nova coluna **Total do ano**, vazia no saldo acumulado.
- A linha sob o mouse é destacada.
- A tela aproveita até 1920px de largura; as demais telas não mudam.

## Non-goals

- Gráfico na Anual.
- Mudanças na visão do celular, em cálculos existentes ou no banco de dados.

## Capabilities

### New Capabilities

- Nenhuma.

### Modified Capabilities

- `financas-pessoais`: apresentação da tabela Anual, total do ano e escolha do
  mês de referência pelo cabeçalho.

## Impact

- **Interface:** `financeiro/src/app/(app)/pessoal/planilha/page.tsx`, o novo
  `tabela-anual.tsx` na mesma pasta e `financeiro/src/components/shell.tsx`.
- **Serviço:** `planilhaDoAno` devolve também os totais do ano.
- **Documentação:** `docs/manual-do-usuario.md` e `regras_de_negocio.md`.
