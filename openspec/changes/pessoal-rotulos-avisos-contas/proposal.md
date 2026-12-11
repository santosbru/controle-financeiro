# Proposal

## Why

Os rótulos atuais de Finanças pessoais não correspondem mais ao uso das telas:
"Planilha anual" sugere uma grade editável que já não é o foco do dia a dia, e
"Despesas do mês" esconde que o mês é a tela de trabalho. No Painel, o total
"Guardado nas Contas" aparece separado da lista de Contas, dificultando a
leitura do resumo. Esta é uma etapa de baixo risco, somente de interface, antes
de qualquer mudança funcional na divisão entre Anual e Mês.

## What Changes

- Renomear os itens do submenu e os títulos das telas:
  - "Planilha anual" → **Anual**;
  - "Despesas do mês" → **Mês**.
- Manter as rotas atuais (`/pessoal/planilha` e `/pessoal/despesas`) para não
  quebrar links e favoritos.
- Atualizar os títulos de página, metadados e textos de links internos para os
  novos nomes.
- Incluir avisos curtos de orientação, sem alterar comportamento:
  - na tela **Anual**, indicar que é a visão do ano inteiro e que o trabalho
    diário de despesas e pagamentos fica em **Mês**;
  - na tela **Mês**, indicar que ela edita apenas as despesas do mês
    selecionado e que receitas, cadastro de linhas e valor padrão continuam em
    **Anual**.
- No Painel, consolidar o resumo de Contas em um único cartão **Guardado nas
  Contas**, com o total e a lista resumida de cada Conta ativa e seu saldo,
  além do atalho **Gerenciar Contas**. O cartão superior de total e o cartão
  separado de Contas dão lugar a esse cartão único.
- Atualizar manual do usuário, regras de negócio e specs de navegação e de
  Finanças pessoais com os novos nomes.

**Fora do escopo:** não há mudança de modelo de dados, serviço, permissões,
rotas, janela de edição ou de qual tela edita o quê. Tornar a Anual somente
leitura e transformar o Mês no editor completo (receitas, linhas vazias e
cadastro) fica para uma mudança separada.

## Capabilities

### New Capabilities

- Nenhuma.

### Modified Capabilities

- `navegacao-interface`: os nomes dos itens do submenu de Finanças pessoais e o
  texto do comportamento responsivo da visão anual passam a usar **Painel, Mês,
  Contas e Anual**.
- `financas-pessoais`: os nomes das telas nas exigências e cenários passam a
  ser **Anual** e **Mês**; as telas recebem avisos de orientação e o Painel
  apresenta o resumo de Contas em um único cartão com total e saldo por Conta.

## Impact

- **Interface:** `financeiro/src/components/shell.tsx`,
  `financeiro/src/app/(app)/pessoal/page.tsx`,
  `financeiro/src/app/(app)/pessoal/planilha/page.tsx` e
  `financeiro/src/app/(app)/pessoal/despesas/page.tsx`.
- **Banco de dados:** nenhum. Sem migração.
- **Serviço/regras:** nenhum. `painelPessoal`, `planilhaDoAno` e
  `despesasDoMes` continuam com o mesmo comportamento.
- **Testes:** os testes de serviço existentes não são afetados; a validação é
  visual e manual (desktop e celular).
- **Documentação:** `docs/manual-do-usuario.md`, `regras_de_negocio.md` e
  `openspec/specs/`.
- **Compatibilidade:** rotas e dados permanecem iguais; links e favoritos
  continuam válidos.
