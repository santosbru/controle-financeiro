# Tasks

## 1. Resumo de horas por status

- [x] 1.1 Adicionar `porStatus` ao retorno de `resumoFechamento` em `financeiro/src/modulos/apontamentos/servico.ts`, com minutos e quantidade por status, e conferir com `npx tsc --noEmit`
- [ ] 1.2 Cobrir os quatro status em `financeiro/tests/apontamentos.test.ts` (incluindo mês vazio e garantia de que só `OK` compõe o faturamento) e rodar `npx vitest run tests/apontamentos.test.ts`
  - Testes escritos; execução bloqueada: banco de testes em `127.0.0.1:55432` indisponível e Docker não instalado neste ambiente.

## 2. Interface de ocultação

- [x] 2.1 Criar o componente cliente de ocultar valores com estado inicial oculto, ícones `Eye`/`EyeOff`, máscara `R$ ****`, `aria-label`, `title` e `aria-pressed`; conferir com `npx tsc --noEmit` e `npm run lint`
- [x] 2.2 Integrar o resumo dos quatro status e o controle de ocultar no cartão **Fechamento de {mês}** em `financeiro/src/app/(app)/apontamentos/page.tsx`; conferir em desktop e celular que os status aparecem, que os valores começam ocultos e que o botão alterna os dois estados
- [x] 2.3 Atualizar `docs/manual-do-usuario.md` seção 5.3 para descrever os totais por status e o botão de olho; reler a seção e conferir que horas continuam visíveis com os valores ocultos

## 3. Verificação

- [ ] 3.1 Rodar `npm run lint`, `npx tsc --noEmit` e `npm test` em `financeiro/` e conferir que terminam sem erros
  - `npm run lint` e `npx tsc --noEmit`: OK.
  - `npm test`: bloqueado pelo mesmo banco de testes indisponível.
- [x] 3.2 Validar manualmente em desktop e celular, nos temas claro e escuro: totais dos quatro status, valor/hora e faturamento ocultos ao abrir, alternância pelo botão de olho e retorno ao estado oculto após recarregar
  - Desktop em produção, temas claro e escuro: validado (status, valores ocultos ao abrir, mostrar/ocultar e retorno ao oculto após recarregar).
  - Largura estreita (360px, proxy de celular): cartão quebra em linhas sem estouro horizontal, botão visível e alternância funcionando.
- [x] 3.3 Rodar `openspec validate apontamentos-resumo-status-valores-ocultos --strict` e conferir que a mudança está válida

## Workflow follow-up

- Arquivar a mudança depois da revisão e do aceite do usuário.
- Fazer o deploy após o aceite, se solicitado.
