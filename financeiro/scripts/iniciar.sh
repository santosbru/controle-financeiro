#!/bin/sh
# Início do container da aplicação: migrações primeiro, servidor depois.
set -e
echo "[iniciar] Aplicando migrações do banco..."
cd /migr
if ! ./node_modules/.bin/prisma migrate deploy; then
  echo "[iniciar] ERRO: a migração falhou. A aplicação não será iniciada." >&2
  exit 1
fi
echo "[iniciar] Migrações aplicadas. Iniciando o servidor na porta ${PORT}..."
cd /app
exec node server.js
