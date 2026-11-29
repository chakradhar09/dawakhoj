import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { SEED, PACK } from './seed.js';

const path = process.env.DB_PATH || 'data/dawakhoj.db';
if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
export const db = new DatabaseSync(path);

db.exec(`
CREATE TABLE IF NOT EXISTS items (
  id INTEGER PRIMARY KEY,
  brand TEXT NOT NULL UNIQUE COLLATE NOCASE,
  salt TEXT NOT NULL DEFAULT '',
  strength TEXT NOT NULL DEFAULT '',
  form TEXT NOT NULL DEFAULT 'tablet',
  unit TEXT NOT NULL DEFAULT 'strip',
  rack TEXT NOT NULL DEFAULT 'Counter drawer',
  shelf INTEGER NOT NULL DEFAULT 1,
  qty INTEGER NOT NULL DEFAULT 0 CHECK (qty >= 0), -- base units: tablets/capsules, or whole bottles/tubes
  pack INTEGER NOT NULL DEFAULT 1 CHECK (pack >= 1), -- tablets per strip (1 = counted whole)
  reorder INTEGER NOT NULL DEFAULT 5, -- base units
  expiry TEXT,
  rx INTEGER NOT NULL DEFAULT 0,
  aliases TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS changes (
  id INTEGER PRIMARY KEY,
  at TEXT NOT NULL DEFAULT (datetime('now')),
  item_id INTEGER,
  before TEXT,          -- JSON row before the change (NULL = item was created)
  summary TEXT NOT NULL,
  source TEXT NOT NULL, -- voice | desktop | csv | undo
  undone INTEGER NOT NULL DEFAULT 0
);`);

const FIELDS = ['brand', 'salt', 'strength', 'form', 'unit', 'pack', 'rack', 'shelf', 'qty', 'reorder', 'expiry', 'rx', 'aliases'];

// One-time migration for databases made before tablet counting: add pack, convert strips to tablets.
if (!db.prepare('PRAGMA table_info(items)').all().some((c) => c.name === 'pack')) {
  db.exec('BEGIN');
  db.exec('ALTER TABLE items ADD COLUMN pack INTEGER NOT NULL DEFAULT 1');
  for (const [brand, pack] of Object.entries(PACK)) {
    db.prepare('UPDATE items SET pack = ?, qty = qty * ?, reorder = reorder * ? WHERE brand = ?').run(pack, pack, pack, brand);
  }
  db.exec('COMMIT');
}

const isoInDays = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);

export function seedIfEmpty() {
  if (db.prepare('SELECT COUNT(*) c FROM items').get().c > 0) return;
  for (const s of SEED) {
    const pack = PACK[s.brand] || 1; // seed lists strips; store tablets
    insertRow({ ...s, pack, qty: s.qty * pack, reorder: s.reorder * pack, expiry: typeof s.expiry === 'number' ? isoInDays(s.expiry) : s.expiry, aliases: s.aliases.join('|') });
  }
}

function insertRow(r) {
  const { lastInsertRowid } = db.prepare(
    `INSERT INTO items (${FIELDS.join(',')}) VALUES (${FIELDS.map(() => '?').join(',')})`
  ).run(...FIELDS.map((f) => r[f] ?? null));
  return Number(lastInsertRowid);
}

export const allItems = () => db.prepare('SELECT * FROM items ORDER BY brand').all().map(clean);
export const getItem = (id) => clean(db.prepare('SELECT * FROM items WHERE id = ?').get(id));
const clean = (r) => (r ? { ...r } : null); // node:sqlite rows have a null prototype

/** Every write goes through here so it is logged and can be undone. */
export function saveItem(id, patch, summary, source) {
  const before = id ? getItem(id) : null;
  if (id && !before) throw new Error('item not found');
  const row = { ...(before || {}), ...patch };
  db.exec('BEGIN');
  try {
    if (before) {
      db.prepare(`UPDATE items SET ${FIELDS.map((f) => `${f} = ?`).join(', ')}, updated_at = datetime('now') WHERE id = ?`)
        .run(...FIELDS.map((f) => row[f] ?? null), id);
    } else {
      id = insertRow(row);
    }
    db.prepare('INSERT INTO changes (item_id, before, summary, source) VALUES (?, ?, ?, ?)')
      .run(id, before ? JSON.stringify(before) : null, summary, source);
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
  return getItem(id);
}

// a change logged before tablet counting has no pack in its snapshot; restoring it would put strip counts back
export const lastChange = () => db.prepare(`SELECT * FROM changes WHERE undone = 0 AND source != ? AND (before IS NULL OR before LIKE '%"pack":%') ORDER BY id DESC LIMIT 1`).get('undo');
export const recentChanges = (n = 20) => db.prepare('SELECT * FROM changes ORDER BY id DESC LIMIT ?').all(n).map(clean);

export function undoChange(change) {
  db.exec('BEGIN');
  try {
    if (change.before) {
      const b = JSON.parse(change.before);
      db.prepare(`UPDATE items SET ${FIELDS.map((f) => `${f} = ?`).join(', ')}, updated_at = datetime('now') WHERE id = ?`)
        .run(...FIELDS.map((f) => b[f] ?? null), change.item_id);
    } else {
      db.prepare('DELETE FROM items WHERE id = ?').run(change.item_id);
    }
    db.prepare('UPDATE changes SET undone = 1 WHERE id = ?').run(change.id);
    db.prepare('INSERT INTO changes (item_id, before, summary, source, undone) VALUES (?, NULL, ?, ?, 1)')
      .run(change.item_id, `Undo: ${change.summary}`, 'undo');
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

export { FIELDS };
