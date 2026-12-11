## Context

Projeto novo, sem código. O motivo está em `proposal.md` (Why). As regras
de domínio vêm de `regras_de_negocio.md` v1.5 e as decisões técnicas de
`arquitetura.md`. Restrições que moldam o desenho:

- Uso só na rede local, até quatro usuários, sem acesso pela internet.
- Docker e Docker Compose liberados para teste e deploy.
- Dinheiro em `Decimal(12,2)`, horas em minutos inteiros, datas de
  negócio sem fuso e fuso da aplicação `America/Sao_Paulo`.
- Nenhum saldo da PJ pode ficar negativo.

## Goals / Non-Goals

**Goals:**

- Um único deploy (monólito modular) com três módulos de domínio e uma
  camada comum de autenticação, permissões e configurações.
- Regras financeiras garantidas no servidor e no banco, não só na tela:
  unicidade do faturamento por mês, geração de despesas sem duplicar,
  saldos nunca negativos e vínculo entre transferência PJ e receita
  pessoal.
- Subir e atualizar a aplicação com um único `docker compose up -d`.

**Non-Goals:**

- Importação da planilha Excel atual e exportação para CSV/Excel.
- HTTPS, proxy reverso e acesso fora da rede local.
- Recebimento parcial, retenções e impostos como regra de cálculo.
- Extrato pessoal separado, status de recebimento das receitas pessoais
  e separação entre previsto e pago.
- Grade de 12 meses no celular (no celular, a planilha mostra um mês por
  vez).
- Alertas automáticos (prazo da nota, mudança do valor/hora), e-mail,
  integração bancária e auditoria completa.

## Decisions

### D1. Monólito modular em Next.js com Route Handlers e Server Actions

Cada módulo (`apontamentos`, `financas-pj`, `financas-pessoais`) fica em
uma pasta de domínio com seus serviços, validações Zod e acesso ao banco.
As telas chamam apenas os serviços do próprio módulo; a integração entre
módulos passa por funções de serviço explícitas
(ex.: `fecharMes` → cria `Faturamento`; `transferirParaPessoal` → cria a
receita pessoal vinculada).

*Alternativa:* backend separado (API + SPA). Rejeitada: dois deploys e mais
complexidade sem ganho para quatro usuários.

### D2. Saldos calculados a partir de movimentações, com checagem transacional

O saldo do principal e de cada caixinha é a soma das movimentações.
Toda operação que retira dinheiro (pagamento, transferência, edição,
ajuste) roda em transação com bloqueio da conta de origem
(`SELECT ... FOR UPDATE` em uma linha de conta) e recusa a operação se o
saldo resultante ficar negativo.

*Alternativa:* guardar o saldo em coluna atualizada a cada operação.
Rejeitada: risco de divergência com o histórico. A linha de conta existe só
para o bloqueio e para dados cadastrais.

### D3. Unicidade e idempotência no banco

- `Faturamento`: chave única por `(ano, mes)`.
- `DespesaLancamento`: chave única por `(despesaTemplateId, ano, mes)`,
  o que torna "Gerar despesas do mês" idempotente.
- `ReceitaPessoal` vinda da PJ: chave única por `movimentacaoId`.

### D4. Correção de lançamentos

Edição é permitida quando o mês da data do lançamento é o mês corrente
(fuso `America/Sao_Paulo`). Depois disso, o lançamento fica somente
leitura e a correção cria um `Ajuste` no mês atual, com referência ao
original e valor positivo ou negativo. Edição e ajuste passam pela mesma
checagem de saldo de D2. Editar uma transferência para o pessoal
recalcula a célula da linha Salário do mês da transferência; um ajuste
entra na linha Salário do mês do ajuste, nunca em um mês já bloqueado na
planilha pessoal.

### D5. Fechamento e cancelamento

O fechamento roda em uma transação: valida que não há apontamentos
`Pendente` ou `Lançado` e que todos os meses anteriores com apontamentos
estão fechados, soma os minutos `OK`, aplica o valor/hora vigente,
arredonda uma vez (half-up, 2 casas), grava o `Faturamento` com cópia do
valor/hora e marca o mês como fechado. O cancelamento só é aceito para o
último mês fechado e sem `NotaFiscal` registrada; ele apaga o faturamento e reabre o mês.

### D6. Planilha pessoal

Linhas (`LinhaPessoal`) pertencem a um grupo (despesa ou receita) e têm
ordem manual. Valores ficam em `ValorMensalPessoal (linha, ano, mes)`. A
linha Salário é criada pelo sistema, marcada como protegida e tem seu
valor mensal calculado pela soma das transferências PJ do mês, sem
gravação manual.

A janela de edição (mês corrente, mês anterior e futuros) é verificada no
servidor a partir da data atual no fuso `America/Sao_Paulo`, para valores e
status de pagamento. Uma linha com valores em meses bloqueados não é
apagada: recebe o campo `encerradaAPartirDe (ano, mes)` e deixa de ser
exibida desse mês em diante.

### D7. Autenticação

Sessões guardadas no banco, cookie `HttpOnly` e `SameSite=Lax`, sem
`Secure` enquanto o acesso for por HTTP. Senhas com Argon2id. Proteção
contra CSRF pela checagem de origem das Server Actions e do cabeçalho
`Origin` nos Route Handlers.

### D8. Deploy

`docker-compose.yml` com três serviços: `app` (build de produção do
Next.js), `db` (PostgreSQL 17 com volume persistente, sem porta publicada)
e `backup` (imagem do PostgreSQL rodando `pg_dump` diário para uma pasta do
host, com retenção de 30 arquivos). O `app` aplica as migrações do Prisma
(`prisma migrate deploy`) ao iniciar. Detalhes em
`docs/guia-de-deploy.md`.

