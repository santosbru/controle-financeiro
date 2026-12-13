# Proposal

## Why

O cartão **Fechamento de {mês}** mostra apenas **Horas OK**, valor/hora e valor
do faturamento. As horas `Pendente`, `Lançado` e `Com Erro` não aparecem
somadas, então o usuário não consegue ver de imediato o que ainda falta para
liberar o fechamento. Além disso, valor/hora e faturamento ficam sempre
expostos, o que incomoda quando a tela é usada em ambiente compartilhado.

## What Changes

- No cartão **Fechamento de {mês}**, exibir o total de horas e a quantidade de
  apontamentos de **todos** os status: `OK`, `Pendente`, `Lançado` e
  `Com Erro`.
- Manter **Horas OK** como o total que entra no faturamento, deixando claro
  que os demais status não entram no cálculo.
- Adicionar um botão de olho (mostrar/ocultar) para os valores financeiros do
  cartão.
- Com os valores ocultos, mostrar `Valor/hora: R$ ****` e
  `Valor do faturamento: R$ ****`, sem esconder horas e status.
- O botão começa no estado **oculto**, para proteger o sigilo assim que a tela
  é aberta; alterna entre os ícones de olho aberto e fechado, funciona por
  teclado e tem rótulo acessível (`Ocultar valores`/`Mostrar valores`).
- O estado de ocultação é apenas visual e vale enquanto a tela estiver aberta;
  não é persistido, não altera dados, permissões ou cálculos e volta ao estado
  oculto ao recarregar.

## Capabilities

### New Capabilities

Nenhuma.

### Modified Capabilities

- `apontamentos`: o resumo do fechamento passa a apresentar os totais por
  status e os valores financeiros passam a poder ser ocultados visualmente.

## Impact

- `financeiro/src/modulos/apontamentos/servico.ts`: `resumoFechamento` passa a
  devolver os totais de minutos e a quantidade por status.
- `financeiro/src/app/(app)/apontamentos/page.tsx`: novo resumo por status e uso
  do componente de ocultação.
- Novo componente cliente para o botão de olho e os valores mascarados.
- Testes de serviço em `financeiro/tests/apontamentos.test.ts`.
- Sem mudança de schema, migração, rota, permissão ou cálculo de faturamento.
