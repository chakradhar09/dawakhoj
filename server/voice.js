// Voice pipeline after speech-to-text: understand -> match -> act (code only) -> reply.
import { randomUUID } from 'node:crypto';
import { allItems, getItem, saveItem, lastChange, undoChange } from './db.js';
import { parseUtterance, matchItem, isYes, isNo, isUndo, extractNumbers } from './nlu.js';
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
  return { id, summary: p.summary };
}

/** Run a confirmed change. Recomputes from the current row, so the numbers are never stale. */
export function confirm(id, yes, lang, emit) {
  const p = pending.get(id);
  pending.delete(id);
  if (!p || Date.now() - p.at > PENDING_TTL) return { say: T.expired(lang), kind: 'message' };
  if (!yes) return { say: T.cancelled(lang), kind: 'message' };
  if (p.kind === 'undo') {
    const c = lastChange();
    if (!c || c.id !== p.changeId) return { say: T.expired(lang), kind: 'message' };
    undoChange(c);
    emit({ type: 'items' });
    const it = c.item_id ? getItem(c.item_id) : null;
    if (it) emit({ type: 'highlight', rack: it.rack });
    return { say: T.undone(lang), kind: it ? 'item' : 'message', item: it, highlightRack: it?.rack };
  }
  const cur = getItem(p.itemId);
  if (!cur) return { say: T.expired(lang), kind: 'message' };
  const patch = p.kind === 'put_away' ? { qty: cur.qty + p.delta, rack: p.rack, shelf: p.shelf } : { rack: p.rack, shelf: p.shelf };
  const item = saveItem(cur.id, patch, p.summary, 'voice');
  emit({ type: 'items' });
  emit({ type: 'highlight', rack: item.rack });
  return { say: T.saved(item, lang), kind: 'item', item, highlightRack: item.rack };
}

export async function handleUtterance({ text, lang = 'hi', pendingId, itemId }, emit) {
  text = String(text || '').slice(0, 300).trim();
  if (!text) return { say: T.unknown(lang), kind: 'message' };

  // 1. answer to an open "Add 20 strips…?" question
  if (pendingId && pending.has(pendingId)) {
    if (isYes(text)) return confirm(pendingId, true, lang, emit);
    if (isNo(text)) return confirm(pendingId, false, lang, emit);
    pending.delete(pendingId); // anything else: drop the question, treat as a new request
  }

  // 2. "galat hai / undo" -> read back the last change, revert only after confirmation
  if (isUndo(text)) {
    const c = lastChange();
    if (!c) return { say: T.nothingToUndo(lang), kind: 'message' };
    return { say: T.confirmUndo(c.summary, lang), kind: 'confirm', pending: newPending({ kind: 'undo', changeId: c.id, summary: `Undo: ${c.summary}` }) };
  }

  const items = allItems();
  const parsed = await parseUtterance(text, lang, items.map((i) => i.brand));
  const base = { parsed };

  if (parsed.intent === 'list_expiring') {
    const list = expiringSoon(items);
    return { ...base, say: T.listExpiring(list, lang), kind: 'list', title: 'Expiring in 60 days', list };
  }
  if (parsed.intent === 'list_low_stock') {
    const list = lowStock(items);
    return { ...base, say: T.listLow(list, lang), kind: 'list', title: 'Low stock (below reorder level)', list };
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

  if (intent === 'put_away') {
    // quantity: what the speaker said, never a strength that is part of the brand ("650")
    const brandNums = `${item.brand} ${item.aliases}`.match(/\d+/g)?.map(Number) || [];
    const delta = parsed.quantity ?? extractNumbers(text).map((x) => x.n).find((n) => !brandNums.includes(n)) ?? null;
    if (!delta || delta <= 0) return { ...base, say: T.askQty(item, lang), kind: 'item', item };
    const rack = parsed.rack || item.rack;
    const shelf = parsed.shelf ?? (rack === item.rack ? item.shelf : 1);
    const summary = `Add ${qtyText(delta, item.unit, 'en')} of ${item.brand} to ${rack} (${item.qty} → ${item.qty + delta})`;
    return { ...base, say: T.confirmPut(item, delta, rack, lang), kind: 'confirm', item, pending: newPending({ kind: 'put_away', itemId: item.id, delta, rack, shelf, summary }) };
  }

  if (intent === 'move') {
    const rack = parsed.rack;
    if (!rack || rack === item.rack) return { ...base, say: T.askRack(item, lang), kind: 'item', item };
    const summary = `Move ${item.brand} from ${item.rack} to ${rack}`;
    return { ...base, say: T.confirmMove(item, rack, lang), kind: 'confirm', item, pending: newPending({ kind: 'move', itemId: item.id, rack, shelf: parsed.shelf ?? item.shelf, summary }) };
  }

  return { ...base, say: T.unknown(lang), kind: 'message' };
}
