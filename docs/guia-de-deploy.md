# Guia de deploy — Sancho (financeiro PJ e pessoal)

> Este guia descreve como instalar e manter a aplicação em uma máquina da
> rede local, com os arquivos, serviços e variáveis de 30/12/2026. Itens
> marcados como **sugestão** não vêm das decisões registradas e podem ser
> ajustados.

Público: quem instala, atualiza e faz backup do sistema.

---

## 1. Visão geral da execução

A aplicação roda com **Docker Compose**, em três serviços:

| Serviço  | O que faz | Exposição |
|----------|-----------|-----------|
| `app`    | Aplicação Next.js em modo produção. Aplica as migrações do banco ao iniciar. | Porta configurável (`APP_PORT`) na rede local |
| `db`     | PostgreSQL 17 com volume persistente. | **Sem porta publicada**; só o `app` e o `backup` acessam |
| `backup` | Imagem do PostgreSQL que roda `pg_dump -Fc` uma vez por dia (padrão 02:00), guardando os últimos 30 arquivos. | Grava em uma pasta do host (`BACKUP_DIR`) |

- Acesso pelos navegadores da rede local em `http://IP-OU-HOSTNAME:PORTA`.
- **Sem HTTPS e sem proxy reverso nesta versão.** A rede local é
  considerada confiável; por isso o cookie de sessão não usa `Secure`.
- Sem acesso pela internet. A integração opcional com o LiveOps e o portal
  Orbit precisa de **saída** HTTPS (porta 443) a partir do servidor.
- Fuso da aplicação: `America/Sao_Paulo`.

```
Navegadores (LAN) ──HTTP──> app :APP_PORT ──> db (rede interna do Compose)
                                               ^
                              backup ──pg_dump─┘ ──> BACKUP_DIR (host)
```

---

## 2. Requisitos

**Sistema operacional (uma das opções):**

- Windows 10/11 com **Docker Desktop** usando WSL2.
- Linux com **Docker Engine** e **Docker Compose v2** (`docker compose`).

**Hardware (sugestão, uso de até quatro pessoas):**

- 2 núcleos de CPU, 4 GB de RAM.
- 10 GB livres para o sistema e o banco.
- Espaço para backups em **outro disco** (recomendado), para que uma falha
  no disco principal não apague banco e backups ao mesmo tempo.

**Rede:**

- IP fixo (ou reserva de DHCP no roteador) ou hostname conhecido na rede,
  para que os usuários sempre acessem o mesmo endereço.
- Porta da aplicação liberada no firewall da máquina, só para a rede
  privada.

---

## 3. Preparação

### 3.1 Obter o código

Copie a pasta **`financeiro/`** do projeto (é ela que contém a aplicação)
para a máquina de destino, por exemplo `C:\financeiro` ou
`/opt/financeiro`. Não copie `node_modules/`, `.next/` nem o `.env` de
desenvolvimento.

Um clone do repositório (`git clone`) também serve; nesse caso, use a pasta
`financeiro/` dentro dele. Controle de versão não é obrigatório para o
deploy.

**Todos os comandos deste guia são executados dentro dessa pasta.**

```
financeiro/
├── docker-compose.yml       # produção: app, db, backup
├── docker-compose.dev.yml   # só para desenvolvimento (banco local)
├── Dockerfile
├── .env.example
├── .env                     # criado por você, nunca compartilhado
├── prisma/                  # schema e migrações do banco
├── public/                  # arquivos estáticos; hoje vazia, mas o build precisa dela
├── scripts/
│   ├── iniciar.sh           # migrações + servidor (dentro do container)
│   ├── backup.sh            # backup diário e manual, com retenção
│   └── redefinir-senha.mjs  # redefinir senha de um usuário pelo terminal
└── src/ ...                 # código da aplicação
```

> Se a máquina de destino for a mesma em que o sistema foi desenvolvido,
> a pasta `financeiro/` já tem um `.env` de desenvolvimento: guarde-o com
> outro nome antes de criar o `.env` de produção.

### 3.2 Criar o `.env`

Copie `.env.example` para `.env` e preencha os valores.

```powershell
Copy-Item .env.example .env
```

```bash
cp .env.example .env
```

