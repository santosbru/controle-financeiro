# Manual do usuário — Sancho

*Você sonha, Sancho faz as contas.*

> Este manual descreve o sistema como implementado em 31/12/2026 (regras de
> negócio v1.8). Os nomes de telas e botões citados são os da aplicação.

---

## 1. Visão geral

O **Sancho** é a aplicação de apontamentos, finanças da PJ e finanças
pessoais. O nome vem de Sancho Pança, o companheiro realista de Dom Quixote,
e o símbolo é um moinho de vento.

O sistema reúne três módulos, que funcionam em sequência:

| Módulo | Para que serve |
|---|---|
| **Apontamentos** | Registrar as horas trabalhadas e acompanhar se foram lançadas e aprovadas no site externo. |
| **Finanças PJ** | Controlar o dinheiro da empresa: faturamento, despesas, caixinhas (reservas) e transferências. Não aparece no regime CLT. |
| **Finanças pessoais** | Painel, Mês, Contas e Anual. |

### 1.1 O ciclo do mês

```
Horas do mês → Fechamento → Nota fiscal → Pagamento do cliente
→ Despesas e caixinhas da PJ → Transferência para o pessoal → Planilha pessoal
```

As horas de um mês viram dinheiro no mês seguinte. Exemplo:

| Quando | O que acontece |
|---|---|
| Março | Você registra os apontamentos e confere no site externo. |
| Início de abril | Você fecha o mês de março nos Apontamentos. |
| Até 5 de abril | A nota fiscal é emitida pelo contador e registrada no sistema. |
| 15 de abril | Pagamento previsto do cliente. Você confirma o recebimento. |
| Depois do recebimento | Você paga despesas, guarda em caixinhas e transfere para o pessoal. |

Esse ciclo vale no regime **PJ**. No regime **CLT**, as horas servem só para
controle, e o salário fixo entra direto na planilha pessoal (seção 4.2).

### 1.2 Começando a usar

- O sistema **não tem saldos iniciais**. A conta principal da PJ, as
  caixinhas e o saldo acumulado pessoal começam em **zero**.
- No primeiro mês você só registra apontamentos. O dinheiro começa a
  circular quando o primeiro faturamento é recebido.
- Enquanto não houver dinheiro na PJ, as despesas da PJ ficam pendentes
  (e aparecem como vencidas, se passar a data). Isso é esperado.

---

## 2. Acesso ao sistema

O sistema funciona na rede local. Abra o navegador e acesse o endereço
informado por quem instalou, no formato `http://servidor:porta`. O nome do
servidor e a porta são definidos na instalação.

### 2.1 Primeiro acesso

Cada empresa tem os próprios usuários e dados, separados das demais. O gestor do
sistema (seção 2.6) ou quem o instalou cria a empresa e o primeiro usuário, que
é o **administrador**, e informa a você o **código da empresa**, o usuário e a
senha inicial.

1. Abra o endereço do sistema. Aparece a tela **Entrar**.
2. Informe **Empresa** (o código), **Usuário** e **Senha** e clique em
   **Entrar**.
3. Troque a senha inicial logo no primeiro acesso (seção 2.3).

### 2.2 Entrar e sair

- Entre com o código da empresa, o usuário e a senha. Não existe cadastro
  público.
- No código da empresa, tanto faz usar letras maiúsculas ou minúsculas.
- O navegador lembra o código da última empresa em que você entrou, e você pode
  trocá-lo. O usuário e a senha não são guardados pelo sistema.
- Para sair, clique em **Sair** no cabeçalho.
- A sessão termina sozinha:
  - após **8 horas sem uso**; ou
  - após **7 dias**, mesmo usando o sistema todo dia.
- Depois de **5 senhas erradas em 15 minutos**, o usuário fica bloqueado
  por 15 minutos.

### 2.3 Trocar a senha

1. No cabeçalho, clique no ícone de chave (**Trocar senha**).
2. Informe a senha atual, a nova senha e a confirmação.
3. Ao trocar a senha, as outras sessões abertas desse usuário são
   encerradas.

### 2.4 Esqueci a senha

Não há recuperação por e-mail. Peça ao administrador para redefinir a sua
senha.

### 2.5 Administração de usuários (só administrador)

Cada empresa tem até **4 usuários**. No menu, o administrador vê
**Usuários** e **Configurações**. Em **Usuários** ele pode:

- criar usuários (nome, usuário, senha inicial e módulos permitidos);
- ativar ou desativar contas (ao desativar, as sessões da conta são
  encerradas);
- redefinir senhas;
- liberar ou bloquear cada módulo para cada usuário.

Regras de permissão:

- O administrador vê todos os módulos e cuida só dos usuários da própria
  empresa.
- Quem tem acesso a um módulo pode fazer tudo dentro dele.
- Módulos sem permissão não aparecem no menu nem no dashboard.
- No regime CLT, **Finanças PJ** não aparece para ninguém, nem para o
  administrador (seção 4.2).

> A planilha de **Finanças pessoais é uma só por empresa e compartilhada**:
> todos da empresa que têm acesso ao módulo veem e editam os mesmos dados.

### 2.6 Gestão de empresas (só o gestor)

O **gestor** cadastra as empresas e controla quais podem ser usadas. Ele tem um
login próprio, separado dos usuários das empresas, e **não vê** valores,
salários nem apontamentos delas. Dos usuários, vê só o login do administrador.
O login do gestor é criado por quem administra o servidor (guia de deploy,
seção 5).

1. Abra o endereço do sistema com `/gestao` no final, como
   `http://servidor:porta/gestao`.
2. Informe o usuário e a senha de gestor. O tempo de sessão e o bloqueio por
   senha errada são os mesmos da seção 2.2.

A tela **Empresas** mostra um cartão para cada uma, com nome, situação, código,
login do administrador, schema (o lugar dela no banco), regime atual e data de
criação. Para entrar, o administrador usa o código e o login do cartão.

**Criar uma empresa:**

1. No quadro **Nova empresa**, informe o nome e o **código**. O código é usado em
   todo login e não muda depois; o nome pode ser mudado.
2. Escolha o **regime inicial**, PJ ou CLT. No CLT, quem informa o salário é o
   administrador da empresa, em Configurações (seção 4.2).
