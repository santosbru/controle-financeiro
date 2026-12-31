## MODIFIED Requirements

### Requirement: Percentual das despesas
O sistema MUST mostrar, para cada despesa, o percentual que ela representa no
total de despesas do mês selecionado. Na tela Mês, o mês selecionado é o mês em
edição. Na tela Anual, o usuário MUST poder escolher um mês de referência pelo
cabeçalho da tabela e o percentual MUST ser recalculado para esse mês sem
alterar os valores. Na tabela da Anual, o percentual MUST aparecer junto do nome
da despesa.

#### Scenario: Cálculo do percentual
- **WHEN** as despesas do mês somam R$ 6.000,00 e uma despesa é R$ 240,00
- **THEN** o percentual exibido para essa despesa é 4%

#### Scenario: Mês de referência na Anual
- **WHEN** o usuário clica em março no cabeçalho da tela Anual
- **THEN** o percentual abaixo do nome de cada despesa usa o total de despesas de março e muda ao escolher outro mês

#### Scenario: Trocar de ano mantém o mês de referência
- **WHEN** o usuário está em março de 2026 e troca a Anual para 2027
- **THEN** a tela continua usando março como mês de referência, quando ele existir

## ADDED Requirements

### Requirement: Apresentação da tabela Anual
A tabela da tela Anual MUST indicar a moeda uma única vez, no cabeçalho, e MUST
mostrar valores zerados ou ausentes como um traço discreto. O total de cada
grupo MUST aparecer na linha do próprio grupo. O mês de referência MUST ficar
destacado em todas as linhas, e a linha sob o ponteiro MUST ser destacada.

#### Scenario: Meses sem valor
- **WHEN** um mês não tem despesas nem receitas
- **THEN** as células e os totais desse mês mostram um traço discreto em vez de "R$ 0,00"

#### Scenario: Monitor Full HD
- **WHEN** o usuário abre a Anual em uma janela de 1920px de largura
- **THEN** os 12 meses e o total do ano aparecem sem rolagem lateral

### Requirement: Total do ano na Anual
A tabela da tela Anual MUST mostrar uma coluna **Total do ano** com a soma de
janeiro a dezembro de cada linha, do total de despesas, do total de receitas e
do resultado. O saldo acumulado MUST NOT ter total do ano.

#### Scenario: Soma da linha
- **WHEN** uma despesa tem R$ 300,00 em janeiro e R$ 200,00 em março
- **THEN** o Total do ano dessa despesa é R$ 500,00

#### Scenario: Saldo acumulado
- **WHEN** o usuário olha a linha do saldo acumulado
- **THEN** a coluna Total do ano fica vazia
