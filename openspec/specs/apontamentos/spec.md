# apontamentos Specification

## Purpose

Registra as horas trabalhadas, acompanha a conferência no site externo e
faz o fechamento mensal que gera o faturamento usado na nota fiscal da PJ.

## Requirements

### Requirement: Cadastro de apontamento
O sistema MUST permitir cadastrar um apontamento com número do chamado, data,
hora inicial, hora final e descrição livre. O número do chamado MUST ser
obrigatório e conter apenas dígitos, de 1 a 20 caracteres. O total MUST ser
calculado automaticamente (final − inicial) e armazenado em minutos inteiros.
Todo apontamento novo MUST começar com status `Pendente`.

#### Scenario: Cadastro válido
- **WHEN** o usuário cadastra em 10/03 um apontamento das 08:00 às 12:30 com o chamado `12345`
- **THEN** o sistema grava 270 minutos, exibe `4h30`, o chamado `12345` e o status `Pendente`

#### Scenario: Chamado obrigatório
- **WHEN** o usuário tenta cadastrar um apontamento sem informar o número do chamado
- **THEN** o sistema recusa o cadastro e informa que o número do chamado é obrigatório

#### Scenario: Chamado com formato inválido
- **WHEN** o usuário informa um chamado com letras, espaços internos, barras ou mais de 20 caracteres
- **THEN** o sistema recusa o cadastro e informa que o chamado deve conter apenas dígitos

### Requirement: Validação de horários
O sistema MUST recusar apontamento com hora final menor ou igual à
inicial, com data futura, ou que se sobreponha a outro apontamento do mesmo
dia. A hora final MUST aceitar `24:00` para representar o fim do dia.

#### Scenario: Hora final antes da inicial
- **WHEN** o usuário informa início 14:00 e fim 13:00
- **THEN** o sistema recusa o apontamento

#### Scenario: Sobreposição
- **WHEN** já existe um apontamento das 08:00 às 12:00 e o usuário cadastra outro das 11:00 às 13:00 no mesmo dia
- **THEN** o sistema recusa o novo apontamento e indica o conflito

#### Scenario: Data futura
- **WHEN** o usuário informa uma data posterior à data de hoje
- **THEN** o sistema recusa o apontamento

#### Scenario: Atividade que atravessa a meia-noite
- **WHEN** o usuário trabalhou das 22:00 de 10/03 até 01:00 de 11/03
- **THEN** ele registra dois apontamentos: 10/03 das 22:00 às 24:00 e 11/03 das 00:00 às 01:00

### Requirement: Status do apontamento
O sistema MUST permitir que o usuário altere manualmente o status entre
`Pendente`, `Lançado`, `OK` e `Com Erro` enquanto o mês estiver aberto. Para
`Com Erro`, o usuário MUST poder informar o motivo.

#### Scenario: Corrigir erro com mês aberto
- **WHEN** um apontamento está `Com Erro` e o mês está aberto
- **THEN** o usuário pode mudá-lo para `Pendente`, `Lançado` ou `OK`

### Requirement: Fechamento mensal dos apontamentos
O fechamento MUST ser uma ação explícita do usuário, feita no módulo
Apontamentos, e só MUST ser permitido quando não houver apontamento
`Pendente` ou `Lançado` no mês. O fechamento MUST NOT depender das despesas
da PJ. Ao confirmar, o sistema MUST gerar um único faturamento para o mês de
competência com o total dos apontamentos `OK`.

#### Scenario: Pendências bloqueiam
- **WHEN** o usuário tenta fechar março e existe um apontamento `Lançado` em março
- **THEN** o sistema recusa o fechamento e lista os apontamentos pendentes

#### Scenario: Despesa PJ pendente não bloqueia
- **WHEN** todos os apontamentos de março estão `OK` ou `Com Erro` e existe despesa PJ pendente em março
- **THEN** o sistema permite fechar março

#### Scenario: Conferência antes de confirmar
- **WHEN** o usuário inicia o fechamento de um mês sem pendências
- **THEN** o sistema mostra total de horas, valor/hora vigente e valor total para conferência antes de confirmar

### Requirement: Fechamento em ordem
O sistema MUST permitir fechar um mês somente quando todos os meses
anteriores que têm apontamentos estiverem fechados. Meses sem nenhum
apontamento MUST NOT bloquear o fechamento.

#### Scenario: Mês anterior aberto
- **WHEN** fevereiro tem apontamentos e está aberto, e o usuário tenta fechar março
- **THEN** o sistema recusa o fechamento de março e indica que fevereiro precisa ser fechado antes

