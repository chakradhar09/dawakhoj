// Voice pipeline after speech-to-text: understand -> match -> act (code only) -> reply.
import { randomUUID } from 'node:crypto';
import { allItems, getItem, saveItem, lastChange, undoChange } from './db.js';
import { parseUtterance, matchItem, answerYesNo, isNo, isUndo, extractNumbers, extractRacks, extractShelf } from './nlu.js';
import { T, SAFETY_LINE, qtyText } from './replies.js';

const PENDING_TTL = 5 * 60e3;
const pending = new Map(); // id -> {kind, itemId, delta, rack, shelf, changeId, summary, at}

const daysTo = (iso) => (iso ? (new Date(iso) - Date.now()) / 864e5 : Infinity);
export const expiringSoon = (items) => items.filter((i) => i.qty > 0 && daysTo(i.expiry) <= 60).sort((a, b) => a.expiry.localeCompare(b.expiry));
export const lowStock = (items) => items.filter((i) => i.qty < i.reorder).sort((a, b) => a.qty - b.qty);
const normSalt = (i) => `${i.salt}|${i.strength}`.toLowerCase().replace(/\s+/g, '');
export const sameSalt = (item, items) => items.filter((i) => i.id !== item.id && i.qty > 0 && normSalt(i) === normSalt(item));

function stockReply(item, items, lang, kindIfIn) {
  if (item.qty > 0) return { say: kindIfIn === 'find' ? T.found(item, lang) : T.inStock(item, lang), kind: 'item', item };
  const alts = sameSalt(item, items);
  const say = [T.outOfStock(item, lang), alts.length ? T.sameSalt(alts, lang) : ''].filter(Boolean).join(' ');
  // safety line is always shown on screen when same-salt info is shown
  return { say, kind: 'item', item, alternatives: alts, safety: alts.length ? SAFETY_LINE : null };
}

function newPending(p) {
  for (const [k, v] of pending) if (Date.now() - v.at > PENDING_TTL) pending.delete(k);
  const id = randomUUID();
  pending.set(id, { ...p, at: Date.now() });
  return { id, summary: p.summary, diff: p.diff, ask: p.kind.startsWith('need_') ? p.kind : undefined };
}

// before -> after, so the confirm card shows what WILL change, not the current tag
const diffOf = (item, to) => ({ brand: item.brand, unit: item.unit, pack: item.pack, form: item.form, rack: [item.rack, to.rack ?? item.rack], qty: [item.qty, to.qty ?? item.qty], shelf: [item.shelf, to.shelf ?? item.shelf] });

function askPut(item, delta, rack, shelf, lang, base) {
  rack ||= item.rack;
  shelf ??= rack === item.rack ? item.shelf : 1;
  const summary = `Add ${qtyText(delta, item, 'en')} of ${item.brand} to ${rack} (${item.qty} → ${item.qty + delta})`;
  const diff = diffOf(item, { rack, shelf, qty: item.qty + delta });
  return { ...base, say: T.confirmPut(item, delta, rack, lang), kind: 'confirm', item, pending: newPending({ kind: 'put_away', itemId: item.id, delta, rack, shelf, summary, diff }) };
}
function askSale(item, delta, lang, base) {
  if (delta > item.qty) return { ...base, say: T.notEnough(item, delta, lang), kind: 'item', item };
  const summary = `Sold ${qtyText(delta, item, 'en')} of ${item.brand} (${item.qty} → ${item.qty - delta})`;
  const diff = diffOf(item, { qty: item.qty - delta });
  return { ...base, say: T.confirmSale(item, delta, lang), kind: 'confirm', item, pending: newPending({ kind: 'sale', itemId: item.id, delta, summary, diff }) };
}
// a spoken count -> base units: "5 goli" = 5 tablets, "2 strip" (or no unit) = 2 x pack
const toBase = (n, unit, item) => (unit === 'tablet' ? n : n * (item.pack || 1));
// quantity: what the speaker said, never a strength that is part of the brand ("650")
function spokenQty(parsed, text, item) {
  if (parsed.quantity) return toBase(parsed.quantity, parsed.unit, item);
  const brandNums = `${item.brand} ${item.aliases}`.match(/\d+/g)?.map(Number) || [];
  const x = extractNumbers(text).find((v) => v.n > 0 && !brandNums.includes(v.n));
  return x ? toBase(x.n, x.unit, item) : null;
}
function askMove(item, rack, shelf, lang, base) {
  const summary = `Move ${item.brand} from ${item.rack} to ${rack}`;
  shelf ??= item.shelf;
  return { ...base, say: T.confirmMove(item, rack, lang), kind: 'confirm', item, pending: newPending({ kind: 'move', itemId: item.id, rack, shelf, summary, diff: diffOf(item, { rack, shelf }) }) };
}

/** Run a confirmed change. Recomputes from the current row, so the numbers are never stale. */
export function confirm(id, yes, lang, emit) {
  const p = pending.get(id);
  pending.delete(id);
  if (!p || Date.now() - p.at > PENDING_TTL || p.kind.startsWith('need_')) return { say: T.expired(lang), kind: 'message' };
  if (!yes) return { say: T.cancelled(lang), kind: 'cancelled' };
  if (p.kind === 'undo') {
    const c = lastChange();
    if (!c || c.id !== p.changeId) return { say: T.expired(lang), kind: 'message' };
    undoChange(c);
    emit({ type: 'items' });
    const it = c.item_id ? getItem(c.item_id) : null;
    if (it) emit({ type: 'highlight', rack: it.rack });
    return { say: T.undone(lang), kind: 'saved', undone: true, item: it, highlightRack: it?.rack };
  }
  const cur = getItem(p.itemId);
  if (!cur) return { say: T.expired(lang), kind: 'message' };
  if (p.kind === 'sale' && p.delta > cur.qty) return { say: T.notEnough(cur, p.delta, lang), kind: 'message' }; // sold elsewhere meanwhile
  const patch = p.kind === 'put_away' ? { qty: cur.qty + p.delta, rack: p.rack, shelf: p.shelf }
    : p.kind === 'sale' ? { qty: cur.qty - p.delta } : { rack: p.rack, shelf: p.shelf };
  const item = saveItem(cur.id, patch, p.summary, 'voice');
  emit({ type: 'items' });
  emit({ type: 'highlight', rack: item.rack });
  return { say: T.saved(item, lang), kind: 'saved', item, highlightRack: item.rack };
}

