# Design

## Context

Ver `proposal.md` — Why. A tela `financeiro/src/app/(app)/apontamentos/page.tsx`
é um Server Component e hoje monta o resumo com `resumoFechamento`, que já
devolve as listas `pendentes`, `ok` e `comErro`, os minutos `OK`, o valor/hora e
o valor do faturamento. Não há totais por status nem controle de ocultação.

O projeto já usa componentes cliente pontuais (`form-acao.tsx`, `celula.tsx`) e
tem `lucide-react` disponível para o ícone de olho. Não há mudança de banco,
rota ou cálculo de faturamento.

## Goals / Non-Goals

**Goals:**

- Exibir duração e quantidade de apontamentos dos quatro status.
- Ocultar e mostrar valor/hora e faturamento com um botão de olho acessível.
- Manter o restante da tela como Server Component.
- Cobrir os totais por status com teste de serviço.

**Non-Goals:**

- Proteger os valores contra inspeção do HTML, das ferramentas do navegador ou
  do payload da página.
- Persistir a preferência de ocultação entre recarregamentos ou sessões.
- Alterar o fechamento, o cálculo do faturamento ou a lista de apontamentos.

## Decisions

### Totais por status calculados no serviço

Estender `resumoFechamento` com um mapa `porStatus` no formato
`Record<StatusApontamento, { minutos: number; apontamentos: number }>`,
preenchido a partir da mesma lista `aps` já carregada. A tela escolhe a ordem de
exibição `OK`, `Pendente`, `Lançado`, `Com Erro`.

- **Por quê:** mantém a regra em um único lugar, evita recomputar nas páginas e
  permite testar os totais diretamente no serviço, como já ocorre com
  `porChamado`.
- **Alternativa descartada:** calcular os totais dentro do JSX a partir das
  listas já retornadas. Funciona, mas espalha regra de negócio na camada de
  apresentação e dificulta o teste.

### Componente cliente só para os valores financeiros

Criar um componente cliente pequeno (`ocultar-valores.tsx`) que recebe os
valores já formatados e renderiza o trecho `Valor/hora` e
`Valor do faturamento`, com um `Button` `variant="ghost"` `size="icon"` ao lado.
O estado começa em `true` (oculto) e alterna entre `Eye` e `EyeOff`.

- **Por quê:** o toggle exige estado no cliente, mas o resumo de horas e o
  restante da página continuam renderizados no servidor; é a menor ilha cliente
  possível.
- **Alternativa descartada:** transformar o cartão inteiro em componente
  cliente. Aumentaria o JavaScript enviado sem necessidade.
- **Alternativa descartada:** usar `<details>` para ocultar. Não se comporta
  como um botão de olho, não informa o estado e não é adequado para leitores de
  tela.

### Máscara fixa e estado não persistido

No estado oculto, os dois valores usam a mesma máscara `R$ ****`. O estado
inicial é sempre oculto e não é salvo em `localStorage` nem em cookie.

- **Por quê:** a máscara fixa não revela o tamanho do valor e o estado inicial
  oculto protege o sigilo assim que a tela é aberta; não persistir mantém o
  comportamento previsível em qualquer dispositivo ou após recarregar.
- **Alternativa descartada:** repetir a máscara conforme a quantidade de
  dígitos. Poderia revelar a ordem de grandeza do valor.
- **Alternativa descartada:** persistir a preferência. Acrescentaria
  complexidade de hidratação e poderia deixar valores ocultos sem o usuário
  entender por quê.

### Controle acessível e layout flexível

O botão terá `aria-label` e `title` alternando entre `Ocultar valores` e
`Mostrar valores`, além de `aria-pressed`. O trecho do resumo usa `flex-wrap`
com separadores `·` para quebrar linha no celular sem esconder status.

- **Por quê:** o ícone sozinho não é autoexplicativo e precisa funcionar por
  teclado; o resumo completo pode ficar longo em telas estreitas.
- **Alternativa descartada:** mostrar apenas os status com quantidade maior que
  zero. Ocultaria informação quando o mês está vazio e tornaria o layout
  imprevisível.

## Risks / Trade-offs

- **Falsa sensação de segurança** → o texto do botão e a documentação deixam
  claro que a ocultação é visual; os dados continuam acessíveis na página.
- **Linha longa no celular** → `flex-wrap` e separadores simples mantêm a
  leitura sem criar um novo painel.
- **Divergência entre totais por status e listas existentes** → os dois usam a
  mesma lista `aps`; um teste cobre os quatro status.
- **Botão só com ícone** → `aria-label`, `title` e `aria-pressed` garantem
  identificação por leitores de tela e navegação por teclado.

## Migration Plan

1. Estender o serviço e os testes.
2. Criar o componente cliente e ajustar o cartão de fechamento.
3. Rodar lint, typecheck e testes.
4. Deploy normal; rollback é reverter a interface, sem impacto em dados.
