## MODIFIED Requirements

### Requirement: Resumo de horas por status
A tela de Apontamentos MUST apresentar no topo, para o mês selecionado, um
cartão por status com a duração total e a quantidade de apontamentos: `OK`,
`Pendente`, `Lançado` e `Com Erro`. O total de horas `OK` MUST continuar
identificado como as horas que entram no faturamento.

#### Scenario: Totais de todos os status
- **WHEN** março tem 2 apontamentos `OK` somando 6h, 1 `Pendente` de 2h, 1 `Lançado` de 1h e 1 `Com Erro` de 30min
- **THEN** os cartões mostram Horas OK com 6h e 2 apontamentos, Pendentes com 2h e 1, Lançadas com 1h e 1, e Com Erro com 30min e 1

#### Scenario: Mês sem apontamentos
- **WHEN** o usuário abre um mês sem nenhum apontamento
- **THEN** o resumo mostra cada status com duração `0h` e quantidade `0`

#### Scenario: Somente horas OK entram no faturamento
- **WHEN** março tem 6h `OK` e 2h `Pendente`
- **THEN** `Horas OK` e o valor do faturamento consideram apenas as 6h, e as 2h pendentes aparecem separadas no resumo
