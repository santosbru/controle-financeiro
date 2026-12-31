# Tasks

## 1. Base: banco, segredos e configurações

- [x] 1.1 Criar a migração com os campos opcionais em `Configuracao` (e-mail, duas senhas cifradas, dois ids) e `Apontamento` (`lancadoEm`, `avisoIntegracao`) e gerar o cliente Prisma; verificar com `prisma migrate deploy` em banco com dados e a suíte atual passando
- [x] 1.2 Implementar a cifragem AES-256-GCM com `CHAVE_CREDENCIAIS`; verificar com testes de ida e volta, chave errada, chave ausente e texto adulterado
- [x] 1.3 Implementar salvar, manter e remover credenciais e ids no serviço de configurações; verificar com testes dos cenários da spec `configuracoes`, inclusive que a leitura para a tela não contém a senha
- [x] 1.4 Criar o cartão "Integração LiveOps e Portal" em Configurações, com formulário próprio; verificar no navegador salvar, reabrir ("senha salva") e remover, e que o HTML não traz as senhas
- [x] 1.5 Adicionar as variáveis em `.env.example` e `docker-compose.yml` e atualizar `docs/guia-de-deploy.md` (gerar a chave, guardá-la fora do backup, saída HTTPS) e `arquitetura.md`; verificar que o app inicia sem as variáveis e que `docker compose config` as repassa

## 2. Etapa 1: Registrar no LiveOps

- [x] 2.1 Implementar o cliente do LiveOps (login, chamado, alocação, relatório, lançamento) com `fetch` injetado, limite de tempo, HTTPS obrigatório e respostas validadas; verificar com testes do conteúdo enviado e dos erros 4xx, 5xx, timeout e resposta inesperada, sem senha nem token nas mensagens
- [x] 2.2 Adicionar o teste de conexão do LiveOps ao cartão; verificar com testes de sucesso, recusa e indisponibilidade
- [x] 2.3 Implementar o cálculo de dia não útil (fim de semana e feriados nacionais, com os móveis); verificar com testes de datas conhecidas de pelo menos dois anos
- [x] 2.4 Implementar o registro com conferências, checagem de duplicidade, reserva condicional e gravação por item; verificar com testes de todos os cenários de registro da spec `integracao-apontamentos`, inclusive duas chamadas simultâneas e queda durante o envio
- [x] 2.5 Limpar `avisoIntegracao` ao editar ou mudar o status manualmente; verificar com testes, inclusive `Com Erro` → `Lançado` sem novo envio
- [x] 2.6 Criar o botão Registrar, a lista com seleção, o resumo e o aviso na linha, só para administrador e mês aberto; verificar no navegador com o LiveOps simulado e com teste de recusa para não administrador
- [x] 2.7 Atualizar `regras_de_negocio.md` (seção 3.2) e `docs/manual-do-usuario.md` com o registro; verificar que o passo a passo confere com a tela
- [x] 2.9 Criar a migração com a sessão cifrada e a expiração de cada sistema em `Configuracao` e o serviço de sessão (pendente, ativa, expirada, desconectar, encerrar ao trocar e-mail ou senha); verificar com testes dos cenários de sessão da spec `configuracoes`, inclusive que nada sensível chega à tela
- [x] 2.10 Adaptar o cliente do LiveOps ao login em duas etapas e separar `401` como sessão expirada; verificar com testes de código exigido, aceito, incorreto, expirado, bloqueado e indisponível, login sem código, e sem senha, código, token nem sessão nas mensagens
- [x] 2.11 Trocar "Testar LiveOps" (tarefa 2.2) por Conectar, campo de código, reenviar, estado com validade e Desconectar; verificar no navegador com o LiveOps simulado
- [x] 2.12 Fazer o Registrar usar a sessão salva, sem iniciar login, e interromper o lote se ela expirar; verificar com testes de sessão ausente, expirada no meio do lote e recusada no envio (volta para `Pendente`)
- [x] 2.13 Atualizar `regras_de_negocio.md`, `docs/manual-do-usuario.md` e `docs/guia-de-deploy.md` com a conexão por código; verificar que o passo a passo confere com a tela
- [ ] 2.14 Com o usuário, conectar ao LiveOps real (ele digita o código) e registrar em `design.md` a duração do token e o prazo do código, sem valores; verificar que o cartão mostra a conexão e a validade
- [x] 2.8 Com autorização do usuário no momento, lançar um único apontamento real escolhido por ele; verificar na tela do LiveOps data, horário, horas, chamado e mensagem privada
- [x] 2.15 Descobrir por que o lançamento real da 2.8 ficou como "Envio não confirmado" e corrigir; verificar, com consulta só de leitura autorizada pelo usuário, que o relatório mostra as horas já lançadas, e com teste que reproduz a causa

## 3. Etapa 2: confirmar o portal

- [x] 3.1 Implementar o login em duas etapas do portal e ligá-lo ao Conectar do cartão; verificar com testes dos mesmos resultados da 2.10 e, com o usuário digitando o código, que a conexão real e uma consulta de leitura funcionam fora do navegador
- [x] 3.2 Observar em `release-by-day` um lançamento vindo do LiveOps e documentar os campos e formatos, sem dados pessoais ou de clientes; verificar que data, início e fim são iguais aos do LiveOps
- [x] 3.3 Decidir a continuidade: se o login não funcionar fora do navegador ou os horários não baterem, parar e rever a change com o usuário antes do grupo 4; verificar que a decisão está registrada em `design.md`

## 4. Etapa 2: Verificar no portal

- [x] 4.1 Implementar as consultas do portal, somente leitura, com exemplos anonimizados do grupo 3; verificar com testes de sessão expirada, recusa, indisponibilidade e resposta inesperada
- [x] 4.2 Implementar a verificação com correspondência por data e horário, mapa de status e gravação condicional; verificar com testes de todos os cenários de verificação da spec `integracao-apontamentos`, inclusive mudança manual durante a consulta
- [x] 4.3 Criar o botão Verificar com resumo do resultado, só para administrador e mês aberto; verificar no navegador com o portal simulado e com teste de recusa para não administrador
- [x] 4.4 Atualizar `regras_de_negocio.md` e `docs/manual-do-usuario.md` com a verificação e a correção de reprovados; verificar que o passo a passo confere com a tela

## 5. Integração

- [x] 5.1 Executar testes, lint e build de produção; verificar que todos passam
- [ ] 5.2 Subir com Docker Compose e percorrer `Pendente` → `Lançado` → `OK` → fechamento com os sistemas simulados; verificar que só os aprovados entram no faturamento
- [ ] 5.3 Verificar o mês real no portal com o usuário; confirmar que os status da aplicação batem com os da tela do portal
