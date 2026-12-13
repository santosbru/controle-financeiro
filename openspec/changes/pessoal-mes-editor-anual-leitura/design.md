# Design

## Context

Ver `proposal.md` — Why. Hoje a tela Anual (`pessoal/planilha/page.tsx`) é a
editora: usa `planilhaDoAno`, renderiza a grade de 12 meses com `Celula`,
`MenuLinha` e o formulário de nova linha. A tela Mês
(`pessoal/despesas/page.tsx`) usa `despesasDoMes`, que deriva de
`planilhaDoAno`, e lista somente despesas.

No modelo, `LinhaPessoal` tem `valorPadrao` e `ValorMensalPessoal` guarda o
valor de cada mês, com `doPadrao` e `pago`. Não existe início nem fim de
compromisso. A recorrência atual (`aplicarPadrao`) preenche meses futuros vazios
até dezembro do ano seguinte, sempre a partir do mês seguinte ao atual.

A change `pessoal-rotulos-avisos-contas` já renomeia as telas para **Anual** e
**Mês** e deixa explícito que a Anual somente leitura e o Mês editor completo
ficam para uma mudança separada — esta.

## Goals / Non-Goals

**Goals:**

- Fazer a Anual ser uma visão estática do ano, sem nenhuma ação de escrita.
- Concentrar toda a edição no Mês, com despesas e receitas.
- Representar recorrência sem fim e parcelamento com início/fim na mesma
  entidade de linha, sem criar uma segunda estrutura de ocorrências.
- Expor o total da dívida por linha e no conjunto.
- Preservar a janela de edição, o status de pagamento, o Salário vindo da PJ e
  os dados já existentes.

**Non-Goals:**

- Criar um modelo separado de "modelo recorrente" com geração de ocorrências
  como no PJ.
- Suportar vários parcelamentos simultâneos na mesma linha.
- Alterar Painel, Contas, rotas ou a janela de edição.
- Recalcular meses bloqueados ou reescrever histórico.

## Decisions

### Estender `LinhaPessoal` com início e fim

Acrescentar `inicioAno`, `inicioMes`, `fimAno` e `fimMes` (todos anuláveis) a
`LinhaPessoal`. `valorPadrao` continua sendo o valor do compromisso:

```
LinhaPessoal
  valorPadrao   + inicio + fim=null  -> recorrente sem fim
  valorPadrao   + inicio + fim       -> parcelado
  valorPadrao=null                    -> linha manual
```

- **Por quê:** na planilha do usuário cada linha já é um compromisso; uma linha
  por compromisso cobre o uso real e evita uma tabela de ocorrências.
- **Alternativa descartada:** nova tabela `ParcelamentoPessoal` ligada à linha.
  Fica para quando houver necessidade de vários parcelamentos na mesma linha.
- **Alternativa descartada:** usar `encerradaAno/Mes` como fim do parcelamento.
  Encerrar a linha a esconde; o fim do parcelamento deve manter a linha visível
  com histórico.

### Regra de geração do compromisso

`aplicarPadrao` passa a respeitar `inicio` e `fim`:

- preenche somente meses vazios ou que vieram do padrão anterior (`doPadrao`);
- nunca preenche antes de `inicio` nem depois de `fim`;
- nunca altera meses bloqueados pela janela de edição;
- se o início for anterior à janela, aplica a partir do primeiro mês editável e
  informa que os meses antigos não foram preenchidos;
- `fim = null` mantém o comportamento sem fim;
- `fim` deve ser maior ou igual ao início.

Meses editados manualmente continuam com `doPadrao = false` e não são
sobrescritos. Alterar o compromisso recalcula apenas meses futuros não pagos.

- **Por quê:** preserva a regra atual de "não mexer no que já foi digitado" e
  evita reescrever histórico.
- **Alternativa descartada:** preencher retroativamente meses bloqueados. Isso
  mudaria totais já fechados e contraria a janela de edição.

### Compatibilidade com dados existentes

Na migração, linhas com `valorPadrao` recebem `inicio` igual ao primeiro mês com
valor `doPadrao`; se não houver, o mês corrente da migração. `fim` fica nulo.
Linhas sem `valorPadrao` ficam com início e fim nulos. No serviço, `inicio`
nulo continua caindo no comportamento legado (mês seguinte ao atual), para não
alterar linhas antigas antes de o usuário revisá-las.

- **Por quê:** a migração é aditiva e não reinterpreta valores existentes.
- **Alternativa descartada:** preencher `inicio` com janeiro do ano corrente
  para todas as linhas; mudaria a materialização de meses futuros.

### Anual como renderização somente leitura

Reutilizar `planilhaDoAno` e a mesma grade, removendo `Celula`, `MenuLinha`,
`acaoCriarLinha` e os formulários. O valor de cada célula passa a ser texto
formatado, com indicador de status para despesas. Totais, resultado e saldo
continuam iguais.

