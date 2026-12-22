# Spec Delta

## MODIFIED Requirements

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
