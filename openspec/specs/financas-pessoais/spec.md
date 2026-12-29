# financas-pessoais Specification

## Purpose

Substitui a planilha Excel pessoal por uma planilha anual compartilhada,
com despesas, receitas, percentuais, status de pagamento, resultado
mensal e saldo acumulado, recebendo automaticamente os pagamentos da PJ.

## Requirements

### Requirement: Planilha anual compartilhada
O sistema MUST manter uma única base pessoal, compartilhada por todos os
usuários com acesso ao módulo, com uma visão por ano e colunas de janeiro a
dezembro. A tela Anual MUST mostrar o grupo de despesas, o total de despesas,
o grupo de receitas abaixo das despesas, o total de receitas, o resultado
mensal e o saldo acumulado. A tela Anual MUST ser somente leitura.

#### Scenario: Dois usuários veem os mesmos dados
- **WHEN** um usuário altera um valor na tela Mês de 2027
- **THEN** outro usuário com acesso ao módulo vê o mesmo valor alterado na Anual e no Mês

#### Scenario: Trocar de ano
- **WHEN** o usuário seleciona o ano de 2026
- **THEN** o sistema mostra a visão anual de 2026 com seus valores

#### Scenario: Anual somente leitura
- **WHEN** o usuário abre a tela Anual
- **THEN** a tela mostra os valores do ano sem campos de edição, sem menu de linha e sem formulário de nova linha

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

### Requirement: Janela de edição da planilha
O sistema MUST permitir alterar valores e status de pagamento somente no mês
corrente, no mês imediatamente anterior e nos meses futuros. Meses mais antigos
MUST ficar somente para leitura. A janela MUST atravessar a virada de ano. A
tela Anual MUST NOT permitir alteração de valores ou de status.

#### Scenario: Em março
- **WHEN** o mês corrente é março
- **THEN** o usuário pode editar fevereiro, março e os meses seguintes na tela Mês, e janeiro está bloqueado

#### Scenario: Em janeiro
- **WHEN** o mês corrente é janeiro de 2028
- **THEN** o usuário ainda pode editar dezembro de 2027 na tela Mês

#### Scenario: Em fevereiro
- **WHEN** o mês corrente é fevereiro de 2028
- **THEN** dezembro de 2027 está bloqueado

#### Scenario: Status de pagamento em mês bloqueado
- **WHEN** em março o usuário tenta marcar como paga uma despesa de janeiro na tela Mês
- **THEN** o sistema recusa a alteração

#### Scenario: Anual não edita
- **WHEN** o usuário abre a tela Anual em qualquer mês
- **THEN** a tela não oferece campos, botões ou menus que alterem valores ou status

### Requirement: Valores mensais
O sistema MUST permitir preencher e editar, na tela Mês, o valor de cada linha
em cada mês dentro da janela de edição.

#### Scenario: Preencher valor
- **WHEN** o usuário informa R$ 1.200,00 na linha "Aluguel" em maio, com maio dentro da janela de edição
- **THEN** os totais, o resultado e o saldo acumulado de maio em diante são recalculados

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

### Requirement: Status de pagamento por mês
Cada despesa MUST ter um status de pagamento independente em cada mês:
`Pago` ou `Pendente`, com `Vencido` calculado para pendentes com vencimento
ultrapassado. O usuário MUST poder marcar a ocorrência como paga na tela Mês e
o sistema MUST registrar a data do pagamento. O status MUST aparecer na tela
Mês junto ao valor e na Anual somente para leitura, e MUST NOT alterar os
totais.

#### Scenario: Meses independentes
- **WHEN** a despesa "Aluguel" está paga em janeiro
- **THEN** fevereiro continua `Pendente` até ser marcado

#### Scenario: Pendente não sai do total
- **WHEN** uma despesa de maio está `Pendente`
- **THEN** o valor dela continua no total de despesas de maio

#### Scenario: Despesa vencida
- **WHEN** hoje passou do vencimento de uma despesa `Pendente`
- **THEN** a célula aparece destacada como vencida

#### Scenario: Status na Anual
- **WHEN** o usuário abre a tela Anual
- **THEN** o status de cada despesa aparece como indicador de leitura, sem permitir marcar ou desmarcar o pagamento

### Requirement: Dia de vencimento
Cada despesa MUST poder ter seu próprio dia de vencimento. Sem dia próprio
(vazio ou zero), MUST valer o dia padrão das Configurações. Quando o dia não
existir no mês, MUST ser usado o último dia do mês.

#### Scenario: Dia 31 em abril
- **WHEN** uma despesa vence no dia 31 e o mês é abril
- **THEN** o vencimento de abril é 30/04

### Requirement: Linha Salário recebe os pagamentos da PJ
O sistema MUST manter no grupo de receitas uma linha Salário, criada e
protegida pelo sistema. A célula de cada mês MUST mostrar a soma das
transferências da PJ (principal ou caixinha) com data naquele mês. A linha
Salário MUST NOT ser excluída, renomeada, editada manualmente nem ter valor
recorrente. Correções MUST ser feitas na transferência em Finanças PJ. Um
ajuste sobre uma transferência de mês anterior MUST entrar na linha Salário
do mês do ajuste. A soma vinda da PJ MUST valer também em meses fora da
janela de edição, pois a PJ só altera o mês corrente.

