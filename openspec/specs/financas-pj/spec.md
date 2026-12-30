# financas-pj Specification

## Purpose

Controla o dinheiro da PJ: saldo principal, caixinhas, faturamento vindo
dos apontamentos até o recebimento, outras receitas, despesas,
transferências para as caixinhas e para o pessoal, correções, extrato e
painel.

## Requirements

### Requirement: Início sem saldos iniciais
O saldo principal e as caixinhas MUST começar em zero. O sistema MUST NOT
oferecer lançamento de saldo inicial.

#### Scenario: Primeiro acesso à PJ
- **WHEN** o módulo Finanças PJ é aberto pela primeira vez
- **THEN** o saldo principal é R$ 0,00 e nenhuma caixinha tem saldo

### Requirement: Saldos nunca negativos
O sistema MUST recusar qualquer pagamento, transferência, edição, exclusão
ou ajuste que deixe o saldo principal ou o saldo de uma caixinha negativo.

#### Scenario: Pagamento acima do saldo
- **WHEN** o saldo principal é R$ 500,00 e o usuário tenta pagar uma despesa de R$ 800,00
- **THEN** o sistema recusa o pagamento e a despesa continua `Pendente`

#### Scenario: Transferência acima do saldo da caixinha
- **WHEN** a caixinha FGTS tem R$ 200,00 e o usuário tenta transferir R$ 300,00 dela
- **THEN** o sistema recusa a transferência

### Requirement: Sem fechamento mensal na PJ
A PJ MUST NOT ter fechamento mensal. Despesas pendentes MUST NOT bloquear
nenhuma operação e MUST continuar pendentes até serem pagas ou canceladas.
Destinar o saldo principal no fim do mês MUST ser apenas uma orientação,
sem validação.

#### Scenario: Virada de mês com saldo no principal
- **WHEN** o mês termina com R$ 1.000,00 no saldo principal
- **THEN** o sistema não bloqueia nem alerta; o valor continua disponível no mês seguinte

### Requirement: Faturamento aguardando pagamento
Todo faturamento gerado pelo fechamento dos apontamentos MUST aparecer em
Finanças PJ com status `Aguardando pagamento` e previsão de pagamento no
dia 15 do mês seguinte ao mês de competência.

#### Scenario: Faturamento de março
- **WHEN** março é fechado com faturamento de R$ 10.000,00
- **THEN** Finanças PJ mostra o faturamento de março `Aguardando pagamento` com previsão para 15 de abril

### Requirement: Registro da nota fiscal
O sistema MUST permitir registrar a nota fiscal de um faturamento com
número e data de emissão. O valor da nota MUST ser o valor do faturamento
e MUST NOT ser editado. Cada faturamento MUST ter no máximo uma nota.

#### Scenario: Registrar nota
- **WHEN** o usuário registra a nota número 123 emitida em 03/04 para o faturamento de março
- **THEN** a nota fica vinculada ao faturamento com o mesmo valor e o fechamento de março não pode mais ser cancelado

### Requirement: Confirmação do recebimento
O valor do faturamento MUST entrar no saldo principal somente quando o
usuário confirmar o recebimento, informando a data real. O recebimento MUST
ser integral, em um único lançamento, e o status MUST passar para
`Recebido`. Um faturamento sem nota registrada MUST NOT ter o recebimento
confirmado.

#### Scenario: Confirmar recebimento
- **WHEN** o usuário confirma o recebimento do faturamento de março em 16/04
- **THEN** o saldo principal aumenta no valor do faturamento, com data 16/04, e o status passa para `Recebido`

#### Scenario: Recebimento sem nota
- **WHEN** o usuário tenta confirmar o recebimento de um faturamento sem nota registrada
- **THEN** o sistema recusa e pede o registro da nota primeiro

#### Scenario: Recebimento repetido
- **WHEN** o faturamento de março já está `Recebido`
- **THEN** o sistema não permite confirmar o recebimento de novo

### Requirement: Faturamento atrasado
O sistema MUST mostrar como atrasado o faturamento `Aguardando pagamento`
cuja previsão de pagamento já passou. O estado atrasado MUST ser calculado,
não armazenado.

#### Scenario: Passou do dia 15
- **WHEN** hoje é 16/04 e o faturamento de março ainda está `Aguardando pagamento`
- **THEN** o faturamento aparece destacado como atrasado

### Requirement: Outras receitas
O sistema MUST permitir lançar outras receitas, de uso excepcional, com
descrição, categoria, valor, data de recebimento e observação opcional. Ao
salvar, o valor MUST entrar no saldo principal e no extrato.

#### Scenario: Lançar juros
- **WHEN** o usuário lança R$ 12,50 de juros em 10/05
- **THEN** o saldo principal aumenta R$ 12,50 e o lançamento aparece no extrato

