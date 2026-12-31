# Design

## Context

Motivação em `proposal.md`. O que condiciona o desenho:

- Server Actions passam por `acao(req, fn)`, que aceita `"admin"` e converte `ErroNegocio` em mensagem. `Configuracao` é uma linha única (`id = 1`) e a tela já é só de administrador.
- `fecharMes` recusa meses com `Pendente` ou `Lançado`; `Com Erro` não bloqueia. O app não aceita horários sobrepostos no mesmo dia.
- O app roda em Docker na rede local, por HTTP, e hoje não chama nenhum serviço externo.

### API do LiveOps (de um script que já lançou horas)

| Uso | Chamada |
|---|---|
| Login, etapa 1 | `POST /v2/auth`, form: `grant_type=password`, `username`, `password`, `language=br`, `loginType=2`. Sem código: `access_token` (durava cerca de 8h) e `userName`. Com código: `400`, `error = ERROR.MFA_REQUIRED` e a sessão do código em `error_description` |
| Login, etapa 2 | Mesma rota e campos, com `password` vazio, mais `mfa_code` (6 dígitos) e `mfa_session`. Devolve `access_token` e `userName` |
| Achar chamado | `POST /v2/orbit/ticket/listwithcount` (`TicketExternalIds`), depois `GET /v2/orbit/ticket/{TicketId}` |
| Alocação | `GET /v2/orbit/resourceAllocation/technicalResource/{idUsuario}/project/{ProjectId}`; `null` = não alocado |
| Horas lançadas | `POST /v2/orbit/report/ticketEntryHours` com `TechnicalResourceId` = id de recurso técnico. Campos: `TicketEntryDateAllocation`, `ExternalTicketId`, `SpentHour`, `HourType` |
| Lançar | `POST /v2/orbit/ticket/{TicketId}/entry`, multipart, campo `newTicketEntryJson` |

No lançamento: `ticketEntryHourMode: 2`, `hourType: 0` (HN), `hourProfile: 2` (Abap), `isPrivate: true`, descrição com HTML escapado, faixa em `morningStartHour`/`morningEndHour` e as demais faixas nulas. A hora local vai escrita como UTC (`T08:00:00.000Z`). `TicketStatusId = 8` é finalizado; `EnablePreviousDate` libera mês anterior. O User-Agent padrão de bibliotecas pode levar 403, então o cliente envia um próprio e genérico.

Erros da etapa 2, sempre `400` com o nome em `error`: `ERROR.MFA_INVALID_CODE` e `ERROR.MFA_UNAVAILABLE` permitem tentar de novo e podem trazer uma sessão nova em `error_description`; `ERROR.MFA_SESSION_EXPIRED` e `ERROR.MFA_BLOCKED` obrigam a recomeçar. Reenviar o código é repetir a etapa 1.

A API e a tela do LiveOps ficam atrás do Cloudflare, e a tela responde a scripts com um desafio antirrobô (29/12/2026). Se a API passar a fazer o mesmo, o app informa que o acesso foi barrado, sem tentar contornar. As demais recusas do login mostram o status e o nome do erro.

`loginType=2` é o botão "Entrar com Orbit (Acesso Colaborador)" da tela, que envia a senha do Orbit. O "Acesso Cliente" usa outra senha, enviada como SHA-512 e sem `loginType`; o app não o usa. Observados em 29/12/2026: `invalid_grant` para credencial recusada e `ERROR.LOGIN.BLOCKED` para bloqueio temporário.

