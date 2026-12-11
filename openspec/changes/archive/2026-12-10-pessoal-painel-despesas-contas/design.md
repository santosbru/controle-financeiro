# Design

## Context

Ver `proposal.md` para a motivação. Hoje `src/app/(app)/pessoal/page.tsx` é a
planilha anual inteira e usa `planilhaDoAno()` (`src/modulos/financas-pessoais/servico.ts`),
que já entrega, por linha e por mês, valor, vencimento, status de pagamento,
visibilidade e editabilidade. As ações existentes (`acoes.ts` e `celula.tsx`)
já cobrem valor e pagamento. O menu lateral mantém os submenus em
`src/components/shell.tsx`, com o padrão da PJ. A janela de edição da planilha
(mês corrente, anterior e futuros) já está implementada no serviço.

## Goals / Non-Goals

**Goals:**

- Reaproveitar ao máximo `planilhaDoAno()` e as ações de valor/pagamento.
- Criar um módulo de Contas pessoais isolado dos modelos da PJ.
- Manter a planilha anual funcionando exatamente como hoje, apenas em outra rota.
- Garantir saldo não negativo em qualquer criação, edição ou exclusão.

**Non-Goals:**

- Contas bancárias reais, conciliação ou saldo disponível calculado.
- Vincular despesas ou receitas da planilha às Contas pessoais.
- Alterar a janela de edição, os valores padrão ou a linha Salário.
- Criar um extrato unificado das Contas ou exportação.

## Decisions

### Modelos próprios, separados da PJ

Novas tabelas `ContaPessoal` e `MovimentacaoContaPessoal`, com enum
`TipoMovimentacaoContaPessoal` (`GUARDAR`, `RESGATAR`). Não reutilizar
`Conta`/`Movimentacao` da PJ: os saldos da PJ agregam todas as movimentações da
conta, e um escopo compartilhado exigiria mudar consultas e riscos de vazamento
entre módulos.

- `ContaPessoal`: nome, descrição opcional, ativa, auditoria.
- `MovimentacaoContaPessoal`: conta, data, valor positivo, tipo, descrição
  opcional, auditoria. O saldo é `soma(GUARDAR) − soma(RESGATAR)`.
- **Alternativa descartada:** uma coluna `modulo` em `Conta`; exigiria filtrar
  todas as consultas da PJ e ainda misturaria permissões.

### Saldo calculado, validação transacional

Cada mutação roda em `$transaction`, bloqueia a Conta com
`SELECT ... FOR UPDATE` (mesmo padrão de `travarContas` da PJ), aplica a
mudança e recalcula o saldo. Se ficar negativo, a transação é desfeita com
mensagem de saldo insuficiente. Vale para criar, editar e excluir
movimentações e para inativar/excluir Contas.

- **Por quê:** o saldo é derivado; validar depois da escrita garante a mesma
  regra para todos os caminhos e evita divergência entre tela e serviço.
- **Alternativa descartada:** guardar `saldo` na Conta. Duplicaria a fonte de
  verdade e permitiria divergência após edição/exclusão.

### Regras de exclusão e inativação iguais às caixinhas

- Com saldo diferente de zero: não exclui nem inativa.
- Com histórico e saldo zero: só inativa.
- Sem histórico: exclui com confirmação.
- Conta inativa não recebe Guardar nem Resgatar; pode ser reativada.

### Painel e Despesas do mês derivados da planilha

- O Painel chama `planilhaDoAno(db, ano, ctx)` uma vez e usa o índice do mês
  corrente para totais, resultado e saldo. Os alertas saem das células de
  despesa (`valor`, `pago`, `vencido`, `vencimento`): vencidas ou vencendo em
  até 5 dias. O total das Contas vem de `saldosContasPessoais()`.
- Despesas do mês usa a mesma função (ou um recorte dela) e mantém apenas
  despesas com valor no mês. O status é derivado de `pago`/`vencido`, e as
  ações usam `acaoValor` e `acaoPago` já existentes.
- **Por quê:** uma única fonte de cálculo evita divergência entre a aba mensal,
  o Painel e a planilha.
- **Alternativa descartada:** consultas SQL próprias para cada tela; repetiriam
  vencimento, janela e linhas encerradas.

### Rotas e navegação

```
/pessoal            Painel (novo page.tsx)
/pessoal/despesas   Despesas do mês
/pessoal/contas     Contas
/pessoal/planilha   planilha anual (page.tsx atual, movido)
```

- `celula.tsx` e `acoes.ts` continuam em `/pessoal`; a planilha passa a
  importar `../celula` e `../acoes`, e seus links internos apontam para
  `/pessoal/planilha`.
- `shell.tsx` ganha `SUBMENU_PESSOAL`, renderizado quando `path.startsWith("/pessoal")`,
  com destaque pelo `path` exato.
- **Alternativa descartada:** manter a planilha em `/pessoal` e criar
  `/pessoal/painel`; deixaria a rota raiz sem o Painel, ao contrário da PJ.

### Histórico e correções na própria tela

Cada card de Conta mostra saldo, edição de nome/descrição/ativa, formulário
Guardar/Resgatar e um `<details>` com as movimentações. Cada movimentação tem
edição (data, tipo, valor, descrição) e exclusão inline. A lista é ordenada por
data decrescente e depois por id decrescente.

- **Por quê:** evita uma rota nova e mantém a correção a um clique, como o
  usuário pediu.
- **Trade-off:** com muitas movimentações o card fica longo; aceitável no uso
  pessoal e o `<details>` mantém o histórico recolhido.

### Contas não seguem a janela da planilha

A janela de edição vale para valores e pagamentos da planilha. As Contas
pessoais são um livro próprio; qualquer movimentação pode ser corrigida a
qualquer momento, desde que o saldo continue não negativo.

## Risks / Trade-offs

- **Saldo declarativo x dinheiro real** → o Painel rotula "saldo acumulado
  (projeção)" e "guardado nas Contas" em cartões separados; o manual explica que
  as Contas não conciliam com a planilha.
- **Nome "Contas" pode ser lido como contas a pagar** → a tela usa o subtítulo
  "reservas pessoais" e o glossário define o termo.
- **Histórico longo no card** → `<details>` fechado por padrão e ordem
  decrescente; limite visual fica para uma evolução futura.
- **Concorrência entre usuários** → bloqueio `FOR UPDATE` na Conta dentro da
  transação, como na PJ.
- **Rota antiga da planilha** → `/pessoal` continua válido, agora como Painel;
  não há links quebrados, apenas a planilha muda de endereço.

## Migration Plan

1. Adicionar modelos e enum ao `schema.prisma`; gerar migração que cria apenas
   as duas tabelas e o enum, sem tocar em dados existentes.
2. Aplicar com `prisma migrate deploy`; o código anterior ignora as tabelas
   novas, então o rollback pode reverter o código sem desfazer a migração.
3. Subir as novas rotas e o submenu; a planilha continua lendo os mesmos dados.
4. Rebuild e redeploy em `192.168.18.89:/opt/financas-app`; a migração roda no
   container antes de a nova versão atender.
