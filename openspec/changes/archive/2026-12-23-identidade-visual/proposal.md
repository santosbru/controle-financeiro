# Proposal

## Why

A interface usa hoje cinza neutro com um azul genérico, sem identidade própria.
Além disso, em Apontamentos o resumo de horas por status é uma linha de texto no
fim da página, longe de onde o usuário trabalha.

## What Changes

- Adotar uma paleta 60/30/10 nos temas claro e escuro:
  - **Areia Fina** `#EFE8DC`: fundo das páginas;
  - **Verde Pinho** `#1E4A3D`: menu lateral, botões comuns e links;
  - **Abóbora Viva** `#F07A2B`: marca do login, item ativo do menu e botão Fechar mês.
- No tema escuro, trocar o areia por grafite neutro, mantendo verde e abóbora nos
  mesmos lugares.
- Manter cores próprias para os status (sucesso, aviso e erro), sem usar o
  abóbora como alerta.
- Aplicar a mesma identidade ao login e à configuração inicial.
- Em Apontamentos, mostrar o resumo de horas por status em cartões no topo da
  tela, em vez da linha dentro do cartão de fechamento.

**Fora do escopo:** regras de negócio, rotas, permissões, banco de dados e
fonte dos textos.

## Capabilities

### New Capabilities

- Nenhuma.

### Modified Capabilities

- `navegacao-interface`: nova exigência de identidade visual e contraste.
- `apontamentos`: o resumo de horas por status passa para o topo da tela.

## Impact

- **Interface:** `globals.css`, `ui.tsx`, `shell.tsx`, layout e telas públicas,
  Apontamentos e fundo das células fixas da visão Anual.
- **Banco de dados e serviços:** nenhum.
- **Documentação:** `docs/manual-do-usuario.md`.
