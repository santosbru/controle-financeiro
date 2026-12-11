## 0. Revisão antes de implementar

- [x] 0.1 Revisar com o usuário as decisões provisórias de `design.md` (D9) e registrar no `regras_de_negocio.md` as que forem aceitas; verificar que specs e design refletem as respostas

## 1. Fundação do projeto

- [x] 1.1 Criar o projeto Next.js com TypeScript, Tailwind CSS e shadcn/ui e verificar que `npm run build` conclui sem erros
- [x] 1.2 Adicionar Prisma, Zod, Argon2 e um executor de testes (Vitest) e verificar que `npm test` roda um teste de exemplo
- [x] 1.3 Criar a estrutura de módulos de domínio (`apontamentos`, `financas-pj`, `financas-pessoais`, `auth`, `configuracoes`) e utilitários comuns de dinheiro (`Decimal`), minutos e datas no fuso `America/Sao_Paulo`; verificar com testes unitários de arredondamento half-up e de virada de mês no fuso

## 2. Ambiente Docker

- [x] 2.1 Criar `Dockerfile` de produção, `docker-compose.yml` (serviços `app`, `db`, `backup`) e `.env.example` e verificar que `docker compose up -d` sobe a aplicação acessível por outra máquina da rede
- [x] 2.2 Configurar o `db` com volume persistente e sem porta publicada e verificar que a porta do PostgreSQL não responde a partir de outra máquina
- [x] 2.3 Aplicar `prisma migrate deploy` na inicialização do `app` e verificar nos logs que a aplicação só responde depois da migração e não inicia se ela falhar
- [x] 2.4 Implementar o serviço `backup` (`pg_dump -Fc` diário no horário de `BACKUP_TIME`, nome com data e hora, retenção de 30) e verificar com execução forçada que o arquivo é criado e que o 31º arquivo remove o mais antigo

## 3. Modelo de dados

- [x] 3.1 Modelar no Prisma usuários, sessões, permissões e configurações e verificar com `prisma migrate dev` aplicado em banco limpo
- [x] 3.2 Modelar apontamentos, mês fechado e faturamento com chave única por (ano, mês) e verificar com teste que um segundo faturamento do mesmo mês é recusado pelo banco
- [x] 3.3 Modelar contas (principal e caixinhas), movimentações, ajustes, categorias, nota fiscal, receitas e despesas (modelo e ocorrências com chave única por modelo, ano e mês) e verificar com testes de restrição de unicidade
- [x] 3.4 Modelar linhas da planilha pessoal, valores mensais, status de pagamento e receita vinculada à movimentação PJ (chave única por movimentação) e verificar com testes de restrição
- [x] 3.5 Adicionar `created_by` e `updated_by` às tabelas financeiras e verificar que são preenchidos em um teste de criação e edição

## 4. Autenticação e permissões (spec `autenticacao-usuarios`)

- [x] 4.1 Implementar a configuração inicial do primeiro administrador e verificar com teste que ela some depois de criado o primeiro usuário
- [x] 4.2 Implementar login com hash Argon2id, senha mínima de 8 caracteres e bloqueio após 5 erros em 15 minutos e verificar com testes dos cenários da spec
- [x] 4.3 Implementar sessões no banco com cookie `HttpOnly` e `SameSite=Lax`, expiração por 8 h de inatividade e 7 dias no máximo e verificar com testes de expiração
- [x] 4.4 Encerrar sessões ao trocar ou redefinir senha e ao desativar conta e verificar com testes
- [x] 4.5 Implementar troca da própria senha e gestão de usuários pelo administrador (limite de quatro) e verificar com testes dos cenários da spec
- [x] 4.6 Implementar permissões por módulo em páginas e APIs, com administrador acessando tudo, e verificar com testes que um usuário sem permissão recebe recusa no acesso direto
- [x] 4.7 Recusar requisições que alteram dados vindas de outra origem e verificar com teste de requisição com `Origin` diferente

## 5. Interface base (spec `navegacao-interface`)

- [x] 5.1 Criar layout com dashboard de módulos permitidos, menu lateral recolhível e cabeçalho com usuário, troca de senha e sair; verificar manualmente com dois usuários de permissões diferentes
- [x] 5.2 Implementar tema claro e escuro salvo no navegador e verificar que a escolha persiste após recarregar
- [x] 5.3 Ajustar o layout para celular e verificar em viewport de 375 px que as telas principais são utilizáveis

## 6. Configurações (spec `configuracoes`)

- [x] 6.1 Implementar a tela de configurações com valor/hora (> 0, duas casas) e dia padrão de vencimento (1 a 31) e verificar com testes de validação

## 7. Apontamentos (spec `apontamentos`)