#### Scenario: Duas transferências no mês
- **WHEN** a PJ transfere R$ 4.000,00 em 16/04 e R$ 1.000,00 em 25/04 para o pessoal
- **THEN** a célula de abril da linha Salário mostra R$ 5.000,00

#### Scenario: Tentativa de edição manual
- **WHEN** o usuário tenta digitar um valor na linha Salário
- **THEN** o sistema não permite e indica que o valor vem de Finanças PJ

### Requirement: Resultado e saldo acumulado
O sistema MUST calcular, por mês, total de despesas, total de receitas,
resultado (receitas − despesas) e saldo acumulado (saldo do mês anterior +
resultado do mês). O saldo acumulado MUST começar em zero no primeiro ano de
uso, e o saldo de dezembro MUST ser levado automaticamente para janeiro do
ano seguinte.

#### Scenario: Virada de ano
- **WHEN** o saldo acumulado de dezembro de 2027 é R$ 3.500,00
- **THEN** janeiro de 2028 começa com saldo anterior de R$ 3.500,00

#### Scenario: Primeiro ano
- **WHEN** a planilha é usada pela primeira vez
- **THEN** o saldo anterior do primeiro mês é R$ 0,00

### Requirement: Painel de Finanças pessoais
O sistema MUST mostrar um Painel do mês corrente com os totais de despesas,
receitas, resultado e saldo acumulado (projeção). O Painel MUST exibir um único
cartão Guardado nas Contas com o total e cada Conta ativa com seu saldo. O
Painel MUST listar as despesas vencidas ou que vencem em até 5 dias e o resumo
de despesas pagas e pendentes do mês.

#### Scenario: Resumo do mês corrente
- **WHEN** o usuário abre o Painel em março, com R$ 1.470,00 de despesas e R$ 5.000,00 de receitas
- **THEN** o Painel mostra esses totais, o resultado de R$ 3.530,00 e o saldo acumulado de março

#### Scenario: Total das Contas separado do saldo acumulado
- **WHEN** o usuário tem R$ 600,00 guardados em Contas pessoais
- **THEN** o Painel mostra R$ 600,00 como total nas Contas, sem somar esse valor ao saldo acumulado

#### Scenario: Resumo de Contas em um cartão
- **WHEN** o usuário tem duas Contas ativas com saldos de R$ 200,00 e R$ 400,00
- **THEN** o cartão Guardado nas Contas mostra o total de R$ 600,00 e cada Conta com seu saldo

#### Scenario: Despesa perto do vencimento
- **WHEN** uma despesa do mês está pendente e vence em até 5 dias
- **THEN** ela aparece na lista de alertas do Painel com descrição e vencimento

### Requirement: Despesas do mês
O sistema MUST mostrar, na tela Mês, as despesas e as receitas de um mês
selecionado, com descrição, Tipo/Origem, valor, vencimento e status das
despesas. O usuário MUST poder editar o valor, marcar o pagamento e gerenciar
as linhas. A tela MUST mostrar os totais, o resultado e o saldo do mês. Meses
fora da janela de edição MUST ficar somente para leitura.

#### Scenario: Lista do mês
- **WHEN** o usuário abre a tela Mês em março
- **THEN** o sistema lista as despesas e as receitas com valor em março, com os dados de cada linha

#### Scenario: Receitas no Mês
- **WHEN** o usuário abre a tela Mês e existem receitas em março
- **THEN** as receitas aparecem no grupo de receitas, abaixo das despesas, com valor e sem status de pagamento

#### Scenario: Marcar pagamento
- **WHEN** o usuário marca como paga uma despesa pendente de março
- **THEN** o status passa a `Pago` e a data do pagamento é registrada

#### Scenario: Editar valor do mês
- **WHEN** o usuário altera o valor de uma despesa ou receita em março
- **THEN** o novo valor é salvo e os totais do mês são recalculados

#### Scenario: Gerenciar linhas no Mês
- **WHEN** o usuário cria, edita, reordena, encerra ou exclui uma linha na tela Mês
- **THEN** a alteração é aplicada à planilha compartilhada e refletida na Anual

#### Scenario: Mês bloqueado
- **WHEN** o usuário abre um mês anterior à janela de edição
- **THEN** a lista aparece sem ações de pagamento ou edição de valor

### Requirement: Contas pessoais
O sistema MUST permitir criar Contas pessoais com nome e descrição, cada uma com
saldo calculado pelas suas movimentações e histórico próprio. O usuário MUST
poder Guardar e Resgatar valores, informando data, valor e descrição opcional.
O saldo de uma Conta MUST NOT ficar negativo; qualquer operação que o deixaria
negativo MUST ser recusada. As Contas pessoais MUST ser compartilhadas por todos
os usuários com acesso a Finanças pessoais.

