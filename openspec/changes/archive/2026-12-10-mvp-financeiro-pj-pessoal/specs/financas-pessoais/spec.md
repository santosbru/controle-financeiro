## Purpose

Substitui a planilha Excel pessoal por uma planilha anual compartilhada,
com despesas, receitas, percentuais, status de pagamento, resultado
mensal e saldo acumulado, recebendo automaticamente os pagamentos da PJ.

## ADDED Requirements

### Requirement: Planilha anual compartilhada
O sistema MUST manter uma única planilha pessoal, compartilhada por todos
os usuários com acesso ao módulo, com uma visão por ano e colunas de
janeiro a dezembro. Cada ano MUST mostrar o grupo de despesas, o total de
despesas, o grupo de receitas abaixo das despesas, o total de receitas, o
resultado mensal e o saldo acumulado.

#### Scenario: Dois usuários veem os mesmos dados
- **WHEN** um usuário altera um valor da planilha de 2027
- **THEN** outro usuário com acesso ao módulo vê o mesmo valor alterado

#### Scenario: Trocar de ano
- **WHEN** o usuário seleciona o ano de 2026
- **THEN** o sistema mostra a planilha de 2026 com seus valores

### Requirement: Linhas de despesas e receitas personalizáveis
O sistema MUST permitir criar, editar, reordenar e excluir linhas nos
grupos de despesas e de receitas, cada uma com Tipo/Origem e Descrição
livres. Uma linha sem valores em meses bloqueados MUST poder ser excluída,
com confirmação. Uma linha com valores em meses bloqueados MUST NOT ser
excluída; ela MUST poder ser **encerrada a partir de um mês editável**,
deixando de aparecer desse mês em diante e mantendo os valores dos meses
anteriores.

#### Scenario: Reordenar linhas
- **WHEN** o usuário move a linha "Aluguel" para o topo do grupo de despesas
- **THEN** a nova ordem é mantida em todos os acessos

#### Scenario: Excluir linha sem histórico bloqueado
- **WHEN** o usuário exclui uma linha que só tem valores no mês corrente e nos meses futuros
- **THEN** o sistema pede confirmação e, se confirmada, remove a linha e seus valores

#### Scenario: Encerrar linha com histórico
- **WHEN** em março o usuário quer remover a linha "Academia", que tem valores em janeiro
- **THEN** o sistema oferece encerrar a linha a partir de fevereiro ou março; ela some desse mês em diante e o valor de janeiro continua na planilha

### Requirement: Janela de edição da planilha
O sistema MUST permitir alterar valores e status de pagamento somente no
mês corrente, no mês imediatamente anterior e nos meses futuros. Meses mais
antigos MUST ficar somente para leitura. A janela MUST atravessar a virada
de ano.

#### Scenario: Em março
- **WHEN** o mês corrente é março
- **THEN** o usuário pode editar fevereiro, março e os meses seguintes, e janeiro está bloqueado

#### Scenario: Em janeiro
- **WHEN** o mês corrente é janeiro de 2028
- **THEN** o usuário ainda pode editar dezembro de 2027

#### Scenario: Em fevereiro
- **WHEN** o mês corrente é fevereiro de 2028
- **THEN** dezembro de 2027 está bloqueado

#### Scenario: Status de pagamento em mês bloqueado
- **WHEN** em março o usuário tenta marcar como paga uma despesa de janeiro
- **THEN** o sistema recusa a alteração

### Requirement: Valores mensais
O sistema MUST permitir preencher e editar o valor de cada linha em cada
mês dentro da janela de edição.

#### Scenario: Preencher valor
- **WHEN** o usuário informa R$ 1.200,00 na linha "Aluguel" em maio, com maio dentro da janela de edição
- **THEN** os totais, o resultado e o saldo acumulado de maio em diante são recalculados

### Requirement: Valores recorrentes
O sistema MUST permitir definir um valor padrão para uma linha. O valor
padrão MUST preencher apenas os meses futuros ainda vazios. Alterar o valor
padrão MUST NOT mudar meses já preenchidos nem meses anteriores. Cada mês
MUST continuar editável individualmente.

