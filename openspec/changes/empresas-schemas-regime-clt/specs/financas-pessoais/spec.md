# Spec Delta

## MODIFIED Requirements

### Requirement: Planilha anual compartilhada
O sistema MUST manter uma única base pessoal por empresa, compartilhada pelos
usuários dessa empresa com acesso ao módulo, com uma visão por ano e colunas de janeiro a
dezembro. A tela Anual MUST mostrar o grupo de despesas, o total de despesas,
o grupo de receitas abaixo das despesas, o total de receitas, o resultado
mensal e o saldo acumulado. A tela Anual MUST ser somente leitura.

#### Scenario: Dois usuários veem os mesmos dados
- **WHEN** um usuário altera um valor na tela Mês de 2027
- **THEN** outro usuário da mesma empresa com acesso ao módulo vê o mesmo valor alterado na Anual e no Mês

#### Scenario: Trocar de ano
- **WHEN** o usuário seleciona o ano de 2026
- **THEN** o sistema mostra a visão anual de 2026 com seus valores

#### Scenario: Anual somente leitura
- **WHEN** o usuário abre a tela Anual
- **THEN** a tela mostra os valores do ano sem campos de edição, sem menu de linha e sem formulário de nova linha

### Requirement: Linha Salário recebe os pagamentos da PJ
O sistema MUST manter no grupo de receitas uma linha Salário, criada e
protegida pelo sistema. A célula de cada mês MUST mostrar a soma das
transferências da PJ (principal ou caixinha) com data naquele mês e, em mês
CLT, do salário fixo vigente. A linha
Salário MUST NOT ser excluída, renomeada, editada manualmente nem ter valor
recorrente. Correções MUST ser feitas na transferência em Finanças PJ ou, no
CLT, no salário em Configurações. Um
ajuste sobre uma transferência de mês anterior MUST entrar na linha Salário
do mês do ajuste. A soma vinda da PJ MUST valer também em meses fora da
janela de edição, pois a PJ só altera o mês corrente.

#### Scenario: Duas transferências no mês
- **WHEN** a PJ transfere R$ 4.000,00 em 16/04 e R$ 1.000,00 em 25/04 para o pessoal
- **THEN** a célula de abril da linha Salário mostra R$ 5.000,00

#### Scenario: Tentativa de edição manual
- **WHEN** o usuário tenta digitar um valor na linha Salário
- **THEN** o sistema não permite e indica se o valor vem de Finanças PJ ou do salário em Configurações

#### Scenario: Salário CLT sem apontamentos
- **WHEN** o salário CLT é R$ 4.000,00 e não há apontamentos no mês
- **THEN** a linha Salário mostra R$ 4.000,00 no Mês, na Anual, em Recorrentes e no total do Painel

#### Scenario: Transferência da PJ em mês CLT
- **WHEN** abril é CLT com salário de R$ 4.000,00 e já havia uma transferência da PJ de R$ 1.000,00 em abril
- **THEN** a célula de abril mostra R$ 5.000,00

#### Scenario: Salário no saldo do ano seguinte
- **WHEN** o salário CLT valeu de outubro a dezembro de 2027
- **THEN** os três salários entram no saldo que inicia janeiro de 2028