#### Scenario: Guardar dinheiro
- **WHEN** o usuário guarda R$ 500,00 na Conta "Reserva de emergência" em 10/03
- **THEN** o saldo da Conta aumenta R$ 500,00 e a movimentação aparece no histórico

#### Scenario: Resgatar acima do saldo
- **WHEN** a Conta tem R$ 200,00 e o usuário tenta resgatar R$ 300,00
- **THEN** o sistema recusa a operação e o saldo continua R$ 200,00

#### Scenario: Histórico da Conta
- **WHEN** o usuário expande o histórico de uma Conta
- **THEN** o sistema mostra data, tipo, valor e descrição de cada movimentação

### Requirement: Correção de movimentações das Contas
O sistema MUST permitir editar e excluir as movimentações de uma Conta pessoal.
Após qualquer edição ou exclusão, o sistema MUST recalcular o saldo da Conta e
recusar a operação que deixaria o saldo negativo.

#### Scenario: Corrigir um valor guardado
- **WHEN** o usuário diminui um Guardar de R$ 500,00 para R$ 300,00
- **THEN** o saldo da Conta diminui R$ 200,00 e a movimentação fica com o novo valor

#### Scenario: Exclusão que deixaria saldo negativo
- **WHEN** a Conta tem R$ 100,00 e o usuário tenta excluir o único Guardar de R$ 100,00 que sustenta um Resgatar de R$ 80,00
- **THEN** o sistema recusa a exclusão e o histórico continua intacto

### Requirement: Exclusão e inativação de Contas pessoais
Uma Conta pessoal com saldo diferente de zero MUST NOT ser excluída nem
inativada. Uma Conta com histórico de movimentações MUST NOT ser excluída; ela
MUST poder ser inativada. Uma Conta sem movimentações MUST poder ser excluída,
com confirmação. Conta inativa MUST NOT receber nem enviar movimentações.

#### Scenario: Excluir Conta com saldo
- **WHEN** o usuário tenta excluir a Conta "Viagem" com R$ 1.200,00
- **THEN** o sistema recusa e orienta a resgatar o saldo antes

#### Scenario: Excluir Conta com histórico
- **WHEN** o usuário tenta excluir uma Conta com movimentações mas saldo zero
- **THEN** o sistema recusa e orienta a inativar a Conta

#### Scenario: Movimentar Conta inativa
- **WHEN** o usuário tenta guardar dinheiro em uma Conta inativa
- **THEN** o sistema recusa a movimentação

### Requirement: Independência das Contas pessoais
As movimentações das Contas pessoais MUST NOT alterar o resultado, o saldo
acumulado ou os totais da planilha anual. O total guardado nas Contas MUST ser
apresentado separadamente do saldo acumulado.

#### Scenario: Guardar dinheiro não muda a planilha
- **WHEN** o usuário guarda R$ 500,00 em uma Conta pessoal em março
- **THEN** o resultado e o saldo acumulado de março na planilha permanecem iguais

### Requirement: Orientação entre Anual e Mês
A tela Anual MUST indicar que é a visão do ano inteiro, somente leitura, e que
a edição de valores, pagamentos, recorrências e parcelamentos fica na tela Mês,
com link para ela. A tela Mês MUST NOT orientar o usuário a editar na tela
Anual.

#### Scenario: Aviso na Anual
- **WHEN** o usuário abre a tela Anual
- **THEN** a tela mostra um aviso de que é somente leitura e de que a edição fica na tela Mês, com link para ela

#### Scenario: Aviso no Mês
- **WHEN** o usuário abre a tela Mês
- **THEN** a tela oferece a edição de despesas, receitas e linhas sem remeter o usuário à tela Anual para editar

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

### Requirement: Parcelamento com início e fim
O sistema MUST permitir configurar uma linha como parcelada, informando o valor
da parcela, o mês de início e o mês de fim. O valor MUST ser aplicado somente
aos meses entre o início e o fim, inclusive. O sistema MUST NOT aplicar o valor
depois do fim nem antes do início. Cada parcela MUST continuar editável
individualmente dentro da janela de edição, e o total da linha MUST refletir os
valores reais.

#### Scenario: Parcelamento preenche o período
- **WHEN** o usuário configura uma parcela de R$ 213,00 de janeiro a agosto
- **THEN** janeiro a agosto recebem R$ 213,00 e setembro em diante ficam vazios

#### Scenario: Parcelamento não preenche antes do início
- **WHEN** o usuário configura uma parcela com início em março
- **THEN** janeiro e fevereiro não recebem o valor do parcelamento

#### Scenario: Editar uma parcela individual
- **WHEN** o usuário altera o valor de uma parcela de agosto
- **THEN** somente agosto muda e as outras parcelas do período continuam iguais

#### Scenario: Parcelamento em mês bloqueado
- **WHEN** o parcelamento começa em um mês anterior à janela de edição
- **THEN** o sistema não altera os meses bloqueados e aplica o valor somente a partir da janela editável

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
