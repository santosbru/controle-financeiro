# Regras de negócio — Sancho (financeiro PJ e pessoal)

**Versão:** 1.8
**Data:** 31/12/2026
**Status:** Descreve as regras como implementadas. O que ficou fora está na seção 9.

Este documento cobre o domínio: módulos, fluxos e regras. A parte técnica
(stack, segurança, permissões, interface e modelo de dados) está em
`arquitetura.md`.

---

## 1. Visão geral

O Sancho é uma aplicação privada para controle financeiro pessoal e de uma
empresa (PJ), integrada a um módulo de apontamentos de horas.

**Fluxo principal:**

> horas trabalhadas → fechamento mensal → nota fiscal → pagamento do cliente
> → despesas e reservas da PJ → transferência para o pessoal → planilha
> pessoal.

Esse fluxo vale nos meses em que a empresa é **PJ**. Nos meses **CLT**, os
apontamentos servem só para controlar as horas, e o salário fixo entra direto em
Finanças pessoais (seção 7.1).

**Calendário do ciclo:** os apontamentos de um mês geram o faturamento
recebido no mês seguinte. Exemplo: apontamentos de março → fechamento →
nota fiscal emitida e carregada até 5 de abril → pagamento previsto para
15 de abril. Sempre haverá apontamentos no mês anterior.

**Início de uso (implantação):** não há saldos iniciais. O primeiro mês
tem somente apontamentos; o ciclo começa com o primeiro faturamento
recebido: Apontamentos → Finanças PJ → Finanças pessoais. O saldo
principal da PJ, as caixinhas e o saldo acumulado pessoal começam em
zero.

**Empresas:** a mesma instalação pode atender várias empresas ou pessoas, com
dados totalmente separados.

- Cada empresa tem os próprios usuários (até quatro), configurações,
  apontamentos, Finanças PJ e Finanças pessoais. Tudo o que este documento
  descreve vale dentro de uma empresa.
- O usuário entra com o **código da empresa**, o usuário e a senha, e só acessa
  os dados dessa empresa. O mesmo nome de usuário pode existir em empresas
  diferentes, cada um com a própria senha.
- O código tem de 3 a 40 letras minúsculas, números ou hífens, é único e não
  muda depois da criação. No login, maiúsculas e minúsculas são equivalentes.
- Quem usa a mesma empresa vê os mesmos dados, conforme os módulos liberados.
- O **gestor** cadastra as empresas, com um login próprio, e não vê os dados
  delas. Ele escolhe o regime inicial, muda o nome, desativa e reativa. Na lista,
  vê o login do administrador e o regime atual, mas não o salário nem os demais
  usuários. Desativar bloqueia o acesso na hora e não apaga nada; uma empresa que
  já ficou disponível não pode ser excluída.

## 2. Módulos

1. **Apontamentos** — horas trabalhadas e status.
2. **Finanças PJ** — caixa, despesas, reservas e faturamento.
3. **Finanças pessoais** — planilha anual.

---

## 3. Apontamentos

### 3.1 Cadastro

- Data, hora inicial, hora final e descrição livre.
- Número do chamado obrigatório, contendo apenas dígitos (1 a 20 caracteres).
- Total de horas calculado automaticamente (final − inicial), armazenado em
  minutos inteiros.
- Cada apontamento pertence a um único dia.
- Atividade que atravessa a meia-noite é dividida em dois apontamentos, um
  para cada data.
- Status inicial: `Pendente`.
- Motivo do erro, quando aplicável.

### 3.2 Status

| Status       | Significado                                    |
| ------------ | ---------------------------------------------- |
| `Pendente`   | Aguardando inserção no site externo.           |
| `Lançado`    | Inserido no site, aguardando conferência.      |
| `OK`         | Conferido e aprovado no site.                  |
| `Com Erro`   | Problema na inserção ou na conferência.        |

- O usuário confere o site externo e pode atualizar o status manualmente.
- O administrador também pode registrar no LiveOps os `Pendente` que
  escolher: lançado vira `Lançado`; recusado vira `Com Erro`; não enviado
  continua `Pendente`, com aviso.
- Se o resultado do envio for incerto, fica `Lançado` com aviso e não é
  reenviado automaticamente, para não duplicar horas.
- O registro exige uma conexão ativa com o LiveOps, feita pelo administrador
  em Configurações com o código enviado por e-mail. O registro nunca inicia
  o login. Se a conexão expirar no meio, o que não foi lançado continua
  `Pendente`.
- O registro é sempre de hora normal, perfil Abap e mensagem privada.
- O administrador também pode verificar no portal Orbit os `Lançado` do mês,
  com uma conexão ativa com o portal. A busca é por data, hora inicial e hora
  final: aprovado vira `OK`; aguardando ou em processamento continua
  `Lançado`; reprovado ou com erro vira `Com Erro`, com o motivo.
- Sem lançamento correspondente, com mais de um, com outro chamado ou com
  status desconhecido, continua `Lançado`, com aviso. Na dúvida, nunca vira
  `OK`.
- A verificação só consulta o portal, não revê o que já está `OK` e não
  sobrescreve uma mudança feita durante a consulta.
- Somente `OK` entra no faturamento do mês.
- `Com Erro` é corrigível enquanto o mês estiver aberto; pode voltar para
  `Pendente`, `Lançado` ou `OK`.
- No fechamento do mês, o que permanecer `Com Erro` é excluído do
  faturamento e não pode ser considerado depois.

