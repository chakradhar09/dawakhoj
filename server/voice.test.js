// node --test server/   (runs the pipeline on keyword rules with an in-memory DB)
process.env.DB_PATH = ':memory:';
delete process.env.SARVAM_API_KEY;
const { test } = await import('node:test');
const assert = (await import('node:assert/strict')).default;
const { seedIfEmpty, allItems } = await import('./db.js');
const { handleUtterance } = await import('./voice.js');
const { ruleParse } = await import('./nlu.js');
seedIfEmpty();

const events = [];
const emit = (e) => events.push(e);
const say = (text, lang = 'hi', pendingId) => handleUtterance({ text, lang, pendingId }, emit);
const qty = (brand) => allItems().find((i) => i.brand === brand).qty; // tablets
const pack = (brand) => allItems().find((i) => i.brand === brand).pack;

test('Done 1: "Dolo 650 kahan hai?" gives rack, shelf, qty, expiry', async () => {
  const r = await say('Dolo 650 kahan hai?', 'en');
  assert.equal(r.say, 'Dolo 650: rack B3, shelf 2, 42 strips, nearest expiry March 2027.');
  assert.equal(r.highlightRack, 'B3');
  const hi = await say('डोलो 650 कहां है');
  assert.equal(hi.item.brand, 'Dolo 650');
  assert.match(hi.say, /रैक B3, शेल्फ 2, 42 स्ट्रिप/);
});

test('Done 3: Telugu "Dolo 650 ekkada undi?" works the same', async () => {
  for (const t of ['Dolo 650 ekkada undi?', 'డోలో 650 ఎక్కడ ఉంది']) {
    const r = await say(t, 'te');
    assert.equal(r.item.brand, 'Dolo 650', t);
    assert.match(r.say, /ర్యాక్ B3, షెల్ఫ్ 2, 42 స్ట్రిప్స్/);
  }
});

test('Done 2: put-away needs confirmation, then changes qty and highlights rack', async () => {
  const before = qty('Crocin Advance');
  const r = await say('Crocin Advance 20 strip rack C2 mein rakha');
  assert.equal(r.kind, 'confirm');
  assert.equal(qty('Crocin Advance'), before, 'no change before confirmation');
  events.length = 0;
  const ok = await say('haan', 'hi', r.pending.id);
  assert.equal(qty('Crocin Advance'), before + 20 * pack('Crocin Advance'));
  assert.ok(events.some((e) => e.type === 'highlight' && e.rack === 'C2'));
  assert.ok(events.some((e) => e.type === 'items'));
  assert.equal(ok.item.qty, before + 20 * pack('Crocin Advance'));
});

test('cancel discards a put-away; undo reverts the last change after confirmation', async () => {
  const before = qty('Crocin Advance');
  const r = await say('Crocin Advance 5 strip C2 rakha');
  await say('nahi', 'hi', r.pending.id);
  assert.equal(qty('Crocin Advance'), before);
  const u = await say('galat hai');
  assert.equal(u.kind, 'confirm');
  await say('haan', 'hi', u.pending.id);
  assert.equal(qty('Crocin Advance'), before - 20 * pack('Crocin Advance'));
});

test('Done 4: out-of-stock shows same-salt info with safety line, no substitution', async () => {
  const r = await say('Azithral hai kya?', 'en');
  assert.equal(r.say, 'Azithral 500 is out of stock. Same salt: Azee 500 in rack C1. Please check before substituting.');
  assert.equal(r.safety, 'Please check before substituting.');
  assert.deepEqual(r.alternatives.map((a) => a.brand), ['Azee 500']);
  assert.notEqual(r.kind, 'confirm');
});

test('move reads back, then updates the rack', async () => {
  const r = await say('Pan-D ko A1 se D4 shift kiya');
  assert.equal(r.kind, 'confirm');
  await say('yes', 'en', r.pending.id);
  assert.equal(allItems().find((i) => i.brand === 'Pan-D').rack, 'D4');
});

test('ambiguous brand asks instead of guessing; unknown changes nothing', async () => {
  const r = await say('crocin kahan hai');
  assert.equal(r.kind, 'ask');
  const u = await say('aaj mausam kaisa hai');
  assert.equal(u.kind, 'message');
});

test('lists and keyword rules', async () => {
  assert.equal((await say('kya expire hone wala hai')).kind, 'list');
  assert.equal((await say('low stock dikhao', 'en')).listKind, 'low');
  assert.equal(ruleParse('Dolo 650 30 strip B3 mein rakha').quantity, 30);
  assert.equal(ruleParse('Pan-D ko A1 se D4 shift kiya').rack, 'D4');
});

test('romanized Sarvam transcripts: spoken numbers and rack codes', async () => {
  const { normalize } = await import('./nlu.js');
  assert.equal(normalize('Dolo chhah sau pachaas kahan hai?'), 'dolo 650 kahan hai');
  assert.equal(normalize('Dolo aaru vandala yaabhai ekkada undi?'), 'dolo 650 ekkada undi');
  assert.equal(normalize('Pan D ko A one se D four shift kiya'), 'pan d ko a1 se d4 shift kiya');
  assert.equal(normalize('rakh do'), 'rakh do');
  assert.equal(normalize('Where is Dolo six hundred and fifty?'), 'where is dolo 650');
  assert.equal(ruleParse('Crocin Advance bees strip raik C two mein rakha').quantity, 20);
  assert.equal(ruleParse('Crocin Advance bees strip raik C two mein rakha').rack, 'C2');
  const r = await say('Dolo chhah sau pachaas kahan hai?');
  assert.equal(r.item.brand, 'Dolo 650');
  const t = await say('Dolo aaru aaru vandala yaabhai ekkada undi?', 'te');
  assert.equal(t.item.brand, 'Dolo 650');
});

