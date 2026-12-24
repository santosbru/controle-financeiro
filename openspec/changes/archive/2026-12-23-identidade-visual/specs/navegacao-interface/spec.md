## ADDED Requirements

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
