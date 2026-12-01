# DawaKhoj

Voice-first stock and rack locator for small Indian pharmacies. Staff ask "Dolo 650 kahan hai?" (Hindi, Telugu, English or a mix) and get the rack, shelf, quantity and expiry, spoken and on screen.

- **Demo video:** https://youtu.be/Vhz5gnFIoN8
- **Pitch deck:** [docs/DawaKhoj_pitch_deck.pdf](docs/DawaKhoj_pitch_deck.pdf)

One web app, two layouts from the same URL:

- **Languages:** "Reply in" sets the screen and spoken answer (हिंदी / తెలుగు / English). "I speak" is separate: with a Sarvam key it detects Hindi, Telugu or English by itself, so you can speak Telugu and read English. Without a key the browser needs one language, which defaults to the reply language.
- **Phone (voice):** reply-language switch, the answer shown like a shelf tag with a huge rack code, and one big mic button at the bottom (hold, or tap once; it stops 1.5 s after you go quiet). Example questions to tap before the first one, a typed box as a backup, large Yes / No buttons for anything that changes stock.
- **Desktop (inventory):** rack map A1–D6 + Fridge + Counter drawer (the rack of the last question lights up), "Expiring in 60 days" and "Below reorder level" lists, searchable and sortable stock table, add/edit form, CSV import/export, and the same voice panel on the right.

Both views update live. Screens of 1024 px and wider show inventory and voice side by side; phones get Ask / Stock tabs. Design notes: [DESIGN.md](DESIGN.md).

## Quick start (one command)

Needs Docker. No `.env` and no keys are required.

```powershell
docker compose up
```

Open http://localhost:3001 and log in with any email and PIN `1234` (the login screen shows this in demo mode). Stock is kept in the `dawakhoj-data` Docker volume; `docker compose down -v` resets it to the 43 seed items.

To configure it, copy `.env.example` to `.env` and fill in what you need; Compose loads it automatically if it exists.

## Run without Docker

Needs Node 22.13 or newer (uses the built-in `node:sqlite`).

```powershell
npm install
npm run dev
```

Open http://localhost:3001. The database (`data/dawakhoj.db`) is created and seeded on first start. Delete the `data` folder to reset.

Production build: `npm run build`, then `npm start` (set `NODE_ENV=production`).

Tests (keyword pipeline, the 4 "Done when" checks, undo, ambiguity):

```powershell
npm test
```

## Environment variables

Copy `.env.example` to `.env` (loaded automatically by `npm run dev` / `npm start`). All are server-side only.

| Variable | Default | Purpose |
|---|---|---|
| `SARVAM_API_KEY` | unset | Optional. Turns on Sarvam AI: Saaras v4 speech-to-text, Bulbul v4 Flash voice replies, and the Sarvam-105B LLM as a backup when the keyword rules don't understand. Unset = browser speech + keyword rules, and the app shows "Sarvam key not set, using browser speech". Get a key at dashboard.sarvam.ai (₹100 free credit on signup). |
| `SHOP_PIN` | `1234` | Shop PIN for login. Change it. |
| `SHOP_EMAILS` | unset | Optional comma-separated list of allowed emails. Unset = any email with the PIN. |
| `SESSION_SECRET` | dev: fixed, prod: random | Signs login tokens. Set it in production so logins survive restarts. |
| `PORT` | `3001` | |
| `DB_PATH` | `data/dawakhoj.db` | SQLite file. |

## How a voice query works

1. **Speech-to-text** (`src/speech.js`, `server/sarvam.js`): with `SARVAM_API_KEY`, the phone records a short clip (stops 1.5 s after you go quiet), the server sends it to Sarvam `saaras:v4` in `translit` mode, so Hindi and Telugu come back in Latin script ("dolo 650 kahaan hai"). Without the key: the browser's Web Speech API in the chosen language (`hi-IN`, `te-IN`, `en-IN`).
2. **Understanding** (`server/nlu.js`) turns the transcript into `{intent, item_text, quantity, unit, rack, shelf, language}`.
   - **First: keyword rules**, no API key needed (romanized, Devanagari and Telugu-script keywords): kahan / ekkada / where = find, hai kya / undha = stock_check, rakha / pettanu = put_away, shift = move, expire = list_expiring, kam / takkuva / low = list_low_stock. All 4 "Done when" checks pass on this path, tested on an Android phone in Hindi, Telugu and English.
   - **Backup: Sarvam LLM.** Only when the keyword rules return `unknown` and `SARVAM_API_KEY` is set, `sarvam-105b` returns the same JSON (json_schema, reasoning off, 4 s timeout). Its rack, quantity and shelf are validated by code; on any error the keyword result stands.
