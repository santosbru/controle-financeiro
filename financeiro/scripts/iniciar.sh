#!/bin/sh
# Início do container da aplicação: migrações de todas as empresas primeiro, servidor depois.
set -e
cd /app
echo "[iniciar] Aplicando migrações do banco..."
if ! node scripts/empresa.mjs migrar; then
  echo "[iniciar] ERRO: o banco não está pronto. A aplicação não será iniciada." >&2
  exit 1
fi
echo "[iniciar] Migrações aplicadas. Iniciando o servidor na porta ${PORT}..."
exec node server.js
