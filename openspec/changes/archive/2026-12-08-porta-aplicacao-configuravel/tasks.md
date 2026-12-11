## 1. Conferir a configuração existente

- [x] 1.1 Conferir que `financeiro/docker-compose.yml` publica `${APP_PORT:-3000}:3000` e que `financeiro/.env.example` traz `APP_PORT=3000` com comentário explicando a variável; verificar com `docker compose --env-file .env.example config` que a porta publicada sai como `3000`

## 2. Documentação

- [x] 2.1 Em `docs/guia-de-deploy.md`, trocar o `3000` fixo dos comandos de firewall (Windows e Linux) e do endereço de acesso da seção 4 pela porta escolhida em `APP_PORT`, com a instrução de substituir pelo valor do `.env`; verificar com `grep -n 3000` que só restam o valor padrão (tabela de variáveis e apêndice `.env.example`)
- [x] 2.2 Acrescentar ao guia a seção "Trocar a porta da aplicação" (editar `APP_PORT`, rodar `docker compose up -d` sem `--build`, atualizar a regra de firewall e avisar os usuários do novo endereço) e incluir na solução de problemas a linha "porta trocada, mas o endereço antigo ainda é usado"; verificar lendo a seção e conferindo os comandos com os nomes reais do compose
- [x] 2.3 Em `docs/manual-do-usuario.md`, trocar o exemplo `http://servidor:3000` por um endereço que deixe claro que a porta vem de quem instalou; verificar com `grep -n 3000`

## 3. Verificação do comportamento

- [x] 3.1 Subir uma stack de teste com projeto separado (`-p`) e `APP_PORT` fora do padrão, confirmar que `http://localhost:<APP_PORT>/login` responde; depois trocar `APP_PORT` no `.env` de teste, rodar `docker compose up -d` sem `--build` e confirmar que a nova porta responde, a antiga não e os dados criados antes continuam lá; remover a stack de teste ao final
- [x] 3.2 Subir a stack de teste com um `.env` sem `APP_PORT` e confirmar que a aplicação responde na porta `3000`; remover a stack ao final
- [x] 3.3 Rodar `openspec validate porta-aplicacao-configuravel --strict` e confirmar que a change é válida
