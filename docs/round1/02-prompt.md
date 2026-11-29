# Round 1 · Activity 2 · Prompt

Final draft of the prompt we submitted in Round 1 for an AI app builder (it passed the quality check). This repo is the prototype built from it.

Build a working web app prototype called **DawaKhoj**: a voice-first stock and rack locator for small Indian pharmacies. Staff speak a question or stock update in Hindi, English, Telugu or a mix, and the app answers aloud and on screen with the medicine's rack, quantity and expiry.

**Users and devices**
- Pharmacist and helpers behind a busy counter, hands full, many not comfortable typing English.
- One installable PWA with two layouts at the same URL: a **phone view** for voice and a **desktop view** for the full inventory, sharing live data.

**Phone view (voice screen)**
- A large hold-to-talk mic button; tap-to-start also works, auto-stopping after 1.5 s of silence.
- Language selector: Hindi (hi-IN), Telugu (te-IN), English (en-IN). Default Hindi.
- Show the live transcript, then an answer card, and speak the answer aloud in the same language.
- Both views have a typed text box that uses the same pipeline; show a notice if SpeechRecognition is missing (many desktops have no mic).

**Desktop view (inventory screen)**
- Searchable, sortable table: brand, salt + strength, rack, shelf, quantity (strips), nearest expiry, Rx-only flag.
- A rack map (A1–D6, "Fridge", "Counter drawer"); clicking a rack lists its items, and the last queried rack is highlighted.
- Panels: "Expiring in 60 days" and "Low stock (below reorder level)".
- CSV import and export of items. Add/edit item form.

**Voice pipeline**
1. Speech-to-text: use the browser Web Speech API (SpeechRecognition) with the selected language code. Wrap it in one swappable function.
2. Understanding: first apply keyword rules in Latin, Devanagari and Telugu script (phone speech arrives in native script; kahan / कहां / ఎక్కడ / where = find; hai kya / है क्या / ఉందా = stock_check; rakha / रखा / పెట్టాను / kept = put_away; shift = move; expire = list_expiring; kam / takkuva / low = list_low_stock). Only if they return `unknown`, ask an LLM (e.g. a small open model like Gemma 3 4B) for strict JSON: `{intent, item_text, quantity, unit, rack, shelf, language}`, where intent is one of `find`, `stock_check`, `put_away`, `move`, `list_expiring`, `list_low_stock`, `unknown`.
3. Matching: resolve item_text to an item with fuzzy and phonetic matching over brand names and aliases (e.g. "dolo six fifty", "डोलो"). If two are close, ask ("Crocin Advance or Crocin 650?") instead of guessing.
4. Action: code reads and writes all quantities, locations and dates in the database. The LLM never calculates or invents stock numbers.
5. Reply: speak via browser speechSynthesis in the chosen language and show it on the card.

**Behaviour by intent (examples)**
- find: "Dolo 650 kahan hai?" → "Dolo 650: rack B3, shelf 2, 42 strips, nearest expiry March 2027."
- stock_check: "Azithral hai kya?" → if quantity is 0: "Azithral 500 is out of stock. Same salt: Azee 500 in rack C1. Please check before substituting."
- put_away: "Crocin Advance 20 strip rack C2 mein rakha" → read back "Add 20 strips of Crocin Advance to rack C2?" and save only after "haan / avunu / yes" or a tap on Confirm. "Nahi / vaddu / cancel" discards it.
- move: "Pan-D ko A1 se D4 shift kiya" → read back, then update the rack.
- list_expiring / list_low_stock: speak the top 5 and show the full list.
- unknown: say "Didn't catch that" and change nothing.
- Every change is logged; "galat hai / undo" reads back the last change and reverts it after confirmation.

**Safety rules (must follow)**
- Never recommend or perform a substitution; show same-salt alternatives only as information, with "please check before substituting".
- Show an "Rx only" badge on prescription medicines.
- Never change stock without a spoken or tapped confirmation.

**Seed data**
Create about 40 common Indian pharmacy items across racks, with salt, strength, quantity, reorder level and expiry (some expiring within 60 days, some at zero stock). Include: Dolo 650 and Calpol 650 (paracetamol 650 mg), Crocin Advance, Crocin 650 (zero stock), Azithral 500 (zero stock) and Azee 500 (azithromycin, Rx), Augmentin 625 Duo (Rx), Pan-D, Allegra 120, Shelcal 500, Telma 40 (Rx), Glycomet 500 (Rx). Add Hindi and Telugu script aliases.

**Tech and style**
- React + Tailwind; a simple database (e.g. Supabase) with real-time sync between views. Single shop, email login.
- Big touch targets, high contrast, large rack codes and numbers; works in Chrome on mid-range Android.

**Done when**
1. Saying "Dolo 650 kahan hai?" on the phone speaks the rack, shelf, quantity and expiry within about 3 seconds.
2. A spoken put-away, once confirmed, changes the quantity and highlights the rack on the open desktop view without a refresh.
3. A Telugu query ("Dolo 650 ekkada undi?") works the same way.
4. An out-of-stock query shows same-salt info with the safety line, never a substitution.