O login com código foi lido no JavaScript público da tela em 29/12/2026 e confirmado em um login real do usuário no navegador em 30/12/2026: etapa 1 com `400` e `ERROR.MFA_REQUIRED`, etapa 2 com `200`. O token dura 8 horas (`expires_in` = 28799), e essa duração define a validade da sessão; sem ela, vale o `exp` do token. No mesmo dia o app conectou de verdade, com o código digitado pelo usuário, e o cartão mostrou a validade esperada (8 horas menos a folga de 5 minutos). Em seguida, um único apontamento real de 8 horas, escolhido e enviado pelo usuário, foi lançado e conferido por ele na tela do LiveOps: chamado, data, texto e 8 horas no perfil Abap. As horas entraram, mas o app terminou com "Envio não confirmado". Causa: `StartDate` e `EndDate` do relatório filtram a data em que a mensagem foi escrita (`TicketEntryDate`), não o dia trabalhado (`TicketEntryDateAllocation`), e o app usava o dia trabalhado. Isso também anulava a conferência de duplicidade. Corrigido com o filtro por dia trabalhado da própria tela, `StartDateAloc` e `EndDateAloc`; sem período de mensagem, a tela envia `Wed Dec 31 1969` em `StartDate` e `EndDate`, e o app faz igual. Com a correção, uma leitura real encontrou as 8 horas de cada um dos dois dias. A confirmar: o prazo do código (o app usa 10 minutos) e a resposta a token expirado (esperado `401`).

### API do portal (levantada na tela em 21/12/2026)

Base `https://api.orbitspot.com/officeservice/api/time-sheet`:

- `month-summary?release_date_start&release_date_end`: testada, resposta vazia nos meses vistos.
- `GET release-by-day?release_date=AAAA-MM-DD`: lançamentos do usuário em um dia, em `data` (lista). Conferida em 30/12/2026, a partir do servidor, com os dois lançamentos reais de 18/12 e 21/12: `release_date`, `start_at` e `end_at` (`HH:MM:SS`) iguais aos do LiveOps, `total_time_sheet_hours` = `08:00:00`, `time_sheet_origin` = `LiveOps`, `hour_type` = `NORMAL`, `status` = `WAITING_APPROVAL`, `time_sheet_approval` e `time_sheet_errors` nulos. Pelo `created_at`, cada um chegou ao portal no mesmo minuto do lançamento. Lido no JavaScript público da tela, no mesmo dia: o motivo da reprovação fica em `time_sheet_approval.description`, e o texto dos erros, em `error.msg`. Ainda não foi visto um lançamento real aprovado, reprovado ou com erro; por isso, o motivo é opcional e o app também tenta ler `time_sheet_errors`.
- Status no código: `APPROVED`, `DISAPPROVED`, `WAITING_APPROVAL`, `PROCESSING`, `ERROR_BUDGET_HOUR`, `ERROR_COST_VALUE`, `ERROR_IN_APPROVAL`.
- O número do chamado não tem campo próprio, mas abre a `description` (`<chamado> - <título do chamado>`).
- Login, lido no JavaScript público da tela em 29/12/2026, `POST https://api.orbitspot.com/auth`, JSON:
  - Etapa 1: `username` e `cPassword`, a senha em AES no formato do CryptoJS (OpenSSL com sal), com uma frase fixa publicada no próprio JavaScript. É só ofuscação; quem protege a senha é o HTTPS.
  - Com código: `200` sem `token` e com `data.mfa_session`. Reenviar é repetir a etapa 1.
  - Etapa 2: `username`, `mfa_code` e `mfa_session`. Sucesso: `token` (JWT, validade em `exp`), `accessToken` e `data.pk`.
  - Confirmado em um login real do usuário no navegador, em 29/12/2026: duas chamadas à mesma rota, ambas `200`. A etapa 1 traz também `data.is_mfa_user`; a etapa 2, `refreshToken` e `expirationDate`, que ficou cerca de 14h45 depois do login. O login do app foi implementado e testado com o portal simulado (30/12/2026); no mesmo dia, o usuário conectou ao portal real pelo app.
  - Código errado: nova resposta com `mfa_session`, ou erro. Recomeçar quando a mensagem começa com "Sua sessão de autenticação expirou" ou "Password attempts exceeded".
- Demais chamadas: cabeçalhos `token` e `x-api-key` (o `pk` do login). Confirmado com consultas reais: só esses dois bastam.

## Goals / Non-Goals

**Goals:** nunca duplicar horas, nem com queda no meio do envio; `OK` só com aprovação explícita; clientes externos isolados e testáveis sem rede.