### D9. Decisões revisadas em 08/12/2026

Estas pendências do `regras_de_negocio.md` foram resolvidas com padrões
simples e revisadas pelo usuário em 08/12/2026. Os itens de ordem de
fechamento, edição da planilha e exclusão de linha foram alterados na
revisão; os demais foram aceitos como propostos.

| Tema | Padrão adotado |
|---|---|
| Validação de apontamento | Recusa horário sobreposto no mesmo dia, hora final menor ou igual à inicial e data futura |
| Virada da meia-noite | O primeiro apontamento pode terminar em `24:00` |
| Ordem de fechamento | Obrigatória: só fecha um mês com todos os anteriores com apontamentos fechados; só cancela o último mês fechado |
| Botão de fechamento | Fica no módulo Apontamentos |
| Nota fiscal | Registra número e data de emissão; o valor é o do faturamento e não muda |
| Categorias da PJ | Uma lista única, editável, para receitas e despesas da PJ; separada do Tipo/Origem pessoal |
| Competência da despesa | Mês do vencimento |
| Exclusão de lançamento | Mesma regra da edição: só no mesmo mês |
| Recorrência inativada | Ocorrências já geradas continuam como estão |
| Vencimento no dia 31 | Usa o último dia do mês |
| Despesa anual | Vence no mês da data de início |
| Caixinha com saldo | Não pode ser excluída nem inativada |
| "Receitas do mês" no painel | Por caixa (o que entrou no mês) |
| Impostos (DAS, contador) | Despesas comuns da PJ |
| Linha Salário | Protegida: não pode ser excluída nem renomeada; transferências de caixinha também entram nela |
| Percentual das despesas | Calculado na hora para o mês selecionado |
| Edição da planilha pessoal | Só mês corrente, mês anterior e futuros; os mais antigos ficam bloqueados (inclui status de pagamento) |
| Exclusão de linha pessoal | Sem valores em meses bloqueados: exclui com confirmação. Com valores em meses bloqueados: encerra a linha a partir de um mês editável, mantendo o histórico |
| Sessão | Expira após 8 h sem uso e após 7 dias no máximo; encerrada ao trocar a senha ou desativar a conta |
| Senha | Mínimo de 8 caracteres |
| Tentativas de login | 5 erros em 15 minutos bloqueiam o usuário por 15 minutos |
| Auditoria mínima | Colunas `created_by` e `updated_by` nas tabelas financeiras |
| Backup | Diário às 02:00, formato `pg_dump -Fc`, pasta do host configurável |

### D10. Notas da implementação (08/12/2026)

- **Local do código:** a aplicação fica na subpasta `financeiro/` do
  projeto, separada dos documentos. Comandos de build, teste e deploy rodam
  nessa pasta.
- **Componentes de interface:** padrão shadcn/ui (Tailwind, cva, lucide),
  com o código escrito no projeto em `src/components/ui.tsx`, porque o CLI
  do shadcn falhou na instalação.
- **Valor padrão da planilha pessoal:** cada valor mensal guarda se veio do
  padrão (`doPadrao`). Trocar o padrão atualiza só os meses futuros vazios
  ou que vieram do padrão anterior (e não pagos); valores digitados não
  mudam. O padrão é materializado até dezembro do ano seguinte; anos mais
  distantes recebem o padrão ao serem abertos.
- **Sessão sem chave secreta:** o token é aleatório (256 bits) e só o hash
  SHA-256 fica no banco, então não existe `SESSION_SECRET`. O cookie usa
  `Secure` apenas com `COOKIE_SECURE=true`.
- **Ajuste:** o usuário informa a diferença no valor do lançamento original
  (positiva aumenta, negativa diminui); a movimentação de ajuste recebe o
  sinal do lançamento original. Recebimento de faturamento não aceita
  ajuste (é sempre integral).
- **Caixinha com histórico:** pode ser inativada (com saldo zero), mas não
  excluída, para preservar o extrato.
- **Redefinição de senha do administrador único:** script
  `scripts/redefinir-senha.mjs`, executado dentro do container `app`.

## Risks / Trade-offs

- [Edição livre no mesmo mês altera saldos já vistos] → Toda edição grava
  `updated_by` e `updated_at`; o extrato mostra o saldo recalculado.
- [Saldo calculado por soma pode ficar lento com muitos anos de dados] →
  Volume esperado é pequeno; índice por conta e data. Se necessário,
  adicionar saldo de abertura por mês depois.
- [HTTP sem criptografia na rede local] → Rede considerada confiável;
  HTTPS fica como evolução. Cookie `HttpOnly` e `SameSite=Lax`.
- [Backup na mesma máquina] → O guia de deploy orienta apontar a pasta de
  backup para outro disco e testar a restauração.
- [Planilha compartilhada sem controle de concorrência fino] → Até quatro
  usuários; última gravação vence, com `updated_at` exibido.
- [Planilha bloqueada antes de corrigir um erro antigo] → Correções de
  meses bloqueados entram como lançamento no mês corrente; a PJ segue a
  mesma lógica com ajustes.

## Migration Plan

Não há sistema anterior nem dados a migrar. Primeiro deploy:

1. Configurar `.env` e subir com `docker compose up -d`.
2. O `app` aplica as migrações e abre a tela de configuração inicial.
3. Criar o administrador; a configuração inicial é desativada.
4. Cadastrar valor/hora, categorias, caixinhas e despesas recorrentes.

Atualizações seguintes: backup manual, `docker compose build`,
`docker compose up -d`. Reversão: voltar a imagem anterior e restaurar o
backup feito antes da atualização.

## Open Questions

Nenhuma. As pendências menores foram decididas em D9.