| Variável | Exemplo | Descrição |
|---|---|---|
| `APP_PORT` | `3000` | Porta em que a aplicação responde na rede local |
| `TZ` | `America/Sao_Paulo` | Fuso horário dos containers |
| `POSTGRES_DB` | `financeiro` | Nome do banco |
| `POSTGRES_USER` | `financeiro` | Usuário do banco |
| `POSTGRES_PASSWORD` | *(senha forte)* | Senha do banco |
| `DATABASE_URL` | `postgresql://financeiro:SENHA@db:5432/financeiro` | Conexão usada pelo `app`; o host é o nome do serviço `db` |
| `BACKUP_DIR` | `D:/backups/financeiro` | Pasta do host onde ficam os backups (de preferência em outro disco) |
| `BACKUP_TIME` | `02:00` | Horário do backup diário (HH:MM) |
| `BACKUP_RETENTION` | `30` | Quantidade de backups mantidos |
| `COOKIE_SECURE` | `false` | Deixe `false` (acesso por HTTP). Só use `true` se houver HTTPS |
| `CHAVE_CREDENCIAIS` | *(32 bytes em base64)* | Opcional. Cifra as senhas e as conexões da integração salvas em Configurações |
| `LIVEOPS_API_URL` | `https://liveops-api-REGIAO.EMPRESA.com` | Opcional. Endereço da API do LiveOps, só `https` e sem barra no final. É o endereço do site com `-api` depois de `liveops` |
| `PORTAL_API_URL` | `https://api.orbitspot.com` | Opcional. Endereço da API do portal Orbit, só `https` |

Não há chave secreta de sessão: cada sessão usa um token aleatório de 256
bits, guardado no banco apenas como hash.

**Gerar a senha do banco** (`POSTGRES_PASSWORD`):

Use um gerador criptográfico e formato hexadecimal. O hexadecimal evita
caracteres como `/`, `+` e `=`, que quebrariam a senha dentro da
`DATABASE_URL`.

```powershell
$b = New-Object byte[] 32; [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); -join ($b | ForEach-Object { $_.ToString('x2') })
```

```bash
openssl rand -hex 32
```

**Gerar a chave da integração** (`CHAVE_CREDENCIAIS`), só se for usar a
integração com o LiveOps e o portal Orbit:

```powershell
$b = New-Object byte[] 32; [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); [Convert]::ToBase64String($b)
```

```bash
openssl rand -base64 32
```

Guarde uma cópia da chave **fora da pasta de backups**: quem tiver o backup
e a chave consegue ler as senhas e usar conexões ainda válidas. Se a chave
for perdida ou trocada, basta informar as senhas de novo em Configurações e
conectar outra vez. Depois de editar o `.env`, rode
`docker compose up -d`.

> ⚠️ O `.env` contém senhas. **Nunca** o coloque em controle de versão,
> não envie por e-mail ou chat e mantenha uma cópia segura (por exemplo,
> em um gerenciador de senhas). Se a senha do banco mudar, `POSTGRES_PASSWORD`
> e `DATABASE_URL` precisam ser alteradas juntas.

---

## 4. Primeiro deploy

1. Na pasta do projeto, gere as imagens:

   ```powershell
   docker compose build
   ```

2. Suba os serviços em segundo plano:

   ```powershell
   docker compose up -d
   ```

   Ao iniciar, o `app` aplica as migrações do banco automaticamente
   (`prisma migrate deploy`). Se a migração falhar, o servidor não inicia
   e o log mostra `ERRO: a migração falhou`.

3. Confira se os três serviços estão rodando:

   ```powershell
   docker compose ps
   ```

4. Veja os logs da aplicação e confirme as linhas `Migrações aplicadas`
   e `Ready`:

   ```powershell
   docker compose logs app
   ```

5. Libere no firewall a porta definida em `APP_PORT` no `.env` (só rede
   privada). Os comandos abaixo leem a porta direto do `.env`; rode-os na
   pasta do projeto.

   Windows (PowerShell como administrador):

   ```powershell
   $porta = (Select-String -Path .env -Pattern '^APP_PORT=(\d+)').Matches[0].Groups[1].Value
   New-NetFirewallRule -DisplayName "Financeiro PJ" -Direction Inbound -Protocol TCP -LocalPort $porta -Action Allow -Profile Private
   ```

   Linux com `ufw` (ajuste a faixa da sua rede):

   ```bash
   porta=$(sed -n 's/^APP_PORT=\([0-9]*\).*/\1/p' .env)
   sudo ufw allow from 192.168.0.0/24 to any port "$porta" proto tcp
   ```

   Se o `.env` não tiver `APP_PORT`, a porta é `3000`: use esse número no
   lugar de `$porta`.

6. Em um navegador da rede, acesse `http://IP-DA-MAQUINA:PORTA`, trocando
   `PORTA` pelo valor de `APP_PORT` (por exemplo, `http://192.168.0.10:3000`
   com o valor padrão).

