<img src="financeiro/src/app/icon.svg" alt="" width="64">

# Sancho

*Você sonha, Sancho faz as contas.*

O Sancho é uma aplicação web privada para quem presta serviço por hora como
PJ. Ele registra as horas trabalhadas, controla o dinheiro da empresa e
acompanha as finanças pessoais no mesmo lugar. Roda na rede local, com Docker.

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

- até quatro usuários, com acesso liberado por módulo;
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

Abra `http://IP-DA-MAQUINA:3000`. No primeiro acesso, a aplicação pede para
criar o usuário administrador.

> **Use só na rede local.** A aplicação responde em HTTP, sem HTTPS, e não deve
> ser publicada na internet.

O [guia de deploy](docs/guia-de-deploy.md) explica o firewall, o backup, a
restauração, a atualização e a solução de problemas.

## Desenvolvimento

Você precisa do Node.js 24 e do Docker, usado só para o banco. Rode os
comandos na pasta `financeiro/`. Sem Docker, crie dois bancos em um
PostgreSQL 17 instalado, um para desenvolvimento e outro para testes, pule o
`npm run db:dev` e ajuste os endereços abaixo.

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

3. Aplique as migrações e inicie a aplicação em `http://localhost:3000`:

   ```bash
   npx prisma migrate deploy
   npm run dev
   ```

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
├── scripts/           início do container, backup e redefinição de senha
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
