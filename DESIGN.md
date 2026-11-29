# DawaKhoj design

**World: the shelf tag.** The answer looks like the printed tag the helper is about to look for on the rack: white tag stock, an ink-black condensed rack code, a colored band on top. Chosen for counter staff in bright shop light with their hands full; the owner's desktop uses the same tags at small size.

## Surfaces
- **Phone (Operate):** language switch on top, the answer tag in the middle, one large mic button in the thumb zone (pattern from Google Assistant and Vyapar: one obvious primary action at the bottom). Typing is a secondary link. Before the first question, three tappable example questions in the chosen language.
- **Desktop (Operate):** inventory on the left (rack map as four shelves A–D plus Fridge and Counter drawer, expiry and reorder lists, stock table), the same voice panel on the right.

## Tokens (`src/index.css`)
| Token | Hex | Use |
|---|---|---|
| ground | `#e6ece9` | page, pale shelving |
| tag | `#ffffff` | cards, tags, inputs |
| ink / ink-2 | `#0e1f18` / `#3c4f46` | text, secondary text |
| line | `#c3cec8` | borders |
| chem | `#00754a` | primary action, "in stock" band, focus ring |
| mark | `#ffd43b` | the rack last asked about (highlighter) |
| amber | `#8f4c00` on `#fff1d1` | expiry soon, same-salt info |
| out | `#b3261e` on `#fde9e7` | out of stock, listening, errors, Rx |

## Type
Archivo (variable, self-hosted via Fontsource) for everything; rack codes use `.tag-code` (width 62%, weight 800, tabular numerals). Noto Sans Devanagari and Noto Sans Telugu are fallbacks for Hindi and Telugu, so the scripts render the same on every phone.

## States (phone)
Idle (green mic, "Speak") · Listening (red, moving bars, "Tap to stop") · Checking (spinner) · Answer tag · Confirm (two large buttons, "Nothing is saved until you say or tap yes") · Which one? (two large options) · Errors as a red note that says what to do.

## Motion
One authored moment: the asked-about rack fills with highlighter yellow (600 ms). The listening bars move only while recording. Both stop under `prefers-reduced-motion`.

## Avoided on purpose
Gradients as decoration, glass, emoji icons (Lucide line icons instead), eyebrow labels, identical card grids, a dark theme (glare in bright shops).