7. **Configuração inicial:** no primeiro acesso aparece a tela para criar o
   primeiro usuário, que é automaticamente o **administrador**. Depois de
   criado, essa tela é desativada.

---

## 5. Pós-instalação

Com o administrador logado, cadastre o básico antes do uso diário:

- [ ] **Configurações:** valor da hora dos apontamentos e dia padrão de
      vencimento das despesas pessoais.
- [ ] **Categorias** da PJ (lista usada em receitas e despesas).
- [ ] **Caixinhas** (ex.: FGTS, Décimo Terceiro, Reserva de Emergência).
- [ ] **Despesas recorrentes** da PJ (valor, dia de vencimento,
      periodicidade, início).
- [ ] **Usuários** (até quatro no total) e **módulos permitidos** para cada
      um.
- [ ] **Integração LiveOps e Portal** (opcional; exige as variáveis da seção
      3.2): em Configurações, salve o e-mail, as senhas e os dois ids do
      LiveOps e conecte a cada sistema com o código recebido por e-mail. O
      passo a passo está no manual do usuário, seções 4 e 4.1.
- [ ] Confirmar que o **primeiro backup** foi gerado na pasta `BACKUP_DIR`
      no dia seguinte (ou rodar um backup manual, seção 6.3).

Não há saldos iniciais: saldo da PJ, caixinhas e saldo acumulado pessoal
começam em zero, e o ciclo começa com o primeiro faturamento recebido.

---

## 6. Backup

### 6.1 Como funciona

- O serviço `backup` roda `pg_dump -Fc` (formato custom, compactado) todo
  dia no horário de `BACKUP_TIME` (padrão 02:00).
- Os arquivos vão para `BACKUP_DIR` no host.
- São mantidos os últimos `BACKUP_RETENTION` arquivos (padrão 30); os mais
  antigos são apagados.

### 6.2 Nome dos arquivos

`financeiro_AAAA-MM-DD_HHMMSS.dump` (ex.:
`financeiro_2026-12-09_020000.dump`). A retenção apaga os mais antigos
pela ordem do nome.

### 6.3 Backup manual (sob demanda)

Faça sempre antes de uma atualização ou de qualquer manutenção. O comando
roda o mesmo script do backup diário, dentro do container, e grava direto
em `BACKUP_DIR` (funciona igual no Windows e no Linux, sem problemas de
redirecionamento de arquivos binários):

```powershell
docker compose exec backup /bin/sh /backup.sh agora
```

O backup manual entra na mesma contagem da retenção.

### 6.4 Cópia para outro disco

Se `BACKUP_DIR` estiver no mesmo disco do banco, copie periodicamente os
arquivos para outro disco ou mídia externa (**sugestão:** uma vez por
semana).

---

## 7. Restauração

> A restauração **substitui** os dados atuais pelos do backup. Faça antes
> um backup manual do estado atual.

1. Pare a aplicação (o banco continua rodando):

   ```powershell
   docker compose stop app
   ```

2. Copie o arquivo de backup para dentro do container do banco:

   ```powershell
   docker compose cp "D:\backups\financeiro\financeiro_2026-12-09_020000.dump" db:/tmp/restore.dump
   ```

3. Restaure:

   ```powershell
   docker compose exec db pg_restore -U financeiro -d financeiro --clean --if-exists /tmp/restore.dump
   ```

4. Suba a aplicação de novo e confira os logs:

   ```powershell
   docker compose start app
   ```

   ```powershell
   docker compose logs app
   ```

5. Entre na aplicação e confira saldos e últimos lançamentos.

### 7.1 Teste periódico de restauração

Um backup que nunca foi restaurado não garante nada. **Sugestão:** uma vez
por mês, restaure o backup mais recente em um banco temporário e confira
se ele abre. O banco em uso não é alterado.

Copie o arquivo para dentro do container, trocando `NOME-DO-ARQUIVO` pelo
backup mais recente de `BACKUP_DIR`:

```powershell
docker compose cp "D:\backups\financeiro\NOME-DO-ARQUIVO.dump" db:/tmp/restore.dump
```

Depois crie o banco temporário, restaure, liste as tabelas e apague-o:

```powershell
docker compose exec db createdb -U financeiro teste_restore
```

```powershell
docker compose exec db pg_restore -U financeiro -d teste_restore /tmp/restore.dump
```

```powershell
docker compose exec db psql -U financeiro -d teste_restore -c "\dt"
```

```powershell
docker compose exec db dropdb -U financeiro teste_restore
```

---

## 8. Atualização de versão

