# Tasks

## 1. Visibilidade por período

- [x] 1.1 Criar `linhaNoMes` em `financeiro/src/modulos/financas-pessoais/servico.ts` e cobrir com testes: avulsa, antes do início, depois do fim, mês do compromisso sem valor, valor fora do período, encerrada e Salário
- [x] 1.2 Usar `linhaNoMes` em `planilhaDoAno` e omitir linhas sem mês visível no ano; testar que a avulsa de 2027 não aparece em 2028 e que totais e saldo não mudam
- [x] 1.3 Conferir `mesDoAno` com testes de avulsa de janeiro ausente em fevereiro e de parcelamento ausente após o fim; ajustar os testes antigos que esperavam linha sem valor na lista

## 2. Cadastro, reaproveitamento e ordem

- [x] 2.1 Criar `adicionarAvulsa` com valor obrigatório e transação; testar valor ausente ou zero e mês bloqueado sem criar linha
- [x] 2.2 Implementar o reaproveitamento; testar mesma linha em outro mês, repetida no mesmo mês, dia de vencimento diferente e diferença só de maiúsculas
- [x] 2.3 Fazer `moverLinha` considerar as linhas visíveis no mês; testar com uma linha oculta entre duas visíveis

## 3. Recorrentes e Fora de uso

- [x] 3.1 Separar `foraDeUso` em `compromissosPessoais`; testar avulsa com valor (em nenhuma lista), linha sem valor, linha encerrada e Salário, e conferir que os totais de dívida não mudam
- [x] 3.2 Testar a conversão de avulsa em recorrente mantendo os valores lançados, e a reabertura de linha encerrada

## 4. Telas

- [x] 4.1 Em `pessoal/despesas/page.tsx` e `acoes.ts`, pedir o valor em Adicionar linha e enviar o mês aberto; conferir no navegador que a despesa aparece só nesse mês
- [x] 4.2 Em `linha-menu.tsx`, enviar o mês ao mover e oferecer Tornar recorrente ou parcelada nas avulsas; conferir no navegador que a linha convertida aparece em Recorrentes
- [x] 4.3 Mostrar Fora de uso recolhida em Recorrentes, com Editar e Excluir ou Reabrir, e ajustar os textos de ajuda; conferir que a lista some quando vazia
- [x] 4.4 Conferir a Anual em desktop e celular: só linhas do ano e do mês, com totais iguais aos anteriores

## 5. Documentação

- [x] 5.1 Atualizar as seções 7.2 a 7.10 de `docs/manual-do-usuario.md`, com a orientação para contas mensais de valor variável; conferir que não restam trechos dizendo que linhas sem valor aparecem no mês
- [x] 5.2 Atualizar as seções 5.2 e 5.4 de `regras_de_negocio.md`; conferir que as regras coincidem com o delta de `financas-pessoais`

## 6. Verificação integrada

- [x] 6.1 Rodar `npm run lint`, `npx tsc --noEmit` e `npm test` em `financeiro/` e conferir que terminam sem erro
- [x] 6.2 Rodar `openspec validate linhas-pessoais-por-periodo --strict` e conferir que passa

## Workflow follow-up

- Arquivar a mudança depois da revisão e do aceite do usuário.
