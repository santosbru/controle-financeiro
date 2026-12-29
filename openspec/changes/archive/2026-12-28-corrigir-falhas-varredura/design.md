# Design

## Context

Motivação em `proposal.md`. Os pontos do código envolvidos:

- `compromissosPessoais` calcula os dois totais sobre todas as linhas, sem
  olhar o grupo.
- `aplicarPadrao` preenche meses vazios e, na mesma passagem, atualiza os que
  vieram do compromisso (`doPadrao`) e não estão pagos. Ela começa na janela de
  edição, que inclui o mês anterior. Receitas não têm status de pagamento.
- Só `transferirEntreContas` e `transferirParaPessoal` verificam se a conta
  está ativa. `editarLancamento`, `excluirLancamento` e `ajustarLancamento` não.
- `ajustarLancamento` confere apenas o saldo das contas. Um ajuste também pode
  ser editado ou excluído no mês em que foi feito.

Os documentos divergiam: a spec dizia que nenhum mês preenchido muda; as regras
(5.4), o manual e os testes dizem que os futuros gerados acompanham o novo
valor. Esta change adota a segunda leitura.

## Goals / Non-Goals

**Goals:**

- Corrigir no serviço, para valer em qualquer tela ou ação.
- Cobrir cada falha com um teste que falha antes da correção.

**Non-Goals:**

- Mudar o preenchimento de meses vazios. Um mês editável vazio dentro do período
  continua recebendo o valor ao salvar o compromisso.
- Esconder botões nas telas: a recusa aparece como mensagem de erro.

## Decisions

### 1. Filtrar por grupo nos totais

Os dois totais passam a considerar só linhas `DESPESA`. Alternativa: criar
totais separados para receitas. Descartada por ser funcionalidade nova.

### 2. Separar "preencher" de "atualizar" em `aplicarPadrao`

Meses vazios continuam preenchidos desde o início da janela, o que mantém a
criação de compromissos no mês corrente ou no anterior. A atualização de um
valor existente passa a exigir mês posterior ao corrente. Vale para
`definirCompromisso` e `definirValorPadrao`, que usam a mesma função.

Alternativa: começar toda a aplicação no mês seguinte. Descartada porque um
compromisso novo com início no mês corrente ficaria sem o primeiro valor.

### 3. Verificar conta ativa depois da trava

Uma função única em `movimentos.ts` recebe as contas do lançamento e recusa se
alguma estiver inativa. Ela roda depois de `travarContas`, para não competir com
uma inativação simultânea. A verificação vale para qualquer edição, mesmo só da
descrição, para manter a regra simples.

Alternativa: reativar a caixinha automaticamente. Descartada por mudar um
cadastro sem o usuário pedir.

### 4. Limite calculado pela soma do lançamento com os ajustes

Depois de gravar e ainda dentro da transação, o sistema soma as movimentações
do lançamento original e dos seus ajustes em uma das contas e aplica o sinal do
original. Se o resultado for negativo, a operação falha e tudo é desfeito. É o
mesmo padrão de `exigirSaldosNaoNegativos`. Uma conta basta, porque nas
transferências com duas pontas os valores são espelhados.

A mesma verificação roda ao criar, editar e excluir um ajuste. Excluir importa:
com original 300, ajustes +200 e −500, remover o +200 deixaria −200. A mensagem
informa o valor antes da operação, calculado depois da trava.

Alternativa: limitar cada ajuste ao valor original. Descartada porque vários
ajustes somados ainda passariam do valor.

## Risks / Trade-offs

- [Quem errou o valor de um compromisso recém-criado e o edita verá o mês
  corrente com o valor antigo] → O manual passa a orientar a corrigir esse mês
  na sub-aba Do mês.
- [Dados já gravados podem ter caixinha inativa com saldo ou ajuste acima do
  limite] → Nada é alterado. A caixinha pode ser reativada. Um lançamento já
  abaixo de zero aceita um ajuste positivo que o traga a zero ou mais.
- [Um ajuste abaixo do limite ainda pode deixar negativo o Salário de um mês sem
  outras transferências] → Comportamento já previsto na spec: a diferença entra
  no mês do ajuste.
