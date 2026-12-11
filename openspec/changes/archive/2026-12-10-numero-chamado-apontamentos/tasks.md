# Tasks

## 1. Banco de dados e regras

- [x] 1.1 Adicionar `numeroChamado String?` ao modelo `Apontamento` em `prisma/schema.prisma` e gerar a migração com `npx prisma migrate dev --name numero_chamado_apontamento`; verificar que `npx prisma validate` passa e que o SQL gerado apenas adiciona a coluna anulável, sem backfill nem alteração em outras tabelas
- [x] 1.2 Atualizar `regras_de_negocio.md` para incluir o número do chamado obrigatório (somente dígitos, até 20) nos campos do apontamento; verificar que a seção de apontamentos descreve o campo e a exigência

## 2. Serviço, validação e resumo

- [x] 2.1 Incluir `numeroChamado: string` em `DadosApontamento` e validar em `validar()`: `trim()`, recusa de vazio e de valor fora de `^\d{1,20}$`, preservando zeros à esquerda; verificar com testes unitários de cadastro sem chamado, com letras/barras e com zeros à esquerda
- [x] 2.2 Propagar o campo em `criarApontamento` e `editarApontamento` e extrair `numeroChamado` com `txt(fd, "numeroChamado")` em `src/app/(app)/apontamentos/acoes.ts`; verificar com `npx tsc --noEmit` e com teste de edição que altera o chamado
- [x] 2.3 Adicionar `porChamado` ao retorno de `resumoFechamento()`, agrupando apenas apontamentos `OK` por chamado com quantidade e minutos, e agrupando nulos como “Sem chamado”; verificar com testes de dois chamados e de chamado `Com Erro` fora do agrupamento
- [x] 2.4 Atualizar o helper `ap()` e os demais chamados de `criarApontamento`/`editarApontamento` em `tests/apontamentos.test.ts` para o novo campo obrigatório e rodar `npm test`; verificar que todos os testes passam

## 3. Interface e manual

- [x] 3.1 Adicionar o campo Chamado no formulário de cadastro (`type="text"`, `inputMode="numeric"`, `pattern="\d+"`, `maxLength={20}`, `required`), no formulário de edição e como coluna da tabela, ajustando o `colSpan` do estado vazio; verificar em `npm run dev` que cadastro sem chamado é recusado, que o chamado aparece na lista e que a edição o altera
- [x] 3.2 Exibir no cartão de fechamento a tabela Chamado | Apontamentos | Horas a partir de `r.porChamado` e incluir o chamado na lista de pendentes que impedem o fechamento; verificar visualmente com apontamentos `OK` em dois chamados e um `Com Erro`
- [x] 3.3 Atualizar `docs/manual-do-usuario.md` (seções 5.1 e 5.3) para citar o chamado obrigatório e sua presença no resumo do fechamento; verificar que o passo a passo e o exemplo do fechamento mencionam o campo

## 4. Verificação integrada

- [x] 4.1 Rodar `npx tsc --noEmit`, `npm run lint`, `npm test` e `npm run build`; verificar que todos terminam sem erro e que o build gera as rotas normalmente
- [x] 4.2 Aplicar a migração em um banco vazio com `npx prisma migrate deploy`, subir a aplicação e abrir `/apontamentos`; verificar que a página carrega, que um apontamento antigo sem chamado aparece como `—` e que um novo apontamento exige o chamado

## Workflow follow-up

- Arquivar a change depois da revisão e da implementação aprovada.
- Rebuildar e redeployar em `192.168.18.89:/opt/financas-app` conforme o guia de deploy, aplicando a nova migração no container.
