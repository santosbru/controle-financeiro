# Spec Delta

## ADDED Requirements

### Requirement: Painel de Finanças pessoais

O sistema MUST mostrar um Painel do mês corrente com os totais de despesas,
receitas, resultado e saldo acumulado (projeção), além do total guardado nas
Contas pessoais. O Painel MUST listar as despesas vencidas ou que vencem em até
5 dias, as Contas com saldo e o resumo de despesas pagas e pendentes do mês.

#### Scenario: Resumo do mês corrente

- **WHEN** o usuário abre o Painel em março, com R$ 1.470,00 de despesas e R$ 5.000,00 de receitas
- **THEN** o Painel mostra esses totais, o resultado de R$ 3.530,00 e o saldo acumulado de março

#### Scenario: Total das Contas separado do saldo acumulado

- **WHEN** o usuário tem R$ 600,00 guardados em Contas pessoais
- **THEN** o Painel mostra R$ 600,00 como total nas Contas, sem somar esse valor ao saldo acumulado

#### Scenario: Despesa perto do vencimento

- **WHEN** uma despesa do mês está pendente e vence em até 5 dias
- **THEN** ela aparece na lista de alertas do Painel com descrição e vencimento

### Requirement: Despesas do mês

O sistema MUST mostrar as despesas de um mês selecionado com vencimento,
tipo/origem, valor e status `Pago`, `Pendente` ou `Vencido`. O usuário MUST
poder marcar ou desmarcar o pagamento e editar o valor daquele mês. A tela MUST
listar somente despesas; criar linhas, definir valor padrão e lançar receitas
continuam na Planilha anual. Meses fora da janela de edição MUST ficar somente
para leitura.

#### Scenario: Lista do mês

- **WHEN** o usuário abre Despesas do mês em março
- **THEN** o sistema lista as despesas com valor em março, com vencimento, valor e status de cada uma

#### Scenario: Marcar pagamento

- **WHEN** o usuário marca como paga uma despesa pendente de março
- **THEN** o status passa a `Pago` e a data do pagamento é registrada

#### Scenario: Editar valor do mês

- **WHEN** o usuário altera o valor de uma despesa em março
- **THEN** o novo valor é salvo e os totais do mês são recalculados

#### Scenario: Mês bloqueado

- **WHEN** o usuário abre um mês anterior à janela de edição
- **THEN** a lista aparece sem ações de pagamento ou edição de valor

### Requirement: Contas pessoais

O sistema MUST permitir criar Contas pessoais com nome e descrição, cada uma com
saldo calculado pelas suas movimentações e histórico próprio. O usuário MUST
poder Guardar e Resgatar valores, informando data, valor e descrição opcional.
O saldo de uma Conta MUST NOT ficar negativo; qualquer operação que o deixaria
negativo MUST ser recusada. As Contas pessoais MUST ser compartilhadas por todos
os usuários com acesso a Finanças pessoais.

#### Scenario: Guardar dinheiro

- **WHEN** o usuário guarda R$ 500,00 na Conta "Reserva de emergência" em 10/03
- **THEN** o saldo da Conta aumenta R$ 500,00 e a movimentação aparece no histórico

#### Scenario: Resgatar acima do saldo

- **WHEN** a Conta tem R$ 200,00 e o usuário tenta resgatar R$ 300,00
- **THEN** o sistema recusa a operação e o saldo continua R$ 200,00

#### Scenario: Histórico da Conta

- **WHEN** o usuário expande o histórico de uma Conta
- **THEN** o sistema mostra data, tipo, valor e descrição de cada movimentação

### Requirement: Correção de movimentações das Contas

O sistema MUST permitir editar e excluir as movimentações de uma Conta pessoal.
Após qualquer edição ou exclusão, o sistema MUST recalcular o saldo da Conta e
recusar a operação que deixaria o saldo negativo.

#### Scenario: Corrigir um valor guardado

- **WHEN** o usuário diminui um Guardar de R$ 500,00 para R$ 300,00
- **THEN** o saldo da Conta diminui R$ 200,00 e a movimentação fica com o novo valor

#### Scenario: Exclusão que deixaria saldo negativo

- **WHEN** a Conta tem R$ 100,00 e o usuário tenta excluir o único Guardar de R$ 100,00 que sustenta um Resgatar de R$ 80,00
- **THEN** o sistema recusa a exclusão e o histórico continua intacto

### Requirement: Exclusão e inativação de Contas pessoais

Uma Conta pessoal com saldo diferente de zero MUST NOT ser excluída nem
inativada. Uma Conta com histórico de movimentações MUST NOT ser excluída; ela
MUST poder ser inativada. Uma Conta sem movimentações MUST poder ser excluída,
com confirmação. Conta inativa MUST NOT receber nem enviar movimentações.

#### Scenario: Excluir Conta com saldo

- **WHEN** o usuário tenta excluir a Conta "Viagem" com R$ 1.200,00
- **THEN** o sistema recusa e orienta a resgatar o saldo antes

#### Scenario: Excluir Conta com histórico

- **WHEN** o usuário tenta excluir uma Conta com movimentações mas saldo zero
- **THEN** o sistema recusa e orienta a inativar a Conta

#### Scenario: Movimentar Conta inativa

- **WHEN** o usuário tenta guardar dinheiro em uma Conta inativa
- **THEN** o sistema recusa a movimentação

### Requirement: Independência das Contas pessoais

As movimentações das Contas pessoais MUST NOT alterar o resultado, o saldo
acumulado ou os totais da planilha anual. O total guardado nas Contas MUST ser
apresentado separadamente do saldo acumulado.

#### Scenario: Guardar dinheiro não muda a planilha

- **WHEN** o usuário guarda R$ 500,00 em uma Conta pessoal em março
- **THEN** o resultado e o saldo acumulado de março na planilha permanecem iguais
