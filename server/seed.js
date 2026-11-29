// Seed stock for the demo. Brand names, salts and Rx flags are examples for the
// prototype only: double-check them before any real use.
// Expiry: a fixed date, or a number = days from today (so the "expiring soon"
// panel always has items).
const S = (brand, salt, strength, form, unit, rack, shelf, qty, reorder, expiry, rx, aliases) =>
  ({ brand, salt, strength, form, unit, rack, shelf, qty, reorder, expiry, rx, aliases });

export const SEED = [
  S('Dolo 650', 'Paracetamol', '650 mg', 'tablet', 'strip', 'B3', 2, 42, 20, '2027-03-31', 0, ['dolo', 'dolo six fifty', 'डोलो', 'डोलो 650', 'డోలో', 'డోలో 650']),
  S('Calpol 650', 'Paracetamol', '650 mg', 'tablet', 'strip', 'B3', 3, 25, 10, '2027-06-30', 0, ['calpol', 'कैलपोल', 'कालपोल 650', 'కాల్పోల్', 'కాల్పోల్ 650']),
  S('Crocin 650', 'Paracetamol', '650 mg', 'tablet', 'strip', 'C2', 2, 0, 10, '2027-05-31', 0, ['crocin', 'crocin six fifty', 'क्रोसिन 650', 'క్రోసిన్ 650']),
  S('Crocin Advance', 'Paracetamol', '500 mg', 'tablet', 'strip', 'C2', 1, 30, 10, '2027-01-31', 0, ['crocin', 'crocin advance', 'क्रोसिन', 'क्रोसिन एडवांस', 'క్రోసిన్', 'క్రోసిన్ అడ్వాన్స్']),
  S('Azithral 500', 'Azithromycin', '500 mg', 'tablet', 'strip', 'C1', 2, 0, 5, '2027-05-31', 1, ['azithral', 'azithral five hundred', 'अज़िथ्रल', 'एजिथ्रल', 'अजीथ्रल', 'అజిత్రల్']),
  S('Azee 500', 'Azithromycin', '500 mg', 'tablet', 'strip', 'C1', 1, 14, 5, '2027-02-28', 1, ['azee', 'एज़ी', 'अज़ी', 'అజీ']),
  S('Augmentin 625 Duo', 'Amoxicillin + Clavulanic acid', '500 mg + 125 mg', 'tablet', 'strip', 'C1', 3, 12, 5, 45, 1, ['augmentin', 'augmentin duo', 'ऑगमेंटिन', 'అగ్మెంటిన్']),
  S('Pan-D', 'Pantoprazole + Domperidone', '40 mg + 30 mg', 'capsule', 'strip', 'A1', 1, 35, 10, '2027-04-30', 1, ['pan d', 'pand', 'pan', 'पैन डी', 'पैनडी', 'పాన్ డి', 'పాన్ డీ']),
  S('Omez 20', 'Omeprazole', '20 mg', 'capsule', 'strip', 'A1', 2, 26, 10, '2027-10-31', 1, ['omez', 'ओमेज़', 'ఒమెజ్']),
  S('Rantac 150', 'Ranitidine', '150 mg', 'tablet', 'strip', 'A1', 3, 0, 10, '2027-01-31', 1, ['rantac', 'रैनटैक', 'రాంటాక్']),
  S('Aciloc 150', 'Ranitidine', '150 mg', 'tablet', 'strip', 'A1', 4, 16, 8, '2027-06-30', 1, ['aciloc', 'एसिलोक', 'ఎసిలోక్']),
  S('Allegra 120', 'Fexofenadine', '120 mg', 'tablet', 'strip', 'A2', 2, 18, 8, '2027-08-31', 1, ['allegra', 'एलेग्रा', 'అలెగ్రా']),
  S('Cetzine 10', 'Cetirizine', '10 mg', 'tablet', 'strip', 'A2', 1, 20, 8, '2027-03-31', 0, ['cetzine', 'सेटज़ीन', 'సెట్జిన్']),
  S('Montair LC', 'Montelukast + Levocetirizine', '10 mg + 5 mg', 'tablet', 'strip', 'A2', 3, 9, 5, 50, 1, ['montair', 'मोंटेयर', 'మాంటెయిర్']),
  S('Benadryl Cough Syrup', 'Diphenhydramine', '14.08 mg/5 ml', 'syrup', 'bottle', 'A3', 1, 6, 4, '2027-02-28', 0, ['benadryl', 'बेनाड्रिल', 'బెనాడ్రిల్']),
  S('Ascoril LS', 'Ambroxol + Levosalbutamol + Guaifenesin', '30 mg + 1 mg + 50 mg /5 ml', 'syrup', 'bottle', 'A3', 2, 0, 4, '2027-04-30', 1, ['ascoril', 'एस्कोरिल', 'అస్కోరిల్']),
  S('Digene', 'Antacid (Magnesium + Aluminium hydroxide + Simethicone)', '—', 'tablet', 'strip', 'A4', 1, 15, 6, '2027-07-31', 0, ['digene', 'डाइजीन', 'డైజీన్']),
  S('Gelusil MPS', 'Antacid (Magnesium + Aluminium hydroxide + Simethicone)', '—', 'liquid', 'bottle', 'A4', 2, 7, 4, '2027-05-31', 0, ['gelusil', 'जेलुसिल', 'జెలుసిల్']),
  S('Combiflam', 'Ibuprofen + Paracetamol', '400 mg + 325 mg', 'tablet', 'strip', 'B2', 1, 28, 10, 30, 0, ['combiflam', 'कॉम्बिफ्लेम', 'कॉम्बीफ्लेम', 'కాంబిఫ్లామ్']),
  S('Saridon', 'Propyphenazone + Paracetamol + Caffeine', '150 mg + 250 mg + 50 mg', 'tablet', 'strip', 'B2', 2, 50, 15, '2027-09-30', 0, ['saridon', 'सेरिडॉन', 'సారిడాన్']),
  S('Disprin', 'Aspirin', '350 mg', 'tablet', 'strip', 'B2', 3, 4, 10, '2027-02-28', 0, ['disprin', 'डिस्प्रिन', 'డిస్ప్రిన్']),
  S('Dolonex DT', 'Piroxicam', '20 mg', 'tablet', 'strip', 'B4', 1, 8, 5, '2027-02-28', 1, ['dolonex', 'डोलोनेक्स', 'డోలోనెక్స్']),
  S('Telma 40', 'Telmisartan', '40 mg', 'tablet', 'strip', 'B1', 1, 22, 10, '2027-03-31', 1, ['telma', 'टेल्मा', 'టెల్మా']),
  S('Glycomet 500', 'Metformin', '500 mg', 'tablet', 'strip', 'B1', 2, 3, 10, '2027-07-31', 1, ['glycomet', 'ग्लाइकोमेट', 'గ్లైకోమెట్']),
  S('Thyronorm 50', 'Levothyroxine', '50 mcg', 'tablet', 'bottle', 'B5', 1, 11, 5, '2027-01-31', 1, ['thyronorm', 'थायरोनॉर्म', 'థైరోనార్మ్']),
  S('Amlong 5', 'Amlodipine', '5 mg', 'tablet', 'strip', 'B5', 2, 17, 8, '2027-06-30', 1, ['amlong', 'एमलोंग', 'ఆమ్లాంగ్']),
  S('Ecosprin 75', 'Aspirin', '75 mg', 'tablet', 'strip', 'B5', 3, 40, 10, '2027-08-31', 0, ['ecosprin', 'इकोस्प्रिन', 'ఎకోస్ప్రిన్']),
  S('Atorva 10', 'Atorvastatin', '10 mg', 'tablet', 'strip', 'B6', 1, 13, 6, 40, 1, ['atorva', 'एटोरवा', 'అటోర్వా']),
  S('Metrogyl 400', 'Metronidazole', '400 mg', 'tablet', 'strip', 'C3', 1, 10, 5, '2027-03-31', 1, ['metrogyl', 'मेट्रोजिल', 'మెట్రోజిల్']),
  S('Norflox 400', 'Norfloxacin', '400 mg', 'tablet', 'strip', 'C3', 2, 0, 5, '2027-02-28', 1, ['norflox', 'नॉरफ्लॉक्स', 'నార్ఫ్లాక్స్']),
  S('Cifran 500', 'Ciprofloxacin', '500 mg', 'tablet', 'strip', 'C3', 3, 9, 5, '2027-05-31', 1, ['cifran', 'सिफ्रान', 'సిఫ్రాన్']),
  S('Becosules', 'Vitamin B complex + Vitamin C', '—', 'capsule', 'strip', 'D1', 2, 33, 10, '2027-07-31', 0, ['becosules', 'बीकोस्यूल्स', 'బీకోస్యూల్స్']),
  S('Shelcal 500', 'Calcium carbonate + Vitamin D3', '1250 mg + 250 IU', 'tablet', 'strip', 'D1', 1, 40, 10, '2027-09-30', 0, ['shelcal', 'शेलकैल', 'షెల్కాల్']),
  S('Limcee', 'Vitamin C', '500 mg', 'tablet', 'strip', 'D1', 3, 45, 10, 20, 0, ['limcee', 'लिमसी', 'లిమ్సీ']),
  S('Zincovit', 'Multivitamin + Zinc', '—', 'tablet', 'strip', 'D2', 1, 19, 8, '2027-04-30', 0, ['zincovit', 'जिंकोविट', 'జింకోవిట్']),
  S('Neurobion Forte', 'Vitamin B complex', '—', 'tablet', 'strip', 'D2', 2, 2, 10, '2027-03-31', 0, ['neurobion', 'न्यूरोबियन', 'న్యూరోబియాన్']),
  S('Electral ORS', 'Oral rehydration salts', '21.8 g', 'sachet', 'sachet', 'D3', 1, 60, 20, '2027-12-31', 0, ['electral', 'ors', 'इलेक्ट्रॉल', 'ओआरएस', 'ఎలక్ట్రాల్']),
  S('Volini Gel', 'Diclofenac + Methyl salicylate', '30 g', 'gel', 'tube', 'D4', 1, 8, 4, '2027-06-30', 0, ['volini', 'वोलिनी', 'వోలిని']),
  S('Betadine Ointment', 'Povidone-iodine', '5%', 'ointment', 'tube', 'D4', 2, 6, 4, '2027-05-31', 0, ['betadine', 'बीटाडीन', 'బెటాడిన్']),
  S('Soframycin', 'Framycetin', '1%', 'cream', 'tube', 'D4', 3, 1, 4, 15, 0, ['soframycin', 'सोफ्रामाइसिन', 'సోఫ్రామైసిన్']),
  S('Human Mixtard 30/70', 'Insulin human (biphasic)', '40 IU/ml', 'injection', 'vial', 'Fridge', 1, 5, 3, 55, 1, ['mixtard', 'मिक्सटार्ड', 'మిక్స్టార్డ్']),
  S('Huminsulin R', 'Insulin human (regular)', '40 IU/ml', 'injection', 'vial', 'Fridge', 2, 2, 3, '2027-01-31', 1, ['huminsulin', 'ह्यूमिनसुलिन', 'హ్యూమిన్సులిన్']),
  S('Vicks Action 500', 'Paracetamol + Phenylephrine + Caffeine', '500 mg + 10 mg + 30 mg', 'tablet', 'strip', 'Counter drawer', 1, 24, 10, '2027-08-31', 0, ['vicks', 'vicks action', 'विक्स', 'విక్స్']),
];