3. **Matching:** fuzzy + phonetic matching over brand names and Hindi/Telugu-script aliases. If two items score close, it asks ("Crocin Advance or Crocin 650?") and shows buttons.
4. **Action** (`server/voice.js`): code reads and writes every quantity, rack and date. The LLM never sees or computes stock numbers.
5. **Reply** (`server/replies.js`): templates in Hindi, Telugu and English, spoken by Sarvam `bulbul:v4-flash` (voices `ritu_hi_medical`, `kavitha_te_conversation`, `ritu_en_medical`), or the browser's `speechSynthesis` without the key or on any error.

Safety rules in the code:

- Stock never changes without confirmation: put-away, sale, move and undo are read back and saved only after "haan / avunu / yes" or a tap on Confirm. "nahi / vaddu / cancel" discards.
- Out of stock: same-salt items are shown as information only, always with "Please check before substituting". There is no substitute action anywhere.
- "Rx only" badge on prescription items.
- Sales: "Dolo 650 ki 5 goli di", "2 strips ichanu", "sold 5 tablets of Dolo 650" → "Remove 5 tablets…? 41 strips + 10 tablets will be left" → yes. A sale larger than the stock is refused.
- Stock is counted in tablets (or capsules). Each item has a pack size (tablets per strip; 1 for bottles, tubes, vials). Screens and replies show "41 strips + 10 tablets". "goli / tablet / maatra" counts single tablets; "strip / patta" or no unit counts whole strips. The seed pack sizes are typical examples, check them for real use. Older databases are converted once on start (strips × pack); changes logged before that are not undoable.
- Every change is logged (`changes` table); "galat hai / undo" reverts the last one (after confirmation).

## Docker without Compose

```powershell
docker build -t dawakhoj .
docker run -p 3001:3001 -v dawakhoj-data:/data --env-file .env dawakhoj
```

Any host that runs a Dockerfile (Render, Railway, Fly.io, Cloud Run) gives you an HTTPS link. Keep `/data` on a persistent volume, or the stock resets on redeploy.

## Test voice on your Android phone

Chrome on Android only allows the microphone on HTTPS, so expose your laptop over an HTTPS tunnel:

1. Install cloudflared once:
   ```powershell
   winget install --id Cloudflare.cloudflared
   ```
2. Start the app (`docker compose up` or `npm run dev`), then in a second terminal:
   ```powershell
   cloudflared tunnel --url http://localhost:3001
   ```
3. It prints a `https://<random>.trycloudflare.com` link. Open it in **Chrome** on the phone, log in, allow the microphone.
4. Keep the desktop view open on the laptop at http://localhost:3001 to watch the rack highlight and stock change live.

Things to try on the phone:

- Hindi: "Dolo 650 kahan hai?" → rack B3, shelf 2, 42 strips, March 2027.
- Telugu: "Dolo 650 ekkada undi?"
- Put-away: "Crocin Advance 20 strip rack C2 mein rakha" → "haan" → desktop shows 50 strips and highlights C2.
- Sale: "Dolo 650 ki 5 goli di" → "haan" → desktop shows 41 strips + 10 tablets.
- Out of stock: "Azithral hai kya?" → Azee 500 shown as same-salt info with the safety line.
- "Pan-D ko A1 se D4 shift kiya", "kya expire hone wala hai", "low stock", "galat hai".

Desktop browsers: Opera / Opera GX speech recognition is unreliable and Firefox has none; the app shows a notice and the typed box does everything. Speech output in Telugu depends on the voices installed on the device.

## Notes

- Brand names, salts and Rx flags in `server/seed.js` are examples for the prototype. Check them before any real use.
- One expiry per item (the nearest). Batch-level expiry is not modelled.
- No service worker: the app is installable from Chrome via the manifest, but does not work offline.
