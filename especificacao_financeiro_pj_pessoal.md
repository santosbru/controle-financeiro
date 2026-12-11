# Especificação funcional --- Aplicação financeira PJ e pessoal

> **Documento substituído em 05/12/2026.** O conteúdo foi dividido em
> `arquitetura.md` (técnico) e `regras_de_negocio.md` (domínio). Este
> arquivo é mantido apenas como histórico.

**Versão:** 1.1 --- decisões de fechamento mensal\
**Data:** 05/12/2026\
**Status:** Documento preliminar. As decisões em aberto estão
identificadas ao final.

## 1. Objetivo

Aplicação web privada para controle financeiro pessoal e de uma empresa
(PJ), integrada a um módulo de apontamentos. O MVP prioriza
simplicidade, uso em rede local (LAN) e evolução conforme a experiência
de uso.

## 2. Módulos

1.  **Apontamentos:** cadastro e acompanhamento de horas/atividades, com
    conferência manual em site externo.
2.  **Finanças PJ:** receitas, despesas, saldo principal,
    caixinhas/reservas e transferências.
3.  **Finanças pessoais:** visão anual em formato semelhante a uma
    planilha Excel, com despesas, receitas, percentuais, situação de
    pagamento e saldo acumulado.

## 3. Tecnologias e arquitetura

  Área          Definição
  ------------- -----------------------------------------------
  Linguagem     TypeScript
  Aplicação     Next.js + React
  Backend       Node.js integrado ao Next.js (Route Handlers)
  Banco         PostgreSQL
  ORM           Prisma
  Interface     shadcn/ui
  Estilos       Tailwind CSS
  Validação     Zod
  Execução      Docker Compose
  Arquitetura   Monólito modular

Configurações e segredos em `.env`; volume persistente para PostgreSQL;
banco não exposto diretamente à LAN. A aplicação será acessível por
IP/hostname e porta configurável. Não há necessidade de acesso externo à
internet no MVP.

## 4. Usuários, autenticação e permissões

### 4.1 Usuários

-   Até quatro usuários.
-   Login local com usuário e senha; sem cadastro público.
-   No primeiro acesso, configuração inicial cria o primeiro usuário,
    automaticamente administrador.
-   Após a criação do administrador, a configuração inicial será
    desabilitada.
-   Administrador cria os demais usuários, definindo nome, usuário,
    senha inicial e módulos permitidos.
-   Administrador pode ativar/desativar contas e redefinir senhas.
-   Cada usuário pode alterar a própria senha informando a senha atual e
    confirmando a nova.
-   Não haverá recuperação por e-mail; esquecimento de senha será
    tratado pelo administrador.

### 4.2 Segurança

-   Senhas armazenadas como hash seguro (Argon2id ou bcrypt), nunca em
    texto puro.
-   Sessões validadas no servidor.
-   Cookies HTTP-only e SameSite apropriado; Secure quando houver HTTPS.
-   Proteção contra excesso de tentativas de login.
-   Páginas e APIs protegidas no servidor.

### 4.3 Permissões

-   Permissões individuais por usuário, sem papéis/grupos complexos.
-   Administrador tem acesso automático a todos os módulos, inclusive
    futuros.
-   Administrador habilita/desabilita cada módulo para os demais
    usuários.
-   Quem tem acesso ao módulo tem acesso a todas as suas funções; sem
    permissões separadas de leitura/criação/edição/exclusão.
-   Módulos não autorizados ficam ocultos no menu e dashboard; acesso
    direto a páginas/APIs também é bloqueado.
-   Definição dos módulos no código, com registro/controle no banco.

### 4.4 Interface geral

-   Dashboard inicial com cartões dos módulos permitidos.
-   Menu lateral recolhível, com os mesmos módulos autorizados.
-   Cabeçalho com usuário conectado.
-   Layout responsivo para desktop e celular.
-   Tema claro e escuro; claro como padrão e preferência salva no
    navegador.

## 5. Módulo Apontamentos

### 5.1 Cadastro

Campos: - Data. - Hora inicial. - Hora final. - Descrição livre. - Total
de horas calculado automaticamente. - Status, inicialmente `Pendente`. -
Motivo do erro, quando aplicável.

