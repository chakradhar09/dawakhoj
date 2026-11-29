import './env.js';
import express from 'express';
import { createServer } from 'node:http';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { db, seedIfEmpty, allItems, getItem, saveItem, recentChanges, FIELDS } from './db.js';
import { handleUtterance, confirm } from './voice.js';
import { RACKS } from './nlu.js';
import { sarvamEnabled, speechToText, textToSpeech } from './sarvam.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT || 3001);
const PROD = process.env.NODE_ENV === 'production';
const SHOP_PIN = process.env.SHOP_PIN || '1234';
const SHOP_EMAILS = (process.env.SHOP_EMAILS || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
// dev: fixed secret so logins survive --watch restarts; prod without SESSION_SECRET: logins reset on restart
const SECRET = process.env.SESSION_SECRET || (PROD ? randomBytes(32).toString('hex') : 'dawakhoj-dev-secret');
if (!process.env.SHOP_PIN) console.warn('[auth] SHOP_PIN not set, using demo PIN 1234');

seedIfEmpty();

const app = express();
const server = createServer(app);
app.use(express.json({ limit: '1mb' }));
app.use('/api/items/import', express.text({ type: '*/*', limit: '2mb' }));
app.use('/api/stt', express.raw({ type: '*/*', limit: '5mb' }));

// ---------- auth: single shop, email + shop PIN, HMAC-signed token ----------
const sign = (email) => createHmac('sha256', SECRET).update(email).digest('base64url');
const makeToken = (email) => `${Buffer.from(email).toString('base64url')}.${sign(email)}`;
function verify(token) {
  const [e, sig] = String(token || '').split('.');
  if (!e || !sig) return null;
  const email = Buffer.from(e, 'base64url').toString();
  const good = Buffer.from(sign(email));
  const got = Buffer.from(sig);
  return good.length === got.length && timingSafeEqual(good, got) ? email : null;
}

app.post('/api/login', (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const pin = String(req.body?.pin || '');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'Enter a valid email' });
  if (SHOP_EMAILS.length && !SHOP_EMAILS.includes(email)) return res.status(403).json({ error: 'This email is not on the shop list' });
  const a = Buffer.from(pin), b = Buffer.from(SHOP_PIN);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return res.status(401).json({ error: 'Wrong shop PIN' });
  res.json({ token: makeToken(email), email });
});

// public: lets the login screen show the demo PIN when no SHOP_PIN is configured (docker compose up with no .env)
app.get('/api/config', (req, res) => res.json({ demoPin: process.env.SHOP_PIN ? null : '1234' }));

app.use('/api', (req, res, next) => {
  const token = req.get('authorization')?.replace(/^Bearer /, '') || req.query.token;
  const email = verify(token);
  if (!email) return res.status(401).json({ error: 'Please log in' });
  req.user = email;
  next();
});

// ---------- live sync (SSE) ----------
const clients = new Set();
// Same state as polling JSON, for clients behind a proxy that buffers SSE (Cloudflare quick tunnels do).
const state = { version: 0, highlight: null };
const emit = (event) => {
  if (event.type === 'items') state.version++;
  if (event.type === 'highlight') state.highlight = { rack: event.rack, at: Date.now() };
  for (const c of clients) c.write(`data: ${JSON.stringify(event)}\n\n`);
};
app.get('/api/state', (req, res) => res.json(state));
app.get('/api/events', (req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  res.write('retry: 2000\ndata: {"type":"hello"}\n\n');
  clients.add(res);
  req.on('close', () => clients.delete(res));
});
setInterval(() => { for (const c of clients) c.write(': ping\n\n'); }, 20e3); // keeps tunnels/proxies from closing idle streams

// ---------- items ----------
app.get('/api/meta', (req, res) => res.json({ sarvam: sarvamEnabled(), racks: RACKS, user: req.user }));
app.get('/api/items', (req, res) => res.json(allItems()));
app.get('/api/changes', (req, res) => res.json(recentChanges(30)));

function cleanItem(body) {
  const r = {};
  for (const f of FIELDS) if (body[f] !== undefined) r[f] = body[f];
  if (r.brand !== undefined) r.brand = String(r.brand).trim();
  for (const f of ['shelf', 'qty', 'reorder']) if (r[f] !== undefined) r[f] = Math.max(0, parseInt(r[f], 10) || 0);
  if (r.pack !== undefined) r.pack = Math.min(1000, Math.max(1, parseInt(r.pack, 10) || 1));
  if (r.rx !== undefined) r.rx = r.rx === true || r.rx === 1 || /^(1|true|yes|y)$/i.test(String(r.rx)) ? 1 : 0;
  if (r.rack !== undefined && !RACKS.includes(r.rack)) throw new Error(`Unknown rack "${r.rack}"`);
  if (r.expiry && !/^\d{4}-\d{2}-\d{2}$/.test(r.expiry)) throw new Error('Expiry must be YYYY-MM-DD');
  if (Array.isArray(r.aliases)) r.aliases = r.aliases.join('|');
  return r;
}

app.post('/api/items', (req, res) => {
  try {
    const r = cleanItem(req.body || {});
    if (!r.brand) return res.status(400).json({ error: 'Brand is required' });
    const item = saveItem(null, r, `Added ${r.brand}`, 'desktop');
    emit({ type: 'items' });
    res.json(item);
  } catch (e) { res.status(400).json({ error: e.message }); }
});

