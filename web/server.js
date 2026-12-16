'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const gateway = require('./gateway');
const sessions = require('./sessions');

const PORT = Number(process.env.PORT || process.env.WEB_PORT || 3000);
const HOST = process.env.WEB_HOST || '0.0.0.0';
const TOKEN = process.env.WEB_TOKEN || '';
const CORS_ORIGIN = process.env.WEB_CORS_ORIGIN || '*';
const PAGE = fs.readFileSync(path.join(__dirname, 'public', 'index.html'), 'utf8');

// Batas percobaan pairing: 5 kali per 10 menit per IP
const hits = new Map();
const WINDOW_MS = 10 * 60 * 1000;
const MAX_HITS = 5;

function rateOk(ip) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter(t => now - t < WINDOW_MS);
  if (list.length >= MAX_HITS) { hits.set(ip, list); return false; }
  list.push(now);
  hits.set(ip, list);
  return true;
}

function tokenOk(provided) {
  if (!TOKEN || !provided) return false;
  const a = Buffer.from(String(provided));
  const b = Buffer.from(TOKEN);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function send(res, status, obj) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': CORS_ORIGIN,
    'Access-Control-Allow-Headers': 'Content-Type, x-admin-token',
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS'
  });
  res.end(JSON.stringify(obj));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', chunk => {
      data += chunk;
      if (data.length > 10000) {
        req.destroy();
        reject(gateway.httpError(413, 'Body terlalu besar'));
      }
    });
    req.on('end', () => {
      if (!data) return resolve({});
      try { resolve(JSON.parse(data)); }
      catch (_) { reject(gateway.httpError(400, 'JSON tidak valid')); }
    });
    req.on('error', reject);
  });
}

async function handle(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const ip = req.socket.remoteAddress || 'unknown';

  if (req.method === 'OPTIONS') return send(res, 204, {});

  if (req.method === 'GET' && url.pathname === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end(PAGE);
  }

  // ===== API publik multi-session =====
  if (req.method === 'POST' && url.pathname === '/api/sessions') {
    if (!rateOk(ip)) return send(res, 429, { error: 'Terlalu banyak percobaan, tunggu 10 menit.' });
    const body = await readBody(req);
    const result = await sessions.createSession(body.phone);
    return send(res, 200, { ok: true, ...result,
      hint: 'Di WhatsApp: Perangkat tertaut > Tautkan perangkat > Tautkan dengan nomor telepon, lalu masukkan kode ini.' });
  }
  const sm = url.pathname.match(/^\/api\/sessions\/([a-f0-9]{16})$/);
  if (sm && req.method === 'GET') {
    const info = sessions.getSession(sm[1]);
    return info ? send(res, 200, info) : send(res, 404, { error: 'Session tidak ditemukan.' });
  }
  if (sm && req.method === 'DELETE') {
    const ok = await sessions.logoutSession(sm[1]);
    return ok ? send(res, 200, { ok: true }) : send(res, 404, { error: 'Session tidak ditemukan.' });
  }
  if (req.method === 'GET' && url.pathname === '/api/stats') {
    return send(res, 200, sessions.stats());
  }

  if (req.method === 'GET' && url.pathname === '/api/status') {
    return send(res, 200, gateway.getStatus());
  }

  if (req.method === 'POST' && url.pathname === '/api/pair') {
    if (!TOKEN) return send(res, 503, { error: 'WEB_TOKEN belum diset di environment.' });
    if (!rateOk(ip)) return send(res, 429, { error: 'Terlalu banyak percobaan, tunggu 10 menit.' });
    if (!tokenOk(req.headers['x-admin-token'])) return send(res, 401, { error: 'Token salah.' });
    const body = await readBody(req);
    const { code } = await gateway.requestPairing(body.phone);
    return send(res, 200, {
      ok: true,
      code,
      hint: 'Di WhatsApp: Perangkat tertaut > Tautkan perangkat > Tautkan dengan nomor telepon, lalu masukkan kode ini.'
    });
  }

  if (req.method === 'POST' && url.pathname === '/api/logout') {
    if (!TOKEN) return send(res, 503, { error: 'WEB_TOKEN belum diset di environment.' });
    if (!rateOk(ip)) return send(res, 429, { error: 'Terlalu banyak percobaan, tunggu 10 menit.' });
    if (!tokenOk(req.headers['x-admin-token'])) return send(res, 401, { error: 'Token salah.' });
    return send(res, 200, await gateway.logout());
  }

  return send(res, 404, { error: 'Not found' });
}

function startWebServer() {
  if (String(process.env.WEB_DISABLE || '').toLowerCase() === 'true') return null;
  const server = http.createServer((req, res) => {
    handle(req, res).catch(err => {
      console.error('[web]', err.message);
      if (!res.headersSent) send(res, err.status || 500, { error: err.message || 'Server error' });
    });
  });
  sessions.init().catch(err => console.error('[sessions]', err.message));
  server.listen(PORT, HOST, () => {
    console.log(`🌐 Web pairing aktif di http://${HOST}:${PORT}`);
    if (!TOKEN) console.log('⚠️  WEB_TOKEN belum diset, fitur pairing & logout dinonaktifkan.');
  });
  return server;
}

module.exports = { startWebServer };
