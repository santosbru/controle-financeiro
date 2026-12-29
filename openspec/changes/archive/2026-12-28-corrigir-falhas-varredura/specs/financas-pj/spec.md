# Spec Delta

## ADDED Requirements

### Requirement: Correção com caixinha inativa
O sistema MUST recusar a edição, a exclusão e o ajuste de um lançamento que
movimenta uma caixinha inativa, sem alterar nenhum saldo. A mensagem MUST
orientar a reativar a caixinha antes de corrigir.

#### Scenario: Excluir transferência de caixinha inativa
- **WHEN** a caixinha "Impostos" recebeu R$ 100,00, devolveu R$ 100,00 ao principal e foi inativada, e no mesmo mês o usuário tenta excluir a devolução
- **THEN** o sistema recusa, orienta a reativar a caixinha e os saldos não mudam

#### Scenario: Editar ou ajustar lançamento de caixinha inativa
- **WHEN** o usuário tenta editar, no mesmo mês, ou ajustar, em mês posterior, uma transferência de uma caixinha inativa
- **THEN** o sistema recusa com a mesma orientação e os saldos não mudam

#### Scenario: Corrigir depois de reativar
- **WHEN** o usuário reativa a caixinha e repete a correção
- **THEN** a correção é aceita, respeitadas as demais regras

### Requirement: Limite do lançamento de ajuste
A soma do valor do lançamento original com todos os seus ajustes MUST NOT ficar
abaixo de zero. Um resultado igual a zero MUST ser aceito, pois anula o
lançamento. O limite MUST valer ao criar, editar ou excluir um ajuste, e a
mensagem MUST informar o valor atual do lançamento com os ajustes.

#### Scenario: Ajuste maior que o lançamento
- **WHEN** em maio o usuário ajusta em −R$ 1.000,00 uma transferência para o pessoal de R$ 300,00 feita em abril
- **THEN** o sistema recusa, e o saldo principal e a linha Salário não mudam

#### Scenario: Anular o lançamento
- **WHEN** em maio o usuário ajusta em −R$ 300,00 essa mesma transferência
- **THEN** o ajuste é aceito, o saldo principal aumenta R$ 300,00 e a linha Salário de maio diminui R$ 300,00

#### Scenario: Ajustes acumulados
- **WHEN** a transferência de R$ 300,00 já tem um ajuste de −R$ 200,00 e o usuário tenta outro de −R$ 150,00
- **THEN** o sistema recusa e informa que o valor atual do lançamento é R$ 100,00

#### Scenario: Editar ou excluir um ajuste
- **WHEN** a edição ou a exclusão de um ajuste deixaria a soma do lançamento abaixo de zero
- **THEN** o sistema recusa e o ajuste continua como estava
