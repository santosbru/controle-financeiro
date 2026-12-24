# Spec Delta

## MODIFIED Requirements

### Requirement: Login local com usuário e senha
O sistema MUST autenticar usuários ativos pelo código da empresa, nome de usuário e senha, sem cadastro público e sem recuperação de senha por e-mail. O código MUST ser aceito sem diferenciar maiúsculas de minúsculas. Empresa inexistente, incompleta ou desativada, usuário inexistente e senha errada MUST gerar a mesma mensagem.

#### Scenario: Login válido
- **WHEN** um usuário ativo informa o código da empresa, usuário e senha corretos
- **THEN** o sistema abre uma sessão nessa empresa e mostra o dashboard

#### Scenario: Usuário desativado
- **WHEN** um usuário desativado informa empresa, usuário e senha corretos
- **THEN** o sistema recusa o login

#### Scenario: Empresa inexistente
- **WHEN** alguém informa um código de empresa que não existe
- **THEN** o sistema mostra a mesma mensagem usada para senha errada

#### Scenario: Usuário de outra empresa
- **WHEN** alguém informa usuário e senha válidos de uma empresa com o código de outra
- **THEN** o sistema recusa o login

### Requirement: Administrador gerencia usuários
O administrador MUST poder criar usuários (nome, usuário, senha inicial e
módulos permitidos), ativar e desativar contas e redefinir senhas, somente na
própria empresa. O sistema MUST limitar cada empresa a quatro usuários.

#### Scenario: Criar usuário
- **WHEN** o administrador cria um usuário com nome, usuário, senha inicial e módulos
- **THEN** o usuário passa a conseguir entrar com essa senha e ver apenas os módulos permitidos

#### Scenario: Limite de usuários
- **WHEN** já existem quatro usuários na empresa e o administrador tenta criar outro
- **THEN** o sistema recusa a criação

#### Scenario: Limite independente entre empresas
- **WHEN** uma empresa tem quatro usuários e outra tem um
- **THEN** o administrador da segunda ainda pode criar usuários

#### Scenario: Usuário comum tenta administrar
- **WHEN** um usuário que não é administrador acessa a gestão de usuários
- **THEN** o sistema recusa o acesso

### Requirement: Permissões individuais por módulo
O sistema MUST controlar o acesso por módulo para cada usuário, sem papéis
nem permissões separadas por ação. O administrador MUST ter acesso a todos
os módulos disponíveis no regime atual da empresa, inclusive futuros. Quem tem
acesso a um módulo MUST poder usar todas as funções dele. O bloqueio MUST valer
para telas e APIs.

#### Scenario: Módulo não autorizado no menu
- **WHEN** um usuário sem acesso a Finanças PJ entra na aplicação
- **THEN** Finanças PJ não aparece no menu nem no dashboard

#### Scenario: Acesso direto bloqueado
- **WHEN** um usuário sem acesso a um módulo chama diretamente uma página ou API desse módulo
- **THEN** o sistema recusa a requisição

#### Scenario: Administrador no regime CLT
- **WHEN** o administrador entra em uma empresa cujo regime atual é CLT
- **THEN** vê Apontamentos e Finanças pessoais, sem Finanças PJ

## ADDED Requirements

### Requirement: Sessão presa à empresa
Cada sessão MUST valer somente na empresa em que foi aberta. O sistema MUST validar a situação da empresa a cada requisição, e alterar a identificação da empresa no navegador MUST NOT dar acesso a outra empresa.

#### Scenario: Cookie adulterado
- **WHEN** alguém troca a empresa indicada no cookie de uma sessão válida
- **THEN** o sistema recusa a sessão e exige novo login

## REMOVED Requirements

### Requirement: Configuração inicial cria o primeiro administrador
**Reason**: Com várias empresas, uma tela pública para criar o primeiro administrador não tem como saber a empresa e seria um risco na rede.
**Migration**: O primeiro administrador é definido na criação da empresa, pelo comando no servidor ou pela gestão. Usuários existentes são mantidos na conversão.
