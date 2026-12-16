#!/data/data/com.termux/files/usr/bin/bash
# Cek lalu push ke GitHub. Railway deploy otomatis setiap push ke main.
# Pemakaian: bash deploy.sh "pesan commit"
set -euo pipefail
cd "$(dirname "$0")"

MSG="${1:-update $(date '+%Y-%m-%d %H:%M')}"

echo "== 1/4 Cek syntax JS"
FAIL=0
while IFS= read -r f; do
  node --check "$f" >/dev/null 2>&1 || { echo "  GAGAL: $f"; FAIL=1; }
done < <(find . -name "*.js" -not -path "./node_modules/*")
[ "$FAIL" = 0 ] || { echo "Perbaiki syntax dulu, deploy dibatalkan."; exit 1; }
echo "  OK"

echo "== 2/4 Cek secret yang tidak boleh masuk repo"
if grep -rlE "ghp_[A-Za-z0-9_]{20,}|github_pat_[A-Za-z0-9_]{20,}|AIza[0-9A-Za-z_-]{35}|fgsiapi-[A-Za-z0-9]|ptla_[A-Za-z0-9]{20,}|[0-9]{8,10}:AA[A-Za-z0-9_-]{30,}" \
   --include=*.js --include=*.json --include=*.md --include=*.html --include=*.sh . 2>/dev/null | grep -v node_modules; then
  echo "Secret ditemukan di file di atas, deploy dibatalkan."
  exit 1
fi
echo "  BERSIH"

echo "== 3/4 Stage dan cek file sensitif"
git add -A
if git diff --cached --name-only | grep -qE '^(connection/|sockSessions/|sessions/|\.env|data/)'; then
  git reset -q
  echo "File sensitif ikut ter-stage (connection/sessions/.env). Deploy dibatalkan."
  exit 1
fi
if git diff --cached --quiet; then
  echo "  Tidak ada perubahan baru. Tidak ada yang di-push."
  exit 0
fi
git commit -qm "$MSG"
echo "  Commit: $MSG"

echo "== 4/4 Push ke GitHub"
git push -u origin main
echo
echo "PUSH BERHASIL. Railway akan deploy otomatis. Cek status di dashboard Railway."