**Non-Goals:** fila ou tarefa em segundo plano; reavaliar apontamentos já `OK`; contornar o código de verificação ou lê-lo do e-mail; renovar a sessão sem o usuário.

## Decisions

### 1. Módulo `modulos/integracao` com clientes isolados
`liveops.ts` e `portal.ts` só conversam com as APIs e recebem `fetch` por parâmetro; `registrar.ts` e `verificar.ts` têm as regras e o banco. As respostas são validadas com Zod, para que mudança na API vire erro claro. Alternativa descartada: executar o script Python, que exigiria Python na imagem e depende do cofre de senhas do Windows.

### 2. Reservar como `Lançado` antes de enviar
Depois das conferências, uma atualização condicional (`status = PENDENTE` e `updatedAt` igual ao lido, com mês aberto) muda o item para `Lançado`, com o aviso "Envio não confirmado". Só quem conseguiu a atualização envia.

- Sucesso: limpa o aviso e grava `lancadoEm`.
- Recusa explícita (4xx): `Com Erro` com o motivo.
- Timeout, 5xx, queda ou relatório sem as horas novas: fica como está.

Isso cobre clique duplo e queda do processo, e `Lançado` impede fechar o mês durante o envio. Reservar como `Com Erro` foi descartado por permitir o fechamento; enviar antes de gravar, por permitir duplicidade. A reserva usa a mesma trava (`pg_advisory_xact_lock(515151)`) do fechamento, em transação curta, sem chamada externa dentro.

### 3. Duplicidade pelo total do dia e chamado
O relatório não traz início e fim. Compara-se o total do LiveOps no dia e chamado com a soma dos `Lançado` e `OK` da aplicação. Se o LiveOps tiver mais, não envia. Pode barrar um caso legítimo, mas o usuário resolve pelo status manual; duplicar horas seria pior. Itens do mesmo dia e chamado são processados em sequência, com nova consulta entre eles.

### 4. Aviso separado do motivo de erro
Novo campo `avisoIntegracao` para o que não é erro (não enviado, não confirmado, não encontrado). `motivoErro` continua só para `Com Erro`. Editar o apontamento ou mudar o status manualmente limpa o aviso.

### 5. Correspondência no portal por data, início e fim
É única no app, por causa da regra de sobreposição. Consulta-se uma vez por dia com `Lançado`. Os status ficam em um mapa explícito; `ERROR_*` é erro e qualquer outro valor desconhecido só gera aviso. A gravação é condicional a `Lançado` e ao mesmo `updatedAt`, para não sobrescrever mudança feita durante a consulta.

O número do chamado, quando abre a descrição do portal, serve como segunda conferência: se for outro, o app só avisa. "Não encontrado" não substitui o aviso "Envio não confirmado", do qual um registro em andamento depende. Sessão expirada ou portal fora do ar interrompem a verificação; as outras falhas valem só para o dia consultado.

**Continuidade (tarefa 3.3), decidida com o usuário em 30/12/2026:** seguir com o Verificar. O login funciona a partir do servidor e os dois lançamentos reais têm no portal a mesma data, início e fim do LiveOps.

**Primeira verificação real (30/12/2026):** o usuário clicou em Verificar com dezembro aberto. Os dois `Lançado` voltaram como aguardando aprovação, igual à leitura direta feita no mesmo dia, e o aviso de envio não confirmado de 21/12 foi limpo. Falta ver a passagem para `OK`, que depende da aprovação da gerência.

### 6. Senhas com AES-256-GCM
`node:crypto`, IV aleatório por gravação e nome do campo como dado autenticado. A chave é `CHAVE_CREDENCIAIS` (32 bytes em base64). O hash usado no login do app não serve, porque é preciso recuperar a senha original. Alternativa descartada: senhas no `.env`, porque o usuário quer trocá-las pela tela. As sessões usam a mesma cifragem (decisão 10). Erros externos são convertidos antes de chegar ao `console.error`, sem corpo de requisição nem cabeçalhos.

