# Design

## Context

Motivação em `proposal.md`. O que condiciona o desenho:

- Server Actions passam por `acao(req, fn)`, que aceita `"admin"` e converte `ErroNegocio` em mensagem. `Configuracao` é uma linha única (`id = 1`) e a tela já é só de administrador.
- `fecharMes` recusa meses com `Pendente` ou `Lançado`; `Com Erro` não bloqueia. O app não aceita horários sobrepostos no mesmo dia.
- O app roda em Docker na rede local, por HTTP, e hoje não chama nenhum serviço externo.

### API do LiveOps (de um script que já lançou horas)

| Uso | Chamada |
|---|---|
| Login | `POST /v2/auth`, form: `grant_type=password`, `username`, `password`, `language=br`, `loginType=2`. Devolve `access_token` (cerca de 8h) e `userName` |
| Achar chamado | `POST /v2/orbit/ticket/listwithcount` (`TicketExternalIds`), depois `GET /v2/orbit/ticket/{TicketId}` |
| Alocação | `GET /v2/orbit/resourceAllocation/technicalResource/{idUsuario}/project/{ProjectId}`; `null` = não alocado |
| Horas lançadas | `POST /v2/orbit/report/ticketEntryHours` com `TechnicalResourceId` = id de recurso técnico. Campos: `TicketEntryDateAllocation`, `ExternalTicketId`, `SpentHour`, `HourType` |
| Lançar | `POST /v2/orbit/ticket/{TicketId}/entry`, multipart, campo `newTicketEntryJson` |

No lançamento: `ticketEntryHourMode: 2`, `hourType: 0` (HN), `hourProfile: 2` (Abap), `isPrivate: true`, descrição com HTML escapado, faixa em `morningStartHour`/`morningEndHour` e as demais faixas nulas. A hora local vai escrita como UTC (`T08:00:00.000Z`). `TicketStatusId = 8` é finalizado; `EnablePreviousDate` libera mês anterior. O User-Agent padrão de bibliotecas pode levar 403, então o cliente envia um próprio e genérico.

### API do portal (levantada na tela em 21/12/2026)

Base `https://api.orbitspot.com/officeservice/api/time-sheet`:

- `month-summary?release_date_start&release_date_end`: testada, resposta vazia nos meses vistos.
- `release-by-day`: usada pela tela para os lançamentos de um dia. O código da tela cita `contract_code`, `start_at`, `end_at`, `status` e `time_sheet_approval`; não foi vista uma resposta real.
- Status no código: `APPROVED`, `DISAPPROVED`, `WAITING_APPROVAL`, `PROCESSING`, `ERROR_BUDGET_HOUR`, `ERROR_COST_VALUE`, `ERROR_IN_APPROVAL`.
- Não foi encontrado número de chamado.
- O login devolve um token ou uma `mfa_session` (código por e-mail). A rota e os cabeçalhos exatos ainda precisam ser confirmados.

## Goals / Non-Goals

**Goals:** nunca duplicar horas, nem com queda no meio do envio; `OK` só com aprovação explícita; clientes externos isolados e testáveis sem rede.

**Non-Goals:** fila ou tarefa em segundo plano; reavaliar apontamentos já `OK`; contornar o código de verificação.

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

### 6. Senhas com AES-256-GCM
`node:crypto`, IV aleatório por gravação e nome do campo como dado autenticado. A chave é `CHAVE_CREDENCIAIS` (32 bytes em base64). O hash usado no login do app não serve, porque é preciso recuperar a senha original. Alternativa descartada: senhas no `.env`, porque o usuário quer trocá-las pela tela. Tokens ficam só na memória, durante a operação. Erros externos são convertidos antes de chegar ao `console.error`, sem corpo de requisição nem cabeçalhos.

### 7. Endereços no `.env`
`LIVEOPS_API_URL` (sem padrão) e `PORTAL_API_URL` (padrão `https://api.orbitspot.com`). Fora da tela para que ela não possa mandar as senhas a outro endereço. Só HTTPS, sem seguir redirecionamento para outro host.

### 8. Ids do LiveOps digitados
O script antigo exigia os dois ids na configuração e não há evidência de que o login os devolva. Ficam como campos no cartão.

### 9. Lista de confirmação própria
`FormAcao` só tem `window.confirm`. A lista abre na própria página, com caixas de seleção e um botão "Lançar selecionados". Os feriados nacionais são calculados no app; estaduais e municipais ficam por conta do usuário.

## Risks / Trade-offs

- [API não oficial muda] → Zod, mensagens claras e status manual sempre disponível.
- [Portal exige código por e-mail] → o teste de conexão mostra isso; Verificar fica indisponível e a conferência continua manual.
- [Horário chega diferente ao portal] → confirmado com um lançamento real antes de escrever o Verificar; se for diferente, a change é revista.
- [Aprovação estornada depois do `OK`] → não detectada; conferir no portal antes de fechar o mês.
- [Apontamento editado depois de lançado] → o LiveOps não é atualizado; o Verificar não encontra o horário e avisa.
- [Senha trafega em HTTP na rede local ao salvar] → mesmo risco do login atual; o guia recomenda salvar pelo próprio servidor.
- [Lançamentos demorados em lote] → processamento em sequência, limite de tempo por chamada e gravação item a item, então uma interrupção não perde o que já foi feito.

## Migration Plan

1. Backup, depois gerar `CHAVE_CREDENCIAIS` e preencher os endereços no `.env`.
2. Subir a versão: a migração só acrescenta campos opcionais.
3. Preencher o cartão, testar as conexões e registrar um único apontamento antes de usar em lote.

Para voltar: subir a versão anterior; os campos novos são ignorados. Lançamentos já feitos no LiveOps permanecem lá.
