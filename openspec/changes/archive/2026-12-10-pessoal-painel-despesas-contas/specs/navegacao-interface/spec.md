# Spec Delta

## ADDED Requirements

### Requirement: Submenu de Finanças pessoais

O sistema MUST exibir um submenu de Finanças pessoais no menu lateral quando o
usuário estiver em qualquer tela do módulo, com os itens Painel, Despesas do
mês, Contas e Planilha anual. O item correspondente à tela atual MUST aparecer
destacado. O submenu MUST seguir o mesmo comportamento do submenu de Finanças
PJ.

#### Scenario: Abrir Finanças pessoais

- **WHEN** o usuário com acesso ao módulo abre o Painel de Finanças pessoais
- **THEN** o menu lateral mostra o submenu com Painel, Despesas do mês, Contas e Planilha anual

#### Scenario: Item atual destacado

- **WHEN** o usuário abre Despesas do mês
- **THEN** o item Despesas do mês aparece destacado e os demais itens do submenu continuam acessíveis

#### Scenario: Fora do módulo

- **WHEN** o usuário está em Apontamentos ou em Finanças PJ
- **THEN** o submenu de Finanças pessoais não aparece
