# Spec Delta

## Purpose

Lança os apontamentos no LiveOps e confere no portal a aprovação da gerência, atualizando o status na aplicação sem duplicar horas.

## ADDED Requirements

### Requirement: Acesso às operações da integração
O sistema MUST permitir registrar no LiveOps e verificar no portal somente a administradores, porque as operações usam a conta única configurada.

#### Scenario: Usuário sem perfil de administrador
- **WHEN** um usuário com acesso a Apontamentos, mas que não é administrador, abre a tela
- **THEN** os botões de registrar e verificar não aparecem
- **AND** uma chamada direta a essas operações é recusada

### Requirement: Confirmação antes de registrar
O sistema MUST mostrar os apontamentos `Pendente` do mês (data, horário, duração, chamado e descrição) e MUST lançar somente os que o administrador selecionar e confirmar. Apontamentos em fim de semana ou feriado nacional MUST vir desmarcados, com aviso de que seriam lançados como hora normal.

#### Scenario: Confirmar parte da lista
- **WHEN** há três apontamentos `Pendente` e o administrador confirma dois
- **THEN** o sistema lança só os dois e o terceiro continua `Pendente`

#### Scenario: Cancelar
- **WHEN** o administrador abre a lista e não confirma
- **THEN** nada é lançado e nenhum status muda

#### Scenario: Apontamento no sábado
- **WHEN** a lista tem um apontamento de sábado
- **THEN** ele vem desmarcado e com o aviso de hora normal em dia não útil

### Requirement: Conteúdo do lançamento
Cada apontamento MUST gerar um lançamento no chamado informado, com a mesma data, hora inicial, hora final e descrição, como mensagem privada, hora normal e perfil Abap.

#### Scenario: Lançamento aceito
- **WHEN** o LiveOps aceita o apontamento de 10/03, das 08:00 às 12:00, no chamado `12345`
- **THEN** o chamado `12345` recebe 4 horas nessa data e horário
- **AND** o apontamento fica `Lançado` com a data e hora do envio

### Requirement: Conferências antes do envio
O sistema MUST NOT enviar o apontamento se o chamado não existir ou estiver finalizado, se a conta não estiver alocada no contrato, se a data for de outro mês e o chamado não permitir, ou se o fim for `24:00`. Nesses casos, ele MUST continuar `Pendente` e mostrar o motivo.

#### Scenario: Conta não alocada
- **WHEN** a conta não está alocada no contrato do chamado
- **THEN** nada é enviado e o apontamento continua `Pendente` com o aviso de falta de alocação

#### Scenario: Término à meia-noite
- **WHEN** o apontamento termina às `24:00`
- **THEN** nada é enviado e o aviso orienta a lançar manualmente

#### Scenario: Um item com problema não impede os outros
- **WHEN** um dos apontamentos confirmados falha na conferência
- **THEN** os demais são processados e o resumo informa quantos foram lançados, recusados e não enviados

### Requirement: Proteção contra lançamento duplicado
O sistema MUST lançar somente apontamentos `Pendente` e MUST NOT enviar o mesmo apontamento duas vezes, mesmo com cliques repetidos ou simultâneos. Se o LiveOps já tiver, no mesmo dia e chamado, mais horas do que as conhecidas como lançadas na aplicação, o sistema MUST NOT enviar e MUST avisar.

#### Scenario: Dois cliques simultâneos
- **WHEN** duas confirmações do mesmo apontamento chegam ao mesmo tempo
- **THEN** o LiveOps recebe um único lançamento

#### Scenario: Horas já lançadas fora da aplicação
- **WHEN** o LiveOps já tem 4 horas em 10/03 no chamado `12345` e a aplicação não tem nada lançado nesse dia e chamado
- **THEN** o apontamento de 10/03 nesse chamado não é enviado, continua `Pendente` e mostra o aviso de possível duplicidade

### Requirement: Recusa e resultado incerto
Quando o LiveOps recusar o lançamento, o apontamento MUST ficar `Com Erro` com o motivo recebido. Quando o envio for feito e o resultado não puder ser confirmado, ele MUST ficar `Lançado` com aviso de envio não confirmado e MUST NOT ser reenviado automaticamente.

#### Scenario: LiveOps recusa
- **WHEN** o LiveOps responde que o lançamento é inválido
- **THEN** o apontamento fica `Com Erro` com a mensagem do LiveOps

