# Design

## Context

Motivação e escopo em `proposal.md`. Pontos do código atual que orientam a solução:

- `src/lib/db.ts` cria um único cliente Prisma 7 com `PrismaPg`; cerca de 25 lugares chamam `getDb()` de forma síncrona.
- Os serviços recebem `db` por parâmetro, então não precisam saber em qual schema estão.
- As migrações não citam schema. Já o SQL direto (`"Apontamento"`, `"Conta"`, `"ContaPessoal"`) depende do `search_path`.
- `Configuracao` tem uma linha só (`id = 1`), `Faturamento` é único por mês e a linha Salário é única. Com um schema por empresa, essas regras continuam corretas.
- A imagem de produção já leva o Prisma CLI em `/migr`.
- `saldoAnterior`, `planilhaDoAno` e `compromissosPessoais` tratam a linha Salário como vinda só de `ReceitaPessoalPJ`.

## Goals / Non-Goals

**Goals:**
- Tornar impossível, no uso normal, escolher o schema por dado vindo do navegador depois do login.
- Manter os serviços de domínio praticamente iguais.
- Converter os dados atuais sem copiar registros e com volta simples.

**Non-Goals:**
- Usuário do PostgreSQL diferente por empresa. A separação é feita pela aplicação.
- Mais de uma instância da aplicação ao mesmo tempo.
- Bancos ou servidores separados por empresa.

## Decisions

### 1. Um schema por empresa e `public` só como cadastro central
O `public` recebe `Empresa` (código, nome, schema, situação `CRIANDO`/`ATIVA`/`INATIVA`), `Gestor` e `SessaoGestor`. Usuários, sessões e permissões ficam no schema de cada empresa.

Alternativas: coluna de empresa em todas as tabelas exigiria mudar todas as consultas, e um filtro esquecido vazaria dados; uma instalação por empresa multiplicaria atualizações e backups.

### 2. Dois schemas Prisma, com migrações separadas
O modelo atual e a pasta `prisma/migrations` permanecem onde estão, para o histórico já aplicado continuar válido. O cadastro central ganha `prisma/central/` com configuração, migrações e cliente gerado próprios.

O Prisma CLI escolhe o schema da empresa por `?schema=` na URL de conexão.

### 3. Cliente por empresa, com `schema` e `search_path`
`clienteDaEmpresa(schema)` guarda um cliente por schema em memória. Cada cliente usa a opção `schema` do `PrismaPg` (consultas geradas) e `search_path` na conexão (SQL direto). O nome do schema vem sempre do `public.Empresa` e é validado por formato antes do uso.

Cada cliente terá no máximo 5 conexões e encerramento por inatividade, para caber no limite padrão de 100 do PostgreSQL.

**A primeira tarefa valida isso com um teste curto.** Se `schema` e `search_path` não funcionarem juntos, inclusive em transações, o trabalho para e este design é revisto.

### 4. A sessão define a empresa
O cookie passa a ser `<id da empresa>.<token>`. O servidor lê a empresa no `public`, confere se está ativa e procura o hash do token **no schema dela**. Trocar o id leva a um schema em que o token não existe.

`getDb()` passa a ser assíncrono e obtém a empresa da sessão validada. Só o login resolve uma empresa pelo código digitado. A falta de sessão gera erro, nunca um schema padrão.

Alternativa: sessões no `public`. Dispensaria o id no cookie, mas espalharia o vínculo de usuários entre dois lugares.

### 5. Criação da empresa com compensação
As migrações do Prisma não cabem na mesma transação do cadastro. A ordem é: gravar `CRIANDO`, criar o schema, aplicar migrações com o CLI, criar administrador e vigência inicial, marcar `ATIVA`. Em erro, o schema recém-criado e o registro são apagados.

Apagar schema só é permitido em registro `CRIANDO`, e uma trava impede criações simultâneas. A mesma rotina atende ao comando da etapa 1 e à tela da etapa 2.

### 6. Comando explícito para converter os dados atuais
Dentro de uma transação: `ALTER SCHEMA public RENAME TO id_<codigo>_<digitos>`, `CREATE SCHEMA public`, criação das tabelas centrais e registro da empresa. Tabelas, tipos, sequências e o histórico de migrações acompanham o schema renomeado.