1. Faça um **backup manual** (seção 6.3) e anote o nome do arquivo.
2. Guarde uma cópia da versão atual do código (para rollback).
3. Substitua o código pela nova versão, mantendo o `.env`.
   Compare-o com o novo `.env.example` e acrescente as variáveis que faltarem.
   As da integração com o LiveOps (`CHAVE_CREDENCIAIS`, `LIVEOPS_API_URL` e
   `PORTAL_API_URL`) são opcionais: sem elas, só a integração fica
   indisponível.
4. Gere as imagens e suba:

   ```powershell
   docker compose build
   ```

   ```powershell
   docker compose up -d
   ```

5. As migrações novas são aplicadas automaticamente ao iniciar o `app`.
   Confira:

   ```powershell
   docker compose logs app
   ```

**Rollback:** volte a cópia do código anterior, rode `docker compose build`
e `docker compose up -d`, e restaure o backup feito no passo 1 (seção 7).
As migrações não são desfeitas automaticamente; por isso o backup antes da
atualização é obrigatório.

---

## 9. Operação do dia a dia

| Ação | Comando |
|---|---|
| Ver estado dos serviços | `docker compose ps` |
| Parar tudo | `docker compose stop` |
| Iniciar tudo | `docker compose start` |
| Reiniciar a aplicação | `docker compose restart app` |
| Logs da aplicação (acompanhando) | `docker compose logs -f app` |
| Logs do backup | `docker compose logs backup` |
| Espaço usado pelo Docker | `docker system df` |

**Iniciar junto com o Windows:** ative em Docker Desktop a opção de iniciar
ao entrar no Windows. Os serviços usam `restart: unless-stopped`, então
voltam sozinhos depois de um reinício da máquina.

**Espaço em disco:** acompanhe o tamanho de `BACKUP_DIR` e do volume do
banco. Com 30 backups, o espaço necessário é cerca de 30 vezes o tamanho de
um backup.

### 9.1 Trocar a porta da aplicação

A porta é lida do `.env` quando o container sobe, então a troca não exige
gerar a imagem de novo.

1. Edite `APP_PORT` no `.env` (por exemplo, `APP_PORT=8080`).
2. Recrie o container da aplicação (sem `--build`):

   ```powershell
   docker compose up -d
   ```

   O Compose detecta a mudança e recria só o `app`. Os dados ficam no volume
   do banco e não são afetados.

3. Atualize a regra de firewall para a nova porta.

   Windows (PowerShell como administrador, na pasta do projeto):

   ```powershell
   $porta = (Select-String -Path .env -Pattern '^APP_PORT=(\d+)').Matches[0].Groups[1].Value
   Set-NetFirewallRule -DisplayName "Financeiro PJ" -LocalPort $porta
   ```

   Linux com `ufw` (troque `PORTA-ANTIGA` e ajuste a faixa da rede):

   ```bash
   porta=$(sed -n 's/^APP_PORT=\([0-9]*\).*/\1/p' .env)
   sudo ufw delete allow from 192.168.0.0/24 to any port PORTA-ANTIGA proto tcp
   sudo ufw allow from 192.168.0.0/24 to any port "$porta" proto tcp
   ```

4. Confira em um navegador da rede `http://IP-DA-MAQUINA:NOVA-PORTA`.
5. Avise os usuários do novo endereço. Favoritos com a porta antiga param
   de funcionar.

---

## 10. Segurança

- O banco **não tem porta publicada** na rede; só os serviços do Compose
  acessam.
- Senha forte e aleatória em `POSTGRES_PASSWORD`.
- Senhas dos usuários guardadas com hash (Argon2id), nunca em texto puro.
- Sessão expira após **8 horas sem uso** e após **7 dias** no máximo. Trocar
  a própria senha encerra as outras sessões do usuário; redefinir a senha
  dele ou desativar a conta encerra todas.
- Senha com no mínimo **8 caracteres**.
- Senhas e conexões do LiveOps e do Orbit cifradas no banco (AES-256-GCM),
  com a chave só no `.env`. Como o acesso é por HTTP, prefira salvá-las
  abrindo o sistema no próprio servidor (`http://localhost:PORTA`).
- **5 tentativas de login erradas em 15 minutos** bloqueiam o usuário por
  15 minutos.
- Cookie de sessão `HttpOnly` e `SameSite=Lax`; sem `Secure` porque o
  acesso é por HTTP.
- O uso pressupõe uma **rede local confiável**. HTTPS com proxy reverso é
  uma evolução futura.

---

## 11. Solução de problemas

