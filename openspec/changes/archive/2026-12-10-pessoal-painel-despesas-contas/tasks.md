# Tasks

## 1. Banco de dados

- [x] 1.1 Adicionar `ContaPessoal`, `MovimentacaoContaPessoal` e o enum `TipoMovimentacaoContaPessoal` (`GUARDAR`, `RESGATAR`) ao `prisma/schema.prisma` e gerar a migração com `npx prisma migrate dev --name contas_pessoais`; verificar que `npx prisma validate` passa e que o SQL cria apenas as duas tabelas, o enum e os índices, sem tocar em tabelas existentes

## 2. Serviço das Contas pessoais

- [x] 2.1 Criar `src/modulos/financas-pessoais/contas.ts` com `saldoContaPessoal`, `saldosContasPessoais`, `listarContasPessoais`, `totalNasContas`, `criarContaPessoal` e `editarContaPessoal`; verificar com teste de criação, edição de nome/descrição e saldo zerado
- [x] 2.2 Implementar `criarMovimentacaoContaPessoal`, `editarMovimentacaoContaPessoal` e `excluirMovimentacaoContaPessoal` em transação com bloqueio `FOR UPDATE`, recusando saldo negativo; verificar com testes de Guardar/Resgatar, resgate acima do saldo, edição que deixaria saldo negativo e exclusão que deixaria saldo negativo
- [x] 2.3 Implementar as regras de inativação e exclusão de Conta (com saldo não inativa nem exclui; com histórico só inativa; sem histórico exclui), bloqueando movimentações em Conta inativa; verificar com testes de cada regra e de reativação
- [x] 2.4 Adicionar `listarMovimentacoes`/histórico ordenado por data e id decrescentes dentro de `listarContasPessoais`; verificar com teste de ordenação e de descrição opcional

## 3. Painel e Despesas do mês

- [x] 3.1 Criar `despesasDoMes(db, m, ctx)` em `src/modulos/financas-pessoais/servico.ts`, derivado de `planilhaDoAno`, retornando apenas despesas com valor no mês, com vencimento, status (`Pago`/`Pendente`/`Vencido`) e se o mês é editável; verificar com testes de mês editável, mês bloqueado e despesa sem valor
- [x] 3.2 Criar `painelPessoal(db, ctx)` com totais do mês corrente (despesas, receitas, resultado, saldo acumulado), total nas Contas, alertas de vencidas/próximas em 5 dias, lista de Contas com saldo e resumo pago × pendente; verificar com testes de valores, alertas e de que uma movimentação em Conta não altera resultado nem saldo acumulado

## 4. Rotas, navegação e documentação

- [x] 4.1 Mover a planilha atual para `src/app/(app)/pessoal/planilha/page.tsx`, ajustar imports (`../acoes`, `../celula`), `SeletorAno` e links internos para `/pessoal/planilha`; verificar que `npx next typegen` e `npx tsc --noEmit` passam
- [x] 4.2 Criar `src/app/(app)/pessoal/page.tsx` com o Painel: cinco cartões, alertas de vencimento, Contas com saldo e resumo pago × pendente; verificar em `npm run dev` que os números conferem com a planilha e que o total das Contas aparece separado
- [x] 4.3 Criar `src/app/(app)/pessoal/despesas/page.tsx` com seletor de mês, lista de despesas, marcar/desmarcar pago e editar valor usando `acaoValor`/`acaoPago`; verificar que mês bloqueado fica somente leitura e que a lista mostra só despesas
- [x] 4.4 Adicionar as ações de Contas em `src/app/(app)/pessoal/acoes.ts` (criar/editar/ativar/excluir Conta, Guardar/Resgatar, editar/excluir movimentação) e criar `src/app/(app)/pessoal/contas/page.tsx` com saldo, formulários, histórico expansível e edição inline; verificar que excluir com saldo/histórico e movimentar Conta inativa são recusados
- [x] 4.5 Adicionar `SUBMENU_PESSOAL` em `src/components/shell.tsx` com Painel, Despesas do mês, Contas e Planilha anual, exibido somente em `/pessoal` e com o item atual destacado; verificar em `npm run dev` que o submenu aparece e navega
- [x] 4.6 Atualizar `docs/manual-do-usuario.md` (seções de Finanças pessoais, glossário e FAQ) e `regras_de_negocio.md` para descrever o submenu, o Painel, as Despesas do mês, as Contas (reservas pessoais) e a separação do saldo acumulado; verificar que os novos passos citam as rotas e as regras de saldo/exclusão

## 5. Verificação integrada

- [x] 5.1 Rodar `npx prisma validate`, `npx tsc --noEmit`, `npm run lint`, `npm test` e `npm run build`; verificar que todos terminam sem erro e que as rotas `/pessoal`, `/pessoal/despesas`, `/pessoal/contas` e `/pessoal/planilha` são geradas
- [x] 5.2 Aplicar a migração em banco vazio com `npx prisma migrate deploy`, subir a aplicação e abrir as quatro rotas com uma sessão válida; verificar que o Painel carrega, que a planilha mantém os dados, que uma Conta aceita Guardar/Resgatar e que a tela mensal marca pagamento

## Workflow follow-up

- Arquivar a change depois da revisão e da implementação aprovada.
- Rebuildar e redeployar em `192.168.18.89:/opt/financas-app` conforme o guia de deploy, aplicando a nova migração no container.
