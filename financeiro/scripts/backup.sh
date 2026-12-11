#!/bin/sh
# Backup diário do PostgreSQL (pg_dump -Fc) com retenção.
# Variáveis: PGHOST, PGDATABASE, PGUSER, PGPASSWORD, BACKUP_TIME (HH:MM), BACKUP_RETENTION.
# Uso manual dentro do container: /bin/sh /backup.sh agora
set -eu

DESTINO=/backups
HORA="${BACKUP_TIME:-02:00}"
RETENCAO="${BACKUP_RETENTION:-30}"

fazer_backup() {
  nome="financeiro_$(date +%Y-%m-%d_%H%M%S).dump"
  echo "[backup] $(date '+%F %T') gerando $nome"
  if pg_dump -Fc -f "$DESTINO/$nome.parcial"; then
    mv "$DESTINO/$nome.parcial" "$DESTINO/$nome"
    echo "[backup] concluído: $nome ($(du -h "$DESTINO/$nome" | cut -f1))"
  else
    rm -f "$DESTINO/$nome.parcial"
    echo "[backup] ERRO ao gerar o backup" >&2
    return 1
  fi
  # Retenção: mantém só os $RETENCAO mais recentes (o nome ordena por data).
  ls -1 "$DESTINO"/financeiro_*.dump 2>/dev/null | sort -r | tail -n +"$((RETENCAO + 1))" | while read -r antigo; do
    echo "[backup] removendo antigo: $(basename "$antigo")"
    rm -f "$antigo"
  done
}

if [ "${1:-}" = "agora" ]; then
  fazer_backup
  exit $?
fi

echo "[backup] agendado para $HORA todos os dias; retenção de $RETENCAO arquivos em $DESTINO"
ultimo=""
while true; do
  agora="$(date +%H:%M)"
  hoje="$(date +%F)"
  if [ "$agora" = "$HORA" ] && [ "$ultimo" != "$hoje" ]; then
    fazer_backup || true
    ultimo="$hoje"
  fi
  sleep 20
done
