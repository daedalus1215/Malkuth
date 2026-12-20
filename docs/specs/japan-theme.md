# Spec: Japan, a Town-flow theme with two eras (Edo and Sengoku)

> **Era themes note (#95, #101):** This is the as-built spec for Japan's first two eras, which now live under the **Asia** theme (`asia`) as settled in [`docs/specs/eras.md`](eras.md). The sheets `japan.sengoku` and `japan.edo`, their legacy ids and keys stay readable; the hand-rolled era mechanism described here is superseded by the shared era helper. Sengoku and Edo's drawings, words and sounds stand as written.

Charted by the map *Wayfinder: Japan theme (Sengoku and Edo) on Town flow*. Every section names the ticket that decided it, and the tickets are kept in the archive outside this repository ([ADR 0002](../adr/0002-malkuth-starts-with-a-fresh-history.md)); a ticket's resolution comment holds the reasoning. Words in **bold** that are capitalised (Theme, Sheet, Town flow, Core feature, Counterpart, Landmark, Ladder, Look, Kind, Crown, Responder, Ambience, Era, Ticket) are defined in `GLOSSARY.md`.

## 1. What is being built

**Japan** is a new theme beside City in the picker. It runs **Town flow** in City's art style (Field guide). It has an **Era** setting with two eras built, **Edo** (the default) and **Sengoku**. Each era is a **sheet**: a full set of choices for the agent's building, headquarters, palette, words, sounds, Build menu, landmarks and optional features. Shōwa and Modern are left room for but not built.

**City does not change**, by sight or by sound. To get there, City is first moved onto a shared Town-flow module (§2). That work settles Town flow's shared rules for every theme, and the races follow the same pattern later. Park keeps its own Park flow.

**Loosely inspired, not strict.** Nothing from outside the era appears (no cars, wires or rails), but scale and placement bend so the agents read clearly.

## 2. Architecture: Town flow is the module, a sheet is the adapter

Decided in *Town flow: where the shared code ends and a theme begins*. Recorded as [ADR 0001](../adr/0001-town-flow-is-the-module-a-sheet-is-the-adapter.md).

### 2.1 The seam
- The app talks only to Town flow, and Town flow talks to the sheet that is showing. The single-theme `find` in `app.js` (:318-322) goes away.
- Japan is **one theme** with a sheet per era. Sheet ids, used as `builtIn` and server keys, are `city`, `japan.edo` and `japan.sengoku`. Town flow never knows eras exist: the Era setting just picks which sheet Japan hands over.
- Switching sheet or theme is one `wear(sheet)` call that drops every cache and rebuilds. Sheets hold no module-level state, and what they remember lives in a per-wear context the flow hands them.

### 2.2 What a sheet hands Town flow
- **Data:** agent kinds and crowns (with look weights), the growth ladder in tokens, palette and night look, words (`copy`), voices keyed by the flow's cue names, ambience list, Build catalog and prices, the landmarks ladder and its places, the counterpart table, favicon, panel palette, the sheet's own settings, and `keeps: { railway, supply, seasons }`.
- **Drawing hooks, one per core feature:** the agent's building and what it shows; the headquarters; each responder and vehicle; the ground, ways, river, bridges, suburbs, decor and lamps; the landmarks and their celebration; and the rim.
- **`terrainWhy`:** the sheet's land rule for the shared site check.
- **`hear(pulse)`:** one neutral pulse each frame (busy and done counts, state changes, landmark crossings). Every reaction lives in the sheet.
- **Hooks only draw and return nothing.** Any rule found inside a draw call moves to the flow. The known case is boats advancing inside their draw call.

### 2.3 What Town flow owns
- Placement on the lot (skyline.js :28-143), growth maths, Change look and Change crown, rested sessions.
- The shared site check, landmark timing (`TIERS`, `earned`, `watch`) and the town pulse.
- Time of day (`hourNow`, `darkAt`), the cue queue and `heardAt`. The night tint and sky become sheet or palette inputs, replacing City's constants.
- The rules halves of the river, rail, country and power, and zoning's mechanism. If a sheet keeps the supply network, it supplies only nouns and drawing; the union-find stays in the flow.
- **Traffic:** lanes, stops, vehicle counts for the number of agents at work, the rush, night lights, responders driving in. The sheet supplies a roster: kind, speed, ways used, whether it's lit at night, and how it's drawn.
- **People on foot** (*City: people walking the pavements, footpaths and square*, `townflow/walks.js`): the paths are the flow's, the same for every sheet: each block's pavement, the zebras between neighbouring blocks, and the park's footpaths and square. They never use the country lanes, and cross streets only by the junctions. How many follows the cars' rule over the roster walker's own `quiet`, `perBusy`, `most` and `perCells`, with a third as many after dark and a handful from 1:00 to 5:00. Walkers are an optional roster entry: a sheet without a `walker` has nobody walking, waiting or coming out of a stadium.
  - **How they cross** is the sheet's choice of the flow's two rules (the walker's `crossing`), and whether anything's painted there is its ground's. `'zebra'` (City, whose ground paints the stripes): traffic stops at a crossing in use, and a walker waits at the kerb while a vehicle is on the stripes. `'gap'` (Edo and Sengoku, whose earth streets are unmarked): nobody gives way to a walker; it waits at the street's edge until nothing is on its crossing or coming up to it, and gives up after a few seconds and walks on along its side.
  - **Waiting at the stops** (`townflow/waiting.js`): a few wait on the pavement at each stop a bus calls at (bus stops and stations; kago stands, post-station offices and inns), the walker's `waiting` to a square of the stop's front (City 3, Edo and Sengoku 1: a kago takes one), fewer after dark and one in the small hours. At a one-square stop they stand in front of it; at a wider one, either side of it, so a board on its front is never hidden. They get on when the bus pulls in, and gather again for the next.
  - **A crowd out of a stadium** (`walks.js` `crowdOut`): as a stadium's cheer dies away (under an era, its sumo ring's), the walker's `crowd` (City 10, fewer after dark) come out of its gates to its block's pavement and walk on, extra to those wanted, each going after its own while. Not again from the same stadium within 90 s.
  - **Edo and Sengoku** have walkers on the paths in the era's kimono, some under a kasa, with a chōchin (Edo) or a torch (Sengoku) after dark. Edo has as many as City; Sengoku fewer (at most 24 on a map of about 4×4 cells). The street's own traffic (the car slot) is half City's cars, and is mostly the street's trade: peddlers and packhorses, with a few on foot.
- **The grid** (`CELL`, the 10×10 block), stated once for every sheet.

### 2.4 Below the flows, shared with Park
- **Responders:** agent states in, calls out (send, keep, recall). Each flow decides where a responder parks and how it travels.
- **Built items:** the item store, tickets ledger, place, turn, remove and lay, and takings maths. These are merged from Park's and City's copies and keyed by a kinds table, a ledger key and a sink key.
- **Field guide** sits below the themes: `ink.js`, `dim`, sprite atlases. Japan's common drawing toolkit (roofs, walls, lanterns, scaffolding) is a Japan part inside Field guide that both eras share.

### 2.5 Build order
Each step is a slice with the drift check green before and after it:
1. The stores: looks, sites, zones, and built items merged with Park's.
2. The responder module.
3. The rules halves: river, rail, country, power, skyline placement, landmarks.
4. Sound, light and time of day.
5. The sheet hooks, until `city.js` is just City's sheet.
6. Japan's sheets.

### 2.6 Checking for drift
- **Golden images** of City at fixed clocks (day and night), seeds and zooms. They're rendered on a **scratch server, never the live 4747**, and compared at zero pixel tolerance.
- **A cue log** over a scripted session, which must match before and after.
- A change on purpose is its own commit with new golden images. Japan's eras get their own golden images once drawn.

## 3. Shared Town-flow rules (every theme)

### 3.1 Core and optional features
From *Town flow: which City features are core, optional or City-only*.
- **15 core features**, which every sheet redraws and never drops: the agent's building; what it shows; headquarters; responders; the Build menu; the town pulse; landmarks; time of day; cues; ways; traffic; the river; zoning and industry; suburbs and country; the island's rim.
- **3 optional features:** the railway, a supply network (City's power grid), and the seasons (*Seasons in Warcraft Town, and where seasons sit in Town flow*, `keeps.seasons`, false unless set). They're chosen per sheet. City, Edo and Sengoku keep no seasons; Warcraft Town's Human lands keep all four. Which season it is stays Town flow's (the calendar, the Options' Season, `?season=`): a sheet only says whether it keeps them and draws them.
- Nothing is City-only.

### 3.2 One town, dressed by every sheet
From *Town flow: one town per theme, or one town every theme dresses*.
- There is one town. City, Edo and Sengoku show the same agents' buildings, sites, items and zones in the same places, each in its own form.
- **An item keeps the kind it was built as**, named with its sheet (`edo:sake-brewery`). A bare kind is City's, so nothing saved is rewritten.
- **A hidden (*kept, not drawn*) item still takes up its ground.** It counts in every sheet's placement checks, keeps earning takings, and can be removed from a list. The same holds for a dropped optional feature's items: track can't be laid in an era, and shows again in City.
- **Looks are kept per sheet** (sheet → session → look), falling back to the seeded pick. Today's `looks` are City's.
- **Zones, landmarks, sites, tickets and takings are shared**, kept once.
- **The app hands the town to whichever sheet is showing.** On a switch, the new sheet adopts it and the old one lets go.
- Park keeps its own items (`park`), but the ticket balance is one pool across Park and Town flow. The races keep their game-flow state (`troops`, `rally`, `brally`, the daily `lots`) until they move onto Town flow. `slots` stays shared.

### 3.3 Counterparts
From *Counterpart tables: City, Edo and Sengoku*. The full table is in §6.
- Each sheet holds a counterpart table mapping every other sheet's kinds to one of its own, or to *kept, not drawn*. **Era ↔ era goes through City.** A sheet may name a direct pair to override that route, but none is used.
- A counterpart takes the item's **exact squares and `side`**, so it faces the same street. For a piece turned for its colour, the turn gives the colour at the **same position** among that sheet's four turn colours. Any kind whose counterpart can't fill the same footprint is *kept, not drawn*.
- **Looks never translate** between sheets.
- **Names:** a drawn counterpart uses the current sheet's name everywhere the UI names an item (the ward's list, "Your … is there", takings and removal text). A hidden item keeps its own sheet's name with a note: *Pylon · not drawn in Sengoku*.

### 3.4 Flow words become sheet words
From *Japan's words*. Every noun and state Town flow puts on screen becomes sheet data, with City's current strings as the defaults. That covers the ticket name and icon, the lot and hall words, each state's long label (panel pill, pinned flag) and short label (counts bar), and the empty-town text. App-wide settings labels stay fixed page text. Only a sheet's own settings take their wording from the sheet.

### 3.5 Ambience
From *Sengoku and Edo sounds*. Each sheet lists its own Ambience, and City's list is empty. Ambient sounds are occasional map events on the cues channel, under the sound toggle, placed and panned, never a loop. They play about 6 dB under City's bus cue, at most one every 20–40 s (scheduled bells excepted), and wait while a status chime or responder cue is playing. Night follows `light.js` (dark from 20:30 to 5:00).

### 3.6 Landmarks
City's thresholds and four places hold for every sheet: **10 / 25 / 60 / 120 h** of all-time agent time on the project. Three landmarks stand in the front strip of the lot, where no agent's building stands (the statue's spot, the arch's spot over the way in, the garden's front-corner spot), and the fourth adds to the headquarters. A sheet supplies the four, their drawing and the celebration. Landmarks map one for one, so none is ever hidden.

## 4. The Japan theme

### 4.1 Picker, favicon, panels, chrome
From *Japan's chrome: picker, favicon, panels and where its settings sit*.
- **Picker:** one entry, **Japan**, after City, with the hint *"A castle town that grows with the day's work"*. The theme id is `japan`, with `data-theme="japan"`, `data-family="city"` (City's light-panel rule) and `data-sheet="japan.edo"` or `"japan.sengoku"`.
- **Favicon**, per era, showing its keep. Edo: a white plaster keep, grey roofs and gold *shachi* on an indigo square. Sengoku: a black-boarded keep with gold tiles on a vermilion square. Switching era changes it.
- **Panel palette**, fixed per era and independent of the map's Palette, in City's dark-glass layout. Edo: indigo (*ai-zome*) glass with pale straw-gold lines and accent. Sengoku: black-lacquer glass with gold-leaf lines and accent. Both have a light variant through City's family rule. `--bg` is each era's sky.
- **Music:** the era's score (§5.8), so the music button shows. **Cursor:** the normal pointer.
- **Canvas label:** Edo *"Isometric Edo town of running agents"*, Sengoku *"Isometric castle town of running agents"*.
- **Empty town:** City's sentence with the agent word swapped in, under a heading in Japan's words: Edo *"The ward is still"*, Sengoku *"The castle town is quiet"*. The brand stays *Malkuth*.

### 4.2 The Era setting
From *The Era setting*.
- Kept per browser as `malkuth.japan.era`, overridden by `?era=` as `?theme=` is. An unknown saved value falls back to the default, **Edo**.
- Labelled **Era**. Choices run in time order with their dates as a hint: *Sengoku · 1576–1615*, *Edo · 1603–1868*. Unbuilt eras aren't listed.
- **Switching wears the whole sheet, live, with no reload** (`wear(sheet)`). An agent's building is redrawn at the same point on the new ladder, worked out from the same tokens. A building going up carries on going up. Responders out on a call come back as the new era's counterparts. Sounds already playing finish, and new cues use the new voices. The music stops and the new era's starts.
- **Look chances are sheet data**, fed into the existing block-place pick (`lookOf`). Change look overrides one agent, kept per sheet.
- Adding an era is a new sheet plus one line in Japan's era list.

### 4.3 Settings

| Setting | Where (Options) | Values | Default | Kept |
|---|---|---|---|---|
| Era | Game section, directly under Theme, Japan only | Sengoku, Edo | Edo | `malkuth.japan.era`, `?era=` |
| Palette | section titled with the era's name | three per era (§5.1) | A | per era, `malkuth.japan.<era>.palette` |
| Words | era section | *Japanese with gloss*, *English* | Japanese with gloss | per era |
| Keep | era section, Edo only | *Standing*, *Base only* | Standing | Edo |
| Celebration | era section, Sengoku only | *Azuchi lighting*, *Gion floats* | Azuchi lighting | Sengoku |
| Ambience | Sound section, Japan only | On, Off | On | one for all of Japan |
| Tunes | Sound section, under Music, Japan only | *In turn*, *By the hour* (§5.8) | In turn | one for all of Japan |

The era section shows the current era's values. Each sheet supplies the wording of its own settings.

### 4.4 Words
From *Japan's words*.
- A thing gets its **Japanese name with a short English gloss** (*kura · storehouse*) only when English has no plain word for it or it's the era's signature: *kura, kido, matoi, kago, nobori, ashigaru, horo, nagaya, yanebune, chōchin, dōshin, machiya, yagura, mon*, and landmark names such as *shachi, jinmaku, chashitsu*. Everything else is plain English. UI action words stay English.
- Sheet data records both forms. On cards a term reads *name · gloss*. In the Build menu the Japanese name leads and the English goes in the tooltip. With Words set to *English*, only the English shows.
- Hepburn with macrons on screen. Ids and URL values are ASCII. **No kanji in labels**: kanji appears only where it's drawn on the map as a sign (noren, lantern, a nobori's mon).
- **Tickets** are *mon · coins* in both eras, with a holed-coin icon in place of 🎟. It's the same balance.

| | City | Edo | Sengoku |
|---|---|---|---|
| lot | block | ward | ward |
| hall | hall | keep ("Move keep") | keep |
| agent | tower | *machiya* · townhouse | *yagura* · turret |

| state | City | Edo | Sengoku |
|---|---|---|---|
| thinking | Thinking | Reckoning | Taking counsel |
| tool | Working | At work | In the field |
| responding | Replying | Sending word | Sending word |
| blocked | Needs you | Calls for you | Awaiting orders |
| done | Finished | Done for the day | Done |
| idle | Idle | Idle | Idle |
| error | Error | Ablaze | In disorder |
| asleep | Asleep | Asleep | Asleep |
| rested | At rest | Shuttered | Banners furled |

Counts bar: Edo *at work · call for you · idle · ablaze*; Sengoku *in the field · await orders · idle · in disorder*.

## 5. The two eras

The references behind them are *Edo townscape reference* (file) and *Sengoku castle-town reference* (file). Sengoku is drawn in its late (Momoyama, 1576–1615) look throughout. The early earthwork fort appears only as country scenery.

### 5.1 Palette, ground and night
From *Sengoku and Edo palettes and ground in City's art style*. The hex values are in `public/themes/japan/js/proto-japan-palette.js` on `prototype/japan-palettes`.
- **A palette is** the ground's colours (street, ruts, yard, lawn, plaza, country), a remap of the building materials, the night's tint, the sky (day, dusk, night) and the colour of its lights.

| | Edo | Sengoku |
|---|---|---|
| A (default) | *48 browns, 100 greys*: muted, indigo night | *Black, white and gold*: high contrast, near-black warm night |
| B | *Hiroshige blue and green*: saturated print colour, deep-blue night | *Board, thatch and earth*: early Sengoku, darkest night |
| C | *City's ground, Edo's materials*: City's lawns, sky and night | *Momoyama screens*: malachite and azurite, drifting gold mist |
| Ground | earth streets with two cart ruts; the keep on a raked-gravel plaza; yards under agents, lawns between; only the middle streets run on into the country as lanes | the same |
| Country | paddies with bunds | dry field strips and a hilltop beacon (smoke by day, fire by night) |
| Night (by era, not palette) | no street lamps: lantern pools at each shop front, walkers with chōchin, stone lanterns at the keep | torches at the town's entries and the keep's gate, temple lanterns at the pagodas, the beacon |

### 5.2 The agent's building
From *What an agent is in Edo* (prototype) and *Each era's agent, finalised*.

| | Edo: a merchant's house (*machiya*) that widens | Sengoku: a tiered turret (*yagura*) |
|---|---|---|
| Ladder (fixed step table; past the last step nothing grows) | 1 bay at 0 · 2 bays at 15K · upper floor at 40K · 3 bays at 70K · a kura behind at 110K · the kura to three storeys at 170K · a second kura at 280K | tier 1 at 0 · 2 at 30K · 3 at 70K · 4 at 130K · 5 at 250K |
| Kinds | 5 trades shown by their wares: sake, rice, tea, timber, pottery | 4: white-and-black turret, black plaster, namako, timber and shingle |
| Crowns | 6 on the ridge: plain, fire buckets, fire-watch ladder, drying deck, end firewalls, rooftop shrine | 5 on the point: sōrin, shachi, bell, stone lantern, pine |
| Band (model colour) | the noren across its front | a rail round its top tier |
| Band colours (8, the same under all palettes, models hashed in as in City) | indigo, madder red, persimmon, kariyasu yellow, moegi green, purple, tea brown, sumi grey | vermilion, gold, black, white, indigo, green, purple, persimmon |
| Sign (harness glyph) | a standing andon at the street | an upright plaque under its top eave |
| Beacon | a lantern up a tall pole off its highest roof | a lit *hōju* jewel on top of whatever crown it wears |
| Working sign (progress to the next step) | the next bay's timber frame, or scaffolding on the kura | the next tier's frame on its roof, in scaffolding |

- **Colours:** kinds have no colour tables of their own. They're built from named materials, and the palette remaps the materials. An Edo trade's wares keep their own colours under every palette.
- **The pagoda** is a kind in every era, always in Change look and never a top step of another ladder. Its weight is fixed sheet data: **1 in 4 in Sengoku, 1 in 12 in Edo**. It has one ladder in both eras (5 tiers at 0, 30K, 70K, 130K, 250K), and always wears the sōrin, so Change crown is off for it.
- As in City, the sheet picks looks so neighbours never match.

### 5.3 Headquarters: the castle keep
From *Edo: what stands as a town's headquarters* and *The castle keep in each era*.
- The keep is every ward's headquarters and focus, the same every day with no growth. It stands on every ward whatever its zone: an industrial ward shows its zone in the yard and works around the keep, never by swapping the keep. So does a ward zoned residential, commercial, harbor or civic: one **yard piece** for its zone, by its seed, where the works would stand (§5.4; `japan/yards.js`). Its agents stay machiya (Edo) or yagura (Sengoku), and the card's Zone row says so in the era's words.
- **Edo:** white plaster on a cut-stone base, with gold shachi. The project's colour shows as a *mon* crest on the main gable. The **Keep** setting's *Base only* shows the *tenshudai* with its gates and turrets, as Edo Castle stood after 1657.
- **Sengoku:** black boards with gold tiles on rough stone, with palisades and war banners. The project's colour shows on *nobori*.
- **Per project:** each keep varies by seed (3, 4 or 5 tiers, and the pattern of its gables).
- **Scale:** it fits City's 3×3 headquarters footprint, with its stone base filling the plot. No moat or outer walls are drawn, only a low kerb or a stub of wall. It stands clearly above a grown agent, but below City's tallest towers, even with its landmark rung.

### 5.4 City's core features, redrawn
From *Edo: City's features one by one* and *Sengoku: City's features one by one*.

| Core feature | Edo | Sengoku |
|---|---|---|
| Responder: error | a town fire brigade (*machi-bikeshi*): firemen run in, the standard-bearer plants the *matoi* beside the building, and a ladder-bearer stands by. The *matoi* is lit by lanterns at night | an *ashigaru* squad of 3–4 under a *nobori*, with *sashimono* on their backs, standing guard. One holds a torch at night |
| Responder: waiting on you | a patrol constable (*dōshin*) with his *jitte*, and a helper (*okappiki*) with a chōchin at the shop front | a *horo* messenger whose pony stands at the door, cloak still full, waiting for orders |
| Traffic | walkers along the shop fronts and over the streets by the junctions (§2.3); in the street, *botefuri* peddlers with shoulder yokes, the odd packhorse, a few on foot. Bus → a *kago* with two bearers. Lorry → a *daihachi* hand cart or ox cart. The rush is more people on foot. At night, walkers carry chōchin | walkers along the house fronts (§2.3), fewer than Edo's; in the street, *mago* leading small packhorses (a rider's head only a little above a man's), a few on foot. Bus → a plain-board *kago*. Lorry → a packhorse train of 2–3 ponies with a mago. The rush is a muster under nobori and sashimono. At night, few people, carrying *taimatsu* torches |
| Ways | earth streets with ruts; **ward gates (*kido*)** with a gatekeeper's hut where each ward's streets meet the main way, as scenery only | the same, with rough *kido*: a timber gate in a board fence, and a *kagaribi* watch-fire basket lit at night |
| River | humped timber bridges on piles with railings and *giboshi*; stone banks in town, earth in the country; poled cargo barges with bales or casks; roofed *yanebune* in the evening; the waterfall kept | plain plank bridges on piles; earth banks, with stone only below the keep; poled flat boats with rice bales, and a ferry; no *yanebune*; the waterfall kept |
| Works (factory / power station / refinery / grain mill / depot) | dyers' works / climbing kiln (*noborigama*) / sake brewery (white kura, *sugidama*) / waterwheel mill / timber yard | gun smithy (*teppō kaji*) / single-chamber kiln (*ōgama*) / board sake brewery / waterwheel mill / post-horse stables (*tenma*) |
| Estate | a wholesalers' (*tonya*) quarter: kura rows, carts in bays, casks and bales out front | a free market (*rakuichi*): open stalls, awnings, goods on mats |
| Residential ward's yard piece | a *nagaya* row / a samurai gate (*nagaya-mon*) / a well and washing yard / a pond garden / a rice store (*komegura*) | a thatched *minka* / *ashigaru* barracks / a retainer's house / a well / vegetable plots |
| Commercial ward's yard piece | a kabuki theatre's drum tower and banners / a teahouse / a bathhouse (*sentō*) / a dry-goods shop under its *noren* / a soba stall | a *hatago* inn / a sake seller / a tea-ceremony hut / a toll barrier (*sekisho*) / a pedlar's stall |
| Harbor ward's yard piece | a *kitamaebune* at a timber quay / quay kura / a stone lighthouse (*tōmyōdai*) / a fish market / a ferry landing | a war junk (*atakebune*) at its landing / boat sheds / a beacon fire / salt pans / a ferry landing |
| Civic ward's yard piece | a temple gate (*sanmon*) / a shrine's torii and hall / a *terakoya* / a magistrate's office (*bugyōsho*) / a fire lookout (*hinomi yagura*) | a temple and its bell / a shrine / a watchtower / a council hall / a notice board (*kōsatsu*) |
| Suburbs | *nagaya* row houses, the odd machiya on the street edge | foot-soldier rows (*teppō-chō*) and low stone-weighted board townhouses, with a temple district (*teramachi*) at the outer edge |
| Country | paddies and raised paths, thatched *nōka*, a waterwheel on a stream, oxen, packhorses, egrets | paddies and dry fields, thatched farmhouses, packhorses, egrets; an earthwork hill fort and a beacon platform on high ground |
| Island's rim | City's layers, recoloured | City's layers, recoloured |
| Landmark celebration (silent) | river-opening fireworks (*kawabiraki*), orange and gold only | no fireworks. The **Celebration** setting: *Azuchi lighting* (town lights dim, the keep lit with lanterns, torch-bearers along the ways and on boats) or *Gion floats* (*hoko* rolling along the main way) |
| Supply network (optional) | **kept**, as the Tamagawa aqueduct: a stone water gate as source, wooden mains as covered troughs, well-heads as "pylons", and a well and bucket at a fed lot's door | **dropped** |
| Railway (optional) | **dropped** | **dropped** |

The kido gates have no closing mechanic. Sengoku's hilltop signal fires are kept out of the responders, so they don't read as the agent's beacon.

### 5.5 Build menu
From *Edo's Build menu* and *Sengoku's Build menu*.
- **Prices are City's.** Each piece keeps its City piece's size, facing (R turns it), stops and behaviour. Only the look and name change. Each row is sorted cheapest first.
- **Rows:** Edo **Buildings · Trades · Aqueduct**; Sengoku **Buildings · Trades**.

| City (price, size) | Edo | Sengoku |
|---|---|---|
| Bus stop (10, 1) | **Kago stand** (*tateba*): a bench and tea kettle under eaves; the kago stops here | ***Kago* · palanquin stand**: a plank bench under a thatched lean-to |
| Corner shop (40, 1) | **Soba stall** (*yatai*) with a lantern and noren | **Rice-cake stall**: rice cakes and straw sandals under a board awning |
| Café (50, 1) | **Teahouse** (*chaya*): benches under a straw awning, a figure per agent at work | **Teahouse**, the rougher roadside form: thatched, with a bench and a figure per agent at work |
| Pocket park (60, 2) | **Garden**: a pine, a stone lantern, raked gravel | **Rock garden**: raked gravel and set stones behind a clay wall |
| Fountain plaza (80, 2) | **Inari shrine**: a small vermilion torii, fox statues, an offering lantern | **Hachiman shrine**: a plain unpainted torii, offered *nobori* along the path |
| Footbridge (100, 1×4) | **Humped timber footbridge** (*taiko-bashi*), river only | **Plank footbridge** on piles, river only |
| *(Edo's own)* | **Public bathhouse** (*sentō*, 110, 2×2): chimney steam rises with agents at work | (drawn as a counterpart, not buildable) |
| Radio mast (120, 1) | **Fire-watch tower** (*hinomi-yagura*), about 9 m, with its *hanshō*; the brigade's bell rings from here | **Drum tower**: an open frame with a ladder and a war drum, no walls or tiered roofs; the squad's drum sounds from here |
| *(Sengoku's own)* | (drawn as a counterpart, not buildable) | **Noh stage** (130, 2×2): a masked actor dances while agents work |
| Station (150, 2) | **Post-station office** (*toiya-ba*): the kago stops here, and its tag board lists the running agents | **Inn**: a board-roofed lodge; the kago stops here, and its guests' tag board lists the running agents |
| Stadium (300, 3) | **Sumo ring** (*kanjin-zumō*): roofed, in a ring of stands; the crowd cheers when an agent finishes | **Sumo ground**: open-air, the crowd on earth banks; it cheers when an agent finishes |
| Water tower (90, 1, turned for colour) | **Fire buckets** (*tensui-oke*); turning it changes the ward's band colour (Trades) | **Dyer's drying poles**; turning it changes the cloth, and so the band colour (Trades) |
| Gasholder (160, 2) | **Rice store**: bales pile higher with each agent at work (Trades) | **Rice store**, the same piece (Trades) |
| Container yard (200, 2) | **Carters' yard**: *daihachi* carts call to load (Trades) | **Forwarders' yard** (after the *toimaru*): packhorse trains call (Trades) |
| Construction site (140, 2) | **Carpenters' raising**: a frame in scaffolding, men hauling beams while agents work (Aqueduct) | **Stone-wall works**: a gang sledging a great stone to a half-built *ishigaki* while agents work (Trades) |
| Pylon (15, 1) | **Well-head**: wooden mains run from one to the next (Aqueduct) | none |
| Wind turbine (70, 1) | **Well-sweep** (*hanetsurube*): its pole dips while agents work (Aqueduct) | none |
| Substation (180, 2) | **Water chamber** (*mizu-masu*): a boxed cistern where the mains branch (Aqueduct) | none |
| Nuclear plant (450, 3) | **Tamagawa water gate**: a stone sluice and weir, the source, its spray rising with more agents at work (Aqueduct) | none |
| Freight railway (6, laid) | none | none |

### 5.6 Landmarks
From *Edo's landmarks ladder* and *Sengoku's landmarks ladder*. None copies a Build-menu piece.

| Hours | Place | City | Edo | Sengoku |
|---|---|---|---|---|
| 10 | statue's spot, beside the door line | Statue | **Time bell**: a bell house (*shōrō*), a post frame with a bronze bell and a swinging beam | **Temple bell**: a sturdy board-roofed belfry with a great *bonshō*, heavier and rougher than Edo's |
| 25 | arch's spot, over the way in | Clock arch | **Lantern gate**: a roofed timber gate with one great *chōchin* in its opening, in the project's colour and lit after dark; kanji may be drawn on it | ***Jinmaku* · war curtain**: a plain timber gate with the camp curtain along its lintel, in the project's colour with a white *mon*, stirring in the wind |
| 60 | garden's spot, front corner | Garden court | **Weeping cherry** (*shidarezakura*) on a stone-edged mound, with a red-felted bench, always in blossom, with paper lanterns at night | ***Chashitsu* · tea hut**: a Rikyū-style thatched hut with a crawl-in door, a stepping-stone *roji* in moss, a stone basin, and charcoal smoke while agents work |
| 120 | the keep | Spire | ***Shachi* · gilded keep**: gilded shachi and gold-leafed gable ends and ridge caps, bold enough to read across the map. On the corner *yagura* when Keep is *Base only* | **Azuchi crown**: a new top after Azuchi (1579), an octagonal vermilion storey with a gold-walled square storey above |

English forms (Words: *English*): Gilded keep, War curtain, Tea hut. The rest are already English.

**The bell and Ambience:** in a ward that has earned its bell, the era's scheduled bell sounds from it and its beam swings at each strike: Edo's time bell every 2 hours, and Sengoku's dawn and dusk bell. Wards without one hear the bell from off the map. With Ambience off the bell is silent, but the beam still swings at those times.

### 5.7 Sounds
From *Sengoku and Edo sounds*. All sounds are synthesized in the browser, with City's loudness and "not too soon again" spacing. There's no build sound, the celebrations are silent, and there are no voices except Sengoku's *kachidoki*.

Each is made on Japan's instruments (`japan/instruments.js`), modelled rather than recorded: plucked strings with the shamisen's and biwa's *sawari* buzz, flutes with breath round the tone, drums with their skin and stick, bells whose partials beat as they die, and the *kachidoki* as formant-filtered voices. Each is set to its City counterpart's loudness, measured K-weighted (the largest momentary loudness) from renders: the status chimes to City's chimes, the kago, cheer and responders to City's map cues, and Ambience 6 dB under City's bus.

| Cue | City | Edo | Sengoku |
|---|---|---|---|
| start | rising pair | two plucked shamisen notes, rising | two *tsuzumi* "pon"s, rising |
| done | two-tone chime | a small *rin* struck twice, the second lower, long tail | one deep softened *bonshō* strike, long tail |
| blocked | crossing double beep | a *suzu* shaken twice, quickly | two soft *hyōshigi* clacks |
| error | low buzz | two low, dull taiko thuds, slightly out of tune | a short falling conch (*horagai*) blast |
| bus pulling in | bus | kago set down: a wooden thud and creak, then a clack | the same (shared toolkit) |
| stadium cheer (also a landmark's only sound) | crowd | sumo crowd: City's made lower, no whistles, a taiko roll under it | *kachidoki* "ei, ei, oh!" ×3 with a drum, from the sumo ground |
| fire engine (error) | siren | the fire-watch bell rung fast and continuously (*suriban*), 2.6 s | a marching *jindaiko* beat with a conch call |
| police car (waiting) | siren | the constable's clappers, "clack-clack … clack-clack" | *horo* hoofbeats galloping in |

**Ambience**
- **Edo:** the **time bell** (*toki no kane*) every 2 hours on the real clock, three warning strokes then the Edo count (9 at 12:00 and 0:00, then 8, 7, 6, 5, 4), fixed hours, from the ward's Time bell (§5.6), else the nearest temple, pagoda or shrine on screen, else far off at half volume. The **night watch's** *kanabō* passing a *kido* after dark every few minutes (the clappers stay with the constable). **Geta** from walkers, zoomed in close only. **Peddlers**: a carrying pole's creak and clack by day, the night soba stall's wind-chime after dark. **River**: a *yanebune*'s oar creak and lapping water.
- **Sengoku:** the **temple bell**, one deep strike at dawn (6:00) and dusk (18:00), from the ward's Temple bell (§5.6). **Packhorse bells** by day. **Drill ground**: now and then by day, a far-off matchlock volley and drum from the gun smithy. **Gates shutting** once at nightfall (20:30) at the *kido* on screen. **Watch-fires**: torch and gate-fire crackle after dark, zoomed in close only.

### 5.8 Music
Each era has a score of two tunes, one by day and one after dark, written for the theme and played on Japan's instruments (`japan/tunes.js`, `japan/score.js`), as the park's band organ plays its own. Nothing is recorded, and no tune is borrowed.

| | By day | After dark |
|---|---|---|
| **Edo** | *Kanda Morning*: a festival band (*matsuri-bayashi*), shinobue over shime-daiko, ō-daiko and atarigane; yō scale on D, 2/4 at 120 | *Lantern Boats at Ryōgoku*: koto in *hirajōshi* with a shakuhachi over it; in scale on D, at 66 |
| **Sengoku** | *Banners on the Castle Road*: a conch calls the column out, ō-daiko and nagadō-daiko under a nohkan, atarigane; min'yō scale on E, at 96 | *Moon over the Stone Walls*: biwa strokes with a shakuhachi between them; in scale on E, at 58 |

- **Which tune.** The first is the hour's: after dark (as `light.js` has it) the night's, else the day's. After it, the **Tunes** setting (§4.3) decides: *In turn* plays the era's other tune, *By the hour* the hour's again. A change takes effect at the next tune.
- **How loud.** About −16 LUFS by day and −17 after dark (integrated, from renders), as the band organ's −16, under the app's music volume. The hall is built from delay lines, since a convolver cost more than the whole band.
- **Switching era** stops the music, and the new era's starts.

## 6. Counterpart table

From *Counterpart tables: City, Edo and Sengoku*. Read a row in any direction. An item built under one sheet shows in another as that column's entry, or as *kept, not drawn*. Landmarks map one for one (§5.6). Zones, agents' buildings and headquarters are always drawn by the showing sheet.

| City | Edo | Sengoku |
|---|---|---|
| Bus stop | Kago stand | Kago stand |
| Corner shop | Soba stall | Rice-cake stall |
| Café | Teahouse | Teahouse |
| Pocket park | Garden | Rock garden |
| Fountain plaza | Inari shrine | Hachiman shrine |
| Footbridge (river) | Humped footbridge | Plank footbridge |
| Footbridge (street) | *kept, not drawn* | *kept, not drawn* |
| Radio mast | Fire-watch tower | Drum tower |
| Station | Post-station office | Inn |
| Stadium | Sumo ring | Sumo ground |
| Water tower | Fire buckets | Dyer's drying poles |
| Gasholder | Rice store | Rice store |
| Container yard | Carters' yard | Forwarders' yard |
| Construction site | Carpenters' raising | Stone-wall works |
| Pylon | Well-head | *kept, not drawn* |
| Wind turbine | Well-sweep | *kept, not drawn* |
| Substation | Water chamber | *kept, not drawn* |
| Nuclear plant | Tamagawa water gate | *kept, not drawn* |
| Freight railway | *kept, not drawn* | *kept, not drawn* |
| *kept, not drawn* | Public bathhouse | Public bathhouse, rougher (board and thatch) |
| *kept, not drawn* | Noh stage, in Edo's palette | Noh stage |

## 7. Held back and out of scope

**Held back as possible later settings:** a kabuki theatre with its drum tower (an Edo Stadium setting); a riding ground (*baba*, a Sengoku Stadium setting); a third Edo tune, a teahouse piece for shamisen and *ko-tsuzumi*; a woodblock / ukiyo-e art style; an Edo canal dug a square at a time with *hikifune* barges, as the railway's counterpart; an era that follows the calendar or the town's age.

**Out of scope:** the Shōwa and Modern eras (room is left for them); any change to City; the races on Town flow (they follow this pattern later, as Warcraft Town, in a spec of their own).

## 8. Reconciliations made while writing this spec

- **Edo's Time bell timing.** *Edo's landmarks ladder* said the beam strikes "on the real hour". *Sengoku and Edo sounds* rings the time bell every 2 hours. The spec follows the sounds ticket: the beam swings at each time-bell strike.
- **Teahouse forms.** *Sengoku's Build menu* says "Edo has the same piece in a rougher form". From the pieces described, Sengoku's roadside teahouse is the rougher form, and the spec reads it that way.
- **Construction site's row.** City files it under Infrastructure. Edo keeps it in the Aqueduct row (Carpenters' raising), and Sengoku moves it to Trades (Stone-wall works), since Sengoku has no third row. It isn't part of the supply network in either era.
