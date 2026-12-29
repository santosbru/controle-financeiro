# Tasks

## 1. Finanças pessoais

- [x] 1.1 Criar em `financas-pessoais.test.ts` o teste dos totais com despesa recorrente, receita recorrente e receita parcelada; confirmar que falha antes da correção
- [x] 1.2 Somar só despesas em "Compromisso recorrente / mês" e "Dívida parcelada restante"; verificar que o teste 1.1 passa
- [x] 1.3 Criar os testes de mudança de valor para despesa, receita, parcelamento e mês futuro pago, pelo compromisso e pelo valor padrão; confirmar que os casos de mês corrente e anterior falham antes da correção
- [x] 1.4 Limitar a atualização de valores gerados aos meses posteriores ao corrente, mantendo o preenchimento dos vazios; verificar que os testes 1.3 e os já existentes do arquivo passam
- [x] 1.5 Atualizar a seção 5.4 de `regras_de_negocio.md` e as seções 7.3 e 7.10 do manual (totais só com despesas, alcance do reajuste e como corrigir o mês corrente); verificar que os textos coincidem com a spec

## 2. Finanças PJ

- [x] 2.1 Criar em `financas-pj.test.ts` os testes de editar, excluir e ajustar lançamento de caixinha inativa, conferindo que os saldos não mudam e que a correção funciona após reativar; confirmar que falham antes da correção
- [x] 2.2 Recusar as três operações quando alguma conta do lançamento estiver inativa, com a verificação depois da trava; verificar que os testes 2.1 passam
- [x] 2.3 Criar os testes do limite do ajuste: acima do valor, anulação exata, ajustes acumulados, transferência com caixinha, edição e exclusão de ajuste; confirmar que os casos de recusa falham antes da correção
- [x] 2.4 Aplicar o limite ao criar, editar e excluir ajustes, com o valor atual na mensagem; verificar que os testes 2.3 e os já existentes do arquivo passam
- [x] 2.5 Atualizar as seções 4.5 e 4.6.1 de `regras_de_negocio.md` e as seções 6.5 e 6.8 do manual; verificar que os textos coincidem com a spec

## 3. Verificação integrada

- [x] 3.1 Rodar a suíte completa, o lint e o build em `financeiro/`; verificar que os três terminam sem erro
- [x] 3.2 Rodar `openspec validate corrigir-falhas-varredura --strict`; verificar que a change é válida

## Workflow follow-up

- Arquivar a change depois da revisão, sincronizando as specs principais.