### 3.3 Valor da hora

- Um único valor atual, configurável em Configurações.
- O valor aplicado é o vigente no momento do fechamento, igual para todos
  os apontamentos `OK` do mês.
- Cálculo: total de minutos do mês × valor/hora ÷ 60, arredondado uma única
  vez no total, half-up, com 2 casas.
- O faturamento guarda uma cópia do valor/hora utilizado.
- Alterações futuras não modificam faturamentos anteriores.

### 3.4 Fechamento mensal

Um mês tem dois estados: **aberto** e **fechado**. O fechamento é uma ação
explícita do usuário, não automática por data.

**Pré-condições:**

- O mês é PJ (seção 7.1).
- O mês tem pelo menos um apontamento, e nenhum `Pendente` ou `Lançado`.
- O valor/hora está definido em Configurações.
- Os meses anteriores com apontamentos estão fechados (seção 3.5).

O fechamento dos Apontamentos **não depende** das despesas da PJ. Assim, a
nota fiscal sempre pode ser emitida, mesmo com despesa PJ pendente. Este é
o único fechamento mensal do sistema; a PJ não tem fechamento (seção 4.1).

**Passos:**

1. Reunir os apontamentos `OK` do mês.
2. Calcular o total (soma das horas × valor/hora vigente).
3. Apresentar o total e as horas por chamado (`OK`) para conferência e
   confirmação do usuário.
4. Apontamentos envia para Finanças PJ a informação do valor que pode ser
   considerado para emissão da nota fiscal.
5. O valor confirmado é a referência para a nota fiscal emitida pelo
   contador e não pode ser alterado depois da emissão.

**Regras:**

- Existe **um único faturamento por mês de competência**, garantido no banco
  de dados.
- `OK` apenas marca o apontamento como faturável; não gera faturamento
  individual.
- `Pendente` e `Lançado` **bloqueiam** o fechamento.
- Cada pendência tem apenas duas saídas: corrigir para `OK` (entra no
  faturamento) ou marcar como `Com Erro` (sai).
- **Mês fechado é somente leitura:** não é possível criar, editar ou
  excluir apontamentos nem mudar status.
- **Cancelamento do fechamento:** permitido enquanto a nota fiscal ainda
  não tiver sido registrada no sistema. Ao cancelar, o faturamento do mês
  é desfeito e o mês volta a ficar aberto. Depois de registrada a nota,
  o fechamento não pode mais ser cancelado.
- A nota fiscal deve ser emitida e carregada até o dia 5 do mês seguinte;
  o pagamento é previsto para o dia 15 do mês seguinte (seção 4.3).
- Não há transporte de apontamentos entre meses: o que não foi faturado no
  mês não é faturado depois.
- Nenhum apontamento é excluído automaticamente; todos permanecem como
  histórico, inclusive os não faturados.
- **Mês CLT:** o cadastro, os status e os totais de horas funcionam como nos
  outros meses, mas não há valor da hora, valor do faturamento nem fechamento.
- Um mês PJ que ficou aberto mantém os valores e pode ser fechado mesmo depois da
  mudança para CLT. O faturamento só pode ser recebido quando Finanças PJ estiver
  disponível de novo.

### 3.5 Decisões da primeira versão

Decididas em 08/12/2026 (detalhes em
`openspec/changes/archive/2026-12-10-mvp-financeiro-pj-pessoal`):

- **Validação:** recusar horário sobreposto no mesmo dia, hora final menor
  ou igual à inicial e data futura.
- **Virada da meia-noite:** o primeiro apontamento pode terminar em
  `24:00`.
- **Ordem de fechamento obrigatória:** um mês só fecha quando todos os
  meses anteriores com apontamentos estiverem fechados. Meses sem
  apontamentos e meses CLT não bloqueiam.
- **Cancelamento:** só do último mês fechado, e só enquanto a nota fiscal
  não estiver registrada.
- **Botão de fechamento:** no módulo Apontamentos.
- **Nota fiscal:** registra número e data de emissão; o valor é o do
  faturamento e não muda. Por isso não há divergência entre valor da nota
  e valor calculado.

---

## 4. Finanças PJ

Fica disponível só enquanto o mês atual for PJ (seção 7.1).

### 4.1 Saldo principal e destinação mensal

- A PJ tem um saldo principal e caixinhas (reservas separadas).
- **Orientação (sem bloqueio no sistema):** antes do fim do mês, destinar
  o saldo disponível no principal a:
  - transferência para Finanças pessoais; ou
  - uma ou mais caixinhas.
- Zerar o saldo principal é uma orientação, não uma regra. O sistema não
  exige nem valida o saldo zerado; o usuário decide quanto deixar no
  principal (por exemplo, para pagar despesas que vencem antes do
  recebimento do faturamento, por volta do dia 15).
- **A PJ não tem fechamento mensal.** Nada é travado por mês na PJ; uma
  despesa não paga continua `Pendente` e aparece destacada como vencida.
  O único fechamento do sistema é o dos Apontamentos (seção 3.4).
- **Nenhum saldo pode ficar negativo**, nem o principal nem as caixinhas.
  Pagamentos, transferências e edições que deixariam um saldo negativo são
  recusados.

### 4.2 Painel inicial

Exibir:

1. Saldo disponível na conta principal.
2. Total reservado nas caixinhas.
3. Receitas do mês.
4. Despesas pendentes.
5. Despesas pagas.
6. Faturamento dos Apontamentos.
7. Despesas do mês corrente vencidas ou que vencem em até 5 dias.

Também haverá acesso ao extrato geral e às movimentações.

### 4.3 Receitas

**Faturamento dos Apontamentos**

- Vem dos apontamentos `OK`, reunidos no fechamento mensal.
- Vinculado aos apontamentos de origem.
- O valor mensal confirmado no fechamento é enviado a Finanças PJ para
  emissão da nota fiscal.

**Recebimento do faturamento**

- Após o fechamento, o faturamento fica `Aguardando pagamento`, com
  previsão de pagamento para o dia 15 do mês seguinte.
- O valor **só entra no saldo principal quando o usuário confirma o
  recebimento**, informando a data real. O status passa para `Recebido`.
- Passado o dia 15 sem confirmação, o faturamento aparece como
  **atrasado** (estado calculado, não armazenado).
- No MVP, o recebimento é sempre **integral**: o valor recebido é igual ao
  valor do faturamento, em um único pagamento. Recebimento parcial (por
  retenção de imposto ou pagamento em partes) fica fora do MVP.

**Outras receitas**

- A receita normal da PJ é somente o faturamento dos Apontamentos (horas ×
  valor/hora). Outras receitas existem para exceções de uso raro (ex.:
  juros, reembolso).
- Lançamento manual com descrição, categoria, valor, data de recebimento e
  observação opcional.
- Ao salvar, o valor entra no saldo principal e no extrato geral.

### 4.4 Despesas

Permitidas despesas recorrentes e avulsas.

**Despesas recorrentes**

Campos: descrição, categoria, valor, dia de vencimento, periodicidade
(ex.: mensal ou anual), data de início, data de término opcional e situação
ativa/inativa.

- O sistema gera as ocorrências quando o usuário abre, em **Despesas do
  mês**, o mês atual ou um anterior, ou pelo botão **"Gerar despesas do
  mês"**. Um mês futuro só é gerado pelo botão. Não há geração automática
  por agendamento.
- A geração não duplica ocorrências: gerar de novo o mesmo mês não cria
  lançamentos repetidos.
- Cada ocorrência inicia como `Pendente`.
- Editar a recorrência só afeta as ocorrências ainda não geradas; as já
  geradas permanecem como estão.

**Despesas avulsas**

- Cadastradas sem recorrência, com o mesmo controle de status.

**Status**

| Status       | Significado            |
| ------------ | ---------------------- |
| `Pendente`   | Aguardando pagamento.  |
| `Pago`       | Pagamento realizado.   |
| `Cancelado`  | Despesa cancelada.     |

**Regras**

- Cada despesa tem data de vencimento.
- Pendências vencidas e próximas do vencimento têm destaque visual.
- Ao marcar como `Pago`, registrar a data do pagamento.
- O pagamento sempre sai do saldo principal da PJ.
- Registrar a saída no histórico e atualizar o resumo mensal.
- Impedir que a mesma despesa seja descontada mais de uma vez.
- Uma despesa só pode ser paga se o saldo principal for suficiente.
- Despesas pendentes não bloqueiam nenhum fechamento; continuam pendentes
  até serem pagas ou canceladas.

### 4.5 Caixinhas/reservas

Exemplos: FGTS, Décimo Terceiro e Reserva de Emergência.

Cada caixinha tem somente:

- Nome.
- Descrição/finalidade.
- Saldo atual calculado pelas movimentações.
- Histórico de movimentações.

Uma caixinha inativa não envia nem recebe transferências, e os lançamentos
dela não podem ser editados, excluídos nem ajustados até ela ser reativada.

Não há configuração de destino nem periodicidade automática. Quem controla
as finanças decide quando e quanto movimentar.

Exemplo: a reserva "Décimo Terceiro" pode acumular durante o ano e ser
transferida para Finanças pessoais em dezembro, por decisão do usuário.

### 4.6 Transferências e movimentações

Movimentações possíveis:

- Saldo principal PJ → caixinha.
- Caixinha → saldo principal PJ.
- Saldo principal PJ → Finanças pessoais.
- Caixinha → Finanças pessoais, quando desejado.

Regras:

- Despesas são sempre pagas pelo saldo principal.
- Para pagar uma despesa com valor reservado, primeiro transferir da
  caixinha para o saldo principal e depois pagar.
- Transferências entre principal e caixinhas atualizam os dois saldos e
  ficam no histórico.
- Transferência da PJ para Finanças pessoais gera automaticamente uma
  receita pessoal.
- Saída da PJ e entrada pessoal ficam vinculadas para evitar duplicidade.
- Nenhuma transferência pode deixar a origem com saldo negativo.
- O histórico registra data, valor e descrição.

### 4.6.1 Correção de lançamentos

Vale para receitas, pagamentos de despesas e movimentações da PJ. O
recebimento do faturamento é exceção: como é sempre integral, não pode ser
editado nem ajustado. Ele só pode ser excluído, no mesmo mês, e o faturamento
volta a `Aguardando pagamento`.

- **Mesmo mês:** um lançamento pode ser editado enquanto o mês corrente
  for o mesmo mês da data do lançamento. Os saldos são recalculados.
- **Meses anteriores:** o lançamento fica somente para leitura. A correção
  é feita com um **lançamento de ajuste** no mês atual, vinculado ao
  original.
