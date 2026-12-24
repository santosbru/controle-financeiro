# Proposal

## Why

Hoje todos os usuários dividem os mesmos dados e o sistema só atende quem trabalha como PJ. É preciso atender outras empresas e pessoas, cada uma com seus dados isolados, inclusive quem é CLT e recebe salário fixo.

## What Changes

A entrega é feita em três etapas, cada uma utilizável sozinha.

**Etapa 1: dados separados por empresa**
- Cada empresa ou pessoa passa a ter um schema próprio no PostgreSQL, com nome no formato `id_santos_bnr_654321`. O `public` guarda só o cadastro das empresas e os gestores.
- **BREAKING**: o login passa a pedir Empresa (código), Usuário e Senha. As sessões abertas são encerradas na atualização.
- **BREAKING**: a tela pública de configuração inicial (`/setup`) deixa de existir. O primeiro administrador nasce junto com a empresa.
- Os dados atuais são convertidos para o schema da primeira empresa por um comando explícito, sem copiar registros.
- O limite de quatro usuários passa a valer por empresa.

**Etapa 2: tela do gestor**
- Gestor com login próprio em `/gestao`, separado dos administradores, para criar, renomear, desativar e reativar empresas.
- O primeiro gestor é criado por comando no servidor.

**Etapa 3: regime PJ ou CLT**
- Escolha do regime em Configurações, com mês de início e histórico.
- No CLT, um salário mensal líquido entra direto na linha Salário de Finanças pessoais, sem depender dos apontamentos.
- No CLT, Finanças PJ fica indisponível e Apontamentos registra só horas, sem valor nem fechamento.

**Fora do escopo:** cálculo de INSS, IRRF, férias, 13º ou hora extra; cadastro público de empresas; um usuário acessar várias empresas com o mesmo login; exclusão de empresa em uso; mover dados entre empresas.

## Capabilities

### New Capabilities
- `gestao-empresas`: cadastro e situação das empresas, isolamento dos dados e acesso do gestor.
- `regime-trabalho`: regime PJ ou CLT por mês, salário fixo e efeito do regime nos módulos.

### Modified Capabilities
- `autenticacao-usuarios`: login com empresa, fim da configuração inicial pública, limite de usuários por empresa e acesso aos módulos conforme o regime.
- `apontamentos`: fechamento só em meses PJ; meses CLT não bloqueiam a ordem.
- `configuracoes`: campos conforme o regime vigente.
- `financas-pessoais`: linha Salário também recebe o salário CLT; planilha compartilhada só dentro da empresa.
- `navegacao-interface`: cabeçalho mostra a empresa.
- `operacao-deploy`: migrações em todos os schemas, conversão dos dados atuais e restauração de uma só empresa.

## Impact

- **Banco:** novo conjunto de tabelas e migrações no `public`; as migrações atuais passam a ser aplicadas em cada schema de empresa; nova tabela de vigências do regime.
- **Código:** `src/lib/db.ts`, `sessao.ts`, `acao.ts`, `proxy.ts`, módulo de autenticação, todas as páginas que usam `getDb()`, módulos de apontamentos, configurações e finanças pessoais, novas telas em `/gestao`.
- **Operação:** `Dockerfile`, `iniciar.sh`, `redefinir-senha.mjs`, novo comando de empresas, guia de deploy. A atualização exige backup e uma parada curta.
- **Testes:** a base de testes passa a usar schemas de empresa, com testes de isolamento.
- **Documentação:** `arquitetura.md`, `regras_de_negocio.md`, manual do usuário.
- **Dependências:** nenhuma nova.
- **Outra change aberta:** `integracao-liveops-portal` continua válida. As credenciais passam a ser por empresa, porque ficam na configuração de cada schema.
