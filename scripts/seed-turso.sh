#!/usr/bin/env bash
# Seed data demo ke database Turso (produksi/staging).
#
# Pakai:
#   TURSO_DATABASE_URL=libsql://xxx.turso.io TURSO_AUTH_TOKEN=... \
#   SEED_PASSWORD='password-kuat' ./scripts/seed-turso.sh [--yes] [--no-push] [--env-file berkas]
#
# Opsi:
#   --env-file F  muat variabel dari berkas F (mis. berkas env produksi)
#   --no-push     lewati `drizzle-kit push` (skema sudah ada)
#   --yes         tanpa konfirmasi interaktif
#
# Seed hanya berjalan jika tabel schools masih kosong (idempoten).
# SEED_PASSWORD wajib (min. 8 karakter) agar tidak memakai password demo di produksi.
set -euo pipefail
cd "$(dirname "$0")/.."

PUSH=1; YES=0; ENVFILE=""
while [ $# -gt 0 ]; do
  case "$1" in
    --yes) YES=1 ;;
    --no-push) PUSH=0 ;;
    --env-file) ENVFILE="${2:?berkas env wajib}"; shift ;;
    -h|--help) sed -n 2,15p "$0"; exit 0 ;;
    *) echo "Opsi tidak dikenal: $1" >&2; exit 2 ;;
  esac
  shift
done

if [ -n "$ENVFILE" ]; then set -a; . "$ENVFILE"; set +a; fi

: "${TURSO_DATABASE_URL:?TURSO_DATABASE_URL belum diatur}"
: "${TURSO_AUTH_TOKEN:?TURSO_AUTH_TOKEN belum diatur}"
case "$TURSO_DATABASE_URL" in
  libsql://*|https://*) ;;
  *) echo "TURSO_DATABASE_URL harus libsql://… (bukan file lokal)." >&2; exit 1 ;;
esac
if [ "${#SEED_PASSWORD}" -lt 8 ]; then
  echo "SEED_PASSWORD wajib diisi (min. 8 karakter)." >&2; exit 1
fi
export TURSO_DATABASE_URL TURSO_AUTH_TOKEN SEED_PASSWORD

echo "Target: $TURSO_DATABASE_URL"
if [ "$YES" -ne 1 ]; then
  read -r -p "Seed data ke database ini? Ketik 'ya' untuk lanjut: " ans
  [ "$ans" = "ya" ] || { echo "Dibatalkan."; exit 1; }
fi

if [ "$PUSH" -eq 1 ]; then
  echo "→ Menyelaraskan skema (drizzle-kit push)…"
  npx drizzle-kit push --force
fi
echo "→ Seed data…"
npx tsx src/db/seed.ts
echo "Selesai. Login demo: admin | sari.sarpras | budi.guru | dewi.lestari | raka.pratama — ganti password setelah login pertama."