// lang = the reply language (what the screen and voice use). What was spoken can be any of hi/te/en:
// the keyword rules and aliases cover all three, so input language never needs to match it.
export async function handleUtterance({ text, lang, replyLang, pendingId, itemId }, emit) {
  lang = replyLang || lang || 'hi';
  text = String(text || '').slice(0, 300).trim();
  if (!text) return { say: T.unknown(lang), kind: 'message' };

  // 1. an open question
  const open = pendingId && pending.get(pendingId);
  if (open) {
    if (open.kind === 'need_qty' || open.kind === 'need_rack') {
      // "How many strips?" -> "20"; "Which rack?" -> "C3". Anything else is a new request.
      const item = getItem(open.itemId);
      const x = open.kind === 'need_qty' && extractNumbers(text).find((v) => v.n > 0);
      const rack = open.kind === 'need_rack' && extractRacks(text).at(-1);
      if (item && x) {
        pending.delete(pendingId);
        const n = toBase(x.n, x.unit, item);
        return open.sale ? askSale(item, n, lang, {}) : askPut(item, n, open.rack, open.shelf, lang, {});
      }
      if (item && rack && rack !== item.rack) { pending.delete(pendingId); return askMove(item, rack, extractShelf(text), lang, {}); }
      if (isNo(text)) { pending.delete(pendingId); return { say: T.cancelled(lang), kind: 'cancelled' }; }
    } else {
      const yn = answerYesNo(text);
      if (yn) return confirm(pendingId, yn === 'yes', lang, emit);
    }
    pending.delete(pendingId); // anything else: drop the question, treat as a new request
  }

  // 2. "galat hai / undo" -> read back the last change, revert only after confirmation
  if (isUndo(text)) {
    const c = lastChange();
    if (!c) return { say: T.nothingToUndo(lang), kind: 'message' };
    const before = c.before ? JSON.parse(c.before) : null;
    const now = c.item_id ? getItem(c.item_id) : null;
    const say = before && now ? T.confirmUndoItem(before, lang) : T.confirmUndo(c.summary, lang);
    const diff = before && now ? diffOf(now, { rack: before.rack, qty: before.qty, shelf: before.shelf }) : undefined;
    return { say, kind: 'confirm', item: now, pending: newPending({ kind: 'undo', changeId: c.id, summary: `Undo: ${c.summary}`, diff }) };
  }

  const items = allItems();
  const parsed = await parseUtterance(text, lang, items.map((i) => i.brand));
  const base = { parsed };

  if (parsed.intent === 'list_expiring') {
    const list = expiringSoon(items);
    return { ...base, say: T.listExpiring(list, lang), kind: 'list', listKind: 'expiring', list };
  }
  if (parsed.intent === 'list_low_stock') {
    const list = lowStock(items);
    return { ...base, say: T.listLow(list, lang), kind: 'list', listKind: 'low', list };
  }

  // 3. resolve the item (LLM item_text first, then the whole transcript)
  // itemId: the user tapped one of the options after an "X or Y?" question
  const picked = itemId && items.find((i) => i.id === Number(itemId));
  let m = picked ? { status: 'match', item: picked } : matchItem(parsed.item_text, items);
  if (m.status === 'none') m = matchItem(text, items);
  if (parsed.intent === 'unknown' && m.status !== 'match') return { ...base, say: T.unknown(lang), kind: 'message' };
  if (m.status === 'ambiguous') return { ...base, say: T.ambiguous(...m.options, lang), kind: 'ask', options: m.options };
  if (m.status === 'none') return { ...base, say: T.notFound(parsed.item_text || text, lang), kind: 'message' };
  const item = m.item;
  const intent = parsed.intent === 'unknown' ? 'find' : parsed.intent; // a bare brand name = "where is it"

  if (intent === 'find' || intent === 'stock_check') {
    emit({ type: 'highlight', rack: item.rack });
    return { ...base, ...stockReply(item, items, lang, intent), highlightRack: item.rack };
  }

  if (intent === 'put_away' || intent === 'sale') {
    const sale = intent === 'sale';
    const delta = spokenQty(parsed, text, item);
    if (!delta || delta <= 0) {
      return { ...base, say: T.askQty(item, lang), kind: 'item', item, pending: newPending({ kind: 'need_qty', sale, itemId: item.id, rack: parsed.rack, shelf: parsed.shelf, summary: '' }) };
    }
    return sale ? askSale(item, delta, lang, base) : askPut(item, delta, parsed.rack, parsed.shelf, lang, base);
  }

  if (intent === 'move') {
    const rack = parsed.rack;
    if (!rack || rack === item.rack) {
      return { ...base, say: T.askRack(item, lang), kind: 'item', item, pending: newPending({ kind: 'need_rack', itemId: item.id, summary: '' }) };
    }
    return askMove(item, rack, parsed.shelf, lang, base);
  }

  return { ...base, say: T.unknown(lang), kind: 'message' };
}