3. Informe o nome, o usuário e a senha inicial do primeiro administrador.
4. Clique em **Criar empresa** e aguarde alguns segundos.
5. Passe ao administrador o endereço do sistema, o código, o usuário e a senha
   inicial. Como você conhece essa senha, peça que ele a troque no primeiro
   acesso (seção 2.3).

**Cuidar das empresas:**

| Botão | O que faz |
|---|---|
| **Salvar** | Muda o nome da empresa. |
| **Desativar** | Bloqueia o acesso na hora, inclusive de quem está conectado. Nenhum dado é apagado. |
| **Reativar** | Devolve o acesso aos mesmos dados. |
| **Descartar** | Aparece só em uma empresa **Incompleta**, cuja criação foi interrompida. Apaga o que foi criado e libera o código. |

- Uma empresa que já ficou disponível não pode ser excluída, só desativada.
- O gestor não redefine senhas. Se o administrador de uma empresa esquecer a
  dele, quem administra o servidor a redefine (guia de deploy, seção 11).

---

## 3. Interface

- **Dashboard:** tela inicial com um cartão para cada módulo liberado.
- **Menu lateral:** os mesmos módulos; pode ser recolhido. A tela atual fica
  marcada em laranja.
- **Cabeçalho:** mostra a empresa e o usuário conectado, o botão do tema, a
  troca de senha (ícone de chave) e **Sair**. O botão ☰ abre ou recolhe o menu.
- **Tema claro ou escuro:** o padrão é claro; troque pelo ícone de sol/lua
  no cabeçalho. A escolha fica salva no navegador (em outro computador,
  você escolhe de novo).
- **Celular:** o layout se adapta. A planilha pessoal mostra **um mês por
  vez**, porque os 12 meses não cabem na tela.

---

## 4. Configurações

Só o administrador acessa a tela **Configurações**. Ela vale para a empresa
dele; as outras empresas têm as próprias configurações.

| Configuração | O que faz |
|---|---|
| **Regime de trabalho** | PJ ou CLT, com o mês em que a mudança começa e o histórico (seção 4.2). |
| **Valor da hora** (PJ) | Valor usado no fechamento dos apontamentos. O valor que vale é o que estiver configurado **no momento do fechamento**. Mudar depois não altera faturamentos já fechados. |
| **Salário mensal líquido** (CLT) | Valor que entra na linha Salário de Finanças pessoais em todos os meses CLT. |
| **Dia padrão de vencimento das despesas pessoais** | Usado para despesas pessoais que não têm dia de vencimento próprio. |
| **Integração LiveOps e Portal** | E-mail (o mesmo nos dois sistemas), senha do LiveOps, senha Orbit e os dois ids do LiveOps, usados para registrar os apontamentos e verificar a aprovação. |

Na integração, as senhas salvas nunca aparecem na tela: o campo mostra
**Senha salva**. Deixe em branco para manter a atual, ou use **Remover
senha**.

**Onde encontrar os dois ids do LiveOps:**

1. Entre no LiveOps pelo Chrome ou Edge e abra as ferramentas do
   desenvolvedor (**F12**).
2. Na aba **Aplicativo** (Application), em **Armazenamento local** (Local
   storage), escolha o endereço do LiveOps e abra o item `currentUser`.
3. O valor de `id` é o **Id do usuário no LiveOps**, e o de
   `generalSystemUserId` é o **Id do recurso técnico**.

> Esse item também guarda o seu acesso ao LiveOps. Copie só os dois números e
> não envie o restante a ninguém.

> Atenção: se você mudar o valor da hora com o mês aberto, o mês inteiro
> será calculado com o novo valor no fechamento.

### 4.1 Conectar ao LiveOps e ao portal Orbit

Os dois sistemas enviam um código por e-mail a cada login, e cada um tem a
sua conexão. Conecte ao LiveOps antes de registrar os apontamentos e ao
portal antes de verificar a aprovação.

1. Salve o e-mail e, em **Senha LiveOps**, a senha que você usa em "Entrar com Orbit (Acesso Colaborador)" na tela do LiveOps. Para o portal, preencha a **Senha Orbit**. Depois clique em **Conectar ao LiveOps** ou **Conectar ao portal Orbit**.
2. Digite os 6 dígitos recebidos no e-mail da conta e clique em **Confirmar
   código**. Você tem até 10 minutos. Se o sistema não pedir o código, a
   conexão é feita direto.
3. O cartão passa a mostrar **Conectado**, com a validade quando ela é
   conhecida.

Enquanto a conexão valer, nenhum código novo é pedido, mesmo que o sistema
seja reiniciado. Quando ela expirar, conecte de novo.

- **Conectando aos dois:** faça um de cada vez, para não trocar os códigos.
- **O código não chegou ou venceu:** clique em **Enviar outro código** e use
  só o mais recente.
- **Acesso bloqueado por excesso de tentativas:** aguarde antes de conectar
  de novo.
- **Desconectar:** encerra a conexão aqui. Trocar o e-mail encerra as
  duas; trocar ou remover uma senha encerra a do sistema dela.
- **Desistir antes de informar o código:** clique em **Cancelar**.

### 4.2 Regime de trabalho: PJ ou CLT

Cada mês da empresa é PJ ou CLT:

| | PJ | CLT |
|---|---|---|
| **Você recebe** | Pelas horas apontadas. | Um salário fixo por mês. |
| **Apontamentos** | Horas, valores e fechamento. | Só as horas, para controle. |
| **Finanças PJ** | Disponível. | Indisponível para todos. |
| **Linha Salário** | Transferências da PJ. | Salário mensal, mais as transferências da PJ do mês, se houver. |

> **Antes de mudar para CLT**, confirme os recebimentos, pague as despesas e
> transfira o saldo da PJ. Enquanto o mês atual for CLT, nada disso pode ser
> feito. Os dados não são apagados.

Para mudar o regime ou reajustar o salário:

1. Em **Configurações**, no quadro **Regime de trabalho**, escolha **PJ** ou
   **CLT**.
2. No CLT, informe o **Salário mensal líquido**. O sistema não calcula
   descontos.
3. Em **A partir de**, escolha o mês em que a mudança começa: o anterior, o atual
   ou um futuro. Os meses antes dele não mudam.
