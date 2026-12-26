# Grill: Asia · Meiji (`asia.meiji`, 1868–1912)

Questions for the session that settles Asia's **Meiji** era under the complete-sheet standard ([`docs/specs/eras.md`](../specs/eras.md) §2.4, §5). Meiji is "the industrial step after Edo" (#98: *steam and brick*). Each answer maps onto a hook or field that Edo already fills in (`public/themes/japan/edo.js`, dressed by `dressed()` in `public/themes/japan.js`). Short paths below (`japan/…`, `city/js/…`) are relative to `public/themes/`.

**How to answer.** Reply per question with `yes` (take the recommendation), `A1`/`A2` (take an alternative), or a sentence. A whole section can be answered with one `yes`.

**Tags.**
- **[forced]**: the spec, the glossary or an owner decision settles it. Confirm it.
- **[stamp]**: low-stakes, follows an Edo or City precedent. You can likely rubber-stamp it.
- **[taste]**: a real call for you.

**Ground rules, applied throughout.**
- Loosely inspired, not strict. Nothing after about 1912 appears (no cars, no neon, no concrete towers, no Taishō cafés), but scale bends.
- **Echo or contrast with Edo.** Meiji is the *same town, modernising*, so it shares Edo's bones (earth back lanes, the machiya's bays, the noren, the fire brigade's matoi, the sumo ring, the yanebune) and changes the materials and machines (brick, gaslight, iron, steam, rickshaw, telegraph).
  - Each question marks ↔ **echo** where it keeps an Edo idea in Meiji dress, and ⇄ **contrast** where Meiji deliberately breaks from Edo.
  - Where the two sheets share a step (same ladder table, same yard slots), switching Edo ↔ Meiji should feel like a time-lapse of the same house.
- Meiji is Asia's, not City's: its industry must not read as City's (future) Industrial era. Meiji's machines are imported and small, set among tile roofs, never a smokestack city.

---

## 0. Identity

**M1. Which part of Meiji? [taste]**
- **Recommended:** **mid-to-late Meiji, about 1872–1905**. Ginza Brick Town (1872–77), gaslight (1874), rickshaws, horse omnibuses, the first railway (1872), telegraph poles, a pseudo-Western (*giyōfū*) public building in every town, a silk mill, and kimono mixed with bowler hats and Western umbrellas.
- A1: early Meiji, about 1868–1880. Rawer: mostly Edo still, with the first brick, telegraph and rickshaws, and no electricity.
- A2: late Meiji, about 1895–1912. Electric trams, electric light, steel and a more Western town. This drifts toward Shōwa's turf.
- Why: the middle of the era is the one with the clearest visual signature, and it leaves Shōwa room.

**M2. Label, dates and id. [forced]**
- `label: 'Meiji'`, `era: { label: 'Meiji', dates: '1868–1912' }`, sheet id `asia.meiji`, era id `meiji` (eras.md §5 table, §3.1). It's listed after Edo.

**M3. Description. [stamp]**
- **Recommended:** "A brick-and-gaslight town that grows with the day's work".
- A1: keep Edo's "A castle town that grows with the day's work".

---

## 1. The agent's building (`building`)

**M4. What is an agent? [taste]**
- **Recommended:** ↔ a **shophouse** (*shōka*) that modernises as it grows. It starts as Edo's timber machiya and acquires a brick front with an arcade, then an upper floor with a veranda, then a corner tower, after the Ginza Brick Town houses and *giyōfū* shops.
- A1: a **Western-style house** (*yōkan*) from the start. This is a cleaner Western look, but switching from Edo loses the "same house, modernised" link.
- A2: a **brick mill with a chimney** rising. This is industrial on every lot. It's too close to works and to City's future Industrial era.
- Why: the user asked for the industrial step after Edo. A house that literally converts from timber to brick is that step, at a scale that reads.

