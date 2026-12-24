# Spec Delta

## MODIFIED Requirements

### Requirement: Migrações aplicadas na inicialização
A aplicação MUST aplicar as migrações pendentes do cadastro central e de todas
as empresas, inclusive desativadas, ao iniciar, antes
de aceitar requisições. Se alguma migração falhar, a aplicação MUST NOT iniciar e
MUST informar no log a empresa afetada.

#### Scenario: Nova versão com migração
- **WHEN** uma nova versão com migração é iniciada
- **THEN** a migração é aplicada em todas as empresas e só depois a aplicação passa a responder

#### Scenario: Falha em uma empresa
- **WHEN** a migração falha no schema de uma empresa
- **THEN** a aplicação não inicia e o log mostra o código da empresa

#### Scenario: Retomada
- **WHEN** a causa da falha é corrigida e a aplicação é iniciada de novo
- **THEN** as empresas já atualizadas não são alteradas e as restantes recebem a migração

## ADDED Requirements

### Requirement: Conversão dos dados existentes
O sistema MUST oferecer um comando que transforma os dados de uma instalação anterior na primeira empresa, com nome e código informados, preservando registros, usuários e senhas. Uma falha MUST deixar o banco como estava.

#### Scenario: Conversão
- **WHEN** o responsável executa o comando com o código `santos-bnr`
- **THEN** os usuários entram com esse código e as senhas atuais, e encontram os mesmos dados e saldos

#### Scenario: Comando repetido
- **WHEN** o comando é executado em um banco já convertido
- **THEN** ele informa que a conversão já foi feita e não altera nada

#### Scenario: Aplicação nova em banco não convertido
- **WHEN** a nova versão inicia em um banco ainda não convertido
- **THEN** ela não altera os dados, não inicia e informa o comando necessário

### Requirement: Backup de todas as empresas
O backup diário MUST incluir o cadastro central e os dados de todas as empresas. O guia de deploy MUST descrever como restaurar uma única empresa sem alterar as demais.

#### Scenario: Restaurar uma empresa
- **WHEN** o responsável segue o guia para restaurar uma das empresas
- **THEN** ela volta ao estado do backup e as outras mantêm os dados atuais