#### Scenario: Alterar valor padrão
- **WHEN** em junho o valor padrão de "Internet" muda de R$ 100,00 para R$ 120,00
- **THEN** os meses futuros vazios passam a R$ 120,00 e os meses já preenchidos continuam como estavam

### Requirement: Percentual das despesas
O sistema MUST mostrar, para cada despesa, o percentual que ela representa
no total de despesas do mês selecionado.

#### Scenario: Cálculo do percentual
- **WHEN** as despesas do mês somam R$ 6.000,00 e uma despesa é R$ 240,00
- **THEN** o percentual exibido para essa despesa é 4%

### Requirement: Status de pagamento por mês
Cada despesa MUST ter um status de pagamento independente em cada mês:
`Pago` ou `Pendente`, com `Vencido` calculado para pendentes com vencimento
ultrapassado. O usuário MUST poder marcar a ocorrência como paga e o
sistema MUST registrar a data do pagamento. O status MUST aparecer na
planilha junto ao valor e MUST NOT alterar os totais.

#### Scenario: Meses independentes
- **WHEN** a despesa "Aluguel" está paga em janeiro
- **THEN** fevereiro continua `Pendente` até ser marcado

#### Scenario: Pendente não sai do total
- **WHEN** uma despesa de maio está `Pendente`
- **THEN** o valor dela continua no total de despesas de maio

#### Scenario: Despesa vencida
- **WHEN** hoje passou do vencimento de uma despesa `Pendente`
- **THEN** a célula aparece destacada como vencida

### Requirement: Dia de vencimento
Cada despesa MUST poder ter seu próprio dia de vencimento. Sem dia próprio
(vazio ou zero), MUST valer o dia padrão das Configurações. Quando o dia não
existir no mês, MUST ser usado o último dia do mês.

#### Scenario: Dia 31 em abril
- **WHEN** uma despesa vence no dia 31 e o mês é abril
- **THEN** o vencimento de abril é 30/04

### Requirement: Linha Salário recebe os pagamentos da PJ
O sistema MUST manter no grupo de receitas uma linha Salário, criada e
protegida pelo sistema. A célula de cada mês MUST mostrar a soma das
transferências da PJ (principal ou caixinha) com data naquele mês. A linha
Salário MUST NOT ser excluída, renomeada, editada manualmente nem ter valor
recorrente. Correções MUST ser feitas na transferência em Finanças PJ. Um
ajuste sobre uma transferência de mês anterior MUST entrar na linha Salário
do mês do ajuste. A soma vinda da PJ MUST valer também em meses fora da
janela de edição, pois a PJ só altera o mês corrente.

#### Scenario: Duas transferências no mês
- **WHEN** a PJ transfere R$ 4.000,00 em 16/04 e R$ 1.000,00 em 25/04 para o pessoal
- **THEN** a célula de abril da linha Salário mostra R$ 5.000,00

#### Scenario: Tentativa de edição manual
- **WHEN** o usuário tenta digitar um valor na linha Salário
- **THEN** o sistema não permite e indica que o valor vem de Finanças PJ

### Requirement: Resultado e saldo acumulado
O sistema MUST calcular, por mês, total de despesas, total de receitas,
resultado (receitas − despesas) e saldo acumulado (saldo do mês anterior +
resultado do mês). O saldo acumulado MUST começar em zero no primeiro ano de
uso, e o saldo de dezembro MUST ser levado automaticamente para janeiro do
ano seguinte.

#### Scenario: Virada de ano
- **WHEN** o saldo acumulado de dezembro de 2027 é R$ 3.500,00
- **THEN** janeiro de 2028 começa com saldo anterior de R$ 3.500,00

#### Scenario: Primeiro ano
- **WHEN** a planilha é usada pela primeira vez
- **THEN** o saldo anterior do primeiro mês é R$ 0,00