O total de horas é a diferença entre hora final e inicial. Cada
apontamento pertence a um único dia. Atividades que atravessem a
meia-noite serão divididas em dois apontamentos independentes, um para
cada data.

### 5.2 Status

  Status         Descrição
  -------------- ----------------------------------------------
  **Pendente**   Aguardando inserção no site.
  **Lançado**    Já inserido no site, aguardando conferência.
  **OK**         Conferido e aprovado no site.
  **Com Erro**   Problema durante a inserção ou conferência.

-   O usuário confere o site externo e atualiza o status manualmente na
    aplicação.
-   `Com Erro` não é definitivo enquanto o mês estiver aberto: após
    correção, pode voltar para `Pendente`, `Lançado` ou `OK`.
-   O motivo do erro poderá ser informado.
-   Somente `OK` é considerado no faturamento do mês.
-   No fechamento do mês, apontamentos que permanecerem `Com Erro` são
    excluídos do faturamento e não podem ser considerados depois.

### 5.3 Valor da hora

-   Um único valor atual por hora, configurável em Configurações.
-   O valor aplicado é o vigente no momento do faturamento do mês,
    único para todos os apontamentos `OK` daquele mês.
-   O faturamento guarda uma cópia do valor/hora utilizado.
-   Alterações futuras não modificam faturamentos anteriores.

### 5.4 Integração com Finanças PJ

-   Passar para `OK` apenas marca o apontamento como faturável; não
    gera faturamento individual.
-   Existe **um único faturamento por mês de competência**, gerado na
    ação de fechamento mensal (seção 5.5).
-   Cálculo do mês: soma das horas dos apontamentos `OK` × valor/hora
    vigente no momento do faturamento.
-   O faturamento mantém a relação com os apontamentos que o compõem e
    guarda o valor/hora utilizado.
-   A unicidade por mês é garantida no banco de dados, impedindo
    faturamento duplicado.

### 5.5 Fechamento e confirmação do faturamento mensal

O faturamento é mensal e único por mês de competência. A ação de
**fechamento do mês** executa:

1. Reunir os apontamentos `OK` do mês.
2. Apresentar o total calculado (horas × valor/hora vigente) para
   conferência.
3. Usuário confirma o valor.
4. Apontamentos envia para Finanças PJ a informação do valor que pode
   ser considerado para emissão da nota fiscal.
5. O valor confirmado é a referência para a nota fiscal emitida pelo
   contador e não pode ser alterado depois da emissão.

Regras:

-   O fechamento só é permitido quando não houver apontamento
    `Pendente` ou `Lançado` no mês. Apontamentos `Com Erro` não
    bloqueiam: são excluídos do faturamento.
-   Cada pendência tem apenas duas saídas: corrigir para `OK` (entra no
    faturamento) ou marcar como `Com Erro` (sai).
-   A nota fiscal deve ser enviada para pagamento até o dia 5 do mês
    seguinte.
-   Após o fechamento, não são aceitos novos apontamentos naquele mês
    nem mudanças de status.
-   Depois do fechamento, os apontamentos permanecem como registro
    histórico, inclusive os excluídos por erro.

### 5.6 Virada do mês

-   O mês tem dois estados: **aberto** e **fechado**.
-   Enquanto aberto, os apontamentos podem ser criados e ter o status
    alterado.
-   O fechamento é uma ação explícita do usuário e não ocorre
    automaticamente por data.
-   No fechamento, `OK` entra no faturamento, `Com Erro` é excluído e
    `Pendente` ou `Lançado` impedem o fechamento.
-   Não há transporte de apontamentos entre meses: o que não foi
    faturado no mês não é faturado depois.
-   Nenhum apontamento é excluído automaticamente; todos permanecem
    como histórico, mesmo os não faturados.

## 6. Módulo Finanças PJ

### 6.1 Saldo principal e destinação mensal

A PJ terá um saldo principal disponível e caixinhas que representam
reservas separadas. Antes do fim do mês, o saldo disponível no principal
deverá ser destinado a: - transferência para Finanças pessoais; ou - uma
ou mais caixinhas.

