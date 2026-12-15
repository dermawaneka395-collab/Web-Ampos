# Web Pairing WhatsApp

Hubungkan WhatsApp bot lewat website, tanpa login panel.

## Cara pakai
1. Isi `.env` (lihat `.env.example`), minimal `WEB_TOKEN`.
2. Jalankan `npm install` lalu `npm start`.
3. Buka `http://IP-SERVER:3000`, isi token admin dan nomor WhatsApp (format 628xxx).
4. Masukkan kode yang muncul di WhatsApp: Perangkat tertaut > Tautkan perangkat > Tautkan dengan nomor telepon.

## API (untuk diintegrasikan ke website kamu)

| Method | Endpoint | Header | Body | Keterangan |
|---|---|---|---|---|
| GET | `/api/status` | - | - | Status koneksi (publik, tanpa kode) |
| POST | `/api/pair` | `x-admin-token` | `{"phone":"628xxx"}` | Dapat kode pairing |
| POST | `/api/logout` | `x-admin-token` | - | Reset sesi WhatsApp |

Contoh pemakaian dari website lain:

```html
<script>
async function hubungkanWA(token, nomor) {
  const res = await fetch('https://bot.domainkamu.com/api/pair', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-admin-token': token },
    body: JSON.stringify({ phone: nomor })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error);
  return data.code; // tampilkan ke user
}
</script>
```

Atau tampilkan halaman bawaan di dalam website lewat iframe:

```html
<iframe src="https://bot.domainkamu.com" width="480" height="640" style="border:0"></iframe>
```

## Catatan keamanan
- Token `WEB_TOKEN` jangan ditaruh di kode frontend publik. Jika website dibuka untuk umum, pakai halaman server-side atau backend kamu sendiri yang memanggil `/api/pair`.
- Pairing dibatasi 5 percobaan per 10 menit per IP.
- Pakai HTTPS (reverse proxy seperti Nginx/Caddy) saat diakses dari internet.