4. Clique em **Salvar**. Se a PJ ainda tiver apontamentos sem fechamento,
   faturamentos a receber, despesas pendentes ou saldo, o sistema mostra a lista e
   não salva. Resolva o que falta ou clique em **Continuar mesmo assim**.

Exemplo: em maio, você informa o salário de R$ 4.500,00 a partir de junho. Maio
continua com o valor antigo, e a linha Salário mostra R$ 4.500,00 de junho em
diante.

O **Histórico**, no mesmo quadro, mostra todas as mudanças:

- **Agendada** é uma mudança que ainda não começou. Até lá, tudo continua como
  está, inclusive o acesso a Finanças PJ.
- **Remover** desfaz uma mudança que começa no mês anterior, no atual ou em um
  futuro. Volta a valer o que estava antes dela.
- **Início** é o regime com que a empresa começou e não pode ser removido.

Um mês já faturado não pode virar CLT. Um mês PJ que ficou aberto ainda pode ser
fechado em Apontamentos, mas o faturamento só pode ser recebido quando Finanças PJ
voltar. Ao voltar para PJ, o módulo reaparece com os mesmos dados, e o valor da
hora continua salvo.

---

## 5. Apontamentos

### 5.1 Cadastrar um apontamento

1. Abra **Apontamentos** e escolha o mês com as setas ‹ ›.
2. No quadro **Novo apontamento**, informe a **data**, o **número do chamado**
   (somente dígitos), o **início** e o **fim** (formato `08:00`) e a
   **descrição**, e clique em **Adicionar**.
3. A duração é calculada sozinha (ex.: `4h30`).
4. O apontamento começa com status `Pendente`.
5. Para corrigir, use **Editar** na linha; para apagar, **Excluir**. A edição
   também permite trocar o número do chamado enquanto o mês estiver aberto.

O sistema recusa:

- cadastro ou edição sem o número do chamado;
- chamado com letras, barras, espaços internos ou mais de 20 dígitos;
- horário que se sobrepõe a outro apontamento do mesmo dia;
- hora final igual ou anterior à inicial;
- data futura;
- apontamento em mês já fechado.

**Trabalho que passa da meia-noite:** registre **dois apontamentos**, um
em cada data. O primeiro termina em `24:00`.

Exemplo: das 22:00 às 01:30 → `22:00–24:00` no dia 1 e `00:00–01:30` no
dia 2.

### 5.2 Status

| Status | Quando usar |
|---|---|
| `Pendente` | Ainda não foi lançado no site externo. |
| `Lançado` | Já foi lançado no site, aguardando conferência. |
| `OK` | Conferido e aprovado no site. **Só `OK` entra no faturamento.** |
| `Com Erro` | Houve problema no lançamento ou na conferência. Informe o motivo. |

- `Pendente` pode virar `Lançado` pelo botão **Registrar no LiveOps**
  (seção 5.2.1), e `Lançado` pode virar `OK` ou `Com Erro` pelo botão
  **Verificar no portal** (seção 5.2.2).
- Você também pode conferir o site e mudar o status manualmente: escolha o
  status na linha (e o motivo, se for `Com Erro`) e clique em **OK**.
- Enquanto o mês estiver aberto, `Com Erro` pode voltar para `Pendente`,
  `Lançado` ou `OK`.

#### 5.2.1 Registrar no LiveOps (só administrador)

Antes, conecte ao LiveOps em Configurações (seção 4.1).

1. Clique em **Registrar no LiveOps**. A lista mostra os apontamentos
   `Pendente` do mês. Nada é enviado ainda.
2. Desmarque o que não quer lançar. Fim de semana e feriado nacional já vêm
   desmarcados, porque seriam lançados como hora normal. Feriados estaduais e
   municipais não são reconhecidos: confira.
3. Clique em **Lançar selecionados** e aguarde o resumo.

Tudo é lançado como mensagem privada, hora normal e perfil Abap. Hora extra
deve ser lançada direto no LiveOps.

| Resultado | Como fica | O que fazer |
|---|---|---|
| Lançado | `Lançado` | Verifique a aprovação no portal (seção 5.2.2). |
| Recusado pelo LiveOps | `Com Erro`, com o motivo | Corrija e volte para `Pendente` para lançar de novo. |
| Não enviado | `Pendente`, com aviso | Veja o aviso: chamado não encontrado ou finalizado, conta não alocada, outro mês, término em `24:00`, possível duplicidade ou conexão expirada. |
| Sem confirmação | `Lançado`, com aviso | Confira no LiveOps. Se não estiver lá, volte para `Pendente`. |

Se a conexão expirar no meio do envio, o que já foi lançado fica `Lançado` e
o restante continua `Pendente`. Conecte de novo e registre os que faltaram.

> Atenção: voltar para `Pendente` um apontamento que já está no LiveOps
> pode duplicar as horas. Editar ou excluir aqui também **não** altera o que
> já foi lançado lá. Se um lançamento foi reprovado, veja a seção 5.2.2.

#### 5.2.2 Verificar no portal (só administrador)

Antes, conecte ao portal Orbit em Configurações (seção 4.1).

Clique em **Verificar no portal** e aguarde o resumo. O sistema procura no
portal cada apontamento `Lançado` do mês, pela data, início e fim. É só uma
consulta: nada é alterado no portal.

| No portal | Como fica | O que fazer |
|---|---|---|
| Aprovado | `OK` | Nada. |
| Aguardando aprovação ou em processamento | `Lançado` | Verifique de novo mais tarde. |
| Reprovado ou com erro | `Com Erro`, com o motivo | Corrija, como explicado abaixo. |
| Não encontrado, repetido, em outro chamado ou com status desconhecido | `Lançado`, com aviso | Confira no portal e, se preciso, mude o status manualmente. |

Se a conexão expirar no meio, o que já foi verificado mantém o resultado e o
restante continua `Lançado`. Conecte de novo e verifique outra vez.

**Como corrigir um reprovado:**

1. Corrija o lançamento no próprio LiveOps.
2. Se a data ou o horário mudou, use **Editar** para deixar igual aqui.
3. Mude o status para `Lançado` e verifique de novo depois. Não volte para
   `Pendente`, para não lançar as horas outra vez.

Um apontamento já `OK` não é verificado de novo. Se a aprovação for desfeita
no portal, mude o status manualmente antes de fechar o mês.

