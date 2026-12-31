<img src="financeiro/src/app/icon.svg" alt="" width="64">

# Sancho

*Você sonha, Sancho faz as contas.*

O Sancho é uma aplicação web privada para quem presta serviço por hora como
PJ ou recebe um salário CLT. Ele registra as horas trabalhadas, controla o
dinheiro da empresa e acompanha as finanças pessoais no mesmo lugar. Roda na rede
local, com Docker.

```
Horas do mês → Fechamento → Nota fiscal → Pagamento do cliente
→ Despesas e caixinhas da PJ → Transferência para o pessoal → Planilha pessoal
```

## O que ele faz

| Módulo | Para que serve |
| --- | --- |
| **Apontamentos** | Registra as horas por chamado, acompanha o status de cada uma e fecha o mês, que vira um faturamento. |
| **Finanças PJ** | Controla faturamentos e notas fiscais, despesas avulsas e recorrentes, caixinhas (reservas), transferências e extrato. |
| **Finanças pessoais** | Mostra o mês, as contas e o ano, com parcelamentos e dívidas. O dinheiro transferido da PJ entra na linha Salário. |

Além dos módulos:

- várias empresas na mesma instalação, com dados separados e até quatro usuários
  cada, com acesso liberado por módulo;
- regime PJ ou CLT em cada mês: no CLT, o salário fixo entra direto nas finanças
  pessoais, e Finanças PJ fica indisponível;
- integração opcional com o LiveOps e o portal Orbit, para registrar as horas
  e verificar a aprovação;
- tema claro e escuro, com telas adaptadas ao celular;
- backup diário do banco.

## Instalação

Você precisa do Docker com o Compose v2. Na pasta `financeiro/`, crie o
arquivo de configuração:

```bash
cp .env.example .env
```

No `.env`, troque a senha do banco em `POSTGRES_PASSWORD` e repita a mesma
senha em `DATABASE_URL`. Depois gere a imagem e suba os serviços:

```bash
docker compose build
docker compose up -d
```

Crie a primeira empresa. O comando pergunta o regime de trabalho (PJ ou CLT) e o
nome, o usuário e a senha do administrador dela:

```bash
docker compose exec app node /app/scripts/empresa.mjs criar minha-empresa "Minha Empresa"
```

Abra `http://IP-DA-MAQUINA:3000` e entre com o código da empresa
(`minha-empresa`), o usuário e a senha.

> **Use só na rede local.** A aplicação responde em HTTP, sem HTTPS, e não deve
> ser publicada na internet.

O [guia de deploy](docs/guia-de-deploy.md) explica o firewall, o backup, a
restauração, a atualização e a solução de problemas. Se a sua instalação é
anterior à separação por empresa, converta os dados pela seção 8.1 dele.

## Desenvolvimento

Você precisa do Node.js 24 e do Docker, usado só para o banco. Rode os
comandos na pasta `financeiro/`. Sem Docker, crie dois bancos em um
PostgreSQL 17 instalado, um para desenvolvimento e outro para testes, pule o
`npm run db:dev` e ajuste os endereços abaixo. O usuário desses endereços precisa
ser o dono dos dois bancos, porque a aplicação cria um schema para cada empresa.

1. Instale as dependências e suba o banco local:

   ```bash
   npm ci
   npm run db:dev
   ```

2. Crie o `.env` com o endereço do banco de desenvolvimento:

   ```dotenv
   DATABASE_URL=postgresql://financeiro:financeiro_dev@127.0.0.1:55432/financeiro_dev
   TZ=America/Sao_Paulo
   ```

3. Aplique as migrações, crie uma empresa e inicie a aplicação em
   `http://localhost:3000`:

   ```bash
   npm run empresa -- migrar
   npm run empresa -- criar teste "Empresa de teste"
   npm run dev
   ```

   O comando `migrar` atualiza o cadastro central e todas as empresas. Rode-o de
   novo sempre que houver uma migração nova.

### Migrações

O banco tem dois modelos: `prisma/schema.prisma`, com as tabelas de cada
empresa, e `prisma/central/schema.prisma`, com o cadastro das empresas.

O Prisma executa os comandos de uma migração um a um, sem transação. Para uma
falha não deixar o schema pela metade, escreva o SQL de cada migração nova em um
único bloco `DO $$ BEGIN ... END $$;`. Um teste confere essa regra.

### Testes

Os testes usam um banco separado, que o `npm run db:dev` já cria. Informe o
endereço dele em `.env.test`:

```dotenv
DATABASE_URL=postgresql://financeiro:financeiro_dev@127.0.0.1:55432/financeiro_test
TZ=America/Sao_Paulo
```

> **Cuidado:** os testes apagam todos os dados do banco informado em
> `.env.test`. Nunca aponte esse arquivo para um banco em uso.

```bash
npm test
npm run lint
npm run build
```

## Tecnologias

Next.js 16, React 19, TypeScript, PostgreSQL 17, Prisma 7, Tailwind CSS 4 e
Vitest. É um monólito modular: um único deploy, com as regras separadas por
domínio.

## Estrutura

```
financeiro/            aplicação
├── prisma/            schema e migrações do banco
├── scripts/           início do container, empresas, backup e redefinição de senha
├── src/app/           telas e Server Actions
├── src/components/    componentes de interface
├── src/lib/           datas, dinheiro, sessão e cifragem
├── src/modulos/       regras de negócio, por domínio
└── tests/             testes automatizados
docs/                  manual do usuário e guia de deploy
openspec/              specs do comportamento e histórico de mudanças
```

## Documentação

| Documento | Conteúdo |
| --- | --- |
| [Manual do usuário](docs/manual-do-usuario.md) | Como usar cada tela, perguntas frequentes e glossário. |
| [Guia de deploy](docs/guia-de-deploy.md) | Instalação, backup, restauração e atualização. |
| [Regras de negócio](regras_de_negocio.md) | Fluxos, regras e histórico de decisões. |
| [Arquitetura](arquitetura.md) | Tecnologias, segurança, permissões e modelo de dados. |
| [Specs](openspec/specs) | Comportamento esperado, no formato OpenSpec. |

## Repositório

O repositório principal fica no Gitea, e o do GitHub é um espelho. Faça merges
e pull requests só no Gitea: o que for alterado direto no GitHub é sobrescrito
na próxima sincronização.
