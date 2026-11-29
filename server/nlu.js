// Understanding: transcript -> {intent, item_text, quantity, unit, rack, shelf, language}
// Keyword rules first. Only when they return "unknown" and SARVAM_API_KEY is set, ask the Sarvam LLM.
// The LLM only labels what was said. It never sees or computes stock numbers.
import { sarvamEnabled, llmParse } from './sarvam.js';

export const RACKS = [...'ABCD'].flatMap((r) => [1, 2, 3, 4, 5, 6].map((n) => r + n)).concat(['Fridge', 'Counter drawer']);
export const INTENTS = ['find', 'stock_check', 'put_away', 'sale', 'move', 'list_expiring', 'list_low_stock', 'unknown'];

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

// Spoken numbers in Latin script (Sarvam translit, English): "chhah sau pachaas" / "aaru vandala yaabhai" /
// "six fifty" -> 650, "C two" -> C 2. Spelling variants are folded (aa->a, ee->i, oo->u, hh->h, bh->b).
const canon = (w) => w.replace(/aa/g, 'a').replace(/ee/g, 'i').replace(/oo/g, 'u').replace(/hh/g, 'h').replace(/bh/g, 'b');
const ROMAN_NUMS = Object.fromEntries(Object.entries({
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60,
  ek: 1, do: 2, teen: 3, tin: 3, char: 4, chaar: 4, paanch: 5, panch: 5, chhah: 6, chah: 6, chhe: 6, che: 6, saat: 7, aath: 8, nau: 9, das: 10, gyarah: 11, barah: 12, pandrah: 15,
  bees: 20, bis: 20, pachchees: 25, pachis: 25, tees: 30, chalis: 40, chaalees: 40, pachaas: 50, pachas: 50, saath: 60,
  okati: 1, rendu: 2, moodu: 3, mudu: 3, naalugu: 4, nalugu: 4, aidu: 5, aaru: 6, edu: 7, enimidi: 8, tommidi: 9, padi: 10, iravai: 20, muppai: 30, nalabhai: 40, yaabhai: 50, yabai: 50,
}).map(([k, v]) => [canon(k), v]));
const HUNDREDS = new Set(['hundred', 'sau', 'vandala', 'vandalu', 'vanda'].map(canon));
// common words that are also numbers: convert only next to a unit, a hundred word or another number
const AMBIGUOUS = new Set(['do', 'ek', 'nau', 'sat', 'char', 'tin', 'one'].map(canon));

function spokenNumbers(text) {
  const tk = text.split(' ');
  const out = [];
  const val = (w) => ROMAN_NUMS[canon(w || '')];
  const isH = (w) => HUNDREDS.has(canon(w || ''));
  for (let i = 0; i < tk.length;) {
    if (val(tk[i]) == null && !isH(tk[i])) { out.push(tk[i++]); continue; }
    let j = i, total = 0, cur = 0, hundred = false;
    while (j < tk.length) {
      if (isH(tk[j])) { total += (cur || 1) * 100; cur = 0; hundred = true; j++; continue; }
      if (hundred && (tk[j] === 'and' || tk[j] === 'aur') && val(tk[j + 1]) != null) { j++; continue; } // "six hundred and fifty"
      const v = val(tk[j]);
      if (v == null) break;
      if (!cur) cur = v;
      else if (!hundred && cur < 10 && v >= 10) cur = cur * 100 + v; // "six fifty"
      else if (cur >= 20 && cur % 10 === 0 && v < 10) cur += v; // "twenty five"
      else break;
      j++;
    }
    const next = tk[j];
    if (j - i === 1 && AMBIGUOUS.has(canon(tk[i])) && !UNIT_WORDS.includes(next) && !/^[a-d]$/.test(tk[i - 1] || '')) { out.push(tk[i++]); continue; }
    out.push(String(total + cur));
    i = j;
  }
  return out.join(' ');
}

