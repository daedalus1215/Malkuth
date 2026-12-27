# Grill: City · Western (`city.western`)

Questions for the session that settles City's **Western** era under the complete-sheet standard ([`docs/specs/eras.md`](../specs/eras.md) §2.4, §4). Western is City's frontier era — *wooden buildings, dirt streets, wagons* (#97) — and sits between Roman and Industrial in City's arc. Every answer maps onto a hook or field that Modern City and Roman already fill in (`city.js`, `city/roman/`); short paths below (`city/…`, `japan/…`) are relative to `public/themes/`.

**How to answer.** Reply per question with `yes` (take the recommendation), `A1`/`A2` (take an alternative), or a sentence. A whole section can be answered with one `yes`.

**Tags.**
- **[forced]**: the spec, ADR 0001 or an owner decision already settles it. Confirm it and move on.
- **[stamp]**: low-stakes, follows a City or Roman precedent. You can likely rubber-stamp it.
- **[taste]**: a real call for you.

**Ground rules from the spec, applied throughout.**
- Loosely inspired, not strict. Nothing after the frontier appears (no cars, planes, electric grid, electric street lights, steel high-rises, skyscrapers, motor fire engines, motor vans), but scale bends.
- **Not a reskin of Modern City or Industrial.** City's arc already has Roman's stone town, Modern's downtown and Industrial's steam and steel. Every place where Western could slide into "Modern in brown" or "Industrial before the smokestacks" is flagged ⚠ and given a deliberately different answer: towers, steel cranes, glass, power lines, factories, freight trains, container yards, fire engines, police cars and vans.
- One town on the shared 10×10 grid (ADR 0001). The frontier is the shared grid in timber, dirt and canvas, not a new layout.
- Reference sheets: `city.js` `SHEET` (the anchor's features and `wear`), `city/roman/sheet.js` (`makeRomanSheet`, `dressedRoman`, `romanOwn`, `romanTown` — the template for a City era), `city/roman/building.js` and `japan/edo.js` (data fields), and `townflow/theme.js` `FEATURES` (the core features).

---

## Decisions (2026-12-26)

Owner answer: **all yes** (accept all recommendations W1–W63). Recorded on #124. No overrides.

---

## 0. Identity

**W1. Which frontier? [taste]**
- **Recommended:** the **1870s–1880s cattle and mining frontier** (roughly 1865–1890): a county-seat town of false-front stores, saloons, a stage line, a telegraph, a courthouse, boardwalks and packed-dirt streets, with cattle and horses still doing the work. Dodge City, Deadwood, Tombstone and Cheyenne as the visual mix.
- A1: the **1849 Gold Rush / early camp**, rougher and mostly canvas, adobe and mud — less town, more camp.
- A2: the **1890s closing frontier**, with more brick, barbed wire, windmills and the railroad arriving.
- Why: the middle of the frontier gives the clearest silhouette (false fronts, boardwalks, horses and stagecoaches) and leaves the railroad and heavy machinery to Industrial.
- yes

**W2. Label, hint and id. [forced]**
- `label: 'Western'`, era `{ label: 'Western', dates: 'frontier' }`, sheet id `city.western`, era id `western` (eras.md §4 table, §3.1).
- Why: settled in #97 and the spec. It is listed between Roman and Modern.
- yes

**W3. Sheet description. [stamp]**
- **Recommended:** `"A frontier town that grows with the day's work"`.
- A1: `"An old-west town that grows with the day's work"`.
- Why: mirrors Roman's `"A Roman town that grows with the day's work"` and Modern's `"A downtown that rises with the day's work"`.
- yes

---

## 1. The agent's building (`building`)

Roman's pattern is `eraBuilding(sheet, CITY.features, { draw, heightAt })` (`city/roman/building.js`), with `ladder`/`kindsOf`/`crownsOf`/`weights`/`titles` in the sheet.

**W4. What is an agent? [taste] ⚠ reskin risk**
- **Recommended:** a **false-front frontier building** — a clapboard storefront with a tall parapet, a boardwalk porch and a porch roof — that grows wider before it grows taller: a one-storey store, a wider storefront, a second storey with a balcony, side wing, third storey attic/tower room and a livery/warehouse extension. Its silhouette is low, wide and stepped, never a glass tower.
- A1: an **adobe hacienda** with flat roof and vigas. It reads Southwest more than frontier town, and is lovely on a small scale.
- A2: a **wooden hotel** growing room by room. Close to the recommendation, but a town of identical hotels is less varied.
- Why: the reskin risk is greatest here. A false-front row has a roofline Modern City and Industrial never have.

**W5. The ladder (tokens at each step). [taste]**
- **Recommended:** City's token curve `LADDER` (`city/js/tower.js`, up to 2M tokens), as Roman uses it and as the owner asked for City eras: the building grows wider and gains storeys on City's familiar progression, so switching Modern ↔ Western keeps the same growth curve.
- A1: a fixed 7-step table like Edo's `[0, 15K, 40K, 70K, 110K, 170K, 280K]`.
- Why: City's anchor is the curve; Roman established the City-era precedent.

**W6. Kinds (the look's kind). [taste]**
- **Recommended:** 5 by frontier cladding/material, like City's materials and Roman's:
  - **raw clapboard** (weathered board-and-batten);
  - **painted clapboard** (red, ochre or green false front);
  - **adobe** (sun-dried mud brick, flat roof with vigas);
  - **sandstone** (local squared stone);
  - **brick** (the late-frontier brick front that replaces wood after a fire).
- Plus one special kind (W7).
- A1: by trade (general store, saloon, hotel, assay office, livery stable) — closer to Edo's model, so Western would feel like an Edo reskin.
- Why: City's anchor uses materials, and Roman followed that; frontier towns really did build and rebuild in those exact five materials.

**W7. A special kind (always in Change look, own ladder, fixed weight). [taste]**
- **Recommended:** a **white clapboard church** with a small bell steeple: 4-step ladder (hall, porch, bell tower, steeple) and weight **1 in 12**. Always wears its steeple, so Change crown is off for it (the pagoda/temple rule).
- A1: a **schoolhouse** with a bell cupola, smaller and commoner (1 in 8).
- A2: no special kind.
- Why: the spire gives the frontier skyline its one vertical accent above the false fronts, and a church/school was often the first public building in a new town.

**W8. Crowns (what tops it). [stamp]**
- **Recommended:** 6:
  1. plain false-front parapet;
  2. rooftop water tank;
  3. painted roof billboard;
  4. bell cupola;
  5. gilded weather vane;
  6. railed widow's walk/lookout.
- A1: drop the widow's walk and keep 5.
- Why: Roman has 6; each crown is a different silhouette at map zoom, and all are frontier-true.

**W9. Band (the model's colour on the building). [taste]**
- **Recommended:** a **painted fascia board across the false front** in the model's colour.
- A1: a **striped canvas awning** over the boardwalk, in the model's colour.
- A2: painted porch posts and trim.
- Why: the false-front cornice is the one big flat surface every frontier store had for its name and colour, and it reads at a distance.

**W10. Band colours (8, the same under every palette). [stamp]**
- **Recommended:** barn red, ochre yellow, bottle green, Prussian blue, cream, charcoal black, sky blue, salmon pink.
- Why: these are the period's ready-mixed paints; the town's painted false fronts should be bright against raw timber and dust.

**W11. Sign (the harness glyph). [stamp]**
- **Recommended:** a **hanging wooden shingle on an iron bracket** beside the door, carrying the harness glyph.
- A1: a painted signboard over the door.
- Why: it plays the part of Roman's painted signboard and Meiji's hanging sign.

**W12. Beacon (the state sign: lit, blinking or unlit). [taste]**
- **Recommended:** a **kerosene lantern hanging on the porch post** under the boardwalk roof. Its flame is the state colour, and it blinks when the agent needs you; unlit when idle/asleep/rested.
- A1: a lantern on a post at the boardwalk edge.
- Why: before electric light, the porch lantern is the frontier's state sign and reads clearly after dark.

**W13. Working sign (progress to the next step). [stamp] ⚠ reskin risk**
- **Recommended:** the next part in **timber scaffolding with sawhorses and a hand-cranked windlass/hoist**.
- A1: scaffolding only, no hoist.
- Why: it's the ancestor of City's tower crane, visibly hand-powered and not a steel crane.

**W14. Subagents (`o.minion`, drawn by City as white vans). [taste]**
- **Recommended:** a **pony with saddlebags** (Pony Express) in the agent's band colour; its riderless trot/stand reads at map zoom.
- A1: a **pack mule** with panniers. Roman already uses a mule, so this would repeat.
- A2: a **handcart** with crates.
- Why: subagents need an era-appropriate carrier, not a City van, and a pony is unmistakably frontier.

---

## 2. What it shows (`shows`)

**W15. Particles, overlay and rings. [stamp]**
- **Recommended:** keep City's `particle`, `drawOverlay` and `drawRings` as Modern and Roman do, with a curl of **woodsmoke from the stovepipe/chimney** while the agent works.
- Why: these are flow-level signals; the sheet only adds its own smoke.

---

## 3. Flag (`flag`: a group's mark)

**W16. The mark by each chat's building in a group. [stamp]**
- **Recommended:** a **swallowtail guidon** (cavalry pennant) on a pole in the group's colour.
- A1: a painted brand placard on a porch post.
- Why: it plays the part of City's pennant, Roman's vexillum and Edo's nobori, and a swallowtail reads as frontier military/cattle-country.

---

## 4. Area (`area`)

**W17. How a group's Area is drawn. [stamp]**
- **Recommended:** a **packed-dirt square** with a **split-rail fence**, a **hitching rail and water trough**, a tall **guidon/flagpole** in the group's colour, and a **wooden notice board** (wanted posters and the area sign).
- A1: a timber boardwalk and porch running round the square.
- Why: it follows City's pattern (`city/js/area.js`: kerb, square, flagpole, sign) in frontier materials, and gives the square a place for the group flag.

---

## 5. Headquarters (`headquarters`)

**W18. What stands as a project's headquarters? [taste] ⚠ reskin risk**
- **Recommended:** a **county courthouse**: a two-storey timber-and-stone building with a porch of square columns, a false-front/parapet, a **cupola with a bell**, and the project's colour as a hanging banner. It fits City's 3×3 footprint (`HQ` in `city/js/tower.js`).
- A1: a **sheriff's office and jail**, single storey with barred windows. Less civic, more frontier, but low.
- A2: a **land/assay office** with a big sign. Good for a mining town but less clearly the seat of the project.
- Why: the courthouse is the civic heart of a frontier county seat and its cupola gives the 120 h crown a place to land.

**W19. Per-project variation. [stamp]**
- **Recommended:** by seed, choose two or three storeys, 2 or 4 porch columns, a square or octagonal cupola, and a small variation in parapet.
- Why: it's the keep/basilica precedent (`city/roman/headquarters.js` `formOf`).

**W20. On an industrial or zoned lot, does the HQ change? [taste]**
- **Recommended:** yes, keep City's works-office rule: on an industrial block the courthouse becomes a **mine/assay office** — a timber office with porch, ore scales and claim maps. It mirrors City's works office and Roman's collegium.
- A1: no, the courthouse stands on every lot like Edo's keep.
- Why: City's anchor changes HQ on industrial lots; Roman made it a guild hall; a mining-office counterpart keeps the pattern and reads frontier.

---

## 6. Responders (`responders`)

**W21. Error: who comes? [stamp]**
- **Recommended:** a **volunteer bucket brigade**: four townsmen running in with buckets and a hand-drawn **hose cart**/bucket line, forming up at the building and standing by. At night one carries a lantern.
- A1: a hand-pulled **chemical engine** (too close to Meiji's hand pump).
- Traffic words: `fire: ['bucket brigade', 'bucket brigades']`.
- Why: a one-to-one with City's fire engine and Roman's vigiles, and clearly pre-steam.

**W22. Waiting on you: who comes? [taste]**
- **Recommended:** a **sheriff** — star on his vest, hat, rifle or shotgun resting on his shoulder — waiting at the door.
- A1: a **telegraph messenger boy** with a folded telegram, waiting for your reply. Close to Meiji's patrolman/telegraph idea.
- Traffic words: `police: ['sheriff', 'sheriffs']` or `['deputy', 'deputies']` per setting (W23).
- Why: the sheriff is the frontier's "this needs you" figure and doesn't echo City's police car.

**W23. Police setting (`unit` or `pair`), as City Roman and Asia have it? [taste]**
- **Recommended:** keep the setting: `unit` = a **posse across the road** (several riders/standing men with rifles and horses), `pair` = a **sheriff and deputy at the kerb**. Default `unit`, like Roman and Meiji.
- A1: no setting; always a single sheriff at the kerb.
- Why: Rome and Meiji both keep a Police setting; it's already wired through `setPeople(people, police)`.

---

## 7. Build menu (`build`)

Prices, sizes, facings, stops and behaviour are City's **[forced]** (japan-theme.md §5.5). The tables are built with `tablesOf`, `catalogOf` and `ownKinds` (`japan/build.js`, `city/roman/build.js`). If W48/W49 drop supply and railway, those City pieces stay *kept, not drawn* under Western.

**W24. Rows. [stamp]**
- **Recommended:** **Buildings · Trades** (no Railway/Electric rows, per W48/W49). Put the Builders' site at the bottom of Trades, as Meiji files its bricklayers' site.
- A1: **Buildings · Trades · Works** if you want the builders' site in a row of its own.

**W25. Counterpart for each City piece. [stamp]** Answer with "yes", or name the row numbers you want changed.

| # | City (price, size) | Recommended Western | Alternative |
|---|---|---|---|
| a | Bus stop (10, 1) | **Stage stop**: bench, hitching rail and route board; the stagecoach stops here | Hitching post |
| b | Corner shop (40, 1) | **General store**: false-front store with a shaded porch, barrels and dry goods | Trading post |
| c | Café (50, 1) | **Saloon**: swinging doors, boardwalk porch, a figure per agent at work | Chow house |
| d | Pocket park (60, 2) | **Cottonwood grove**: cottonwoods, a bench and a patch of shade | Dusty corral |
| e | Fountain plaza (80, 2) | **Town well plaza**: stone hand pump, water trough and benches | Gazebo plaza (timber bandstand) |
| f | Footbridge (100, 1×4) | **Timber footbridge**, river only (streets: *kept, not drawn*) | Covered footbridge |
| g | Radio mast (120, 1) | **Telegraph pole**: tall timber pole with crossarms and insulators (wires between nearby poles) | Lookout tower |
| h | Station (150, 2) | **Stage station**: relay depot with hitching rail, trough and a nail-board listing the running agents; the stagecoach stops here | Telegraph office |
| i | Stadium (300, 3) | **Rodeo arena**: timber grandstand and corral; the crowd cheers when an agent finishes or a block earns a landmark | Fairground grandstand |
| j | Water tower (90, 1, turned for colour) | **Painted water tank**: timber tank on a trestle, its painted band rotating through the colours as you turn it | Wind pump |
| k | Gasholder (160, 2) | **Grain elevator**: timber elevator with a grain heap/level rising as more agents work | Sawmill (sawdust/saw turns with work) |
| l | Container yard (200, 2) | **Freight yard**: timber loading platform where **freight wagons** call to load crates and barrels | Lumber yard |
| m | Construction site (140, 2) | **Builders' site**: timber frame going up with a hand winch and sawhorses (Trades) | Barn raising |
| n | Pylon (15, 1) | **kept, not drawn** (W48: no supply network) | Water-system piece (W48-A1) |
| o | Wind turbine (70, 1) | **kept, not drawn** | Water-system piece (W48-A1) |
| p | Substation (180, 2) | **kept, not drawn** | Water-system piece (W48-A1) |
| q | Nuclear plant (450, 3) | **kept, not drawn** | Water-system piece (W48-A1) |
| r | Freight railway (6, laid) | **kept, not drawn** (W49: no railway) | Rail spur (W49-A1) |

**W26. A piece of Western's own (like Roman's thermae or Meiji's gyūnabe-ya)? [taste]**
- **Recommended:** a **livery stable** (110, 2×2): a timber stable with stalls, horses' heads at the doors, hayloft and hitching rail, a lantern after dark. Kept, not drawn in City and other eras with no counterpart.
- A1: a **blacksmith's forge** (110, 2×2) with a glowing forge and anvil rings while agents work.
- A2: no own piece.
- Why: the livery stable is the one frontier business a town of false fronts needs that no other era's sheet has, and it adds horses and hay to the skyline.

**W27. Other sheets' own pieces under Western. [stamp]**
- **Recommended:** Roman's thermae and Asia's own pieces (Edo bathhouse, Meiji gyūnabe-ya, etc.) stay *kept, not drawn* under Western — no extra direct pairs beyond the ones those sheets already declare.
- A1: direct-pair Roman thermae → a Western bathhouse/saloon? (not recommended: adds a new piece for little gain).
- Why: direct pairs are only where a pair needs one (eras.md §3.4); Western has its own livery stable instead.

---

## 8. Town pulse (`pulse`)

**W28. What the pulse hears. [stamp]**
- **Recommended:** City's pulse (traffic, bridges, built items, supply if kept) with `|western.<palette>` appended to `backdropKey`, and `SEEN` kept for Ambience, exactly as `dressedRoman` does.
- Why: hooks only draw (ADR 0001); this is plumbing.

---

## 9. Landmarks (`landmarks`)

The hours (10 / 25 / 60 / 120) and the four places are flow rules **[forced]** (japan-theme.md §3.6). None of the landmarks may copy a Build-menu piece.

**W29. The 10 h landmark (the statue's spot, beside the door line). [taste]**
- **Recommended:** a **town bell** — an iron alarm/fire bell hung in a timber frame under a small shingle roof — which swings silently on the hour. It takes the place of City's statue and Roman's sundial.
- A1: a **survey cairn / boundary stone** with a brass marker. Smaller and quieter.
- A2: a **liberty pole** with a pennant.
- Why: the bell gave a frontier town its time and raised the alarm; it's a strong small silhouette and does not copy a Build piece.

**W30. The 25 h landmark (the arch's spot, over the way in). [taste]**
- **Recommended:** a **ranch gateway arch**: two peeled-log posts and a cross-piece with a carved hanging sign/brand in the project's colour and a string of pennants.
- A1: a **timber welcome arch** with a painted town name board (closer to Meiji's green arch).
- Why: the gateway reads as the entrance to a ranch or main street without copying a triumphal arch.

**W31. The 60 h landmark (the garden's spot, front corner). [taste]**
- **Recommended:** a **wind pump** — a tall steel lattice windmill with a many-bladed wheel and tail vane, turning in the wind above the roofs. It's the iconic tall silhouette of the frontier skyline and distinguishes Western from Industrial's smokestacks.
- A1: a **cottonwood with a treehouse/platform**. Softer, less visible.
- A2: a **watchtower** with ladder and bell.
- Why: it's tall, reads from afar, and is deliberately *not* the Build piece (the Build Water tower counterpart is the painted water tank).

**W32. The 120 h landmark (added to the headquarters). [taste]**
- **Recommended:** a **gilded star**: the courthouse cupola gains a gilded five-point star weather vane and bold gilded trim/lightning rod, glowing warmly at night.
- A1: a **clock and bell** in the cupola, with a gilded eagle.
- A2: a **domed/octagonal cupola** with gilded roof.
- Why: bold enough to read across the map, like Roman's quadriga and Edo's shachi, and a star is frontier civic without copying a clock tower.

**W33. Celebration (the moment a landmark is earned; silent). [taste]**
- **Recommended:** a **burst of golden sparks and drifting woodsmoke** over the lot for a few seconds (a frontier campfire/forge-spark feel), silent.
- A1: **red, white and blue fireworks** (a frontier Independence Day). Closer to City's fireworks.
- A2: make it a **Celebration setting**: *Golden sparks* or *Fireworks*.
- Why: sparks and smoke read as celebration without reusing City's modern fireworks.

**W34. Landmark names. [stamp]**
- **Recommended:** *Town bell*, *Ranch arch*, *Wind pump*, *Gilded star*.
- Why: plain frontier English, short enough for the news ticker and map key.

---

## 10. Time of day (`time`)

**W35. Sky and night. [stamp] ⚠ reskin risk**
- **Recommended:** a warm, dusty high-plains day (pale blue with a buff horizon), a rose-orange dusk, and a deep starry blue-violet night. After dark it's lit only by **kerosene lanterns, porch lamps, campfires, window glow and moonlight** — no electric sign glow.
- The dark hours (20:30–5:00) are the flow's **[forced]** (`townflow/light.js`).

---

## 11. Cues (`cues`) and voices

There are eight cues by name: start, done, blocked, error, bus, cheer, fire, police (`city/js/sound.js` `VOICES`). They are synthesised and levelled to City's loudness, as Roman's and Japan's are (`city/roman/sound.js`, `japan/sound.js`). This needs a new **Western instruments** module: fiddle, banjo, acoustic guitar, jaw harp, harmonica, cowbell, hand/anvil bell, whip, hoof and boot.

**W36. The eight voices. [taste]** Answer with "yes", or name the cues to change.

| Cue | Recommended Western | Alternative |
|---|---|---|
| start | two rising banjo plucks | two soft fiddle notes |
| done | a cowbell struck twice, the second lower, with ring | a struck triangle/bell |
| blocked | two rising jaw-harp boings (a question) | two muted banjo notes |
| error | a short falling fiddle slide | two low hammer/anvil thuds |
| bus (stagecoach pulls in) | hooves slowing on dirt, a whip crack, wooden wheels creaking and a team bell | harness bells only |
| cheer (rodeo; also landmark's only sound) | City's crowd made lower, with a fiddle-and-banjo hoedown flourish over it | the crowd only |
| fire (bucket brigade) | an alarm bell ringing and buckets/pump clanking | running boots and shouted orders (no voices, like Japan) |
| police (sheriff/posse) | a two-note bugle call | the measured rap of a nightstick on a porch post |

---

## 12. Ways (`ways`)

**W37. Streets. [stamp] ⚠ reskin risk**
- **Recommended:** **packed dirt main streets with wheel ruts and hoofprints**, planked **boardwalks** along the frontages, hitching rails, water troughs and timber poles. The walker `crossing` becomes **`'gap'`** like Edo's unmarked lanes (pedestrians cross the dirt street anywhere), not zebra stripes.
- A1: keep `'zebra'` and draw it as a row of crossing planks/stones.
- Why: City's asphalt and Roman's basalt must give way to dirt, and the frontier main street is defined by its rutted dust and boardwalks.

**W38. Lamps and decor. [stamp]**
- **Recommended:** **kerosene/oil post lamps** along the main ways, lit from dusk (amber pools); no electric street lights. Decor is hitching rails, water troughs, barrels, crates, wagon wheels, cottonwoods, cacti, telegraph poles and wanted posters. At the main-way corner of each lot, a **hitching post** as scenery (the part of Edo's kido gate).
- A1: no street lamps (as Roman/Edo), lit only by porch lanterns, windows and campfires.
- Why: lamps make the night readable and are period-correct; the dark should be warmer and sparser than Modern.

---

## 13. Traffic (`traffic`: the roster)

**W39. The roster. [taste]**

| Slot | Recommended Western | Alternative |
|---|---|---|
| car (the street's own) | riders on horseback, buckboards, pack mules and a few people on foot | wagons only (no riders) |
| bus (calls at stops) | a **stagecoach** (Concord coach, two or four horses, team bell) | a buckboard omnibus |
| lorry (calls at yards) | a **freight wagon** loaded with barrels, crates or ore | heavy ore wagon |
| walker | frontier townsfolk: hats, vests, duster coats, long dresses, some carrying parcels; lanterns after dark | none |
| rush | more riders and more people on foot (the Edo rule) | more on foot only |

- Why: these are the City slots (`city/js/traffic.js` `ROSTER`), and the frontier's street life is horses, stages and wagons rather than cars and buses.

**W40. People: drawn or modelled? [taste]**
- **Recommended:** **modelled 3D people**, with new frontier kits (cowboy hat/vest, duster, work apron, prairie dress, sheriff star) and the **People** setting (`Modelled`, `Modelled, inked`, `Drawn`), following Roman and Meiji.
- A1: **drawn (2D)** only for the first slice, like Modern; cheaper, but a jarring switch from Roman.
- A2: modelled people with no People setting.
- Why: City Roman already established modelled people for City eras; switching Modern/Roman/Western shouldn't drop to 2D.

---

## 14. River (`river`)

**W41. Bridges and boats. [stamp] ⚠ reskin risk**
- **Recommended:** **timber trestle bridges** and a **covered bridge** where streets cross (one to three spans of timber beams/piles); boats are **flatboats, poled keelboats and canoes** (no steamboats — leave steam to Industrial). Dirt/timber quays in town, earth banks in the country; the waterfall is kept.
- A1: include one **small sternwheeler** as the river's largest boat.
- Why: City's steel truss bridges and cargo boats must go; a timber covered bridge is the frontier's image and is unmistakably pre-steel.

---

## 15. Zoning and industry (`zoning`)

**W42. Works for an industrial lot (City: factory / power station / refinery / grain mill / depot). [stamp]**
- **Recommended:** frontier resource works:
  - **factory** → **stamp mill** (ore-crushing mill with a water/sweat wheel or battery of stamps);
  - **power station** → **mine headframe** (timber shaft tower with winding hoist);
  - **refinery** → **smelter** (small adobe/timber furnace with a low stack — the one chimney frontier mining needs);
  - **grain mill** → **sawmill** (timber mill, sawdust and saw blade working while agents work);
  - **depot** → **stockyard/freight pens** (pens, loading chute and ramp).
  - Industrial **estate** (a cell of suburb or country zoned industrial) → a **mining camp**: headframe, ore carts, tailings and timber shacks.
- A1: keep City's works kinds but clad in timber (too close to Industrial, so avoid).
- Why: it mirrors `japan/works.js` `KINDS` and gives the industrial zone a frontier mining/logging identity rather than City's factories.

**W43. How do the other zones show? [taste]**
- **Recommended:** **Asia/Roman's yard-piece model**: agents stay in their Western building and the headquarters stays (courthouse/mine office); each lot shows one **yard piece per zone** by seed (`city/roman/yards.js` pattern):
  - **Residential:** false-front row house / adobe cottage / boardwalk kitchen garden / well and wash yard / boarding house.
  - **Commercial:** general-store porch / saloon / assay office / newspaper office / bank front.
  - **Harbor:** timber wharf / flatboat landing / river warehouse / fish-drying rack / ferry landing.
  - **Civic:** schoolhouse / church / jail / town hall / doctor's office.
- A1: **City's model**, a zone set (20 new ladder buildings). Faithful to Modern, but a huge build and loses the one shared building silhouette.
- Why: Roman chose the yard-piece model for the same reason; it keeps the build shippable and matches the other City non-Modern era.

**W44. Zone names in Western words. [stamp]**
- **Recommended:** Downtown → *Main street*, Industrial → *Mines*, Residential → *Houses*, Commercial → *Stores*, Harbor → *Riverfront*, Civic → *Civic*.
- Why: plain frontier words; the `zones` option labels are what a player sees in the block's card.

---

## 16. Suburbs and country (`country`)

**W45. Suburbs. [stamp]**
- **Recommended:** small clapboard houses, board fences, kitchen gardens, a windmill pump or two, cottonwoods, telegraph poles along the lanes and the occasional barn. Where lanes leave town, a **ranch gate** or **rail fence** lines the way.
- A1: leave out the wind pumps and keep houses, fences and cottonwoods only.
- Why: `landOf` and the houses pattern are City's; the scene should read frontier, not Modern's suburbs.

**W46. Country. [stamp]**
- **Recommended:** open **ranch land**: grazing cattle and horses, wheat/rye fields, haystacks, cottonwoods along creeks, wind pumps, fences (barbed-wire posts at the edges), farmhouses with pitched roofs and barns; no factories. Fields and lanes in the palette's dust/earth colours.
- A1: keep mostly unbroken prairie with cattle and windmills (sparser).
- Why: `country.js` already draws fields/farms; frontier ranch country is a clean substitution for Modern's farms.

---

## 17. Rim (`rim`)

**W47. The island's rim. [stamp]**
- **Recommended:** City's island layers recoloured; where streets run off the edge, the cut shows **dirt-road layers** (packed earth, gravel, rock), not mains and cables.
- A1: plain recoloured layers.
- Why: follows `japan/rim.js` and Roman's `city/roman/rim.js`.

---

## 18. Optional features (`keeps`)

**W48. Supply network. [taste]**
- **Recommended:** **dropped (`supply: false`)** — no electric grid, no pylons/plants. City's pylon, wind turbine, substation, nuclear plant and construction site? (construction site maps to Builders' site, W25m) stay *kept, not drawn* under Western; the town's night is lanterns, campfires and windows only. This keeps Western clearly distinct from Industrial and Modern.
- A1: keep supply as a **waterworks**: wind pumps, water tanks/cisterns and artesian wells strung by pipes; a fed lot gets a hand pump/trough at its door and lit porch lanterns. (More build; adds a Water row.)
- Why: Roman kept supply as an aqueduct; but the frontier's most iconic infrastructure is water and wind, not electricity. Dropping it also keeps Industrial's steam/electric grid special.

**W49. Railway. [taste]**
- **Recommended:** **dropped (`railway: false`)** — track is kept, not drawn. The stagecoach and freight wagon carry the traffic; the railroad belongs to Industrial.
- A1: keep a small rail spur with a handcar/dinky engine at the end of the frontier.
- Why: #97 says Western is wooden buildings, dirt streets and wagons, distinct from Industrial; keeping the railway out preserves that difference.

**W50. Seasons. [stamp]**
- **Recommended:** `seasons: false`, as City, Roman, Edo and Sengoku.
- A1: keep seasons with a dusty summer and snowy winter.
- Why: City doesn't keep seasons today; no need to add the third optional feature for this era.

---

## 19. Settings (genuine either/or only; §2.3, §7)

**W51. Palette (three, like Roman's). [taste]**
- **Recommended:**
  - **A · Dust and timber** (default): sun-bleached clapboard, barn red and ochre false fronts, raw timber, buff dirt streets, sagebrush greens, a warm amber lantern night.
  - **B · Painted false fronts**: saturated frontier paints (turquoise, oxide red, mustard, cream) under a bright high-plains blue sky, a deep violet night.
  - **C · City's ground, frontier materials**: City's lawns, sky and night kept, only the ground/buildings remapped to dust, timber and painted boards.
- A1: B as **Desert adobe** (sand, terracotta and turquoise).
- Why: the same three-idea shape as Roman and Meiji; C keeps Western sitting comfortably beside Modern.

**W52. Words: is there a Words setting? [taste]**
- **Recommended:** **no Words setting** — Western's words are plain English (with Spanish loans like *corral, adobe, plaza, canyon* left as English). The sheet has `agentPlain`/ui plain words as usual.
- A1: add a Words setting: **Spanish with gloss / English** (e.g. *presidio, rancho, cabildo*).
- Why: unlike Latin or Japanese, frontier English needs no second display language; no setting unless the owner wants one.

**W53. Other settings. [taste]**
- **Recommended:** **People** (if W40 = modelled, with `Modelled / Modelled, inked / Drawn`) and **Police** (W23) only. No Celebration setting unless W33-A2.
- Why: the spec says no new settings without a genuine either/or.

**W54. Does City's theme-level Ambience and Tunes apply to Western? [stamp]**
- **Recommended:** yes — City already gained theme-level Ambience/Tunes with Roman (`romanOwn`); Western uses the same City-level toggles (shown only while an era with them is worn) and gets its own ambience and score (W58–W59). Modern stays silent.
- Why: it's the existing City theme-level extra; no new UI needed.

---

## 20. Words (sheet `words`, `labels`, `short`, `news`, `traffic`, map key)

**W55. Nouns. [taste]**

| | City Modern | Recommended Western | Alternative |
|---|---|---|---|
| lot | block | **block** (or *town lot* in prose) | square |
| hall | hall | **courthouse** ("Move courthouse") | town hall |
| agent | tower | **storefront · building** (plain: *building*) | false-front · building |
| ticket | tickets 🎟 | **dollars**, with a gold/copper **dollar coin** icon (an eagle/star) | scrip |
| empty title | (City's) | "The main street is quiet" | "The town is quiet" |
| canvas label | (City's) | "Isometric frontier town of running agents" | "Isometric Western town of running agents" |

- If W20 chooses the works-office rule, the industrial HQ's card says *mine office*.
- The GLOSSARY's **Ticket** entry would gain "Western says dollars".

**W56. State labels. [taste]**

| state | City Modern | Recommended Western |
|---|---|---|
| thinking | Thinking | **Pondering** |
| tool | Working | **Working** |
| responding | Replying | **Writing** |
| blocked | Needs you | **Held up** |
| done | Finished | **Finished up** |
| idle | Idle | Idle |
| error | Error | **Trouble** |
| asleep | Asleep | Asleep |
| rested | At rest | **Closed up** |

- Counts bar: *working · held up · idle · trouble*.
- A1: change more labels (thinking → *Figuring*, blocked → *Waiting on you*, done → *Done for the day*).

**W57. News ticker, traffic card and map key wording. [stamp]**
- **Recommended:** derive them mechanically, as `roman/key.js` and `edo.js` do. Examples: "{town}'s storefront adds a false front"; "A new agent stakes a claim on {town}"; "A rider, buckboard and stagecoach are on the street"; "Lantern on a porch post".
- Why: no new rules; it keeps the map key and cards in the sheet's voice.

---

## 21. Ambience and score

**W58. Ambience (only if W54 = yes). [taste]**
- **Recommended:**
  - a **rooster** at dawn (5:30);
  - **coyote howls** after dark, from the edge of town;
  - a **windmill's creak and pump** when zoomed in close by day;
  - **horses' hooves and wagon wheels on dirt** on the main way by day;
  - a **hammer on an anvil** from an industrial lot by day;
  - **river frogs and lapping water** on the river.
- These play 6 dB under the bus cue, at most one every 20–40 s (japan-theme.md §3.5).
- A1: add a faint **telegraph sounder** from a telegraph pole/office.

**W59. Score (only if W54 = yes): two tunes, day and night. [taste]**
- **Recommended:**
  - *Main Street Saturday* (by day): fiddle and banjo with guitar and jaw harp, in D Mixolydian/pentatonic, at 104.
  - *Lanterns on the Prairie* (after dark): solo harmonica with soft guitar and a distant fiddle, in A Dorian/minor, at 60.
- Written for the theme and synthesised as Roman's/Japan's are (`city/roman/score.js`, `japan/score.js`). Nothing borrowed.
- A1: day as a **brass-band frontier march** (too close to Meiji's jinta band).

---

## 22. Chrome: favicon, sheetLabel, panel

**W60. Favicon. [stamp]**
- **Recommended:** a **false-front storefront silhouette** (clapboard front, porch posts and a star/hanging sign) on a **sunset rust/orange** rounded square, with a dusty sun. Build with the same `icon()`/SVG approach as `city.js` and `japan.js`.
- A1: a **steer skull** on a fence post.
- Why: the false front is the era's unmistakable silhouette, and it matches the shape of City's favicon.

**W61. sheetLabel and Map key title. [forced]**
- `sheetLabel: 'Western'`, so the key reads **City · Western** (eras.md §3.3).

**W62. Panel palette (fixed per era; targets `data-sheet="city.western"`). [taste]**
- **Recommended:** dark **saddle-brown glass** with **turquoise** lines and accents (and a light variant through City's family rule).
- A1: **desert-sand glass** with **oxide-red** lines.
- Why: it echoes dusty timber and painted false fronts, and differs from Meiji's brick-brown/brass and Roman's purple/gilt.

---

## 23. Goldens and cue log (new only; nothing existing re-baselined) [forced]

**W63. Shots to add. [stamp]**
- **Recommended:** mirror Roman's set in `tools/golden/golden.mjs` `SHOTS`, with the query `?theme=city&era=western`:
  - `city-western-day`, `-dusk`, `-night`;
  - `-b` and `-c` (palettes);
  - `-close` (claude:alpha-1, z 2);
  - `-zones` (ZONED);
  - `-area`, `-area-close`, `-area-view`;
  - `-far` (z 0.5) as the silhouette proof against Modern/Industrial;
  - the cue log `city-western-cues.log`.
- Add `city-western-supply` if W48 = kept, and `city-western-celebration` if W33-A2 is taken.
- Why: new eras get new shots/cue logs only; Roman set the template.

---

### Already decided (no need to ask)
- Sheet id `city.western`, era id `western`, label `Western · frontier`.
- Items built under Western are `city.western:…`, and looks go in `towns.sheetLooks['city.western']`.
- Counterparts route through the `city` anchor; direct pairs only where needed.
- Landmark hours and places, the 3×3 HQ footprint and the 10×10 grid are fixed.
- City's prices and sizes stand.
- No cars, planes, electric grid, steel high-rises, skyscrapers, motor fire engines or vans; no railway/electric supply unless W48/W49 keep them.
- New goldens only.
- Era-level keys are `malkuth.city.western.<key>` (eras.md §3, §4, §7, §9).




- yes to all