#### Scenario: Conexão cai durante o envio
- **WHEN** o envio não recebe resposta
- **THEN** o apontamento fica `Lançado` com o aviso para conferir no LiveOps

### Requirement: Verificação da aprovação no portal
O sistema MUST consultar no portal os apontamentos `Lançado` do mês, comparando data, hora inicial e hora final. O apontamento MUST virar `OK` somente quando o portal indicar aprovação. Reprovação ou erro MUST virar `Com Erro`, com o motivo quando o portal informar.

#### Scenario: Aprovado pela gerência
- **WHEN** o portal mostra o lançamento como aprovado
- **THEN** o apontamento passa para `OK`

#### Scenario: Aguardando aprovação
- **WHEN** o portal mostra o lançamento como aguardando aprovação ou em processamento
- **THEN** o apontamento continua `Lançado`

#### Scenario: Reprovado
- **WHEN** o portal mostra o lançamento como reprovado, com um motivo
- **THEN** o apontamento passa para `Com Erro` com esse motivo

#### Scenario: Erro no portal
- **WHEN** o portal mostra o lançamento com erro
- **THEN** o apontamento passa para `Com Erro` com a descrição do erro

### Requirement: Lançamento sem correspondência segura
Quando o portal não tiver o lançamento, tiver mais de um com a mesma data e horário, mostrar nesse horário o número de outro chamado, ou devolver status desconhecido, o apontamento MUST continuar `Lançado` e mostrar um aviso.

#### Scenario: Ainda não chegou ao portal
- **WHEN** não há no portal lançamento com a data e o horário do apontamento
- **THEN** ele continua `Lançado` com o aviso de não encontrado no portal

#### Scenario: Horário em outro chamado
- **WHEN** o portal mostra, na data e no horário do apontamento, um lançamento aprovado de outro chamado
- **THEN** o apontamento continua `Lançado` com aviso, sem virar `OK`

#### Scenario: Status desconhecido
- **WHEN** o portal devolve um status que a aplicação não conhece
- **THEN** o apontamento continua `Lançado` com aviso, sem virar `OK`

### Requirement: Falha de acesso aos sistemas externos
Se faltar configuração, não houver sessão válida ou o sistema estiver fora do ar antes da operação, o sistema MUST informar a causa e MUST NOT mudar o status de nenhum apontamento. Na verificação, se o portal ficar fora do ar no meio, o sistema MUST parar e manter `Lançado` o que falta; uma falha restrita à consulta de um dia MUST NOT impedir a dos demais.

#### Scenario: Sem sessão válida
- **WHEN** o administrador tenta registrar ou verificar sem estar conectado, ou com a sessão expirada
- **THEN** o sistema orienta a conectar em Configurações, não inicia login sozinho e nenhum status muda

#### Scenario: Portal cai no meio da verificação
- **WHEN** o portal responde ao primeiro dia e fica fora do ar no segundo
- **THEN** o primeiro dia mantém o resultado, os demais continuam `Lançado` e o resumo informa quantos não foram verificados

#### Scenario: Falha em um só dia da verificação
- **WHEN** o portal recusa ou responde de forma inesperada à consulta de um dia, mas responde aos demais
- **THEN** os apontamentos desse dia ficam como estavam, os outros são verificados e o resumo informa a falha

### Requirement: Sessão expirada durante a operação
Se o sistema externo recusar a sessão durante a operação, o sistema MUST interromper o lote e pedir nova conexão. Os apontamentos já processados MUST manter o resultado. Os que não foram lançados, inclusive o que teve o envio recusado por falta de sessão, MUST ficar `Pendente`; os ainda não verificados MUST ficar `Lançado`.

#### Scenario: Sessão expira no meio do registro
- **WHEN** o administrador registra três apontamentos e a sessão expira depois do primeiro
- **THEN** o primeiro fica `Lançado` e os outros dois ficam `Pendente` com o aviso para conectar de novo

#### Scenario: Sessão recusada no envio
- **WHEN** o LiveOps recusa o próprio envio por sessão expirada
- **THEN** o apontamento volta para `Pendente`, e não para `Com Erro`

### Requirement: Integração respeita o mês fechado
Com o mês fechado, o sistema MUST recusar registrar e verificar apontamentos desse mês.

#### Scenario: Mês fechado
- **WHEN** março está fechado e o administrador tenta registrar ou verificar março
- **THEN** o sistema recusa, não envia nada e não muda nenhum status
