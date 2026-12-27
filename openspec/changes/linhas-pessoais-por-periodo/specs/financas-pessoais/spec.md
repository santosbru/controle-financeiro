# Spec Delta

## ADDED Requirements

### Requirement: Linhas exibidas por período
As telas Mês e Anual MUST mostrar cada linha somente nos meses que lhe
pertencem: a avulsa, nos meses com valor; a recorrente, do início em diante; a
parcelada, do início ao fim. Um mês com valor MUST sempre mostrar a linha. A
partir do mês de encerramento, a linha MUST NOT aparecer. A linha Salário MUST
aparecer em todos os meses. A Anual MUST omitir linhas sem nenhum mês visível no
ano.

#### Scenario: Avulsa de janeiro
- **WHEN** a despesa avulsa "Presente" tem valor somente em janeiro e o usuário abre fevereiro
- **THEN** a linha não aparece em fevereiro e continua em janeiro

#### Scenario: Antes do início
- **WHEN** uma recorrência começa em março e o usuário abre fevereiro
- **THEN** a linha não aparece em fevereiro

#### Scenario: Mês do compromisso sem valor
- **WHEN** o usuário apaga o valor de abril de uma recorrência ativa
- **THEN** a linha continua em abril, sem valor, e pode ser preenchida de novo

#### Scenario: Valor fora do período
- **WHEN** uma linha parcelada de março a setembro tem um valor digitado em novembro
- **THEN** a linha aparece em novembro e não aparece em outubro

#### Scenario: Anual de outro ano
- **WHEN** uma linha avulsa só tem valores em 2027 e o usuário abre a Anual de 2028
- **THEN** a linha não aparece em 2028

#### Scenario: Totais preservados
- **WHEN** linhas deixam de aparecer por não pertencerem ao mês
- **THEN** totais, resultado e saldo acumulado permanecem iguais

### Requirement: Cadastro de linha avulsa no mês
Ao adicionar uma linha na sub-aba Do mês, o usuário MUST informar um valor maior
que zero, que MUST ser gravado somente no mês aberto. O sistema MUST recusar o
cadastro sem valor ou em mês fora da janela de edição, sem criar a linha.

#### Scenario: Adicionar despesa avulsa
- **WHEN** o usuário está em janeiro e adiciona "Presente" com valor R$ 80,00
- **THEN** janeiro mostra a despesa de R$ 80,00 e nenhum outro mês recebe valor

#### Scenario: Sem valor
- **WHEN** o usuário tenta adicionar uma linha sem valor ou com valor zero
- **THEN** o sistema recusa com uma mensagem e nenhuma linha é criada

#### Scenario: Mês bloqueado
- **WHEN** o cadastro é enviado para um mês fora da janela de edição
- **THEN** o sistema recusa e nenhuma linha é criada

### Requirement: Reaproveitamento de linha avulsa
Ao adicionar uma linha avulsa, o sistema MUST reaproveitar uma linha avulsa não
encerrada com o mesmo grupo, Tipo/Origem, Descrição e dia de vencimento que
ainda não tenha valor no mês aberto. Maiúsculas e minúsculas MUST ser tratadas
como iguais.

#### Scenario: Mesma despesa em outro mês
- **WHEN** "Farmácia" tem valor em janeiro e o usuário adiciona outra "Farmácia" idêntica em fevereiro
- **THEN** a Anual mostra uma única linha "Farmácia" com os valores de janeiro e fevereiro

#### Scenario: Duas no mesmo mês
- **WHEN** "Farmácia" já tem valor em janeiro e o usuário adiciona outra "Farmácia" em janeiro
- **THEN** o sistema cria uma segunda linha e o primeiro valor não muda

### Requirement: Linhas fora de uso
A sub-aba Recorrentes MUST mostrar, em uma lista separada chamada **Fora de
uso**, as linhas encerradas e as linhas sem compromisso e sem nenhum valor. O
usuário MUST poder configurar um compromisso ou excluir uma linha sem valor, e
reabrir uma linha encerrada. A lista MUST ficar recolhida ao abrir a tela e MUST
ser omitida quando estiver vazia.

#### Scenario: Avulsa que perdeu o único valor
- **WHEN** o usuário apaga o único valor de uma linha avulsa
- **THEN** ela sai do mês e aparece em Fora de uso, onde pode ser configurada ou excluída

#### Scenario: Linha encerrada
- **WHEN** o usuário encerra uma linha
- **THEN** ela aparece em Fora de uso com a ação Reabrir

