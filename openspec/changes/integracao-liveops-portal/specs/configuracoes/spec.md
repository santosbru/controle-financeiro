# Spec Delta

## ADDED Requirements

### Requirement: Credenciais da integração
O sistema MUST permitir que o administrador guarde um único e-mail, usado no LiveOps e no portal, uma senha do LiveOps e uma senha Orbit. Deixar uma senha em branco ao salvar MUST manter a atual, e MUST ser possível remover cada senha.

#### Scenario: Trocar só uma senha
- **WHEN** o administrador preenche a senha Orbit, deixa a do LiveOps em branco e salva
- **THEN** só a senha Orbit muda

#### Scenario: Remover senha
- **WHEN** o administrador remove a senha do LiveOps
- **THEN** ela é apagada e o registro no LiveOps passa a informar que falta configuração

### Requirement: Proteção das senhas da integração
As senhas MUST ser guardadas criptografadas, com chave fora do banco. O mesmo vale para as sessões dos sistemas externos. O sistema MUST NOT devolver senhas ou sessões à tela, nem incluir senhas, sessões ou códigos de verificação em logs ou mensagens de erro.

#### Scenario: Reabrir Configurações
- **WHEN** o administrador abre Configurações com uma senha já salva
- **THEN** a tela indica que há senha salva, sem enviar o valor ao navegador

#### Scenario: Backup sem a chave
- **WHEN** alguém obtém um backup do banco sem a chave do `.env`
- **THEN** não consegue ler as senhas nem as sessões

### Requirement: Identificação no LiveOps
O sistema MUST guardar o id de usuário e o id de recurso técnico do LiveOps, números inteiros positivos editáveis pelo administrador, e MUST exigir os dois para registrar.

#### Scenario: Ids ausentes
- **WHEN** o administrador tenta registrar sem um dos ids
- **THEN** o sistema informa qual falta e não envia nada

### Requirement: Conexão com código de verificação
O sistema MUST permitir que o administrador conecte separadamente ao LiveOps e ao portal com as credenciais salvas. Quando o sistema externo exigir código de verificação, a tela MUST pedir o código recebido por e-mail e permitir solicitar outro. Conectar MUST NOT criar nem alterar apontamentos ou lançamentos. O resultado MUST diferenciar conectado, código exigido, código recusado, login recusado, acesso bloqueado e sistema inacessível.

#### Scenario: Conectar com código
- **WHEN** o administrador conecta ao LiveOps, o sistema exige o código e ele informa o código correto
- **THEN** o cartão mostra o LiveOps como conectado

#### Scenario: Conectar sem código
- **WHEN** o sistema externo aceita o login sem exigir código
- **THEN** a conexão é concluída sem pedir o código

#### Scenario: Código incorreto
- **WHEN** o administrador informa um código incorreto
- **THEN** o sistema informa a recusa e permite tentar de novo ou pedir outro código

#### Scenario: Prazo do código esgotado
- **WHEN** o prazo para informar o código termina
- **THEN** o sistema informa que é preciso conectar de novo

#### Scenario: Acesso bloqueado
- **WHEN** o sistema externo bloqueia o acesso por excesso de tentativas
- **THEN** o sistema informa o bloqueio e não tenta de novo sozinho

### Requirement: Sessão da integração
O sistema MUST guardar a sessão de cada sistema externo até ela expirar, para não pedir um código a cada operação, e MUST mostrar se cada um está conectado e, quando conhecida, a validade. O administrador MUST poder desconectar. Trocar o e-mail, ou trocar ou remover a senha de um sistema, MUST encerrar a sessão correspondente.

#### Scenario: Reutilizar a sessão
- **WHEN** o administrador conectou ao LiveOps e registra apontamentos duas vezes com a sessão válida
- **THEN** nenhum código novo é pedido

#### Scenario: Reiniciar a aplicação
- **WHEN** a aplicação reinicia com uma sessão ainda válida
- **THEN** o sistema continua conectado

#### Scenario: Desconectar
- **WHEN** o administrador desconecta o portal
- **THEN** a sessão do portal é apagada e a do LiveOps não muda

#### Scenario: Trocar a senha
- **WHEN** o administrador salva uma nova senha do LiveOps
- **THEN** a sessão do LiveOps é encerrada e o cartão o mostra como desconectado
