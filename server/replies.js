// Every spoken/on-screen reply, in hi / te / en. Numbers come from the database only.
export const SAFETY_LINE = 'Please check before substituting.';

const UNITS = {
  en: { strip: 'strips', bottle: 'bottles', tube: 'tubes', vial: 'vials', sachet: 'sachets' },
  hi: { strip: 'स्ट्रिप', bottle: 'बोतल', tube: 'ट्यूब', vial: 'वायल', sachet: 'पाउच' },
  te: { strip: 'స్ట్రిప్స్', bottle: 'బాటిల్స్', tube: 'ట్యూబ్స్', vial: 'వయల్స్', sachet: 'సాషెలు' },
};
const W = {
  en: { rack: 'rack', shelf: 'shelf', Fridge: 'Fridge', 'Counter drawer': 'Counter drawer' },
  hi: { rack: 'रैक', shelf: 'शेल्फ', Fridge: 'फ्रिज', 'Counter drawer': 'काउंटर ड्रॉअर' },
  te: { rack: 'ర్యాక్', shelf: 'షెల్ఫ్', Fridge: 'ఫ్రిజ్', 'Counter drawer': 'కౌంటర్ డ్రాయర్' },
};

const L = (lang) => (['hi', 'te', 'en'].includes(lang) ? lang : 'en');
const BASE = {
  en: { tablet: ['tablet', 'tablets'], capsule: ['capsule', 'capsules'] },
  hi: { tablet: ['गोली', 'गोली'], capsule: ['कैप्सूल', 'कैप्सूल'] },
  te: { tablet: ['మాత్ర', 'మాత్రలు'], capsule: ['క్యాప్సూల్', 'క్యాప్సూల్స్'] },
};
const baseKind = (it) => (/capsule/i.test(it.form || '') ? 'capsule' : 'tablet');
/** n base units of item `it` as people say it: "41 strips + 10 tablets", "5 tablets", "6 bottles". */
export const qtyText = (n, it, lang) => {
  const l = L(lang), pack = it.pack || 1, unitWord = UNITS[l][it.unit] || it.unit;
  if (pack <= 1) return `${n} ${unitWord}`;
  const strips = Math.floor(n / pack), loose = n % pack, [one, many] = BASE[l][baseKind(it)];
  const parts = [];
  if (strips) parts.push(`${strips} ${unitWord}`);
  if (loose || !strips) parts.push(`${loose} ${loose === 1 ? one : many}`);
  return parts.join(' + ');
};
export const baseWord = (it, lang) => BASE[L(lang)][baseKind(it)][1];
export const rackText = (rack, lang) => (W[L(lang)][rack] ? W[L(lang)][rack] : `${W[L(lang)].rack} ${rack}`);
const place = (it, lang) => `${rackText(it.rack, lang)}, ${W[L(lang)].shelf} ${it.shelf}`;
export const monthYear = (iso, lang) =>
  iso ? new Intl.DateTimeFormat(`${L(lang)}-IN`, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(iso)) : '—';

const pick = (lang, o) => o[L(lang)];