- **Limite do ajuste:** o lançamento original somado a todos os seus ajustes
  não pode ficar abaixo de zero. Zerar é permitido e anula o lançamento. O
  limite vale ao criar, editar ou excluir um ajuste.
- Lançamento que envolve caixinha inativa só é corrigido depois de reativar a
  caixinha.
- Edição ou ajuste que deixaria algum saldo negativo é recusado.
- Editar ou ajustar uma transferência para o pessoal atualiza também a
  receita vinculada na planilha pessoal (seção 5.5).

### 4.7 Extrato geral PJ

Reúne todas as entradas e saídas do saldo principal:

- Receitas de faturamento.
- Outras receitas.
- Pagamentos de despesas.
- Transferências para Finanças pessoais.
- Transferências para caixinhas.
- Resgates de caixinhas.
- Lançamentos de ajuste.

Filtros: data inicial e final, tipo de movimentação, categoria e descrição.

Cada registro apresenta data, descrição, origem, valor e tipo
(entrada/saída), permitindo acompanhar o saldo após cada movimentação.

### 4.8 Decisões da primeira versão

Decididas em 08/12/2026:

- **Categorias:** uma lista única e editável para receitas e despesas da
  PJ, separada do Tipo/Origem pessoal.
- **Competência da despesa:** mês do vencimento.
- **Exclusão de lançamentos:** mesma regra da edição (só no mesmo mês;
  depois, ajuste).
- **Recorrência inativada:** ocorrências já geradas continuam como estão.
- **Vencimento em dia inexistente no mês:** usa o último dia do mês.
- **Despesa anual:** vence no mês da data de início.
- **Caixinha com saldo:** não pode ser excluída nem inativada. Com
  histórico e saldo zero, só pode ser inativada.
- **"Receitas do mês" no painel:** por caixa (o que entrou no mês).
- **Impostos (DAS, contador):** despesas comuns da PJ. Pró-labore ×
  lucros fica fora da primeira versão.

---

## 5. Finanças pessoais

### 5.1 Visão anual em formato de planilha

- O módulo tem quatro telas: Painel (`/pessoal`), Mês
  (`/pessoal/despesas`), Contas (`/pessoal/contas`) e Anual
  (`/pessoal/planilha`), com submenu no mesmo padrão da PJ.
- Cada empresa tem **uma única planilha pessoal, compartilhada** por todos os
  usuários dela com acesso ao módulo. Os dados não têm dono por usuário, e as
  transferências da PJ sempre caem nessa planilha.
- Cada ano tem sua própria visão/aba, com janeiro a dezembro.
- A tela **Anual** é **somente leitura**: exibe a grade do ano, totais,
  resultado e saldo, mas não oferece campos, menus ou formulários de
  escrita. Toda edição acontece na tela **Mês**.
- O percentual da Anual usa um **mês de referência** escolhido pelo
  usuário; sem escolha, usa o mês corrente. Trocar de ano mantém o mês de
  referência.
- Estrutura:
  - Coluna do nome: Descrição, Tipo/Origem e percentual (despesas),
    calculado para o mês de referência (ver 5.3).
  - Colunas de janeiro a dezembro.
  - Coluna Total do ano: soma de janeiro a dezembro; não se aplica ao saldo
    acumulado.
  - Grupo de despesas, com o total na linha do grupo.
  - Grupo de receitas abaixo das despesas, com o total na linha do grupo.
  - Resultado mensal (receitas − despesas).
  - Saldo acumulado.

### 5.2 Despesas e receitas

- Despesas e receitas ficam em grupos separados.
- Tipo/Origem e Descrição livres e personalizáveis.
- O usuário pode criar, editar, reordenar, encerrar e excluir linhas na
  tela **Mês**. Exceção: a linha Salário, que recebe os valores da PJ, é
  mantida pelo sistema (seção 5.5).
- Exemplos de tipo/origem: Fixa, Transporte, Alimentação, Veículo,
  Investimentos, Família.
- Linhas reordenáveis manualmente dentro do grupo.
- Valores preenchidos e editados mês a mês na sub-aba **Do mês**.
- Cada linha aparece no Mês e na Anual só no período dela:
  - **avulsa:** somente nos meses com valor;
  - **recorrente:** do início em diante, até ser encerrada;
  - **parcelada:** do início ao fim, inclusive;
  - um mês com valor sempre mostra a linha, exceto após o encerramento, que
    apaga os valores.
- Adicionar uma linha avulsa exige valor maior que zero, gravado somente no
  mês aberto.
- Uma avulsa idêntica (grupo, Tipo/Origem, Descrição e dia de vencimento) sem
  valor no mês é reaproveitada em vez de criar outra linha.
- Reordenar considera somente as linhas visíveis no mês.
- A janela de edição (seção 5.9) vale para valores, status, linhas e
  compromissos.

### 5.3 Percentual das despesas

- Calculado em relação ao total de despesas do mês de referência.
- Na tela Anual, o usuário escolhe o mês de referência no cabeçalho da
  tabela; o percentual é recalculado sem alterar valores.
- Na tela Mês, o mês de referência é o mês em edição.
- Varia por mês conforme o valor da despesa e o total do mês.
- Exemplo: despesas do mês = R$ 6.000; despesa = R$ 240; percentual = 4%.

### 5.4 Recorrências e parcelamentos

Uma linha pode representar um compromisso, configurado na sub-aba
**Recorrentes** da tela Mês ou, nas avulsas, em **Editar** na sub-aba
**Do mês**:

- **Recorrência sem fim:** valor e mês de início, sem fim. O sistema
  preenche os meses vazios a partir do início e continua todo mês enquanto
  o compromisso estiver ativo.
- **Parcelamento:** valor da parcela, início e fim. O sistema preenche
  somente os meses entre o início e o fim, inclusive.
- É permitido **um compromisso por linha**; compras parceladas diferentes
  exigem linhas diferentes.
- O sistema preenche somente meses vazios ou que vieram do compromisso;
  meses digitados manualmente não são sobrescritos.
- Alterar o valor afeta somente meses futuros não pagos que vieram do
  compromisso, em despesas e receitas. O mês corrente, os anteriores e os
  meses pagos mantêm o valor que tinham; para mudar o mês corrente, altere-o
  em **Do mês**.
- Nunca são preenchidos meses bloqueados pela janela de edição. Se o
  início for anterior à janela, o valor começa no primeiro mês editável.
- O fim de um parcelamento **não encerra a linha**: ela deixa de aparecer
  nos meses seguintes, mantém o histórico e continua em Recorrentes com a
  situação **Encerrado**.
- Encerrar o compromisso para as cobranças futuras e mantém os valores já
  lançados.
- **Total da dívida** (os totais gerais somam somente despesas):
  - total contratado da linha = soma dos valores reais entre início e fim;
  - dívida parcelada restante = parcelas do mês corrente ao fim ainda não
    pagas;
  - compromisso recorrente/mês = soma dos valores configurados das
    despesas com recorrências sem fim já iniciadas no mês corrente (recorrência com
    início futuro ainda não conta);
  - recorrências sem fim não entram na dívida finita.
- Linhas avulsas não aparecem entre os compromissos.
- **Fora de uso**, em Recorrentes, reúne as linhas encerradas e as linhas sem
  compromisso e sem nenhum valor. As sem valor podem ser configuradas ou
  excluídas; as encerradas podem ser reabertas e voltam como avulsas.
- Também é possível preencher valores manualmente.

### 5.5 Receitas pessoais

- Grupo separado e abaixo das despesas.
- Tipo/Origem e Descrição livres e personalizáveis.
- Exemplos: Pagamento PJ → Salário; Rendimentos → Investimentos;
  Outras receitas → Reembolso.
- Receitas podem ter recorrência sem fim ou parcelamento, com
  preenchimento e edição individual, seguindo a lógica das despesas.
- Linhas reordenáveis manualmente.
- Pagamentos enviados pela PJ aparecem automaticamente como receita pessoal,
  sem segundo lançamento manual.
- Entrada pessoal vinculada à transferência da PJ para evitar duplicidade.

**Linha Salário (receita vinda da PJ ou do salário CLT)**

- As transferências da PJ caem na linha **Salário** do grupo de receitas.
  Várias transferências no mesmo mês somam na mesma célula.
- Em um mês CLT, o salário definido em Configurações entra nessa mesma célula,
  sem lançamento, somado às transferências da PJ do mês, se houver. Exemplo:
  salário de R$ 4.000,00 e transferência de R$ 1.000,00 → R$ 5.000,00.
- O salário aparece em todos os meses CLT, inclusive nos futuros, e entra no
  resultado e no saldo acumulado como qualquer receita.
- A célula **não é editável manualmente**, e a tela mostra a origem do valor. Para
  corrigir, edita-se ou ajusta-se a transferência na PJ (seção 4.6.1) ou muda-se
  o salário em Configurações (seção 7.1).
- Em um mês CLT sem salário informado, a célula mostra só as transferências da PJ,
  e o administrador vê um aviso para informar o salário.
- A linha Salário **não tem valor recorrente**, o que evita que o valor
  entre em dobro.
- Por consequência, a linha Salário é mantida pelo sistema e não pode ser
  excluída nem receber lançamentos manuais.

### 5.6 Resultado e saldo acumulado

- Total de despesas e receitas calculado por mês.
- Resultado mensal = receitas − despesas.
- Saldo acumulado = saldo anterior + resultado do mês.
- O saldo acumulado de dezembro é transportado automaticamente para janeiro
  do ano seguinte.
- O histórico de cada ano permanece disponível.

### 5.7 Controle de pagamento das despesas pessoais

Cada despesa tem um status independente em cada mês. O controle de pagamento
não altera o valor usado no cálculo mensal: a despesa compõe o total mesmo
enquanto estiver pendente.

Indicadores:

- **Pago:** despesa paga.
- **Pendente:** aguardando pagamento.
- **Vencido:** pendente e com vencimento ultrapassado (estado calculado,
  não armazenado).

Regras:

- O usuário marca cada ocorrência mensal como paga.
- O sistema pode registrar a data do pagamento.
- O status é independente por mês; janeiro pode estar pago e fevereiro
  pendente.
- O status é visível na própria planilha, junto ao valor mensal.
- Despesas pendentes e vencidas têm destaque visual.
- A situação de pagamento não remove a despesa do total mensal.

### 5.8 Vencimento padrão

- Configuração global para o dia padrão de vencimento das despesas pessoais.
- Cada despesa pode ter seu próprio dia de vencimento.
- Se o dia da despesa estiver vazio ou zerado, usa o padrão global.
- Respeitar a quantidade de dias de cada mês, inclusive fevereiro.

### 5.9 Decisões da primeira versão

