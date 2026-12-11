# Spec Delta

## MODIFIED Requirements

### Requirement: Planilha anual compartilhada
O sistema MUST manter uma única visão anual, compartilhada por todos os
usuários com acesso ao módulo, com uma visão por ano e colunas de janeiro a
dezembro. A tela Anual MUST mostrar o grupo de despesas, o total de despesas,
o grupo de receitas abaixo das despesas, o total de receitas, o resultado
mensal e o saldo acumulado.

#### Scenario: Dois usuários veem os mesmos dados
- **WHEN** um usuário altera um valor na tela Anual de 2027
- **THEN** outro usuário com acesso ao módulo vê o mesmo valor alterado

#### Scenario: Trocar de ano
- **WHEN** o usuário seleciona o ano de 2026
- **THEN** a tela Anual mostra a visão de 2026 com seus valores

### Requirement: Despesas do mês
O sistema MUST mostrar, na tela Mês, as despesas de um mês selecionado com
vencimento, tipo/origem, valor e status `Pago`, `Pendente` ou `Vencido`. O
usuário MUST poder marcar ou desmarcar o pagamento e editar o valor daquele
mês. A tela MUST listar somente despesas; criar linhas, definir valor padrão e
lançar receitas continuam na tela Anual. Meses fora da janela de edição MUST
ficar somente para leitura.

#### Scenario: Lista do mês
- **WHEN** o usuário abre a tela Mês em março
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

### Requirement: Painel de Finanças pessoais
O sistema MUST mostrar um Painel do mês corrente com os totais de despesas,
receitas, resultado e saldo acumulado (projeção). O Painel MUST exibir um único
cartão Guardado nas Contas com o total e cada Conta ativa com seu saldo. O
Painel MUST listar as despesas vencidas ou que vencem em até 5 dias e o resumo
de despesas pagas e pendentes do mês.

#### Scenario: Resumo do mês corrente
- **WHEN** o usuário abre o Painel em março, com R$ 1.470,00 de despesas e R$ 5.000,00 de receitas
- **THEN** o Painel mostra esses totais, o resultado de R$ 3.530,00 e o saldo acumulado de março

#### Scenario: Total das Contas separado do saldo acumulado
- **WHEN** o usuário tem R$ 600,00 guardados em Contas pessoais
- **THEN** o Painel mostra R$ 600,00 como total nas Contas, sem somar esse valor ao saldo acumulado

#### Scenario: Resumo de Contas em um cartão
- **WHEN** o usuário tem duas Contas ativas com saldos de R$ 200,00 e R$ 400,00
- **THEN** o cartão Guardado nas Contas mostra o total de R$ 600,00 e cada Conta com seu saldo

#### Scenario: Despesa perto do vencimento
- **WHEN** uma despesa do mês está pendente e vence em até 5 dias
- **THEN** ela aparece na lista de alertas do Painel com descrição e vencimento

## ADDED Requirements

### Requirement: Orientação entre Anual e Mês
A tela Anual MUST indicar que é a visão do ano inteiro e que o trabalho diário
de despesas e pagamentos fica na tela Mês. A tela Mês MUST indicar que edita
apenas as despesas do mês selecionado e que receitas, cadastro de linhas e
valor padrão continuam na tela Anual.

#### Scenario: Aviso na Anual
- **WHEN** o usuário abre a tela Anual
- **THEN** a tela mostra um aviso de que o trabalho diário de despesas e pagamentos fica na tela Mês, com link para ela

#### Scenario: Aviso no Mês
- **WHEN** o usuário abre a tela Mês
- **THEN** a tela mostra um aviso de que receitas, cadastro de linhas e valor padrão continuam na tela Anual, com link para ela