### 5.3 Fechar o mês

O fechamento gera o faturamento do mês. É uma ação sua; o sistema não
fecha sozinho.

Só os meses **PJ** são fechados. Em um mês **CLT**, a tela mostra as horas por
status e por chamado, sem valores nem o botão de fechar (seção 4.2).

**Antes de fechar**, todo apontamento do mês precisa estar `OK` ou
`Com Erro`. Se houver algum `Pendente` ou `Lançado`, o fechamento é
recusado.

Passo a passo:

1. Abra **Apontamentos** e escolha o mês.
2. Nos cartões do topo da tela, confira as horas e a quantidade de
   apontamentos de cada status: `OK`, `Pendente`, `Lançado` e `Com Erro`. Só
   as horas `OK` entram no faturamento. No quadro **Fechamento**, o valor da hora e o valor do faturamento (arredondado
   uma vez, com 2 casas) começam **ocultos** como `R$ ****`; clique no ícone de
   olho para mostrá-los e clique de novo para ocultar. O quadro mostra ainda as
   horas por chamado (quantidade de apontamentos e total de cada chamado `OK`)
   e também lista o que impede o fechamento (pendentes, mês anterior aberto,
   valor da hora não definido).
3. Clique em **Fechar mês** e confirme na mensagem que mostra o valor.
4. O faturamento aparece em **Finanças PJ** como `Aguardando pagamento`.

Depois do fechamento:

- O mês fica **somente leitura**: não dá para criar, editar ou excluir
  apontamentos nem mudar status.
- Apontamentos `Com Erro` ficam **fora do faturamento para sempre**. Não
  existe passar horas para o mês seguinte.
- Todos os apontamentos continuam guardados como histórico.
- Cada mês tem **um único faturamento**.
- Os meses são fechados **em ordem**: só dá para fechar março depois de
  fechar fevereiro (meses CLT ou sem nenhum apontamento não contam).

### 5.4 Cancelar um fechamento

Se você fechou o mês por engano:

- É possível **cancelar o fechamento enquanto a nota fiscal não tiver sido
  registrada**.
- Só dá para cancelar o **último mês fechado**. Se fevereiro e março estão
  fechados, cancele março antes de cancelar fevereiro.
- Use o botão **Cancelar fechamento** no quadro de fechamento do mês.
- Ao cancelar, o faturamento é desfeito e o mês volta a ficar aberto.
- Depois de registrar a nota, o fechamento **não pode mais ser
  cancelado**.

---

## 6. Finanças PJ

Este módulo fica indisponível enquanto o mês atual for CLT (seção 4.2).

### 6.1 Painel

Ao abrir **Finanças PJ**, o menu lateral mostra as telas do módulo:
Painel, Faturamentos, Despesas do mês, Despesas recorrentes, Receitas e
transferências, Caixinhas, Extrato e Categorias.

O **Painel** mostra:

1. saldo disponível na conta principal;
2. total guardado nas caixinhas (e o saldo de cada uma);
3. receitas do mês (o que **entrou** no saldo principal no mês);
4. despesas pendentes e despesas pagas do mês;
5. faturamentos a receber (com previsão e atraso);
6. despesas do mês atual vencidas ou que vencem nos próximos 5 dias.

As despesas de outros meses ficam em **Despesas do mês**. As recorrentes só
entram no Painel depois de geradas (seção 6.4).

> **Regra geral:** nenhum saldo da PJ pode ficar negativo, nem o principal
> nem as caixinhas. Qualquer operação que deixaria um saldo negativo é
> recusada.

### 6.2 Faturamento, nota fiscal e recebimento

Depois do fechamento dos apontamentos, o faturamento segue estas etapas:

| Etapa | O que você faz | Status |
|---|---|---|
| 1. Faturamento criado | Nada; ele vem do fechamento. | `Aguardando pagamento` |
| 2. Nota fiscal | Em **Faturamentos**, informe o **número** e a **data de emissão** e clique em **Registrar** (até o dia 5 do mês seguinte). O valor é o do faturamento e não muda. | `Aguardando pagamento` |
| 3. Recebimento | Com a nota registrada e o dinheiro na conta, informe a **data real** na coluna Recebimento e clique em **Confirmar**. | `Recebido` |

- O dinheiro **só entra no saldo principal quando você confirma o
  recebimento**.
- Se passar do dia 15 sem confirmação, o faturamento aparece como
  **atrasado**.
- Na primeira versão, o recebimento é sempre **integral**: o valor
  recebido é igual ao valor do faturamento, em um único pagamento.
  Recebimento parcial não existe nesta versão.

### 6.3 Outras receitas

A receita normal da PJ é só o faturamento dos apontamentos. Use **Outras
receitas** apenas em casos raros (por exemplo, juros ou reembolso).

1. Abra **Receitas e transferências**, quadro **Outra receita (uso raro)**.
2. Informe descrição, categoria, valor, data do recebimento e, se quiser,
   uma observação.
3. Clique em **Lançar**: o valor entra no saldo principal e no extrato.

### 6.4 Despesas

Existem dois tipos:

| Tipo | Como funciona |
|---|---|
| **Recorrente** | Cadastrada em **Despesas recorrentes**: descrição, categoria, valor, dia de vencimento, periodicidade (mensal ou anual), data de início, data de término opcional e situação ativa/inativa. |
| **Avulsa** | Uma despesa única, criada em **Despesas do mês** (quadro **Nova despesa avulsa**). |

**Gerar as despesas recorrentes do mês**

- Em **Despesas do mês**, as despesas recorrentes são geradas quando você
  abre o mês (até o mês atual), ou pelo botão **Gerar despesas do mês**
  (útil para adiantar um mês futuro).
- Gerar de novo o mesmo mês **não duplica** nada.
- Cada despesa gerada começa como `Pendente`.
- Editar uma recorrência só muda os meses **ainda não gerados**.
- Inativar uma recorrência não mexe nas despesas já geradas (se não for
  pagar, cancele-as).
- Vencimento no dia 31 (ou 29/30) em mês mais curto: vale o **último dia do
  mês**.
- Despesa **anual** vence no mês da data de início.

**Status da despesa**

| Status | Significado |
|---|---|
| `Pendente` | Aguardando pagamento. |
| `Pago` | Paga; a data do pagamento é registrada. |
| `Cancelado` | Não será paga. |