export function normalize(s) {
  let t = String(s || '').normalize('NFC').toLowerCase();
  t = t.replace(/[०-९౦-౯]/g, (d) => DIGITS[d]);
  for (const [p, n] of NUM_PHRASES) t = t.split(p).join(n);
  t = t.replace(/[?!,.।؟"'’:;()]/g, ' ').replace(/-/g, ' ');
  t = spokenNumbers(t.replace(/\s+/g, ' ').trim());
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
  // sold / handed over a counter: "2 strip diye", "5 goli de di", "2 strips ichanu", "sold 5 tablets"
  sale: ['sold', 'sell', 'sale', 'gave', 'given', 'issued', 'dispensed', 'diye', 'diya', 'de diya', 'de diye', 'de di', 'di', 'becha', 'beche', 'bechi', 'bik gaya', 'bik gaye', 'nikala', 'nikale', 'ichanu', 'ichchanu', 'icchanu', 'ichamu', 'ammanu', 'ammesanu', 'ammesam',
    'दिया', 'दिए', 'दिये', 'बेचा', 'बेचे', 'बेची', 'बिक गया', 'बिक गए', 'निकाला', 'निकाले', 'ఇచ్చాను', 'ఇచ్చాం', 'అమ్మాను', 'అమ్మేశాను', 'అమ్మేసాం'],
  put_away: ['rakhaa', 'rakkha', 'pettaanu', 'pettaamu', 'rakha', 'rakhe', 'rakh', 'rakhi', 'rakhdi', 'pettanu', 'pettamu', 'petta', 'kept', 'put', 'add', 'added', 'रखा', 'रखे', 'रखी', 'रख', 'डाला', 'పెట్టాను', 'పెట్టాం', 'పెట్టా', 'పెట్టు'],
  stock_check: ['hai kyaa', 'hain kyaa', 'undaa', 'unnaayaa', 'unnaya', 'hai kya', 'he kya', 'undha', 'unda', 'undaa', 'available', 'stock', 'in stock', 'है क्या', 'हैं क्या', 'है कि नहीं', 'उपलब्ध', 'ఉందా', 'ఉన్నాయా', 'స్టాక్'],
  find: ['ekkadundi', 'ekkadunnayi', 'ఎక్కడుంది', 'ఎక్కడున్నాయి', 'kahaan', 'kahaa', 'ekkadaa', 'kahan', 'kaha', 'kahaan', 'kidhar', 'ekkada', 'where', 'location', 'कहां', 'कहाँ', 'किधर', 'ఎక్కడ'],
};
// Yes / no / undo are judged on the WHOLE short utterance, never as a substring:
// "डोलो 650 कहां है" contains "हा", "dolo ekkada undo" contains "undo" (Telugu "is it there?").
const YES = new Set(['yes', 'yeah', 'yep', 'haan', 'han', 'haa', 'ha', 'ji', 'theek', 'thik', 'ok', 'okay', 'confirm', 'sahi', 'save', 'kar', 'karo', 'do', 'avunu', 'avnu', 'sare', 'saree', 'cheyyi', 'cheyandi',
  'हाँ', 'हां', 'हा', 'जी', 'ठीक', 'सही', 'करो', 'కరో', 'అవును', 'సరే', 'హా', 'ఓకే', 'చేయి', 'చేయండి'].map(canon));
const NO = new Set(['no', 'nahi', 'nahin', 'na', 'mat', 'cancel', 'vaddu', 'vaddandi', 'kadu', 'kaadu', 'ledu', 'nako', 'rehne',
  'नहीं', 'नही', 'ना', 'मत', 'रद्द', 'कैंसल', 'రద్దు', 'వద్దు', 'వద్దండి', 'కాదు', 'లేదు', 'నో'].map(canon));
const UNDO = new Set(['galat', 'undo', 'wrong', 'tappu', 'venakki', 'vapas', 'wapas', 'गलत', 'वापस', 'తప్పు', 'వెనక్కి'].map(canon));
const FILLER = new Set(['hai', 'please', 'bhai', 'andi', 'sir', 'madam', 'ji', 'it', 'that', 'karo', 'cheyyi', 'chey', 'cheyandi', 'है', 'अंडी', 'అండి', 'చేయి', 'చేయండి', 'करो'].map(canon));
const shortWords = (text) => { const tk = normalize(text).split(' ').filter(Boolean).map(canon); return tk.length && tk.length <= 5 ? tk : null; };
const onlyFrom = (set, text) => {
  const tk = shortWords(text);
  if (!tk) return false;
  const core = tk.filter((w) => !FILLER.has(w) || set.has(w));
  return core.length > 0 && core.every((w) => set.has(w) || FILLER.has(w));
};
/** 'yes' | 'no' | null for an answer to "Add 20 strips…?" */
export const answerYesNo = (text) => (onlyFrom(NO, text) ? 'no' : onlyFrom(YES, text) ? 'yes' : null);
export const isYes = (text) => answerYesNo(text) === 'yes';
export const isNo = (text) => answerYesNo(text) === 'no';
/** "galat hai", "undo", "tappu", "वापस करो": the whole utterance must be an undo phrase */
export const isUndo = (text) => {
  const tk = shortWords(text);
  return !!tk && tk.some((w) => UNDO.has(w)) && tk.every((w) => UNDO.has(w) || FILLER.has(w) || ['kar', 'do', 'karo', 'cheyyi', 'చేయి', 'करो', 'कर', 'दो', 'ho', 'gaya', 'gya', 'hua', 'hogaya', 'ayindi', 'हो', 'गया', 'हुआ', 'అయింది'].includes(w));
};

const STOP = new Set(['raik', 'raak', 'rek', 'raick', 'hain', 'kyaa', 'men', 'undhi', 'lo', 'hai', 'he', 'ka', 'ki', 'ke', 'ko', 'se', 'mein', 'me', 'main', 'par', 'pe', 'ne', 'kya', 'diya', 'kiya', 'kar', 'karo', 'do', 'the', 'is', 'of', 'to', 'in', 'from', 'a', 'an', 'please', 'bhai', 'ji', 'rack', 'shelf', 'number', 'strip', 'strips', 'patta', 'patte', 'box', 'boxes', 'bottle', 'bottles', 'tube', 'tubes', 'goli', 'tablet', 'tablets', 'medicine', 'dawai', 'dawa', 'undi', 'unnayi', 'lo', 'ni', 'nu', 'ఉంది', 'లో', 'ని', 'రాక్', 'ర్యాక్', 'స్ట్రిప్', 'స్ట్రిప్స్', 'है', 'का', 'की', 'के', 'को', 'से', 'में', 'पर', 'ने', 'क्या', 'दिया', 'किया', 'रैक', 'शेल्फ', 'स्ट्रिप', 'पत्ता', 'पत्ते', 'दवाई', 'दवा', 'fridge', 'फ्रिज', 'ఫ్రిజ్', 'counter', 'drawer', 'काउंटर', 'ड्रॉअर']);
// what a spoken count is counted in: 'strip' (a pack) or 'tablet' (one tablet/capsule)
const UNIT_OF = {
  strip: 'strip', strips: 'strip', patta: 'strip', patte: 'strip', patti: 'strip', 'पत्ता': 'strip', 'पत्ते': 'strip', 'पत्ती': 'strip', 'स्ट्रिप': 'strip', 'స్ట్రిప్': 'strip', 'స్ట్రిప్స్': 'strip', 'స్ట్రిప్పులు': 'strip',
  box: 'strip', boxes: 'strip', bottle: 'strip', bottles: 'strip', tube: 'strip', tubes: 'strip', vial: 'strip', vials: 'strip', sachet: 'strip', sachets: 'strip', 'बोतल': 'strip', 'బాటిల్': 'strip',
  tablet: 'tablet', tablets: 'tablet', tab: 'tablet', tabs: 'tablet', capsule: 'tablet', capsules: 'tablet', cap: 'tablet', caps: 'tablet', goli: 'tablet', goliyan: 'tablet', goliyaan: 'tablet', golis: 'tablet',
  matra: 'tablet', matralu: 'tablet', maatra: 'tablet', maatralu: 'tablet', billa: 'tablet', billalu: 'tablet',
  'गोली': 'tablet', 'गोलियां': 'tablet', 'गोलियाँ': 'tablet', 'टैबलेट': 'tablet', 'कैप्सूल': 'tablet', 'మాత్ర': 'tablet', 'మాత్రలు': 'tablet', 'బిళ్ళ': 'tablet', 'బిళ్ళలు': 'tablet', 'టాబ్లెట్': 'tablet', 'టాబ్లెట్లు': 'tablet',
};
const UNIT_WORDS = Object.keys(UNIT_OF);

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
    if (n != null) out.push({ n, unit: UNIT_OF[tk[i + 1]] || null, unitAfter: !!UNIT_OF[tk[i + 1]] });
  });
  return out;
}

