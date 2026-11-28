// Understanding: transcript -> {intent, item_text, quantity, unit, rack, shelf, language}
// LLM (Claude) when ANTHROPIC_API_KEY is set, keyword rules otherwise or on any LLM error.
// The LLM only labels what was said. It never sees or computes stock numbers.
import Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';

export const RACKS = [...'ABCD'].flatMap((r) => [1, 2, 3, 4, 5, 6].map((n) => r + n)).concat(['Fridge', 'Counter drawer']);
export const INTENTS = ['find', 'stock_check', 'put_away', 'move', 'list_expiring', 'list_low_stock', 'unknown'];

// ---------- text normalisation ----------
const DIGITS = { '०': 0, '१': 1, '२': 2, '३': 3, '४': 4, '५': 5, '६': 6, '७': 7, '८': 8, '९': 9, '౦': 0, '౧': 1, '౨': 2, '౩': 3, '౪': 4, '౫': 5, '౬': 6, '౭': 7, '౮': 8, '౯': 9 };
// ponytail: small number-word table (common spoken strengths and counts), add a real parser if staff say other numbers in words
const NUM_PHRASES = [
  ['six hundred fifty', '650'], ['six fifty', '650'], ['six twenty five', '625'], ['five hundred', '500'], ['one twenty', '120'], ['one fifty', '150'],
  ['छह सौ पचास', '650'], ['छः सौ पचास', '650'], ['पांच सौ', '500'], ['पाँच सौ', '500'],
  ['ఆరు వందల యాభై', '650'], ['ఐదు వందలు', '500'], ['ఐదు వందల', '500'],
];
const NUM_WORDS = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, forty: 40, fifty: 50, hundred: 100,
  ek: 1, do: 2, teen: 3, char: 4, chaar: 4, paanch: 5, panch: 5, chhe: 6, saat: 7, aath: 8, nau: 9, das: 10, barah: 12, pandrah: 15, bees: 20, tees: 30, chalis: 40, pachas: 50, sau: 100,
  'एक': 1, 'दो': 2, 'तीन': 3, 'चार': 4, 'पांच': 5, 'पाँच': 5, 'छह': 6, 'सात': 7, 'आठ': 8, 'नौ': 9, 'दस': 10, 'बारह': 12, 'पंद्रह': 15, 'बीस': 20, 'तीस': 30, 'चालीस': 40, 'पचास': 50, 'सौ': 100,
  okati: 1, rendu: 2, moodu: 3, nalugu: 4, aidu: 5, padi: 10, iravai: 20, muppai: 30, yabhai: 50,
  'ఒకటి': 1, 'రెండు': 2, 'మూడు': 3, 'నాలుగు': 4, 'ఐదు': 5, 'పది': 10, 'ఇరవై': 20, 'ముప్పై': 30, 'నలభై': 40, 'యాభై': 50, 'వంద': 100,
};