test('critic B1: a new question while "Add …?" is open never saves', async () => {
  const before = qty('Crocin Advance');
  for (const t of ['डोलो 650 कहां है', 'dolo kahan hai ji', 'ok dolo ekkada undi', 'sare dolo ekkada', 'azithral unda ha', 'नाम']) {
    const r = await say('Crocin Advance 20 strip C2 rakha');
    const next = await say(t, 'hi', r.pending.id);
    assert.notEqual(next.kind, 'saved', t);
    assert.notEqual(next.kind, 'cancelled', t);
  }
  assert.equal(qty('Crocin Advance'), before, 'stock unchanged');
});

test('critic M1/M2: Telugu "undo" (ఉందో) is a question, ledu/kaadu cancel', async () => {
  const r = await say('dolo 650 ekkada undo cheppandi', 'te');
  assert.equal(r.item?.brand, 'Dolo 650');
  for (const no of ['ledu', 'kaadu', 'వద్దండి', 'ji nahi']) {
    const p = await say('Crocin Advance 20 strip C2 rakha');
    assert.equal((await say(no, 'te', p.pending.id)).kind, 'cancelled', no);
  }
  for (const yes of ['avunu', 'haan ji', 'theek hai', 'okay save']) {
    const p = await say('Crocin Advance 1 strip C2 rakha');
    assert.equal((await say(yes, 'te', p.pending.id)).kind, 'saved', yes);
  }
});

test('speak Telugu, reply in English', async () => {
  const r = await handleUtterance({ text: 'డోలో 650 ఎక్కడ ఉంది', replyLang: 'en' }, () => {});
  assert.equal(r.say, 'Dolo 650: rack B3, shelf 2, 42 strips, nearest expiry March 2027.');
  const p = await handleUtterance({ text: 'crocin advance iravai strips C2 lo pettanu', replyLang: 'en' }, () => {});
  assert.match(p.say, /^Add 20 strips of Crocin Advance to rack C2\?/);
  assert.deepEqual(p.pending.diff.qty, [qty('Crocin Advance'), qty('Crocin Advance') + 20 * pack('Crocin Advance')]);
  const u = await handleUtterance({ text: 'vaddu', replyLang: 'en', pendingId: p.pending.id }, () => {});
  assert.equal(u.say, 'Cancelled. Nothing changed.');
});

test('follow-up answers: "how many?" then "20", "which rack?" then "D5"', async () => {
  const q = await say('Shelcal C2 mein rakha');
  assert.equal(q.pending.ask, 'need_qty');
  const c = await say('bees', 'hi', q.pending.id);
  assert.equal(c.kind, 'confirm');
  assert.match(c.pending.summary, /Add 20 strips of Shelcal 500/);
  const m = await say('Shelcal shift karo', 'hi');
  assert.equal(m.pending.ask, 'need_rack');
  const c2 = await say('D5', 'hi', m.pending.id);
  assert.deepEqual(c2.pending.diff.rack, ['D1', 'D5']);
});

test('sale: "5 goli diye" removes 5 tablets after yes; strips and loose tablets read back', async () => {
  const before = qty('Dolo 650'); // 42 strips of 15
  const r = await say('Dolo 650 ki 5 goli diye', 'en');
  assert.equal(r.kind, 'confirm');
  assert.equal(r.say, 'Remove 5 tablets of Dolo 650 as sold? 41 strips + 10 tablets will be left. Say yes or no.');
  assert.equal(qty('Dolo 650'), before, 'no change before confirmation');
  const ok = await say('haan', 'hi', r.pending.id);
  assert.equal(ok.kind, 'saved');
  assert.equal(qty('Dolo 650'), before - 5);
  const s = await say('Dolo 650 2 strip sold', 'en');
  assert.deepEqual(s.pending.diff.qty, [before - 5, before - 35]);
  await say('no', 'en', s.pending.id);
  const te = await handleUtterance({ text: 'dolo 650 rendu strips ichanu', replyLang: 'en' }, () => {});
  assert.match(te.say, /^Remove 2 strips of Dolo 650 as sold\?/);
  const u = await say('undo', 'en');
  await say('yes', 'en', u.pending.id);
  assert.equal(qty('Dolo 650'), before, 'undo restores the sale');
});

test('sale never goes below zero; asks "strips or tablets" when no count', async () => {
  const r = await say('Azithral 500 2 strip becha', 'en'); // out of stock
  assert.equal(r.kind, 'item');
  assert.match(r.say, /^Only 0 tablets of Azithral 500 in stock/);
  assert.equal(r.pending, undefined);
  const q = await say('Dolo 650 becha', 'en');
  assert.equal(q.pending.ask, 'need_qty');
  assert.match(q.say, /strips or tablets/);
  const c = await say('3 goli', 'en', q.pending.id);
  assert.match(c.say, /^Remove 3 tablets of Dolo 650/);
});

test('"rakh diya" stays a put-away, not a sale', () => {
  assert.equal(ruleParse('Dolo 650 20 strip B3 mein rakh diya').intent, 'put_away');
  assert.equal(ruleParse('Dolo 650 5 goli de di').intent, 'sale');
  assert.equal(ruleParse('Dolo 650 5 goli de di').unit, 'tablet');
  assert.equal(ruleParse('Dolo 650 5 goli de di').item_text, 'dolo 650');
});
