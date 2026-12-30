# Arquitetura — Sancho (financeiro PJ e pessoal)

**Versão:** 1.1
**Data:** 30/12/2026
**Status:** Descreve o sistema como implementado. O que ainda falta está na seção 9.

Este documento cobre a parte técnica: stack, execução, segurança, permissões
e interface. As regras de negócio estão em `regras_de_negocio.md`.

---

## 1. Visão geral

O Sancho é uma aplicação web privada para controle financeiro pessoal e de
uma empresa (PJ), integrada a um módulo de apontamentos.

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
- **Migrações:** `prisma migrate deploy` roda quando o container da
  aplicação inicia, antes do servidor. Se uma migração falhar, a aplicação
  não sobe.
- **Backup:** `pg_dump -Fc` automático uma vez por dia, às 02:00, mantendo os
  últimos 30 arquivos; os mais antigos são apagados (decisão de 08/12/2026).
  Pasta, horário e quantidade podem ser mudados no `.env`. A restauração e o
  teste periódico dela estão em `docs/guia-de-deploy.md`, seção 7.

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
  páginas e Server Actions também é bloqueado.
- As telas Usuários e Configurações e as operações da integração são só do
  administrador.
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

- **Idempotência:** constraints únicas no banco para o faturamento por
  mês, para as ocorrências de despesas recorrentes e para a receita
  pessoal vinculada a uma transferência.
- **Auditoria mínima:** campos `createdBy` / `updatedBy` nas tabelas
  financeiras, mesmo sem tela de auditoria. `NotaFiscal` só guarda quem criou;
  `Categoria` e `ReceitaPessoalPJ` não têm esses campos.

(Decisões de 08/12/2026.)

## 8. Modelo de dados

O schema completo está em `financeiro/prisma/schema.prisma`. As tabelas, por
área:

- **Acesso:** `Usuario`, `PermissaoModulo` e `Sessao`.
- **Configurações:** `Configuracao`, uma linha única com o valor da hora, o
  vencimento padrão e os dados da integração.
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
