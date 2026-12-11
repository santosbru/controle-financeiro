## Why

Hoje o controle de horas, o caixa da PJ e as finanças pessoais ficam
espalhados entre um site externo, controles manuais e uma planilha Excel.
Isso dificulta fechar o mês, emitir a nota fiscal no prazo e saber quanto
dinheiro está disponível na PJ e no pessoal. As regras de negócio
(`regras_de_negocio.md` v1.5) e a arquitetura (`arquitetura.md`) já estão
decididas o suficiente para construir uma primeira versão que rode na rede
local.

## What Changes

- Nova aplicação web privada, em rede local, com três módulos integrados:
  **Apontamentos → Finanças PJ → Finanças pessoais**.
- Login local para até quatro usuários, com administrador, permissões por
  módulo e sessões com expiração.
- **Apontamentos:** cadastro de horas, status (`Pendente`, `Lançado`, `OK`,
  `Com Erro`), valor/hora configurável e um único fechamento mensal, que
  gera o faturamento do mês e pode ser cancelado até a nota fiscal ser
  registrada.
- **Finanças PJ:** saldo principal e caixinhas que nunca ficam negativos,
  recebimento do faturamento confirmado pelo usuário (previsto para o dia
  15 do mês seguinte), nota fiscal, outras receitas de uso raro, despesas
  recorrentes e avulsas, transferências, extrato e painel. Sem fechamento
  mensal na PJ. Correção de lançamentos por edição no mesmo mês ou por
  lançamento de ajuste depois.
- **Finanças pessoais:** uma planilha anual compartilhada, com despesas,
  receitas, percentuais, status de pagamento por mês, valores recorrentes,
  resultado e saldo acumulado. As transferências da PJ entram
  automaticamente na linha protegida **Salário**.
- Início de uso sem saldos iniciais: tudo começa em zero e o ciclo começa
  com o primeiro faturamento recebido.
- **Operação:** execução e deploy com Docker Compose, acesso por HTTP na
  rede local e backup diário do banco com retenção de 30 cópias.
- **Documentação:** manual do usuário e guia de deploy
  (`docs/manual-do-usuario.md` e `docs/guia-de-deploy.md` nesta change).

Algumas pendências menores foram resolvidas com padrões simples para
permitir a primeira versão. Elas estão listadas em `design.md`, seção
"Decisões provisórias", e precisam de revisão antes da implementação.

## Capabilities

### New Capabilities

- `autenticacao-usuarios`: login local, primeiro administrador, gestão de
  usuários, sessões e permissões por módulo.
- `navegacao-interface`: dashboard, menu lateral, cabeçalho, tema claro e
  escuro e layout responsivo.
- `configuracoes`: valor/hora dos apontamentos, dia padrão de vencimento
  das despesas pessoais e preferência de tema.
- `apontamentos`: cadastro e validação de horas, status, cálculo do
  faturamento, fechamento mensal e cancelamento do fechamento.
- `financas-pj`: saldo principal, caixinhas, faturamento e recebimento,
  nota fiscal, receitas, despesas, transferências, correção de
  lançamentos, extrato e painel.
- `financas-pessoais`: planilha anual compartilhada, linhas de despesas e
  receitas, valores recorrentes, percentuais, status de pagamento, linha
  Salário, resultado e saldo acumulado.
- `operacao-deploy`: execução em rede local com Docker Compose, migrações
  do banco no início e backup diário com retenção.

### Modified Capabilities

Nenhuma. O projeto ainda não tem specs.

## Impact

- **Código:** projeto novo (greenfield) em TypeScript com Next.js, React,
  Prisma, PostgreSQL, shadcn/ui, Tailwind CSS e Zod, conforme
  `arquitetura.md`.
- **Infraestrutura:** uma máquina da rede local com Docker e Docker
  Compose. O banco não fica exposto na rede; a aplicação responde em uma
  porta configurável.
- **Dados:** banco novo, sem migração de dados. A importação da planilha
  Excel atual fica fora desta change.
- **Documentos existentes:** `regras_de_negocio.md` e `arquitetura.md`
  continuam como fonte das decisões; as specs desta change passam a ser o
  contrato de comportamento.
