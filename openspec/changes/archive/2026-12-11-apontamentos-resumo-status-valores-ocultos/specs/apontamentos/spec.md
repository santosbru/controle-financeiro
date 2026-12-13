# Spec Delta

## ADDED Requirements

### Requirement: Resumo de horas por status
O resumo do fechamento MUST apresentar, para o mês selecionado, a duração total
e a quantidade de apontamentos de cada status: `OK`, `Pendente`, `Lançado` e
`Com Erro`. O total de horas `OK` MUST continuar identificado como as horas que
entram no faturamento.

#### Scenario: Totais de todos os status
- **WHEN** março tem 2 apontamentos `OK` somando 6h, 1 `Pendente` de 2h, 1 `Lançado` de 1h e 1 `Com Erro` de 30min
- **THEN** o resumo mostra `Horas OK: 6h (2)`, `Pendentes: 2h (1)`, `Lançadas: 1h (1)` e `Com Erro: 30min (1)`

#### Scenario: Mês sem apontamentos
- **WHEN** o usuário abre um mês sem nenhum apontamento
- **THEN** o resumo mostra cada status com duração `0h` e quantidade `0`

#### Scenario: Somente horas OK entram no faturamento
- **WHEN** março tem 6h `OK` e 2h `Pendente`
- **THEN** `Horas OK` e o valor do faturamento consideram apenas as 6h, e as 2h pendentes aparecem separadas no resumo

### Requirement: Ocultação dos valores financeiros no fechamento
O cartão de fechamento MUST oferecer um controle para mostrar e ocultar
visualmente o valor/hora e o valor do faturamento. No estado oculto, os dois
valores MUST aparecer como `R$ ****`, enquanto horas e status MUST continuar
visíveis. O estado inicial MUST ser oculto, para proteger o sigilo, e a
preferência MUST NOT ser persistida entre recarregamentos.

#### Scenario: Valores ocultos ao abrir
- **WHEN** o usuário abre o fechamento de março
- **THEN** `Valor/hora` e `Valor do faturamento` aparecem como `R$ ****`, e o resumo de horas e status continua visível

#### Scenario: Mostrar valores
- **WHEN** os valores estão ocultos e o usuário aciona o controle
- **THEN** os valores reais de valor/hora e faturamento voltam a ser exibidos

#### Scenario: Ocultar novamente
- **WHEN** os valores estão visíveis e o usuário aciona o controle
- **THEN** `Valor/hora` e `Valor do faturamento` voltam a exibir `R$ ****`, e o resumo de horas e status não muda

#### Scenario: Estado inicial e recarregamento
- **WHEN** o usuário abre ou recarrega a tela de Apontamentos
- **THEN** valor/hora e faturamento aparecem ocultos como `R$ ****`, independentemente de terem sido exibidos antes

#### Scenario: Controle acessível
- **WHEN** o usuário navega por teclado até o controle de ocultar
- **THEN** o controle recebe foco, pode ser acionado por teclado e informa `Ocultar valores` ou `Mostrar valores` conforme o estado
