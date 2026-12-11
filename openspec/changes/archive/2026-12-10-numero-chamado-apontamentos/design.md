# Design

## Context

Ver `proposal.md` para a motivação. O apontamento hoje é criado e editado por
`criarApontamento`/`editarApontamento` em `src/modulos/apontamentos/servico.ts`,
que recebem `DadosApontamento` e validam tudo em `validar()`. A lista e o resumo
do fechamento vêm de `listarMes()` e `resumoFechamento()`, consumidos pela
página `src/app/(app)/apontamentos/page.tsx`. O banco já está em produção na
rede local, então a migração precisa conviver com apontamentos sem chamado.

## Goals / Non-Goals

**Goals:**

- Persistir o número do chamado como texto, preservando zeros à esquerda.
- Centralizar a obrigatoriedade e o formato na camada de serviço.
- Exibir o chamado na lista, na edição e no resumo do fechamento.
- Manter apontamentos antigos legíveis e o fechamento compatível.

**Non-Goals:**

- Busca, filtro ou índice por chamado.
- Vínculo com uma tabela de chamados ou integração com sistema externo.
- Alterar o cálculo do faturamento ou o valor/hora.
- Suportar prefixos ou máscaras além de dígitos.

## Decisions

### Coluna anulável no banco, obrigatória na aplicação

`Apontamento.numeroChamado` será `String?`. A obrigatoriedade é aplicada em
`validar()` para cadastro e edição; registros anteriores à migração ficam com
`NULL` e são exibidos como `—`.

- **Por quê:** adicionar `NOT NULL` exigiria preencher dados antigos com um
  valor fictício (por exemplo `0`), que passaria a parecer um chamado válido.
- **Alternativa descartada:** `NOT NULL DEFAULT '0'` com remoção do default —
  cria chamados falsos e complica a leitura do histórico.

### Validação única no serviço

`DadosApontamento` ganha `numeroChamado: string`. Em `validar()`:

1. `trim()` no valor recebido;
2. recusar vazio com “Informe o número do chamado.”;
3. recusar o que não casar com `^\d{1,20}$` com “O número do chamado deve
   conter apenas dígitos (até 20).”;
4. persistir a string como veio, sem converter para número.

- **Por quê:** manter zeros à esquerda e impedir que a regra divirja entre
  cadastro, edição e testes.
- **Alternativa descartada:** `type="number"` no formulário — perde zeros à
  esquerda e aceita notação científica; será `type="text"` com
  `inputMode="numeric"`, `pattern="\d+"` e `maxLength={20}`.

### Exibição e agrupamento

- Lista do mês: nova coluna **Chamado** após **Duração**, com `—` quando nulo.
- Edição: novo `Input` de chamado junto de data/horário/descrição.
- Resumo do fechamento: `resumoFechamento()` passa a devolver
  `porChamado`, derivado do array `ok` já carregado, sem consulta extra. Cada
  item tem `numeroChamado`, `apontamentos` e `minutos`; apontamentos `OK` sem
  chamado são agrupados sob “Sem chamado” para não perder horas.
- O cartão de fechamento mostra uma pequena tabela **Chamado | Apontamentos |
  Horas** quando existir algum apontamento `OK`; a lista de pendentes inclui o
  chamado para facilitar a identificação.

### Migração

Nova migração Prisma apenas adiciona a coluna:

```sql
ALTER TABLE "Apontamento" ADD COLUMN "numeroChamado" TEXT;
```

Sem backfill, sem índice e sem alteração em `Faturamento`. O código anterior
ignora a coluna extra, então o rollback pode ser feito revertendo o código sem
desfazer a migração.

## Risks / Trade-offs

- **Registros antigos sem chamado** → exibidos como `—` e agrupados em “Sem
  chamado”; não bloqueiam fechamento nem edição de outros campos, mas a edição
  de um registro antigo passa a exigir o chamado.
- **Restrição a dígitos** → chamados com prefixo (ex.: `INC123`) são recusados.
  É a decisão registrada; relaxar depois é uma mudança de spec.
- **Campo de texto livre no banco** → o limite de 20 é validado só na
  aplicação; dados inseridos por fora podem exceder. Aceitável para o uso
  atual, sem API pública.
- **Resumo por chamado depende de `OK`** → apontamentos `Pendente`, `Lançado`
  ou `Com Erro` continuam fora, coerente com o faturamento.
