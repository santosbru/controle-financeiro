# Design

## Context

Ver `proposal.md` — Why. Hoje os rótulos do submenu estão em
`financeiro/src/components/shell.tsx` (`SUBMENU_PESSOAL`), e os títulos das
telas em `pessoal/planilha/page.tsx` e `pessoal/despesas/page.tsx`. O Painel
(`pessoal/page.tsx`) já recebe `p.contas` (com saldo por Conta) e
`p.totalNasContas` de `painelPessoal`, mas exibe o total em um cartão da linha
superior e a lista em um cartão separado. Não há necessidade de tocar em banco,
serviço ou permissões.

## Goals / Non-Goals

**Goals:**

- Alinhar os nomes visíveis das telas a **Painel, Mês, Contas e Anual**.
- Orientar o usuário sobre o papel de cada tela sem mudar comportamento.
- Consolidar o resumo de Contas do Painel em um único cartão com total e saldo
  por Conta.
- Manter rotas, dados e regras intactos.

**Non-Goals:**

- Tornar a Anual somente leitura ou transformar o Mês no editor completo.
- Renomear rotas, criar redirecionamentos ou alterar `shell.tsx` além dos
  rótulos.
- Alterar `painelPessoal`, `planilhaDoAno`, `despesasDoMes`, o schema Prisma ou
  a janela de edição.

## Decisions

### Rótulos apenas, rotas mantidas

Trocar somente os textos do submenu, títulos de página e metadados. As rotas
`/pessoal/planilha` e `/pessoal/despesas` continuam iguais.

- **Por quê:** links internos, favoritos e o manual continuam válidos; o ganho
  visual não justifica o risco de uma renomeação de rota agora.
- **Alternativa descartada:** renomear para `/pessoal/anual` e `/pessoal/mes`
  com redirecionamentos. Fica para uma mudança futura, se necessário.

### Avisos de orientação no próprio texto das telas

Reaproveitar o parágrafo explicativo que já existe no topo da Anual e do Mês,
acrescentando uma frase curta e um link entre as telas. Não criar modal, tour
ou componente novo.

- **Anual:** "Visão do ano inteiro. Para o trabalho diário de despesas e
  pagamentos, use Mês."
- **Mês:** "Aqui você edita as despesas do mês selecionado. Receitas, cadastro
  de linhas e valor padrão continuam em Anual."

- **Por quê:** é a forma mais simples de evitar que o nome curto "Mês" sugira
  que a tela faz mais do que faz hoje.
- **Alternativa descartada:** tooltip ou ajuda contextual; exigiria componente
  novo e não resolve a descoberta na primeira visita.

### Painel com um único cartão de Contas

Remover o cartão superior "Guardado nas Contas" da grade de totais e transformar
o cartão de Contas da segunda linha no cartão **Guardado nas Contas**, com:

- o total guardado em destaque;
- a lista das Contas ativas, cada uma com nome e saldo;
- o link **Gerenciar Contas**;
- no máximo 5 Contas visíveis, com **Ver todas** para `/pessoal/contas` quando
  houver mais.

A linha superior fica com os quatro totais (despesas, receitas, resultado e
saldo acumulado). O total continua separado do saldo acumulado.

- **Por quê:** atende ao pedido de ver Conta e Saldo de forma resumida e elimina
  a duplicação entre o total e a lista.
- **Alternativa descartada:** manter os cinco cartões e colocar a lista dentro
  do quinto cartão; a grade de cinco colunas deixa o cartão estreito e a lista
  ilegível.
- **Alternativa descartada:** manter os dois cartões e apenas repetir o total;
  continuaria duplicando a informação.

### Cabeçalhos de requisito estáveis na spec

Manter os nomes dos requisitos existentes (`Planilha anual compartilhada`,
`Despesas do mês`) como identificadores estáveis, alterando apenas o texto e os
cenários para os rótulos **Anual** e **Mês**.

- **Por quê:** evita operações de renomeação de requisito no arquivamento e
  preserva o histórico da capability. Os nomes dos requisitos não são rótulos
  de interface.

### Sem mudança de serviço ou banco

`painelPessoal` já entrega `contas` (com saldo) e `totalNasContas`; a mudança é
só de renderização. Nenhuma migração, consulta nova ou alteração de ação de
servidor.

## Risks / Trade-offs

- **"Mês" ainda edita só despesas** → o aviso na tela e o link para Anual
  deixam o escopo explícito; a unificação funcional é uma mudança separada.
- **Remover o cartão superior de total** → o total continua em destaque no novo
  cartão Guardado nas Contas, na segunda linha.
- **Contas inativas** → a lista mostra apenas ativas, como hoje; o total usa
  `totalNasContas`, e Conta inativa só pode ter saldo zero, então não há
  divergência. O manual continua explicando a regra.
- **Documentação desatualizada** → atualizar `docs/manual-do-usuario.md`,
  `regras_de_negocio.md` e as specs no mesmo change.
- **Muitas Contas** → limite de 5 com "Ver todas" evita um cartão muito alto.

## Migration Plan

1. Ajustar rótulos, títulos, avisos e o cartão do Painel.
2. Atualizar manual, regras de negócio e specs.
3. Rodar lint, typecheck e os testes de serviço existentes.
4. Validar manualmente em desktop, celular, tema claro e escuro.
5. Deploy normal; rollback é reverter a interface, sem impacto em dados.
