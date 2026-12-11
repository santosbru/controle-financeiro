# Spec Delta

## MODIFIED Requirements

### Requirement: Cadastro de apontamento

O sistema MUST permitir cadastrar um apontamento com número do chamado, data,
hora inicial, hora final e descrição livre. O número do chamado MUST ser
obrigatório e conter apenas dígitos, de 1 a 20 caracteres. O total MUST ser
calculado automaticamente (final − inicial) e armazenado em minutos inteiros.
Todo apontamento novo MUST começar com status `Pendente`.

#### Scenario: Cadastro válido

- **WHEN** o usuário cadastra em 10/03 um apontamento das 08:00 às 12:30 com o chamado `12345`
- **THEN** o sistema grava 270 minutos, exibe `4h30`, o chamado `12345` e o status `Pendente`

#### Scenario: Chamado obrigatório

- **WHEN** o usuário tenta cadastrar um apontamento sem informar o número do chamado
- **THEN** o sistema recusa o cadastro e informa que o número do chamado é obrigatório

#### Scenario: Chamado com formato inválido

- **WHEN** o usuário informa um chamado com letras, espaços internos, barras ou mais de 20 caracteres
- **THEN** o sistema recusa o cadastro e informa que o chamado deve conter apenas dígitos

## ADDED Requirements

### Requirement: Exibição do número do chamado

O sistema MUST exibir o número do chamado na lista de apontamentos do mês e no
formulário de edição. Enquanto o mês estiver aberto, a edição MUST permitir
alterar o número do chamado, aplicando as mesmas regras de formato e
obrigatoriedade do cadastro.

#### Scenario: Chamado visível na lista

- **WHEN** o usuário abre um mês com apontamentos cadastrados
- **THEN** cada linha mostra o número do chamado ao lado da descrição

#### Scenario: Alteração do chamado

- **WHEN** o usuário edita um apontamento de um mês aberto e troca o chamado para `98765`
- **THEN** a lista passa a exibir `98765` naquele apontamento

### Requirement: Chamados no resumo do fechamento

O resumo do fechamento MUST agrupar os apontamentos `OK` do mês por número de
chamado e apresentar, para cada chamado, a quantidade de apontamentos e o total
de horas. Apontamentos `Com Erro` MUST NOT entrar nesse agrupamento.

#### Scenario: Agrupamento por chamado

- **WHEN** março tem dois apontamentos `OK` no chamado `12345` somando 6h e um apontamento `OK` no chamado `67890` somando 2h
- **THEN** o resumo do fechamento mostra `12345` com 2 apontamentos e 6h e `67890` com 1 apontamento e 2h

#### Scenario: Chamado com erro fica fora

- **WHEN** um apontamento do chamado `999` está `Com Erro` e não há outro apontamento `OK` nesse chamado
- **THEN** o chamado `999` não aparece no resumo do fechamento
