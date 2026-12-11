# operacao-deploy Specification

## Purpose

Define como a aplicação é executada e mantida na rede local: subida com
Docker Compose, configuração por arquivo de ambiente, migrações do banco e
backup diário com retenção.

## Requirements

### Requirement: Execução com Docker Compose
A aplicação e o banco MUST subir com um único `docker compose up -d`. As
configurações e os segredos MUST vir de um arquivo `.env`. O banco MUST usar
volume persistente e MUST NOT ter porta publicada na rede local. A aplicação
MUST responder por HTTP na rede local, no IP ou hostname da máquina, na porta
definida pela variável `APP_PORT` do `.env`. Sem `APP_PORT` definida, a porta
MUST ser `3000`. Trocar a porta MUST exigir apenas editar o `.env` e recriar
o container da aplicação, sem rebuild da imagem.

#### Scenario: Subir o ambiente
- **WHEN** o administrador preenche o `.env` e executa `docker compose up -d`
- **THEN** a aplicação fica acessível em `http://<ip>:<APP_PORT>` a partir de outra máquina da rede

#### Scenario: Porta padrão
- **WHEN** o `.env` não define `APP_PORT` e o administrador executa `docker compose up -d`
- **THEN** a aplicação fica acessível na porta `3000`

#### Scenario: Trocar a porta
- **WHEN** a aplicação está no ar na porta `3000`, o administrador muda `APP_PORT` para `8080` no `.env` e executa `docker compose up -d` sem `--build`
- **THEN** a aplicação passa a responder na porta `8080` e deixa de responder na `3000`
- **AND** os dados continuam disponíveis

#### Scenario: Banco fechado para a rede
- **WHEN** alguém em outra máquina da rede tenta conectar na porta do PostgreSQL
- **THEN** a conexão não é aceita

#### Scenario: Dados preservados
- **WHEN** os containers são parados e iniciados de novo
- **THEN** todos os dados continuam disponíveis

### Requirement: Migrações aplicadas na inicialização
A aplicação MUST aplicar as migrações pendentes do banco ao iniciar, antes
de aceitar requisições. Se a migração falhar, a aplicação MUST NOT iniciar.

#### Scenario: Nova versão com migração
- **WHEN** uma nova versão com migração é iniciada
- **THEN** a migração é aplicada e só depois a aplicação passa a responder

### Requirement: Backup diário com retenção
O sistema MUST gerar automaticamente um backup completo do banco uma vez
por dia, em uma pasta do host configurável, mantendo os 30 backups mais
recentes e apagando os mais antigos. Cada arquivo MUST ter a data e a hora
no nome.

#### Scenario: Retenção
- **WHEN** um novo backup é gerado e já existem 30 arquivos na pasta
- **THEN** o arquivo mais antigo é apagado e ficam 30 arquivos

#### Scenario: Restauração
- **WHEN** o administrador restaura um arquivo de backup seguindo o guia de deploy
- **THEN** o banco volta ao estado do momento do backup

### Requirement: Fuso horário da aplicação
A aplicação MUST usar o fuso `America/Sao_Paulo` para decidir datas de
negócio (mês corrente, vencimentos, atrasos e horário do backup).

#### Scenario: Virada do mês
- **WHEN** são 22:00 de 31/03 em São Paulo (01:00 de 01/04 em UTC)
- **THEN** a aplicação considera que o mês corrente ainda é março