| Sintoma | Causa provável | O que fazer |
|---|---|---|
| `up -d` falha com "port is already allocated" | Outra aplicação usa a porta | Troque `APP_PORT` no `.env` e rode `docker compose up -d` |
| Página não abre em outro computador | Firewall ou IP errado | Teste `http://localhost:PORTA` na própria máquina; revise a regra de firewall (seção 4) e o IP |
| Depois de trocar a porta, usuários não conseguem abrir o sistema | Endereço antigo nos favoritos, ou firewall ainda liberando só a porta antiga | Confirme a porta com `docker compose ps` (coluna PORTS); avise o novo endereço e atualize a regra de firewall (seção 9.1) |
| Log do `app` mostra erro de conexão com o banco | `DATABASE_URL` diferente das variáveis `POSTGRES_*`, ou `db` ainda iniciando | Confira usuário, senha e host `db` na `DATABASE_URL`; veja `docker compose logs db`; rode `docker compose restart app` |
| Log do `app` mostra falha de migração | Migração incompatível com os dados | Não force. Restaure o backup anterior à atualização e volte a versão (seção 8) |
| Log do `app` ou do `backup` mostra `set: Illegal option -` | Scripts com fim de linha do Windows, por um clone antigo ou por um editor | Salve `scripts/iniciar.sh` e `scripts/backup.sh` com fim de linha LF, rode `docker compose build` e depois `docker compose up -d --force-recreate` |
| Nenhum arquivo novo em `BACKUP_DIR` | Pasta não montada ou sem permissão | Veja `docker compose logs backup`; confira se `BACKUP_DIR` existe e está compartilhada com o Docker Desktop |
| "O LiveOps não respondeu" ou "O portal Orbit não respondeu" | Servidor sem internet, firewall, ou antivírus que intercepta HTTPS e troca o certificado | Teste o acesso a partir do servidor; se o antivírus inspeciona HTTPS, crie nele uma exceção para o endereço do LiveOps e o do portal |
| "A CHAVE_CREDENCIAIS mudou" | Chave do `.env` diferente da usada para salvar as senhas | Volte a chave anterior ou informe as senhas de novo em Configurações e conecte outra vez |
| "A conexão com o LiveOps expirou" ou "Conecte ao LiveOps" (ou o mesmo com o portal Orbit) | A conexão venceu ou ainda não foi feita | Em Configurações, clique em **Conectar** no sistema indicado e informe o código recebido por e-mail |
| Usuário esqueceu a senha | — | O administrador redefine a senha pela gestão de usuários |
| Administrador único esqueceu a senha | — | Redefina pelo terminal: `docker compose exec app node /app/scripts/redefinir-senha.mjs admin NOVA-SENHA` (troque `admin` pelo login). As sessões desse usuário são encerradas |

---

## 12. Apêndice — arquivos de referência

Os arquivos reais estão na pasta `financeiro/`:

| Arquivo | Conteúdo |
|---|---|
| `docker-compose.yml` | Serviços `db` (PostgreSQL 17, volume `db_data`, sem porta publicada, healthcheck), `app` (imagem do `Dockerfile`, porta `APP_PORT`) e `backup` (PostgreSQL 17 rodando `scripts/backup.sh`, pasta `BACKUP_DIR` montada em `/backups`). Todos com `restart: unless-stopped`. |
| `Dockerfile` | Build do Next.js em modo `standalone`, Prisma CLI separado para as migrações e execução como usuário sem privilégios. |
| `scripts/iniciar.sh` | Roda `prisma migrate deploy` e só então `node server.js`; se a migração falhar, sai com erro. |
| `scripts/backup.sh` | Agenda diária em `BACKUP_TIME`, `pg_dump -Fc`, retenção de `BACKUP_RETENTION` arquivos; com o argumento `agora`, faz um backup imediato. |
| `scripts/redefinir-senha.mjs` | Redefine a senha de um usuário e encerra as sessões dele. |
| `.env.example` | Modelo do `.env` (seção 3.2). |

### 12.1 `.env.example`

```dotenv
# Copie para .env e troque as senhas. Nunca compartilhe nem versione o .env.
# Porta em que a aplicação responde na rede local (padrão 3000). Para trocar,
# edite e rode "docker compose up -d"; não precisa rebuild.
APP_PORT=3000
TZ=America/Sao_Paulo

POSTGRES_DB=financeiro
POSTGRES_USER=financeiro
POSTGRES_PASSWORD=troque-esta-senha
DATABASE_URL=postgresql://financeiro:troque-esta-senha@db:5432/financeiro

BACKUP_DIR=./backups
BACKUP_TIME=02:00
BACKUP_RETENTION=30

COOKIE_SECURE=false

CHAVE_CREDENCIAIS=
LIVEOPS_API_URL=
PORTAL_API_URL=https://api.orbitspot.com
```