As tabelas centrais são criadas pelo SQL da migração central, e o registro dela no histórico do Prisma é gravado na mesma transação. Assim, uma falha em qualquer passo desfaz tudo. O teste da conversão confirma que `prisma migrate deploy` reconhece esse registro e não encontra pendências.

A conversão não é automática porque precisa de nome e código escolhidos e de um backup conferido. A inicialização reconhece um banco antigo e para com a instrução.

### 7. Gestor separado
Tela em `/gestao`, com tabela, cookie e verificação de acesso próprios. Os utilitários de hash, bloqueio e expiração são reaproveitados.

A lista mostra o login do administrador, lido do schema de cada empresa, para o gestor saber com qual usuário ela entra. O nome dele e os demais usuários não aparecem.

O gestor não redefine senha de administrador pela tela, porque isso daria acesso aos dados da empresa. A redefinição continua no comando do servidor, que passa a exigir a empresa. O comando lê senhas pelo terminal, sem argumento visível no histórico.

### 8. Uma tabela de vigências para regime e salário
`VigenciaRegime` (ano e mês únicos, regime, salário opcional) no schema da empresa. O regime e o salário de um mês vêm da última vigência iniciada até ele. Sem vigência, vale PJ.

O salário é **calculado na leitura**, não gravado mês a mês. Assim o reajuste preserva o passado e não há valores duplicados para corrigir. Uma única função devolve o valor da linha Salário por mês (transferências da PJ + salário CLT), usada na Anual, no Mês, no Painel, em Recorrentes e no saldo anterior.

Alternativas: um campo simples em `Configuracao` mudaria o passado a cada reajuste; o regime no `public` criaria duas fontes de verdade. A lista do gestor lê o regime atual de cada schema.

### 9. Regime do mês e regime atual têm usos diferentes
- **Regime do mês exibido:** decide valores e fechamento em Apontamentos.
- **Regime do mês corrente:** decide se Finanças PJ está disponível.

Assim, um mês PJ em aberto pode ser fechado depois da mudança. O bloqueio de Finanças PJ fica em `checarAcesso` e `modulosPermitidos`, que já atendem páginas, ações, menu e dashboard.

### 10. Entregas independentes
A etapa 1 já funciona com o comando de criar empresa. As etapas 2 e 3 não dependem uma da outra. O campo de regime inicial entra na criação da empresa junto com a etapa 3; até lá, toda empresa é PJ.

## Risks / Trade-offs

- [Conexão usar o schema errado] → schema obtido só da sessão, sem valor padrão, e testes com duas empresas de mesmos ids em leitura, alteração, exclusão e SQL direto.
- [Perda de dados na conversão] → backup obrigatório no guia, transação única, ensaio em cópia do banco e comparação de contagens e saldos.
- [Uma migração com erro impede todas as empresas de usar o sistema] → execução retomável e log com a empresa. É preferível a rodar com versões diferentes.
- [Mudar para CLT com valores a receber na PJ] → aviso com as pendências e possibilidade de agendar ou remover a mudança.
- [Gestor conhece a senha inicial do administrador] → orientar a troca no primeiro acesso, na tela e no manual.
- [Quem administra o servidor pode ler o banco] → limitação conhecida e documentada; a separação protege o uso pelo sistema.
- [Rede local em HTTP] → continua igual; publicar para fora da rede exigiria HTTPS e está fora deste escopo.

## Migration Plan

1. Ensaiar em uma cópia do banco: restaurar o backup, converter e comparar contagens e saldos.
2. Em produção: parar a aplicação, gerar o backup e conferir que ele abre.
3. Atualizar a imagem e executar o comando de conversão com nome e código da empresa.
4. Iniciar a aplicação, entrar com o código da empresa e conferir os saldos.
5. Criar o gestor pelo comando, quando a etapa 2 estiver disponível.

**Volta:** parar a aplicação, restaurar o backup em um banco vazio e usar a imagem anterior. Dados gravados depois da conversão se perdem, por isso a conferência do passo 4 vem antes de liberar o uso.
