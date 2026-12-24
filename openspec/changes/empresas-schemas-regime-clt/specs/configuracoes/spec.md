# Spec Delta

## ADDED Requirements

### Requirement: Campos conforme o regime
Configurações MUST oferecer a escolha entre PJ e CLT como opções exclusivas. Com PJ, MUST mostrar o valor/hora; com CLT, MUST mostrar o salário mensal líquido no lugar dele. Trocar o regime MUST NOT apagar o valor/hora salvo.

#### Scenario: Escolher CLT
- **WHEN** o administrador seleciona CLT
- **THEN** a tela mostra o salário mensal e o mês de início, e oculta o valor da hora

#### Scenario: Voltar para PJ
- **WHEN** o administrador volta para PJ
- **THEN** o último valor/hora salvo reaparece

### Requirement: Configurações por empresa
Valor/hora, regime, salário, dia padrão de vencimento e credenciais de integração MUST pertencer a cada empresa.

#### Scenario: Alteração em uma empresa
- **WHEN** o administrador de uma empresa altera o dia padrão de vencimento
- **THEN** as outras empresas mantêm o próprio dia
