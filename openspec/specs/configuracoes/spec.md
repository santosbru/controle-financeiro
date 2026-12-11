# configuracoes Specification

## Purpose

Reúne os parâmetros globais que mudam o comportamento dos módulos: valor
atual da hora dos apontamentos e dia padrão de vencimento das despesas
pessoais.

## Requirements

### Requirement: Valor atual da hora
O sistema MUST guardar um único valor/hora atual, editável em
Configurações, com duas casas decimais e maior que zero. Alterar o valor
MUST afetar apenas fechamentos feitos depois da alteração.

#### Scenario: Alterar valor/hora
- **WHEN** o usuário altera o valor/hora de R$ 100,00 para R$ 110,00
- **THEN** o próximo fechamento usa R$ 110,00 e os faturamentos já gerados continuam com o valor que tinham

#### Scenario: Valor inválido
- **WHEN** o usuário informa valor/hora igual a zero ou negativo
- **THEN** o sistema recusa o valor

### Requirement: Dia padrão de vencimento das despesas pessoais
O sistema MUST guardar um dia padrão de vencimento (1 a 31) usado pelas
despesas pessoais que não têm dia próprio.

#### Scenario: Dia fora do intervalo
- **WHEN** o usuário informa dia de vencimento 0 ou 32
- **THEN** o sistema recusa o valor