A intenção é que o saldo principal fique zerado após a destinação do
dinheiro disponível, sem zerar as reservas mantidas nas caixinhas.

O fechamento do mês só é permitido quando não houver despesa `Pendente`
com vencimento no mês. Todas devem estar `Pago` ou `Cancelado`.

### 6.2 Painel inicial

Exibir: 1. Saldo disponível na conta principal. 2. Total reservado nas
caixinhas. 3. Receitas do mês. 4. Despesas pendentes. 5. Despesas pagas.
6. Faturamento recebido dos Apontamentos.

Também haverá acesso ao extrato geral e às movimentações.

### 6.3 Receitas

**Faturamento dos Apontamentos** - Recebido a partir dos apontamentos
aprovados. - Vinculado aos apontamentos de origem. - O valor mensal
confirmado no fechamento é enviado a Finanças PJ para emissão da nota
fiscal (seção 5.5).

**Outras receitas** Lançamentos manuais com descrição, categoria, valor,
data de recebimento e observação opcional. Ao salvar, o valor entra no
saldo principal e no extrato geral.

### 6.4 Despesas

Serão permitidas despesas recorrentes e avulsas.

**Despesas recorrentes** terão: - Descrição. - Categoria. - Valor. - Dia
de vencimento. - Periodicidade (ex.: mensal ou anual). - Data de
início. - Data de término opcional. - Situação ativa/inativa.

O sistema gera os lançamentos conforme a recorrência, cada ocorrência
iniciando como `Pendente`.

**Despesas avulsas** serão cadastradas sem recorrência e seguirão o
mesmo controle.

Status:

  Status          Significado
  --------------- -----------------------
  **Pendente**    Aguardando pagamento.
  **Pago**        Pagamento realizado.
  **Cancelado**   Despesa cancelada.

Regras: - Cada despesa terá data de vencimento. - Pendências vencidas e
próximas do vencimento terão destaque visual. - Ao marcar como `Pago`,
registrar a data do pagamento. - O pagamento sempre sai do saldo
principal da PJ. - Registrar a saída no histórico e atualizar o resumo
mensal. - Impedir que a mesma despesa seja descontada mais de uma vez. -
Nenhuma despesa do mês pode permanecer `Pendente` no fechamento
mensal; ela deve estar `Pago` ou `Cancelado`.

### 6.5 Caixinhas/reservas

Exemplos: FGTS, Décimo Terceiro e Reserva de Emergência.

Cada caixinha terá somente: - Nome. - Descrição/finalidade. - Saldo
atual calculado pelas movimentações. - Histórico de movimentações.

Não haverá configuração de destino nem periodicidade automática. Quem
controla as finanças decide quando e quanto movimentar. Exemplo: a
reserva `Décimo Terceiro` pode acumular durante o ano e ser transferida
para Finanças pessoais em dezembro, por decisão do usuário.

### 6.6 Transferências e movimentações

Movimentações possíveis: - Saldo principal PJ → caixinha. - Caixinha →
saldo principal PJ. - Saldo principal PJ → Finanças pessoais. - Caixinha
→ Finanças pessoais, quando desejado.

Regras: - Despesas são sempre pagas pelo saldo principal. - Para pagar
uma despesa com valor reservado, primeiro transferir da caixinha para o
saldo principal e depois pagar. - Transferências entre principal e
caixinhas atualizam os dois saldos e ficam no histórico. - Transferência
da PJ para Finanças pessoais gera automaticamente uma receita pessoal. -
Saída PJ e entrada pessoal ficam vinculadas para evitar duplicidade. -
Histórico registra data, valor e descrição.

### 6.7 Extrato geral PJ

O extrato reúne todas as entradas e saídas do saldo principal: -
Receitas de faturamento. - Outras receitas. - Pagamentos de despesas. -
Transferências para Finanças pessoais. - Transferências para
caixinhas. - Resgates de caixinhas.

Filtros: - Data inicial e final. - Tipo de movimentação. - Categoria. -
Descrição.

Cada registro apresenta data, descrição, origem, valor e tipo
(entrada/saída), permitindo acompanhar o saldo após cada movimentação.

## 7. Módulo Finanças pessoais