### Requirement: Avulsa vira compromisso
O sistema MUST permitir transformar uma linha avulsa em recorrente ou parcelada
no menu Editar da sub-aba Do mês, informando valor, início e fim opcional. Os
valores já lançados MUST ser mantidos.

#### Scenario: Tornar recorrente
- **WHEN** a avulsa "Academia" tem R$ 90,00 em março e o usuário a torna recorrente com R$ 100,00 a partir de abril, sem fim
- **THEN** março continua com R$ 90,00, abril em diante recebe R$ 100,00 e a linha aparece entre os compromissos

## MODIFIED Requirements

### Requirement: Linhas de despesas e receitas personalizáveis
O sistema MUST permitir criar, editar, reordenar e excluir linhas nos grupos
de despesas e de receitas na tela Mês, cada uma com Tipo/Origem e Descrição
livres. Uma linha sem valores em meses bloqueados MUST poder ser excluída, com
confirmação. Uma linha com valores em meses bloqueados MUST NOT ser excluída;
ela MUST poder ser **encerrada a partir de um mês editável**, deixando de
aparecer desse mês em diante e mantendo os valores dos meses anteriores.

#### Scenario: Reordenar linhas
- **WHEN** o usuário move a linha "Aluguel" para o topo do grupo de despesas
- **THEN** a nova ordem é mantida em todos os acessos

#### Scenario: Excluir linha sem histórico bloqueado
- **WHEN** o usuário exclui uma linha que só tem valores no mês corrente e nos meses futuros
- **THEN** o sistema pede confirmação e, se confirmada, remove a linha e seus valores

#### Scenario: Encerrar linha com histórico
- **WHEN** em março o usuário quer remover a linha "Academia", que tem valores em janeiro
- **THEN** o sistema oferece encerrar a linha a partir de fevereiro ou março; ela some desse mês em diante e o valor de janeiro continua na planilha

#### Scenario: Reabrir linha encerrada
- **WHEN** o usuário reabre uma linha encerrada da lista Fora de uso, na sub-aba Recorrentes
- **THEN** a linha deixa de estar encerrada, sem compromisso, e volta a aparecer nos meses em que tem valor

#### Scenario: Fim do parcelamento não encerra a linha
- **WHEN** o parcelamento da linha "Celular" termina em setembro
- **THEN** a linha não é marcada como encerrada, o histórico das parcelas é mantido e ela deixa de aparecer a partir de outubro, exceto em mês com valor digitado

#### Scenario: Reordenar considera as linhas visíveis no mês
- **WHEN** o usuário move uma linha para cima no mês de março
- **THEN** ela passa para antes da linha que aparece logo acima em março, mesmo que existam entre elas linhas que não aparecem nesse mês

### Requirement: Sub-aba Recorrentes
A tela Mês MUST oferecer as sub-abas **Do mês** e **Recorrentes**. A sub-aba
Recorrentes MUST listar as despesas e as receitas em grupos separados, com
descrição, Tipo/Origem, valor, início, fim ou indicação de sem fim, e situação.
O usuário MUST poder criar, editar e encerrar compromissos recorrentes e
parcelados nessa sub-aba. A linha Salário MUST aparecer somente para leitura e
MUST NOT aceitar recorrência. Linhas avulsas MUST NOT aparecer entre os
compromissos.

#### Scenario: Abrir a sub-aba Recorrentes
- **WHEN** o usuário abre a tela Mês e escolhe a sub-aba Recorrentes
- **THEN** o sistema mostra os compromissos de despesas e de receitas separados por grupo

#### Scenario: Criar um compromisso recorrente
- **WHEN** o usuário cadastra "Spotify" com valor R$ 14,00, início em março e sem fim
- **THEN** o compromisso aparece em Recorrentes e passa a preencher os meses vazios a partir de março

#### Scenario: Criar um parcelamento
- **WHEN** o usuário cadastra "Celular" com valor R$ 261,00, início em março e fim em setembro
- **THEN** o compromisso aparece em Recorrentes e preenche somente os meses de março a setembro

#### Scenario: Linha Salário
- **WHEN** o usuário abre a sub-aba Recorrentes
- **THEN** a linha Salário aparece somente para leitura, sem ação de recorrência ou parcelamento

#### Scenario: Avulsa fora dos compromissos
- **WHEN** existe a despesa avulsa "Presente" com valor em janeiro
- **THEN** ela não aparece entre os compromissos da sub-aba Recorrentes
