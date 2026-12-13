# Tasks

## 1. Banco e modelo

- [x] 1.1 Acrescentar `inicioAno`, `inicioMes`, `fimAno` e `fimMes` anuláveis em `LinhaPessoal` no `financeiro/prisma/schema.prisma`; rodar `npx prisma migrate dev --name pessoal_inicio_fim_compromisso` e confirmar que a migração foi criada e aplicada
- [x] 1.2 Criar o backfill da migração: linhas com `valorPadrao` recebem `inicio` do primeiro mês com valor `doPadrao` (ou o mês corrente, se não houver) e `fim` nulo; conferir com uma consulta no banco de teste que nenhuma linha ficou com `fim` anterior ao `inicio`
- [x] 1.3 Atualizar o client gerado do Prisma e rodar `npx tsc --noEmit` em `financeiro/` para confirmar que os novos campos tipam sem erro

## 2. Serviço de recorrência e parcelamento

- [x] 2.1 Estender `DadosLinha`, `criarLinha` e `editarLinha` para receber início e fim; validar `fim >= inicio` e manter a linha Salário sem recorrência; cobrir com testes em `financeiro/tests/financas-pessoais.test.ts`
- [x] 2.2 Ajustar `aplicarPadrao` e `definirValorPadrao` para respeitar início e fim, preencher só meses vazios ou `doPadrao` e nunca tocar meses bloqueados; adicionar testes de recorrência com início, parcelamento com fim, não preencher antes do início nem depois do fim
- [x] 2.3 Manter o fallback legado para linhas sem início e garantir que os testes existentes de valor padrão continuam passando com `npm test -- financas-pessoais` em `financeiro/`
- [x] 2.4 Criar `mesDoAno(m, ctx)` reaproveitando `planilhaDoAno` para devolver despesas e receitas do mês, totais, resultado, saldo, percentual e editabilidade; adicionar teste de mês com despesa e receita
- [x] 2.5 Implementar os totais de dívida por linha parcelada e no conjunto (compromisso recorrente mensal e dívida parcelada restante), excluindo parcelas pagas; adicionar testes com parcela paga e com recorrência sem fim

## 3. Anual somente leitura

- [x] 3.1 Remover `Celula`, `MenuLinha`, o formulário de nova linha e as ações de escrita de `financeiro/src/app/(app)/pessoal/planilha/page.tsx`; renderizar valores formatados, status e totais; conferir na página que não há inputs, selects ou botões de escrita
- [x] 3.2 Adicionar o seletor explícito de mês de referência usando `?m=` e manter o cabeçalho dos meses clicável; conferir que a coluna de percentual muda ao escolher março e outro mês
- [x] 3.3 Garantir que trocar de ano mantém o mês de referência quando ele existir e usa o mês corrente ao abrir sem parâmetro; conferir 2026 → 2027 em março
- [x] 3.4 Ajustar a visão de celular da Anual para um mês por vez em modo somente leitura; conferir em largura estreita que não há ação de edição
- [x] 3.5 Acrescentar o aviso de que a Anual é visão do ano e que a edição fica no Mês, com link para `/pessoal/despesas`; conferir o link e o texto na página

## 4. Mês como editor

- [x] 4.1 Montar a sub-aba `?aba=mes` com despesas e receitas do mês usando `mesDoAno`, incluindo valor, vencimento, status, percentual, totais, resultado e saldo; conferir com um mês que tenha os dois grupos
- [x] 4.2 Mover para o Mês o menu de linha (editar, mover, encerrar, reabrir, excluir) e o formulário de nova linha; conferir que criar, editar, reordenar e encerrar refletem na Anual
- [x] 4.3 Manter a edição de valor e o marcar/desmarcar pago na sub-aba `mes`, reaproveitando `Celula` e `acaoValor`/`acaoPago`; conferir que mês bloqueado aparece somente leitura
- [x] 4.4 Criar a navegação de sub-abas `?aba=mes` e `?aba=recorrentes`, com `mes` como padrão; conferir acesso direto por URL e que a aba atual fica destacada
- [x] 4.5 Ajustar a visão de celular do Mês para o mês selecionado com as ações de edição; conferir em largura estreita
- [x] 4.6 Atualizar `financeiro/src/app/(app)/pessoal/acoes.ts` para enviar início e fim nas ações de linha; conferir que salvar uma linha com fim grava os campos e recarrega o compromisso

## 5. Sub-aba Recorrentes

- [x] 5.1 Montar `?aba=recorrentes` com grupos de despesas e receitas, mostrando descrição, Tipo/Origem, valor, início, fim ou "sem fim" e situação; conferir com uma recorrência e um parcelamento cadastrados
- [x] 5.2 Criar os formulários de criar, editar e encerrar compromisso com valor, início e fim; conferir que uma recorrência sem fim preenche os meses seguintes e um parcelamento preenche só o período
- [x] 5.3 Exibir o total contratado por linha parcelada e os totais gerais de compromisso recorrente/mês e dívida parcelada restante; conferir que uma parcela paga sai do restante
- [x] 5.4 Exibir a linha Salário somente para leitura, sem ação de recorrência ou parcelamento; conferir que ela aparece no grupo de receitas e não abre formulário
- [x] 5.5 Adicionar aviso no formulário de parcelamento sobre início anterior à janela de edição não preencher meses bloqueados; conferir o texto e o comportamento com início no passado

## 6. Documentação e regras

- [x] 6.1 Atualizar `docs/manual-do-usuario.md` (seções 7.2 a 7.11, tabela de telas e glossário) com Anual somente leitura, Mês editor, recorrência sem fim e parcelamento; conferir que não restam instruções para editar na Anual
- [x] 6.2 Atualizar `regras_de_negocio.md` (seções 5.2 a 5.5) com início/fim do compromisso, parcelamento, total da dívida e o papel de cada tela; reler e conferir que a regra de janela de edição continua explícita
- [x] 6.3 Revisar os deltas de `financas-pessoais` e `navegacao-interface` e rodar `openspec validate pessoal-mes-editor-anual-leitura --strict`; corrigir qualquer aviso de cenário ou requisito

## 7. Verificação integrada

- [x] 7.1 Rodar `npm run lint`, `npx tsc --noEmit` e `npm test` em `financeiro/` e conferir que terminam sem erro
- [x] 7.2 Validar manualmente em desktop e celular, nos temas claro e escuro: Anual somente leitura, mês de referência do percentual, Mês com despesas e receitas, sub-aba Recorrentes e totais de dívida
- [x] 7.3 Conferir que Painel e Contas continuam com o comportamento anterior e que nenhum link ou rota foi quebrado
- [x] 7.4 Conferir em um banco com dados de exemplo que a migração preservou os valores mensais e que linhas antigas sem início continuam funcionando

## Workflow follow-up

- Arquivar primeiro a change `pessoal-rotulos-avisos-contas` para a spec principal já estar com os nomes Anual e Mês.
- Arquivar esta change depois da revisão e do aceite do usuário.
- Conferir o resultado arquivado em `openspec/specs/financas-pessoais/spec.md` e `openspec/specs/navegacao-interface/spec.md`.
