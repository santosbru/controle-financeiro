# Proposal

## Why

A tela **Anual** nasceu como a planilha editável, mas o uso diário já acontece
no **Mês**. Hoje o Mês lista apenas despesas; receitas, cadastro de linhas e
recorrência continuam na Anual, o que obriga o usuário a alternar entre as duas
telas para trabalhar. Ao mesmo tempo, a Anual tenta ser ao mesmo tempo visão
geral e editora, e a grade com inputs e menus por linha não é agradável para
enxergar o ano.

Além disso, a recorrência atual só representa valores sem fim. Parcelamentos —
que têm valor conhecido e um mês de término — continuam sendo lançados à mão,
mês a mês. O usuário precisa representar os dois tipos de compromisso na mesma
planilha: os recorrentes sem fim e as parcelas com fim; juntos eles formam o
total do mês e a dívida parcelada.

## What Changes

- **BREAKING (interface):** a tela **Anual** passa a ser somente leitura. Ela
  mantém a grade de 12 meses, totais, resultado e saldo, mas perde inputs,
  menu de linha e o formulário de nova linha.
- A Anual ganha um **mês de referência** para recalcular a coluna de percentual
  das despesas. O seletor só muda a visualização; não grava nada.
- A tela **Mês** passa a ser o editor completo do mês:
  - grade com despesas e receitas do mês selecionado;
  - edição de valor, marcação de pago e percentual por linha;
  - totais, resultado e saldo acumulado;
  - criação, edição, reordenação, encerramento e exclusão de linhas;
  - comportamento responsivo no celular.
- A tela Mês ganha sub-abas **Do mês** e **Recorrentes**, com grupos de
  despesas e receitas.
- A sub-aba **Recorrentes** passa a representar cada linha como um
  compromisso, em dois modos:
  - **recorrente sem fim** (valor padrão aplicado a partir do início);
  - **parcelado** (valor da parcela, início e fim conhecidos).
- O sistema passa a mostrar o **total da dívida**: por linha parcelada, o total
  contratado e as parcelas restantes; no conjunto, o compromisso recorrente
  mensal e a dívida parcelada restante.
- As rotas atuais (`/pessoal/planilha` e `/pessoal/despesas`) são mantidas.
  Painel e Contas não mudam.
- Documentação, regras de negócio e specs são atualizadas.

## Capabilities

### New Capabilities

- Nenhuma.

### Modified Capabilities

- `financas-pessoais`: a Anual passa a ser somente leitura com mês de
  referência para o percentual; o Mês passa a editar despesas e receitas do mês
  e a gerenciar linhas; a recorrência passa a distinguir compromisso sem fim e
  parcelamento com início e fim, com total da dívida; a janela de edição e as
  regras de pagamento são preservadas.
- `navegacao-interface`: o submenu de Finanças pessoais aponta Anual e Mês com
  os novos papéis; a Anual somente leitura mantém a visão de um mês por vez no
  celular.

## Impact

- **Interface:** `financeiro/src/app/(app)/pessoal/planilha/page.tsx`,
  `financeiro/src/app/(app)/pessoal/despesas/page.tsx`,
  `financeiro/src/app/(app)/pessoal/celula.tsx`,
  `financeiro/src/app/(app)/pessoal/acoes.ts` e
  `financeiro/src/components/shell.tsx`.
- **Serviço/regras:** `financeiro/src/modulos/financas-pessoais/servico.ts`
  para período de recorrência, parcelamento, totais de dívida e percentual.
- **Banco de dados:** migração para acrescentar início e fim do compromisso em
  `LinhaPessoal`; sem tabela nova. Valores mensais existentes são preservados.
- **Testes:** novos casos para recorrência com início, parcelamento com fim,
  total da dívida, percentual por mês de referência e bloqueio de meses antigos.
- **Documentação:** `docs/manual-do-usuario.md`, `regras_de_negocio.md` e as
  specs de Finanças pessoais e Navegação.
- **Compatibilidade:** rotas, dados e janela de edição permanecem; a mudança de
  comportamento é a Anual deixar de editar.
