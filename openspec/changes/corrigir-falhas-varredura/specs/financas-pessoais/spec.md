# Spec Delta

## MODIFIED Requirements

### Requirement: Valores recorrentes
O sistema MUST permitir definir um compromisso recorrente sem fim para uma
linha, com valor e mês de início. O valor MUST preencher os meses a partir do
início, apenas os meses ainda vazios, e MUST continuar valendo enquanto o
compromisso estiver ativo. Alterar o valor MUST NOT mudar meses digitados pelo
usuário nem meses anteriores. Cada mês MUST continuar editável individualmente.

#### Scenario: Alterar valor padrão
- **WHEN** em junho o valor padrão de "Internet" muda de R$ 100,00 para R$ 120,00
- **THEN** os meses futuros vazios ou que vieram do compromisso passam a R$ 120,00, e os meses digitados pelo usuário continuam como estavam

#### Scenario: Início no mês escolhido
- **WHEN** o usuário cria uma recorrência de R$ 50,00 com início em agosto
- **THEN** agosto e os meses seguintes vazios recebem R$ 50,00, e julho e os meses anteriores não mudam

#### Scenario: Recorrência sem fim
- **WHEN** uma recorrência de R$ 14,00 está ativa desde março
- **THEN** os meses de março em diante continuam recebendo o valor enquanto a recorrência não for encerrada

#### Scenario: Recorrência atravessa os anos
- **WHEN** uma recorrência sem fim foi criada em dezembro de 2026 e o usuário consulta 2028 já em 2027 ou depois
- **THEN** os meses editáveis de 2028 aparecem com o valor da recorrência, exceto os que o usuário alterou ou apagou

### Requirement: Total da dívida
O sistema MUST mostrar, na sub-aba Recorrentes, o total contratado e as
parcelas restantes de cada linha parcelada, além do total geral. O total
contratado MUST somar os valores reais entre o início e o fim; as parcelas
restantes MUST excluir as pagas. O total geral MUST separar o compromisso
recorrente mensal da dívida parcelada restante, e MUST somar somente linhas de
despesa. Recorrências sem fim MUST NOT ser somadas como dívida finita.

#### Scenario: Total de uma linha parcelada
- **WHEN** a linha "TV ciiene" tem 8 parcelas de R$ 213,00 e nenhuma foi paga
- **THEN** o total contratado da linha mostra R$ 1.704,00

#### Scenario: Total geral separado
- **WHEN** existem recorrências sem fim e parcelamentos ativos
- **THEN** a sub-aba Recorrentes mostra o compromisso recorrente mensal e a dívida parcelada restante em linhas separadas

#### Scenario: Parcela paga não entra no restante
- **WHEN** uma parcela de R$ 261,00 já foi paga
- **THEN** ela não é somada à dívida parcelada restante

#### Scenario: Receitas não são dívida
- **WHEN** existem uma despesa recorrente de R$ 100,00, uma receita recorrente de R$ 2.000,00 e uma receita em 3 parcelas de R$ 500,00
- **THEN** o compromisso recorrente mensal mostra R$ 100,00 e a dívida parcelada restante mostra R$ 0,00
- **AND** as duas receitas continuam na lista de receitas de Recorrentes

## ADDED Requirements

### Requirement: Alcance da mudança de valor do compromisso
Ao mudar o valor de uma recorrência ou de um parcelamento, em despesas ou
receitas, o sistema MUST atualizar somente os meses posteriores ao mês corrente
que vieram do compromisso e não estão pagos. O mês corrente e os anteriores
MUST manter o valor que já tinham, mesmo quando não pagos.

#### Scenario: Reajuste não muda o mês corrente nem o anterior
- **WHEN** em março o valor de uma despesa recorrente iniciada em fevereiro muda de R$ 100,00 para R$ 120,00, sem nenhum mês pago
- **THEN** fevereiro e março continuam com R$ 100,00 e abril em diante passa a R$ 120,00

#### Scenario: Reajuste de receita
- **WHEN** em março o valor de uma receita recorrente iniciada em fevereiro muda de R$ 2.000,00 para R$ 2.200,00
- **THEN** fevereiro e março continuam com R$ 2.000,00 e abril em diante passa a R$ 2.200,00

#### Scenario: Reajuste de parcelamento
- **WHEN** em março o valor da parcela de um parcelamento de fevereiro a junho muda de R$ 100,00 para R$ 120,00
- **THEN** fevereiro e março continuam com R$ 100,00 e abril, maio e junho passam a R$ 120,00

#### Scenario: Mês futuro já pago
- **WHEN** em março o usuário já pagou abril e muda o valor do compromisso
- **THEN** abril mantém o valor pago e maio em diante recebe o novo valor

#### Scenario: Corrigir o mês corrente
- **WHEN** o usuário quer que o novo valor valha também para o mês corrente
- **THEN** ele altera o valor desse mês na sub-aba Do mês
