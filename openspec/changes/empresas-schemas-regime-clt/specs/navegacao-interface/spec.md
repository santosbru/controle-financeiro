# Spec Delta

## MODIFIED Requirements

### Requirement: Cabeçalho com usuário conectado
O sistema MUST mostrar no cabeçalho o nome da empresa, o nome do usuário
conectado e acesso à troca de senha e à saída.

#### Scenario: Sair
- **WHEN** o usuário escolhe sair no cabeçalho
- **THEN** a sessão é encerrada e o sistema mostra a tela de login

#### Scenario: Empresa conectada
- **WHEN** um usuário da Santos BNR entra na aplicação
- **THEN** o cabeçalho mostra "Santos BNR"

## ADDED Requirements

### Requirement: Código da empresa lembrado no login
A tela de login MUST preencher o último código de empresa usado com sucesso naquele navegador e MUST permitir alterá-lo. O sistema MUST NOT guardar usuário nem senha para esse fim.

#### Scenario: Novo acesso
- **WHEN** o usuário sai e volta à tela de login no mesmo navegador
- **THEN** o código da empresa aparece preenchido, e usuário e senha ficam vazios
