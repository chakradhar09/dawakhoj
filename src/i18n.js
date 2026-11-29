// Screen words in the three counter languages. Keys are what the control does.
const S = {
  speak: { hi: 'बोलिए', te: 'మాట్లాడండి', en: 'Speak' },
  holdOrTap: { hi: 'दबाकर रखें या एक बार दबाएँ', te: 'నొక్కి పట్టుకోండి లేదా ఒకసారి నొక్కండి', en: 'Hold, or tap once' },
  listening: { hi: 'सुन रहे हैं', te: 'వింటున్నాం', en: 'Listening' },
  tapToStop: { hi: 'रोकने के लिए दबाएँ', te: 'ఆపడానికి నొక్కండి', en: 'Tap to stop' },
  checking: { hi: 'देख रहे हैं…', te: 'చూస్తున్నాం…', en: 'Checking…' },
  youSaid: { hi: 'आपने कहा', te: 'మీరు అన్నారు', en: 'You said' },
  typeInstead: { hi: 'लिखकर पूछें', te: 'టైప్ చేసి అడగండి', en: 'Type instead' },
  ask: { hi: 'पूछें', te: 'అడగండి', en: 'Ask' },
  typePlaceholder: { hi: 'जैसे: Dolo 650 kahan hai?', te: 'ఉదా: Dolo 650 ekkada undi?', en: 'e.g. Where is Dolo 650?' },
  yesSave: { hi: 'हाँ, सेव करें', te: 'అవును, సేవ్ చేయండి', en: 'Yes, save' },
  noCancel: { hi: 'नहीं', te: 'వద్దు', en: 'No' },
  rack: { hi: 'रैक', te: 'ర్యాక్', en: 'Rack' },
  shelf: { hi: 'शेल्फ', te: 'షెల్ఫ్', en: 'Shelf' },
  inStock: { hi: 'स्टॉक', te: 'స్టాక్', en: 'In stock' },
  expiry: { hi: 'एक्सपायरी', te: 'ఎక్స్‌పైరీ', en: 'Expiry' },
  outOfStock: { hi: 'स्टॉक में नहीं', te: 'స్టాక్ లేదు', en: 'Out of stock' },
  sameSalt: { hi: 'वही सॉल्ट, सिर्फ़ जानकारी के लिए', te: 'అదే సాల్ట్, సమాచారం కోసం మాత్రమే', en: 'Same salt, for information only' },
  safety: { hi: 'बदलने से पहले कृपया जाँच लें', te: 'మార్చే ముందు దయచేసి సరిచూసుకోండి', en: 'Please check before substituting' },
  whichOne: { hi: 'कौन सी?', te: 'ఏది?', en: 'Which one?' },
  trySaying: { hi: 'ऐसे पूछिए', te: 'ఇలా అడగండి', en: 'Try saying' },
  saveNeedsYes: { hi: 'हाँ बोलने या दबाने पर ही सेव होगा', te: 'అవును అన్నప్పుడే సేవ్ అవుతుంది', en: 'Nothing is saved until you say or tap yes' },
  tabAsk: { hi: 'पूछें', te: 'అడగండి', en: 'Ask' },
  tabStock: { hi: 'स्टॉक', te: 'స్టాక్', en: 'Stock' },
  noMic: { hi: 'यह ब्राउज़र सुन नहीं सकता। नीचे लिखकर पूछें, या Android पर Chrome में खोलें।', te: 'ఈ బ్రౌజర్ వినలేదు. కింద టైప్ చేయండి, లేదా Android లో Chrome లో తెరవండి.', en: 'This browser can’t listen. Type below, or open DawaKhoj in Chrome on Android.' },
  micDenied: { hi: 'माइक बंद है। ऊपर पते के पास ताले के निशान पर दबाएँ, फिर Microphone को Allow करें। तब तक लिखकर पूछें।', te: 'మైక్ ఆఫ్‌లో ఉంది. పైన అడ్రస్ దగ్గర తాళం గుర్తు నొక్కి Microphone ని Allow చేయండి. అప్పటివరకు టైప్ చేయండి.', en: 'Microphone is blocked. Tap the lock icon next to the address, then set Microphone to Allow. Until then, type your question.' },
  notHeard: { hi: 'कुछ सुनाई नहीं दिया। फिर से बोलिए।', te: 'ఏమీ వినిపించలేదు. మళ్ళీ చెప్పండి.', en: 'Didn’t hear anything. Try again.' },
  speechDown: { hi: 'आवाज़ सेवा नहीं मिली। लिखकर पूछें।', te: 'వాయిస్ సేవ అందుబాటులో లేదు. టైప్ చేయండి.', en: 'Speech service not reachable. Type your question instead.' },
  replyIn: { hi: 'जवाब इस भाषा में', te: 'జవాబు ఈ భాషలో', en: 'Reply in' },
  iSpeak: { hi: 'मैं बोलूँगा', te: 'నేను మాట్లాడే భాష', en: 'I speak' },
  sameAsReply: { hi: 'जवाब वाली भाषा', te: 'జవాబు భాషే', en: 'Same as reply' },
  autoDetect: { hi: 'अपने आप पहचानें', te: 'ఆటోమేటిక్‌గా గుర్తించు', en: 'Detect automatically' },
  saved: { hi: 'सेव हो गया', te: 'సేవ్ అయింది', en: 'Saved' },
  undone: { hi: 'वापस कर दिया', te: 'వెనక్కి తీసుకున్నాం', en: 'Undone' },
  nothingChanged: { hi: 'कुछ नहीं बदला', te: 'ఏమీ మారలేదు', en: 'Nothing changed' },
  wrongUndo: { hi: 'गलत है? वापस करें', te: 'తప్పా? వెనక్కి తీసుకోండి', en: 'Wrong? Undo' },
  notSavedYet: { hi: 'अभी सेव नहीं हुआ', te: 'ఇంకా సేవ్ కాలేదు', en: 'Not saved yet' },
  showExamples: { hi: 'ऐसे पूछिए', te: 'ఇలా అడగండి', en: 'What can I say?' },
  listExpiring: { hi: '60 दिन में एक्सपायरी', te: '60 రోజుల్లో ఎక్స్‌పైరీ', en: 'Expiring in 60 days' },
  listLow: { hi: 'रीऑर्डर लेवल से कम', te: 'రీఆర్డర్ స్థాయి కంటే తక్కువ', en: 'Below reorder level' },
  left: { hi: 'बचे', te: 'మిగిలాయి', en: 'left' },
  live: { hi: 'जुड़ा है', te: 'కనెక్ట్ అయింది', en: 'Live' },
  connecting: { hi: 'जुड़ रहा है', te: 'కనెక్ట్ అవుతోంది', en: 'Connecting' },
  sarvamOff: { hi: 'Sarvam key नहीं है, ब्राउज़र की आवाज़ इस्तेमाल हो रही है', te: 'Sarvam key లేదు, బ్రౌజర్ వాయిస్ వాడుతున్నాం', en: 'Sarvam key not set, using browser speech' },
  micBusy: { hi: 'माइक किसी और ऐप में चल रहा है। उसे बंद करके फिर बोलिए।', te: 'మైక్ వేరే యాప్‌లో ఉంది. దాన్ని మూసి మళ్ళీ చెప్పండి.', en: 'The mic is busy in another app. Close it and try again.' },
  netDown: { hi: 'इंटरनेट नहीं है। लिखकर पूछें या फिर कोशिश करें।', te: 'ఇంటర్నెట్ లేదు. టైప్ చేయండి లేదా మళ్ళీ ప్రయత్నించండి.', en: 'No internet connection. Type your question or try again.' },
};