Decididas em 08/12/2026:

- **Janela de edição:** só o mês corrente, o mês anterior e os meses
  futuros podem ser alterados (valores e status de pagamento). Os mais
  antigos ficam bloqueados. Ex.: em março edito fevereiro e janeiro está
  bloqueado; em janeiro edito dezembro; em fevereiro, dezembro está
  bloqueado.
- **Excluir linha:** sem valores em meses bloqueados, exclui com
  confirmação. Com valores em meses bloqueados, a linha é **encerrada a
  partir de um mês editável** e o histórico é mantido.
- **Linha Salário:** não pode ser excluída nem renomeada; transferências
  de caixinha também entram nela. Um ajuste na PJ sobre transferência
  antiga entra na linha Salário do mês do ajuste.
- **Percentual:** calculado na hora para o mês selecionado (resolve a
  inconsistência entre 5.1 e 5.3).
- **Saldo acumulado inicial:** zero (seção 1).

### 5.10 Painel

- Mostra o mês corrente com quatro totais: despesas, receitas, resultado e
  saldo acumulado (projeção).
- Exibe o cartão único **Guardado nas Contas** com o total guardado e o
  saldo de cada Conta ativa, o atalho **Gerenciar Contas** e, quando houver
  mais de cinco Contas, **Ver todas**.
- Lista as despesas pendentes do mês corrente vencidas ou que vencem em até
  5 dias.
- Resume as despesas do mês em pagas e pendentes, com o valor de cada grupo e
  a quantidade de pendentes.
- O total das Contas aparece separado do saldo acumulado.

### 5.11 Mês

- É o editor completo do mês selecionado, com duas sub-abas:
  - **Do mês:** despesas e receitas do mês, com vencimento, Tipo/Origem,
    valor, status e percentual.
  - **Recorrentes:** compromissos, com valor, início, fim (ou sem fim),
    situação e totais de dívida.
- Permite editar o valor, marcar/desmarcar o pagamento, criar, editar,
  reordenar, encerrar e excluir linhas.
- Mostra totais de despesas e receitas, resultado e saldo acumulado do
  mês.
- Meses fora da janela de edição ficam somente para leitura.
- A tela Anual permanece somente leitura.

### 5.12 Contas pessoais (reservas)

- Toda Conta tem nome, descrição opcional, saldo calculado e histórico
  próprio; é compartilhada por todos com acesso ao módulo.
- Movimentações são lançamentos manuais de **Guardar** (entra) e
  **Resgatar** (sai), com data, valor positivo e descrição opcional.
- O saldo nunca pode ficar negativo: criar, editar ou excluir uma
  movimentação que deixaria a Conta negativa é recusado.
- O histórico permite editar e excluir movimentações; o saldo é
  recalculado a cada correção.
- Conta com saldo diferente de zero não pode ser inativada nem excluída.
  Conta com histórico e saldo zero só pode ser inativada. Conta sem
  movimentações pode ser excluída, com confirmação.
- Conta inativa não recebe nem envia movimentações, e o histórico dela não
  pode ser corrigido até ela ser reativada.
- Movimentações das Contas **não alteram** o resultado nem o saldo
  acumulado da planilha; por isso o total das Contas é exibido à parte.
- As Contas não seguem a janela de edição da planilha: correções são
  permitidas a qualquer momento, respeitando o saldo não negativo.

---

## 6. Integrações entre módulos

### 6.1 Apontamentos → Finanças PJ

- Apontamentos reúne os valores dos apontamentos `OK` do mês e envia para
  Finanças PJ o valor que pode ser considerado para emissão da nota fiscal.
- O faturamento é único por mês de competência e guarda o valor/hora
  utilizado e a relação com os apontamentos que o compõem.
- O valor confirmado é a referência da nota fiscal emitida pelo contador.

### 6.2 Finanças PJ → Finanças pessoais

- Transferência do saldo principal da PJ para o pessoal gera
  automaticamente uma receita na linha **Salário** (seção 5.5).
- Saída da PJ e entrada pessoal ficam vinculadas.
- Não é necessário lançar a receita novamente.
- Correções são feitas na PJ e refletem na planilha pessoal (seção 4.6.1).
- Transferências de caixinhas para o pessoal também entram na linha
  **Salário** (seção 5.9).

---

## 7. Configurações

Cada empresa tem as próprias configurações. Só o administrador dela acessa a
tela Configurações, que reúne:

- Regime de trabalho, com o valor atual da hora dos Apontamentos (PJ) ou o salário
  mensal (CLT) (seção 7.1).
- Dia padrão de vencimento das despesas pessoais.
- Integração LiveOps e Portal: e-mail (o mesmo nos dois sistemas), senha do
  LiveOps, senha Orbit, os dois ids do LiveOps e a conexão com cada sistema
  (seção 3.2).

Regras da integração:

- As senhas e as conexões ficam cifradas e nunca voltam para a tela.
- Cada sistema tem a sua conexão, feita com o código enviado por e-mail e
  válida até expirar. O administrador pode desconectar quando quiser.
- Trocar o e-mail encerra as duas conexões; trocar ou remover uma senha
  encerra a do sistema dela.

A preferência de tema claro/escuro fica no cabeçalho e é armazenada no
navegador.

### 7.1 Regime de trabalho (PJ ou CLT)