// Tablets (or capsules) per strip; bottle/tube/vial/sachet items are counted whole (1).
// Stock is stored in these base units so loose tablets can be sold: 41 strips + 10 tablets.
// Typical Indian pack sizes, examples only: check before real use.
export const PACK = {
  'Dolo 650': 15, 'Calpol 650': 15, 'Crocin 650': 15, 'Crocin Advance': 15, 'Azithral 500': 5, 'Azee 500': 5,
  'Augmentin 625 Duo': 10, 'Pan-D': 15, 'Omez 20': 15, 'Rantac 150': 30, 'Aciloc 150': 30, 'Allegra 120': 10,
  'Cetzine 10': 10, 'Montair LC': 10, 'Digene': 15, 'Combiflam': 20, 'Saridon': 10, 'Disprin': 10, 'Dolonex DT': 15,
  'Telma 40': 15, 'Glycomet 500': 10, 'Thyronorm 50': 100, 'Amlong 5': 15, 'Ecosprin 75': 14, 'Atorva 10': 15,
  'Metrogyl 400': 15, 'Norflox 400': 10, 'Cifran 500': 10, 'Becosules': 20, 'Shelcal 500': 15, 'Limcee': 15,
  'Zincovit': 15, 'Neurobion Forte': 30, 'Vicks Action 500': 10,
};
