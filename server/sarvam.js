// Sarvam AI (optional, needs SARVAM_API_KEY): speech-to-text, text-to-speech, and an LLM backup
// for utterances the keyword rules cannot classify. Docs: https://docs.sarvam.ai
// Read the key per call so tests (and a restarted container with a new .env) need no reload.
const BASE = 'https://api.sarvam.ai';
// the .env.example placeholder counts as "not set", so copying the example unedited still gives demo mode
const key = () => (/^your-/.test(process.env.SARVAM_API_KEY || '') ? '' : process.env.SARVAM_API_KEY || '');
export const sarvamEnabled = () => !!key();

// bulbul:v4-flash voice ids are per language
const VOICES = { 'hi-IN': 'ritu_hi_medical', 'te-IN': 'kavitha_te_conversation', 'en-IN': 'ritu_en_medical' };
export const LANG_CODES = Object.keys(VOICES);
const langCode = (lang) => (LANG_CODES.includes(lang) ? lang : { hi: 'hi-IN', te: 'te-IN', en: 'en-IN' }[lang] || 'en-IN');

async function call(path, init, timeoutMs) {
  const res = await fetch(BASE + path, {
    ...init,
    headers: { 'api-subscription-key': key(), ...(init.headers || {}) },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Sarvam ${path} ${res.status}: ${body.slice(0, 200)}`);
  }
  return res.json();
}

/** Audio clip -> { transcript (Latin script, mode translit), language (detected BCP-47 code or null) }. */
export async function speechToText(audio, mimeType, lang) {
  const form = new FormData();
  const ext = /ogg/.test(mimeType) ? 'ogg' : /mp4|m4a|aac/.test(mimeType) ? 'm4a' : /wav/.test(mimeType) ? 'wav' : 'webm';
  // Sarvam rejects codec parameters ("audio/webm;codecs=opus" -> 400 Invalid file type): send the bare type
  form.append('file', new Blob([audio], { type: String(mimeType || 'audio/webm').split(';')[0].trim() }), `clip.${ext}`);
  form.append('model', 'saaras:v4');
  form.append('mode', 'translit');
  // 'unknown' = Sarvam auto-detects the spoken language (the "I speak: Auto" setting)
  form.append('language_code', lang === 'unknown' ? 'unknown' : langCode(lang));
  const r = await call('/speech-to-text', { method: 'POST', body: form }, 15000);
  return { transcript: String(r.transcript || '').trim(), language: r.language_code || null };
}

/** Reply text -> MP3 bytes (bulbul:v4-flash). */
export async function textToSpeech(text, lang) {
  const code = langCode(lang);
  const r = await call('/text-to-speech', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: String(text).slice(0, 2500), language_code: code, model: 'bulbul:v4-flash', speaker: VOICES[code], output_audio_codec: 'mp3', pace: 1.05 }),
  }, 10000);
  if (!r.audios?.[0]) throw new Error('Sarvam TTS returned no audio');
  return Buffer.from(r.audios[0], 'base64');
}

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['intent', 'item_text', 'quantity', 'unit', 'rack', 'shelf', 'language'],
  properties: {
    intent: { type: 'string', enum: ['find', 'stock_check', 'put_away', 'sale', 'move', 'list_expiring', 'list_low_stock', 'unknown'] },
    item_text: { type: ['string', 'null'] },
    quantity: { type: ['integer', 'null'] },
    unit: { type: ['string', 'null'] },
    rack: { type: ['string', 'null'] },
    shelf: { type: ['integer', 'null'] },
    language: { type: 'string', enum: ['hi', 'te', 'en'] },
  },
};

/** Backup brain: only called when the keyword rules return "unknown". Returns the parsed JSON or throws. */
export async function llmParse(text, { racks, brands }) {
  const system = `You label what a pharmacy counter worker in India said (Hindi, Telugu, English or a mix; romanized or native script; may contain speech-recognition mistakes). Reply with JSON only.
intent: find (where is X), stock_check (do we have X), put_away (I kept/added N of X in rack R), sale (N of X sold or given to a customer), move (X shifted to rack R), list_expiring, list_low_stock, unknown.
item_text: the medicine brand in Latin script, the exact known brand name if it clearly matches one, else null.
quantity: only a count the speaker said for put_away or sale (number words to digits), never a strength like 650 that is part of the brand; null if not said.
unit: strip (a strip, box or bottle), tablet (single tablets or capsules) or null. rack: one of ${racks.join(', ')} (for move, the destination) or null. shelf: number or null. language: hi, te or en.
Known brands: ${brands.join('; ')}.`;
  const r = await call('/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'sarvam-105b',
      reasoning_effort: null, // no thinking: this is a small labelling task and the counter is waiting
      temperature: 0,
      max_tokens: 200,
      response_format: { type: 'json_schema', json_schema: { name: 'utterance', strict: true, schema: SCHEMA } },
      messages: [{ role: 'system', content: system }, { role: 'user', content: text }],
    }),
  }, 4000);
  const content = r.choices?.[0]?.message?.content || '';
  return JSON.parse(content.replace(/^```(?:json)?\s*|\s*```$/g, ''));
}
