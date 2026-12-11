## Purpose

Define a estrutura de navegação comum da aplicação: dashboard, menu
lateral, cabeçalho, tema claro e escuro e comportamento em desktop e
celular.

## ADDED Requirements

### Requirement: Dashboard com os módulos permitidos
O sistema MUST mostrar, após o login, um dashboard com um cartão para cada
módulo que o usuário pode acessar.

#### Scenario: Usuário com dois módulos
- **WHEN** um usuário com acesso a Apontamentos e Finanças pessoais entra na aplicação
- **THEN** o dashboard mostra apenas os cartões desses dois módulos

### Requirement: Menu lateral recolhível
O sistema MUST oferecer um menu lateral recolhível com os mesmos módulos
autorizados do dashboard.

#### Scenario: Recolher o menu
- **WHEN** o usuário recolhe o menu lateral
- **THEN** o conteúdo da página ocupa o espaço liberado e o menu pode ser reaberto

### Requirement: Cabeçalho com usuário conectado
O sistema MUST mostrar no cabeçalho o nome do usuário conectado e acesso à
troca de senha e à saída.

#### Scenario: Sair
- **WHEN** o usuário escolhe sair no cabeçalho
- **THEN** a sessão é encerrada e o sistema mostra a tela de login

### Requirement: Tema claro e escuro
O sistema MUST oferecer tema claro e escuro, com o claro como padrão. A
preferência MUST ficar salva no navegador.

#### Scenario: Preferência mantida
- **WHEN** o usuário escolhe o tema escuro e volta à aplicação depois, no mesmo navegador
- **THEN** a aplicação abre no tema escuro

### Requirement: Layout responsivo
O sistema MUST funcionar em desktop e celular. No celular, a planilha
pessoal MUST mostrar um mês por vez em vez da grade de 12 meses.

#### Scenario: Planilha no celular
- **WHEN** o usuário abre a planilha pessoal em uma tela estreita de celular
- **THEN** o sistema mostra as linhas de um único mês, com troca de mês