**Pagar uma despesa**

1. Em **Despesas do mês**, informe a data do pagamento na linha da despesa
   e clique em **Pagar**.
2. O valor sai do **saldo principal**. Se o saldo não for suficiente, o
   pagamento é recusado.
3. Despesa pendente pode ser editada (**Editar**); uma ocorrência
   recorrente pode ser **cancelada** (e reativada); uma avulsa pode ser
   **excluída**. Ao editar uma recorrente, o vencimento precisa continuar no
   mesmo mês.

Observações:

- Despesas vencidas ou perto do vencimento aparecem destacadas.
- Uma despesa não pode ser paga duas vezes.
- Despesas pendentes não travam nada; ficam pendentes até serem pagas ou
  canceladas.
- Impostos (como o DAS) e honorários do contador são lançados como
  **despesas comuns**.
- A despesa pertence ao mês do seu vencimento.

### 6.5 Caixinhas (reservas)

Exemplos: FGTS, Décimo Terceiro, Reserva de Emergência.

- Cada caixinha tem nome, descrição, saldo e histórico.
- Não há regras automáticas: você decide quando e quanto guardar ou
  retirar.
- O saldo de uma caixinha não pode ficar negativo.
- Uma caixinha **com saldo** não pode ser excluída nem inativada. Retire o
  dinheiro antes.
- Uma caixinha que já teve movimentações não pode ser excluída (para não
  perder o histórico): inative-a.
- Enquanto uma caixinha está **inativa**, os lançamentos dela não podem ser
  editados, excluídos nem ajustados. Reative-a antes de corrigir.

### 6.6 Transferências

| De | Para | Observação |
|---|---|---|
| Principal | Caixinha | Guardar dinheiro. |
| Caixinha | Principal | Por exemplo, para pagar uma despesa. |
| Principal | Pessoal | Entra automaticamente na linha **Salário** da planilha pessoal. |
| Caixinha | Pessoal | Também entra na linha **Salário**. |

- Faça as transferências em **Receitas e transferências**, quadro
  **Transferir**: escolha a conta de origem (o saldo aparece ao lado), o
  destino (**Pessoal (linha Salário)**, o principal ou uma caixinha), o
  valor e a data.
- Despesas são sempre pagas pelo principal. Para usar dinheiro de uma
  caixinha, transfira primeiro para o principal e depois pague.
- Você não precisa lançar nada na planilha pessoal: a receita aparece lá
  sozinha.

### 6.7 Destinação do saldo no fim do mês (orientação)

A orientação é, antes do fim do mês, destinar o saldo do principal para o
pessoal ou para caixinhas. **O sistema não obriga nem confere isso.**

Dica: como o faturamento costuma entrar por volta do dia 15, deixe no
principal o valor das despesas que vencem antes disso.

### 6.8 Corrigir um lançamento

Vale para receitas, pagamentos de despesas e transferências.

| Situação | Como corrigir |
|---|---|
| Lançamento **do mês atual** | Em **Receitas e transferências**, na lista do mês, use **Editar** ou **Excluir**. Os saldos são recalculados. Excluir um pagamento devolve a despesa para `Pendente`; excluir um recebimento devolve o faturamento para aguardando. |
| Lançamento **de mês anterior** | Ele fica somente leitura. Na lista daquele mês, use **Ajustar** e informe a **diferença no valor do lançamento**: positiva se o valor certo era maior, negativa se era menor. O ajuste entra no mês atual, ligado ao original. |

Exemplo: em maio você descobre que um pagamento de abril foi lançado
R$ 50,00 a menos. Ajuste com `50,00`: o extrato mostra uma saída de
R$ 50,00 em maio.

- O recebimento de faturamento é sempre integral: não pode ser editado nem
  ajustado (só excluído, no mesmo mês).

- A correção é recusada se deixar algum saldo negativo ou se envolver uma
  caixinha inativa (reative-a antes).
- O lançamento somado aos seus ajustes não pode ficar **abaixo de zero**. Para
  anular um lançamento de R$ 300,00 de mês anterior, ajuste com `-300,00`. O
  limite vale também ao editar ou excluir um ajuste.
- Corrigir uma transferência para o pessoal atualiza também a linha
  Salário da planilha pessoal. Se a correção for um ajuste de mês anterior,
  a diferença entra na linha Salário do **mês do ajuste**; o mês antigo não
  muda.

### 6.9 Extrato

O extrato mostra todas as entradas e saídas do saldo principal:
faturamentos recebidos, outras receitas, pagamentos de despesas,
transferências para o pessoal e para caixinhas, resgates de caixinhas e
ajustes.

- Filtros: data inicial e final, tipo de movimentação, categoria e
  descrição.
- Cada linha mostra data, tipo (origem), descrição, categoria, valor
  (entradas em verde, saídas em vermelho, com sinal) e o saldo depois da
  movimentação. O saldo após cada linha considera todo o histórico, mesmo
  com filtros.

### 6.10 Categorias

Existe uma lista única de categorias para receitas e despesas da PJ, que
você pode editar. Ela é separada dos Tipos/Origens da planilha pessoal.

---

## 7. Finanças pessoais

O menu **Finanças pessoais** tem quatro telas, compartilhadas por todos com
acesso ao módulo:

| Tela | O que mostra |
|---|---|
| **Painel** | Resumo do mês corrente, alertas de vencimento e Contas. |
| **Mês** | Editor completo do mês: despesas, receitas, valores, pagamentos e compromissos. |
| **Contas** | Reservas pessoais com saldo e histórico. |
| **Anual** | A visão do ano inteiro, somente leitura. |

### 7.1 A tela Anual

- A visão anual fica na aba **Anual** (`/pessoal/planilha`).
- A Anual é **somente leitura**: mostra o ano inteiro, mas não altera
  valores, status, linhas nem compromissos. Toda edição fica no **Mês**.
- Existe **uma planilha só por empresa, compartilhada** por todos com acesso ao
  módulo.
- Cada ano tem sua própria visão, de janeiro a dezembro, só com as linhas
  que têm valor ou compromisso naquele ano.
- Ao trocar de ano, o **mês de referência** escolhido é mantido.

Estrutura:

| Parte | Conteúdo |
|---|---|
| Colunas | Nome da linha, os 12 meses e o **Total do ano**. |
| Nome da linha | Descrição e, abaixo dela, o Tipo/Origem e o percentual (despesas). |
| Grupo de despesas | O total de despesas fica na linha **Despesas**, seguido das linhas de despesa. |
| Grupo de receitas | Abaixo das despesas, com o total na linha **Receitas**. |
| Rodapé | Resultado do mês e saldo acumulado. |

Como ler a tabela:

- Os valores estão em reais; o "R$" aparece só no cabeçalho.
- Um traço (**–**) significa que não há valor naquele mês ou que o total é
  zero.
- O **mês de referência** fica destacado de cima a baixo. Para mudar, clique
  no nome de outro mês no cabeçalho.
- O **Total do ano** soma de janeiro a dezembro. O saldo acumulado não tem
  total do ano, porque ele já é uma soma de mês a mês.
- Passe o mouse sobre uma linha para destacá-la e acompanhar os valores.
- Em monitores largos a tabela usa mais espaço da tela. Em janelas menores,
  role para o lado; o nome da linha continua visível.
- No celular, a Anual mostra um mês por vez, sem o Total do ano; use as
  setas para trocar de mês.

### 7.2 Linhas de despesa e de receita

- Tipo/Origem e Descrição são livres (exemplos de despesa: Fixa,
  Transporte, Alimentação, Veículo, Investimentos, Família).
- **Quando cada linha aparece:**

  | Tipo | Aparece |
  |---|---|
  | **Avulsa** | Só nos meses em que tem valor. |
  | **Recorrente** | Do mês de início em diante, até ser encerrada. |
  | **Parcelada** | Da primeira à última parcela. |

  Um mês com valor digitado sempre mostra a linha.
- **Despesa ou receita avulsa:** na aba **Mês**, abra o mês desejado e use o
  quadro **Nova linha**, informando a descrição e o valor. O lançamento vale
  só para aquele mês. Se você repetir uma avulsa idêntica (grupo,
  Tipo/Origem, descrição e dia de vencimento) em outro mês, o sistema usa a
  mesma linha, e ela aparece uma única vez na Anual.
- **Contas de todo mês com valor variável** (luz, água): cadastre em
  **Recorrentes** com um valor estimado e ajuste o valor em cada mês.
- As setas mudam a ordem das linhas. Em **Editar** você altera
  Tipo/Origem, descrição e dia de vencimento, encerra ou exclui a linha.
  Nas avulsas, também pode **torná-la recorrente ou parcelada**; os valores
  já lançados são mantidos.
- Para preencher um valor, digite na célula do mês (ex.: `1.200,00`) e
  saia do campo ou tecle Enter: ele é salvo na hora. Apague o conteúdo
  para limpar o mês. Uma avulsa sem valor sai da lista daquele mês.
- **Excluir ou encerrar uma linha:**
  - linha sem valores em meses bloqueados: pode ser excluída, com
    confirmação;
  - linha com valores em meses bloqueados: não é excluída, é **encerrada a
    partir de um mês**. Ela some desse mês em diante e o histórico
    continua na planilha.
- **Quais meses você pode alterar:** o mês atual, o mês anterior e os
  meses futuros. Os mais antigos ficam bloqueados, inclusive para marcar
  pagamento.

  | Mês atual | Pode alterar | Bloqueado |
  |---|---|---|
  | Março | Fevereiro, março e seguintes | Janeiro e anteriores |
  | Janeiro | Dezembro do ano anterior, janeiro e seguintes | Novembro e anteriores |
  | Fevereiro | Janeiro, fevereiro e seguintes | Dezembro e anteriores |

### 7.3 Valores recorrentes e parcelamentos

Na aba **Mês**, a sub-aba **Recorrentes** reúne os compromissos:

- **Recorrência sem fim:** informe o valor e o mês de início, e deixe o
  fim vazio. O sistema preenche os meses vazios a partir do início e
  continua todo mês.
- **Parcelamento:** informe o valor da parcela, o início e o fim. O
  sistema preenche somente os meses entre o início e o fim, inclusive.
- **Um compromisso por linha.** Para duas compras parceladas diferentes,
  use duas linhas.
- Cada mês continua editável individualmente na sub-aba **Do mês**.
- Mudar o valor só atualiza os meses **futuros** que vieram do compromisso e
  não estão pagos. O mês corrente, o anterior, os meses digitados e os pagos
  mantêm o valor. Vale para despesas e receitas.
- Se o novo valor também vale para o mês corrente, altere esse mês na sub-aba
  **Do mês**.
- Ao salvar, os meses editáveis que estiverem vazios dentro do período são
  preenchidos com o valor do compromisso.
- Se o início for anterior ao primeiro mês editável, os meses já
  bloqueados não são preenchidos; o valor começa no primeiro mês da
  janela de edição.
- Ao terminar o parcelamento, a linha deixa de aparecer nos meses
  seguintes. O histórico é mantido e ela continua em **Recorrentes** com a
  situação **Encerrado**.
- Os valores que vieram do compromisso aparecem como **(valor do
  compromisso)**.

### 7.4 Percentual das despesas

O percentual mostra quanto cada despesa representa no total de despesas
do mês de referência.

- Na **Anual**, clique no nome do mês no cabeçalho para usá-lo como **mês
  de referência**. O percentual aparece abaixo do nome da despesa e é
  recalculado sem alterar nenhum valor.
- No **Mês**, o percentual usa o mês que está sendo editado.

Exemplo: total do mês R$ 6.000, despesa de R$ 240 → **4%**.

### 7.5 Status de pagamento

Cada despesa tem um status separado em cada mês:

| Indicador | Significado |
|---|---|
| **Pago** | Você clicou no quadradinho ao lado do valor; a data do pagamento é registrada. Clique de novo para voltar a pendente. |
| **Pendente** | Ainda não foi paga. |
| **Vencido** | Pendente e com o vencimento já passado. |

- O status é alterado na aba **Mês**, junto do valor. Na **Anual** ele
  aparece somente como indicador de leitura.
- Só é possível marcar pagamento em meses com valor preenchido.
- A despesa **conta no total do mês mesmo pendente**.

**Vencimento:** cada despesa pode ter seu dia de vencimento. Se não tiver,
vale o dia padrão das Configurações. Em meses mais curtos, vale o último
dia do mês.

