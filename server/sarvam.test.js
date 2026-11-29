// Sarvam calls with a mocked fetch: no network, no real key.
process.env.DB_PATH = ':memory:';
process.env.SARVAM_API_KEY = 'test-key';
const { test, beforeEach } = await import('node:test');
const assert = (await import('node:assert/strict')).default;

const calls = [];
let reply; // (url, init) => {status, json}
globalThis.fetch = async (url, init) => {
  calls.push({ url: String(url), init });
  const r = reply(String(url), init);
  return { ok: r.status < 300, status: r.status, json: async () => r.json, text: async () => JSON.stringify(r.json) };
};
beforeEach(() => { calls.length = 0; });

const { seedIfEmpty } = await import('./db.js');
const { speechToText, textToSpeech } = await import('./sarvam.js');
const { parseUtterance } = await import('./nlu.js');
const { handleUtterance } = await import('./voice.js');
seedIfEmpty();

test('STT posts saaras:v4 translit with the key header', async () => {
  reply = () => ({ status: 200, json: { transcript: ' dolo 650 kahan hai ', language_code: 'hi-IN' } });
  const t = await speechToText(Buffer.from('fake'), 'audio/webm;codecs=opus', 'hi-IN');
  assert.equal(t.transcript, 'dolo 650 kahan hai');
  const { url, init } = calls[0];
  assert.equal(url, 'https://api.sarvam.ai/speech-to-text');
  assert.equal(init.headers['api-subscription-key'], 'test-key');
  assert.equal(init.body.get('model'), 'saaras:v4');
  assert.equal(init.body.get('mode'), 'translit');
  assert.equal(init.body.get('language_code'), 'hi-IN');
  assert.equal(t.language, 'hi-IN');
});

test('STT auto-detect sends language_code unknown', async () => {
  reply = () => ({ status: 200, json: { transcript: 'dolo 650 ekkada undi', language_code: 'te-IN' } });
  const t = await speechToText(Buffer.from('fake'), 'audio/webm', 'unknown');
  assert.equal(calls[0].init.body.get('language_code'), 'unknown');
  assert.equal(t.language, 'te-IN');
});

test('TTS uses bulbul:v4-flash with a Telugu voice and decodes base64', async () => {
  reply = () => ({ status: 200, json: { audios: [Buffer.from('mp3bytes').toString('base64')] } });
  const mp3 = await textToSpeech('Dolo 650: ర్యాక్ B3', 'te');
  assert.equal(mp3.toString(), 'mp3bytes');
  const body = JSON.parse(calls[0].init.body);
  assert.equal(body.model, 'bulbul:v4-flash');
  assert.equal(body.language_code, 'te-IN');
  assert.equal(body.speaker, 'kavitha_te_conversation');
});

test('keyword rules answer first: no LLM call when they understand', async () => {
  reply = () => { throw new Error('should not be called'); };
  const p = await parseUtterance('Dolo 650 kahan hai', 'hi', ['Dolo 650']);
  assert.equal(p.intent, 'find');
  assert.equal(p.source, 'rules');
  assert.equal(calls.length, 0);
});

test('LLM backup only for "unknown", and its numbers are validated', async () => {
  reply = () => ({ status: 200, json: { choices: [{ message: { content: JSON.stringify({ intent: 'find', item_text: 'Dolo 650', quantity: -5, unit: null, rack: 'Z9', shelf: null, language: 'hi' }) } }] } });
  const p = await parseUtterance('bhaiya woh bukhar wali dolo dikhana', 'hi', ['Dolo 650']);
  assert.equal(p.source, 'sarvam-llm');
  assert.equal(p.intent, 'find');
  assert.equal(p.quantity, null, 'negative quantity dropped');
  assert.equal(p.rack, null, 'unknown rack dropped');
  const body = JSON.parse(calls[0].init.body);
  assert.equal(body.model, 'sarvam-105b');
  assert.equal(body.reasoning_effort, null);
  assert.equal(body.response_format.type, 'json_schema');
});

test('LLM failure falls back to the keyword result and changes nothing', async () => {
  reply = () => ({ status: 500, json: { error: 'down' } });
  const r = await handleUtterance({ text: 'aaj mausam kaisa hai', lang: 'hi' }, () => {});
  assert.equal(r.kind, 'message');
  assert.equal(r.parsed.source, 'rules');
});

test('LLM cannot write stock: a put_away still needs confirmation', async () => {
  reply = () => ({ status: 200, json: { choices: [{ message: { content: JSON.stringify({ intent: 'put_away', item_text: 'Dolo 650', quantity: 10, unit: 'strip', rack: 'B3', shelf: null, language: 'hi' }) } }] } });
  const r = await handleUtterance({ text: 'dolo ke das patte aa gaye', lang: 'hi' }, () => {});
  assert.equal(r.kind, 'confirm');
  assert.match(r.pending.summary, /Add 10 strips of Dolo 650/);
});