### Requirement: Categorias da PJ
O sistema MUST manter uma lista de categorias, editável pelo usuário,
usada em receitas e despesas da PJ.

#### Scenario: Nova categoria
- **WHEN** o usuário cria a categoria "Impostos"
- **THEN** ela fica disponível no cadastro de receitas e despesas da PJ

### Requirement: Despesas recorrentes
O sistema MUST permitir cadastrar despesas recorrentes com descrição,
categoria, valor, dia de vencimento, periodicidade (mensal ou anual), data
de início, data de término opcional e situação ativa ou inativa. A despesa
anual MUST vencer no mês da data de início. Quando o dia de vencimento não
existir no mês, MUST ser usado o último dia do mês.

#### Scenario: Vencimento no dia 31 em fevereiro
- **WHEN** uma despesa mensal vence no dia 31 e o mês é fevereiro de um ano não bissexto
- **THEN** a ocorrência de fevereiro vence em 28/02

#### Scenario: Despesa anual
- **WHEN** uma despesa anual tem data de início em 10/07/2027
- **THEN** ela gera uma ocorrência por ano, sempre em julho

### Requirement: Geração das despesas do mês
O sistema MUST gerar as ocorrências das despesas recorrentes ativas de um
mês quando o usuário abrir o mês corrente ou um anterior em Despesas do mês,
ou quando usar o botão "Gerar despesas do mês". Meses futuros MUST ser
gerados somente pelo botão. A geração MUST NOT criar ocorrências repetidas.
Cada ocorrência MUST começar como `Pendente`.

#### Scenario: Gerar duas vezes
- **WHEN** o usuário usa "Gerar despesas do mês" duas vezes para abril
- **THEN** cada despesa recorrente tem uma única ocorrência em abril

#### Scenario: Mês futuro
- **WHEN** em abril o usuário abre maio em Despesas do mês
- **THEN** nenhuma despesa recorrente de maio é gerada até ele usar "Gerar despesas do mês"

#### Scenario: Editar recorrência
- **WHEN** o valor de uma despesa recorrente muda de R$ 100,00 para R$ 120,00 depois que abril foi gerado
- **THEN** a ocorrência de abril continua com R$ 100,00 e as ocorrências geradas a partir daí usam R$ 120,00

#### Scenario: Inativar recorrência
- **WHEN** uma despesa recorrente é inativada
- **THEN** as ocorrências já geradas continuam como estão e nenhuma nova ocorrência é gerada

### Requirement: Despesas avulsas
O sistema MUST permitir cadastrar despesas sem recorrência, com descrição,
categoria, valor e data de vencimento, e o mesmo controle de status.

#### Scenario: Cadastrar despesa avulsa
- **WHEN** o usuário cadastra uma despesa avulsa de R$ 300,00 com vencimento em 20/04
- **THEN** a despesa aparece em abril como `Pendente`

### Requirement: Status e pagamento de despesas
Cada despesa MUST ter status `Pendente`, `Pago` ou `Cancelado` e pertencer
ao mês do seu vencimento. O pagamento MUST sair do saldo principal,
registrar a data do pagamento e entrar no extrato. A mesma despesa MUST NOT
ser paga mais de uma vez. Despesas vencidas e próximas do vencimento MUST
ter destaque visual.

#### Scenario: Pagar despesa
- **WHEN** o saldo principal é R$ 2.000,00 e o usuário paga uma despesa de R$ 300,00 em 18/04
- **THEN** o saldo principal passa a R$ 1.700,00 e a despesa fica `Pago` com data 18/04

#### Scenario: Pagamento duplicado
- **WHEN** uma despesa já está `Pago`
- **THEN** o sistema não oferece pagá-la de novo

#### Scenario: Despesa vencida
- **WHEN** hoje é posterior ao vencimento de uma despesa `Pendente`
- **THEN** a despesa aparece destacada como vencida

### Requirement: Caixinhas
O sistema MUST permitir criar caixinhas com nome e descrição. O saldo de
cada caixinha MUST ser calculado pelas movimentações, com histórico
próprio. Uma caixinha com saldo diferente de zero MUST NOT ser excluída nem
inativada.

#### Scenario: Excluir caixinha com saldo
- **WHEN** o usuário tenta excluir a caixinha "Décimo Terceiro" com R$ 3.000,00
- **THEN** o sistema recusa e orienta a transferir o saldo antes

### Requirement: Transferências
O sistema MUST permitir as movimentações: principal → caixinha, caixinha →
principal, principal → pessoal e caixinha → pessoal. Transferências entre
principal e caixinha MUST atualizar os dois saldos. Despesas MUST ser pagas
somente pelo saldo principal.