export const T = {
  found: (it, lang) => pick(lang, {
    en: `${it.brand}: ${place(it, lang)}, ${qtyText(it.qty, it, lang)}, nearest expiry ${monthYear(it.expiry, lang)}.`,
    hi: `${it.brand}: ${place(it, lang)}, ${qtyText(it.qty, it, lang)}, एक्सपायरी ${monthYear(it.expiry, lang)}.`,
    te: `${it.brand}: ${place(it, lang)}, ${qtyText(it.qty, it, lang)}, ఎక్స్‌పైరీ ${monthYear(it.expiry, lang)}.`,
  }),
  inStock: (it, lang) => pick(lang, {
    en: `Yes, ${it.brand}: ${qtyText(it.qty, it, lang)} in ${place(it, lang)}.`,
    hi: `हाँ, ${it.brand}: ${qtyText(it.qty, it, lang)}, ${place(it, lang)}.`,
    te: `ఉంది, ${it.brand}: ${qtyText(it.qty, it, lang)}, ${place(it, lang)}.`,
  }),
  outOfStock: (it, lang) => pick(lang, {
    en: `${it.brand} is out of stock.`,
    hi: `${it.brand} स्टॉक में नहीं है.`,
    te: `${it.brand} స్టాక్‌లో లేదు.`,
  }),
  // information only: never phrased as a recommendation, always with the safety line
  sameSalt: (alts, lang) => pick(lang, {
    en: `Same salt: ${alts.map((a) => `${a.brand} in ${rackText(a.rack, lang)}`).join(', ')}. ${SAFETY_LINE}`,
    hi: `वही सॉल्ट: ${alts.map((a) => `${a.brand}, ${rackText(a.rack, lang)}`).join('; ')}. बदलने से पहले कृपया जाँच लें.`,
    te: `అదే సాల్ట్: ${alts.map((a) => `${a.brand}, ${rackText(a.rack, lang)}`).join('; ')}. మార్చే ముందు దయచేసి సరిచూసుకోండి.`,
  }),
  confirmPut: (it, n, rack, lang) => pick(lang, {
    en: `Add ${qtyText(n, it, lang)} of ${it.brand} to ${rackText(rack, lang)}? Say yes or no.`,
    hi: `${it.brand} की ${qtyText(n, it, lang)} ${rackText(rack, lang)} में जोड़ें? हाँ या नहीं बोलिए.`,
    te: `${it.brand} ${qtyText(n, it, lang)} ${rackText(rack, lang)}లో జోడించాలా? అవును లేదా వద్దు చెప్పండి.`,
  }),
  confirmMove: (it, rack, lang) => pick(lang, {
    en: `Move ${it.brand} from ${rackText(it.rack, lang)} to ${rackText(rack, lang)}? Say yes or no.`,
    hi: `${it.brand} को ${rackText(it.rack, lang)} से ${rackText(rack, lang)} में शिफ्ट करें? हाँ या नहीं बोलिए.`,
    te: `${it.brand}ని ${rackText(it.rack, lang)} నుండి ${rackText(rack, lang)}కి మార్చాలా? అవును లేదా వద్దు చెప్పండి.`,
  }),
  confirmUndo: (summary, lang) => pick(lang, {
    en: `Undo the last change: ${summary}? Say yes or no.`,
    hi: `पिछला बदलाव वापस करें: ${summary}? हाँ या नहीं बोलिए.`,
    te: `చివరి మార్పు వెనక్కి తీసుకోవాలా: ${summary}? అవును లేదా వద్దు చెప్పండి.`,
  }),
  confirmUndoItem: (b, lang) => pick(lang, {
    en: `Undo the last change to ${b.brand}? It goes back to ${qtyText(b.qty, b, lang)} in ${rackText(b.rack, lang)}. Say yes or no.`,
    hi: `${b.brand} का पिछला बदलाव वापस करें? फिर से ${qtyText(b.qty, b, lang)}, ${rackText(b.rack, lang)}. हाँ या नहीं बोलिए.`,
    te: `${b.brand} చివరి మార్పు వెనక్కి తీసుకోవాలా? మళ్ళీ ${qtyText(b.qty, b, lang)}, ${rackText(b.rack, lang)}. అవును లేదా వద్దు చెప్పండి.`,
  }),
  confirmSale: (it, n, lang) => pick(lang, {
    en: `Remove ${qtyText(n, it, lang)} of ${it.brand} as sold? ${qtyText(it.qty - n, it, lang)} will be left. Say yes or no.`,
    hi: `${it.brand} की ${qtyText(n, it, lang)} बिक्री में घटाएँ? ${qtyText(it.qty - n, it, lang)} बचेंगी. हाँ या नहीं बोलिए.`,
    te: `${it.brand} ${qtyText(n, it, lang)} అమ్మినట్టు తీసేయాలా? ${qtyText(it.qty - n, it, lang)} మిగులుతాయి. అవును లేదా వద్దు చెప్పండి.`,
  }),
  notEnough: (it, n, lang) => pick(lang, {
    en: `Only ${qtyText(it.qty, it, lang)} of ${it.brand} in stock, not ${qtyText(n, it, lang)}. Nothing changed.`,
    hi: `${it.brand} सिर्फ़ ${qtyText(it.qty, it, lang)} है, ${qtyText(n, it, lang)} नहीं. कुछ नहीं बदला.`,
    te: `${it.brand} ${qtyText(it.qty, it, lang)} మాత్రమే ఉంది, ${qtyText(n, it, lang)} లేదు. ఏమీ మారలేదు.`,
  }),
  saved: (it, lang) => pick(lang, {
    en: `Saved. ${it.brand}: ${qtyText(it.qty, it, lang)} in ${place(it, lang)}.`,
    hi: `सेव हो गया. ${it.brand}: ${qtyText(it.qty, it, lang)}, ${place(it, lang)}.`,
    te: `సేవ్ అయింది. ${it.brand}: ${qtyText(it.qty, it, lang)}, ${place(it, lang)}.`,
  }),
  undone: (lang) => pick(lang, { en: 'Undone. The last change was reverted.', hi: 'पिछला बदलाव वापस कर दिया.', te: 'చివరి మార్పు వెనక్కి తీసుకున్నాం.' }),
  nothingToUndo: (lang) => pick(lang, { en: 'There is no change to undo.', hi: 'वापस करने के लिए कोई बदलाव नहीं है.', te: 'వెనక్కి తీసుకోవడానికి మార్పు లేదు.' }),
  cancelled: (lang) => pick(lang, { en: 'Cancelled. Nothing changed.', hi: 'रद्द किया. कुछ नहीं बदला.', te: 'రద్దు చేశాం. ఏమీ మారలేదు.' }),
  expired: (lang) => pick(lang, { en: 'That confirmation expired. Please say it again.', hi: 'पुष्टि का समय निकल गया, फिर से बोलिए.', te: 'నిర్ధారణ సమయం ముగిసింది, మళ్ళీ చెప్పండి.' }),
  askQty: (it, lang) => pick(lang, {
    en: `How many ${UNITS.en[it.unit] || it.unit}${it.pack > 1 ? ` or ${baseWord(it, 'en')}` : ''} of ${it.brand}? Nothing changed yet.`,
    hi: `${it.brand} की कितनी ${UNITS.hi[it.unit] || it.unit}${it.pack > 1 ? ` या ${baseWord(it, 'hi')}` : ''}? अभी कुछ नहीं बदला.`,
    te: `${it.brand} ఎన్ని ${UNITS.te[it.unit] || it.unit}${it.pack > 1 ? ` లేదా ${baseWord(it, 'te')}` : ''}? ఇంకా ఏమీ మారలేదు.`,
  }),
  askRack: (it, lang) => pick(lang, {
    en: `Which rack should ${it.brand} move to? It is in ${rackText(it.rack, lang)} now. Nothing changed.`,
    hi: `${it.brand} को किस रैक में शिफ्ट करना है? अभी ${rackText(it.rack, lang)} में है. कुछ नहीं बदला.`,
    te: `${it.brand}ని ఏ ర్యాక్‌కి మార్చాలి? ఇప్పుడు ${rackText(it.rack, lang)}లో ఉంది. ఏమీ మారలేదు.`,
  }),
  ambiguous: (a, b, lang) => pick(lang, { en: `${a.brand} or ${b.brand}?`, hi: `${a.brand} या ${b.brand}?`, te: `${a.brand} లేదా ${b.brand}?` }),
  notFound: (text, lang) => pick(lang, {
    en: `I could not find "${text}" in the stock list.`,
    hi: `"${text}" स्टॉक लिस्ट में नहीं मिला.`,
    te: `"${text}" స్టాక్ లిస్ట్‌లో దొరకలేదు.`,
  }),
  unknown: (lang) => pick(lang, { en: "Didn't catch that. Please say it again.", hi: 'समझ नहीं आया, फिर से बोलिए.', te: 'అర్థం కాలేదు, మళ్ళీ చెప్పండి.' }),
  listExpiring: (items, lang) => items.length
    ? pick(lang, {
      en: `${items.length} items expire in the next 60 days. ${items.slice(0, 5).map((i) => `${i.brand}, ${monthYear(i.expiry, lang)}`).join('; ')}.`,
      hi: `60 दिन में ${items.length} दवाइयाँ एक्सपायर होंगी. ${items.slice(0, 5).map((i) => `${i.brand}, ${monthYear(i.expiry, lang)}`).join('; ')}.`,
      te: `60 రోజుల్లో ${items.length} మందులు ఎక్స్‌పైర్ అవుతాయి. ${items.slice(0, 5).map((i) => `${i.brand}, ${monthYear(i.expiry, lang)}`).join('; ')}.`,
    })
    : pick(lang, { en: 'Nothing expires in the next 60 days.', hi: '60 दिन में कुछ एक्सपायर नहीं हो रहा.', te: '60 రోజుల్లో ఏదీ ఎక్స్‌పైర్ కావడం లేదు.' }),
  listLow: (items, lang) => items.length
    ? pick(lang, {
      en: `${items.length} items are below reorder level. ${items.slice(0, 5).map((i) => `${i.brand}, ${i.qty}`).join('; ')}.`,
      hi: `${items.length} दवाइयाँ रीऑर्डर लेवल से कम हैं. ${items.slice(0, 5).map((i) => `${i.brand}, ${i.qty}`).join('; ')}.`,
      te: `${items.length} మందులు రీఆర్డర్ స్థాయి కంటే తక్కువ. ${items.slice(0, 5).map((i) => `${i.brand}, ${i.qty}`).join('; ')}.`,
    })
    : pick(lang, { en: 'Nothing is below reorder level.', hi: 'कुछ भी रीऑर्डर लेवल से कम नहीं है.', te: 'ఏదీ రీఆర్డర్ స్థాయి కంటే తక్కువ లేదు.' }),
};
