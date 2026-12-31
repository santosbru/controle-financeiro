# Spec Delta

## ADDED Requirements

### Requirement: Ambiente da integração
A chave de criptografia das senhas e sessões e os endereços do LiveOps e do portal MUST vir do `.env`. Os endereços MUST usar HTTPS. Sem essas variáveis, ou sem acesso à internet, a aplicação MUST iniciar e funcionar normalmente, exceto pela integração.

#### Scenario: Integração não configurada
- **WHEN** a aplicação inicia sem a chave de criptografia
- **THEN** os módulos funcionam e o cartão da integração informa que falta a chave

#### Scenario: Servidor sem internet
- **WHEN** o servidor está sem internet e o administrador tenta registrar
- **THEN** o sistema informa que o LiveOps está inacessível e o restante da aplicação continua funcionando

#### Scenario: Chave trocada ou perdida
- **WHEN** a chave do `.env` é diferente da usada para gravar as senhas
- **THEN** o sistema pede que as senhas sejam informadas de novo e que os sistemas sejam conectados outra vez