- Cada mês é **PJ** ou **CLT**. Sem nenhuma mudança registrada, todos são PJ.
- Só o administrador da empresa muda o regime e o salário.
- Uma mudança vale do mês de início em diante, até a próxima. O início pode ser o
  mês anterior, o corrente ou um futuro. Exemplo: em maio, abril é aceito e março
  é recusado.
- O salário é mensal, líquido, maior que zero e com até 2 casas. O sistema não
  calcula descontos.
- Um reajuste é uma nova mudança e não altera os meses anteriores a ela. Exemplo:
  R$ 4.000,00, com reajuste para R$ 4.500,00 em junho: maio continua com
  R$ 4.000,00.
- Outra mudança com o mesmo mês de início substitui a anterior.
- As mudanças ficam no histórico. As que começam no mês anterior, no corrente ou em
  um futuro podem ser removidas, e volta a valer o que estava antes. O regime
  inicial não pode ser removido.
- **Um mês faturado nunca vira CLT**, nem por mudança nem por remoção.
- **Finanças PJ:** enquanto o mês corrente for CLT, fica indisponível para todos,
  inclusive o administrador: some do menu e do dashboard, e o acesso direto é
  recusado. Os dados são mantidos e reaparecem na volta para PJ. Uma mudança
  marcada para depois só tira o acesso quando o mês dela começar.
- **Pendências:** se uma mudança ou remoção transformar meses PJ em CLT, o sistema
  lista os meses com apontamentos sem fechamento, os faturamentos a receber, as
  despesas pendentes e o saldo da PJ, e só salva depois da confirmação. Sem
  pendências, salva direto.
- Mudar para CLT não apaga o valor da hora.

---

## 8. Regras transversais

- Manter histórico das movimentações financeiras.
- Evitar duplicidade nas integrações.
- Preservar valores históricos quando configurações futuras forem alteradas.
- Não excluir automaticamente apontamentos não faturados; eles permanecem
  como histórico.
- Lançamentos financeiros da PJ podem ser editados dentro do mesmo mês;
  depois disso, a correção é por lançamento de ajuste (seção 4.6.1).
- Nenhum saldo da PJ pode ficar negativo.

---

## 9. Decisões em aberto

As pendências que travavam a primeira versão foram decididas em
08/12/2026 (seções 3.5, 4.8, 5.9 e `arquitetura.md`). O contrato de
comportamento está nas specs de `openspec/specs`.

Não há decisão em aberto no momento. As duas últimas foram resolvidas:

- **Backup:** pasta, horário e quantidade de arquivos são definidos na
  instalação; a restauração e o teste periódico estão em
  `docs/guia-de-deploy.md`.
- **Saldo acumulado pessoal:** o Painel rotula o saldo como projeção (ele
  inclui despesas pendentes) e mostra o total das Contas separado.

### Fora da primeira versão

- Importação da planilha Excel atual e exportação para CSV/Excel.
- Recebimento parcial, retenções e pró-labore × lucros.
- Status de recebimento das receitas pessoais, extrato pessoal e
  separação entre previsto e pago.
- Alertas (prazo do dia 5 da nota, mudança de valor/hora com mês aberto).
- HTTPS e proxy reverso.

---

## 10. Histórico de decisões

**31/12/2026 — versão 1.8**

- **Empresas:** uma instalação atende várias empresas, com usuários,
  configurações e dados separados. O login passa a pedir o código da empresa, e
  a tela pública de configuração inicial deixa de existir (seção 1).
- **Gestor:** login próprio para criar, renomear, desativar e reativar empresas,
  sem ver os dados delas (seção 1).
- **Regime de trabalho:** cada mês é PJ ou CLT. No CLT, o salário fixo entra na
  linha Salário, os apontamentos não são fechados e Finanças PJ fica indisponível
  (seções 3.4, 5.5 e 7.1).

**30/12/2026 — versão 1.7** (reúne o que mudou desde a 1.6)

- **Apontamentos:** número do chamado obrigatório (seção 3.1); registro no
  LiveOps e verificação no portal Orbit, com conexão por código enviado por
  e-mail (seções 3.2 e 7).
- **Correções na PJ:** o ajuste não pode deixar o lançamento abaixo de zero, e
  um lançamento de caixinha inativa só é corrigido depois de reativá-la
  (seções 4.5 e 4.6.1).
- **Finanças pessoais:** telas Painel, Mês, Contas e Anual, com a Anual
  somente leitura (seções 5.1, 5.10, 5.11 e 5.12); linhas exibidas só no
  período delas (seção 5.2); parcelamentos, total da dívida e mudança de
  valor restrita aos meses futuros não pagos (seção 5.4).
- **Revisão do texto:** ajustados ao comportamento atual as condições do
  fechamento (seção 3.4), a geração das despesas recorrentes (seção 4.4), a
  correção do recebimento do faturamento (seção 4.6.1), o destino das
  transferências de caixinha (seção 6.2) e as pendências já resolvidas
  (seção 9).

**08/12/2026 — versão 1.6** (revisão das decisões provisórias)

- Aceitas as decisões provisórias da change OpenSpec
  `mvp-financeiro-pj-pessoal` (design, D9), com três alterações:
  - **Fechamento em ordem obrigatória;** só o último mês fechado pode ter o
    fechamento cancelado (seção 3.5).
  - **Planilha pessoal:** edição só no mês corrente, no anterior e nos
    futuros (seção 5.9).
  - **Linha com histórico bloqueado:** é encerrada a partir de um mês, não
    apagada (seção 5.9).
