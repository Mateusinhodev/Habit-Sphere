#!/usr/bin/env bash
# Backup do MySQL do Habit Sphere (dump comprimido + rotação).
#   ./scripts/backup.sh            # guarda em ./backups, mantém os 14 mais recentes
#   KEEP=30 BACKUP_DIR=/mnt/hd ./scripts/backup.sh
# Agende no cron (todo dia às 03:30):
#   30 3 * * * cd /caminho/Habit-Sphere && ./scripts/backup.sh >> backups/backup.log 2>&1
# Copie a pasta de backups para OUTRO lugar (outro servidor, nuvem): backup no mesmo disco não protege de perda do disco.
set -euo pipefail
cd "$(dirname "$0")/.."

COMPOSE_FILE="${COMPOSE_FILE:-docker-compose.prod.yml}"
BACKUP_DIR="${BACKUP_DIR:-backups}"
KEEP="${KEEP:-14}"

mkdir -p "$BACKUP_DIR"
umask 077
arquivo="$BACKUP_DIR/habit_sphere-$(date +%Y%m%d-%H%M%S).sql.gz"

# a senha vem do ambiente do próprio contêiner, nunca aparece na linha de comando do host
docker compose -f "$COMPOSE_FILE" exec -T mysql sh -c \
  'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysqldump -uroot --single-transaction --routines --no-tablespaces habit_sphere' \
  | gzip > "$arquivo.tmp"

# só confirma o arquivo se o dump terminou bem
gzip -t "$arquivo.tmp"
mv "$arquivo.tmp" "$arquivo"
echo "$(date -Is) backup ok: $arquivo ($(du -h "$arquivo" | cut -f1))"

# rotação: mantém só os $KEEP mais recentes
ls -1t "$BACKUP_DIR"/habit_sphere-*.sql.gz 2>/dev/null | tail -n +"$((KEEP + 1))" | xargs -r rm -f --
