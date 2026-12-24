# Spec Delta

## MODIFIED Requirements

### Requirement: Fechamento em ordem
O sistema MUST permitir fechar um mês somente quando todos os meses
anteriores que têm apontamentos estiverem fechados. Meses sem nenhum
apontamento e meses em regime CLT MUST NOT bloquear o fechamento.

#### Scenario: Mês anterior aberto
- **WHEN** fevereiro tem apontamentos e está aberto, e o usuário tenta fechar março
- **THEN** o sistema recusa o fechamento de março e indica que fevereiro precisa ser fechado antes

#### Scenario: Mês anterior sem apontamentos
- **WHEN** janeiro não tem nenhum apontamento e fevereiro tem
- **THEN** o usuário pode fechar fevereiro sem fechar janeiro

#### Scenario: Volta de CLT para PJ
- **WHEN** abril foi CLT e tem apontamentos, e maio é PJ
- **THEN** o usuário pode fechar maio sem fechar abril

## ADDED Requirements

### Requirement: Apontamentos em mês CLT
Em mês CLT, o sistema MUST permitir cadastrar, editar e mudar o status dos apontamentos e MUST mostrar os totais de horas. O sistema MUST NOT mostrar valor/hora ou valor de faturamento e MUST recusar o fechamento.

#### Scenario: Tela em mês CLT
- **WHEN** o usuário abre Apontamentos em um mês CLT
- **THEN** vê os apontamentos e as horas por status e por chamado, sem valores nem botão Fechar mês

#### Scenario: Tentativa direta de fechamento
- **WHEN** uma requisição tenta fechar um mês CLT
- **THEN** o sistema recusa e não cria faturamento

#### Scenario: Mês PJ após mudar para CLT
- **WHEN** o regime atual é CLT e março, que era PJ, ainda está aberto
- **THEN** março continua mostrando valores e pode ser fechado
