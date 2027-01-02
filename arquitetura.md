# Arquitetura — Sancho (financeiro PJ e pessoal)

**Versão:** 1.2
**Data:** 31/12/2026
**Status:** Descreve o sistema como implementado. O que ainda falta está na seção 9.

Este documento cobre a parte técnica: stack, execução, segurança, permissões
e interface. As regras de negócio estão em `regras_de_negocio.md`.

---

## 1. Visão geral

O Sancho é uma aplicação web privada para controle financeiro pessoal e de
uma empresa (PJ), integrada a um módulo de apontamentos. A mesma instalação
atende várias empresas, cada uma com os próprios usuários e dados (seção 4.1).

- Uso em rede local (LAN).
- Sem acesso de fora: a aplicação não é publicada na internet.
- Saída para a internet só por HTTPS e só para a integração opcional com o
  LiveOps e o portal Orbit (decisão de 21/12/2026). Sem ela, o restante
  funciona normalmente.
- As senhas e as sessões da integração ficam no banco cifradas com
  AES-256-GCM; o código enviado por e-mail não é gravado. A chave fica apenas
  no `.env` (`CHAVE_CREDENCIAIS`).
- Monólito modular: um único deploy, separado por módulos de domínio em
  `financeiro/src/modulos`.

## 2. Stack

| Área        | Definição                                                                 |
| ----------- | ------------------------------------------------------------------------- |
| Linguagem   | TypeScript                                                                |
| Aplicação   | Next.js + React                                                           |
| Backend     | Server Components e Server Actions do Next.js (Node.js); sem rotas de API |
| Banco       | PostgreSQL                                                                |
| ORM         | Prisma                                                                    |
| Interface   | Componentes próprios no estilo do shadcn/ui (`src/components/ui.tsx`)     |
| Estilos     | Tailwind CSS                                                              |
| Validação   | Regras nos serviços; Zod nas respostas do LiveOps e do portal             |
| Execução    | Docker Compose                                                            |
| Arquitetura | Monólito modular                                                          |

## 3. Execução e deploy

- Configurações e segredos em `.env`.
- Volume persistente para o PostgreSQL.
- Banco não exposto diretamente à LAN.
- Aplicação acessível por IP/hostname e porta configurável.
- **Primeira versão em HTTP na LAN**, que é considerada confiável. Sem
  reverse proxy e sem HTTPS por enquanto; por isso o cookie de sessão não
  usa `Secure` (decisão de 08/12/2026).
- **Migrações:** quando o container inicia, antes do servidor, o Prisma CLI
  migra o cadastro central e depois cada empresa, inclusive as desativadas. Na
  primeira falha a aplicação não sobe, e o log mostra o código da empresa. Ao
  iniciar de novo, as empresas em dia não são tocadas. Cada migração nova é um
  bloco `DO` único, porque o Prisma não usa transação: assim, uma falha é
  desfeita por inteiro.
- **Comandos do servidor:** `scripts/empresa.mjs` cria empresas e gestores,
  descarta empresas incompletas, converte o banco de uma versão anterior e
  aplica as migrações; `scripts/redefinir-senha.mjs` redefine a senha de um
  usuário. O Node executa direto os módulos de `src` que eles usam, com as
  mesmas regras da aplicação.
- **Backup:** `pg_dump -Fc` automático uma vez por dia, às 02:00, mantendo os
  últimos 30 arquivos; os mais antigos são apagados (decisão de 08/12/2026).
  Pasta, horário e quantidade podem ser mudados no `.env`. A restauração e o
  teste periódico dela estão em `docs/guia-de-deploy.md`, seção 7.

## 4. Usuários e autenticação

- Até quatro usuários por empresa.
- Login local com o código da empresa, usuário e senha; sem cadastro público.
- O primeiro administrador é criado junto com a empresa, pela gestão ou por
  comando no servidor. Não há tela pública de configuração inicial.
- Administrador cria os demais usuários da própria empresa (nome, usuário,
  senha inicial e módulos permitidos), ativa/desativa contas e redefine senhas.
