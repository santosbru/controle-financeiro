# navegacao-interface Specification

## Purpose

Define a estrutura de navegação comum da aplicação: dashboard, menu
lateral, cabeçalho, tema claro e escuro e comportamento em desktop e
celular.

## Requirements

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
O sistema MUST funcionar em desktop e celular. No celular, a tela Anual MUST
mostrar um mês por vez em modo somente leitura e a tela Mês MUST mostrar o mês
selecionado com as ações de edição disponíveis.

#### Scenario: Planilha no celular
- **WHEN** o usuário abre a planilha pessoal em uma tela estreita de celular
- **THEN** o sistema mostra as linhas de um único mês em modo somente leitura, com troca de mês

#### Scenario: Mês no celular
- **WHEN** o usuário abre a tela Mês em uma tela estreita de celular
- **THEN** o sistema mostra as despesas e receitas do mês com as ações de edição permitidas

### Requirement: Submenu de Finanças pessoais
O sistema MUST exibir um submenu de Finanças pessoais no menu lateral quando o
usuário estiver em qualquer tela do módulo, com os itens Painel, Mês, Contas e
Anual. O item correspondente à tela atual MUST aparecer destacado. O submenu
MUST seguir o mesmo comportamento do submenu de Finanças PJ.

#### Scenario: Abrir Finanças pessoais
- **WHEN** o usuário com acesso ao módulo abre o Painel de Finanças pessoais
- **THEN** o menu lateral mostra o submenu com Painel, Mês, Contas e Anual

#### Scenario: Item atual destacado
- **WHEN** o usuário abre a tela Mês
- **THEN** o item Mês aparece destacado e os demais itens do submenu continuam acessíveis

#### Scenario: Fora do módulo
- **WHEN** o usuário está em Apontamentos ou em Finanças PJ
- **THEN** o submenu de Finanças pessoais não aparece

#### Scenario: Papéis das telas no submenu
- **WHEN** o usuário abre a tela Anual
- **THEN** o submenu continua acessível e a tela Anual aparece como visão somente leitura do ano

### Requirement: Identidade visual
O sistema MUST usar a mesma paleta em todas as telas, inclusive no login: areia
no fundo, verde no menu, nos botões comuns e nos links, e abóbora somente na
marca do login, no item ativo do menu e no botão Fechar mês. O tema escuro MUST usar
grafite neutro no fundo e nos cartões, mantendo o verde no menu, nos botões e
nos links. Os textos MUST ter contraste mínimo de 4,5:1 com o
fundo nos dois temas. Sucesso, aviso e erro MUST ter cores próprias, diferentes
da cor de destaque.

#### Scenario: Item ativo no menu
- **WHEN** o usuário abre Apontamentos
- **THEN** o menu verde mostra o item Apontamentos com um marcador abóbora

#### Scenario: Tela de login
- **WHEN** o usuário abre o login no tema claro
- **THEN** o fundo é areia e o botão Entrar é verde

#### Scenario: Ação principal
- **WHEN** o usuário abre um mês não fechado em Apontamentos
- **THEN** somente o botão Fechar mês aparece na cor de destaque

#### Scenario: Tema escuro
- **WHEN** o usuário ativa o tema escuro
- **THEN** o fundo e os cartões ficam em grafite, o menu continua verde e os textos continuam legíveis