### 7.6 Linha Salário

- As transferências da PJ (do principal ou de caixinhas) entram
  automaticamente na linha **Salário**, no grupo de receitas.
- Várias transferências no mesmo mês **somam na mesma célula**.
- Em um mês **CLT**, o salário de Configurações entra sozinho na mesma célula e
  soma com as transferências do mês, se houver. Exemplo: salário de R$ 4.000,00
  mais transferência de R$ 1.000,00 = R$ 5.000,00.
- **Tipo/Origem** mostra **PJ** ou **CLT**. Passe o mouse sobre o valor, na tela
  Mês, para ver onde corrigi-lo.
- A célula **não pode ser editada à mão**. Corrija a transferência em Finanças PJ
  (seção 6.8) ou o salário em Configurações (seção 4.2).
- A linha Salário não tem valor recorrente, não pode ser excluída nem
  renomeada.

### 7.7 Resultado e saldo acumulado

- **Resultado do mês** = receitas − despesas.
- **Saldo acumulado** = saldo do mês anterior + resultado do mês.
- O saldo de dezembro passa automaticamente para janeiro do ano seguinte.
- Como inclui despesas pendentes, o saldo acumulado é uma **projeção**,
  não o dinheiro que está na conta. No começo do uso ele pode ficar
  negativo.

### 7.8 Painel

O Painel é a primeira tela de Finanças pessoais e resume o **mês corrente**:

- **Quatro totais:** despesas do mês, receitas do mês, resultado e saldo
  acumulado (projeção).
- **Guardado nas Contas:** cartão único com o total e o saldo de cada Conta
  ativa, o atalho **Gerenciar Contas** e, quando há mais de cinco Contas,
  **Ver todas**.
- **Alertas:** despesas pendentes vencidas ou que vencem em até 5 dias.
  Clique em uma delas para abrir a aba **Mês**.
- **Pago × pendente:** quanto das despesas do mês já foi pago e quanto
  ainda está pendente.

O cartão **Guardado nas Contas** aparece **separado** do saldo acumulado:
guardar dinheiro em uma Conta não muda o resultado nem a projeção da
planilha.

### 7.9 Mês

A aba **Mês** é o editor completo do mês escolhido. Ela tem duas
sub-abas:

- **Do mês:** lista as despesas e as receitas do mês, com vencimento,
  Tipo/Origem, valor, status e percentual das despesas. Aqui você altera o
  valor daquele mês, marca ou desmarca pagamentos, cria linhas avulsas
  e pode editar, reordenar, encerrar ou excluir uma linha.
- **Recorrentes:** cadastra e edita os compromissos (seção 7.10).

Regras da sub-aba **Do mês**:

- Use as setas para navegar entre os meses.
- A lista mostra só as linhas que pertencem ao mês (seção 7.2). Um
  compromisso ativo aparece mesmo que você tenha apagado o valor do mês.
- Os totais de despesas e receitas, o resultado e o saldo acumulado
  aparecem abaixo das listas.
- Meses fora da janela de edição (seção 7.2) aparecem **somente para
  leitura**.

### 7.10 Recorrentes e total da dívida

A sub-aba **Recorrentes** lista os compromissos de despesas e de receitas
separadamente. Cada item mostra descrição, Tipo/Origem, valor, início, fim
(ou **sem fim**) e situação. As linhas avulsas não aparecem aqui.

- **Novo compromisso:** escolha o grupo, informe Tipo/Origem, descrição,
  valor, início e, se for parcelamento, o fim.
- **Editar:** altera valor, início e fim do compromisso.
- **Encerrar compromisso:** para as cobranças futuras e mantém os valores
  já lançados. A linha passa a ser avulsa: aparece só nos meses com valor.
- **Excluir:** remove a linha e todos os valores dela, com confirmação.
  Se houver valores em meses bloqueados a exclusão é recusada; nesse caso
  use **Encerrar** na sub-aba Do mês (a linha vai para **Fora de uso**).
- **Fora de uso:** lista recolhida no fim da tela, com as linhas encerradas
  e as que não têm compromisso nem valor. Nela você pode **Editar** para
  configurar um compromisso ou **Excluir**. Ela só aparece quando há linhas.
- **Reabrir:** aparece nas linhas **encerradas**; a linha volta como avulsa,
  nos meses em que tem valor.
- A linha **Salário** aparece somente para leitura: ela vem da PJ ou do salário
  CLT e não aceita recorrência nem parcelamento.

Totais exibidos:

| Total | Como é calculado |
|---|---|
| **Compromisso recorrente / mês** | Soma dos valores configurados das despesas recorrentes sem fim já iniciadas no mês corrente. Receitas não entram. |
| **Dívida parcelada restante** | Soma das parcelas de despesas do mês corrente até o fim, excluindo as pagas. Receitas não entram. |
| **Total / Restante da linha** | Total contratado no período e quanto ainda falta pagar. |

### 7.11 Contas (reservas pessoais)

As **Contas** são reservas pessoais separadas da planilha, como uma
"caixinha" pessoal. Cada Conta tem nome, descrição opcional, saldo e
histórico próprio.

- **Guardar** entra no saldo; **Resgatar** sai do saldo. Informe data, valor
  e uma descrição opcional.
- O saldo **nunca fica negativo**: resgatar mais do que existe é recusado.
- No **histórico** de cada Conta você vê data, tipo, valor e descrição, e
  pode **editar ou excluir** uma movimentação. O saldo é recalculado e a
  operação é recusada se deixaria a Conta negativa.
- **Excluir ou inativar:**
  - Conta com saldo diferente de zero: não pode ser inativada nem excluída.
    Resgate o saldo antes.
  - Conta com histórico e saldo zero: não pode ser excluída, mas pode ser
    **inativada**.
  - Conta sem movimentações: pode ser excluída, com confirmação.
  - Conta inativa não recebe Guardar nem Resgatar, e o histórico dela não
    pode ser corrigido; para voltar a usar, marque **Ativa**.
- Guardar ou resgatar **não altera** o resultado nem o saldo acumulado da
  planilha. Por isso o Painel mostra o total nas Contas no cartão
  **Guardado nas Contas**, separado do saldo acumulado.

---

