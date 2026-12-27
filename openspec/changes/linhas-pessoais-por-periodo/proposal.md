# Proposal

## Why

Toda linha pessoal aparece em todos os meses até ser encerrada à mão. Uma despesa avulsa de janeiro continua na lista de fevereiro em diante, sem valor, e um parcelamento concluído também. As listas crescem sem parar e escondem o que importa no mês.

## What Changes

- **BREAKING** (comportamento da tela): cada linha passa a aparecer só nos meses em que faz sentido:
  - **avulsa**: somente nos meses em que tem valor;
  - **recorrente**: do mês de início em diante, até o compromisso ou a linha ser encerrada;
  - **parcelada**: da primeira à última parcela.
- "Adicionar linha" passa a pedir o **valor** e grava o lançamento no mês aberto.
- Repetir uma linha avulsa idêntica em outro mês reaproveita a linha existente, para a Anual não acumular linhas repetidas.
- A Anual mostra só as linhas com valor ou compromisso no ano exibido.
- Recorrentes deixa de listar as avulsas. Linhas sem nenhum valor e linhas encerradas ficam em uma lista separada, **Fora de uso**, para reutilizar ou excluir.
- Uma linha avulsa pode virar recorrente ou parcelada pelo menu **Editar** da sub-aba Do mês.
- Mover uma linha para cima ou para baixo considera só as linhas visíveis no mês.

Nenhum valor é apagado e nenhum total muda.

## Capabilities

### New Capabilities

Nenhuma.

### Modified Capabilities

- `financas-pessoais`: visibilidade das linhas por período, cadastro de linha avulsa com valor, reabertura e fim de parcelamento, reordenação pelas linhas visíveis e conteúdo da sub-aba Recorrentes.

## Impact

- Serviço `financeiro/src/modulos/financas-pessoais/servico.ts` e ações `financeiro/src/app/(app)/pessoal/acoes.ts`.
- Telas Mês (Do mês e Recorrentes) e Anual, em `financeiro/src/app/(app)/pessoal/`.
- Testes em `financeiro/tests/financas-pessoais.test.ts`.
- `docs/manual-do-usuario.md` e `regras_de_negocio.md`.
- Sem migração de banco e sem dependência nova. Painel, Contas e Finanças PJ não mudam.
