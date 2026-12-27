# Design

## Context

A Anual é somente leitura e usa uma tabela de 12 meses no desktop e um mês por
vez no celular. Todas as telas compartilhavam o limite de 1280px do `Shell`.

## Decisions

- **Totais do ano no serviço.** `planilhaDoAno` soma os meses com `Decimal`, no
  mesmo lugar dos totais mensais, para poder testar sem a interface.
- **Saldo acumulado sem total do ano.** Ele já é uma soma corrida; somar os
  meses daria um número sem significado.
- **Mês de referência só pelo cabeçalho.** Os links já existiam e mantêm `?m=`
  na URL; o formulário era um segundo caminho para a mesma ação. No celular, a
  troca de mês continua pelas setas.
- **Largura por página.** A página marca `data-largo` e o `Shell` amplia o
  limite para 1920px. Formulários e textos das outras telas seguem em 1280px.
- **Zero como traço.** O leitor de tela continua recebendo "0,00" ou "sem valor".

## Risks / Trade-offs

- Em janelas estreitas a rolagem lateral continua; a coluna dos nomes fica fixa.
