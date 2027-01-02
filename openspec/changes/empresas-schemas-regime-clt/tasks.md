# Tasks

## 1. Etapa 1: base de schemas

- [x] 1.1 Validar em teste curto dois schemas no mesmo banco com `schema` do `PrismaPg` e `search_path`; verificar consulta gerada, SQL direto e transação em cada um. Se falhar, parar e revisar o design
- [x] 1.2 Criar o schema Prisma central (`Empresa`, `Gestor`, `SessaoGestor`), migração e cliente próprios; verificar que a migração aplica em banco vazio e que o build gera os dois clientes
- [x] 1.3 Implementar geração e validação de código e nome de schema; verificar com testes de formato, tamanho, acentos e código repetido
- [x] 1.4 Implementar o cliente por empresa com limite de conexões; verificar com teste que reaproveita o cliente e recusa schema fora do formato
- [x] 1.5 Adaptar a base de testes para schemas de empresa; verificar que os testes atuais passam sem mudar as regras testadas

## 2. Etapa 1: login e sessão por empresa

- [x] 2.1 Adaptar autenticação e sessão ao código da empresa e ao novo cookie; verificar com testes de login válido, mensagem única, empresa inativa e cookie adulterado
- [x] 2.2 Tornar `getDb()` dependente da sessão e ajustar páginas e ações; verificar que não resta acesso sem empresa e que tipos e build passam
- [x] 2.3 Atualizar o login com o campo Empresa e o código lembrado, remover `/setup` e mostrar a empresa no cabeçalho; verificar no navegador em desktop e celular
- [x] 2.4 Criar testes de isolamento com duas empresas de mesmos ids; verificar leitura, alteração, exclusão, SQL direto e limite de usuários em cada módulo
- [x] 2.5 Atualizar `arquitetura.md`, `regras_de_negocio.md` e o manual com o login e a separação por empresa; verificar que os passos conferem com as telas

## 3. Etapa 1: operação e conversão

- [x] 3.1 Implementar a rotina de criar empresa com compensação e o comando que a usa; verificar com testes de sucesso, falha na migração, interrupção e código repetido
- [x] 3.2 Implementar o comando de conversão; verificar em banco de teste com dados que registros, senhas e saldos são iguais, que a repetição não altera nada e que uma falha desfaz tudo
- [ ] 3.3 Atualizar `iniciar.sh` e o `Dockerfile` para migrar o central e todas as empresas e recusar banco não convertido; verificar no container os casos de sucesso, falha em uma empresa e retomada
- [x] 3.4 Exigir a empresa em `redefinir-senha.mjs` e ler a senha pelo terminal; verificar que só o usuário da empresa indicada muda
- [ ] 3.5 Atualizar o guia de deploy com conversão, volta, criação de empresa e restauração de uma única empresa; verificar executando cada procedimento em banco de teste
- [x] 3.6 Com autorização do usuário no momento, ensaiar a conversão em uma cópia do banco real; verificar contagens por tabela, saldos da PJ e saldo pessoal antes e depois

## 4. Etapa 2: gestão de empresas

- [x] 4.1 Implementar autenticação e sessão do gestor e o comando para criá-lo; verificar com testes de bloqueio, expiração e separação entre as sessões de gestor e de empresa
- [x] 4.2 Criar o login e a lista em `/gestao`, sem dados financeiros; verificar no navegador e com teste do acesso sem sessão de gestor
- [x] 4.3 Criar as telas de criar, renomear, desativar, reativar e descartar empresa incompleta; verificar com testes dos cenários de `gestao-empresas` e uma criação completa no navegador
- [x] 4.4 Documentar a gestão no manual e no guia de deploy, incluindo a troca da senha inicial; verificar que o passo a passo confere com as telas
- [x] 4.5 Mostrar o login do administrador de cada empresa na lista de `/gestao`; verificar no navegador em desktop e celular e com teste de que os demais usuários não aparecem

## 5. Etapa 3: regime PJ ou CLT

- [x] 5.1 Criar `VigenciaRegime` com migração e o serviço de vigências; verificar com testes de empresa sem vigência, reajuste, mês fora do período permitido, remoção e mês já faturado
- [x] 5.2 Atualizar Configurações com as opções PJ e CLT, salário, mês de início, histórico e aviso de pendências; verificar no navegador e com testes da confirmação e do salário inválido
- [x] 5.3 Incluir o regime no controle de acesso a Finanças PJ; verificar menu, dashboard, páginas e ações para administrador e usuário comum, inclusive com mudança agendada
- [x] 5.4 Adaptar Apontamentos ao regime do mês; verificar com testes de fechamento recusado em mês CLT, mês PJ pendente e volta de CLT para PJ
- [x] 5.5 Somar o salário CLT na linha Salário por uma única função; verificar com testes na Anual, no Mês, no Painel, em Recorrentes e no saldo do ano seguinte
- [x] 5.6 Ajustar rótulos e dicas da linha Salário e o aviso de salário não informado; verificar no navegador com empresas PJ e CLT
- [x] 5.7 Incluir o regime inicial na criação e na lista de empresas, conforme as etapas já entregues; verificar que uma empresa CLT nova abre sem Finanças PJ
- [x] 5.8 Atualizar `regras_de_negocio.md`, `arquitetura.md` e o manual com o regime; verificar que os exemplos batem com o sistema

## 6. Verificação integrada

- [x] 6.1 Executar todos os testes, lint e build de produção; verificar que passam
- [ ] 6.2 Com Docker Compose, usar uma empresa PJ e uma CLT ao mesmo tempo, do apontamento ao saldo pessoal; verificar que nenhuma vê dados da outra
- [ ] 6.3 Gerar um backup com as duas empresas e restaurar só uma; verificar que a outra mantém os dados mais recentes
