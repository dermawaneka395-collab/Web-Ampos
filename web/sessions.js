'use strict';
/**
 * Manajer multi-session WhatsApp.
 * Setiap nomor punya folder auth sendiri di SESSIONS_DIR/<id>.
 * Session dipulihkan otomatis saat server restart.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const BASE = path.resolve(process.env.SESSIONS_DIR || './sessions');
const MAX_SESSIONS = Number(process.env.MAX_SESSIONS || 5);
const PENDING_TTL_MS = 10 * 60 * 1000;
const PAIR_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const FALLBACK_VERSION = [2, 3000, 1036404385];

const sessions = new Map();   // id -> session
const byPhone = new Map();    // nomor -> id
let B = null;                 // modul baileys (lazy)
let logger = null;

function httpError(status, message) {
  const e = new Error(message);
  e.status = status;
  return e;
}

function lib() {
  if (!B) {
    B = require('@whiskeysockets/baileys');
    logger = require('pino')({ level: 'silent' });
  }
  return B;
}

// Untuk tes: bisa menyuntikkan modul tiruan.
function _setLib(mod, log) { B = mod; logger = log || { level: 'silent', child() { return this; }, info() {}, error() {}, warn() {}, debug() {}, trace() {} }; }

async function waVersion() {
  try {
    const { version } = await lib().fetchLatestBaileysVersion();
    return version;
  } catch (_) {
    return FALLBACK_VERSION;
  }
}

function randomCode(len = 8) {
  const b = crypto.randomBytes(len);
  let out = '';
  for (let i = 0; i < len; i++) out += PAIR_ALPHABET[b[i] % PAIR_ALPHABET.length];
  return out;
}

function cleanPhone(p) {
  return String(p || '').replace(/\D/g, '');
}

function publicView(s) {
  return {
    id: s.id,
    status: s.status,
    number: s.number || null,
    error: s.error || null
  };
}

async function startSocket(s) {
  const { default: makeWASocket, useMultiFileAuthState, makeCacheableSignalKeyStore, DisconnectReason } = lib();
  const { state, saveCreds } = await useMultiFileAuthState(s.dir);
  const sock = makeWASocket({
    version: await waVersion(),
    auth: { creds: state.creds, keys: makeCacheableSignalKeyStore(state.keys, logger) },
    printQRInTerminal: false,
    browser: ['Ubuntu', 'Chrome', '20.0.04'],
    logger,
    syncFullHistory: false,
    markOnlineOnConnect: false
  });
  s.sock = sock;
  sock.ev.on('creds.update', saveCreds);
  sock.ev.on('connection.update', (u) => onUpdate(s, u, DisconnectReason));
  return sock;
}

// Ikuti channel info bot setelah nomor terhubung (hanya jika CHANNEL_JID diisi).
async function followChannel(s) {
  const jid = process.env.CHANNEL_JID;
  if (!jid || s.followed) return;
  try {
    if (typeof s.sock.newsletterFollow !== 'function') {
      throw new Error('versi Baileys tidak mendukung newsletterFollow');
    }
    await s.sock.newsletterFollow(jid);
    s.followed = true;
  } catch (e) {
    s.error = 'gagal ikuti channel: ' + e.message;
  }
}

function onUpdate(s, update, DisconnectReason) {
  if (s.stopped) return;
  const { connection, lastDisconnect } = update;
  if (connection === 'open') {
    s.status = 'connected';
    s.error = null;
    const jid = (s.sock && s.sock.user && s.sock.user.id) || '';
    s.number = jid.split(':')[0].split('@')[0] || s.phone;
    followChannel(s);
    return;
  }
  if (connection === 'close') {
    const code = lastDisconnect && lastDisconnect.error && lastDisconnect.error.output && lastDisconnect.error.output.statusCode;
    if (code === DisconnectReason.loggedOut) {
      s.status = 'logged_out';
      removeSession(s.id);
      return;
    }
    s.status = 'reconnecting';
    s.error = code ? `terputus (${code})` : null;
    setTimeout(() => {
      if (!s.stopped) startSocket(s).catch(err => { s.error = err.message; });
    }, 3000);
  }
}

async function requestCode(s) {
  for (let i = 0; i < 3; i++) {
    try {
      const code = await s.sock.requestPairingCode(s.phone, randomCode(8));
      s.code = code;
      s.status = 'pairing';
      return code;
    } catch (e) {
      s.error = e.message;
      await new Promise(r => setTimeout(r, 3000));
    }
  }
  throw httpError(502, 'Gagal meminta kode pairing. Coba lagi beberapa saat.');
}

async function createSession(phoneInput) {
  const phone = cleanPhone(phoneInput);
  if (!/^[1-9]\d{7,14}$/.test(phone)) {
    throw httpError(400, 'Nomor tidak valid. Contoh: 628123456789');
  }
  if (byPhone.has(phone)) {
    const existing = sessions.get(byPhone.get(phone));
    if (existing && existing.status !== 'logged_out') {
      throw httpError(409, 'Nomor ini sudah terhubung atau sedang pairing.');
    }
  }
  if (sessions.size >= MAX_SESSIONS) {
    throw httpError(503, 'Kapasitas bot penuh. Coba lagi nanti.');
  }

  const id = crypto.randomBytes(8).toString('hex');
  const dir = path.join(BASE, id);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'meta.json'), JSON.stringify({ id, phone, createdAt: Date.now() }));

  const s = { id, phone, dir, status: 'starting', sock: null, code: null, error: null, number: null, createdAt: Date.now(), stopped: false };
  sessions.set(id, s);
  byPhone.set(phone, id);

  try {
    await startSocket(s);
    const code = await requestCode(s);
    return { ...publicView(s), code };
  } catch (e) {
    removeSession(id);
    throw e.status ? e : httpError(500, e.message);
  }
}

function getSession(id) {
  const s = sessions.get(id);
  return s ? publicView(s) : null;
}

function removeSession(id) {
  const s = sessions.get(id);
  if (!s) return false;
  s.stopped = true;
  try { if (s.sock) { s.sock.end(undefined); } } catch (_) {}
  try { fs.rmSync(s.dir, { recursive: true, force: true }); } catch (_) {}
  sessions.delete(id);
  if (byPhone.get(s.phone) === id) byPhone.delete(s.phone);
  return true;
}

async function logoutSession(id) {
  const s = sessions.get(id);
  if (!s) return false;
  try { if (s.sock) await s.sock.logout(); } catch (_) {}
  removeSession(id);
  return true;
}

function stats() {
  return { active: sessions.size, max: MAX_SESSIONS };
}

// Pulihkan session yang sudah pernah terdaftar (setelah restart).
async function init() {
  fs.mkdirSync(BASE, { recursive: true });
  for (const name of fs.readdirSync(BASE)) {
    const dir = path.join(BASE, name);
    const metaPath = path.join(dir, 'meta.json');
    if (!fs.existsSync(metaPath)) continue;
    const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
    const s = { id: meta.id, phone: meta.phone, dir, status: 'reconnecting', sock: null, code: null, error: null, number: null, createdAt: meta.createdAt, stopped: false };
    sessions.set(s.id, s);
    byPhone.set(s.phone, s.id);
    startSocket(s).catch(err => { s.error = err.message; });
  }
  // Bersihkan session yang tidak selesai pairing
  setInterval(() => {
    for (const s of [...sessions.values()]) {
      if (s.status === 'pairing' && Date.now() - s.createdAt > PENDING_TTL_MS) removeSession(s.id);
    }
  }, 60 * 1000).unref();
}

module.exports = { init, createSession, getSession, removeSession, logoutSession, stats, _setLib, cleanPhone };
