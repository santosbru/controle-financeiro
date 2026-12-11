## Why

A porta da aplicação já pode ser trocada no `.env` pela variável `APP_PORT`.
Faltam duas coisas:

- A spec de operação diz só que a porta é "configurável". Ela não exige que
  a troca seja feita no `.env` nem que dispense o rebuild da imagem.
- O guia de deploy repete `3000` nos comandos de firewall e no endereço de
  acesso. Quem usa outra porta copia os comandos e libera a porta errada.

## What Changes

- **Spec:** o requisito "Execução com Docker Compose" passa a exigir que a
  porta seja definida pela variável `APP_PORT` do `.env`, com padrão `3000`
  quando ela não estiver definida. Trocar a porta MUST exigir só editar o
  `.env` e recriar o container, sem rebuild da imagem.
- **Guia de deploy** (`docs/guia-de-deploy.md`):
  - os comandos de firewall do Windows e do Linux e o endereço de acesso
    passam a usar a porta escolhida em `APP_PORT`, em vez de `3000` fixo;
  - entra uma seção curta "Trocar a porta da aplicação" com o passo a passo
    e o lembrete de ajustar a regra de firewall.
- **Manual do usuário** (`docs/manual-do-usuario.md`): o exemplo de endereço
  deixa de sugerir que a porta é sempre `3000`.
- Nenhuma mudança de código. `docker-compose.yml` já publica
  `${APP_PORT:-3000}:3000`, e `.env.example` já traz `APP_PORT=3000`.

## Capabilities

### New Capabilities

Nenhuma.

### Modified Capabilities

- `operacao-deploy`: o requisito "Execução com Docker Compose" passa a nomear
  `APP_PORT` no `.env` como a forma de configurar a porta, com o padrão
  `3000` e sem rebuild.

## Impact

- Documentação: `docs/guia-de-deploy.md` e `docs/manual-do-usuario.md`.
- Código e configuração: nenhuma mudança. A implementação consiste em
  verificar que o comportamento já existente atende ao requisito.
- Change `mvp-financeiro-pj-pessoal`, ainda ativa: as specs dela já foram
  sincronizadas com `openspec/specs`. Para não desfazer este ajuste, ela deve
  ser arquivada **sem** nova sincronização.
