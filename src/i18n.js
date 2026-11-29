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
  micDenied: { hi: 'माइक की अनुमति नहीं मिली। ब्राउज़र में माइक चालू करें।', te: 'మైక్ అనుమతి లేదు. బ్రౌజర్‌లో మైక్ ఆన్ చేయండి.', en: 'Microphone blocked. Allow the mic for this site in the browser.' },
  notHeard: { hi: 'कुछ सुनाई नहीं दिया। फिर से बोलिए।', te: 'ఏమీ వినిపించలేదు. మళ్ళీ చెప్పండి.', en: 'Didn’t hear anything. Try again.' },
  speechDown: { hi: 'आवाज़ सेवा नहीं मिली। लिखकर पूछें।', te: 'వాయిస్ సేవ అందుబాటులో లేదు. టైప్ చేయండి.', en: 'Speech service not reachable. Type your question instead.' },
};

export const EXAMPLES = {
  hi: ['Dolo 650 kahan hai?', 'Azithral hai kya?', 'Kya expire hone wala hai?'],
  te: ['Dolo 650 ekkada undi?', 'Azithral unda?', 'Takkuva stock emiti?'],
  en: ['Where is Dolo 650?', 'Is Azithral in stock?', 'What is low on stock?'],
};

export const t = (lang, key) => S[key]?.[lang] ?? S[key]?.en ?? key;