export const EXAMPLES = {
  hi: ['Dolo 650 kahan hai?', 'Azithral hai kya?', 'Dolo 650 ke 20 strip B3 mein rakhe', 'Dolo 650 ki 5 goli di'],
  te: ['Dolo 650 ekkada undi?', 'Azithral unda?', 'Dolo 650 20 strips B3 lo pettanu', 'Dolo 650 aidu maatralu ichanu'],
  en: ['Where is Dolo 650?', 'Is Azithral in stock?', 'Put 20 strips of Dolo 650 in B3', 'Sold 5 tablets of Dolo 650'],
};

export const UNITS = {
  en: { strip: 'strips', bottle: 'bottles', tube: 'tubes', vial: 'vials', sachet: 'sachets' },
  hi: { strip: 'स्ट्रिप', bottle: 'बोतल', tube: 'ट्यूब', vial: 'वायल', sachet: 'पाउच' },
  te: { strip: 'స్ట్రిప్స్', bottle: 'బాటిల్స్', tube: 'ట్యూబ్స్', vial: 'వయల్స్', sachet: 'సాషెలు' },
};
const BASE = {
  en: { tablet: ['tablet', 'tablets'], capsule: ['capsule', 'capsules'] },
  hi: { tablet: ['गोली', 'गोली'], capsule: ['कैप्सूल', 'कैप्सूल'] },
  te: { tablet: ['మాత్ర', 'మాత్రలు'], capsule: ['క్యాప్సూల్', 'క్యాప్సూల్స్'] },
};
/** n base units of item `it` (stock is kept in tablets): "41 strips + 10 tablets". Mirrors server/replies.js. */
export const qty = (n, it, lang) => {
  const l = BASE[lang] ? lang : 'en', pack = it.pack || 1, unitWord = UNITS[l][it.unit] || it.unit;
  if (pack <= 1) return `${n} ${unitWord}`;
  const strips = Math.floor(n / pack), loose = n % pack, [one, many] = BASE[l][/capsule/i.test(it.form || '') ? 'capsule' : 'tablet'];
  const parts = [];
  if (strips) parts.push(`${strips} ${unitWord}`);
  if (loose || !strips) parts.push(`${loose} ${loose === 1 ? one : many}`);
  return parts.join(' + ');
};

export const t = (lang, key) => S[key]?.[lang] ?? S[key]?.en ?? key;
