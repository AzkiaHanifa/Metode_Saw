#!/usr/bin/env bash
# Backup database SPK Prodeo ke backend/database/backup/
# Jalankan dari mana saja:  bash backend/scripts/backup-db.sh
# Opsi: MYSQLDUMP=/path/ke/mysqldump bash backend/scripts/backup-db.sh
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ENV_FILE="$ROOT/.env"
[ -f "$ENV_FILE" ] || { echo "GAGAL: $ENV_FILE tidak ditemukan."; exit 1; }

getval() { grep -E "^$1=" "$ENV_FILE" | tail -1 | cut -d= -f2-; }
DB_NAME="$(getval DB_NAME)"; DB_USER="$(getval DB_USER)"
DB_PASS="$(getval DB_PASSWORD)"; DB_PORT="$(getval DB_PORT)"
DB_NAME="${DB_NAME:-db_prodeo_saw}"; DB_PORT="${DB_PORT:-3306}"

MYSQLDUMP="${MYSQLDUMP:-}"
if [ -z "$MYSQLDUMP" ]; then
  for kandidat in /c/xampp/mysql/bin/mysqldump.exe mysqldump; do
    if [ -x "$kandidat" ] || command -v "$kandidat" >/dev/null 2>&1; then
      MYSQLDUMP="$kandidat"; break
    fi
  done
fi
[ -n "$MYSQLDUMP" ] || { echo "GAGAL: mysqldump tidak ditemukan. Set MYSQLDUMP=/path/mysqldump."; exit 1; }

mkdir -p "$ROOT/database/backup"
STAMP="$(date +%Y%m%d_%H%M%S)"
FILE="$ROOT/database/backup/${DB_NAME}_${STAMP}.sql"

MYSQL_PWD="$DB_PASS" "$MYSQLDUMP" \
  -u "$DB_USER" -P "$DB_PORT" \
  --single-transaction --routines --triggers \
  "$DB_NAME" > "$FILE"

echo "OK: backup database disimpan di $FILE"