### 7.1 Visão anual em formato de planilha

O módulo seguirá a planilha Excel utilizada pelo usuário. Cada ano terá
sua própria visão/aba, com janeiro a dezembro.

Estrutura: - Coluna Tipo/Origem. - Coluna Descrição. - Coluna Percentual
(despesas). - Colunas de janeiro a dezembro. - Grupo de despesas. -
Total de despesas. - Grupo de receitas abaixo das despesas. - Total de
receitas. - Resultado mensal (receitas − despesas). - Saldo acumulado.

### 7.2 Despesas

-   Grupo separado das receitas.
-   Tipo/Origem e Descrição livres e personalizáveis.
-   Usuário pode criar, editar e excluir classificações e descrições.
-   Exemplos de tipo/origem: Fixa, Transporte, Alimentação, Veículo,
    Investimentos, Família.
-   Linhas reordenáveis manualmente dentro do grupo.
-   Valores preenchidos mês a mês.

### 7.3 Percentual das despesas

-   Coluna fixa ao lado da descrição.
-   Percentual calculado em relação ao total de despesas do mês
    selecionado.
-   O percentual varia por mês conforme o valor daquela despesa e o
    total do mês.
-   Exemplo: despesas do mês = R\$ 6.000; despesa = R\$ 240; percentual
    = 4%.

### 7.4 Valores recorrentes

-   Possibilidade de configurar valor padrão/recorrente para uma
    despesa.
-   Sistema preenche automaticamente meses futuros ainda não
    preenchidos.
-   Cada mês permite edição individual.
-   Alterar o padrão afeta somente meses futuros; valores já registrados
    e meses anteriores permanecem inalterados.
-   Também será possível preencher valores manualmente.
-   Não haverá cadastro automático de parcelamentos; o usuário lançará
    as parcelas manualmente, mês a mês.

### 7.5 Receitas pessoais

-   Grupo separado e abaixo das despesas.
-   Tipo/Origem e Descrição livres e personalizáveis.
-   Exemplos: Pagamento PJ → Meu salário; Rendimentos → Investimentos;
    Outras receitas → Reembolso.
-   Valores recorrentes opcionais, com preenchimento futuro e edição
    individual, seguindo a lógica das despesas.
-   Linhas reordenáveis manualmente.
-   Pagamentos enviados pela PJ aparecem automaticamente como receita
    pessoal, sem segundo lançamento manual.
-   Entrada pessoal vinculada à transferência PJ para evitar
    duplicidade.

### 7.6 Resultado e saldo acumulado

-   Total de despesas e receitas calculado por mês.
-   Resultado mensal = receitas − despesas.
-   Saldo acumulado = saldo anterior + resultado do mês.
-   Saldo acumulado de dezembro é transportado automaticamente para
    janeiro do ano seguinte.
-   O histórico de cada ano permanece disponível.

### 7.7 Controle de pagamento das despesas pessoais

Cada despesa terá um status independente em cada mês. O controle de
pagamento não altera o valor usado no cálculo mensal: a despesa compõe o
total mesmo enquanto estiver pendente.

Indicadores: - **Pago:** despesa paga. - **Pendente:** aguardando
pagamento. - **Vencido:** pendente e com vencimento ultrapassado.

Regras: - Usuário marca cada ocorrência mensal como paga. - Sistema pode
registrar a data do pagamento. - Status é independente por mês; janeiro
pode estar pago e fevereiro pendente. - Status visível na própria
planilha, junto ao valor mensal. - Despesas pendentes e vencidas terão
destaque visual. - A situação de pagamento não remove a despesa do total
mensal.

### 7.8 Vencimento padrão

-   Configuração global para o dia padrão de vencimento das despesas
    pessoais.
-   Cada despesa pode ter seu próprio dia de vencimento.
-   Se o dia da despesa estiver vazio ou zerado, usar o padrão global.
-   Respeitar a quantidade de dias de cada mês, inclusive fevereiro.

## 8. Configurações identificadas

-   Valor atual da hora dos Apontamentos.
-   Dia padrão de vencimento das despesas pessoais.
-   Preferência de tema claro/escuro (armazenada no navegador).