- Cada usuário altera a própria senha informando a senha atual e confirmando
  a nova.
- Sem recuperação por e-mail; esquecimento de senha é tratado pelo
  administrador.

### 4.1 Separação por empresa

- Cada empresa tem um **schema próprio** no PostgreSQL, com usuários, sessões,
  configurações e todos os lançamentos. O schema `public` guarda só o cadastro
  das empresas (seção 8).
- **A sessão define a empresa.** O cookie leva o id da empresa e um token. A
  cada requisição, o servidor confere se a empresa está ativa e procura o token
  no schema dela. Trocar o id no navegador só invalida a sessão.
- Depois do login, nenhum dado do navegador escolhe o schema. `getDb()` devolve
  o banco da empresa da sessão e, sem sessão, gera erro: não existe um banco
  padrão.
- Cada empresa tem um cliente Prisma próprio, com `schema` nas consultas
  geradas, `search_path` no SQL direto e no máximo 5 conexões. O nome do schema
  vem sempre do cadastro e tem o formato conferido antes do uso.
- Empresa inexistente ou desativada, usuário inexistente e senha errada dão a
  mesma mensagem no login, em tempo parecido.
- O navegador lembra só o código da última empresa em que se entrou, em um
  cookie `HttpOnly`; usuário e senha não são guardados.
- **Criação:** a empresa nasce como `CRIANDO` e só aceita login quando o schema, as
  tabelas, o regime inicial e o administrador estão prontos. Uma falha apaga o que foi criado;
  uma interrupção deixa a empresa incompleta, que só pode ser descartada. Uma
  trava no banco impede criações simultâneas.
- **Gestão:** o gestor cria, renomeia, desativa e reativa empresas em `/gestao`,
  com login, sessão e cookie separados, guardados no cadastro central. A sessão
  dele não abre os módulos, a de uma empresa não abre a gestão, e a lista traz o
  login do administrador e o regime atual, mas não o salário, outros dados
  financeiros nem os demais usuários. Gestores só são criados por comando no
  servidor.
- **Desativação:** vale na requisição seguinte e não apaga nada. Uma empresa que
  já ficou disponível não pode ser excluída pelo sistema.
- **Limite conhecido:** a separação é feita pela aplicação, com um único usuário
  do PostgreSQL. Quem administra o servidor consegue ler todos os schemas.

(Decisões da change `empresas-schemas-regime-clt`.)

### 4.2 Segurança

- Senhas com hash Argon2id, nunca em texto puro.
- Sessões validadas no servidor.
- Cookies HTTP-only e SameSite; `Secure` quando houver HTTPS.
- Proteção contra excesso de tentativas de login.
- Páginas e Server Actions protegidas no servidor.
- **Expiração de sessão:** após 8 horas de inatividade (decisão de
  08/12/2026).
- **Troca de senha:** encerra as outras sessões do usuário; a que fez a
  troca continua aberta. A redefinição pelo administrador encerra todas.
- **Tempo máximo de sessão:** 7 dias, mesmo com uso contínuo.
- **Desativar conta:** encerra todas as sessões da conta.
- **Senha:** mínimo de 8 caracteres.
- **Tentativas de login:** 5 erros em 15 minutos bloqueiam o usuário por
  15 minutos.
- As regras de senha, tentativas e sessão valem também para os gestores.
- **CSRF:** requisições que alteram dados com origem diferente da
  aplicação são recusadas.

(Decisões de 08/12/2026, revisão D9 da change `mvp-financeiro-pj-pessoal`.)

## 5. Permissões

- Permissões individuais por usuário, sem papéis/grupos.
- As permissões valem só na empresa do usuário.
- Administrador acessa todos os módulos, inclusive futuros, salvo o que o regime
  bloqueia.
- **Regime:** enquanto o mês corrente for CLT, Finanças PJ fica bloqueada para
  todos. O regime é lido junto com a sessão, a cada requisição, e conferido no
  mesmo ponto que a permissão (`podeAcessar`): menu, dashboard, páginas e Server
  Actions seguem uma regra só.