### 7. Endereços no `.env`
`LIVEOPS_API_URL` (sem padrão) e `PORTAL_API_URL` (padrão `https://api.orbitspot.com`). Fora da tela para que ela não possa mandar as senhas a outro endereço. Só HTTPS, sem seguir redirecionamento para outro host.

### 8. Ids do LiveOps digitados
O script antigo exigia os dois ids na configuração, e eles ficaram como campos no cartão. Na conexão real de 30/12/2026 viu-se que o token do login traz os dois: `nameidentifier` é o id do usuário e `GeneralSystemUserId`, o do recurso técnico. Preenchê-los sozinho ao conectar é uma melhoria possível; por ora, o manual explica onde encontrá-los.

### 9. Lista de confirmação própria
`FormAcao` só tem `window.confirm`. A lista abre na própria página, com caixas de seleção e um botão "Lançar selecionados". Os feriados nacionais são calculados no app; estaduais e municipais ficam por conta do usuário.

### 10. Sessão salva e login em duas etapas
Fazer login a cada operação pediria um código por vez. Por isso, cada sistema ganha em `Configuracao` um campo cifrado de sessão e a data de expiração. O campo guarda a sessão ativa (tokens) ou o login pendente (`mfa_session`); a tela recebe só o estado e a validade.

- Conectar faz a etapa 1. Se o sistema não pedir código, a sessão já fica ativa.
- O login pendente vale no máximo 10 minutos na aplicação, ou menos se o sistema recusar antes. O código só passa pela requisição: não é gravado nem vai para logs.
- A validade é a que vencer primeiro entre a informada na resposta (`expires_in` ou `expirationDate`) e o `exp` do token, com folga de 5 minutos. Sem nenhuma, a sessão vale até o sistema recusá-la.
- Do portal guardam-se só o `token` e o `pk`; `accessToken` e `refreshToken` são descartados.
- Registrar e Verificar nunca iniciam login: sem sessão válida, orientam a conectar antes de tocar em qualquer apontamento. Assim não disparam e-mails nem tentativas que bloqueiem a conta.
- `401` é sessão expirada, um tipo próprio de erro: apaga a sessão e interrompe o lote. Se ocorrer no próprio envio, o item reservado volta para `Pendente`, porque a recusa de autenticação garante que nada foi lançado. Os demais `4xx` continuam `Com Erro`.
- Trocar o e-mail, ou trocar ou remover a senha de um sistema, apaga a sessão correspondente.

Alternativa descartada: sessão em memória, que se perderia a cada reinício do container e pediria novo código.

## Risks / Trade-offs

- [API não oficial muda] → Zod, mensagens claras e status manual sempre disponível.
- [Sessão curta obriga a digitar códigos com frequência] → a validade aparece na tela; a duração real é medida no primeiro uso.
- [Sessão salva permite agir na conta até expirar] → cifrada com chave fora do banco, com botão Desconectar.
- [Tentativas demais bloqueiam a conta no Orbit] → nenhuma repetição automática de login ou de código.
- [Horário chega diferente ao portal] → conferido com dois lançamentos reais antes de escrever o Verificar; se um dia vier diferente, o app avisa e mantém `Lançado`.
- [Aprovação estornada depois do `OK`] → não detectada; conferir no portal antes de fechar o mês.
- [Apontamento editado depois de lançado] → o LiveOps não é atualizado; o Verificar não encontra o horário e avisa.
- [Senha trafega em HTTP na rede local ao salvar] → mesmo risco do login atual; o guia recomenda salvar pelo próprio servidor.
- [Lançamentos demorados em lote] → processamento em sequência, limite de tempo por chamada e gravação item a item, então uma interrupção não perde o que já foi feito.

## Migration Plan

1. Backup, depois gerar `CHAVE_CREDENCIAIS` e preencher os endereços no `.env`.
2. Subir a versão: a migração só acrescenta campos opcionais.
3. Preencher o cartão, conectar com o código recebido por e-mail e registrar um único apontamento antes de usar em lote.

Para voltar: subir a versão anterior; os campos novos são ignorados. Lançamentos já feitos no LiveOps permanecem lá.
