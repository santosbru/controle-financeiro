# Tasks

## 1. Base: banco, segredos e configurações

- [x] 1.1 Criar a migração com os campos opcionais em `Configuracao` (e-mail, duas senhas cifradas, dois ids) e `Apontamento` (`lancadoEm`, `avisoIntegracao`) e gerar o cliente Prisma; verificar com `prisma migrate deploy` em banco com dados e a suíte atual passando
- [x] 1.2 Implementar a cifragem AES-256-GCM com `CHAVE_CREDENCIAIS`; verificar com testes de ida e volta, chave errada, chave ausente e texto adulterado
- [x] 1.3 Implementar salvar, manter e remover credenciais e ids no serviço de configurações; verificar com testes dos cenários da spec `configuracoes`, inclusive que a leitura para a tela não contém a senha
- [x] 1.4 Criar o cartão "Integração LiveOps e Portal" em Configurações, com formulário próprio; verificar no navegador salvar, reabrir ("senha salva") e remover, e que o HTML não traz as senhas
- [ ] 1.5 Adicionar as variáveis em `.env.example` e `docker-compose.yml` e atualizar `docs/guia-de-deploy.md` (gerar a chave, guardá-la fora do backup, saída HTTPS) e `arquitetura.md`; verificar que o app inicia sem as variáveis e que `docker compose config` as repassa

## 2. Etapa 1: Registrar no LiveOps

- [x] 2.1 Implementar o cliente do LiveOps (login, chamado, alocação, relatório, lançamento) com `fetch` injetado, limite de tempo, HTTPS obrigatório e respostas validadas; verificar com testes do conteúdo enviado e dos erros 4xx, 5xx, timeout e resposta inesperada, sem senha nem token nas mensagens
- [x] 2.2 Adicionar o teste de conexão do LiveOps ao cartão; verificar com testes de sucesso, recusa e indisponibilidade
- [x] 2.3 Implementar o cálculo de dia não útil (fim de semana e feriados nacionais, com os móveis); verificar com testes de datas conhecidas de pelo menos dois anos
- [x] 2.4 Implementar o registro com conferências, checagem de duplicidade, reserva condicional e gravação por item; verificar com testes de todos os cenários de registro da spec `integracao-apontamentos`, inclusive duas chamadas simultâneas e queda durante o envio
- [x] 2.5 Limpar `avisoIntegracao` ao editar ou mudar o status manualmente; verificar com testes, inclusive `Com Erro` → `Lançado` sem novo envio
- [x] 2.6 Criar o botão Registrar, a lista com seleção, o resumo e o aviso na linha, só para administrador e mês aberto; verificar no navegador com o LiveOps simulado e com teste de recusa para não administrador
- [x] 2.7 Atualizar `regras_de_negocio.md` (seção 3.2) e `docs/manual-do-usuario.md` com o registro; verificar que o passo a passo confere com a tela
- [ ] 2.8 Com autorização do usuário no momento, lançar um único apontamento real escolhido por ele; verificar na tela do LiveOps data, horário, horas, chamado e mensagem privada

## 3. Etapa 2: confirmar o portal

- [ ] 3.1 Com o usuário logado no portal, observar o login (sem registrar senha ou token) e documentar em `design.md` a rota, os cabeçalhos e se há código de verificação; verificar que uma consulta de leitura funciona fora do navegador
- [ ] 3.2 Observar em `release-by-day` um lançamento vindo do LiveOps e documentar os campos e formatos, sem dados pessoais ou de clientes; verificar que data, início e fim são iguais aos do LiveOps
- [ ] 3.3 Decidir a continuidade: se houver código obrigatório ou os horários não baterem, parar e rever a change com o usuário antes do grupo 4; verificar que a decisão está registrada em `design.md`

## 4. Etapa 2: Verificar no portal

- [ ] 4.1 Implementar o cliente do portal, somente leitura, com exemplos anonimizados do grupo 3; verificar com testes de login, código exigido, recusa, indisponibilidade e resposta inesperada
- [ ] 4.2 Adicionar o teste de conexão do portal ao cartão; verificar com testes dos quatro resultados da spec `configuracoes`
- [ ] 4.3 Implementar a verificação com correspondência por data e horário, mapa de status e gravação condicional; verificar com testes de todos os cenários de verificação da spec `integracao-apontamentos`, inclusive mudança manual durante a consulta
- [ ] 4.4 Criar o botão Verificar com resumo do resultado, só para administrador e mês aberto; verificar no navegador com o portal simulado e com teste de recusa para não administrador
- [ ] 4.5 Atualizar `regras_de_negocio.md` e `docs/manual-do-usuario.md` com a verificação e a correção de reprovados; verificar que o passo a passo confere com a tela

## 5. Integração

- [ ] 5.1 Executar testes, lint e build de produção; verificar que todos passam
- [ ] 5.2 Subir com Docker Compose e percorrer `Pendente` → `Lançado` → `OK` → fechamento com os sistemas simulados; verificar que só os aprovados entram no faturamento
- [ ] 5.3 Verificar o mês real no portal com o usuário; confirmar que os status da aplicação batem com os da tela do portal
