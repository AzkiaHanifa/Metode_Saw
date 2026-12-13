#!/usr/bin/env bash
# Arsipkan dokumen privat (foto kartu bansos) ke backend/database/backup/
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
Sumber="$ROOT/storage/uploads"
[ -d "$Sumber" ] || { echo "Tidak ada folder storage/uploads."; exit 0; }

mkdir -p "$ROOT/database/backup"
FILE="$ROOT/database/backup/uploads_$(date +%Y%m%d_%H%M%S).tar.gz"
tar -czf "$FILE" -C "$ROOT/storage" uploads
echo "OK: arsip dokumen disimpan di $FILE"
echo "Simpan arsip ini terpisah dari database dan jangan diunggah ke repositori publik."