#### Scenario: Reservar dinheiro
- **WHEN** o usuário transfere R$ 1.000,00 do principal para a caixinha FGTS
- **THEN** o principal diminui R$ 1.000,00, a caixinha aumenta R$ 1.000,00 e as duas movimentações ficam no histórico

#### Scenario: Pagar com dinheiro reservado
- **WHEN** o usuário quer pagar uma despesa com dinheiro de uma caixinha
- **THEN** ele precisa primeiro transferir da caixinha para o principal e depois pagar

### Requirement: Transferência para o pessoal gera receita pessoal
Toda transferência da PJ (principal ou caixinha) para o pessoal MUST gerar
automaticamente uma receita na linha Salário da planilha pessoal, no mês da
data da transferência. A saída da PJ e a entrada pessoal MUST ficar
vinculadas, sem lançamento manual duplicado.

#### Scenario: Pagamento pessoal
- **WHEN** o usuário transfere R$ 5.000,00 do principal para o pessoal em 16/04
- **THEN** o saldo principal diminui R$ 5.000,00 e a linha Salário de abril na planilha pessoal aumenta R$ 5.000,00

### Requirement: Correção de lançamentos no mesmo mês
O sistema MUST permitir editar ou excluir receitas, pagamentos de despesas
e movimentações da PJ enquanto o mês corrente for o mesmo mês da data do
lançamento, recalculando os saldos. Editar ou excluir uma transferência
para o pessoal MUST atualizar a receita vinculada na linha Salário. O
recebimento do faturamento, sempre integral, MUST NOT ser editado; ao ser
excluído, o faturamento MUST voltar a `Aguardando pagamento`.

#### Scenario: Corrigir valor no mesmo mês
- **WHEN** em 20/04 o usuário corrige de R$ 300,00 para R$ 320,00 um pagamento feito em 18/04
- **THEN** o pagamento passa a R$ 320,00 e o saldo principal é recalculado

#### Scenario: Corrigir transferência para o pessoal
- **WHEN** no mesmo mês o usuário corrige uma transferência para o pessoal de R$ 5.000,00 para R$ 4.500,00
- **THEN** a linha Salário daquele mês diminui R$ 500,00

#### Scenario: Desfazer o recebimento do faturamento
- **WHEN** no mesmo mês o usuário exclui o recebimento do faturamento de março
- **THEN** o valor sai do saldo principal e o faturamento volta a `Aguardando pagamento`

### Requirement: Correção de meses anteriores por ajuste
Lançamentos de meses anteriores MUST ficar somente para leitura. A
correção MUST ser feita por um lançamento de ajuste no mês atual, vinculado
ao lançamento original, com valor positivo ou negativo. O recebimento do
faturamento MUST NOT receber ajuste.

#### Scenario: Erro descoberto no mês seguinte
- **WHEN** em maio o usuário descobre que um pagamento de abril foi lançado R$ 50,00 a menos
- **THEN** o lançamento de abril não pode ser editado e o usuário registra em maio um ajuste vinculado a ele, informando a diferença de +R$ 50,00 no valor do pagamento
- **AND** o ajuste entra no extrato como saída de R$ 50,00 (o saldo principal diminui R$ 50,00)

#### Scenario: Ajuste de transferência para o pessoal
- **WHEN** em maio o usuário ajusta em −R$ 200,00 (diferença no valor) uma transferência para o pessoal feita em abril
- **THEN** a linha Salário de maio diminui R$ 200,00 e a de abril não muda

#### Scenario: Ajuste do recebimento do faturamento
- **WHEN** em maio o usuário tenta ajustar o recebimento do faturamento confirmado em abril
- **THEN** o sistema recusa, porque o recebimento é sempre integral

### Requirement: Extrato geral da PJ
O sistema MUST mostrar um extrato com todas as entradas e saídas do saldo
principal (faturamentos recebidos, outras receitas, pagamentos de despesas,
transferências para o pessoal e para caixinhas, resgates de caixinhas e
ajustes), com data, descrição, origem, valor, tipo (entrada ou saída) e
saldo após cada movimentação. O extrato MUST ter filtros por período, tipo
de movimentação, categoria e descrição.

#### Scenario: Filtrar por período
- **WHEN** o usuário filtra o extrato de 01/04 a 30/04
- **THEN** o sistema mostra só as movimentações de abril, com o saldo após cada uma

### Requirement: Painel da PJ
O sistema MUST mostrar um painel com saldo principal, total nas caixinhas,
receitas do mês (o que entrou no saldo principal no mês), despesas
pendentes, despesas pagas e situação do faturamento dos apontamentos.

#### Scenario: Receitas do mês por caixa
- **WHEN** o faturamento de março é recebido em 16/04
- **THEN** o valor aparece em "Receitas do mês" de abril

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
