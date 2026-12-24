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
As senhas MUST ser guardadas criptografadas, com chave fora do banco. O sistema MUST NOT devolver as senhas à tela nem incluí-las em logs ou mensagens de erro.

#### Scenario: Reabrir Configurações
- **WHEN** o administrador abre Configurações com uma senha já salva
- **THEN** a tela indica que há senha salva, sem enviar o valor ao navegador

#### Scenario: Backup sem a chave
- **WHEN** alguém obtém um backup do banco sem a chave do `.env`
- **THEN** não consegue ler as senhas

### Requirement: Identificação no LiveOps
O sistema MUST guardar o id de usuário e o id de recurso técnico do LiveOps, números inteiros positivos editáveis pelo administrador, e MUST exigir os dois para registrar.

#### Scenario: Ids ausentes
- **WHEN** o administrador tenta registrar sem um dos ids
- **THEN** o sistema informa qual falta e não envia nada

### Requirement: Teste de conexão
O sistema MUST oferecer um teste de login separado para o LiveOps e para o portal, com as credenciais salvas, sem criar nem alterar dados neles. O resultado MUST diferenciar sucesso, login recusado, código de verificação exigido e sistema inacessível.

#### Scenario: Login válido
- **WHEN** o administrador testa o LiveOps com credenciais corretas
- **THEN** o sistema informa que a conexão funcionou

#### Scenario: Portal pede código
- **WHEN** o administrador testa o portal e ele exige código de verificação
- **THEN** o sistema informa que a conta exige código e que a verificação automática não vai funcionar