- [x] 7.1 Implementar cadastro, edição e lista de apontamentos com cálculo em minutos e exibição `8h30` e verificar com testes
- [x] 7.2 Implementar as validações (final maior que inicial, `24:00` aceito, sem data futura, sem sobreposição no dia) e verificar com testes de cada cenário
- [x] 7.3 Implementar troca de status e motivo do erro com mês aberto e verificar com testes
- [x] 7.4 Implementar o fechamento mensal (pré-condição, ordem obrigatória dos meses, conferência, cálculo com arredondamento único, cópia do valor/hora, vínculo com apontamentos) e verificar com o teste de 1.000 min × R$ 95,00 = R$ 1.583,33 e com o teste de fechar março com fevereiro aberto (recusado)
- [x] 7.5 Tornar o mês fechado somente leitura e verificar com testes de criar, editar, excluir e mudar status recusados
- [x] 7.6 Implementar o cancelamento do fechamento, só do último mês fechado e enquanto não houver nota fiscal, e verificar com testes antes e depois do registro da nota e de cancelamento de mês que não é o último

## 8. Finanças PJ (spec `financas-pj`)

- [x] 8.1 Implementar serviço de saldos calculados por movimentações com checagem transacional de saldo não negativo e verificar com teste de concorrência (duas retiradas simultâneas não deixam saldo negativo)
- [x] 8.2 Implementar a lista de faturamentos (`Aguardando pagamento`, previsão no dia 15, atrasado calculado) e verificar com testes de datas
- [x] 8.3 Implementar o registro da nota fiscal (número e data, valor do faturamento, uma por faturamento) e verificar com testes
- [x] 8.4 Implementar a confirmação de recebimento integral com data real, exigindo nota registrada e sem repetição, e verificar com testes dos cenários da spec
- [x] 8.5 Implementar outras receitas e cadastro de categorias e verificar com testes
- [x] 8.6 Implementar despesas recorrentes (mensal e anual, último dia do mês, inativação) e avulsas e verificar com testes de datas de vencimento
- [x] 8.7 Implementar a geração das despesas do mês (ao abrir o mês e por botão), sem duplicar, e verificar com teste de geração repetida
- [x] 8.8 Implementar pagamento e cancelamento de despesas com destaque de vencidas e próximas do vencimento e verificar com testes de saldo insuficiente e pagamento duplicado
- [x] 8.9 Implementar caixinhas (criar, editar, impedir exclusão/inativação com saldo) e transferências principal ↔ caixinha e verificar com testes
- [x] 8.10 Implementar transferência para o pessoal (principal e caixinha) gerando a receita vinculada na linha Salário e verificar com teste de integração entre os módulos
- [x] 8.11 Implementar edição e exclusão no mesmo mês e lançamento de ajuste para meses anteriores, propagando para a linha Salário (ajuste entra no mês do ajuste), e verificar com testes dos cenários da spec
- [x] 8.12 Implementar o extrato com saldo após cada movimentação e filtros por período, tipo, categoria e descrição e verificar com testes
- [x] 8.13 Implementar o painel da PJ (receitas do mês por caixa) e verificar com teste de faturamento recebido no mês seguinte

## 9. Finanças pessoais (spec `financas-pessoais`)

- [x] 9.1 Implementar a planilha anual compartilhada com seleção de ano, grupos, totais, resultado e saldo acumulado (início em zero, dezembro → janeiro) e verificar com testes de cálculo
- [x] 9.2 Implementar criação, edição, reordenação, exclusão (sem valores em meses bloqueados) e encerramento de linhas a partir de um mês e verificar com testes dos dois casos
- [x] 9.3 Implementar a janela de edição (mês corrente, anterior e futuros, inclusive na virada de ano) para valores e status, a edição de valores mensais e os valores recorrentes (só meses futuros vazios), e verificar com testes de março/janeiro/fevereiro da spec e de alteração do valor padrão
- [x] 9.4 Implementar o percentual do mês selecionado e verificar com o exemplo de R$ 240,00 em R$ 6.000,00 = 4%
- [x] 9.5 Implementar status de pagamento por mês, data do pagamento, vencido calculado e dia de vencimento (próprio ou padrão, último dia do mês) e verificar com testes
- [x] 9.6 Implementar a linha Salário protegida, somando as transferências da PJ e sem edição manual, e verificar com testes de duas transferências no mês e de tentativa de edição
- [x] 9.7 Implementar a visão de um mês por vez no celular e verificar em viewport de 375 px

## 10. Verificação integrada

- [x] 10.1 Escrever um teste ponta a ponta do ciclo completo (apontamentos de março → fechamento → nota → recebimento em abril → pagamento de despesa → reserva em caixinha → transferência para o pessoal → linha Salário de abril) e verificar que passa
- [x] 10.2 Rodar `openspec validate mvp-financeiro-pj-pessoal --strict` e a suíte completa de testes e verificar que ambos passam

## 11. Documentação

- [x] 11.1 Revisar `docs/manual-do-usuario.md` desta change contra o sistema implementado, publicar em `docs/` na raiz do projeto e verificar que cada tela e regra descrita existe
- [x] 11.2 Revisar `docs/guia-de-deploy.md` desta change com os nomes reais de serviços, variáveis e comandos, publicar em `docs/` na raiz e verificar executando o guia do zero em uma máquina limpa da rede
- [x] 11.3 Executar o procedimento de restauração do guia em um banco temporário e verificar que os dados restaurados batem com os originais
