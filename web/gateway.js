'use strict';
/**
 * Web gateway: menghubungkan WhatsApp lewat website (kode pairing),
 * tanpa perlu login ke panel. Dipakai bersama socket Baileys milik bot.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const SESSION_DIR = path.resolve(process.env.SESSION_DIR || './connection');
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const state = {
  sock: null,
  status: 'idle',        // idle | connecting | waiting_pairing | connected | disconnected | resetting
  number: null,
  error: null,
  resetting: false,
  connectFn: null
};

function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

function randomCode(len = 8) {
  const bytes = crypto.randomBytes(len);
  let out = '';
  for (let i = 0; i < len; i++) out += ALPHABET[bytes[i] % ALPHABET.length];
  return out;
}

function init({ connect }) {
  state.connectFn = connect;
}

// Jika WEB_ONLY=true (default), prompt pairing di terminal dimatikan.
function isWebOnly() {
  return String(process.env.WEB_ONLY || 'true').toLowerCase() === 'true';
}

function isResetting() {
  return state.resetting;
}

// Dipanggil dari index.js setiap kali socket baru dibuat.
function attach(sock) {
  state.sock = sock;
  state.status = 'connecting';
  state.error = null;
}

function isRegistered() {
  return !!(state.sock && state.sock.authState && state.sock.authState.creds &&
    state.sock.authState.creds.registered);
}

// Dipanggil dari handler connection.update di index.js.
function onConnectionUpdate(update = {}) {
  const { connection, lastDisconnect } = update;
  if (connection === 'open') {
    state.status = 'connected';
    state.error = null;
    const jid = (state.sock && state.sock.user && state.sock.user.id) || '';
    state.number = jid.split(':')[0].split('@')[0] || null;
  } else if (connection === 'close') {
    state.number = null;
    state.status = state.resetting ? 'resetting' : 'disconnected';
    const code = lastDisconnect && lastDisconnect.error &&
      lastDisconnect.error.output && lastDisconnect.error.output.statusCode;
    state.error = code ? `Koneksi terputus (kode ${code})` : null;
  }
}

// Status publik: TIDAK menampilkan kode pairing (kode hanya keluar lewat /api/pair yang pakai token).
function getStatus() {
  return {
    status: state.status,
    connected: state.status === 'connected',
    number: state.number,
    error: state.error
  };
}

async function requestPairing(phoneInput) {
  const phone = String(phoneInput || '').replace(/\D/g, '');
  if (!/^[1-9]\d{7,14}$/.test(phone)) {
    throw httpError(400, 'Nomor tidak valid. Gunakan format internasional, contoh 628123456789.');
  }
  if (isRegistered() || state.status === 'connected') {
    throw httpError(409, 'WhatsApp sudah terhubung. Lakukan reset sesi dulu jika ingin pairing ulang.');
  }
  if (!state.sock) {
    throw httpError(503, 'Bot sedang menyiapkan koneksi, coba lagi beberapa detik.');
  }

  const code = randomCode(8);
  try {
    const result = await state.sock.requestPairingCode(phone, code);
    state.status = 'waiting_pairing';
    state.error = null;
    return { code: result || code };
  } catch (e) {
    state.error = e.message;
    throw httpError(502, 'Gagal meminta kode pairing: ' + e.message + '. Coba lagi beberapa detik.');
  }
}

async function logout() {
  state.resetting = true;
  try {
    if (state.sock) {
      await state.sock.logout().catch(() => {});
      try { state.sock.end(undefined); } catch (_) {}
    }
  } catch (_) {}

  fs.rmSync(SESSION_DIR, { recursive: true, force: true });
  state.sock = null;
  state.status = 'resetting';
  state.number = null;

  // Tunggu event close lama lewat dulu, lalu buat koneksi baru untuk pairing ulang.
  setTimeout(() => {
    state.resetting = false;
    if (typeof state.connectFn === 'function') state.connectFn();
  }, 3000);

  return { ok: true };
}

module.exports = {
  init,
  attach,
  isWebOnly,
  isResetting,
  onConnectionUpdate,
  getStatus,
  requestPairing,
  logout,
  httpError,
  randomCode
};
