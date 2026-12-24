# Spec Delta

## Purpose

Define se a empresa ou pessoa trabalha como PJ ou CLT em cada mês e como isso muda o salário, os apontamentos e o acesso a Finanças PJ.

## ADDED Requirements

### Requirement: Regime por mês
O sistema MUST guardar o regime, PJ ou CLT, com o mês em que começa a valer. O regime de um mês MUST ser o da vigência mais recente iniciada até ele. Sem nenhuma vigência, o regime MUST ser PJ.

#### Scenario: Mudança com início definido
- **WHEN** a empresa é PJ e o administrador define CLT a partir de abril
- **THEN** março continua PJ, e abril e os meses seguintes são CLT

#### Scenario: Empresa que já usava o sistema
- **WHEN** a empresa existia antes desta função e nunca definiu regime
- **THEN** todos os meses são PJ e nada muda no uso

### Requirement: Alteração do regime e do salário
Somente o administrador da empresa MUST poder alterar regime e salário. O mês de início MUST ser o mês anterior, o corrente ou um futuro. O sistema MUST mostrar o histórico e permitir remover uma alteração que comece nesse período, exceto a primeira vigência.

#### Scenario: Início antigo
- **WHEN** em maio o administrador define uma mudança a partir de março
- **THEN** o sistema recusa e informa os meses permitidos

#### Scenario: Cancelar mudança agendada
- **WHEN** o administrador remove uma mudança marcada para o mês seguinte
- **THEN** o regime e o salário anteriores continuam valendo

### Requirement: Salário fixo do CLT
No regime CLT, o sistema MUST exigir um salário mensal líquido maior que zero, com duas casas decimais. Um reajuste MUST valer a partir do mês escolhido e MUST NOT alterar meses anteriores. O sistema MUST NOT calcular descontos.

#### Scenario: Reajuste
- **WHEN** o salário é R$ 4.000,00 e o administrador define R$ 4.500,00 a partir de junho
- **THEN** maio continua com R$ 4.000,00 e junho passa a R$ 4.500,00

#### Scenario: Salário inválido
- **WHEN** o administrador escolhe CLT e informa salário vazio, zero ou negativo
- **THEN** o sistema recusa a alteração

#### Scenario: Empresa CLT recém-criada
- **WHEN** o gestor cria uma empresa CLT e o administrador ainda não informou o salário
- **THEN** a linha Salário fica vazia e o administrador vê um aviso para informá-lo em Configurações

### Requirement: Mês faturado permanece PJ
O sistema MUST recusar qualquer alteração ou remoção de regime que transforme em CLT um mês com faturamento.

#### Scenario: Mês já fechado
- **WHEN** março está fechado com faturamento e o administrador define CLT a partir de março
- **THEN** o sistema recusa e informa que março já foi faturado

### Requirement: Finanças PJ indisponível no CLT
Enquanto o regime do mês corrente for CLT, Finanças PJ MUST ficar indisponível para todos, inclusive administradores, no menu, no dashboard e no acesso direto. Os dados da PJ MUST ser preservados e voltar a aparecer quando o regime voltar a PJ.

#### Scenario: Acesso direto
- **WHEN** o regime atual é CLT e o administrador abre o endereço de uma tela de Finanças PJ
- **THEN** o sistema recusa o acesso

#### Scenario: Volta para PJ
- **WHEN** o regime volta a PJ no mês corrente
- **THEN** Finanças PJ reaparece com os dados e saldos anteriores

#### Scenario: Mudança agendada
- **WHEN** o regime muda para CLT no próximo mês
- **THEN** Finanças PJ continua disponível até o fim do mês corrente

### Requirement: Aviso de pendências da PJ
Ao mudar de PJ para CLT, o sistema MUST listar meses com apontamentos ainda não fechados, faturamentos não recebidos, despesas pendentes e saldo nas contas da PJ, e MUST pedir confirmação antes de salvar.

#### Scenario: Faturamento a receber
- **WHEN** o faturamento de março não foi recebido e o administrador define CLT a partir de abril
- **THEN** o sistema avisa sobre esse faturamento e só salva após confirmação

#### Scenario: Sem pendências
- **WHEN** não há pendências nem saldo na PJ
- **THEN** o sistema salva a mudança sem pedir essa confirmação
