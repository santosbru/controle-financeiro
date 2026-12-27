# Design

## Context

Motivação em `proposal.md`. Hoje `linhaVisivel` (em `servico.ts`) só considera o encerramento, e `planilhaDoAno` alimenta Mês, Anual e Painel. Os valores ficam em `ValorMensalPessoal`; o compromisso fica em `LinhaPessoal` (`valorPadrao`, início e fim). Esses dados já bastam para derivar o tipo da linha.

A mudança parte da correção da virada de ano (`geradoAteAno` e `completarCompromissos`), presente na árvore de trabalho e ainda não commitada.

## Goals / Non-Goals

**Goals:**
- Uma única regra de visibilidade, usada por Mês e Anual.
- Nenhuma alteração nos valores existentes nem nos totais.

**Non-Goals:**
- Apagar, juntar ou encerrar linhas antigas automaticamente.
- Mudar a geração de recorrências, o Painel, as Contas ou Finanças PJ.
- Esconder parcelamentos concluídos na sub-aba Recorrentes; eles continuam listados com o total contratado.

## Decisions

**1. Derivar o tipo, sem coluna nova.** Avulsa é a linha sem `valorPadrao` e sem início. Uma coluna `tipo` duplicaria a informação e exigiria migração e sincronização.

**2. Separar "aceita valor" de "aparece no mês".** `linhaVisivel` continua sendo a regra de encerramento usada por `definirValor` e `aplicarPadrao`. Uma nova função pura, `linhaNoMes(linha, mes, temValor)`, decide a exibição nesta ordem:
1. Salário: aparece.
2. Encerrada no mês: não aparece.
3. Tem valor: aparece.
4. Tem início: aparece se o mês estiver entre o início e o fim.
5. Tem valor padrão sem início (legado): aparece.
6. Demais casos: não aparece.

Mudar `linhaVisivel` diretamente impediria gravar o primeiro valor de uma avulsa em outro mês.

**3. Filtrar em `planilhaDoAno`.** `Celula.visivel` passa a vir de `linhaNoMes`, e a linha entra no ano se tiver alguma célula visível. `mesDoAno` e a visão de celular da Anual já filtram por `visivel`. Os totais não mudam, pois todo mês com valor continua visível.

**4. `adicionarAvulsa` em uma transação.** A nova função valida valor e janela, procura uma linha avulsa idêntica sem valor no mês e, se não achar, cria a linha; depois grava com `definirValor`. O dia de vencimento faz parte da comparação porque alterá-lo mudaria os vencimentos do histórico. Alternativa descartada: sempre criar linha, que transferiria o acúmulo para a Anual. `criarLinha` continua servindo aos compromissos.

**5. Reordenar pelo mês aberto.** `moverLinha` recebe o mês e troca de lugar com a vizinha visível nele. Sem isso, o clique poderia trocar com uma linha oculta e parecer não ter efeito.

**6. `compromissosPessoais` devolve três listas.** `despesas` e `receitas` ficam só com compromissos e Salário; `foraDeUso` reúne encerradas e linhas sem compromisso e sem valor. Avulsas com valor não entram em nenhuma. Fora de uso usa `<details>` nativo, como os menus atuais.

**7. Conversão reaproveita `acaoEditarCompromisso`.** O formulário entra no menu da linha avulsa. Os valores digitados têm `doPadrao = false` e já são preservados por `aplicarPadrao`.

## Risks / Trade-offs

- [Contas mensais de valor variável cadastradas como avulsas somem dos meses ainda sem valor] → O manual orienta a cadastrá-las como recorrentes com valor estimado, e a conversão fica no próprio menu.
- [Apagar o valor de uma avulsa faz a linha sumir na hora] → Se era o único valor, ela vai para Fora de uso; senão, adicionar a mesma descrição a reaproveita.
- [Linha reaberta que já tem valores não aparece em Recorrentes] → Ela aparece nos meses em que tem valor, com a opção de virar compromisso.
- [Duas inclusões idênticas simultâneas podem cair na mesma linha] → Risco baixo no uso doméstico; a busca e a gravação ficam na mesma transação e não se acrescenta bloqueio.

## Migration Plan

Sem migração própria. O deploy é o normal e deve incluir a migração pendente `20261225120000_pessoal_gerado_ate_ano`, da correção anterior. Rollback: voltar o código; as linhas antigas reaparecem em todos os meses e nenhum dado é perdido.
