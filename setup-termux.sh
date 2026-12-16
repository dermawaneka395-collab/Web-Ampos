#!/data/data/com.termux/files/usr/bin/bash
# Setup Termux sekali saja. Jalankan: bash setup-termux.sh
set -euo pipefail

echo "== 1/4 Install paket (tanpa upgrade, supaya tidak menarik android-sdk)"
pkg update -y
pkg install -y git python nodejs

echo "== 2/4 Identitas git"
read -r -p "Nama untuk commit (contoh: Dermawan): " GNAME
read -r -p "Email GitHub kamu: " GEMAIL
git config --global user.name "$GNAME"
git config --global user.email "$GEMAIL"

echo "== 3/4 Simpan token GitHub supaya tidak diminta tiap push"
git config --global credential.helper store

echo "== 4/4 Cek repo"
cd "$(dirname "$0")"
[ -d .git ] || git init -q
git branch -M main
git remote get-url origin >/dev/null 2>&1 || \
  git remote add origin https://github.com/dermawaneka395-collab/Web-Ampos.git

echo
echo "SETUP SELESAI. Jalankan deploy dengan: bash deploy.sh \"pesan commit\""
echo "Saat push pertama kali, isi username GitHub dan Personal Access Token (scope repo)."