Outras configurações poderão ser identificadas durante o detalhamento.

## 9. Integrações entre módulos

### 9.1 Apontamentos → Finanças PJ

-   Apontamentos reúne os valores dos apontamentos `OK` do mês e envia
    para Finanças PJ o valor que pode ser considerado para emissão da
    nota fiscal.
-   O faturamento é único por mês de competência e guarda o valor/hora
    utilizado e a relação com os apontamentos que o compõem.
-   O valor confirmado é a referência da nota fiscal emitida pelo
    contador.

### 9.2 Finanças PJ → Finanças pessoais

-   Transferência identificada como pagamento pessoal (ex.:
    `Pagamento pessoal` ou `Meu salário`) gera automaticamente uma
    receita pessoal.
-   Saída PJ e entrada pessoal ficam vinculadas.
-   Não será necessário lançar a receita novamente.
-   Transferências de caixinhas para o pessoal também poderão gerar
    entrada correspondente, quando realizadas.

## 10. Decisões ainda em aberto

Os itens abaixo não foram decididos e não devem ser tratados como
requisitos aprovados.

### Apontamentos/faturamento

-   Como cancelar ou corrigir uma confirmação antes da emissão da nota
    fiscal.
-   Se a trava do faturamento ocorre na confirmação interna ou na
    emissão da nota fiscal.
-   Como tratar divergência entre o valor calculado/confirmado e o
    valor efetivo da nota fiscal emitida.
-   Se o sistema deve impedir a criação de apontamento em mês já
    fechado.

### Finanças PJ

-   Detalhes de saldos iniciais, categorias e contas.
-   Regras de estorno/correção de despesas já pagas.
-   Regras de edição/exclusão de receitas e movimentações efetivadas.
-   Competência da despesa: mês do vencimento ou campo separado.
-   Como tratar despesa que não será paga até o fechamento
    (reprogramar para o mês seguinte ou cancelar).

### Finanças pessoais

-   Ainda não foi decidido se receitas terão status de recebimento
    (Pendente/Recebido).
-   Não foi definido se haverá extrato pessoal separado além da planilha
    anual.
-   Regras para editar/excluir valores recebidos automaticamente da PJ.
-   Regras para edição de anos anteriores/encerrados.

## 11. Princípios do MVP

-   Priorizar simplicidade e uso real.
-   Não implementar regras complexas antes de serem necessárias.
-   Não excluir automaticamente apontamentos não faturados; eles
    permanecem como histórico.
-   Manter histórico das movimentações financeiras.
-   Evitar duplicidade nas integrações.
-   Preservar valores históricos quando configurações futuras forem
    alteradas.
-   Não implementar auditoria completa, integração bancária, e-mail ou
    automações externas no MVP, salvo decisão posterior.

## 12. Histórico de decisões

**05/12/2026 --- versão 1.1**

-   **Despesas:** nenhuma despesa pode permanecer `Pendente` no
    fechamento do mês; deve estar `Pago` ou `Cancelado` (seções 6.1 e
    6.4).
-   **Faturamento:** existe um único faturamento por mês de
    competência. `OK` apenas marca o apontamento como faturável; o
    faturamento nasce no fechamento mensal (seções 5.4 e 5.5).
-   **Apontamentos:** não há apontamentos incluídos no mês depois do
    fechamento. `Com Erro` no fechamento é excluído do faturamento
    (seções 5.2, 5.5 e 5.6). `Pendente` e `Lançado` bloqueiam o
    fechamento; a saída é resolver para `OK` ou marcar `Com Erro`.
-   **Valor/hora:** aplica-se o valor vigente no momento do
    faturamento, único para todos os apontamentos `OK` do mês (seção
    5.3).
-   **Nota fiscal:** a informação do valor para emissão parte de
    Apontamentos e é recebida por Finanças PJ; o faturamento confirma
    o valor da nota emitida pelo contador (seções 5.5 e 9.1).

------------------------------------------------------------------------

**Nota:** este documento consolida as decisões registradas no
levantamento. Exemplos e sugestões só são requisitos quando
explicitamente aceitos. Os itens em aberto foram mantidos como
pendências para evitar que sejam interpretados como decisões
definitivas.