#### Scenario: Mês anterior sem apontamentos
- **WHEN** janeiro não tem nenhum apontamento e fevereiro tem
- **THEN** o usuário pode fechar fevereiro sem fechar janeiro

### Requirement: Cálculo do faturamento
O valor do faturamento MUST ser: total de minutos `OK` do mês × valor/hora
vigente no fechamento ÷ 60, arredondado uma única vez no total (half-up, 2
casas). O faturamento MUST guardar uma cópia do valor/hora usado e o
vínculo com os apontamentos que o compõem.

#### Scenario: Arredondamento no total
- **WHEN** março tem 1.000 minutos `OK` e o valor/hora é R$ 95,00
- **THEN** o faturamento é R$ 1.583,33 (1.000 × 95 ÷ 60 = 1.583,333…)

#### Scenario: Apontamentos com erro ficam de fora
- **WHEN** março é fechado com apontamentos `Com Erro`
- **THEN** esses apontamentos não entram no faturamento e não podem ser faturados depois

### Requirement: Um único faturamento por mês
O sistema MUST garantir no banco de dados que exista no máximo um
faturamento por mês de competência.

#### Scenario: Fechamento repetido
- **WHEN** março já está fechado e alguém tenta fechar março de novo
- **THEN** o sistema recusa a operação sem criar outro faturamento

### Requirement: Mês fechado é somente leitura
Com o mês fechado, o sistema MUST recusar criar, editar ou excluir
apontamentos desse mês e mudar o status deles. Apontamentos não faturados
MUST continuar visíveis como histórico.

#### Scenario: Novo apontamento em mês fechado
- **WHEN** março está fechado e o usuário tenta cadastrar um apontamento em 20/03
- **THEN** o sistema recusa o cadastro

### Requirement: Cancelamento do fechamento
O sistema MUST permitir cancelar o fechamento somente do último mês
fechado, e somente enquanto a nota fiscal desse faturamento não tiver sido
registrada. Ao cancelar, o faturamento MUST ser desfeito e o mês MUST voltar
a ficar aberto. Depois de registrada a nota, o cancelamento MUST ser
recusado.

#### Scenario: Cancelar antes da nota
- **WHEN** março está fechado e a nota ainda não foi registrada
- **THEN** o usuário pode cancelar o fechamento, o faturamento de março deixa de existir e os apontamentos de março voltam a ser editáveis

#### Scenario: Cancelar mês que não é o último fechado
- **WHEN** fevereiro e março estão fechados e o usuário tenta cancelar o fechamento de fevereiro
- **THEN** o sistema recusa, porque março precisaria ser cancelado antes

#### Scenario: Cancelar depois da nota
- **WHEN** a nota fiscal do faturamento de março já foi registrada
- **THEN** o sistema recusa o cancelamento do fechamento

### Requirement: Sem transporte entre meses
O sistema MUST NOT levar apontamentos de um mês para o faturamento de outro
mês, e MUST NOT excluir apontamentos automaticamente.

#### Scenario: Apontamento antigo não faturado
- **WHEN** fevereiro foi fechado com um apontamento `Com Erro`
- **THEN** esse apontamento não aparece no fechamento de março e continua no histórico de fevereiro

### Requirement: Exibição do número do chamado
O sistema MUST exibir o número do chamado na lista de apontamentos do mês e no
formulário de edição. Enquanto o mês estiver aberto, a edição MUST permitir
alterar o número do chamado, aplicando as mesmas regras de formato e
obrigatoriedade do cadastro.

#### Scenario: Chamado visível na lista
- **WHEN** o usuário abre um mês com apontamentos cadastrados
- **THEN** cada linha mostra o número do chamado ao lado da descrição

#### Scenario: Alteração do chamado
- **WHEN** o usuário edita um apontamento de um mês aberto e troca o chamado para `98765`
- **THEN** a lista passa a exibir `98765` naquele apontamento

### Requirement: Chamados no resumo do fechamento
O resumo do fechamento MUST agrupar os apontamentos `OK` do mês por número de
chamado e apresentar, para cada chamado, a quantidade de apontamentos e o total
de horas. Apontamentos `Com Erro` MUST NOT entrar nesse agrupamento.

#### Scenario: Agrupamento por chamado
- **WHEN** março tem dois apontamentos `OK` no chamado `12345` somando 6h e um apontamento `OK` no chamado `67890` somando 2h
- **THEN** o resumo do fechamento mostra `12345` com 2 apontamentos e 6h e `67890` com 1 apontamento e 2h

#### Scenario: Chamado com erro fica fora
- **WHEN** um apontamento do chamado `999` está `Com Erro` e não há outro apontamento `OK` nesse chamado
- **THEN** o chamado `999` não aparece no resumo do fechamento
