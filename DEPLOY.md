# Cara deploy

## Yang bisa dan tidak bisa di Vercel
- **Vercel TIDAK bisa menjalankan bot** (WhatsApp butuh proses yang selalu hidup dan penyimpanan file permanen). Vercel hanya cocok untuk **halaman web** (`web/public/`).
- **Bot (backend)** jalankan di VPS, Railway, Render, Koyeb, atau Fly.io yang mendukung Docker / proses panjang.

## 1. Backend (bot + API)
Pakai Docker (Railway / Render / Koyeb / VPS):

```bash
docker build -t marin-web .
docker run -d -p 3000:3000 \
  -e WEB_TOKEN=token_rahasia_kamu \
  -v marin-data:/app/data \
  --name marin marin-web
```

Opsional tambahkan `-e BOT_TOKEN=...` dan `-e OWNER_IDS=...` jika ingin Telegram aktif. Tanpa keduanya, bot WhatsApp + web tetap jalan.

Volume `/app/data` wajib agar sesi WhatsApp tidak hilang saat restart.

Tanpa Docker (VPS): `npm install`, lalu `WEB_TOKEN=... node index.js`. Pastikan `ffmpeg` terpasang.

## 2. Halaman web (Vercel / hosting statis apa pun)
- Upload folder `web/public/` ke Vercel (drag & drop di dashboard) atau hosting statis lain.
- Buka halaman itu, isi **Alamat server bot** dengan URL backend kamu (contoh `https://marin.up.railway.app`), lalu isi token dan nomor.

Pastikan backend pakai HTTPS. Jika ingin membatasi domain yang boleh memanggil API, set `WEB_CORS_ORIGIN=https://domain-vercel-kamu.vercel.app`.

## Telegram
Token Telegram bersifat opsional. Kosongkan `BOT_TOKEN` untuk menonaktifkan Telegram sepenuhnya.

## Railway (langkah singkat)
1. New Project → Deploy from GitHub repo (atau `railway up` dari CLI). Railway otomatis memakai `Dockerfile`.
2. Tab **Variables**, isi:
   - `WEB_TOKEN` = token rahasia kamu
   - `SESSION_DIR` = `/app/data/connection`
   - `WEB_ONLY` = `true`
   - (opsional) `BOT_TOKEN`, `OWNER_IDS`
3. Tab **Volumes** → tambah volume dengan mount path `/app/data`. Tanpa ini sesi WhatsApp hilang setiap redeploy.
4. Tab **Settings → Networking** → Generate Domain. Itu alamat HTTPS-nya.
5. Isi alamat itu di kolom "Alamat server bot" pada halaman web.