- Administrador habilita/desabilita cada módulo para os demais usuários.
- Quem tem acesso ao módulo acessa todas as funções dele; sem permissões
  separadas de leitura/criação/edição/exclusão.
- Módulo não autorizado fica oculto no menu e dashboard; acesso direto a
  páginas e Server Actions também é bloqueado.
- As telas Usuários e Configurações e as operações da integração são só do
  administrador.
- Módulos definidos no código, com registro/controle no banco.

### Definido

- O módulo "Finanças pessoais" é **compartilhado**: uma única planilha por
  empresa, para todos os usuários dela com acesso ao módulo, sem dono por usuário
  (decisão de 08/12/2026, ver `regras_de_negocio.md` seção 5.1).

## 6. Interface

- Dashboard inicial com cartões dos módulos permitidos.
- Menu lateral recolhível, com os mesmos módulos autorizados.
- Cabeçalho com a empresa e o usuário conectado.
- Layout responsivo para desktop e celular.
- No celular, a tela Anual mostra um mês por vez em vez da grade de 12 meses.
- Tema claro e escuro; claro como padrão e preferência salva no navegador.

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

- **Regime e salário CLT:** calculados na leitura, pelo mês consultado, sem gerar
  lançamentos. Uma única função soma o salário às transferências da PJ
  (`salariosPorMes`), e dela partem Anual, Mês, Painel, Recorrentes e o saldo que
  inicia o ano.
- **Fechamento e regime:** usam a mesma trava no banco, para um mês não ser
  faturado e virar CLT ao mesmo tempo.
- **Idempotência:** constraints únicas no banco para o faturamento por
  mês, para as ocorrências de despesas recorrentes e para a receita
  pessoal vinculada a uma transferência.
- **Auditoria mínima:** campos `createdBy` / `updatedBy` nas tabelas
  financeiras, mesmo sem tela de auditoria. `NotaFiscal` só guarda quem criou;
  `Categoria` e `ReceitaPessoalPJ` não têm esses campos.

(Decisões de 08/12/2026.)

## 8. Modelo de dados

São dois modelos Prisma, cada um com as próprias migrações:

- **Cadastro central** (`financeiro/prisma/central/schema.prisma`, no schema
  `public`): `Empresa`, com código, nome, schema e situação (`CRIANDO`, `ATIVA`
  ou `INATIVA`), `Gestor` e `SessaoGestor`.
- **Empresa** (`financeiro/prisma/schema.prisma`, em um schema por empresa): as
  tabelas abaixo. O nome do schema é `id_`, o código com `_` no lugar dos hífens,
  `_` e seis dígitos aleatórios, como `id_santos_bnr_654321`.

As tabelas de cada empresa, por área:

- **Acesso:** `Usuario`, `PermissaoModulo` e `Sessao`.
- **Configurações:** `Configuracao`, uma linha única com o valor da hora, o
  vencimento padrão e os dados da integração; `VigenciaRegime`, uma linha por
  mudança de regime ou de salário, com o mês de início como chave. Em cada mês vale
  a última iniciada até ele; sem nenhuma, o mês é PJ.
- **Apontamentos:** `Apontamento`, `Faturamento` (único por ano e mês) e
  `NotaFiscal` (no máximo uma por faturamento). Um mês está fechado quando
  existe o faturamento dele.
- **Finanças PJ:** `Conta` (o saldo principal e as caixinhas),
  `Movimentacao`, `Categoria`, `DespesaModelo` (recorrente) e `Despesa`
  (ocorrência do mês ou avulsa). Os saldos são calculados pelas
  movimentações.
- **Finanças pessoais:** `LinhaPessoal`, `ValorMensalPessoal`,
  `ReceitaPessoalPJ` (transferências da PJ, somadas na linha Salário),
  `ContaPessoal` e `MovimentacaoContaPessoal`.

## 9. Pendências técnicas

| Área   | Pendência                                                          |
| ------ | ------------------------------------------------------------------ |
| Deploy | HTTPS e reverse proxy em versão futura; habilita o cookie `Secure` |