export function normalize(s) {
  let t = String(s || '').normalize('NFC').toLowerCase();
  t = t.replace(/[०-९౦-౯]/g, (d) => DIGITS[d]);
  for (const [p, n] of NUM_PHRASES) t = t.split(p).join(n);
  t = t.replace(/[?!,.।؟"'’:;()]/g, ' ').replace(/-/g, ' ');
  // "b 3" -> "b3", "बी 3" style rack letters are rare; Chrome usually writes "B3"
  t = t.replace(/\b([a-d])\s+([1-6])\b/g, '$1$2');
  return t.replace(/\s+/g, ' ').trim();
}

const tokens = (s) => normalize(s).split(' ').filter(Boolean);
const isLatin = (s) => /^[\x00-\x7f]+$/.test(s);

function hasKw(text, kws) {
  const padded = ` ${text} `;
  return kws.some((k) => (isLatin(k) ? padded.includes(` ${k} `) : text.includes(k)));
}

// ---------- keyword rules (spec fallback) ----------
const KW = {
  undo: ['galat hai', 'galat', 'undo', 'wrong', 'tappu', 'venakki', 'गलत', 'वापस करो', 'తప్పు', 'వెనక్కి'],
  list_expiring: ['expire', 'expiring', 'expiry', 'expired', 'एक्सपायर', 'एक्सपायरी', 'एक्सपायरिंग', 'ఎక్స్‌పైర్', 'ఎక్స్పైర్', 'ఎక్స్‌పైరీ', 'గడువు'],
  list_low_stock: ['kam', 'low', 'takkuva', 'reorder', 'low stock', 'कम', 'తక్కువ'],
  move: ['shift', 'shifted', 'move', 'moved', 'shift kiya', 'शिफ्ट', 'मूव', 'షిఫ్ట్', 'మార్చాను'],
  put_away: ['rakha', 'rakhe', 'rakh', 'rakhi', 'rakhdi', 'pettanu', 'pettamu', 'petta', 'kept', 'put', 'add', 'added', 'रखा', 'रखे', 'रखी', 'रख', 'डाला', 'పెట్టాను', 'పెట్టాం', 'పెట్టా', 'పెట్టు'],
  stock_check: ['hai kya', 'he kya', 'undha', 'unda', 'undaa', 'available', 'stock', 'in stock', 'है क्या', 'हैं क्या', 'है कि नहीं', 'उपलब्ध', 'ఉందా', 'ఉన్నాయా', 'స్టాక్'],
  find: ['kahan', 'kaha', 'kahaan', 'kidhar', 'ekkada', 'where', 'location', 'कहां', 'कहाँ', 'किधर', 'ఎక్కడ'],
};
const YES = ['yes', 'haan', 'han', 'haa', 'ha', 'ji', 'ji haan', 'theek', 'thik', 'ok', 'okay', 'confirm', 'sahi', 'avunu', 'sare', 'హా', 'అవును', 'సరే', 'हाँ', 'हां', 'हा', 'जी', 'ठीक', 'सही'];
const NO = ['no', 'nahi', 'nahin', 'na', 'mat', 'cancel', 'vaddu', 'kadu', 'వద్దు', 'కాదు', 'నో', 'नहीं', 'नही', 'ना', 'मत', 'रद्द', 'कैंसल'];

export const isYes = (text) => hasKw(normalize(text), YES) && !isNo(text);
export const isNo = (text) => hasKw(normalize(text), NO);
export const isUndo = (text) => hasKw(normalize(text), KW.undo);

const STOP = new Set(['hai', 'he', 'ka', 'ki', 'ke', 'ko', 'se', 'mein', 'me', 'main', 'par', 'pe', 'ne', 'kya', 'diya', 'kiya', 'kar', 'karo', 'do', 'the', 'is', 'of', 'to', 'in', 'from', 'a', 'an', 'please', 'bhai', 'ji', 'rack', 'shelf', 'number', 'strip', 'strips', 'patta', 'patte', 'box', 'boxes', 'bottle', 'bottles', 'tube', 'tubes', 'goli', 'tablet', 'tablets', 'medicine', 'dawai', 'dawa', 'undi', 'unnayi', 'lo', 'ni', 'nu', 'ఉంది', 'లో', 'ని', 'రాక్', 'ర్యాక్', 'స్ట్రిప్', 'స్ట్రిప్స్', 'है', 'का', 'की', 'के', 'को', 'से', 'में', 'पर', 'ने', 'क्या', 'दिया', 'किया', 'रैक', 'शेल्फ', 'स्ट्रिप', 'पत्ता', 'पत्ते', 'दवाई', 'दवा', 'fridge', 'फ्रिज', 'ఫ్రిజ్', 'counter', 'drawer', 'काउंटर', 'ड्रॉअर']);
const UNIT_WORDS = ['strip', 'strips', 'patta', 'patte', 'पत्ता', 'पत्ते', 'स्ट्रिप', 'స్ట్రిప్', 'స్ట్రిప్స్', 'box', 'boxes', 'bottle', 'bottles', 'tube', 'tubes', 'vial', 'vials', 'sachet', 'sachets'];

export function extractRacks(text) {
  const t = normalize(text);
  const found = [];
  for (const m of t.matchAll(/\b([a-d][1-6])\b|fridge|फ्रिज|ఫ్రిజ్|counter|drawer|काउंटर|ड्रॉअर|కౌంటర్/g)) {
    const r = m[1] ? m[1].toUpperCase() : /fridge|फ्रिज|ఫ్రిజ్/.test(m[0]) ? 'Fridge' : 'Counter drawer';
    if (found.at(-1) !== r) found.push(r);
  }
  return found;
}

export function extractShelf(text) {
  const m = normalize(text).match(/(?:shelf|शेल्फ|షెల్ఫ్)\s*(?:number|नंबर|no)?\s*(\d)/);
  return m ? Number(m[1]) : null;
}

/** Numbers spoken in the text, minus rack digits and shelf numbers. */
export function extractNumbers(text) {
  const t = normalize(text).replace(/\b[a-d][1-6]\b/g, ' ').replace(/(?:shelf|शेल्फ|షెల్ఫ్)\s*(?:number|नंबर|no)?\s*\d/g, ' ');
  const out = [];
  const tk = t.split(' ');
  tk.forEach((w, i) => {
    const n = /^\d+$/.test(w) ? Number(w) : NUM_WORDS[w];
    if (n != null) out.push({ n, unitAfter: UNIT_WORDS.includes(tk[i + 1]) });
  });
  return out;
}

export function ruleParse(text, lang = 'hi') {
  const t = normalize(text);
  let intent = 'unknown';
  for (const k of ['list_expiring', 'list_low_stock', 'move', 'put_away', 'stock_check', 'find']) {
    if (hasKw(t, KW[k])) { intent = k; break; }
  }
  // "low stock" mentions "stock": list_low_stock must win over stock_check
  if (intent === 'stock_check' && hasKw(t, KW.list_low_stock)) intent = 'list_low_stock';
  const racks = extractRacks(t);
  const nums = extractNumbers(t);
  const qty = nums.find((x) => x.unitAfter)?.n ?? null;
  // item text: drop keywords, stop words, rack codes, and "<n> strip" quantities
  const kwAll = Object.values(KW).flat();
  let rest = ` ${t} `;
  for (const k of kwAll.sort((a, b) => b.length - a.length)) rest = isLatin(k) ? rest.split(` ${k} `).join(' ') : rest.split(k).join(' ');
  const words = rest.split(' ').filter(Boolean);
  const itemWords = words.filter((w, i) => !STOP.has(w) && !/^[a-d][1-6]$/.test(w) && !(/^\d+$/.test(w) && UNIT_WORDS.includes(words[i + 1])) && !(NUM_WORDS[w] != null && UNIT_WORDS.includes(words[i + 1])));
  return {
    intent,
    item_text: itemWords.join(' ') || null,
    quantity: qty,
    unit: qty != null ? 'strip' : null,
    rack: intent === 'move' ? racks.at(-1) ?? null : racks[0] ?? null,
    shelf: extractShelf(t),
    language: lang,
  };
}

// ---------- fuzzy + phonetic item matching ----------
function lev(a, b) {
  if (a === b) return 0;
  const dp = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = dp[j];
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return dp[b.length];
}
const ratio = (a, b) => 1 - lev(a, b) / Math.max(a.length, b.length, 1);
// crude phonetic key for Latin spellings: azithral ~ ajithral, panadol ~ panadal
export const phonetic = (w) => w.replace(/ph/g, 'f').replace(/[zjy]/g, 'j').replace(/w/g, 'v').replace(/[ck]/g, 'k').replace(/(.)(?=\1)/g, '').replace(/(?!^)[aeiouh]/g, '');

function tokenSim(a, b) {
  if (/^\d+$/.test(a) || /^\d+$/.test(b)) return a === b ? 1 : 0; // strengths must match exactly
  if (a === b) return 1;
  let s = ratio(a, b);
  if (isLatin(a) && isLatin(b)) {
    const pa = phonetic(a), pb = phonetic(b);
    if (pa.length >= 3 && pb.length >= 3) s = Math.max(s, 0.92 * ratio(pa, pb)); // short keys match everything
  }
  return s;
}

function phraseScore(qTok, cTok) {
  if (!qTok.length || !cTok.length) return 0;
  const cand = cTok.reduce((s, c) => s + Math.max(...qTok.map((q) => tokenSim(q, c))), 0) / cTok.length;
  const query = qTok.reduce((s, q) => s + Math.max(...cTok.map((c) => tokenSim(q, c))), 0) / qTok.length;
  // whole-phrase comparison catches joined/split words ("pand" vs "pan d")
  const whole = ratio(qTok.join(''), cTok.join(''));
  return Math.max(0.75 * cand + 0.25 * query, whole);
}

/** Returns {status:'match', item} | {status:'ambiguous', options:[a,b]} | {status:'none'} */
export function matchItem(itemText, items) {
  const q = tokens(itemText);
  if (!q.length) return { status: 'none' };
  const scored = items
    .map((it) => {
      const names = [it.brand, ...String(it.aliases || '').split('|').filter(Boolean)];
      return { item: it, score: Math.max(...names.map((n) => phraseScore(q, tokens(n)))) };
    })
    .sort((a, b) => b.score - a.score);
  const [top, second] = scored;
  if (!top || top.score < 0.6) return { status: 'none' };
  if (second && second.score >= 0.6 && top.score - second.score < 0.08) return { status: 'ambiguous', options: [top.item, second.item] };
  return { status: 'match', item: top.item, score: top.score };
}

// ---------- LLM ----------
const Parse = z.object({
  intent: z.enum(INTENTS),
  item_text: z.string().nullable(),
  quantity: z.number().int().nullable(),
  unit: z.string().nullable(),
  rack: z.string().nullable(),
  shelf: z.number().int().nullable(),
  language: z.enum(['hi', 'te', 'en']),
});

const client = process.env.ANTHROPIC_API_KEY ? new Anthropic() : null;
export const llmEnabled = () => !!client;

function systemPrompt(brands) {
  return `You label what a pharmacy counter worker in India said. The speech is Hindi, Telugu, English or a mix, possibly in Devanagari, Telugu or Latin script, from a speech recogniser (expect mis-hearings).
Return only the JSON fields:
- intent: find (where is X), stock_check (do we have X / is X available), put_away (I kept/added N strips of X in rack R), move (X shifted from rack R1 to R2), list_expiring (what is expiring), list_low_stock (what is low / to reorder), unknown (anything else).
- item_text: the medicine brand as spoken, written in Latin script. If it clearly matches one of the known brands, use that exact brand name. Otherwise null.
- quantity: only a count the speaker said for put_away (number words -> digits). Never a strength like 650 or 500 that is part of the brand. Never guess; null if not said.
- unit: strip, bottle, tube, vial, sachet or null.
- rack: one of ${RACKS.join(', ')}; for move, the destination rack. null if not said.
- shelf: shelf number if said, else null.
- language: hi, te or en (main language spoken).
Known brands: ${brands.join('; ')}.`;
}

export async function parseUtterance(text, lang, brands) {
  const rules = ruleParse(text, lang);
  if (!client) return { ...rules, source: 'rules' };
  try {
    const res = await client.messages.parse(
      {
        model: 'claude-haiku-5-5',
        max_tokens: 300,
        thinking: { type: 'disabled' },
        output_config: { effort: 'low', format: zodOutputFormat(Parse) },
        system: systemPrompt(brands),
        messages: [{ role: 'user', content: text }],
      },
      { timeout: 2500, maxRetries: 0 } // keep the ~3 s answer budget; fall back to rules on timeout
    );
    const p = res.parsed_output;
    if (!p) throw new Error(`no parsed output (stop_reason ${res.stop_reason})`);
    // Trust only well-formed values; code owns every number that touches stock.
    const rack = RACKS.find((r) => r.toLowerCase() === String(p.rack || '').toLowerCase()) ?? null;
    const quantity = Number.isInteger(p.quantity) && p.quantity > 0 && p.quantity <= 10000 ? p.quantity : null;
    return { ...p, rack: rack ?? rules.rack, quantity: quantity ?? rules.quantity, shelf: p.shelf ?? rules.shelf, language: lang, source: 'llm' };
  } catch (e) {
    console.warn('[nlu] LLM failed, using keyword rules:', e.message);
    return { ...rules, source: 'rules' };
  }
}
