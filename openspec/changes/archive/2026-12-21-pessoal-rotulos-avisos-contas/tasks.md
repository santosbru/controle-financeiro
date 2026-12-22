# Tasks

## 1. Rótulos e navegação

- [x] 1.1 Atualizar `SUBMENU_PESSOAL` em `financeiro/src/components/shell.tsx` para **Painel, Mês, Contas, Anual** e verificar que o submenu exibe os novos nomes em qualquer tela do módulo
- [x] 1.2 Atualizar título de página e `metadata` de `pessoal/planilha/page.tsx` para **Anual** e de `pessoal/despesas/page.tsx` para **Mês**; abrir cada rota e conferir o título da aba
- [x] 1.3 Atualizar os textos de links internos do Painel (por exemplo, "Ver Despesas do mês" → "Ver Mês") e conferir que continuam apontando para `/pessoal/despesas` e `/pessoal/planilha`

## 2. Avisos de orientação

- [x] 2.1 Acrescentar no topo da tela **Anual** o aviso de que é a visão do ano inteiro e que o trabalho diário fica em **Mês**, com link para a tela; conferir visualmente em desktop e celular
- [x] 2.2 Acrescentar no topo da tela **Mês** o aviso de que ela edita apenas as despesas do mês e que receitas, cadastro de linhas e valor padrão continuam em **Anual**, com link para a tela; conferir visualmente
- [x] 2.3 Atualizar `docs/manual-do-usuario.md` (tabela de telas, seções 7.8 a 7.11 e glossário) com os nomes **Painel, Mês, Contas e Anual** e com os avisos; conferir que não restam referências a "Planilha anual" ou "Despesas do mês" como nomes de tela

## 3. Painel: cartão de Contas

- [x] 3.1 Ajustar a grade superior do Painel para os quatro totais (despesas, receitas, resultado e saldo acumulado) e remover o cartão superior de total das Contas; conferir que os quatro valores continuam corretos
- [x] 3.2 Criar o cartão único **Guardado nas Contas** com o total, a lista das Contas ativas (nome e saldo), o link **Gerenciar Contas** e limite de 5 Contas com **Ver todas** quando houver mais; validar com zero, uma e mais de cinco Contas
- [x] 3.3 Remover o cartão separado de Contas que duplicava a lista; conferir que nome e saldo de cada Conta aparecem uma única vez no Painel e continuam separados do saldo acumulado
- [x] 3.4 Atualizar `regras_de_negocio.md` seção 5.10 para descrever os quatro totais e o cartão único de Contas; reler a seção e conferir que não fala mais em cinco cartões

## 4. Verificação

- [x] 4.1 Rodar `npm run lint`, `npx tsc --noEmit` e `npm test` em `financeiro/` e conferir que terminam sem erros
  - 21/12/2026: `npm run lint` e `npx tsc --noEmit` OK; `npm test` OK (7 arquivos, 93 testes) usando o PostgreSQL 18 local (`127.0.0.1:5432`, banco `financeiro_test`) no lugar do container Docker.
- [x] 4.2 Validar manualmente as quatro telas em desktop e celular, nos temas claro e escuro: rótulos do submenu, títulos, avisos, links entre Anual e Mês e o cartão Guardado nas Contas
  - Validado em 21/12/2026 na aplicação em execução (desktop 1280px e celular 375px, temas claro e escuro).
  - Submenu Painel, Mês, Contas e Anual com o item atual destacado; títulos das abas "Painel", "Mês" e "Anual"; rotas `/pessoal/despesas` e `/pessoal/planilha` mantidas.
  - Painel com os quatro totais e um único cartão Guardado nas Contas (total, saldo por Conta e Gerenciar Contas); link "Ver Mês" correto.
  - Aviso da Anual com link para o Mês: OK. O aviso do Mês já está no texto da change `pessoal-mes-editor-anual-leitura` (Mês como editor completo, sem link para a Anual); o requisito "Orientação entre Anual e Mês" precisa ser atualizado naquela change.
  - Fora do escopo desta change: no celular, a tela Mês fica mais larga que a tela (≈563px em viewport de 375px); a tabela não fica contida na rolagem horizontal.
- [x] 4.3 Rodar `openspec validate pessoal-rotulos-avisos-contas --strict` e conferir que a mudança está válida

## Workflow follow-up

- Arquivar a mudança depois da revisão e do aceite do usuário.
- Conferir o resultado arquivado nas specs principais.
