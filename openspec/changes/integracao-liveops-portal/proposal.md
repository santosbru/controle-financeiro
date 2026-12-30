# Proposal

## Why

Hoje cada apontamento é digitado duas vezes (aplicação e LiveOps) e depois conferido à mão no portal Orbit (Timeflow), onde a gerência aprova as horas que viram faturamento. A aplicação já tem os dados e os status desse ciclo: falta lançar no LiveOps e ler o resultado do portal.

## What Changes

- **Registrar no LiveOps:** botão em Apontamentos que lista os `Pendente` do mês, pede confirmação e lança os escolhidos. Lançado com sucesso vira `Lançado`; recusado vira `Com Erro` com o motivo.
- **Verificar no portal:** botão que consulta os `Lançado` do mês. Aprovado vira `OK`; reprovado ou com erro vira `Com Erro`; aguardando ou não encontrado continua `Lançado`.
- **Configurações:** cartão "Integração LiveOps e Portal" com e-mail único, senha LiveOps e senha Orbit (criptografadas), os dois ids do LiveOps e um botão Conectar por sistema.
- **Login com código:** os dois sistemas passaram a exigir um código enviado por e-mail (constatado em 29/12/2026). O administrador digita o código ao conectar, e a sessão fica salva, criptografada, até expirar.
- **Operação:** o servidor passa a precisar de saída HTTPS para os dois sistemas, e o `.env` ganha a chave de criptografia e os endereços.
- A mudança manual de status continua disponível.

A entrega tem duas etapas: Registrar primeiro, já com o login por código; Verificar depois de confirmar o login e um lançamento real no portal.

### Fora do escopo

- Aprovar horas, lançar direto no portal, ou editar e apagar lançamentos no LiveOps.
- Emissão da nota e envio ao portal de pagamento, que continuam manuais.
- Execução automática ou agendada; credenciais por usuário; ler o código de verificação do e-mail automaticamente ou contorná-lo.
- Hora extra e perfis diferentes de Abap: o Registrar lança sempre hora normal, perfil Abap.

## Capabilities

### New Capabilities

- `integracao-apontamentos`: lançamento dos apontamentos no LiveOps e conferência da aprovação no portal.

### Modified Capabilities

- `apontamentos`: o status também pode mudar pela integração, além da mudança manual.
- `configuracoes`: guarda as credenciais, os ids e as sessões da integração e conecta aos sistemas com código por e-mail.
- `operacao-deploy`: chave de criptografia, endereços e acesso de saída à internet.

## Impact

- **Código:** `financeiro/src/modulos/apontamentos`, `modulos/configuracoes`, novo `modulos/integracao`, telas de Apontamentos e Configurações.
- **Banco:** migração com novos campos em `Configuracao` e `Apontamento`.
- **Sistemas externos:** APIs do LiveOps e do portal, não oficiais e sujeitas a mudança sem aviso.
- **Deploy e documentos:** `.env.example`, `docker-compose.yml`, `arquitetura.md` (hoje diz "sem acesso externo à internet"), `regras_de_negocio.md`, guia de deploy e manual do usuário.
- **Dependências:** nenhuma nova.
