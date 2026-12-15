# Perubahan v2.1.0

## Fitur baru
- Web pairing WhatsApp (`web/`): minta kode pairing dan reset sesi dari browser, tanpa login panel.
- API `/api/status`, `/api/pair`, `/api/logout` untuk integrasi website.
- Rate limit percobaan pairing dan token salah.

## Perbaikan error
- `saveDatabase()` tidak terdefinisi (ReferenceError setiap ada pesan masuk). Diganti `saveDb()`.
- `file-type` diturunkan ke `^16.5.4` (v17+ hanya ESM dan gagal di `require`).
- Dependency bawaan Node (`fs`, `os`, `path`, `crypto`, `child_process`, `stream`, `util`, `readline`, `request`) dihapus dari `package.json`. `fs@0.0.1-security` dan `crypto` dari npm bisa merusak instalasi.

## Keamanan
- Token bot Telegram, API key panel Pterodactyl, dan API key pembayaran yang tertulis di kode dipindah ke `.env`.
  Nilai lama di zip asli sudah terekspos, sebaiknya di-revoke / ganti di masing-masing layanan.

# Perubahan v2.1.1
- Token Telegram **opsional**. Jika `BOT_TOKEN` kosong, Telegram dinonaktifkan dan WhatsApp + web tetap jalan (tidak ada lagi `process.exit`).
- Folder sesi bisa diatur lewat `SESSION_DIR` (dipakai untuk volume Docker).
- Halaman web bisa di-host terpisah (Vercel) dengan kolom "Alamat server bot".
- Ditambah `Dockerfile` dan `DEPLOY.md`.
- Dihapus dependency yang tidak dipakai: `sqlite3`, `node-telegram-bot-api`.