O mês de referência do percentual vem de `?m=` (ou do mês corrente, sem
parâmetro). Trocar de ano mantém o mês escolhido quando ele existir. O
cabeçalho dos meses continua clicável e ganha um seletor explícito "Mês de
referência" acima da tabela.

- **Por quê:** menos código novo, mesma fonte de dados e nenhuma escrita.
- **Alternativa descartada:** criar uma consulta separada só para a Anual;
  duplicaria a lógica de totais e saldo.

### Mês como editor do mês

Criar um serviço `mesDoAno(db, m, ctx)` que reutiliza `planilhaDoAno` e devolve:

- despesas e receitas com a célula do mês selecionado;
- totais do mês, resultado e saldo acumulado;
- flag de editabilidade por linha e por mês;
- percentual das despesas do mês.

A tela `/pessoal/despesas` (label **Mês**) passa a renderizar as sub-abas
`?aba=mes` e `?aba=recorrentes`. `?aba=mes` é o padrão. Reutilizar `Celula` para
edição e o componente de menu de linha, agora dentro do Mês. No celular, a
sub-aba `mes` mostra o mês selecionado com edição.

- **Por quê:** mantém a rota existente, evita novo roteamento e reaproveita a
  montagem de células e totais.
- **Alternativa descartada:** renomear a rota para `/pessoal/mes`; quebraria
  links e favoritos, e a change anterior já decidiu manter as rotas.

### Sub-aba Recorrentes

`?aba=recorrentes` lista as linhas com `valorPadrao` em dois grupos (despesas e
receitas). Cada item mostra descrição, Tipo/Origem, valor, início, fim ou "sem
fim", situação e, quando parcelado, o total contratado. As ações são criar,
editar e encerrar o compromisso. A linha Salário aparece somente para leitura.

O total geral é calculado a partir de `ValorMensalPessoal`:

- **compromisso recorrente/mês:** soma dos valores do mês corrente das linhas
  com `fim = null`;
- **dívida parcelada restante:** soma das parcelas do mês corrente até o fim,
  excluindo as pagas;
- **total contratado da linha:** soma dos valores reais entre início e fim.

- **Por quê:** usa os valores efetivamente gravados, inclusive edições
  individuais, em vez de multiplicar o valor padrão por uma quantidade.
- **Alternativa descartada:** calcular só por `valorPadrao × parcelas`; ficaria
  errado quando o usuário ajusta uma parcela específica.

### Percentual por mês de referência

Reutilizar `percentual(valor, total)` já existente. A Anual usa o mês de
referência; o Mês usa o mês selecionado. Nenhuma consulta extra: os totais já
vêm de `planilhaDoAno`.

- **Por quê:** a regra atual já é "percentual sobre o total do mês"; só é
  preciso manter o seletor explícito na Anual.
- **Alternativa descartada:** percentual anual sobre o total do ano; não é o
  que a planilha do usuário mostra.

### Rotas, navegação e sobreposição de changes

Manter `/pessoal/planilha` (Anual) e `/pessoal/despesas` (Mês). O submenu
continua com Painel, Mês, Contas e Anual.

Esta change assume o rename já registrado em `pessoal-rotulos-avisos-contas`.
Se as duas forem arquivadas, arquivar primeiro a change de rótulos para a spec
principal já estar com os nomes finais.

## Risks / Trade-offs

- **Mudança de hábito:** a Anual deixa de editar → avisos e links para o Mês,
  além do manual atualizado.
- **Recorrência antiga sem início:** linhas legadas mantêm o comportamento
  atual até serem editadas → fallback explícito no serviço e tarefa de revisão.
- **Parcelamento começando no passado:** meses bloqueados não são preenchidos →
  aviso no formulário e total restante calculado só sobre o que foi gravado.
- **Um parcelamento por linha:** compras diferentes no mesmo cartão exigem
  linhas diferentes → documentar; tabela de parcelamentos fica para o futuro.
- **Total da dívida baseado em valores reais:** editar uma parcela muda o total
  → é o comportamento desejado, mas precisa ficar claro no texto da tela.
- **Duas changes mexendo em navegação:** conflito de arquivamento → arquivar a
  change de rótulos primeiro.
- **Regressão em Painel/Contas:** não tocar nesses arquivos além do necessário;
  testes existentes de `painelPessoal` e Contas continuam valendo.

## Migration Plan

1. Adicionar os campos anuláveis em `LinhaPessoal` e gerar a migração.
2. Backfill de `inicio` conforme a regra de compatibilidade; `fim` nulo.
3. Ajustar `servico.ts` (geração, validação, `mesDoAno`, totais de dívida).
4. Tornar a Anual somente leitura e adicionar o mês de referência.
5. Transformar o Mês no editor com as sub-abas e mover o menu de linha e a nova
   linha para lá.
6. Atualizar testes, manual, regras de negócio e specs.
7. Validar em desktop e celular, temas claro e escuro.
8. Rollback: reverter a aplicação; os campos novos são anuláveis e não apagam
   dados.