- As listas "A definir" das seções 3.5, 4.8 e 5.9 viraram "Decisões da
  primeira versão"; a seção 9 foi reescrita.

**08/12/2026 — versão 1.5**

- **Início de uso:** sem saldos iniciais. O primeiro mês tem só
  apontamentos; PJ, caixinhas e saldo acumulado pessoal começam em zero e
  o ciclo começa com o primeiro faturamento recebido (seção 1).
- **Saldo zerado no fim do mês:** é só orientação, sem bloqueio nem
  validação no sistema. O usuário decide quanto deixar no principal
  (seção 4.1).
- **Despesas recorrentes:** geradas ao abrir o mês pela primeira vez ou
  pelo botão "Gerar despesas do mês", sem duplicar; editar a recorrência
  só afeta ocorrências ainda não geradas (seção 4.4).
- **Mês fechado:** somente leitura (sem criar, editar ou excluir
  apontamentos). O fechamento pode ser cancelado enquanto a nota fiscal
  não for registrada (seção 3.4).

**08/12/2026 — versão 1.4**

- **Ciclo:** apontamentos de um mês → nota fiscal até o dia 5 do mês
  seguinte → pagamento previsto para o dia 15 do mês seguinte (seções 1,
  3.4 e 4.3).
- **PJ sem fechamento mensal:** a regra do fechamento financeiro da PJ
  (versão 1.3) foi removida. Despesas pendentes não bloqueiam nada
  (seções 3.4, 4.1 e 4.4).
- **Recebimento:** o faturamento só entra no saldo quando o usuário
  confirma o recebimento; após o dia 15 sem confirmação aparece como
  atrasado. No MVP o recebimento é sempre integral (seção 4.3).
- **Saldos:** nem o principal nem as caixinhas podem ficar negativos
  (seções 4.1, 4.4 e 4.6).
- **Correção:** lançamentos da PJ são editáveis no mesmo mês, com
  recálculo; depois, só por lançamento de ajuste vinculado (seção 4.6.1).
  Substitui a regra de estorno da seção 8.
- **Linha Salário:** transferências da PJ somam na linha Salário, sem
  edição manual e sem valor recorrente (seções 5.5 e 6.2). Resolve a
  inconsistência entre 4.6 e 6.2.

**08/12/2026 — versão 1.3**

- **Finanças pessoais:** uma única planilha compartilhada por todos os
  usuários com acesso ao módulo; dados sem dono por usuário (seção 5.1).
- **Fechamentos separados:** o fechamento dos Apontamentos depende só dos
  apontamentos e libera a nota fiscal mesmo com despesa PJ pendente. As
  despesas pendentes bloqueiam apenas o fechamento financeiro da PJ
  (seções 3.4, 4.1 e 4.4).
- **Receitas da PJ:** a receita normal é somente o faturamento dos
  Apontamentos; "Outras receitas" continua existindo para exceções de uso
  raro (seção 4.3).

**08/12/2026 — versão 1.2** (revisão de falhas e gaps)

- Removido de "em aberto" o bloqueio de apontamentos em mês fechado, já
  decidido na seção 3.4.
- A pendência "trava na confirmação ou na emissão" foi reformulada: a 3.4
  já trava apontamentos na confirmação; o que fica em aberto é como
  cancelar ou reabrir a confirmação.
- Removido de "em aberto" o arredondamento, já definido na seção 3.3 e no
  `arquitetura.md`.
- Marcadas as inconsistências entre 4.6 × 6.2, 5.1 × 5.3 e 5.2 × 8, sem
  decidir qual regra vale.
- Adicionadas as falhas e lacunas da revisão nas seções 3.5, 4.8, 5.9 e 9,
  com prioridade de decisão. Nenhuma regra nova foi aprovada.
- Corrigida a numeração da versão: o cabeçalho dizia 1.0 enquanto o
  histórico já registrava a 1.1.

**05/12/2026 — versão 1.1** (herdada do documento original)

- **Despesas:** nenhuma despesa pode permanecer `Pendente` no fechamento do
  mês; deve estar `Pago` ou `Cancelado`.
- **Faturamento:** existe um único faturamento por mês de competência. `OK`
  apenas marca o apontamento como faturável; o faturamento nasce no
  fechamento mensal.
- **Apontamentos:** não há apontamentos incluídos no mês depois do
  fechamento. `Com Erro` no fechamento é excluído do faturamento.
  `Pendente` e `Lançado` bloqueiam o fechamento; a saída é resolver para
  `OK` ou marcar `Com Erro`.
- **Valor/hora:** aplica-se o valor vigente no momento do faturamento,
  único para todos os apontamentos `OK` do mês.
- **Nota fiscal:** a informação do valor para emissão parte de Apontamentos
  e é recebida por Finanças PJ; o faturamento confirma o valor da nota
  emitida pelo contador.

---

## 11. Princípios do MVP

- Priorizar simplicidade e uso real.
- Não implementar regras complexas antes de serem necessárias.
- Não excluir automaticamente apontamentos não faturados.
- Manter histórico das movimentações financeiras.
- Evitar duplicidade nas integrações.
- Preservar valores históricos quando configurações futuras forem
  alteradas.
- Não implementar auditoria completa, integração bancária, e-mail ou
  automações externas no MVP, salvo decisão posterior. A integração com o
  LiveOps e o portal Orbit foi decidida depois, em 21/12/2026.
