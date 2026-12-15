#!/data/data/com.termux/files/usr/bin/bash
set -e
cd "$(dirname "$0")"

echo "== 1/5 Perbaiki package.json"
python3 - <<'PY'
import json
pj = json.load(open('package.json', encoding='utf-8'))
deps = pj.setdefault('dependencies', {})
for k in ['sqlite3', 'node-telegram-bot-api', 'fs', 'os', 'path', 'stream', 'util',
          'crypto', 'child_process', 'readline', 'request']:
    deps.pop(k, None)
deps.update({
    '@whiskeysockets/baileys': 'latest',
    'qs': '^6.13.0',
    'nodemailer': '^6.9.14',
    'form-data': '^4.0.0',
    'mime-types': '^2.1.35',
    'ms': '^2.1.3',
    'file-type': '^16.5.4',
    'telegraf': '^4.16.3',
})
pj['dependencies'] = dict(sorted(deps.items()))
json.dump(pj, open('package.json', 'w', encoding='utf-8'), indent=4, ensure_ascii=False)
open('package.json', 'a').write('\n')
print('package.json OK')
PY

echo "== 2/5 Tulis .gitignore"
cat > .gitignore <<'GI'
node_modules/
connection/
sockSessions/
data/
.env
*.log
GI

echo "== 3/5 Bersihkan secret yang dikenal"
python3 - <<'PY'
import re, glob
pats = [
    r"ghp_[A-Za-z0-9_]{20,}",
    r"github_pat_[A-Za-z0-9_]{20,}",
    r"AIza[0-9A-Za-z_-]{35}",
    r"fgsiapi-[A-Za-z0-9_-]+",
    r"ptla_[A-Za-z0-9]{20,}",
    r"CiaaTopUp_[A-Za-z0-9]+",
    r"\b\d{8,10}:AA[A-Za-z0-9_-]{30,}",
]
files = [f for f in glob.glob('**/*', recursive=True)
         if f.endswith(('.js', '.json', '.md', '.html')) and 'node_modules' not in f]
for f in files:
    s = open(f, encoding='utf-8', errors='ignore').read()
    t = s
    for p in pats:
        t = re.sub(p, '', t)
    if t != s:
        open(f, 'w', encoding='utf-8').write(t)
        print('dibersihkan:', f)
PY

LEFT=$(grep -rlE "ghp_|github_pat_|AIza[0-9A-Za-z_-]{35}|fgsiapi-|ptla_" --include=*.js --include=*.json --include=*.md . 2>/dev/null | grep -v node_modules || true)
if [ -n "$LEFT" ]; then
  echo "STOP: masih ada secret di file berikut, hapus manual:"
  echo "$LEFT"
  exit 1
fi

echo "== 4/5 Git commit"
git config --global user.name >/dev/null 2>&1 || git config --global user.name "Dermawan"
git config --global user.email >/dev/null 2>&1 || git config --global user.email "dermawaneka395@gmail.com"
[ -d .git ] || git init -q
git branch -M main
git remote get-url origin >/dev/null 2>&1 || git remote add origin https://github.com/dermawaneka395-collab/Web-Ampos.git
git add -A
if git diff --cached --name-only | grep -qE '^(connection/|sockSessions/|\.env)'; then
  echo "STOP: file sensitif ikut ter-stage, periksa .gitignore"
  exit 1
fi
git commit -qm "auto setup" || echo "(tidak ada perubahan baru)"

echo "== 5/5 Push ke GitHub (akan diminta username & token)"
git push -u origin main
echo "SELESAI. Railway akan deploy ulang otomatis."
