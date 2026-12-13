#!/usr/bin/env bash
# Restore database SPK Prodeo dari file .sql
# Pemakaian:
#   bash backend/scripts/restore-db.sh database/backup/file.sql
#   bash backend/scripts/restore-db.sh database/backup/file.sql --yes
#   DATABASE=db_uji bash backend/scripts/restore-db.sh file.sql --yes
#
# Restore membutuhkan hak DDL (DROP/CREATE/ALTER). Akun aplikasi hanya punya
# DML, jadi gunakan akun restore khusus, misalnya:
#   RESTORE_USER=root RESTORE_PASSWORD= bash backend/scripts/restore-db.sh file.sql --yes
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ENV_FILE="$ROOT/.env"
FILE="${1:-}"
[ -n "$FILE" ] || { echo "GAGAL: berikan path file backup .sql"; exit 1; }
[ -f "$FILE" ] || { echo "GAGAL: file $FILE tidak ditemukan."; exit 1; }
[ -f "$ENV_FILE" ] || { echo "GAGAL: $ENV_FILE tidak ditemukan."; exit 1; }

getval() { grep -E "^$1=" "$ENV_FILE" | tail -1 | cut -d= -f2-; }
DB_NAME="${DATABASE:-$(getval DB_NAME)}"; DB_USER="${RESTORE_USER:-$(getval DB_USER)}"
DB_PASS="${RESTORE_PASSWORD-$(getval DB_PASSWORD)}"; DB_PORT="$(getval DB_PORT)"
DB_NAME="${DB_NAME:-db_prodeo_saw}"; DB_PORT="${DB_PORT:-3306}"

MYSQL="${MYSQL:-}"
if [ -z "$MYSQL" ]; then
  for kandidat in /c/xampp/mysql/bin/mysql.exe mysql; do
    if [ -x "$kandidat" ] || command -v "$kandidat" >/dev/null 2>&1; then
      MYSQL="$kandidat"; break
    fi
  done
fi
[ -n "$MYSQL" ] || { echo "GAGAL: mysql client tidak ditemukan. Set MYSQL=/path/mysql."; exit 1; }

if [ "${2:-}" != "--yes" ]; then
  echo "PERINGATAN: restore menimpa data pada database '$DB_NAME'."
  read -r -p "Ketik RESTORE untuk melanjutkan: " jawab
  [ "$jawab" = "RESTORE" ] || { echo "Dibatalkan."; exit 1; }
fi

MYSQL_PWD="$DB_PASS" "$MYSQL" -u "$DB_USER" -P "$DB_PORT" "$DB_NAME" < "$FILE"
echo "OK: restore selesai ke database $DB_NAME."
