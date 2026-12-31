# Tasks

## 1. Serviço

- [x] 1.1 Devolver em `planilhaDoAno` o total do ano por linha, dos grupos e do resultado; cobrir com teste em `financeiro/tests/financas-pessoais.test.ts`

## 2. Tela Anual

- [x] 2.1 Extrair a tabela para `tabela-anual.tsx` com moeda só no cabeçalho, zeros como traço, totais na linha do grupo e percentual abaixo do nome
- [x] 2.2 Destacar o mês de referência de cima a baixo, escolhê-lo pelo cabeçalho e remover o seletor com o botão "Aplicar"
- [x] 2.3 Acrescentar a coluna Total do ano, vazia no saldo acumulado
- [x] 2.4 Destacar a linha sob o mouse, inclusive na coluna fixa do nome
- [x] 2.5 Ampliar a largura da Anual para até 1920px, sem mudar as demais telas

## 3. Documentação e verificação

- [x] 3.1 Atualizar `docs/manual-do-usuario.md` e `regras_de_negocio.md`
- [x] 3.2 Rodar `npx tsc --noEmit`, `npx eslint` e `npx vitest run` em `financeiro/`
- [x] 3.3 Conferir a tabela com dados fictícios em 1366px, 1920px e 2560px, nos temas claro e escuro
- [x] 3.4 Conferir a tela real, com login, no desktop e no celular
