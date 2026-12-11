# Proposal

## Why

Hoje o apontamento identifica apenas data, horário e descrição. Na conferência
no site externo e no fechamento mensal não há como saber a qual chamado cada
período de trabalho pertence, o que dificulta localizar divergências e
comprovar as horas faturadas. O protótipo anterior já registrava o chamado;
esse vínculo precisa voltar ao sistema atual.

## What Changes

- Adicionar o campo **número do chamado** ao apontamento.
- O campo será **obrigatório** no cadastro e na edição, aceitando **somente
  dígitos** (1 a 20 caracteres), com espaços nas extremidades descartados.
- Exibir o número do chamado na lista de apontamentos do mês, na edição e no
  resumo do fechamento mensal.
- No resumo do fechamento, agrupar os apontamentos `OK` por chamado, mostrando
  a quantidade de apontamentos e o total de horas de cada chamado.
- Apontamentos existentes antes da migração permanecem válidos: o campo fica
  nulo no banco para registros antigos, mas passa a ser exigido em todo
  cadastro e edição a partir da mudança.
- Atualizar o manual do usuário e as regras de negócio.

## Capabilities

### New Capabilities

- Nenhuma.

### Modified Capabilities

- `apontamentos`: o cadastro passa a exigir o número do chamado e o resumo do
  fechamento passa a apresentar as horas por chamado.

## Impact

- **Banco de dados:** novo campo em `Apontamento` e nova migração Prisma.
- **Serviço:** validação e persistência em `src/modulos/apontamentos/servico.ts`.
- **Interface:** formulário de cadastro, edição, tabela do mês e cartão de
  fechamento em `src/app/(app)/apontamentos/page.tsx`; extração do campo em
  `src/app/(app)/apontamentos/acoes.ts`.
- **Testes:** novos casos em `tests/apontamentos.test.ts`.
- **Documentação:** `docs/manual-do-usuario.md` e `regras_de_negocio.md`.
- **Compatibilidade:** registros antigos sem chamado continuam legíveis e não
  bloqueiam o fechamento; a exigência vale para novos cadastros e edições.
