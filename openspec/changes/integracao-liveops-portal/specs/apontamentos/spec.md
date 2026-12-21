# Spec Delta

## MODIFIED Requirements

### Requirement: Status do apontamento
O sistema MUST permitir que o usuário altere manualmente o status entre
`Pendente`, `Lançado`, `OK` e `Com Erro` enquanto o mês estiver aberto. Para
`Com Erro`, o usuário MUST poder informar o motivo. O status também MUST
poder ser alterado pelo registro no LiveOps e pela verificação no portal.

#### Scenario: Corrigir erro com mês aberto
- **WHEN** um apontamento está `Com Erro` e o mês está aberto
- **THEN** o usuário pode mudá-lo para `Pendente`, `Lançado` ou `OK`

#### Scenario: Conferir de novo após corrigir no LiveOps
- **WHEN** o usuário corrige um lançamento reprovado no LiveOps e muda o apontamento de `Com Erro` para `Lançado`
- **THEN** o motivo do erro é limpo e a próxima verificação no portal inclui esse apontamento, sem novo envio ao LiveOps
