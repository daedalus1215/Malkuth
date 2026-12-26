# Spec: Era themes — City's arc, Asia's arc and the shared era seam

Charted by the map *[Wayfinder: Era themes for City and Japan/Asia, and the ancient world](https://github.com/daedalus1215/Malkuth/issues/95)*. Every section names the ticket that decided it, and the tickets are kept in the archive outside this repository ([ADR 0002](../adr/0002-malkuth-starts-with-a-fresh-history.md)); a ticket's resolution comment holds the reasoning. Words in **bold** that are capitalised (Theme, Era, Sheet, Town flow, Core feature, Optional feature, Counterpart, Kind, Look, Town, Zone, Ticket, Landmark, Map key, Score, Ambience) are defined in `GLOSSARY.md`.

Status when this spec was written: none of the new eras or the shared helper are built yet; today's City was the single `city` sheet and Japan was a hand-rolled theme. Since then step 1 (the shared era helper and legacy compatibility) landed in PR #104, and step 2 (City · Roman, `city.roman`) is built on its own sheet, with new Roman goldens only. Those two sheets, today's City, and every existing City/Japan golden remain the anchors this spec builds around.

## 1. What is being built

- **Era themes**: a Town-flow **Theme** worn one **Era** at a time. A theme owns an ordered list of eras, and each era is a full **Sheet**. There is no grouping above themes: the model stays **Theme → ordered Eras → Sheets**, and `family` stays the light-panel rule only. An era may be a period, a culture or a place, with its own label and hint or dates (`#96`).
- **City becomes an era theme**: **Roman → Western → Industrial → Modern → Futuristic**. Today's City is the **Modern** era, still the default and the save-compatible anchor sheet `city` (`#97`).
- **Japan becomes Asia**: picker label **Asia**, theme id `asia`, with the Japanese-period backbone **Heian → Sengoku → Edo → Meiji → Shōwa → Modern → Futuristic**. Sengoku and Edo are built; Edo stays the default. Other Asian cultures join later as future eras in the same theme. Legacy `japan` ids and keys stay readable (`#98`).
- **Ancient is a future theme**: **Egypt** (default) → **Babylon**, with **Greece** and **Persia** as future era slots. It is spec'd here but not built in this effort; when built, Egypt goes first (`#99`).
- **One shared era seam**: a reusable helper under `public/themes/` composes ordered sheets through the existing `townTheme(sheet)` seam. Town flow and [ADR 0001](../adr/0001-town-flow-is-the-module-a-sheet-is-the-adapter.md) are unchanged; adding an era is a new sheet plus one line in its theme's list (`#100`).
- **Each new era is a complete sheet**, under Japan's *loosely inspired, not strict* rule: all 15 core features redrawn in the era's idiom, its own settings, counterparts and city-wide look/words/sounds, with new goldens only and existing goldens untouched (`#97`, `#98`, `#99`).

## 2. Architecture: the shared era theme

From *Era themes: the shape* ([#96](https://github.com/daedalus1215/Malkuth/issues/96)) and *Shared era mechanics* ([#100](https://github.com/daedalus1215/Malkuth/issues/100)).

### 2.1 The model

- **Theme → ordered Eras → Sheets.** A theme that has eras exposes an ordered list; switching era puts that era's sheet on through Town flow's existing `wear(sheet)` path, live and with no reload. Town flow never knows eras exist: it sees one sheet at a time, exactly as it does for Japan today.
- **An era may be a period, culture or place.** Each era carries an `id` (ASCII, for keys and sheet ids), a `label` and a hint or dates shown beside it in Options. The word remains **Era**. A theme may override the Options row's wording through `sheetChoice`, though none of the three themes does yet; the row reads *Era*.
- **No new grouping above themes.** Do not add a culture group or “family” of themes. In the code, `family` is already City's light-panel rule (`theme.family`, `data-family`: `city` or `park`), and that is the only thing it means.

### 2.2 The shared helper

- A reusable **era-theme helper** lives in `public/themes/` (e.g. `public/themes/eras.js`) and wraps its sheets through the existing `townTheme(sheet)` seam. Town flow's `townTheme`, `knowSheet`, `wear` and `FEATURES` stay unchanged; hooks only draw and no rule lives in a sheet (ADR 0001).
- An era theme declares its ordered sheets, its default era, its per-era settings schema, and its theme-level extras. The helper owns:
  - the ordered era list and the current era;
  - `?era=` for one visit and the saved era key `malkuth.<theme>.era`;
  - per-era settings lookup, saving and fallback (`malkuth.<theme>.<era>.<key>`);
  - the cached theme object per era, rebuilt when a sheet's settings change, and the theme proxy the world wears (`sheet`, favicon, `sheetLabel` and the rest resolve to the worn era);
  - `eras()`, `era()`, `setEra(id)`, `eraSettings()`, `setEraSetting(key, value)`, with an unknown era id falling back as today (setter returns false; saved/query unknown values use the default);
  - registering every era sheet with Town flow at load (`townTheme`, `knowSheet`, and each sheet's own `addKinds`/counterpart table), so every sheet's looks and built kinds are known whichever era is showing;
  - live re-wearing through `applyTheme`/`retheme` when the era changes.
- **Adding an era** is a new sheet module plus one line in that theme's ordered list, as Japan's era list does today.
- City, Asia and (when built) Ancient use the helper. Single-sheet themes and Park are untouched; each theme still exports one theme object from its module and appears in `public/themes/index.js` as today.

### 2.3 Theme-level and era-level

| Theme-level | Era-level |
|---|---|
| Picker id, label and description | The full sheet: data and all core-feature drawing hooks |
| `family` (light-panel rule) | Favicon and `sheetLabel` |
| Default era | Palette, words, sounds/voices |
| Era-list metadata: ids, labels, hints/dates | The era's own settings (e.g. palette, words, people, police, keep, celebration) |
| Cross-era sound toggles where the theme has them (Asia's Ambience and Tunes; Asia's score selects the worn era's tunes) | The era's score/tunes and which optional features it `keeps` (railway, supply, seasons) |

- The existing Options pattern is kept: the **Era** row shows only with two or more built eras; `sheetChoice` can change its label and aria text; the worn era's own settings sit in their own section with the era's name as legend; theme-level sound settings (e.g. Ambience, Tunes) sit in Sound and apply to every era.
- **Only built eras are listed.** An unbuilt era is not a placeholder in the picker or Options. An unknown or removed saved era falls back to the theme's default. A removed era's sheet id still reads as hidden for old items and looks (§3.4), never rewritten.
- **No new settings** are added unless an era has a genuine either/or; existing settings keep their names, places and defaults.

### 2.4 The complete-sheet standard

From City's arc ([#97](https://github.com/daedalus1215/Malkuth/issues/97)), Japan/Asia's arc ([#98](https://github.com/daedalus1215/Malkuth/issues/98)) and the ancient world ([#99](https://github.com/daedalus1215/Malkuth/issues/99)).

- **Loosely inspired, not strict**: nothing out of its era appears, but scale and placement bend so the agents read clearly.
- **All 15 core features are redrawn** in the era's idiom (the agent's building, what it shows, headquarters, responders, Build menu, town pulse, landmarks, time of day, cues, ways, traffic, river, zoning, suburbs/country, rim — the list in `public/townflow/theme.js`), plus the flag and area features every sheet supplies. Optional features are chosen per sheet through `keeps`: e.g. no railway or electrical supply where the era has none; seasons only where the sheet keeps them.
- A new era is a full sheet: its own agent building and ladder, headquarters, palette and words, cues and voices, catalog and kinds, landmarks, headquarters and map-key wording, traffic/roster, settings, favicon, and counterpart table. Exact art, catalog, landmarks and any era-specific settings are settled as part of that era's build, not in this spec.
- **One town** stays shared across every sheet (§3.4). An era never changes the flow or the shared 10×10 block/cell grid (ADR 0001).

## 3. Shared town, ids, storage and pages

From *Era themes: the shape* ([#96](https://github.com/daedalus1215/Malkuth/issues/96)), *City's arc* ([#97](https://github.com/daedalus1215/Malkuth/issues/97)), *Japan/Asia's arc* ([#98](https://github.com/daedalus1215/Malkuth/issues/98)) and *Shared era mechanics* ([#100](https://github.com/daedalus1215/Malkuth/issues/100)).

### 3.1 Sheet ids and theme aliases

- **Existing sheet ids never change**: `city` is City's Modern anchor; `japan.sengoku` and `japan.edo` stay the two existing Japanese sheets. Built items keep their sheet prefix, looks keep their per-sheet keys, and no saved state is rewritten.
- New sheets use `<theme>.<era>` with ASCII ids: City `city.roman`, `city.western`, `city.industrial`, `city.futuristic` (Modern maps to the anchor sheet `city`); Asia `asia.heian`, `asia.meiji`, `asia.showa`, `asia.modern`, `asia.futuristic` (Sengoku/Edo keep `japan.sengoku`/`japan.edo`); Ancient `ancient.egypt`, `ancient.babylon`, `ancient.greece`, `ancient.persia`.
- **Theme aliases**: the theme id becomes `asia`, with picker label **Asia**. Old `malkuth.theme = 'japan'` and `?theme=japan` are accepted as aliases and resolve to Asia (with its default/worn era); `?theme=japan&era=edo` and `?theme=japan&era=sengoku` keep landing on the same sheets. City's theme id stays `city`; Ancient's is `ancient`.
- **Sheet-id regex and cap**: the `SHEET` regex in `public/townflow/stores.js` and `lib/towns.js` stays as it is (`^[a-z][a-z0-9]{0,15}(?:\.[a-z][a-z0-9]{0,15})?$`: at most one dot, 1–16 lowercase alphanumeric characters per segment). `MAX_SHEETS` in `lib/towns.js` (currently 16) is raised to **64** so the planned arcs, future slots and per-sheet looks fit.

### 3.2 Browser keys and legacy fallbacks

- Era and per-era settings are stored under the theme id: `malkuth.<theme>.era` and `malkuth.<theme>.<era>.<key>`. `?era=` overrides for one visit as `?theme=` does; an unknown value is ignored and the saved/default era is used.
- For Asia, old keys are read as fallbacks and migrated once to `malkuth.asia.*`:
  - `malkuth.theme = 'japan'` → accepted as alias for Asia;
  - `malkuth.japan.era` → fallback for `malkuth.asia.era`;
  - `malkuth.japan.<era>.<key>` (for the two legacy eras) → fallback for `malkuth.asia.<era>.<key>`;
  - `malkuth.japan.ambience` and `malkuth.japan.tunes` → fallbacks for the theme-level `malkuth.asia.*` keys.
  Old keys are left in place after migration so older pages keep working; existing values are never lost. New keys are written under `asia`.
- City's new era keys live under `malkuth.city.*` (`malkuth.city.era`, `malkuth.city.<era>.<key>`); existing `malkuth.city.looks`, `malkuth.city.sites`, `malkuth.city.zones` and `malkuth.city.rules` stores are untouched and do not collide with era ids. If no `malkuth.city.era` is saved, the default is `modern` (the `city` anchor sheet).

### 3.3 Page attributes, palettes and favicon

- `data-theme` stays the **theme id**: `city`, `asia`, `ancient`, `park` — never `japan`, since the alias resolves before dressing.
- `data-family` stays **only** the light-panel rule: `city` for City, Asia and Ancient; `park` for Park. It never names a culture grouping.
- `data-sheet` is the **worn sheet id**: `city`, `japan.edo`, `asia.meiji`, `ancient.egypt`, etc.
- Per-era panel palettes, chrome and era-specific CSS target `data-sheet`; theme-wide fallbacks target `data-theme`. The favicon and `sheetLabel` follow the era; the Map key title reads e.g. `Asia · Edo` when the sheet's label differs from the theme label.

### 3.4 One town across many sheets

- **Shared**: one town dressed by every Town-flow sheet — sites, zones, tickets, landmarks, slots, rally points and built items. Switching era wears the whole sheet live with no reload; an agent's building redraws at the same point on the new era's ladder from the same tokens.
- **Looks are per sheet**: City's anchor look store remains `towns.looks`; every other sheet's looks (including City's new eras) go in `towns.sheetLooks[sheet]`. Looks never translate between sheets.
- **Kinds keep their sheet prefix**: bare kinds remain City anchor (`city`) items; items built under new City eras are `city.roman:…` etc.; Asia legacy items keep `japan.edo:…`/`japan.sengoku:…`; new Asia and Ancient items use `asia.<era>:…` / `ancient.<era>:…`. A kind whose sheet has no counterpart on the showing sheet is *kept, not drawn*: it still takes its ground and tickets, keeps its own name with the note (`… · not drawn in <sheet label>`), and can be taken down from a list.
- **Counterparts** always route through the `city` anchor (Modern), each sheet mapping its kinds to City's anchor kinds; direct pair overrides (`direct`) are used only where a pair needs one. City-era to City-era items go via the anchor the same way. An item's price, size and ground follow the same rules across sheets; a removed or unbuilt era's sheet id still reads as hidden, never rewritten.
- **Per-sheet `keeps`** decide optional features (railway, supply, seasons) for each era; a dropped feature's items stay hidden as above.
- **Era switches live**: responders, vehicles, caches and scored music follow `wear(sheet)`/`applyTheme` as Japan does today; existing music stops and the new era's score starts. Theme-level sound toggles (Asia's Ambience/Tunes) survive the switch.

## 4. City's arc

From *City's arc* ([#97](https://github.com/daedalus1215/Malkuth/issues/97)).

**Theme**: id `city`, label **City**, `family: 'city'`, default era **Modern**, anchor sheet `city`. Today's City becomes the Modern era in name only: its sheet id, data, output, goldens, `towns.looks` and `malkuth.theme = 'city'` stay as they are.

| Era | id | Sheet id | Hint | Status |
|---|---|---|---|---|
| **Roman** | `roman` | `city.roman` | antiquity | built (first new era; docs/grills/city-roman.md) |
| **Western** | `western` | `city.western` | frontier | future |
| **Industrial** | `industrial` | `city.industrial` | steam and steel | future |
| **Modern** | `modern` | `city` (anchor) | today | built today |
| **Futuristic** | `futuristic` | `city.futuristic` | far ahead | future |

- **Western** is a frontier / old-west town (wooden buildings, dirt streets, wagons), distinct from Industrial; the label stays **Western**.
- City's arc starts at Roman: nothing before it. Egypt and Babylon are not City eras; they belong to the Ancient theme (§6).
- **Roman** is built first after the shared mechanism: earliest in the arc and visually farthest from today's City, proving each era is a real full sheet and not a reskin. It is held to the complete-sheet standard (§2.4), with new goldens only and existing City/Japan goldens untouched.
- Concrete art, catalog, landmarks, words and any era-specific settings for Roman, Western, Industrial and Futuristic are settled as each era is built, under §2.4's standard. No era's content is invented in this spec.

## 5. Asia's arc

From *Japan/Asia's arc* ([#98](https://github.com/daedalus1215/Malkuth/issues/98)) and *The ancient world* ([#99](https://github.com/daedalus1215/Malkuth/issues/99)).

**Theme**: id `asia`, label **Asia**, `family: 'city'`, default era **Edo**. The old theme id `japan` is accepted as an alias (§3.1–§3.2). Existing sheets `japan.sengoku` and `japan.edo` and their output stay unchanged as the first two built eras.

| Era | id | Sheet id | Hint/dates | Status |
|---|---|---|---|---|
| **Heian** | `heian` | `asia.heian` | 794–1185 | future |
| **Sengoku** | `sengoku` | `japan.sengoku` (legacy) | 1576–1615 | built |
| **Edo** | `edo` | `japan.edo` (legacy) | 1603–1868 | built; default |
| **Meiji** | `meiji` | `asia.meiji` | 1868–1912 | built (first new Asia era; docs/grills/asia-meiji.md) |
| **Shōwa** | `showa` | `asia.showa` | 1926–1989 | future |
| **Modern** | `modern` | `asia.modern` | today | future |
| **Futuristic** | `futuristic` | `asia.futuristic` | far ahead | future |

- **Other Asian cultures** join later as future **Eras** (sheets), not new themes. Each gets its own place/period label and hint, ordered by rough period, and is not built in the first arc. Examples: `Tang China · 618–907` (`asia.tang`), `Joseon Korea · 1392–1897` (`asia.joseon`), `Mughal India · 1526–1857` (`asia.mughal`). Each is its own culture sheet with its own words, settings, palette and drawing, sharing the one town state.
- The Options row for Asia keeps the word **Era**.
- **Meiji** is built first after the shared mechanism: it follows directly from Edo and introduces the industrial step analogous to City's Industrial. It is held to the complete-sheet standard (§2.4), with new goldens only and existing Japan goldens untouched.
- Existing Asia-era settings and sounds stay as they are for Sengoku and Edo; their legacy keys are read through the alias/fallback rules (§3.2). Concrete content for Heian, Meiji, Shōwa, Modern, Futuristic and future culture eras is settled as each is built, under §2.4's standard.

## 6. The Ancient theme (future)

From *The ancient world* ([#99](https://github.com/daedalus1215/Malkuth/issues/99)).

**Theme**: id `ancient`, label **Ancient**, `family: 'city'`, default era **Egypt**. It is spec'd as a future theme and is not built in this effort; it uses the same shared helper and complete-sheet standard.

| Era | id | Sheet id | Hint | Status |
|---|---|---|---|---|
| **Egypt** | `egypt` | `ancient.egypt` | the gift of the Nile | default; future |
| **Babylon** | `babylon` | `ancient.babylon` | the land between the rivers | future |
| **Greece** | `greece` | `ancient.greece` | settled with its build | future slot |
| **Persia** | `persia` | `ancient.persia` | settled with its build | future slot |

- Egypt and Babylon are the first built eras when the theme is built; Greece and Persia are future slots after Babylon. All other ancient cultures (Indus, Shang/Zhou, Aksum, Mesoamerica, etc.) are held out for now.
- Each ancient era is a distinct culture sheet with its own words, settings, palette and drawing — not one town's phases — sharing the one town state as every Town-flow sheet does.
- Under ADR 0001 every era supplies all 15 core features in its own idiom, with optional `keeps` chosen per sheet (no railway, no electrical supply). No special-case architecture is added; City's car-centric pieces are not carried into these sheets. Exact art and scale are settled with each era's build.
- When Ancient is built, **Egypt** goes first on the complete-sheet standard; nothing Ancient is built in the first build effort.

## 7. Options and settings

From *Shared era mechanics* ([#100](https://github.com/daedalus1215/Malkuth/issues/100)).

**The Era row** sits under Theme for any theme with two or more built eras; its label is `sheetChoice.label` (default **Era**) and its aria text is `sheetChoice.aria` (default the era description). Each choice shows `label · hint/dates`. The worn era's own settings render in a section titled with the era's label. Only built eras are listed; hidden themes/eras are not placeholders in the picker.

| Setting | Where | Values | Default | Kept |
|---|---|---|---|---|
| **Theme** | Picker (existing), Options | City, Asia, Park (Ancient when built) | City | `malkuth.theme`, `?theme=`; legacy `japan` alias → `asia` |
| **Era** | Options, Game section, under Theme (existing row) | built eras of the showing theme, in arc order | City: Modern; Asia: Edo; Ancient: Egypt | `malkuth.<theme>.era`, `?era=`; Asia falls back to `malkuth.japan.era` once and migrates to `malkuth.asia.era` |
| **Era's own settings** | Options, section legend = era label | each sheet's settings (e.g. palette, words, people, police, keep, celebration) | as the sheet says | `malkuth.<theme>.<era>.<key>`; legacy `malkuth.japan.<era>.<key>` fallback for Sengoku/Edo then `malkuth.asia.*` |
| **Asia Ambience / Tunes** | Options, Sound (existing Japan settings) | unchanged | unchanged | `malkuth.asia.ambience`, `malkuth.asia.tunes`; legacy `malkuth.japan.*` fallback then migrated |

- Unknown/removed saved era values fall back to the theme's default; `?era=` with an unknown value is ignored. Era switches wear the new sheet live with no reload.
- No new global settings or new era settings are introduced by this spec; where an era has a genuine either/or, its sheet's settings follow the existing per-era pattern.

## 8. Words and glossary changes

From the map's Decisions so far and #96–#100.

- **Picker and era labels**: picker shows **City**, **Asia**, **Park** (and **Ancient** when built). Era labels and hints/dates are those in §4–§6; the Options row label stays **Era** for all three. Legacy theme id `japan` is only an alias, never a picker label.
- **No new domain term**: **Theme**, **Era** and **Sheet** carry the model; an era may be a period, culture or place. `family` is not a domain grouping — it stays the code's light-panel rule.
- **`GLOSSARY.md` updates made with this spec**:
  - **Theme**: lists City, Asia, Ancient and Park.
  - **Asia**: replaces the old **Japan** entry — a Town-flow theme in the Field guide style, its towns drawn as a place and period of Asia at a time, one era per sheet; loosely inspired, never strict. _Avoid_: Japan (the old name), Asian City, Orient.
  - **Ancient**: a future Town-flow theme drawn as an ancient culture at a time, one era per sheet (Egypt, Babylon; Greece and Persia later). _Avoid_: antiquity, classical world.
  - **Era**, **Sheet**, **Town flow**, **Ticket**, **Score**, **Town**, **Landmark**, **Kind**, **Zone**, **Yard piece**, **Figure**, **Field guide**: wording generalised from Japan to Asia (and Ancient where the art style is named); the old `Japan` entry is removed. Other entries that mention City or Japan stay accurate with the new theme name where they name Asia's eras.
- **Legacy words**: `Japan` remains in old specs and legacy ids/keys (`japan.edo`, `japan.sengoku`, `malkuth.japan.*`, `?theme=japan`, built-item prefixes) for compatibility; the UI and current specs use Asia.

## 9. Tests and goldens

From *Shared era mechanics* ([#100](https://github.com/daedalus1215/Malkuth/issues/100)), *City's arc* ([#97](https://github.com/daedalus1215/Malkuth/issues/97)) and *Japan/Asia's arc* ([#98](https://github.com/daedalus1215/Malkuth/issues/98)).

- **Unit tests**:
  - the era helper: ordered era list, default, `setEra` unknown returns false, `?era=` override, saved/unknown fallback, per-era settings fallback and cache invalidation, theme-level extras;
  - legacy alias and migration: `?theme=japan`/`malkuth.theme = 'japan'` resolve to Asia; `?theme=japan&era=edo|sengoku` land on the legacy sheets; old `malkuth.japan.era`, per-era and theme-level keys are read and migrated once; new writes go to `malkuth.asia.*`;
  - ids and stores: legacy sheet ids and item-kind prefixes remain valid; new `city.<era>`, `asia.<era>`, `ancient.<era>` ids pass `SHEET`; `MAX_SHEETS` raised; City anchor looks stay in `towns.looks`, every other sheet's in `towns.sheetLooks`; hidden kept-not-drawn items across many sheets;
  - counterparts across eras route through the `city` anchor with direct overrides only where set;
  - Options Era row, `sheetChoice` label/aria, hidden with fewer than two eras, worn era's settings section;
  - contract checks for every theme and every built era sheet (the full theme contract in `test/themes.test.js` still covers every `THEMES` entry; new tests cover each sheet through `townTheme`/era selection).
- **Goldens and cue logs**: existing City and Japan golden shots and cue logs stay untouched and must pass unchanged (the existing `?theme=japan&era=…` golden queries keep working through the alias). New eras get **new** shots/cue logs only; no existing golden is re-baselined. Run `npm test` and `npm run golden`; golden runs use the scratch stub, never the live server.

## 10. Build order

Each step leaves the app working. From the arcs' first-slice decisions ([#97](https://github.com/daedalus1215/Malkuth/issues/97), [#98](https://github.com/daedalus1215/Malkuth/issues/98)) and the shared mechanics ([#100](https://github.com/daedalus1215/Malkuth/issues/100)).

1. **The shared era helper and legacy compatibility.** Move the hand-rolled era selection/settings/caching out of `public/themes/japan.js` into the shared helper; make City and Asia era themes on it; keep `japan` alias and keys; raise `MAX_SHEETS`; add the helper/alias/store tests; prove existing City, Japan and cue-log goldens are unchanged.
2. **City — Roman.** First new sheet, complete-sheet standard, its own settings/counterparts/palette/words/sounds, new goldens only.
3. **Asia — Meiji.** First new Asia sheet, complete-sheet standard, following from Edo, new goldens only.
4. **The rest of the arcs.** City's Western, Industrial and Futuristic; Asia's Heian, Shōwa, Modern and Futuristic, then future Asian culture eras — each its own sheet and slice under the complete-sheet standard. Order among the remaining eras is a build-order choice; each addition stays a new sheet plus a line.
5. **Ancient (future, not in this effort).** When taken up: Egypt first, then Babylon; Greece and Persia as later slots. Same helper, same standard, no special-case architecture.

## 11. Held back and out of scope

From the map's **Out of scope** ([#95](https://github.com/daedalus1215/Malkuth/issues/95)) and the decisions above.

- Reviving Warcraft Town or its fantasy races (retired in #93; the shared 3D renderer in `public/solid/` stays for Asia's modelled people).
- Changing the shared 10×10 block or cell grid for one sheet only (ADR 0001).
- Rewriting saved items, sites, zones or looks: existing sheet ids, item kinds and old browser keys stay readable.
- Park gaining eras; Park and Park flow are untouched.
- Panel quality-of-life paper cuts (#19 docking glide, #17 group discoverability, and others) — separate work.
- Building the Ancient theme or any ancient era in this effort; Egypt/Babylon are not City eras.
- Unbuilt eras or future themes appearing as placeholders; other Asian cultures beyond named future slots, and ancient cultures other than Egypt, Babylon, Greece and Persia, are held out.
- A new grouping above themes or a culture “family” concept; `family` remains the light-panel rule only.
- A new ADR: this extends ADR 0001 without changing it.
- New settings beyond genuine per-era either/or; no new era-only surfaces.

## 12. Reconciliations made while writing this spec

- **`docs/specs/japan-theme.md` is now the as-built spec for Asia's first two sheets.** Its theme label/id, `malkuth.japan.*` keys and hand-rolled era mechanism are the starting point this spec generalises; `japan.sengoku` and `japan.edo` remain the same sheets under the Asia theme through the alias and legacy ids. A note is added at the top of that spec pointing here; its detailed descriptions of Sengoku and Edo still stand.
- **Japan is renamed Asia, but its legacy ids are not rewritten.** `japan.edo`, `japan.sengoku`, item-kind prefixes, old browser keys and `?theme=japan` remain valid; new eras use `asia.<era>`, and `GLOSSARY.md` uses Asia (with Ancient added as a future theme). Old specs may still say Japan historically.
- **An era is broader than a period.** The old **Era** entry said “Which period Japan is drawn in”; #96 settles that an era may be a period, culture or place. The glossary keeps *period* as a word to avoid when meaning the domain term **Era**, while allowing an era's label to name a period, culture or place.
- **`family` is already taken.** The code's `family` is City's light-panel rule (`data-family`), not a culture grouping; the map's earlier working phrase “culture families” is not used in the model.
- **`MAX_SHEETS` was too small for the arcs.** The existing cap of 16 sheet-look entries in `lib/towns.js` would run out once City and Asia eras and Ancient slots are built; it is raised to 64, while the `SHEET` regex already accepts every settled sheet id.
- **City's anchor is `city`, not `city.modern`.** The Modern era id maps to the existing anchor sheet so today's City state, looks (`towns.looks`) and goldens need no migration; new City eras use `city.<era>` and `sheetLooks`.
- **Existing golden queries stay valid.** `?theme=japan&era=edo`/`sengoku` keep landing on the same sheets through the alias, so existing Japan golden shots and cue logs need no rewrite or re-baseline.
- **No new ADR and no placeholder builds.** The map's #100 decisions extend ADR 0001 and keep Town flow unchanged; this spec is docs only, with no implementation code or new goldens in this ticket.
