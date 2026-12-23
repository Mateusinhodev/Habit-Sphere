#!/usr/bin/env bash
# Restaura um backup gerado por backup.sh. APAGA os dados atuais do banco.
#   ./scripts/restore.sh backups/habit_sphere-20270101-033000.sql.gz
set -euo pipefail
cd "$(dirname "$0")/.."
COMPOSE_FILE="${COMPOSE_FILE:-docker-compose.prod.yml}"
[ $# -eq 1 ] && [ -f "$1" ] || { echo "uso: $0 arquivo.sql.gz"; exit 1; }
read -r -p "Isto substitui TODOS os dados atuais por $1. Digite 'sim' para continuar: " ok
[ "$ok" = "sim" ] || { echo "cancelado"; exit 1; }
docker compose -f "$COMPOSE_FILE" stop backend
docker compose -f "$COMPOSE_FILE" exec -T mysql sh -c \
  'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -uroot -e "DROP DATABASE IF EXISTS habit_sphere; CREATE DATABASE habit_sphere;"'
gunzip -c "$1" | docker compose -f "$COMPOSE_FILE" exec -T mysql sh -c \
  'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -uroot habit_sphere'
docker compose -f "$COMPOSE_FILE" start backend
docker compose -f "$COMPOSE_FILE" exec -T redis redis-cli flushall >/dev/null
echo "restaurado."