## 8. Perguntas frequentes

**Não consigo entrar: "Empresa, usuário ou senha inválidos."**
A mensagem é a mesma para qualquer um dos três e também para uma empresa
desativada. Confira primeiro o código da empresa: ele pode ter sido lembrado de
outro acesso. Se estiver certo, peça ao administrador para redefinir a sua senha.

**Não consigo fechar o mês.**
O quadro **Fechamento** mostra o que falta. Se ainda há apontamentos
`Pendente` ou `Lançado`, o administrador pode usar **Registrar no LiveOps** e
**Verificar no portal** (seções 5.2.1 e 5.2.2). Ou confira no site externo e
mude cada um para `OK` ou `Com Erro`.

**Fechei o mês errado.**
Se a nota fiscal ainda não foi registrada, cancele o fechamento
(seção 5.4). Depois da nota, não é possível.

**Esqueci de registrar um apontamento e o mês já está fechado.**
Se a nota ainda não foi registrada, cancele o fechamento, inclua o
apontamento e feche de novo. Depois da nota, o apontamento não pode mais
entrar no faturamento.

**Não consigo pagar uma despesa.**
O saldo principal não é suficiente. Confirme se o faturamento já foi
recebido ou transfira dinheiro de uma caixinha para o principal.

**O faturamento aparece como atrasado.**
Passou do dia 15 e o recebimento não foi confirmado. Se o dinheiro já
entrou, confirme o recebimento com a data real.

**Errei um valor lançado no mês passado.**
Lançamentos de meses anteriores não podem ser editados. Crie um
lançamento de ajuste no mês atual (seção 6.8).

**O valor do Salário na planilha pessoal está errado.**
Ele vem das transferências da PJ e, nos meses CLT, do salário em Configurações.
Corrija na origem (seção 7.6); a planilha atualiza sozinha.

**Finanças PJ sumiu do menu.**
O mês atual é CLT, e nesse regime o módulo fica indisponível para todos. Os dados
continuam guardados e reaparecem quando o regime voltar a ser PJ (seção 4.2). Se o
regime for PJ, peça ao administrador para conferir a sua permissão.

**O sistema avisa que o salário não foi informado.**
O regime é CLT, mas falta o salário. O administrador o informa em **Configurações**
(seção 4.2). Até lá, ele não entra na linha Salário.

**Não consigo excluir uma caixinha.**
Ela ainda tem saldo (transfira o dinheiro para o principal ou para o
pessoal) ou já teve movimentações (nesse caso, inative-a).

**Não consigo excluir uma Conta pessoal.**
A Conta ainda tem saldo (resgate o saldo antes) ou já teve movimentações
(nesse caso, inative-a em vez de excluir).

**Guardei dinheiro em uma Conta. Por que o saldo acumulado não mudou?**
As Contas são reservas separadas da planilha. Guardar ou resgatar não altera
o resultado nem o saldo acumulado; o total das Contas aparece em um cartão
próprio no Painel.

**Gerei as despesas do mês duas vezes. Duplicou?**
Não. Gerar de novo o mesmo mês não cria despesas repetidas.

**O sistema pediu login de novo.**
A sessão expira após 8 horas sem uso ou após 7 dias. Ela também termina
quando a senha é trocada em outro computador ou redefinida pelo
administrador.

**Posso importar minha planilha Excel ou exportar os dados?**
Não. O sistema ainda não importa nem exporta dados.

---

## 9. Glossário

| Termo | Significado |
|---|---|
| **Empresa** | Quem usa o sistema, com usuários, configurações e dados próprios. Uma instalação pode ter várias. |
| **Código da empresa** | Identificação usada no login, como `santos-bnr`. Não muda. |
| **Gestor** | Quem cadastra e desativa empresas, com login próprio e sem acesso aos dados delas. |
| **Regime de trabalho** | PJ (recebe pelas horas) ou CLT (salário fixo). Definido por mês em Configurações. |
| **Apontamento** | Registro de um período de trabalho em um dia, vinculado a um número de chamado. |
| **LiveOps** | Sistema externo onde as horas são lançadas. |
| **Portal Orbit** | Sistema externo onde a gerência aprova as horas lançadas. |
| **Conexão** | Acesso ao LiveOps ou ao portal feito com o código enviado por e-mail; vale até expirar. |
| **Fechamento** | Ação que encerra o mês dos apontamentos e gera o faturamento. |
| **Faturamento** | Valor do mês: horas `OK` × valor da hora. Único por mês. |
| **Nota fiscal** | Documento emitido pelo contador com base no faturamento; registrado no sistema com número e data. |
| **Recebimento** | Confirmação de que o cliente pagou; é quando o dinheiro entra no saldo da PJ. |
| **Saldo principal** | Dinheiro disponível da PJ, de onde saem os pagamentos. |
| **Caixinha** | Reserva separada dentro da PJ. |
| **Transferência para o pessoal** | Saída da PJ que vira receita na linha Salário. |
| **Lançamento de ajuste** | Correção de um lançamento de mês anterior, feita no mês atual. |
| **Competência** | Mês ao qual um valor pertence (para despesas da PJ, o mês do vencimento). |
| **Linha avulsa** | Linha pessoal sem recorrência nem parcelamento; aparece só nos meses com valor. |
| **Compromisso** | Recorrência sem fim ou parcelamento configurado em uma linha pessoal. |
| **Recorrência sem fim** | Compromisso com valor e início, sem mês de término; continua todo mês. |
| **Parcelamento** | Compromisso com valor, início e fim; vale somente no período. |
| **Dívida parcelada restante** | Soma das parcelas de despesas do mês corrente até o fim, sem as já pagas. |
| **Total do ano** | Coluna da tela Anual com a soma de janeiro a dezembro. |
| **Mês de referência** | Mês escolhido no cabeçalho da tela Anual para calcular o percentual das despesas. |
| **Conta pessoal** | Reserva pessoal com saldo e histórico próprios; o dinheiro guardado não entra no saldo acumulado da planilha. |
| **Saldo acumulado** | Soma dos resultados mensais da planilha pessoal; é uma projeção. |
| **Anual** | Tela de Finanças pessoais com a visão do ano inteiro, somente leitura. |
| **Mês** | Editor do mês selecionado: despesas, receitas, pagamentos e compromissos. |
