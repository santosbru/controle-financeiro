# Tasks

## 1. Paleta e componentes

- [x] 1.1 Trocar os tokens de `globals.css` nos temas claro e escuro e criar `accent` e `sidebar*`
- [x] 1.2 Ajustar botões, campos, cartões e selos em `ui.tsx`
- [x] 1.3 Aplicar o verde e o marcador abóbora ao menu em `shell.tsx`
- [x] 1.4 Aplicar a identidade ao login e à configuração inicial
- [x] 1.5 Ajustar o fundo das células fixas da visão Anual ao do cartão

## 2. Apontamentos

- [x] 2.1 Mover o resumo de horas por status para cartões no topo e destacar "Fechar mês"
- [x] 2.2 Atualizar o manual do usuário

## 3. Verificação

- [x] 3.1 Rodar lint, tipos, build e `openspec validate identidade-visual --strict`
- [x] 3.2 Conferir contraste e aparência dos componentes nos dois temas, em desktop e celular
  - Conferido com uma página temporária de componentes, sem banco; menor contraste medido: 4,57:1.
- [x] 3.3 Rodar `npm test` (exige o banco de testes em `127.0.0.1:55432`)
  - Nesta branch, baseada na `main`: 7 arquivos e 80 testes passando, no banco `financeiro_test`.
- [x] 3.4 Conferir as telas reais com dados
  - Validado pelo usuário na branch `stile`; nesta branch, as telas antigas de Finanças pessoais não foram conferidas.
