## MODIFIED Requirements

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