app.put('/api/items/:id', (req, res) => {
  try {
    const before = getItem(Number(req.params.id));
    if (!before) return res.status(404).json({ error: 'Not found' });
    const r = cleanItem(req.body || {});
    const diff = Object.keys(r).filter((k) => String(r[k] ?? '') !== String(before[k] ?? '')).map((k) => `${k} ${before[k]} → ${r[k]}`);
    if (!diff.length) return res.json(before);
    const item = saveItem(before.id, r, `Edited ${before.brand}: ${diff.join(', ')}`, 'desktop');
    emit({ type: 'items' });
    res.json(item);
  } catch (e) { res.status(400).json({ error: e.message }); }
});

// ---------- CSV ----------
// qty and reorder are in tablets (or whole bottles/tubes when pack is 1)
const CSV_COLS = ['brand', 'salt', 'strength', 'form', 'unit', 'pack', 'rack', 'shelf', 'qty', 'reorder', 'expiry', 'rx', 'aliases'];
const csvCell = (v) => (/[",\n]/.test(String(v ?? '')) ? `"${String(v).replace(/"/g, '""')}"` : String(v ?? ''));

app.get('/api/items.csv', (req, res) => {
  res.set({ 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="dawakhoj-items.csv"' });
  res.send('﻿' + [CSV_COLS.join(','), ...allItems().map((i) => CSV_COLS.map((c) => csvCell(i[c])).join(','))].join('\n'));
});

export function parseCsv(text) {
  const rows = [];
  let row = [], cell = '', q = false;
  text = text.replace(/^﻿/, '');
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') q = false; else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',') { row.push(cell); cell = ''; } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim()));
}

app.post('/api/items/import', (req, res) => {
  const rows = parseCsv(String(req.body || ''));
  const head = (rows.shift() || []).map((h) => h.trim().toLowerCase());
  if (!head.includes('brand')) return res.status(400).json({ error: 'CSV needs a header row with a "brand" column' });
  const byBrand = new Map(allItems().map((i) => [i.brand.toLowerCase(), i]));
  let added = 0, updated = 0;
  const errors = [];
  rows.forEach((cells, n) => {
    try {
      const raw = Object.fromEntries(head.map((h, i) => [h, cells[i]?.trim()]).filter(([h, v]) => CSV_COLS.includes(h) && v !== undefined && v !== ''));
      const r = cleanItem(raw);
      if (!r.brand) throw new Error('missing brand');
      const ex = byBrand.get(r.brand.toLowerCase());
      if (ex) { saveItem(ex.id, r, `CSV update ${r.brand}`, 'csv'); updated++; } else { saveItem(null, r, `CSV add ${r.brand}`, 'csv'); added++; }
    } catch (e) { errors.push(`row ${n + 2}: ${e.message}`); }
  });
  emit({ type: 'items' });
  res.json({ added, updated, errors });
});

// ---------- voice ----------
app.post('/api/voice', async (req, res) => {
  const t0 = Date.now();
  try {
    const out = await handleUtterance(req.body || {}, emit);
    res.json({ ...out, ms: Date.now() - t0 });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Something went wrong', say: 'Error. Nothing changed.' });
  }
});
// ---------- Sarvam speech (only with SARVAM_API_KEY; the browser uses its own speech otherwise) ----------
app.post('/api/stt', async (req, res) => {
  if (!sarvamEnabled()) return res.status(503).json({ error: 'Sarvam key not set' });
  if (!req.body?.length) return res.status(400).json({ error: 'No audio' });
  try {
    res.json(await speechToText(req.body, req.get('content-type'), req.query.lang));
  } catch (e) {
    console.warn('[stt]', e.message);
    res.status(502).json({ error: 'Speech service not reachable' });
  }
});
app.post('/api/tts', async (req, res) => {
  if (!sarvamEnabled()) return res.status(503).json({ error: 'Sarvam key not set' });
  try {
    const mp3 = await textToSpeech(req.body?.text || '', req.body?.lang);
    res.set({ 'Content-Type': 'audio/mpeg', 'Cache-Control': 'no-store' }).send(mp3);
  } catch (e) {
    console.warn('[tts]', e.message);
    res.status(502).json({ error: 'Speech service not reachable' });
  }
});
app.post('/api/confirm', (req, res) => {
  const { id, yes, lang, replyLang } = req.body || {};
  res.json(confirm(id, !!yes, replyLang || lang || 'hi', emit));
});

// ---------- frontend ----------
if (PROD) {
  const dist = join(root, 'dist');
  app.use(express.static(dist));
  app.get(/^\/(?!api\/).*/, (req, res) => res.sendFile(join(dist, 'index.html')));
} else {
  const { createServer: createVite } = await import('vite');
  const vite = await createVite({ root, server: { middlewareMode: true, hmr: { server } }, appType: 'spa' });
  app.use(vite.middlewares);
}

server.listen(PORT, () => console.log(`DawaKhoj on http://localhost:${PORT}  (Sarvam: ${sarvamEnabled() ? 'on' : 'key not set, browser speech + keyword rules'})`));
export { db };
