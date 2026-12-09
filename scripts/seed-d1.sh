#!/usr/bin/env bash
# Seed data demo ke Cloudflare D1 (lewat REST API).
#
# Pakai:
#   CLOUDFLARE_ACCOUNT_ID=... CLOUDFLARE_DATABASE_ID=... CLOUDFLARE_D1_TOKEN=... \
#   SEED_PASSWORD='password-kuat' ./scripts/seed-d1.sh [--yes] [--no-push] [--env-file berkas]
#
# Opsi:
#   --env-file F  muat variabel dari berkas F
#   --no-push     lewati `drizzle-kit push` (skema sudah ada)
#   --yes         tanpa konfirmasi interaktif
#
# Seed hanya berjalan jika tabel schools masih kosong (idempoten).
# Token API wajib punya izin Account · D1 · Edit (bukan token R2).
set -euo pipefail
cd "$(dirname "$0")/.."

PUSH=1; YES=0; ENVFILE=""
while [ $# -gt 0 ]; do
  case "$1" in
    --yes) YES=1 ;;
    --no-push) PUSH=0 ;;
    --env-file) ENVFILE="${2:?berkas env wajib}"; shift ;;
    -h|--help) sed -n 2,14p "$0"; exit 0 ;;
    *) echo "Opsi tidak dikenal: $1" >&2; exit 2 ;;
  esac
  shift
done

if [ -n "$ENVFILE" ]; then set -a; . "$ENVFILE"; set +a; fi

: "${CLOUDFLARE_ACCOUNT_ID:?CLOUDFLARE_ACCOUNT_ID belum diatur}"
: "${CLOUDFLARE_DATABASE_ID:?CLOUDFLARE_DATABASE_ID belum diatur}"
: "${CLOUDFLARE_D1_TOKEN:?CLOUDFLARE_D1_TOKEN belum diatur}"
if [ "${#SEED_PASSWORD}" -lt 8 ]; then
  echo "SEED_PASSWORD wajib diisi (min. 8 karakter)." >&2; exit 1
fi
export CLOUDFLARE_ACCOUNT_ID CLOUDFLARE_DATABASE_ID CLOUDFLARE_D1_TOKEN SEED_PASSWORD

echo "Target: D1 $CLOUDFLARE_DATABASE_ID (akun $CLOUDFLARE_ACCOUNT_ID)"
if [ "$YES" -ne 1 ]; then
  read -r -p "Seed data ke database D1 ini? Ketik 'ya' untuk lanjut: " ans
  [ "$ans" = "ya" ] || { echo "Dibatalkan."; exit 1; }
fi

if [ "$PUSH" -eq 1 ]; then
  echo "→ Menyelaraskan skema (drizzle-kit push, D1)…"
  npx drizzle-kit push --config drizzle.d1.config.ts --force
fi
echo "→ Seed data…"
npx tsx src/db/seed-d1.ts
echo "Selesai. Login demo: admin | sari.sarpras | budi.guru | dewi.lestari | raka.pratama — ganti password setelah login pertama."
