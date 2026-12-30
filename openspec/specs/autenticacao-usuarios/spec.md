# autenticacao-usuarios Specification

## Purpose

Controla quem acessa a aplicação na rede local: criação do primeiro
administrador, login local, gestão de até quatro usuários, sessões e
permissões individuais por módulo.

## Requirements

### Requirement: Configuração inicial cria o primeiro administrador
O sistema MUST exibir uma tela de configuração inicial enquanto não houver
nenhum usuário cadastrado. O primeiro usuário criado MUST ser
administrador, e a configuração inicial MUST ficar indisponível depois
disso.

#### Scenario: Primeiro acesso sem usuários
- **WHEN** alguém acessa a aplicação e não existe nenhum usuário
- **THEN** o sistema exibe a tela de configuração inicial para criar o administrador

#### Scenario: Configuração inicial após criar o administrador
- **WHEN** já existe pelo menos um usuário e alguém acessa o endereço da configuração inicial
- **THEN** o sistema recusa o acesso e redireciona para o login

### Requirement: Login local com usuário e senha
O sistema MUST autenticar usuários ativos por nome de usuário e senha, sem
cadastro público e sem recuperação de senha por e-mail.

#### Scenario: Login válido
- **WHEN** um usuário ativo informa usuário e senha corretos
- **THEN** o sistema abre uma sessão e mostra o dashboard

#### Scenario: Usuário desativado
- **WHEN** um usuário desativado informa usuário e senha corretos
- **THEN** o sistema recusa o login

### Requirement: Senhas armazenadas com hash seguro
O sistema MUST armazenar senhas apenas como hash seguro (Argon2id ou
bcrypt) e MUST exigir senha com no mínimo 8 caracteres.

#### Scenario: Senha curta
- **WHEN** alguém tenta definir uma senha com menos de 8 caracteres
- **THEN** o sistema recusa a senha e informa o tamanho mínimo

#### Scenario: Senha nunca em texto puro
- **WHEN** uma senha é cadastrada ou alterada
- **THEN** o banco guarda somente o hash da senha

### Requirement: Limite de tentativas de login
O sistema MUST bloquear o login de um usuário por 15 minutos após 5
tentativas com senha errada dentro de 15 minutos.

#### Scenario: Excesso de tentativas
- **WHEN** um usuário erra a senha 5 vezes em 15 minutos
- **THEN** o sistema recusa novos logins desse usuário pelos próximos 15 minutos, mesmo com a senha correta

### Requirement: Sessões com expiração
O sistema MUST validar a sessão no servidor a cada requisição. A sessão
MUST expirar após 8 horas sem uso e após 7 dias desde o login. O cookie de
sessão MUST ser `HttpOnly` e `SameSite`.

#### Scenario: Inatividade
- **WHEN** um usuário fica 8 horas sem usar a aplicação
- **THEN** a próxima requisição exige novo login

#### Scenario: Tempo máximo
- **WHEN** uma sessão completa 7 dias desde o login, mesmo com uso contínuo
- **THEN** o sistema encerra a sessão e exige novo login

### Requirement: Encerramento de sessões ao trocar senha ou desativar conta
Quando o usuário trocar a própria senha, o sistema MUST encerrar as outras
sessões dele e MUST manter a sessão em que a troca foi feita. O sistema MUST
encerrar todas as sessões de um usuário quando o administrador redefinir a
senha dele ou desativar a conta.

#### Scenario: Troca de senha
- **WHEN** um usuário altera a própria senha
- **THEN** as outras sessões abertas desse usuário são encerradas e a sessão atual continua aberta

#### Scenario: Senha redefinida
- **WHEN** o administrador redefine a senha de um usuário
- **THEN** todas as sessões desse usuário são encerradas

#### Scenario: Conta desativada
- **WHEN** o administrador desativa uma conta
- **THEN** todas as sessões dessa conta são encerradas imediatamente

### Requirement: Usuário altera a própria senha
O sistema MUST permitir que cada usuário altere a própria senha
informando a senha atual e confirmando a nova.

#### Scenario: Senha atual errada
- **WHEN** o usuário informa a senha atual incorreta
- **THEN** o sistema recusa a alteração

#### Scenario: Confirmação diferente
- **WHEN** a nova senha e a confirmação não são iguais
- **THEN** o sistema recusa a alteração

### Requirement: Administrador gerencia usuários
O administrador MUST poder criar usuários (nome, usuário, senha inicial e
módulos permitidos), ativar e desativar contas e redefinir senhas. O
sistema MUST limitar o total a quatro usuários.

#### Scenario: Criar usuário
- **WHEN** o administrador cria um usuário com nome, usuário, senha inicial e módulos
- **THEN** o usuário passa a conseguir entrar com essa senha e ver apenas os módulos permitidos

#### Scenario: Limite de usuários
- **WHEN** já existem quatro usuários e o administrador tenta criar outro
- **THEN** o sistema recusa a criação

#### Scenario: Usuário comum tenta administrar
- **WHEN** um usuário que não é administrador acessa a gestão de usuários
- **THEN** o sistema recusa o acesso

### Requirement: Permissões individuais por módulo
O sistema MUST controlar o acesso por módulo para cada usuário, sem papéis
nem permissões separadas por ação. O administrador MUST ter acesso a todos
os módulos, inclusive futuros. Quem tem acesso a um módulo MUST poder usar
todas as funções dele. O bloqueio MUST valer para telas e APIs.

#### Scenario: Módulo não autorizado no menu
- **WHEN** um usuário sem acesso a Finanças PJ entra na aplicação
- **THEN** Finanças PJ não aparece no menu nem no dashboard

#### Scenario: Acesso direto bloqueado
- **WHEN** um usuário sem acesso a um módulo chama diretamente uma página ou API desse módulo
- **THEN** o sistema recusa a requisição

### Requirement: Proteção contra requisições de outra origem
O sistema MUST recusar requisições que alteram dados quando a origem da
requisição não for a própria aplicação.

#### Scenario: Requisição de outro site
- **WHEN** uma requisição que altera dados chega com origem diferente da aplicação
- **THEN** o sistema recusa a requisição sem alterar dados
