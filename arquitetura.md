# Arquitetura — Aplicação financeira PJ e pessoal

**Versão:** 1.0
**Data:** 08/12/2026
**Status:** Em definição. Itens marcados como "A definir" ainda não foram decididos.

Este documento cobre a parte técnica: stack, execução, segurança, permissões
e interface. As regras de negócio estão em `regras_de_negocio.md`.

---

## 1. Visão geral

Aplicação web privada para controle financeiro pessoal e de uma empresa (PJ),
integrada a um módulo de apontamentos.

- Uso em rede local (LAN).
- Sem acesso de fora: a aplicação não é publicada na internet.
- Saída para a internet só por HTTPS e só para a integração opcional com o
  LiveOps e o portal Orbit (decisão de 21/12/2026). Sem ela, o restante
  funciona normalmente.
- As senhas da integração ficam no banco cifradas com AES-256-GCM; a chave
  fica apenas no `.env` (`CHAVE_CREDENCIAIS`).
- Monólito modular: um único deploy, separado por módulos de domínio.

## 2. Stack

| Área        | Definição                              |
| ----------- | -------------------------------------- |
| Linguagem   | TypeScript                             |
| Aplicação   | Next.js + React                        |
| Backend     | Route Handlers do Next.js (Node.js)    |
| Banco       | PostgreSQL                             |
| ORM         | Prisma                                 |
| Interface   | shadcn/ui                              |
| Estilos     | Tailwind CSS                           |
| Validação   | Zod                                    |
| Execução    | Docker Compose                         |
| Arquitetura | Monólito modular                       |

## 3. Execução e deploy

- Configurações e segredos em `.env`.
- Volume persistente para o PostgreSQL.
- Banco não exposto diretamente à LAN.
- Aplicação acessível por IP/hostname e porta configurável.
- **Primeira versão em HTTP na LAN**, que é considerada confiável. Sem
  reverse proxy e sem HTTPS por enquanto; por isso o cookie de sessão não
  usa `Secure` (decisão de 08/12/2026).
- **Backup:** `pg_dump` automático uma vez por dia, mantendo os últimos 30
  arquivos; os mais antigos são apagados (decisão de 08/12/2026).

### A definir

- HTTPS e reverse proxy em versão futura (habilita o cookie `Secure`).
- Estratégia de migração do Prisma.
- Backup: pasta de destino (de preferência fora do volume do banco ou em
  outro disco) e rotina de teste da restauração. Horário padrão: 02:00,
  formato `pg_dump -Fc` (decisão de 08/12/2026).

## 4. Usuários e autenticação

- Até quatro usuários.
- Login local com usuário e senha; sem cadastro público.
- Primeiro acesso cria o administrador; depois a configuração inicial é
  desabilitada.
- Administrador cria os demais usuários (nome, usuário, senha inicial e
  módulos permitidos), ativa/desativa contas e redefine senhas.
- Cada usuário altera a própria senha informando a senha atual e confirmando
  a nova.
- Sem recuperação por e-mail; esquecimento de senha é tratado pelo
  administrador.

### Segurança

- Senhas com hash seguro (Argon2id ou bcrypt), nunca em texto puro.
- Sessões validadas no servidor.
- Cookies HTTP-only e SameSite; `Secure` quando houver HTTPS.
- Proteção contra excesso de tentativas de login.
- Páginas e APIs protegidas no servidor.
- **Expiração de sessão:** após 8 horas de inatividade (decisão de
  08/12/2026).
- **Troca de senha:** encerra as sessões do usuário (decisão de
  08/12/2026).

- **Tempo máximo de sessão:** 7 dias, mesmo com uso contínuo.
- **Desativar conta:** encerra todas as sessões da conta.
- **Senha:** mínimo de 8 caracteres.
- **Tentativas de login:** 5 erros em 15 minutos bloqueiam o usuário por
  15 minutos.
- **CSRF:** requisições que alteram dados com origem diferente da
  aplicação são recusadas.

(Decisões de 08/12/2026, revisão D9 da change `mvp-financeiro-pj-pessoal`.)

## 5. Permissões

- Permissões individuais por usuário, sem papéis/grupos.
- Administrador acessa todos os módulos, inclusive futuros.
- Administrador habilita/desabilita cada módulo para os demais usuários.
- Quem tem acesso ao módulo acessa todas as funções dele; sem permissões
  separadas de leitura/criação/edição/exclusão.
- Módulo não autorizado fica oculto no menu e dashboard; acesso direto a
  páginas e APIs também é bloqueado.
- Módulos definidos no código, com registro/controle no banco.

### Definido

- O módulo "Finanças pessoais" é **compartilhado**: uma única planilha
  para todos os usuários com acesso ao módulo, sem dono por usuário
  (decisão de 08/12/2026, ver `regras_de_negocio.md` seção 5.1).

## 6. Interface

- Dashboard inicial com cartões dos módulos permitidos.
- Menu lateral recolhível, com os mesmos módulos autorizados.
- Cabeçalho com usuário conectado.
- Layout responsivo para desktop e celular.
- Tema claro e escuro; claro como padrão e preferência salva no navegador.

### A definir

- Detalhes visuais da planilha no celular. Decidido: no celular ela
  mostra um mês por vez em vez da grade de 12 meses.

## 7. Convenções técnicas

### Definidas

- **Dinheiro:** `Decimal(12,2)`, nunca ponto flutuante. Moeda única: BRL,
  formatação `pt-BR`.
- **Horas:** armazenadas em minutos inteiros. Exibição como `8h30`;
  conversão para horas decimais apenas no cálculo de faturamento.
- **Datas:** `DATE` sem fuso para datas de negócio (apontamento,
  vencimento, competência). Timestamps de auditoria em UTC. Fuso da
  aplicação: `America/Sao_Paulo`.
- **Arredondamento:** soma os minutos do mês e arredonda uma única vez no
  total do faturamento, half-up, com 2 casas. Apontamentos individuais não
  são arredondados.

- **Idempotência:** constraints únicas no banco para o faturamento por
  mês, para as ocorrências de despesas recorrentes e para a receita
  pessoal vinculada a uma transferência.
- **Auditoria mínima:** colunas `created_by` / `updated_by` nas tabelas
  financeiras, mesmo sem tela de auditoria.

(Decisões de 08/12/2026.)

## 8. Modelo de dados (proposta inicial, a validar)

Entidades implícitas nas regras de negócio:

- `Usuario`
- `PermissaoModulo`
- `Apontamento`
- `Faturamento` (único por ano/mês)
- `NotaFiscal`
- `ContaReceber`
- `Receita`
- `DespesaTemplate`
- `DespesaLancamento`
- `Caixinha`
- `Movimentacao`
- `Categoria`
- `LinhaPessoal`
- `ValorMensalPessoal`
- `Configuracao`

## 9. Pendências técnicas

| Área        | Pendência                                              |
| ----------- | ------------------------------------------------------ |
| Deploy      | HTTPS e reverse proxy (após a primeira versão)          |
| Deploy      | Backup: destino e teste de restore; migrações          |
| Interface   | Visão mobile da planilha anual                         |
| Dados       | Validar modelo de dados proposto                       |
