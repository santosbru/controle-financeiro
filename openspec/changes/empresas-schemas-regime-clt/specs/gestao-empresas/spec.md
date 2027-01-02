# Spec Delta

## Purpose

Permite que várias empresas ou pessoas usem a mesma instalação com dados totalmente separados, e define quem cadastra e controla essas empresas.

## ADDED Requirements

### Requirement: Dados isolados por empresa
O sistema MUST manter os dados de cada empresa em um schema próprio do banco. Um usuário MUST acessar somente os dados da empresa em que entrou, em telas e em ações, inclusive quando informar o identificador de um registro de outra empresa.

#### Scenario: Empresas com os mesmos identificadores
- **WHEN** duas empresas têm um apontamento de id 1 e um usuário da primeira altera o apontamento 1
- **THEN** somente o apontamento da primeira empresa é alterado

#### Scenario: Usuários da mesma empresa
- **WHEN** Bsantos e Nsantos pertencem à empresa Santos BNR e têm acesso a Finanças pessoais
- **THEN** os dois veem a mesma planilha

#### Scenario: Mesmo nome de usuário em duas empresas
- **WHEN** existe o usuário `maria` em duas empresas
- **THEN** cada uma entra apenas na própria empresa, com a própria senha

### Requirement: Identificação da empresa
Cada empresa MUST ter um nome, um código único e um schema. O código MUST ter de 3 a 40 letras minúsculas, números ou hífens. O schema MUST ser `id_`, o código com `_` no lugar de hífens, `_` e seis dígitos aleatórios. Código e schema MUST NOT mudar depois da criação.

#### Scenario: Geração do schema
- **WHEN** o gestor cria a empresa "Santos BNR" com o código `santos-bnr`
- **THEN** o sistema cria um schema como `id_santos_bnr_654321`

#### Scenario: Código repetido
- **WHEN** o gestor informa um código que já existe
- **THEN** o sistema recusa a criação e informa que o código está em uso

#### Scenario: Renomear a empresa
- **WHEN** o gestor muda o nome da empresa
- **THEN** o novo nome aparece no sistema, e o código e o schema continuam iguais

### Requirement: Criação de empresa
O gestor MUST informar nome, código, regime inicial e nome, usuário e senha do primeiro administrador. A empresa MUST ficar disponível para login somente depois que o schema, as tabelas e o administrador estiverem prontos.

#### Scenario: Empresa criada
- **WHEN** o gestor confirma dados válidos
- **THEN** o administrador consegue entrar com o código da empresa e encontra os módulos sem dados

#### Scenario: Falha durante a criação
- **WHEN** a criação das tabelas falha
- **THEN** o sistema informa o erro, desfaz o que foi criado e o mesmo código pode ser usado de novo

#### Scenario: Criação interrompida
- **WHEN** o servidor é desligado durante a criação
- **THEN** a empresa aparece como incompleta, não aceita login e o gestor pode descartá-la

### Requirement: Desativação de empresa
O gestor MUST poder desativar e reativar uma empresa. Desativar MUST bloquear o acesso imediatamente e MUST NOT apagar dados. O sistema MUST NOT oferecer a exclusão de uma empresa que já ficou disponível.

#### Scenario: Desativar com usuário conectado
- **WHEN** o gestor desativa uma empresa que tem um usuário conectado
- **THEN** a próxima requisição desse usuário exige login, e o login é recusado

#### Scenario: Reativar
- **WHEN** o gestor reativa a empresa
- **THEN** os usuários voltam a entrar e encontram os mesmos dados

### Requirement: Acesso do gestor
O gestor MUST ter login próprio, separado dos usuários das empresas, com as mesmas regras de senha, bloqueio por tentativas e expiração de sessão. A sessão de gestor MUST NOT dar acesso aos módulos, e a sessão de usuário de empresa MUST NOT dar acesso à gestão.

#### Scenario: Gestor tenta abrir um módulo
- **WHEN** alguém só com sessão de gestor abre Finanças pessoais
- **THEN** o sistema pede o login da empresa

#### Scenario: Administrador tenta abrir a gestão
- **WHEN** o administrador de uma empresa abre a gestão sem sessão de gestor
- **THEN** o sistema pede o login de gestor

### Requirement: Criação do gestor pelo servidor
O sistema MUST criar gestores somente por comando executado no servidor e MUST NOT oferecer essa criação por página web.

#### Scenario: Sem gestor cadastrado
- **WHEN** não existe gestor e alguém abre a gestão pela rede
- **THEN** o sistema mostra apenas o login, sem opção de criar gestor

#### Scenario: Primeiro gestor
- **WHEN** o responsável pelo servidor executa o comando com usuário e senha válidos
- **THEN** o gestor consegue entrar na gestão

### Requirement: Lista de empresas sem dados financeiros
A gestão MUST listar nome, código, login do administrador, schema, regime atual, situação e data de criação de cada empresa. A gestão MUST NOT mostrar valores, salários, apontamentos ou outros dados financeiros, nem os demais usuários da empresa.

#### Scenario: Consultar a lista
- **WHEN** o gestor abre a lista de empresas
- **THEN** vê o regime CLT da empresa Fulano, sem ver o salário

#### Scenario: Login do administrador
- **WHEN** a empresa Fulano tem o administrador `fulano` e o usuário `maria`
- **THEN** a lista mostra `fulano` como administrador e não mostra `maria`
