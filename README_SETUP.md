# Marin Kitagawa MD - Web Pairing (Final)

## Environment variables (isi di Railway → Variables)
| Nama | Wajib | Isi |
|---|---|---|
| WEB_TOKEN | ya | token rahasia untuk halaman web |
| SESSION_DIR | ya | /app/data/connection |
| WEB_ONLY | ya | true |
| NODE_OPTIONS | disarankan | --max-old-space-size=800 |
| OWNER_IDS | opsional | nomor owner Telegram |
| BOT_TOKEN | opsional | token bot Telegram (kosongkan jika tidak dipakai) |
| GOOGLE_API_KEY | opsional | untuk fitur Tenor/emoji mix dan Gemini |
| FGSI_APIKEY | opsional | untuk fitur yang memakai api fgsiapi |
| ZEEONE_APIKEY | opsional | untuk fitur nsfw api |
| GITHUB_TOKEN | opsional | untuk plugin Uploader-GH |

JANGAN isi `WEB_PORT` (Railway mengisi `PORT` otomatis).

## Sebelum pakai
1. Isi `lib/database/owner.json` dengan nomor kamu, format `628xxxx@s.whatsapp.net`.
2. Repo harus Private.
3. Railway: Volume mount path `/app/data`, Generate Domain.

## Pairing WhatsApp
Buka domain Railway → isi token admin dan nomor → masukkan kode di
WhatsApp: Perangkat tertaut → Tautkan perangkat → Tautkan dengan nomor telepon.

## Multi-session (halaman publik)
| Nama | Isi |
|---|---|
| SESSIONS_DIR | /app/data/sessions (wajib di Railway, supaya tidak hilang saat redeploy) |
| MAX_SESSIONS | jumlah nomor maksimal yang aktif, default 5 |

Halaman publik membuat session per nomor. Setiap session disimpan di folder sendiri
dan dipulihkan otomatis setelah server restart.

Catatan: versi ini baru menghubungkan nomor ke WhatsApp. Command bot (Marin.js)
belum dijalankan untuk setiap session.

## Auto-follow channel
| Nama | Isi |
|---|---|
| CHANNEL_JID | ID channel, formatnya 120363xxxxxxxxxx@newsletter (kosongkan jika tidak dipakai) |

Setelah nomor terhubung, nomor itu otomatis mengikuti channel tersebut.
Ini hanya jalan kalau versi Baileys yang terpasang mendukung newsletterFollow.

## Setup & deploy dari Termux
1. Sekali saja: `bash setup-termux.sh`
2. Setiap update: `bash deploy.sh "pesan commit"`

deploy.sh mengecek syntax, mencari secret, memastikan folder sesi tidak ikut ter-commit, lalu push.
Railway deploy otomatis setelah push berhasil.