export function ruleParse(text, lang = 'hi') {
  const t = normalize(text);
  let intent = 'unknown';
  for (const k of ['list_expiring', 'list_low_stock', 'move', 'put_away', 'sale', 'stock_check', 'find']) {
    if (hasKw(t, KW[k])) { intent = k; break; }
  }
  // "low stock" mentions "stock": list_low_stock must win over stock_check
  if (intent === 'stock_check' && hasKw(t, KW.list_low_stock)) intent = 'list_low_stock';
  const racks = extractRacks(t);
  const nums = extractNumbers(t);
  const counted = nums.find((x) => x.unitAfter);
  const qty = counted?.n ?? null;
  // item text: drop keywords, stop words, rack codes, and "<n> strip" quantities
  const kwAll = Object.values(KW).flat();
  let rest = ` ${t} `;
  for (const k of kwAll.sort((a, b) => b.length - a.length)) rest = isLatin(k) ? rest.split(` ${k} `).join(' ') : rest.split(k).join(' ');
  const words = rest.split(' ').filter(Boolean);
  const itemWords = words.filter((w, i) => !STOP.has(w) && !UNIT_OF[w] && !/^[a-d][1-6]$/.test(w) && !(/^\d+$/.test(w) && UNIT_WORDS.includes(words[i + 1])) && !(NUM_WORDS[w] != null && UNIT_WORDS.includes(words[i + 1])));
  return {
    intent,
    item_text: itemWords.join(' ') || null,
    quantity: qty,
    unit: counted?.unit ?? null,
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

// ---------- LLM backup (Sarvam) ----------
export async function parseUtterance(text, lang, brands) {
  const rules = ruleParse(text, lang);
  if (rules.intent !== 'unknown' || !sarvamEnabled()) return { ...rules, source: 'rules' };
  try {
    const p = await llmParse(text, { racks: RACKS, brands });
    if (!INTENTS.includes(p.intent)) throw new Error(`bad intent ${p.intent}`);
    // Trust only well-formed values; code owns every number that touches stock.
    const rack = RACKS.find((r) => r.toLowerCase() === String(p.rack || '').toLowerCase()) ?? null;
    const quantity = Number.isInteger(p.quantity) && p.quantity > 0 && p.quantity <= 10000 ? p.quantity : null;
    const shelf = Number.isInteger(p.shelf) && p.shelf > 0 && p.shelf < 20 ? p.shelf : null;
    return {
      intent: p.intent, item_text: p.item_text || null, unit: p.unit === 'tablet' ? 'tablet' : p.unit ? 'strip' : null,
      rack: rack ?? rules.rack, quantity: quantity ?? rules.quantity, shelf: shelf ?? rules.shelf, language: lang, source: 'sarvam-llm',
    };
  } catch (e) {
    console.warn('[nlu] Sarvam LLM failed, keeping keyword result:', e.message);
    return { ...rules, source: 'rules' };
  }
}