**M5. The ladder. [taste]**
- **Recommended:** ↔ **Edo's exact token table** `[0, 15K, 40K, 70K, 110K, 170K, 280K]`, so an agent at a given step is the same house in both eras. The steps:
  1. 1 bay, a timber machiya with a brick party wall;
  2. 2 bays, a brick front with an arcade (colonnade) at the street;
  3. an upper floor with an iron-railed veranda;
  4. 3 bays;
  5. a **brick warehouse** behind (⇄ Edo's plaster kura);
  6. a **corner tower with a cupola**;
  7. a second brick warehouse.
- A1: Edo's table but 5 steps (drop the warehouses).
- Why: one table means Edo ↔ Meiji is a time-lapse of the same house, and the news steps parallel Edo's (`japan/edo.js` `news.steps`).

**M6. Kinds (shown by their trades, as Edo's are). [taste]**
- **Recommended:** ↔ trades by their wares, with the new trades of *bunmei kaika* (civilisation and enlightenment):
  - **raw silk** (export bales);
  - **tea** (export chests, ↔ Edo tea);
  - **Western goods** (*yōhin*: umbrellas, hats, lamps);
  - **bakery** (*anpan* loaves; Kimuraya, 1874);
  - **photographer's studio** (a glass skylight roof).
- A1: swap the bakery for a **newspaper office**. The bank stays out of the kinds and goes to a yard piece.
- Why: these are Edo's mechanism (`kindsOf`, `titles`, wares kept in their own colours under every palette) with the era's new trades.

**M7. A special kind (Edo's pagoda: always in Change look, own ladder, fixed weight). [taste]**
- **Recommended:** ↔ **keep the pagoda**, rarer, at **1 in 16** (Edo is 1 in 12). The anti-Buddhist purges of early Meiji thinned temples, so it should be rarer, not gone.
- A1: a **clock tower** (*tokeidai*, after Sapporo's, 1881) as the special kind, with its own ladder (tower, clock face, belfry, lightning rod). This is lovely, but it competes with the HQ (M18) and the 120 h landmark (M33).
- A2: a **mission chapel** (Christianity was tolerated after 1873).
- Why: the pagoda also keeps `growthOf`'s pagoda branch in `japan/building.js` working unchanged.

**M8. Crowns. [stamp]**
- **Recommended:** 6, with Edo's familiar ones kept:
  1. plain ridge;
  2. ↔ rooftop shrine;
  3. ↔ fire-watch ladder;
  4. ⇄ cupola;
  5. ⇄ weathercock and lightning rod;
  6. ⇄ chimney pots on a stove flue.
- A1: swap the fire-watch ladder for a small **clock face**.
- Why: half Edo and half new says "transition" on every roof.

**M9. Band (model colour). [taste]**
- **Recommended:** ↔ the **noren stays** on the shop front, and ⇄ a striped **canvas awning** above it. The band colour is on the awning.
- A1: the noren only (identical to Edo).
- A2: the awning only.
- Why: the noren and awning side by side is the Meiji street (Kiyochika's prints of brick Ginza). The colour sits on the newer thing.

**M10. Band colours (8). [taste] ⇄**
- **Recommended:** **aniline** colours, loud where Edo's are muted: aniline red, mauve, Prussian blue, emerald, chrome yellow, indigo, tea brown, black.
- A1: Edo's 8 dyes unchanged (`bands` in `japan/edo.js`).
- Why: imported synthetic dyes, and the "Meiji red" of prints, are the era's colour story. The contrast with Edo's 48-browns restraint is the point.

**M11. Sign (harness glyph). [stamp]**
- **Recommended:** ⇄ a **hanging signboard on a wrought-iron bracket** over the door, in place of Edo's standing andon.

**M12. Beacon (the state sign). [stamp]**
- **Recommended:** ↔⇄ a **gas lamp on an iron bracket** off the highest roof, in place of Edo's lantern up a pole. It's lit, blinks when the agent needs you, and is unlit when idle (`LIT_STATES` in `japan/key.js`).
- A1: an electric bulb on a pole. That's late Meiji.

**M13. Working sign. [stamp]**
- **Recommended:** ↔ the next bay in **bamboo scaffolding**, with ⇄ brick hods going up.

**M14. Subagents (`o.minion`). [taste]**
- **Recommended:** a **rickshaw** (*jinrikisha*, invented 1869) with its hood in the agent's band colour.
- A1: a **bicycle messenger**. That's 1890s and later.
- ⚠ Finding: Edo and Sengoku currently draw City's van for subagents (`japan/building.js:45` falls through to City's `drawAgent`, and `city/js/skyline.js:406` draws `drawVan`). Meiji must override it. Should Edo also get a kago runner as a separate fix?

## 2. What it shows (`shows`)

**M15. Particles, overlay and rings. [stamp]**
- **Recommended:** City's, as Edo uses them, plus a curl of coal smoke from the chimney-pot crown while working.

## 3. Flag (`flag`)

**M16. A group's mark by each chat's building. [taste]**
- **Recommended:** ↔ **nobori**, as Edo has them. It's familiar, and the group colour reads.
- A1: ⇄ a **Western flag on a staff**: a swallow-tailed pennant in the group colour.
- Why: the flag is UI-ish, and switching era shouldn't change how you spot your group. A1 is the "make it feel new" option.

## 4. Area (`area`)

**M17. A group's Area. [stamp] ⇄**
- **Recommended:** a **brick-paved square** with a **gas lamp**, a **cast-iron railing** and a **newspaper board** (in place of Edo's kōsatsu) as its sign. **No kido gate**: Meiji abolished the ward gates (1872). The building is `drawAreaFor` (`japan/area.js`).
- A1: keep the kido, as Edo's.

## 5. Headquarters (`headquarters`)

**M18. What stands as the HQ? [taste]**
- **Recommended:** ⇄ the castle is gone (the abolition order of 1873). In its place, on ↔ **the keep's old stone base**, stands a **giyōfū government office** (*kenchō*): two storeys of white stucco with quoins, a central porch, and an **octagonal cupola tower** (after the Kaichi School, 1876). The project's colour hangs as a flag on the cupola. It fits City's 3×3 footprint.
- A1: ↔ the **keep stands, garrisoned**. It's Edo's keep with an army flag and a brick barracks in the yard.
- A2: **make it a setting**: *Prefectural office* or *Keep garrisoned* (like Edo's Keep: *Standing / Base only*). AGENTS.md prefers switchable variants where two are reasonable.
- Why: Edo's **Keep: Base only** already shows the stone base alone. Meiji putting a Western office on that base is the clearest single image of the era.

**M19. Per-project variation. [stamp]**
- **Recommended:** by seed, the cupola is octagonal, square or domed, with 2 or 3 bays each side (as `japan/keep.js` varies tiers).

**M20. On zoned lots. [forced]**
- The HQ never changes with zone. Agents stay shophouses and the zone shows as a yard piece (GLOSSARY **Zone** and **Yard piece**: "On Asia it picks a yard piece").

## 6. Responders (`responders`)

**M21. Error. [stamp] ↔⇄**
- **Recommended:** the town fire brigade, ↔ in hanten jackets with the **matoi** planted (as Edo), now with ⇄ a **hand-hauled steam pump** puffing. At night a lantern hangs on the matoi.
- A1: the brigade with a hand pump only (*ryūdosui*). That's closer to Edo.
- Traffic words: `fire: ['fire brigade', 'fire brigades']`.

**M22. Waiting on you. [stamp] ⇄**
- **Recommended:** a **patrolman** (*junsa*, from 1874) in a dark Western uniform and peaked cap, with a sabre at his hip and a lantern after dark, at the shop front. He takes the place of Edo's dōshin.
- A1: a **telegraph boy** with a message, waiting for your reply.
- Traffic words: `police: ['patrolman', 'patrolmen']`.

**M23. Police setting (`unit` or `pair`). [stamp]**
- **Recommended:** ↔ keep it, as Edo and Sengoku have it: "A unit across the road, lanterns lit" or "Two at the kerb". It's already wired through `setPeople(people, police)`.

## 7. Build menu (`build`)

Prices, sizes, facings, stops and behaviour are City's **[forced]** (japan-theme.md §5.5). The tables are built with `tablesOf`, `catalogOf` and `ownKinds` (`japan/build.js`).

**M24. Rows. [stamp]**
- **Recommended:** **Buildings · Trades · Railway · Electric** if M45 keeps electricity and M46 keeps the railway. Otherwise follow Edo's **Buildings · Trades · Aqueduct**.
- Note: City files track under Industry, so a separate Railway row is optional. Folding track into Trades is fine too.

**M25. Counterpart for each City piece. [stamp]** Answer with "yes", or name the row numbers you want changed.

| # | City (price, size) | Edo today | Recommended Meiji | Alternative |
|---|---|---|---|---|
| a | Bus stop (10, 1) | Kago stand | ⇄ **Omnibus stand**: a bench under a tin-roofed shelter with a timetable board; the horse omnibus stops here | ↔ kago stand |
| b | Corner shop (40, 1) | Soba stall | ⇄ **Tobacco and newspaper kiosk** | ↔ soba stall with a gas lamp |
| c | Café (50, 1) | Teahouse | ⇄ **Coffee house** (*kahiichakan*, Tokyo 1888), a figure per agent at work | Milk hall |
| d | Pocket park (60, 2) | Garden | ⇄ **Flower-bed garden** with a cast-iron bench | ↔ Edo garden |
| e | Fountain plaza (80, 2) | Inari shrine | ⇄ **Crane fountain**: a bronze crane spouting water (Hibiya, 1905) | ↔ Inari shrine |
| f | Footbridge (100, 1×4) | Humped timber footbridge | ⇄ **Iron footbridge**, river only (streets: *kept, not drawn*) | ↔ timber |
| g | Radio mast (120, 1) | Fire-watch tower | ↔⇄ **Iron fire-watch tower** with its *hanshō* bell (iron lookouts were Meiji) | Telegraph mast |
| h | Station (150, 2) | Post-station office | ⇄ **Railway station** in giyōfū (after Shimbashi, 1872); the omnibus stops here and its board lists the running agents | Post office |
| i | Stadium (300, 3) | Sumo ring | ↔⇄ **Kokugikan**: a domed sumo hall (1909); the crowd cheers when an agent finishes | ↔ Edo's sumo ring |
| j | Water tower (90, 1, turned for colour) | Fire buckets | ⇄ **Aniline dye works**: dyed cloth on poles; turning it changes the dye (Trades) | ↔ fire buckets |
| k | Gasholder (160, 2) | Rice store | ⇄ **Gasholder**, small and brick-guide-framed (Yokohama gasworks, 1872) (Trades) | ↔ rice store |
| l | Container yard (200, 2) | Carters' yard | **Goods yard**: brick sheds where horse wagons call (Trades) | ↔ carters' yard |
| m | Construction site (140, 2) | Carpenters' raising | **Bricklayers' site** in bamboo scaffolding (Trades) | ↔ Carpenters' raising |
| n | Freight railway (6, laid) | kept, not drawn | **Narrow-gauge line** with a small tank engine and wagons, and level crossings with a keeper's hut (if M46 = kept) | kept, not drawn |
| o | Pylon (15, 1) | Well-head | **Electric pole**: wooden, with glass insulators; wires run from one to the next | ↔ well-head (if M45 = water) |
| p | Wind turbine (70, 1) | Well-sweep | **Arc lamp tower** (Ginza, 1882): brighter with more agents at work | Hydro waterwheel |
| q | Substation (180, 2) | Water chamber | **Brick transformer house** | ↔ water chamber |
| r | Nuclear plant (450, 3) | Tamagawa water gate | **Coal power station**: brick, twin chimneys, smoke rising with more agents at work (Asakusa, 1895) | **Keage hydro station** (Kyoto, 1891): penstocks and a brick turbine house |

- Watch row k: a gasholder is City's own piece kept as itself. It's era-true, but say if it feels like a reskin and take the rice store.

**M26. Edo's and Sengoku's own pieces under Meiji (direct pairs). [stamp]**
- **Recommended:** ↔ Edo's bathhouse → a **sentō with a brick chimney**. ↔ the Noh stage → the **Noh stage** (Noh was revived under Meiji patronage). Both use `direct` pairs, which Edo and Sengoku already do between each other.

**M27. A piece of Meiji's own? [taste]**
- **Recommended:** a **beef-hotpot restaurant** (*gyūnabe-ya*, 110, 2×2). It's *the* emblem of *bunmei kaika*, with steam rising while agents work. It's kept, not drawn in City and drawn as a teahouse in Edo by a direct pair.
- A1: none.
- A2: a **Rokumeikan-style ballroom** (130, 2×2), with dancers in the windows at night.

## 8. Town pulse (`pulse`)

**M28. [stamp]**
- **Recommended:** City's pulse plus `|meiji.<palette>` on `backdropKey`, and `SEEN` kept for Ambience, exactly as `dressed()` does in `japan.js`.

## 9. Landmarks (`landmarks`)

The hours and places are fixed **[forced]**, and no landmark may copy a Build piece.

**M29. The 10 h landmark (the statue's spot). [taste] ↔⇄**
- **Recommended:** the **noon gun** (*don*, Tokyo 1871): a small brass cannon on a stone platform. It fires once at 12:00, and it replaces Edo's time bell as the town's clock. A puff of smoke shows even with Ambience off, as Edo's beam swings silently.
- A1: a **bronze statue on a granite plinth** (Western-style statues arrived in Meiji). That's honest, but it is City's statue.
- A2: ↔ keep Edo's **time bell**.

**M30. The 25 h landmark (the arch's spot, over the way in). [taste]**
- **Recommended:** a **green arch** (*ryokumon*): an evergreen-boughed celebration gate as Meiji towns built for festivals and expositions, with bunting in the project's colour and electric bulbs (or gas jets) along it at night.
- A1: ↔ Edo's **lantern gate** with a Western lettered sign added.

**M31. The 60 h landmark (the garden's spot). [taste]**
- **Recommended:** a **bandstand** (*ongakudō*, Hibiya 1905) in a small lawn. A tiny brass band plays while agents work (silent: it's drawn only).
- A1: a grove of **Somei-Yoshino cherries**, the variety that spread in Meiji, on a gravel walk with a gas lamp. ↔ This answers Edo's weeping cherry.

**M32. Celebration. [stamp] ↔⇄**
- **Recommended:** **fireworks in full colour**: reds, greens and blues, which imported chemicals made possible in Meiji, against Edo's orange-and-gold-only river fireworks (`EDO_SPARKS` in `japan/landmarks.js`). This is `useSparks(MEIJI_SPARKS)`.
- A1: a Celebration setting with *Fireworks* or *Lantern procession*.

**M33. The 120 h landmark (added to the HQ). [taste]**
- **Recommended:** the office's cupola becomes a **clock tower** with a gilt dome and lightning rod, and ↔ **gilded shachi** on its ridge ends. This is the Edo keep's crown carried onto a Western roof, as giyōfū builders did.
- A1: the clock alone, with no shachi.
- If M18-A1 (the garrisoned keep), it becomes Edo's gilded keep plus a flagstaff.

**M34. Landmark names. [stamp]**
- **Recommended:** *Don · noon gun*, *Ryokumon · green arch*, *Ongakudō · bandstand*, *Tokeidai · clock tower*. With Words: *English*: Noon gun, Green arch, Bandstand, Clock tower.

## 10. Time of day (`time`)

**M35. Sky and night. [stamp] ⇄**
- **Recommended:** Edo's sky with a faint coal haze by day. At night, ⇄ **street lamps return**: gas lamps along the main ways, with amber pools. Electric arc lamps glow white only where the grid reaches (M45). Edo has no lamps, so this is the visible night contrast.

## 11. Cues and voices

Japan's instruments (`japan/instruments.js`: shamisen, koto, taiko, bells, flute) are shared. Add a Meiji **brass kit**: cornet, bugle, clarinet, snare and bass drum, a reed organ, a steam whistle and a police whistle.

**M36. The eight voices. [taste]** Answer with "yes", or name the cues to change.

| Cue | Edo | Recommended Meiji | Alternative |
|---|---|---|---|
| start | two plucked shamisen notes, rising | ↔ shamisen rising pair, with a soft cornet doubling the top note | cornet alone |
| done | a small *rin* struck twice | ⇄ a **shop desk bell** struck twice, the second lower | ↔ rin |
| blocked | a suzu shaken twice | ⇄ a **telegraph sounder**: click-clack, click-clack | bicycle bell ×2 |
| error | two low taiko thuds | ⇄ a short falling **steam whistle** | ↔ taiko thuds |
| bus (the omnibus pulls in) | the kago set down | ⇄ hooves slowing and the conductor's **horn** (*rappa*: Meiji omnibus drivers blew one) | wheels and harness bells |
| cheer (Kokugikan) | sumo crowd with a taiko roll | ↔ the same sumo crowd, with a ⇄ bugle call at the top | ↔ unchanged |
| fire | the *suriban* fire bell | ↔ suriban, with the ⇄ steam pump chuffing under it | bell only |
| police | the constable's clappers | ⇄ a **police whistle**, two short blasts | footsteps and sabre jingle |

## 12. Ways (`ways`)

**M37. Streets. [stamp] ⇄**
- **Recommended:** main ways are **macadam** with **brick pavements** and roadside **willows** (Ginza, 1874). Back lanes stay ↔ Edo's rutted earth. Gas lamps and telegraph poles run along the main ways. **No kido** (abolished 1872).
- The walker `crossing` stays ↔ `'gap'` (unmarked streets).

**M38. Lamps (`drawLamp`). [stamp]**
- **Recommended:** **gas lamps** (Edo draws none), lit from dusk. Decor is stone lanterns (kept), postboxes (from 1871) and newspaper boards.

## 13. Traffic (`traffic`: the roster, `eraRoster` in `japan/traffic.js`)

**M39. The roster. [taste]**

| Slot | Edo | Recommended Meiji | Alternative |
|---|---|---|---|
| car | peddlers, packhorses, a few on foot | **rickshaws**, peddlers, ↔ the odd packhorse | rickshaws only |
| bus | kago with two bearers | **horse omnibus** (*noriai basha*), two horses | **horse tram** (1882) on rails drawn along the main way. It's a ground-art change only, since lanes are the flow's |
| lorry | daihachi or ox cart | **horse wagon** (*niba-sha*) with bales or crates | ↔ daihachi |
| walker | kimono, kasa, chōchin | ↔ kimono, mixed with ⇄ Western suits, bowler hats, bat-wing umbrellas and schoolboys' caps; lanterns or none after dark under the gas lamps | none |
| rush | more on foot | more on foot and more rickshaws | none |

**M40. People: modelled or drawn? [taste]**
- **Recommended:** ↔ **modelled**, with the People setting kept (Edo's default is `unlined`). Add new costumes: suit and bowler, Western umbrella, police uniform, student. Switching Edo → Meiji shouldn't drop from 3D to 2D people.
- A1: drawn only for the first slice. This is cheaper, but the switch is jarring.

## 14. River (`river`, `japan/river.js`)

**M41. Bridges and boats. [taste] ⇄**
- **Recommended:** **stone double-arch bridges** with gas-lamp posts (after Nihonbashi, 1911, and the *megane-bashi*). Boats are ⇄ small **paddle or screw river steamers** (the one-sen steamers on the Sumida, 1885) and ↔ poled cargo barges. In the evening, ↔ a **yanebune** still. The waterfall is kept.
- A1: **iron truss bridges** (Azuma-bashi, 1887). They're era-true but read as City's steel trusses, so this is a reskin risk.
- Why: Meiji's bridges must differ from Edo's humped timber and from City's steel.

## 15. Zoning and industry (`zoning`; yard pieces are **[forced]** by the Asia model)

**M42. Works for an industrial lot (`japan/works.js` `KINDS`). [stamp]**
- **Recommended:** factory → **silk-reeling mill** (brick, after Tomioka 1872) / power station → **brick kiln** (a Hoffmann ring kiln and its tall chimney) / refinery → **brewery with a brick chimney** (↔ sake brewery, now steam) / grain mill → **steam rice mill** / depot → **brick warehouse** (Yokohama red brick).
- Estate (a suburb or country cell zoned industrial): ⇄ a **foreign settlement bund**: brick warehouses and godowns along a stone quay, with hongs and flags.

**M43. Yard pieces, five per zone (`japan/yards.js` `YARDS`). [stamp]**
- **Residential:** ↔ a nagaya row / a ⇄ Western villa (*yōkan*) with a Japanese wing / ↔ a well, now with a cast-iron hand pump / ↔ a pond garden / a ⇄ student boarding house (*geshuku*).
- **Commercial:** ⇄ a **kankōba** arcade bazaar (1878) / ⇄ a **beef-hotpot** shop (or a bank, if M27 takes the hotpot) / ↔ a kabuki theatre, now with gaslit front / ⇄ a photographer's studio / ⇄ a bank (giyōfū, stone porch).
- **Harbor:** ⇄ a **steamship** at an iron pier / ⇄ brick godowns / ⇄ a **Western lighthouse** (Brunton's, white tower) / a customs house / a coal yard.
- **Civic:** ⇄ a **post office** with a red postbox / ⇄ an **elementary school** in giyōfū / ⇄ a **police box** (*kōban*) / ⇄ a telegraph office / ↔ a shrine's torii and hall.

**M44. Zone names. [stamp]**
- **Recommended:** Edo's words, with Downtown → *Brick town* (plain) and Industrial → *Mills*.

## 16. Optional features (`keeps`)

**M45. Supply network: what is it? [taste]**
- **Recommended:** ⇄ **electric light** (the arc lamp in Ginza, 1882; Tokyo Electric Light, 1887). The pieces are pole, arc lamp, transformer house and coal power station (M25o–r). A lot the grid reaches gets **electric bulbs in its windows** and an arc lamp at its door.
- A1: ↔ **modern waterworks**. Edo's aqueduct goes iron (Yokohama, 1887): iron mains, a hydrant at a fed lot's door, and a filtration plant as the source.
- A2: **gas**: lamp posts as "pylons" and the gasworks as the source. This clashes with the gasholder in Trades.
- Why: electricity is the era's big new thing. The same built pylons become well-heads in Edo and poles in Meiji, a nice time-lapse.

**M46. Railway. [taste] ⇄**
- **Recommended:** **kept** (`railway: true`). It's a narrow-gauge (3′6″) line with a small British-built tank engine and wooden wagons, and level crossings with a keeper's hut and a hand-lowered bar. Track laid in City shows as Meiji track, and track laid in Meiji is kept, not drawn in Edo.
- A1: dropped, as Edo.
- Why: the 1872 railway is the defining image of Meiji, and the spec's "industrial step" points straight at it. Spec §5 doesn't force it, so it's yours.

**M47. Seasons. [stamp]**
- **Recommended:** `seasons: false`, as Edo.

## 17. Suburbs, country, rim

**M48. Suburbs. [stamp]**
- **Recommended:** ↔ nagaya rows, ⇄ mill workers' dormitories, ⇄ telegraph poles along the lanes, and a church spire here and there at the edge (replacing Sengoku's teramachi role).

**M49. Country. [stamp]**
- **Recommended:** ↔ paddies with bunds, ⇄ **mulberry fields** (the silk boom), tea terraces, a thatched farmhouse with a silkworm loft (*kabuto-zukuri*), telegraph poles along the lanes, and the railway embankment if M46 keeps it.

**M50. Rim. [stamp]**
- **Recommended:** Japan's recoloured rim (`japan/rim.js`). Where streets run off the edge, the cut shows macadam on a stone bed and, if kept, the cable for the electric line.

## 18. Settings (genuine either/or only)

**M51. Palette (three). [taste]**
- **Recommended:**
  - **A · Brick and gaslight** (default): red brick, grey tile, white stucco, willow green, coal-haze sky, and an amber gaslit night.
  - **B · Kaika-e prints**: aniline red and Prussian blue, sharp and saturated, like Kiyochika's and Hiroshige III's prints of brick Ginza, with a deep-blue night.
  - **C · Edo's ground, Meiji's materials**: Edo palette A's earth and lawns under the new buildings, the softest transition.
- A1: C as *City's ground, Meiji's materials*, mirroring Edo's own C.
- Why: same three-idea shape as Edo (`japan/palettes.js`). C is the deliberate echo.

**M52. Words. [stamp]**
- **Recommended:** ↔ keep *Japanese with gloss* or *English*, with Edo's rules (Hepburn with macrons, no kanji in labels).
- Glossed terms: *jinrikisha, junsa, kenchō, giyōfū, yōkan, kankōba, gyūnabe, don, ryokumon, ongakudō, tokeidai, kōban, noriai basha, hanshō, matoi*.

**M53. HQ setting (from M18-A2). [taste]**
- **Recommended:** **no setting** (the prefectural office only).
- A1: **Headquarters**: *Prefectural office* or *Keep, garrisoned*.

**M54. Keep Edo's Police and People settings for Meiji? [stamp]**
- **Recommended:** yes for both (M23, M40).

**M55. Ambience and Tunes. [forced]**
- These are Asia's theme-level toggles and apply to Meiji automatically (eras.md §2.3, §7).

## 19. Words (`words`, `labels`, `short`, `news`, `traffic`, map key)

**M56. Nouns. [taste]**

| | Edo | Recommended Meiji | Alternative |
|---|---|---|---|
| lot | ward | ↔ **ward** | *ku · ward* |
| hall | keep | ⇄ **office** ("Move office"; glossed *kenchō · prefectural office*) | keep |
| agent | machiya · townhouse | **shōka · shophouse** (plain: *shophouse*) | *yōkan · Western house* |
| ticket | mon · coins (holed coin) | ⇄ **sen · coins** (decimal from 1871), with a round copper sen coin icon showing a dragon | ↔ mon |
| empty title | "The ward is still" | "The brick street is quiet" | ↔ Edo's |
| canvas label | "Isometric Edo town of running agents" | "Isometric Meiji town of running agents" | none |

- The GLOSSARY's **Ticket** entry would gain "Meiji says *sen*".

**M57. State labels. [taste]**

| state | Edo | Recommended Meiji |
|---|---|---|
| thinking | Reckoning | ↔ Reckoning |
| tool | At work | ↔ At work |
| responding | Sending word | ⇄ **Telegraphing** |
| blocked | Calls for you | ↔ Calls for you |
| done | Done for the day | ⇄ **Closed for the day** |
| idle | Idle | Idle |
| error | Ablaze | ↔ Ablaze |
| asleep | Asleep | Asleep |
| rested | Shuttered | ⇄ **Shutters down** |

- Counts bar: *at work · call for you · idle · ablaze* (↔ Edo).
- A1: change more labels (thinking → *Calculating*, blocked → *Wires for you*).

**M58. News, traffic card and map key. [stamp]**
- Derive them from the answers above, as `japan/edo.js` `news`/`traffic` and `japan/key.js` do. For example: "{town}'s shōka adds a corner tower" and "Gas lamp on a bracket off a shophouse's roof".

## 20. Ambience and score

**M59. Ambience (`japan/ambience.js`). [taste]**
- **Recommended:**
  - ⇄ the **noon gun** at 12:00, from the ward's Noon gun, else far off. ⇄ It replaces Edo's two-hourly time bell: Japan adopted Western hours in 1873.
  - ↔ a **temple bell** at dusk only.
  - a **newspaper crier's bell** (the *suzu* of extra-edition sellers) by day.
  - **rickshaw wheels and a puller's trot**, zoomed in close.
  - a **steam whistle** from the river steamers.
  - a **train whistle** from a train on screen, if M46 keeps the railway.
  - a **mill whistle** at 7:00 and 18:00.
  - ↔ **geta**, zoomed in close.
- A1: keep Edo's time-bell count as well. That's busier and less historical.

**M60. Score (`japan/tunes.js`, `japan/score.js`). [taste]**
- **Recommended:**
  - *Ginza Brick Street* (by day): a **jinta** street band (cornet, clarinet, snare and bass drum) with a shinobue doubling, in the *yonanuki* major scale (the pentatonic of Meiji school songs), 2/4 at 112.
  - *Gaslight on the Sumida* (after dark): a **violin** over koto, in *yonanuki* minor, at 66.
- A1: day as a military band march. Night as reed organ and shakuhachi.
- Why: yonanuki is the Meiji East-meets-West scale. Jinta and violin enka are the era's street sounds.

## 21. Chrome

**M61. Favicon. [stamp]**
- **Recommended:** the office's **cupola tower**: white walls, a verdigris dome and a gold clock, on a **brick-red** square. Use `icon()` in `japan.js` as the template, since Edo shows its keep and Meiji shows its HQ.
- A1: a rickshaw silhouette.

**M62. sheetLabel. [forced]**
- `sheetLabel: 'Meiji'`, so the Map key reads **Asia · Meiji**.

**M63. Panel palette (`data-sheet="asia.meiji"`). [taste] ⇄**
- **Recommended:** **brick-brown glass** with **brass** lines and accent (⇄ Edo's indigo and straw-gold), plus a light variant.
- A1: **Prussian-blue glass** with gilt lines, a cousin of Edo's indigo.

## 22. Goldens and cue log (new only) [forced]

**M64. Shots to add. [stamp]**
- **Recommended:** mirror Japan's per-era set in `tools/golden/golden.mjs`, with the query `?theme=asia&era=meiji`:
  - `asia-meiji-day`, `-dusk`, `-night`;
  - `-b` and `-c`;
  - `-close`;
  - `-zones`;
  - `-area`, `-area-close`, `-area-view`;
  - the cue log `asia-meiji-cues.log`.
- Add `asia-meiji-railway` (a fixture line with a train and a level crossing) if M46 = kept, and `asia-meiji-grid` (lit windows after dark) if M45 = electric.
- A1: also add an `asia-meiji-edo-pair`. It isn't a golden but a documented same-seed Edo/Meiji pair, to check the time-lapse read.

---

### Already decided (no need to ask)
- Sheet id `asia.meiji`, era id `meiji`, label `Meiji · 1868–1912`, listed after Edo. Edo stays the default.
- Items are `asia.meiji:…`, and looks go in `towns.sheetLooks['asia.meiji']`.
- Counterparts route through the `city` anchor, with `direct` pairs only where needed.
- Zones show as yard pieces (the Asia model).
- City's prices and sizes stand.
- Landmark hours and places, the 3×3 HQ footprint and the grid are fixed.
- Ambience and Tunes are Asia-wide.
- Keys are `malkuth.asia.meiji.<key>`.
- New goldens only. Edo and Sengoku output is untouched (eras.md §3, §5, §7, §9).

---

## Decisions (settled 2026-12-25)

All `[forced]`, `[stamp]` and `[taste]` items were settled with the owner as recommended in this brief (#121):

- **M1–M3:** Mid-to-late Meiji (~1872–1905), `label: 'Meiji'`, `era: { label: 'Meiji', dates: '1868–1912' }`, sheet id `asia.meiji`, era id `meiji`, description `"A brick-and-gaslight town that grows with the day's work"`.
- **M4–M5:** Agent building is a **shophouse** (*shōka*) that converts from timber machiya with a brick party wall to a brick arcade front, iron-railed upper veranda, 3 bays, brick warehouse behind, corner tower with cupola, and second brick warehouse, on **Edo's exact 7-step token table** `[0, 15K, 40K, 70K, 110K, 170K, 280K]` so switching Edo ↔ Meiji is an exact step-for-step time-lapse.
- **M6–M8:** Five trade kinds (**raw silk**, **tea**, **Western goods** *yōhin*, **bakery** *anpan*, **photographer's studio** skylight) plus the **pagoda** special kind at **1 in 16**; six crowns (plain ridge, rooftop shrine, fire-watch ladder, cupola, weathercock and lightning rod, chimney pots on a stove flue).
- **M9–M14:** Noren on the shop front plus a striped canvas awning carrying one of the **8 aniline band colours** (aniline red, mauve, Prussian blue, emerald, chrome yellow, indigo, tea brown, black); hanging signboard on a wrought-iron bracket; roof-bracket **gas lamp** state beacon; bamboo scaffolding with brick hods; **rickshaw** (*jinrikisha*) subagents with hood in the parent chat's band colour (Edo/Sengoku van fallback already fixed separately in #112).
- **M15–M17:** City particles/overlay/rings plus coal smoke from the chimney-pot crown while working; **nobori** group flags; brick-paved Area square with gas lamp, cast-iron railing and newspaper board (no kido gate).
- **M18–M20 & M53:** **Giyōfū prefectural office** (*kenchō*) on the keep's old stone base (seed-varied octagonal, square or domed cupola, 2 or 3 bays each side), no HQ variant setting; Asia yard-piece zoning rule applies.
- **M21–M23 & M54:** Fire brigade in hanten with *matoi* and puffing hand-hauled steam pump; patrolman (*junsa*) in dark Western uniform, peaked cap, sabre and night lantern; **Police** (`unit`/`pair`) and **People** settings kept.
- **M24–M27 & M45–M47:** `keeps: { railway: true, supply: true, seasons: false }` — electric light supply network (wooden electric pole, Ginza arc lamp tower, brick transformer house, brick twin-chimney coal power station; lit window bulbs and door arc lamp on fed wards) and narrow-gauge 3′6″ railway (small tank engine, wooden wagons, level-crossing keeper's hut and bar). Rows **Buildings · Trades · Railway · Electric**; all `M25a–r` counterparts as recommended; `M26` direct pairs (Edo bathhouse ↔ brick-chimney sentō; Sengoku Noh stage ↔ Noh stage); Meiji's own piece **beef-hotpot restaurant** (*gyūnabe-ya*, 110, 2×2, steam while working, direct pair → teahouse in Edo, kept-not-drawn in City).
- **M28–M34:** Pulse key `|meiji.<palette>` and `SEEN` for Ambience; four landmarks *Don · noon gun* (10 h, fires puff at 12:00), *Ryokumon · green arch* (25 h), *Ongakudō · bandstand* (60 h, silent brass band while working), *Tokeidai · clock tower* (120 h, gilt dome, lightning rod and gilded shachi on the office roof); full-colour Meiji fireworks (`MEIJI_SPARKS`).
- **M35 & M37–M41:** Faint coal-haze day sky and gaslit main ways at night (white arc glow on powered wards); macadam main ways with brick pavements, willows, gas lamps, telegraph poles, stone lanterns, red postboxes and newspaper boards (earth back lanes, no kido); traffic roster of rickshaws/peddlers/packhorse, two-horse omnibus (*noriai basha*), horse wagon (*niba-sha*), and mixed kimono + suits/bowlers/bat-wing umbrellas/student caps as **modelled 3D people**; stone double-arch bridges with gas lamps, small paddle/screw river steamers, poled cargo barges and evening yanebune.
- **M42–M44 & M48–M50:** Works (silk-reeling mill, Hoffmann brick kiln, steam brewery, steam rice mill, red-brick warehouse; foreign-settlement bund estate), five yard pieces per zone (`M43`), zone names (*Brick town*, *Mills*, etc.); suburbs (nagaya, mill dormitories, telegraph poles, occasional church spire), country (paddies, mulberry fields, tea terraces, *kabuto-zukuri* farmhouse, telegraph poles, railway embankment), and macadam-cut recoloured rim.
- **M51–M52 & M55:** Palettes **A · Brick and gaslight** (default), **B · Kaika-e prints**, **C · Edo's ground, Meiji's materials**; Words (*Japanese with gloss* / *English*); Asia-wide Ambience and Tunes.
- **M36 & M56–M60:** Nouns (`ward`, `office` / *kenchō · prefectural office*, `shōka · shophouse` / `shophouse`, `sen` / `coins` with copper dragon sen coin icon, `"The brick street is quiet"`, `"Isometric Meiji town of running agents"`); state labels (Reckoning, At work, **Telegraphing**, Calls for you, **Closed for the day**, Idle, Ablaze, Asleep, **Shutters down**); derived news/traffic/map key wording; all eight recommended cue voices (`M36`), Meiji ambience set (`M59`), and two-tune score (*Ginza Brick Street* jinta + shinobue in *yonanuki* major; *Gaslight on the Sumida* violin + koto in *yonanuki* minor, `M60`).
- **M61–M64:** Cupola-on-brick-red favicon, `sheetLabel: 'Meiji'`, **brick-brown glass with brass lines/accent** (+ light variant) panel palette on `data-sheet="asia.meiji"`, and new Meiji goldens (`asia-meiji-day`, `-dusk`, `-night`, `-b`, `-c`, `-close`, `-zones`, `-area`, `-area-close`, `-area-view`, `-railway`, `-grid`) plus `asia-meiji-cues.log`.
