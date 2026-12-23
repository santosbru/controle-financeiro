# Design

## Context

As cores já são variáveis CSS em `financeiro/src/app/globals.css`, consumidas
pelas classes do Tailwind. Trocar os valores atinge quase todas as telas.

## Goals / Non-Goals

**Goals:** aplicar a paleta com contraste adequado nos dois temas.

**Non-Goals:** mudar comportamento, serviços ou estrutura das demais telas.

## Decisions

### Abóbora separado da cor primária

O abóbora tem só 2,3:1 de contraste sobre a areia, então não serve para texto
nem links. A cor primária é o verde; o abóbora é um token próprio (`accent`),
usado como fundo com texto marrom escuro (6,1:1) ou como marcador no menu.

### Menu com tokens próprios

O menu é verde nos dois temas. Os tokens `sidebar*` evitam que os tons
usados no conteúdo fiquem ilegíveis sobre o verde.

### Uma ação de destaque por tela

A variante `accent` do botão fica restrita a "Fechar mês". Os demais botões
continuam verdes ou neutros.

### Login em areia

Por escolha do usuário, o login e a configuração inicial usam fundo areia e
botão verde. O abóbora fica só na faixa ao lado do nome da aplicação.

### Resumo no topo, valores no fechamento

Só horas e quantidades sobem para o topo. Valor/hora e faturamento continuam
no cartão de fechamento, ocultos por padrão. A consulta usada é a mesma.

## Risks / Trade-offs

- Aviso (mostarda) e destaque (abóbora) são próximos → aviso só aparece em
  selos claros; destaque só em botões e no marcador do menu.
