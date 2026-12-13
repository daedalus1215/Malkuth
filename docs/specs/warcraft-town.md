# Spec: Warcraft Town, Warcraft's four races on Town flow

Charted by the map *Wayfinder: Warcraft and StarCraft on Town flow*. Every section names the ticket that decided it, and the tickets are kept in the archive outside this repository ([ADR 0002](../adr/0002-malkuth-starts-with-a-fresh-history.md)); a ticket's resolution comment holds the reasoning. Words in **bold** that are capitalised (Theme, Sheet, Race, Town flow, Town, Core feature, Optional feature, Counterpart, Landmark, Ladder, Look, Kind, Crown, Responder, Ambience, Ticket, Field guide, Figure, Seasons, Warcraft Town) are defined in `GLOSSARY.md`.

This spec holds only decisions, and the map has none left open. **The art described here is a first representation of each building and piece, enough to build from; it can be tweaked during and after the build** (the owner, 2026-11-30). Sizes, heights and details are targets, not fixed.

## 1. What is being built

Decided in *Warcraft Town: the races on Town flow as a new theme beside Warcraft*.

**Warcraft Town** is a new **Theme** that runs **Town flow** with Warcraft's races. Its key is `wc3town`. Each **Race** is a **Sheet**:

| Sheet id | Race | State in this spec |
|---|---|---|
| `wc3town.human` | Human | first, specified |
| `wc3town.orc` | Orc | later, sketched (§5.3) |
| `wc3town.undead` | Undead | second, specified ([Undead spec](undead.md)) |
| `wc3town.nightelf` | Night Elf | later, sketched (§5.3) |

- It dresses **the one shared Town**, as every Town-flow sheet does (Japan spec §3.2).
- **The existing Warcraft theme does not change** (§3). It keeps **Game flow**, its baked sprites and its saved state.
- **Its art is modelled in 3D in three.js, in the Field guide style** (§4). City, Japan and Park stay 2D Field guide, so three.js isn't spread to them.
- **Race is Warcraft Town's setting**, page-wide, kept per browser, Human by default (§9.2).
- **StarCraft** (Terran, Zerg, Protoss) is a later, separate **StarCraft Town** theme following this pattern. It is out of scope (§19).

Why: Game flow (workers raising buildings over minutes, soldiers, food, deaths) imitates the game but says little about the agents, and themes with different flows feel incohesive.

## 2. Town flow: the same seam as Japan

Decided in *Town flow: where the shared code ends and a theme begins*, *Town flow: which City features are core, optional or City-only*, *Town flow: one town per theme, or one town every theme dresses* and *City modules sorted: theme-neutral, City art, or both*. All of it is written up once in the Japan spec, and is not restated here:

- [Japan spec §2, Architecture: Town flow is the module, a sheet is the adapter](japan-theme.md#2-architecture-town-flow-is-the-module-a-sheet-is-the-adapter), and [ADR 0001](../adr/0001-town-flow-is-the-module-a-sheet-is-the-adapter.md).
- [Japan spec §3, Shared Town-flow rules (every theme)](japan-theme.md#3-shared-town-flow-rules-every-theme): core and optional features, one town dressed by every sheet, counterparts, flow words as sheet words, Ambience, landmarks.

**Warcraft Town plugs into the same seam.** Its four sheets are handed to Town flow as Japan's eras are, through `wear(sheet)`, and each supplies the data and drawing hooks of Japan spec §2.2. Town flow never knows races exist: the Race setting picks which sheet Warcraft Town hands over.

### 2.1 Blocked on Japan's Town-flow build

Warcraft Town can't be built until the shared module exists. That is the Town-flow part of *Japan on Town flow: the build*, each slice run under its drift check (*Town flow: City's golden images and a cue log*):

| Slice |
|---|
| Town flow: looks, sites and zones stores, keyed by sheet |
| Built items below the flows: one store merged from Park's and City's |
| Responders below the flows: states in, calls out |
| Town flow: the rules halves of river, rail, country and power |
| Town flow: placement, growth ladders, looks and landmarks as sheet data |
| Town flow: voices, Ambience, light and time of day from the sheet |
| Town flow: traffic and ways, with the sheet's roster |
| Town flow: wear(sheet), and city.js becomes City's sheet |
| Town flow: counterpart tables and hidden items |

**Two Town-flow additions are Warcraft Town's own, made after the seam lands**, in its own commits, so no slice of Japan's build changes:
- **`keeps.seasons`**, a third optional feature (§17).
- **Night as one multiply** over the whole map, as a way a sheet may apply its night tint, beside City's per-colour `dim` (§11.1).

A comment on *Town flow: voices, Ambience, light and time of day from the sheet* tells whoever builds that slice about both: leave room, if it costs nothing, for a sheet to say *how* night is applied (per colour or one multiply after drawing); otherwise Warcraft Town adds it later. It notes that `keeps.seasons` comes the same way and asks no change of Japan's work.

### 2.2 The 15 core features in Warcraft Town

Every sheet supplies its own version of each **Core feature** and never drops one (Japan spec §3.1). Human's version of each:

| Core feature | Human | Where |
|---|---|---|
| The agent's building | scout tower line: storeys to 700K, then guard tower, then cannon or arcane tower (Human's two Kinds) | §5 |
| What it shows | the game's own signs | §5.2 |
| Headquarters | the castle, the same every day, varied by seed; a hitching rail before it in City's car park's place | §12 |
| Responders | three peasants with a ladder run to repair; a footman marches out to stand by | §6 |
| Build menu | Buildings · Trades, paid in gold | §7 |
| Town pulse | each piece reacts as its City pair does | §7 |
| Landmarks | Paladin statue, Herald's arch, Fountain of Health, Royal crown; *Level-up light* or *Fireworks* | §15 |
| Time of day | each palette's sky and night tint, one multiply at night, lights on top | §11 |
| Cues | all synthesized: City's chimes, a horn, hammering, a fanfare and the town's own | §13 |
| Ways | cobbled roads with braziers at the junctions, dirt tracks in the country, a market square in the middle | §14.1 |
| Traffic | peasants on foot carrying loads, the handcart, supply runs and ox wagons, the lumber run; market day as the rush | §14.2 |
| River | stone arch bridges, a quay in town, barges | §14.3 |
| Zoning and industry | five works (foundry, workshop, brewery, windmill, storehouse); a wagon yard as the estate | §16 |
| Suburbs and country | thatched cottages; hedged fields, forest toward the rim, a gold mine as scenery | §14.4, §14.5 |
| The island's rim | City's layers, recoloured, with no modern pipes | §14.6 |

**Optional features:** Human drops both the railway and the supply network (*Warcraft Town's counterpart tables on the shared town*). It keeps **Seasons** (*Which Game flow pieces carry into Town flow*), as Town flow's third optional feature, `keeps.seasons` (§17).

### 2.3 A race's sheet and its modules

Made in *Fantasy step 1: the seam slice, Human becomes one sheet of many* (#26), from *which race is second, and how it starts*, decision 6.

**A race's sheet is its own file,** the way an era's is in Japan: `themes/wc3town/human.js` for Human. It holds:
- the race's data: its id, words, labels, zones in its words, its landmarks' names and hours, its castle's ring words, its music, and what it keeps
- its settings, each with its default. `wc3town/keys.js` keeps them per race and reads them from the sheet.
- its **modules**: what Warcraft Town's hooks draw it with. These are its agent's building and works, its quarters, its castle, palettes, ways, country and estate, what stands in City's car park (`carpark`: Human's hitching rail), a harbour block's basin (`basin`: §16.8), its Build menu's two rows, its landmarks, its roster, its sounds, its map key, what its pieces do, its figures, and its thinking mark. Its 3D modules (`art`) are each loaded by `import()` the first time they're drawn, so nothing loads three.js till Warcraft Town is worn.

**`wc3town.js` is the theme.** `raceTown(sheet)` builds a race's town from its sheet's modules, and it's the same for every race. Human reaches the theme only through its sheet, and a test holds the theme to that. A race draws only its own Build pieces: another race's farm is that race's to draw.

**Every race shares these** (`themes/wc3town/js/`), and none of them reads a race's files:

| Shared | File |
|---|---|
| The error's flame and smoke (§5.2) | `flame.js`, `flame-plan.js` |
| The signs: the "!", the glint, the "z". Thinking is the race's mark, handed in. | `signs.js` |
| The upgrade moment, a storey's sixths, and the walk along a step table (§5.1, §5.4). A race's Ladder and tiers stay its own. | `ladder.js` |
| The celebration's shows (§15.5). Which one a race plays is its setting. | `shows.js` |
| The eight player colours, a model's colour, the castle's colour (§11.2) | `players.js` |
| The figure rig: facings, phases, clocks, the body, the motions. A race hands in its kinds, poses, what each holds, its models and colours. | `solid/figures-math.js`, `figures.js` |
| Which race is worn, for the bake cache | `worn.js` |

**The bake cache empties when another race is worn.** A race is worn page-wide, but the cache is one per page and outlives a switch. So when the race changes, its images, its queue and what each place last showed are dropped, and a race naming a look as another does (`tower`, `works`, `castle`) is never handed the other's image. Bake keys carry no race.

**Waiting until a race needs them,** still in Human's files: the zone sets' engine (`quarters-plan.js`), the sound's instruments (`sound.js`), and the palettes' helpers (`palettes.js`). A race's busy worker is drawn by its own buildings, since where it stands depends on the building.

## 3. The old Warcraft theme: nothing read from it

Decided in *Warcraft Town: the races on Town flow as a new theme beside Warcraft* and *Which Game flow pieces carry into Town flow*, and changed by *Malkuth cut: Warcraft Town without the games, on the day*: Warcraft Town keeps none of the game's files, and the old Warcraft theme, with its Game flow, stays in the archive.

### 3.1 Nothing carries from its Game-flow town
- Warcraft Town never reads `lots`, `troops`, `rally`, `brally` or `lotRace`. `slots` (where a lot sits on the map) is shared by every theme.

### 3.2 Its own copies, and none of the game's files
- **Its colours are its own.** What it took from the old theme is copied into its own code, and nothing is recoloured: the eight player colours, with the model colour band (`wc3town/js/castle-plan.js`), and palette B's ground, beside B's night, dusk and lamplight (`wc3town/js/palettes.js`).
- **Its words are its own sheet data** (§10), Human's kept as they were.
- **None of the game's files:** no recordings, no music and no font of the game's. Its sounds are all synthesized (§13), and its titles are set in a serif (§9.1).
- The bakes inventory in *Warcraft bakes checked against what Town flow needs* is history: Warcraft Town is modelled in 3D (§4), so the gaps it found (no tier line for Orc, Undead and Night Elf, no burning strip for any race) don't constrain it.

### 3.3 What of the old theme's pieces Warcraft Town has

| Old theme's piece | In Warcraft Town |
|---|---|
| Seasons | **its own version** (§17) |
| Unit voices | **none**: its cues are synthesized (§13) |
| A worker walking out to build | **its own version:** the busy sign, a worker hammering at the lot (§5.2) |
| Scout towers upgrading | **its own version:** the storey-then-tier **Ladder** (§5.1) and the upgrade moment (§5.4) |
| Placing with B | **replaced** by Town flow's Build menu (§7) |
| Worn paths | **replaced** by Town flow's ways (§14.1) |
| Training soldiers, food, deaths and remains, lumber runs, outposts | **stay with the old theme**, in the archive |

## 4. Art: Field guide, modelled in 3D

Decided in *Races in City's art style: an inked Human tower line*.

- **Everything is modelled in 3D in three.js**: buildings, workers and moving parts. Solids are lit in **Field guide**'s three light bands and outlined in a darker shade of each part's own colour (never black).
- **Each building is modelled once, rendered once per look, and kept as an image.** What moves is drawn live on top: flags, the cannon, the crystal, smoke, the clock's hands, scaffold dust.
- **One renderer for every 3D piece**, drawn at the map's exact projection and laid on the map like a sprite (`w3frame` / `w3put` / `w3draw` in the prototype).
- **The inked 2D drawing stays only as the stand-in**, used when there's no WebGL or when a bake is over budget.
- **Solids show their own colour.** The map's projection mirrors, so solids use the opposite sides from three.js's default (otherwise boxes, spheres and cylinders show their ink instead of their fill). Lathed parts wind the other way and are fine as they are.
- **The cannon:** the prototype's 3D cannon is the design (turntable, oak carriage, an iron barrel with copper bands, traversing slowly, firing every ~7.5 s while its agent works with a flash, recoil and rolling smoke). Further polish is build-time work.
- **Workers** are **Figures**: 3D peasants posed by a rig, working a side of the tower with a bat-style swing, then walking round to another side. How they're baked is in §18.

### 4.1 Measured

From the prototype in `tools/profile`'s browser harness: zoom 2, 12 agents, dpr 1, Intel integrated GPU.

| | frame avg / max |
|---|---|
| inked 2D buildings drawn live each frame | 19.1 / 27.9 ms (11.6 without workers) |
| 3D buildings, baked per look, cached | **5.5 / 12.4 ms** (4.4 without workers) |
| 3D buildings rendered live each frame | 18.4 / 32.6 ms |

- Once cached, 2D and 3D cost the same per frame. Buildings are baked either way.
- **Bake (limit 4 ms a frame):** a tower takes 0.7–0.9 ms on average (3.2 ms at worst), which fits. The castle takes 21–29 ms on average, spiking to 68–115 ms. (Measured on the prototype's first castle, about 4.1 squares across, before *Human's headquarters* fitted it to 3×3, §12.)
- **Cache (limit 64 MB):** a key per exact zoom filled 60 MB in five zoom levels at dpr 2, for 12 towers and a castle.
- **Figures (limit 600 under 3 ms at zoom 2):** both workers fail by ~130×. A live 3D worker costs ~0.67 ms, a 2D one ~0.75 ms.

The castle, the zoom cache and the workers are what *The races' 3D bake* settled (§18).

### 4.2 Prototype
Branch `prototype/race-agent`, commit f737bb9f, never merged: `public/prototype-race-inked.html` with three.js r170 vendored in `public/prototype-vendor/three/`. `?view=build` puts inked buildings beside 3D ones; also `?grow=paced`, `?sides=fixed|approved`, `?bake=live`, `?stress=600`. Serve `public/` statically on a scratch port, never the live 4747. The state-sign variants are `public/prototype-race-agent.html` on the same branch. Where the prototype departs from the decided ladder is listed in §5.1.

## 5. The agent's building

Decided in *Town flow: what an agent is in a race*, *Races in City's art style: an inked Human tower line*, *Each race's agent building in 3D, after the Human tower line* and *Human's tower ladder: the storey count, the upgrade moment, and cannon or arcane*.

An agent is **one building of the race's own**, built up by its tokens, then changing tier past full height. Each is the project's own art in the race's spirit, not copied from the game's models. On an industrial lot it is a **works** instead (§16).

### 5.1 The ladder (every race)

Every race grows this way. No race needs a different way to grow. Human's ladder is a **fixed step table** in Town flow's existing ladder (*Town flow: placement, growth ladders, looks and landmarks as sheet data*), decided in *Human's tower ladder: the storey count, the upgrade moment, and cannon or arcane*:

| tokens | storeys | what stands (Human) |
|---|---|---|
| 0 → 20K → 40K | 0 → 1 → 2 | built up in scaffold, a storey every 20K |
| 60K | 3 | finished as a **scout tower**: round, tapering white stone with a team band at its foot, battlements and a flag |
| 220K · 380K · 540K | 4 · 5 · 6 | the scout tower, a storey taller each time |
| 700K | 7 | tier 2: **guard tower**, **keeping all 7 storeys**; a lookout and a spiked roof in the team colour, ballista bolts; apex about 156 px |
| 2M | **cannon 7 · arcane 8** | tier 3, the top: **cannon tower** (keeps all 7, its gun platform raised so it stands at least as high as the guard tower's apex) or **arcane tower** (one storey more: gold spikes to about 156, crystal to about 160). Which one is the agent's **Kind** (§5.5) |

- **Steps:** 20K, 40K, 60K, 220K, 380K, 540K, 700K, 2M. Past 2M nothing grows.
- **The storey going up stands in scaffold, all the way to 700K.** Town flow's progress to the next step drives it: the new course rises inside a timber scaffold above the battlements in sixths, and the battlements step up when it's done. This needs no Town-flow change.
- The top is 2M, City's tower PEAK: the first 60K still finishes a tower early, and the long climb to the top tier is for the biggest sessions.
- The arcane tower's crystal is a turning cut stone with three shards circling it, drawn live.

**Where the prototype differs**, as *Human's tower ladder: the storey count, the upgrade moment, and cannon or arcane* found it; all three fixed in the build (*Human: the tower ladder, its state signs and the upgrade moment*):
- It drops the cannon tower to 6 storeys (`max(2, full − 1)`). That is a bug; the cannon keeps 7.
- It draws the scaffold only below 60K (`if (!L.roofed)`), so from 60K to 700K a roofed tower just jumps a storey.
- It picks the top tier from a hash of the agent's name, not its place (§5.5).

### 5.2 State signs (every race)

Shown in the game's own signs, on and around the building (and on a works, §16):

| state | sign |
|---|---|
| busy (thinking, tool, responding) | a worker hammering at its foot; thinking adds a faint arcane spark |
| needs you (blocked) | a gold "!" bobbing above it |
| error | **3D flames** on the building, with smoke: one flame shared by every race, drawn by the shared 3D renderer |
| done | a gold glint |
| asleep | the building darkened, with a "z" |
| idle | nothing |

Not chosen: the ring and pennant state marks.

### 5.3 Each race's line

The rule: **the game's own upgrade line where it has one; tiers made up in the race's spirit where it doesn't.** Human is specified here. Undead is specified in its own sheet ([Undead spec](undead.md)), as a sequence of tiers with working names marked for the Fantasy rename (step 6 of *Wayfinder: Fantasy*). The others are sketches, to be prototyped when their sheets' turn comes.

| Race | Built by 60K | Tier 2 (700K) | Tier 3 (2M) | Source |
|---|---|---|---|---|
| Human | scout tower | guard tower | cannon or arcane tower | the game's line, specified |
| Undead | stepped mound | spire mound | spined mound | a sequence, specified in the Undead spec |
| Orc | watch tower | spiked tower | war-drum tower | made up, sketch |
| Night Elf | sapling | ancient protector | a great ancient | made up, sketch |

Considered and not chosen for what an agent is: always under construction to 500K; tiers only, with no construction; each agent its own kind of building; a soldier at a farm.

**Why Undead is second** (*which race is second, and how it starts*). The second race is there to prove the race seam, not to be the cheapest win. Undead tests the most of the sheet contract: blighted ground, stepped and sloped stone, and the game's own three-tier line. It still fits the existing kit and the humanoid rig. Orc is closest to Human and tests the least. Night Elf comes later, with kit work of its own: branching forms, and a figure that isn't humanoid for its wisp.

**A race's prototype,** when one is needed, is a single dev page on a `prototype/*` branch that's never merged, as Undead's was. It isn't a long-lived branch like `prototype/race-agent` (§4.2), which answered the questions every race shares.

### 5.4 The upgrade moment

Decided in *Human's tower ladder: the storey count, the upgrade moment, and cannon or arcane*, in place of the baked `-upgrade` strip in *What an agent is in a race*.

**Crossing a tier while you're watching** (700K or 2M, with the page open) plays about **5 s** of upgrade. A tower seen for the first time is just there at its tier (*Town flow: what an agent is in a race*).

| Time | What happens |
|---|---|
| 0–4 s | a timber scaffold rings the top, and **the new top rises out of it in baked steps**, by the same mechanism and in the same sixths as a storey going up (§5.1), so it adds no new kind of bake. Dust puffs rise live. **The agent's own busy peasant** climbs to the scaffold and hammers there instead of at the foot |
| about 4 s | the scaffold comes off, and the lists' fanfare plays, behind the Tier sound setting (§13) |

- **No extra peasants** come: three peasants with a ladder are the error responder (§6).
- **The sound sits at the end**, as in the game. It is **placed and panned from the tower**, as a map cue is, and **skipped when the tower is off screen**.
- **At 700K** the 7th storey's scaffold rolls straight into the upgrade scaffold, since both land on the same token.
- **A jump across both tiers** in one update plays one moment, to the tier reached.
- A works gains its annexes at 700K and 2M with the same moment and sound (§16.3).

### 5.5 Cannon or arcane: Human's two Kinds

Decided in *Human's tower ladder: the storey count, the upgrade moment, and cannon or arcane*, replacing the pick from the agent's id in *What an agent is in a race*.

- **The top tier is Human's two Kinds, *cannon* and *arcane*.** They differ in their whole body (dark stone or white, a copper band or a gold crown), so they're Kinds, not crowns.
- **The default comes from the sheet's look pick**, alternating by place on the lot through Town flow's look weights (1:1), so neighbours differ.
- **Change look** steps *cannon tower → arcane tower →* the five works (§16.2), then round again. Shift steps back. Looks are already kept per sheet, so nothing else is stored.
- **Below 2M the choice is kept** and the panel says what's coming: *"Guard tower · becomes an arcane tower at 2M"*. The agent's picture in its panel shows the top tier, so the click visibly does something.
- **Change crown is off for Human**, as for Japan's pagoda (Japan spec §5.2), until it has crowns of its own.

## 6. Responders

Decided in *Warcraft Town: the races on Town flow as a new theme beside Warcraft*, *Warcraft Town's counterpart tables on the shared town* and, for how they travel, *Human's ways, traffic, river, suburbs, country and rim*. The **Responder** rules are Town flow's (Japan spec §2.4).

| Trouble | Responder (every race) | Human |
|---|---|---|
| error | the race's workers come to **repair** its building | peasants |
| waiting on you | a **soldier** comes and **stands by** it | a footman |

Human's, from *Human's ways, traffic, river, suburbs, country and rim*:

| | Who | From | How they travel | At the building | At night |
|---|---|---|---|---|---|
| **Error** | **a repair party of three peasants** with hammers, one with a ladder | the castle gate of that agent's lot | on foot, running about 2.4 squares/s along the roads | they leave the road at the nearest point and go onto the lot. One climbs the ladder; all hammer at the burning tower until the error clears, then walk home | one carries a lantern |
| **Waiting on you** | **a footman**, with sword and shield | the **nearest barracks** you've built (§7); with none on that lot or its neighbours, the castle gate | marching about 1.6 squares/s | he stands at attention by the tower's door, under its gold "!", and marches back when the wait ends | he carries a torch |

- **On foot**, as peasants and footmen walk in Warcraft. Town flow's kerb parking still works: they leave the way where a vehicle would park.
- **Overflow:** as City's. Several footmen stand in a row by the door. Each error gets its own party.
- **Told apart from the busy sign** (one peasant hammering at the foot, §5.2) by the flames, by **three** peasants and by the ladder.
- **No soldiers in the traffic** (§14.2), so a footman on the road always means an agent waiting on you.
- Their sounds are in §13.

This takes over the idea in "Warcraft and StarCraft: a unit sent to agents in error or awaiting orders", which stays with the old theme as Game-flow work.

## 7. Build menu and gold

Decided in *A race's Build menu and its currency (Human and Terran first)* and *Warcraft Town's counterpart tables on the shared town*, with the second row renamed by *Human's zoning and industry: works lots and the estate* (an amendment on *Warcraft Town's counterpart tables on the shared town*).

- **Tickets are called gold** under every Warcraft Town sheet. It is the one **Ticket** balance, as Japan's eras call it *mon*.
- **Every piece is modelled in 3D**, like the agents' buildings.
- **Each Human piece takes its City pair's footprint, costs its City pair's price in gold, and reacts to agents the way its City pair does.** Prices and sizes below are City's (Japan spec §5.5).
- **Rows: Buildings · Trades.** The Buildings row holds the race's own buildings that no agent stands for, plus the pieces standing in for City's. The Trades pieces, standing in for City's industry pieces, stay in industry zones, as City's zoning requires. *Trades* is what Japan's eras call the same row; the row is not called *Works*, which means only an agent's building on an industrial lot (§16).
- The other races' menus follow the same rule when their sheets are built.

| Row | Human piece | City pair (price, size) | Behaviour |
|---|---|---|---|
| Buildings | **Waystone** | Bus stop (10, 1) | the cart stops here |
| Buildings | **Market stall** | Corner shop (40, 1) | |
| Buildings | **Tavern** | Café (50, 1) | |
| Buildings | **Village green** with a maypole | Pocket park (60, 2) | |
| Buildings | **Altar of Kings** | Fountain plaza (80, 2) | |
| Buildings | **Stone footbridge** | Footbridge (100, 1×4), river only | |
| Buildings | **Signal beacon**: a fire brazier on a tall stone post | Radio mast (120, 1) | |
| Buildings | **Barracks** | Station (150, 2) | the cart stops here; the footmen who stand by waiting agents set out from here (§6) |
| Buildings | **Tournament lists** | Stadium (300, 3) | the crowd cheers when an agent finishes |
| Buildings | **Church**, Human's own | none (110, 2×2) | one candle lit in its windows for each agent at work |
| Trades | **Banner pole** | Water tower (90, 1, turned for colour) | turning it changes its own banner through red, blue, teal and purple, at the band colours' positions |
| Trades | **Farm** | Gasholder (160, 2) | the stooks pile higher with each agent at work |
| Trades | **Lumber mill** | Container yard (200, 2) | workers call for lumber (the lumber run, §14.2) |
| Trades | **Blacksmith** | Construction site (140, 2) | hammering while agents work |

The pieces are listed in the order the deciding ticket gave them.

## 8. Counterpart table

Decided in *Warcraft Town's counterpart tables on the shared town*. Human's table only; Orc, Undead and Night Elf write theirs by the same rules when their sheets are built.

- **Through City.** Human ↔ Japan goes through City, as era ↔ era does. There are no direct pairs.
- **The Japan spec's §3.3 rules hold unchanged:** a **Counterpart** takes the exact squares and `side`; a piece turned for colour keeps its position among the four colours; whatever can't fill the footprint is *kept, not drawn*; **Looks** never translate; a drawn counterpart takes the showing sheet's name, and a hidden one keeps its own name with a note (*Pylon · not drawn in Human*).
- **Landmarks map one for one** (*Human's four landmarks and their celebration*, §15): Statue → Paladin statue, Clock arch → Herald's arch, Garden court → Fountain of Health, Spire → Royal crown. None is ever hidden.
- Zones, agents' buildings (towers and works) and headquarters are always drawn by the showing sheet.

| City | Human |
|---|---|
| Bus stop | Waystone |
| Corner shop | Market stall |
| Café | Tavern |
| Pocket park | Village green |
| Fountain plaza | Altar of Kings |
| Footbridge (river) | Stone footbridge |
| Footbridge (street) | *kept, not drawn* |
| Radio mast | Signal beacon |
| Station | Barracks |
| Stadium | Tournament lists |
| Water tower | Banner pole |
| Gasholder | Farm |
| Container yard | Lumber mill |
| Construction site | Blacksmith |
| Pylon | *kept, not drawn* |
| Wind turbine | *kept, not drawn* |
| Substation | *kept, not drawn* |
| Nuclear plant | *kept, not drawn* |
| Freight railway | *kept, not drawn* |
| *kept, not drawn* | Church |
| Public bathhouse, Noh stage (Japan's own, hidden in City) | *kept, not drawn* |

Japan's items reach Human through their City column in Japan spec §6.

## 9. Chrome and settings

Decided in *Warcraft Town's chrome and settings: picker, favicon, panels, Race*, following Japan spec §4.1–§4.3.

### 9.1 Picker, favicon, panels, chrome
- **Picker:** one entry, ***Warcraft Town***, placed **after Japan**, so the order reads *… City, Japan, Warcraft Town*. Its hint is *"A Warcraft town that rises with the day's work"*, fixed for every race.
- **Attributes:** `data-theme="wc3town"`, `data-family="city"` (City's light-panel rule), and `data-sheet="wc3town.human"` (later `wc3town.orc`, `wc3town.undead`, `wc3town.nightelf`).
- **Favicon**, one per race as sheet data, switching with Race. Human's: **the castle's keep in Field guide's flat ink**, white stone with two turrets under cones in the game's Human blue and a gold crown and flag, on a deep **Lordaeron-blue square with a thin gold rim**. It is fixed, not following the Castle colour.
- **Panel palette**, fixed per race and independent of the map's Palette, in City's dark-glass layout. **Human:** deep Lordaeron-blue glass (about `rgba(20, 30, 52, 0.9)`), with gold lines and accent (`#d9a53c`) and warm parchment text. The light variant comes through City's family rule, with Human's own gold for lines and accent. `--bg` is palette A's day sky, City's `#86c0ea`.
- **Font:** titles (the brand, the empty town's *All quiet in Lordaeron*, panel titles and the launch heading) in a serif: Georgia, Palatino Linotype, Book Antiqua or Times New Roman. Body text stays in City's sans.
- **Cursor:** the normal pointer, not the gauntlet.
- **Music:** none, so, as in Japan, the ♫ button and the Options' music row are hidden (§13).
- **Already decided elsewhere** (§10): the canvas label *Isometric Human town of running agents*; the empty town *All quiet in Lordaeron* over City's sentence; the brand *Malkuth*; City's **+ New agent**.

### 9.2 The Race setting
- **Labelled *Race***, in the Game section **directly under Theme**, shown only in Warcraft Town. It is Japan's Era control relabelled (*Warcraft and StarCraft as one theme with eras, as Japan has*).
- **Choices** in the game's own order, each with its faction as a hint: *Human · the Alliance*, *Orc · the Horde*, *Undead · the Scourge*, *Night Elf · the Sentinels*. **Only built races are listed**, with no "coming soon" entries (Japan's rule).
- **While only Human is built, the row is hidden**, since a choice of one says nothing. It appears with the second race.
- **Kept per browser** as `malkuth.wc3town.race`, overridden by `?race=` (as `?era=` and `?theme=` are). An unknown or unbuilt value falls back to **Human**, the default.
- **Switching** wears the whole sheet live with no reload (`wear(sheet)`), as Japan's Era does (Japan spec §4.2). Each race remembers its own Palette.
- **Race is page-wide**, like Japan's Era. There is no race row on the lot card and no per-lot race (`lotRace` stays the old theme's). Each item already keeps the sheet it was built in (*Town flow: one town per theme, or one town every theme dresses*).

### 9.3 Settings

From *Warcraft Town's chrome and settings: picker, favicon, panels, Race*, gathering what *Human's palette, night look and team colour*, *Human's headquarters: the castle*, *Human's four landmarks and their celebration*, *Human's sounds and Ambience* and *Seasons in Warcraft Town* decided.

| Setting | Where (Options) | Values | Default | Kept |
|---|---|---|---|---|
| Race | Game section, directly under Theme, Warcraft Town only; hidden while one race is built | Human (then Orc, Undead, Night Elf as built) | Human | `malkuth.wc3town.race`, `?race=` |
| Palette | section titled with the race's name (*Human*) | three per race (§11): A *Field guide Lordaeron*, B *The game's Lordaeron*, C *Silverpine* | A | per race, `malkuth.wc3town.human.palette` |
| Castle colour | race section | *By project*; *One colour for all your towns*, then one of the eight player colours (one select, the eight in a group); *City's free hue* (§11.2) | By project (one colour: blue) | per race, `malkuth.wc3town.human.castleColour` (`project`, `red`…`pink`, `hue`) |
| Hall, labelled ***Castle*** | race section | *Whole* (seeded, no growth), *Ring by ring* (§12) | Whole | per race, `malkuth.wc3town.human.hall` |
| Celebration | race section | *Level-up light*, *Fireworks* (§15.5) | Level-up light | per race, `malkuth.wc3town.human.celebration` |
| Car park, labelled ***Hitching rail*** | race section | *A horse for each agent*, *None* (§12.1) | A horse for each agent | per race, `malkuth.wc3town.human.carpark` |
| Tier sound | Sound section, Warcraft Town only | On, Off (§13) | On | one for all of Warcraft Town, `malkuth.wc3town.tierSound` |
| Ambience | Sound section, Warcraft Town only | On, Off (§13) | On | one for all of Warcraft Town, `malkuth.wc3town.ambience` |
| Season, In winter | Season and time of day, existing, shown when the showing sheet keeps seasons (§17.5) | as today | as today | the existing global `malkuth.season`, `malkuth.snow` |

- The race section shows the current race's values. **Each sheet supplies the wording of its own settings**, as in Japan spec §4.3: Human labels the Hall row *Castle* (its word for the hall), as Edo's is labelled *Keep*, and the Car park row *Hitching rail*.
- Panel colours, sound and the volumes stay the existing global controls and keys.
- **No Words setting** (*Warcraft Town's words: Human's lot, hall, agent and states*): every term is plain English.
- **No Flow setting** (*Warcraft Town: the races on Town flow as a new theme beside Warcraft*).
- **No Seasons setting** of its own (*Seasons in Warcraft Town, and where seasons sit in Town flow*): *always summer* in the app-wide Season is how seasons are turned off.

## 10. Words

Decided in *Warcraft Town's words: Human's lot, hall, agent and states*, with the hall's word amended by *Human's headquarters: the castle*, the zone labels from *Human's zoning and industry* and the landmarks' names from *Human's four landmarks*. Every word Town flow puts on screen is sheet data (Japan spec §3.4). These are Warcraft Town's own sheet data.

| | City | `wc3town.human` |
|---|---|---|
| lot | block | town |
| hall | hall | **castle** ("Move castle"); under the *Ring by ring* Hall setting, **keep** until 25 h, then castle |
| agent | tower | tower; the card names the tier: *scout tower*, *guard tower*, *cannon tower* or *arcane tower*; below 2M it says what's coming (§5.5). On an industrial lot, the works' name (§16.2) |
| zone | Downtown · Industrial · Residential · Commercial · Harbor · Civic | ***Market quarter*** · ***Works quarter*** · ***Cottage quarter*** · ***Merchant quarter*** · ***Harbour*** · ***Temple quarter***, in the block's card (§16.8) |
| landmarks | Statue · Clock arch · Garden court · Spire | *Paladin statue* · *Herald's arch* · *Fountain of Health* · *Royal crown* (§15) |

| state | City | Human |
|---|---|---|
| thinking | Thinking | Pondering |
| tool | Working | Gathering |
| responding | Replying | Reporting |
| blocked | Needs you | Awaiting orders |
| done | Finished | **Job's done** |
| idle | Idle | Idle |
| error | Error | **Burning** |
| asleep | Asleep | Asleep |
| rested | At rest | At rest |

- **Counts bar:** *gathering · await orders · idle · burning*.
- **Tickets** are **gold** (§7). Gold's icon is **an inked gold coin drawn in Field guide**, in place of 🎟. The game's baked icon is not used.
- **Empty town:** the heading is *All quiet in Lordaeron*, with City's sentence under it; the brand stays *Malkuth*. **Canvas label:** *Isometric Human town of running agents*.
- **The game's spoken lines are not shown.** The one exception is *Job's done*, the done label. *Work complete* is kept for the Orc sheet.
- *Town* is a glossary term, so it isn't a zone label.
- City's **+ New agent** button stays.

## 11. Palette, night and team colour

Decided in *Human's palette, night look and team colour*, with lights added by *Human's ways, traffic, river, suburbs, country and rim*, *Human's four landmarks* and *Human's zoning and industry*.

- **A palette** has Japan's shape (Japan spec §5.1): the ground's colours, a remap of the named materials (stone, plinth, dark stone, timber, plaster, beam, shingle, thatch), the night tint, the sky (day, dusk, night) and the lights' colour, plus its **seasonal swap** (§17.3). Team and project colours are **not** part of it.
- **Three palettes**, behind the Palette setting (§9.3):

| | Name | Ground and materials | Night |
|---|---|---|---|
| A (default) | *Field guide Lordaeron* | City's ground, white stone, honey timber, pale shingle; the prototype's look today | City's night and sky |
| B | *The game's Lordaeron* | the old theme's Human ground, read-only; warmer grey stone, darker timber | the old theme's night and dusk tints, read-only |
| C | *Silverpine* | cool mossy greens, slate-blue stone, grey thatch, mist in the country | the darkest, coldest night |

### 11.1 Night
- **Buildings are baked by day.** The palette's night tint is laid over the whole map as **one multiply at draw time**, and the lights are painted on top. Town flow gains this as a way a sheet may apply night, after the seam (§2.1).
- **The order:** the season's swap first, then the night multiply over it, then the lights (§17.6).
- **Lights:**
  - the castle's keep and great-hall windows, a torch each side of its gate, a lantern over each tower's door, the arcane crystal, and the signal beacon
  - **braziers at the junctions** of the cobbled roads (§14.1)
  - an iron lantern at each end of a stone arch bridge, its light in the water; a lantern at each barge's stern; the walkers' and carts' lanterns; the repair party's lantern and the footman's torch (§14, §6)
  - the Paladin statue's footlight and its hammer head's warm glow, the Herald's arch's lantern, and the Fountain of Health's glow (§15.2)
  - the braziers at the estate's corners (§16.6)
- It is dark from **20:30 to 5:00**, by Town flow's times.
- Baked night steps could be added later as a setting, if the multiply looks flat. Not decided now.

### 11.2 Team colour
Fixed rules, the same under every palette and every season (§17.3):

| What | Takes | How |
|---|---|---|
| An agent's tower or works (foot band, guard tower's cone, flag, worker's sleeves; a works' banner or awning) | its **block's castle colour** | the Castle colour setting, as its castle has it, so a project's buildings read as one player's, as in the game. Replaces the model's player colour (`modelBand`), which stays on the agent's map dot and its subagents. |
| The castle (§12), and the landmarks' banners and arms (§15) | the **Castle colour** setting | *By project* (default: the project's colour hashed into the same eight player colours), *One colour for all your towns* (one of the eight player colours, blue by default, *Warcraft Town's chrome and settings: picker, favicon, panels, Race*), or *City's free hue*. This replaces the prototype's fixed blue. |
| A Buildings piece (§7: roofs, cloth, runes, pennants) | its **nearest castle's colour** | the castle nearest it on the map, in the Castle colour setting, so a piece reads as part of that project's town; with no castle, the setting's one colour or the Alliance's blue. The maypole's ribbons and the lists' crowd stay many-coloured. |
| The banner pole (§7) | its own banner only | its red, blue, teal and purple are the first four player colours |

- Barges' sails are **plain**, never team-coloured, so the team colours keep meaning models (§14.3).

## 12. Headquarters: the castle

Decided in *Human's headquarters: the castle*.

- **What it is:** the prototype's castle, fitted to 3×3: the curtain wall, four corner towers, a gatehouse with a portcullis, the keep, the great hall, the clock tower and a barrel cart outside the gate.
- **It doesn't grow, by default.** Under the Hall setting's *Whole* (*Warcraft Town's chrome and settings: picker, favicon, panels, Race*) the castle is the same every day and varied per project by seed, as Japan's keep is (the prototype's `?cgrow=seed`).
- **The Hall setting's *Ring by ring*** (the prototype's `?cgrow=wards`) grows it instead, keeping to the landmark hours. The *keep rises* variant is dropped.

| all-time hours | under *Ring by ring* |
|---|---|
| day one | a keep on a motte inside a palisade |
| 10 h | the curtain wall and gatehouse |
| 25 h | the corner towers, and the keep's roof |
| 60 h | the great hall and clock tower |

- Under *Ring by ring*, a stage lands at the same moment as a landmark: **one celebration covers both**, at the landmark, and the new ring simply stands. The lot card names both (*Paladin statue · walls and gatehouse*) (*Human's four landmarks and their celebration*, §15.6).
- **Per project:** small seeded variation, at most about 12 combinations: the keep's height or roof, the clock tower's side, and one or two dormers. The project colour comes on top.
- **Size:** it fits City's 3×3 headquarters squares (`HQ`). The keep is raised to an apex of about 190–200 px, so it stands above a fully grown guard tower (about 156 px) and every works (§16.3), but below City's tallest tower (about 278 px). No moat or outer bailey.
- **Project colour** (from the Castle colour setting, §11.2) goes on the cone roofs, the keep's roof, the clock tower's roof, the porch gable and dormer, the banners and the flags. The walls stay stone.
- **Zones:** the castle stands on every lot, whatever its zone, as Japan's keep does. It is never swapped for a works building. On an industrial lot its zone shows round it: a packed-earth and cinder yard and a **wagon yard** outside the gate (*Human's zoning and industry: works lots and the estate*, §16.5).
- **The fourth landmark (120 h), the Royal crown,** goes on the keep, in place of City's spire, **baked as a separate piece laid over it** (§15).

**What it shows**, drawn live over the baked castle:

| Part | Shows |
|---|---|
| Flags and banners | stir in the wind |
| The clock | the real local time |
| The great hall's chimney | smokes while any agent on the lot is at work |
| The portcullis | up while any agent works; down when all are idle, asleep or at rest, or at night |
| Night lights | §11.1 |

### 12.1 Before the castle: the hitching rail

Decided with the owner in *Human: the castle squares still show City's car park* (#22).

**City's car park never shows in Human:** no painted bays, cars or lorries, under any palette, season or zone. Nothing out of its world appears (§14.6). In its place, as the **Car park** setting (labelled *Hitching rail*) has it:

| Choice | Shows |
|---|---|
| ***A horse for each agent*** (the default) | a wooden **hitching rail** where City marks out its bays, with a **saddled horse** tied at it for each car City would park there: one for each agent on the town that isn't put to rest, three at most, in the slots City fills its bays in. Each slot's coat (bay, chestnut, grey, black or dun) is seeded by the town, the same every day. |
| ***None*** | nothing, as Japan's eras do |

- **Where it stands:** in City's bays (0.9–4.5 squares across, 6.3–7.9 deep on the block), the rail toward their back so the landmarks before them (§15) don't stand over it, the horses behind it with their heads over it. Where a tower stands over the bays, City has no car park and there's no rail.
- **On an industrial block there's none:** the castle's wagon yard by its gate stands for City's lorry yard (§16.5).
- **Modelled in 3D** (§4) and baked through the shared cache, the rail and each horse a look of their own (per palette, and per coat). The rail takes snow in winter. The horses don't, as no beast does (§17.4).
- **The map key** lists *Horses at a castle's hitching rail* under *On the ways*, and nothing under *None*. City's *Cars in a block's car park* never shows.
- **What waits for the art pass** (#24): the horses' look, and whether they move (a tail swishing, a head lowered).

## 13. Sounds and Ambience

Decided in *Human's sounds and Ambience*, with the hall's click amended there (amendment) to follow the hall's word, and the tier sound's moment set by *Human's tower ladder*; changed by *Malkuth cut: Warcraft Town without the games, on the day*, which took out the game's recordings and music.

- **Sources:** every sound is synthesized, in Warcraft Town's own sound module. There are no recordings.

| Cue | City | Human |
|---|---|---|
| start | rising pair | City's own |
| done | two-tone chime | City's own |
| blocked | crossing double beep | City's own |
| error | low buzz | a low horn, every time |
| bus pulling in | bus | the cart at a waystone or the barracks: creaking wheels, and the puller rings a handbell |
| stadium cheer (also a landmark's only sound) | crowd | the tournament lists: City's crowd, led by a short fanfare |
| fire engine (error) | siren | the repair party setting out (§6): hammer knocks |
| police car (waiting) | siren | a footman setting out to stand by (§6): a short two-note call on the horn |
| tier crossed (700K or 2M) | — | the lists' fanfare without the crowd, behind the **Tier sound** setting, at the end of the upgrade moment, placed at the tower and skipped off screen (§5.4) |
| hall or tower clicked | — | nothing, as with City's buildings |

- Map cues are placed and panned, as City's.
- **Tier sound** is a deliberate exception to Japan's rule that building makes no sound (Japan spec §5.7).
- **Landmark earned:** Japan's rule; it is heard only through the tournament lists' cheer (§15.5).
- **Music:** none, so the ♫ button and the Options' music row are hidden for Warcraft Town (§9.1). The app's music player, `prepare` and the Unit responses setting stay, unused, for licensed voices and music to plug into later.

**Ambience** (one setting, On by default; the Japan spec's §3.5 rules):
- a **church bell** at dawn and dusk
- the **beacon's crackle** and the **tavern's murmur** after dark, only when zoomed in close
- **The blacksmith is left out**, because its hammering is tied to agents at work.

## 14. Ways, traffic, river, suburbs, country and rim

Decided in *Human's ways, traffic, river, suburbs, country and rim*, after Japan spec §5.4. Town flow owns the rules halves (lanes, counts, the rush, night lights, the river's course; Japan spec §2.3); these are Human's nouns and drawing. Responders are in §6.

### 14.1 Ways
- **Streets** become **cobbled roads** of grey setts, the same two squares wide. A low stone edge stands in for the kerb. There is no centre line and no zebras.
- **In the country** they go on as **dirt tracks with two cart ruts**, as City's streets narrow to lanes.
- **Paths** on the lots and in the middle are **flagstone**.
- **The middle cell** (City's park round the civic clock tower) becomes a **market square**: a stone well under a little roof, a market cross and oaks. The castle has its own clock, so there's no second clock tower.
- **Street lights** become **braziers at the junctions**, old Warcraft Human's own lamp.

### 14.2 Traffic
City's roles kept one for one, so Town flow's lanes, stops and counts need no change. Only the roster's kinds and speeds are Human's.

The roads are worked by **peasants on foot**, as workers in Warcraft go about: some with a hammer on the shoulder, some carrying a bundle of lumber or a sack of gold. Some of the traffic is still carts: the handcart, and a share of the supply runs.

| City | Human | Speed (squares/s) | Ways | At night |
|---|---|---|---|---|
| Car | **Walkers**: peasants, each with a hammer on the shoulder (2 in 5), a bundle of lumber (about 1 in 3) or a sack of gold (1 in 4) | 0.6 | roads and tracks | fewer about; each walker carries a lantern |
| Bus (stops at bus stops) | **The cart**: a covered handcart a peasant pulls empty-handed between its shafts, stopping at waystones and barracks | 0.6 | roads | a lantern on a pole |
| Lorry (works) | **Supply run**: a peasant carrying gold or lumber; one in three an **ox wagon** with sacks and barrels, its driver walking at the ox's head | 0.6, wagon 0.8 | roads and tracks | a lantern (the wagon's on a post at the bed's front, where the ox doesn't hide it) |
| Container yard's flatbed | **Lumber run**: a peasant walks to the lumber mill with a hammer on the shoulder, waits while the logs are bundled, then leaves carrying them | 0.6 | the road the mill faces | a lantern |
| Goods train | none (railway dropped) | | | |
| The rush | **Market day**: more walkers and carts | | | |

- **The loads are pose frames.** A peasant's *lumber* (three bound logs on the right shoulder) and *gold* (a sack slung over the left, gold at its mouth) are walking poses of the figure, like its ladder. So is *pull*, empty-handed with both hands forward at the hip on the handcart's shafts. At 4 facings × 8 phases each, a peasant's set grows from 100 frames to 196 (§18).

- **The rush is kept free of soldiers**, so a footman on the road always means an agent waiting on you, as Sengoku kept its signal fires out of the responders.
- **Walkers are Figures**, so they count against Park's figure limit. City's cap of 30 is fine once pose frames are baked (§18).

### 14.3 River and bridges
- **Road bridges:** **stone arch bridges** with parapets, and an iron lantern at each end, lit after dark with its light in the water. They match the Stone footbridge (§7).
- **Banks:** grassy in the country, a **stone quay** along the stretch in town.
- **Boats:** **river barges**, poled or under a single **plain** square sail, loaded with barrels, grain sacks or timber. Counts as City's. Each has a lantern at the stern at night.
- **The waterfall** is kept.

### 14.4 Suburbs
**Cottages**: whitewashed half-timber under thatch, with a wattle fence, a vegetable plot and a woodpile. They grow a cell at a time as City's do. Modelled in 3D, with **3–4 cottage kinds** baked once and reused across all cottages. They stay distinct from the Build menu's farm, church and tavern.

### 14.5 Country
- strip fields of wheat and barley, with **hedgerows**
- thatched farmsteads, sheep and cattle
- the dirt tracks with ruts (§14.1)
- **stands of Lordaeron pine and oak** thickening toward the rim, as old Warcraft's wilds do
- **a gold mine** in a rocky outcrop far out, **as scenery only**: tickets are called gold, so a working mine would read as a mechanic

### 14.6 The island's rim
**City's layers, recoloured by the palette**, as both Japan eras have them. Under each road end there is a packed-stone road bed with **no modern pipes or cables**; at most a stone drain. The river's mouth and the cloud bank are kept. Nothing out of its world appears, as Japan's rule has it.

## 15. Landmarks

Decided in *Human's four landmarks and their celebration*, after Japan spec §3.6 and §5.6. Town flow owns the timing (`TIERS`, `earned`, `watch`). None copies a Build-menu piece (§7), the church's bell, or the agent's *done* glint.

### 15.1 The four

| Hours | Place | City | Human |
|---|---|---|---|
| 10 | statue's spot, beside the door line | Statue | **Paladin statue**: a white-stone paladin on a stepped plinth, warhammer raised overhead, the hammer's head gilded, a short cloak in the castle colour |
| 25 | arch's spot, over the way in | Clock arch | **Herald's arch**: a round stone arch over the way in, a shield with the project's arms (§15.4) at its keystone, a long banner in the castle colour hanging down each pillar, and a stone herald with a trumpet on each pillar's top |
| 60 | garden's spot, front corner | Garden court | **Fountain of Health**: the game's neutral fountain, a round stone basin with a carved column, water spilling from a gilded bowl and glowing a faint green-gold, in a small paved court with a clipped hedge and two benches |
| 120 | the keep | Spire | **Royal crown**: the prototype's gilded crown on the keep's roof (a gold band with eight gold points and balls), with the gold royal spire rising out of it and a gold-fringed royal standard in the castle colour flying above |

Each keeps its City counterpart's role and shape. The statue is Human's hero, not repeating the Altar's king. The arch keeps City's project-colour band as banners; the castle already tells the time, so the arch doesn't. The garden keeps its fountain.

### 15.2 What each does
Live, over the baked piece; **none is tied to agents**:
- **Paladin statue:** still by day, with **no glint** (a glint is the agent's *done* sign). After dark it is lit from below, as City's statue is, and its hammer head gives a faint warm glow.
- **Herald's arch:** its two banners stir in the wind, as the castle's do. A lantern hangs under the arch after dark.
- **Fountain of Health:** its water runs, and its glow breathes slowly, always. After dark it is one of the lights.
- **Royal crown:** the standard flies. By day the crown is plain gold; after dark it catches the keep's lamplight.
- The statue's footlight, the arch's lantern and the fountain's glow join the night lights (§11.1).

### 15.3 How they're drawn
As the Build pieces are (§4, §7):
- Each is modelled in three.js in Field guide's light bands and own-colour ink, baked once per look, with the inked 2D drawing only as the stand-in. What moves is drawn live on top: banners, the standard, water, the glow.
- **Looks to bake:** one per palette (A, B, C) per castle colour. The arch's arms are a small per-project piece. Night is the palette's multiply, not a bake.
- **The crown is its own piece laid over the keep**, baked per palette and castle colour and fitted to the keep's seeded roof (high or tiered), so earning it doesn't re-bake the castle.
- **Height:** the crown and spire stay under about 70 px above the keep's apex (about 190–200 px), so the crowned keep stays below City's tallest tower (about 278 px), the rule Japan's keep keeps with its landmark rung. The prototype's crown is about 48 px plus the flag, which fits.

### 15.4 The project's arms
A **seeded coat of arms** on the Herald's arch: a shield in the castle colour with one gold charge picked from the project's seed (**lion, eagle, tower, crossed swords, crown or sun**). The charge is the only per-project thing in the landmarks; six charges keep the bake count small.

### 15.5 The celebration
- **Silent apart from the tournament lists' cheer** (§13). It plays only for a threshold crossed with the page open, and not under reduced motion, as City's does.
- A **Celebration** setting in the race section (§9.3):

| Choice | What you see |
|---|---|
| **Level-up light** (default) | the game's hero level-up look: golden rings swirl up round the new landmark (round the keep at 120 h) and gold motes rise from it for about 4 s, while every flag and banner on the castle flies out full |
| **Fireworks** | City's 9 rockets, launched from the castle's walls, in Lordaeron's colours only: gold, white and the castle colour |

### 15.6 Ring by ring, and two things at once
Under the Hall setting's *Ring by ring*, the castle's stages at 10, 25 and 60 h land at the same moment as the landmarks. **One celebration covers both**: the light rises at the landmark, and the castle's new ring simply stands, with no second show. The lot card names both (*Paladin statue · walls and gatehouse*).

The other races follow the same rule later: four of the race's own, none copying its Build menu, the fourth on its hall.

## 16. Zoning and industry

Decided in *Human's zoning and industry: works lots and the estate*, after Japan spec §5.4. Town flow owns zoning's mechanism; zones are shared across sheets (*Town flow: one town per theme, or one town every theme dresses*).

### 16.1 One meaning for *works*
**Works** means only what an agent is on an industrial lot, in every sheet. Human's second Build row is therefore **Trades**, not *Works* (§7).

### 16.2 Human's five works
On an industrial block each agent is a works instead of a tower. A block hands its works out in turn by place, so neighbours differ, as City's do.

| City | Human works | What rises with tokens | While working |
|---|---|---|---|
| Factory | **Foundry**: a stone casting house with a tall brick chimney, moulds and a cast bell or barrel in the yard | the chimney | furnace glow at the door, sparks and smoke |
| Power station | **Workshop**, the game's own Human building: a timber hall with a brass steam boiler and its flue, a gyrocopter or mortar on the apron | the boiler's flue stack | puffs of steam and a turning flywheel |
| Refinery | **Brewery**: copper vats under a louvred malt house, barrels stacked | the malt-kiln's cowl | steam from the cowl, a cart of barrels |
| Grain mill | **Windmill** with a granary at its foot | the mill tower | the sails turn |
| Depot | **Storehouse with a treadwheel crane**: crates, sacks and barrels stacked under a timber jib | the storehouse's floors and the crane's jib | the crane swings and lifts |

All are separate from the Trades row's lumber mill and blacksmith.

### 16.3 How a works grows
- **The race's ladder, the same as a tower's** (§5.1): built in scaffold to 60K, then its rising part (chimney, flue, cowl, mill tower, jib) gains a step every ~160K to 700K.
- **At 700K and 2M it gains an annex**, with the same upgrade moment and Tier sound as a tower (§5.4):

| Works | 700K | 2M |
|---|---|---|
| Foundry | a second furnace | a great bell cast in the yard |
| Workshop | a second boiler | a gyrocopter pad |
| Brewery | a second vat house | a tasting tavern sign |
| Windmill | a second pair of sails | a stone granary |
| Storehouse | a second crane | a covered wharf |

- **Its tallest part tops out near the guard tower's apex (about 156 px)**, always below the castle's keep (190–200 px, §12).

### 16.4 Signs and colour on a works
**The race's signs, unchanged** (§5.2): one peasant hammering at the foot (plus the works' own motion above), the gold "!", the shared 3D flames, the glint, darkened with a "z". Its block's castle colour goes on a banner or awning on each works, as on a tower (§11.2).

### 16.5 The castle's lot, zoned industrial
**The castle stays** (§12). The zone shows round it, as Japan's yard does: the plaza's flagstones become a packed-earth and cinder yard, and City's lorry yard becomes a **wagon yard**: two or three supply wagons, barrels and stacked timber outside the gate.

### 16.6 The industrial estate
A cell zoned industrial is a **wagon yard**, mapped from City's estate one for one:
- supply wagons in bays, their oxen unhitched at a trough, in place of the lorries
- stacks of crates, barrels, cut stone blocks and seasoned timber down the middle, in place of the containers
- **low ground braziers** at two corners (not on posts, so they can't be taken for the Signal beacon), lit after dark, in place of the floodlit masts

### 16.7 Zone words and Change look
- **Zone labels** in the block's card: ***Market quarter*** and ***Works quarter***, in place of *Downtown* and *Industrial* (§10).
- **Change look** goes on through the five works after the two tower Kinds (§5.5), as City's does, so any Human agent can be a works anywhere.
- **Zones stay a default** (the owner, in *which race is second, and how it starts*). A zone picks an agent's default building, towers on a Market quarter and works on a Works quarter, and Change look can overrule it, as City's does. Strict zoning, and new zones with buildings of their own, would be Town-flow changes for every theme, and they aren't planned for the races.

### 16.8 The other zones: Human's quarters
From the zone building sets. A block zoned residential, commercial, harbor or civic gives its agents that quarter's five buildings in place of towers, handed out by place so neighbours differ. They're built the way the works are:
- **The same ladder** (§16.3): scaffold to 60K, a level a step to 700K, annexes at 700K and 2M. Every one tops out under the guard tower's apex plus the works' margin (`APEX_CAP`, about 165 px), so always under the keep (§12).
- **The same signs and colour** (§16.4): the peasant, the "!", the shared 3D flames, the "z"; the model's colour on a banner, sign or flag.
- **One engine** (`wc3town/js/quarters-plan.js`): each kind is one build description, recorded for its massing, drawn flat as its stand-in, and baked as 3D solids through the bake cache (`quarters.js`, subject `quarter`). A quarter is a data module plus one entry in `wc3town.js`'s `QUARTERS`.
- **Quarters send out no wagons**; only the works do.

| Zone | Label | Its five | 700K / 2M annexes |
|---|---|---|---|
| Residential | *Cottage quarter* | thatched cottage · timber-framed townhouse · jettied tenement row · almshouse · manor house | vegetable patch / barn, shop front / dovecote, well / bakehouse, herb garden / chapel, stable / walled garden |
| Commercial | *Merchant quarter* | inn · market hall on pillars · guildhall · counting house · merchant's house and yard | beer garden / coaching yard, market cross / weigh house, banners / bell, strongroom / vault tower, warehouse / cart |
| Harbor | *Harbour* | wharf storehouse · lighthouse · shipwright's slip · customs house · fish market, on the basin's quay (below) | jetty / moored cog, keeper's cottage / bell buoy, saw-pit shed / masts, bonded store / turret, smokehouse / fishing boat |
| Civic | *Temple quarter* | chapel and belfry · scriptorium · academy · infirmary · courthouse | lychgate / churchyard, cloister / bindery, clock / observatory, physic garden / bathhouse, stocks / gaol |

**Change look** goes on through the four quarters' kinds after the works, so any Human agent can be any of them anywhere. The dev page `wc3town/test-quarters.html?set=homes|trade|harbour|civic` shows each set up its ladder beside a guard tower.

**The art pass.** Decided with the owner in *Human's art pass: which buildings to lift, and how far* (#24). The quarters' sets are lifted one family at a time (homes #31, trade #32, civic #33, the harbour #36), then the works (#34) and the cottages (#35). The tower line, the castle, the Build pieces and the landmarks stay as they are. Each lift keeps its kinds' footprints, ladder, `APEX_CAP` and signs, and replaces the old look with no setting.
- **What a lifted kind has:** a silhouette and roof that read at town zoom (1 to 1.15), and a signature of its own. The castle is the house standard.
- **Three looks** (`variants: VARIANTS` on its build), picked by its place (its block and its station), as the kinds are. They differ in roof covering (thatch, slate or tile), wall colour, and one piece placed or left out. Each is a look of its own in the bake.
- **Windows of the castle's warm glass** (`lit`), by day too. After dark, two at most glow live as the castle's do: those nearest the view (`quarters-plan.js` `litOf`), beside its door's lantern. None glow asleep.
- **Its pieces** come from `house-kit.js`: panes in frames, doors under lintels, roofs with eaves and ridge caps, thatch, stacks with pots, dormers, framing and joists. A lift that needs another adds it there.
- **Its cost:** every look stays at 120 solids or fewer, so none bakes in parts. The tenement's top steps, over that before the pass (135, 166 and 170), may grow by half at most. `test/wc3town-art-pass.test.js` holds every look to it, and every solid's material to the quarters' colours. Each lift is measured back to back with the set as it was, on the bake bench (`test-bake.html?scene=quarters`) and in the town (§18).
- **The owner signs each lift off** on the dev page before its goldens are retaken. `test-quarters.html?v=all` shows a kind's three looks, and `before=1` shows the set as it was beside each kind's row, while its lift is on its branch.
- **The Cottage quarter, lifted (#31):**
  - **Cottage:** a deep rolled thatch, red tile or slate over low walls, with a big stone stack at its gable end. It grows a wing to the lane, a lean-to, a dormer and a porch as it climbs.
  - **Townhouse:** its floors are jettied out toward the street in bigger steps, framed. A brick chimney breast runs up its side wall, under a steep gable to the street.
  - **Tenement row:** three houses, each floor out over the one below, the middle one a floor higher. Its gables and walls differ house by house.
  - **Almshouse:** a door to each room, and a light beside it, along its court.
  - **Manor house:** a cross-wing to the front, a porch, and tall clustered stacks beside its rising tower.

**The Harbour's basin.** Decided with the owner in *Human's harbour: a basin in the lot, with the quarter round it* (#23), from its prototype (branch `prototype/harbour-basin` at `a1ae07d`, never merged; `?basin=castle|shared` on the page). No lot is on the water, so a block zoned harbor gets a basin dug into it. Only Human changes: City's harbour zone keeps no water.
- **The castle's own basin:** an L before the castle's gate and down its side, on the ground the default slots never take. On the block (squares from its corner) it runs 0.3–5.1 across and 4.55–6.15 deep before the gate, and 4.2–5.1 across and 0.3–4.55 deep beside the castle. It's the same however many agents come and go, and the first column of slots backs onto it. Flooding all the lot's free ground was the other layout. On a sparse block it made a lake, with the castle and the car park on islands.
- **Whatever stands there keeps its ground,** and the water goes round it. That means the castle and its gate's forecourt (the barrel cart), the agents' buildings wherever they stand, the landmarks' places, the hitching rail's (City's bays: #22), the Build pieces, and the kerbs and street trees. A piece of water narrower than three quarters of a square, or smaller than one and a half squares, is left dry, so there are never puddles.
- **The water is the lot's ground,** with no bake. It lies below the quay by the river's dip, its far walls showing, with a dressed-stone coping round it, in the palette's river colours (§14.3). It takes the night multiply (§11.1), and in winter it stays open as the river does (§17.3).
- **Laid with the ground,** not drawn every frame. A block's basin is worked out from what stands on it, and kept till that changes. It's laid into Town flow's kept backdrop, which is laid again only when a basin's water changes shape, not whenever an agent comes or goes.
- **At its mouth,** the front basin's end toward the street, there's a lock: two timber gates, closed. Beside it a **harbour light** stands on the pierhead: a stone post with a lantern, lit after dark, its light over the night. Both are the ways' pieces, modelled in 3D and baked as theirs are (§4), each a look per palette. The light's glow is drawn live over the night. The lighthouse is an agent's building, so it stands wherever Town flow puts it.
- **Two moored barges,** the river's own (§14.3: under a plain sail or poled, never team-coloured), are placed by the town's seed. Their stern lanterns are lit after dark. They're scenery, never a signal.
- **The harbour buildings** drop their own strip of water on a harbour block. Each one bordering the basin turns its water side to it; one that doesn't stands on dry ground. Off a harbour block (by Change look) a harbour building keeps its strip, since there's no basin.
  - **How it turns:** a quarter turn at a time, so its water side (built toward -x) faces the side the basin runs along most, if that's half a square or more. Its solids, its banner, its lantern and its live motion turn with it. The turn and the missing strip join its look's bake key.
  - **In the default slots,** the first column already backs onto the side basin, so it doesn't turn. The ninth and tenth slots, before the front basin, turn to face it, and the far column stands on dry ground.
  - **On the dev page,** `test-quarters.html?set=harbour&strip=0&turn=1` shows the set turned. The five's look, lifted from boxes so they read as a harbour at town zoom, waits for the art pass (#24).
- **Walkers and responders keep their ground.** They come onto the lot from the kerb nearest a building, and the basin lies between the castle and the default slots, never between a slot and its kerb. The repair party sets out from the street by the castle, not through its gate.
- **Built in #28.** The basin is the race's own, a module in its sheet (`basin-plan.js`). A race with none has no basin, and its harbour buildings keep their strips.
- **The map key** says that a harbour light burns at the mouth of a harbour block's basin, under *Lanterns and lit windows after dark*.

## 17. Seasons

Decided in *Seasons in Warcraft Town, and where seasons sit in Town flow*, giving Warcraft Town the seasons *Which Game flow pieces carry into Town flow* carried over.

### 17.1 Where seasons sit: a third optional Town-flow feature
**Seasons are a third optional feature of Town flow, `keeps.seasons`, off by default**, added by **Warcraft Town's own build as a Town-flow slice after the seam lands** (§2.1), not inside Japan's build.
- **Town flow owns the rule:** which season it is (the calendar, the Options' Season, `?season=`); the *In winter* choice; setting Field guide's snow colour (`public/fieldguide/snow.js`, `setSnow`) for each frame and bake of a sheet that keeps seasons; passing the season to the hooks and into bake keys; showing the Options' Season section when the showing sheet keeps seasons.
- **The sheet owns** its seasonal swap and its drawing.
- City, Edo and Sengoku keep `seasons: false`, so **no Japan slice changes and City's golden images don't move.**
- The season is a calendar rule, and ADR 0001 keeps rules out of sheets.

### 17.2 Which seasons
Human has **all four, by the calendar** (winter December to February, as Park and old Warcraft have it), listed as sheet data. Orc, Undead and Night Elf may list winter and summer only when their sheets come, as the old theme does.

### 17.3 What Human's seasons look like
The old theme's look, carried into Field guide's rules:
- **Summer** is the palette as chosen.
- **Spring** turns greens fresher and lighter, puts blossom on the oaks and on farmsteads' fruit trees, and sets pink and white petals drifting.
- **Autumn:** oaks go russet and gold; pines go gold and orange in clumps (old Warcraft's turn); lawns and the strip fields go golden, the fields to stubble; leaves drift, in old Warcraft's four colours (`#c4622a`, `#d98a2c`, `#e2b244`, `#a8452a`).
- **Winter:** snow on the ground and on every neutral up-facing surface (stone tops, battlements, thatch, shingle, the castle's walls and walkways, snow-laden pines). Cobbles and tracks stay dark with slushy edges. The river is not frozen, since water never takes snow. Snow falls unless *In winter* says it only lies.
- **Never seasonal** (Field guide's rule, extended): the team colours (a guard tower's cone, the bands and flags); the castle's project-coloured roofs and banners, so whose castle it is still shows; figures; the moving parts (cannon, crystal, flags, smoke); and lit parts.
- **One swap per palette**, in Park's shape: leaf, needle, grass, blossom, ground and snow colour. Silverpine's winter is greyer and its snow bluer.

### 17.4 Seasons on 3D bakes
- **Buildings change only in winter.** Spring and autumn touch ground and greenery, which are drawn, not baked models (3D trees, if any, take the swap's colours).
- **Snow in 3D is a pass in the bake:** faces whose normal points up, and whose material is neutral, take the palette's snow colour with its own ink.
- **The season joins the bake key**, and only the current season's images are kept, as Park keeps only the current darkness step. So the 64 MB cache doesn't grow, and the turn of a season rebakes within the 4 ms budget (§18).
- **Worker pose frames never change**, because figures take no snow.

### 17.5 Settings
**No new setting.** Warcraft Town uses the app-wide **Season** and **In winter** (§9.3), so one choice covers Park, old Warcraft and Warcraft Town. *Always summer* is the way to turn seasons off. The Options' Season note gains Warcraft Town's line.

### 17.6 Seasons and night
**The season's swap first, then the palette's night multiply over it**, then the lights (§11.1). Snow at night is dimmed by the same multiply, as Field guide's `dim` does to its caps. There are no seasonal night tints.

## 18. The 3D bake

Decided in *The races' 3D bake: zoom steps, big buildings, the image cache and worker frames*, from the measurements there. **Park's limits hold:** 600 figures under 3 ms a frame at zoom 2, baking within 4 ms a frame, a 64 MB image cache.

| Question | Decision |
|---|---|
| Zoom | fixed steps at or over the view, up to the map's top zoom: **0.5, 1, 2, 3**; each look **cropped to its bounds**; never scaled up |
| Big buildings | **baked in parts**, about **40 solids a frame**, into one kept render target; canvas, render target and shaders prepared at load; no worker thread |
| Stand-in while baking | the same look at another zoom step if cached, else a **flat silhouette**; never the inked drawing |
| Workers | **baked pose frames, 4 facings × 8 phases**; next to try: team colour drawn on at draw time, so dpr 2 fits |
| Moving parts | cannon, crystal, smoke and flags **baked as steps**, not drawn live in 3D |
| Bake key | as in *Grilling: a drawn attraction's contract*: subject, band (team), zoom step, stage, phase, plus facing for figures and season for winter; stand-in is the nearest phase already baked, else the silhouette |

**The cap is soft for what's in view** (*Flicker: the bake cache throws out what's on screen at a device pixel ratio of 2*). An image drawn in the last 120 frames, about 2 s, is never thrown out to make room (`IN_VIEW_FRAMES` in `public/solid/bake-math.js`). A view that needs more than 64 MB, as a close zoom at dpr 2 does with its moving parts' phases, takes the cache over the cap, and it comes back under as the view moves on. Past four times the cap (`CACHE_CEILING`), the least recently used goes regardless. Measured on the live box's GPU (ANGLE on Mesa) at dpr 2, on the golden fixture: zoom 3 held still for 10 s threw out 23 images and baked 20 again, with stand-ins in 21 frames, and now throws out one and bakes none. A zoom sweep 0.6 → 3 → 1 went from 421 evictions and silhouettes in 55 frames to 235 evictions, all out of view, and silhouettes in 7, the cache peaking at 113 MB. Once the view settles, it's back to about 64 MB. At dpr 1 nothing changes: the view never needs the whole cap.

**Re-measured at build time,** on what later decisions added: the 3×3 castle's 12 seeded variants, the crown piece and the *Ring by ring* stages (§12); the scaffold for every storey to 700K, about 29 looks per tower over its life with one kept at a time, and the upgrade moment's baked steps (§5.1, §5.4); five works per stage (§16); four landmark pieces and six arms charges (§15); 3–4 cottage kinds and walkers as figures (§14); night (§11) and the season in the key (§17.4). The prototype's figures already stand right at 3 ms (median 3.0 by day, 3.2 at night).

**The peasant's loads (a follow-up to *Human: responders and traffic*, §14.2), measured:** the lumber and gold poses take a peasant's set from 100 frames to 164. On the figures bench (`test-figures.html?n=600&prewarm=1`, headless Chromium, canvas in software, three seeds) the cache goes from 148 images and 16 MB to 212 images and 21 MB, inside the 64 MB with nothing evicted. Each frame bakes in the same time as before (about 21 ms in software), so baking every frame up front takes about 4.5 s instead of 3.1 s. With the 4 ms budget the bakes are spread over more frames, and stand-ins show for a little longer. Drawing 600 baked figures takes 1.7 ms a frame at the median (was 1.5), under the 3 ms limit.

**The cart puller's *pull* pose**, added after that, takes the set from 164 frames to 196. Measured back to back with the 164-frame set on a busier machine (four seeds each): the cache goes from 212 images and 21 MB to 244 images and 24 MB, again with nothing evicted. Each frame still bakes in about 21 ms, so baking everything up front takes about a fifth longer. Drawing 600 figures takes 1.9–2.0 ms at the median (was 1.7–1.9), under 3 ms.

**The works and the estate (§16), measured:** each works look is its own bake (the five works, by stage, step and annex, keyed through `bk.keys(parts)`), and so is each estate piece. On the bake bench's `scene=works&sweep=1` (fifteen works at 380K, 700K and 2M, zooming 0.5 → 3 → 0.5; headless Chromium, SwiftShader, three runs) the cache holds 60 images in 14.8 MB with nothing evicted. Drawing takes 0.2 ms a frame at the median and 0.7–0.9 ms at the 95th percentile, and 2–8 frames of about 1,530 go over the 4 ms budget while a new zoom bakes. `scene=both&sweep=1` holds 148 images in 15.8 MB with nothing evicted, at 0.3 ms median and 0.9 ms at the 95th percentile, with 8–11 frames over budget. On the golden stub, aimed at the industrial block (`beta`, its castle, works and wagon yard) at zoom 2 and dpr 1, `bakeStats()` reads 135 images in 11.3 MB by day and 108 in 10.3 MB at night. Nothing is evicted or queued, and baking takes 0 ms a frame once settled. The figures bench (`test-figures.html?n=600&prewarm=1`, seeds 1–3) reads 3.4–3.8 ms at the median, with 244 images in about 25 MB, and origin/main reads the same 3.5 ms beside it on the same machine. The page imports nothing the works and the estate changed, so its rise from 1.7 ms is the machine's software renderer and the work merged since, not the works.

**Human's landmarks (§15), measured:** the Paladin statue, the Herald's arch and the Fountain of Health are baked per palette × castle colour (the fountain, which has no castle colour, per palette only), the arms per charge × castle colour, and the Royal crown per palette × castle colour × the keep it fits (three), laid over the castle's bake, which earning it never changes. Every look's key comes from `bk.keys(parts)`, its parts made in one place (`landmarks.js` `partsOf`). Measured in headless Chromium with WebGL in software (SwiftShader), on a machine busy with other work. On the bake bench (`test-bake.html?scene=landmarks&sweep=1`: each ground landmark in three palettes × three castle colours, a crown on each keep, the six charges; three runs) the cache peaks at 7.8 MB in 140 images, nothing evicted; a frame that bakes takes 2.3–2.5 ms at the median and 3.9–4.6 ms at the 95th percentile, and 2–6 of its 42–51 baking frames go past 4 ms, the longest 5.5 ms; drawing takes 0.2 ms. `scene=both` is unchanged against main measured back to back: 15.8 MB in 148 images, nothing evicted, a baking frame 1.0–1.2 ms at the median (main 0.8–1.3), with the same few frames past 4 ms on both. The figures bench (`test-figures.html?n=600&prewarm=1`, three seeds) is unchanged as well: 244 images, 24 MB, nothing evicted, drawing 2.7–3.2 ms at the median on the branch and 2.7–3.2 ms on main in the same session. Both sit at the 3 ms limit here, against 1.9–2.0 ms in the run above: that is this machine and setup today, not the landmarks, which the figures page doesn't load. In the real theme on the golden stub (a town with all four), `bakeStats()` at zoom 2 has 118–141 images and 10.0–11.7 MB across the three palettes, day and night, Whole and Ring by ring, nothing evicted.

**The Cottage quarter's lift (#31), measured** back to back with the set as it was, in headless Chromium with WebGL (ANGLE on the GPU), on a machine busy with other work. On the bake bench's `scene=quarters&sweep=1`, the four sets' kinds each at 380K, 700K and 2M: six runs of each, alternating, with 122–142 baking frames a run.
- **Baking frames:** 1.2–2.4 ms at the median after the lift, 1.2–2.1 ms before.
- **Frames past 4 ms:** 4–17 a run after (10.3 on average), 3–18 before (8.8). The same code varies more from run to run than the lift moves it.
- **The cache** peaks at 42.7 MB in 237 images, against 42.4 MB before, nothing evicted.
- **In the real theme** on the golden stub, aimed at the residential block, `bakeStats()` reads 269 images and 12.0 MB at zoom 2 (before: 270 and 11.9). At zoom 1.15 it's 274 and 12.5 MB by day, 276 and 12.4 MB at night (before: 276–277 and 12.4 MB). Nothing is evicted or queued.

**The turn of a season (§17), measured:** a building's look carries the season in its bake key only in winter (bakedSeason; joined in one place, `wc3town/js/bakery.js`), baked with the palette's snow on its up-facing faces in the shared renderer (bare: team and project colours, lit parts, water, glass, beasts, gold, the towers' thin courses); figures and moving parts never carry it; the pines and oaks carry their own season in their stage, so they alone bake again in spring and autumn. When the season turns, `bk.season` keeps only its images (and of the trees, only that season's). Measured in headless Chromium with WebGL in software (SwiftShader), on a machine busy with other work. The figures bench (`test-figures.html?n=600&prewarm=1`, three seeds) is unchanged: 244 images, 24.1–24.7 MB, nothing evicted, drawing 2.8–2.9 ms at the median (the figures carry no season). On the bake bench's `scene=both&season=winter&sweep=1` (three runs: everything baked in summer at zoom 0.5, then winter comes and the sweep runs in winter) the turn's rebake takes 19 baking frames, 1.1–1.2 ms at the median, at most one past 4 ms (5.5 ms); the winter sweep after it bakes 1.0–1.1 ms at the median, 2.4–2.7 ms at the 95th percentile, 2–3 of its 102 baking frames past 4 ms (the longest 6.7 ms), and the cache peaks at 15.8 MB in 148 images, nothing evicted: the same as `scene=both&sweep=1` in summer beside it (1.2 ms at the median, 2–5 frames past 4 ms, the longest 12.7 ms; 15.8 MB, 148 images), so only one season's images are kept. In the real theme on the golden stub at zoom 2 on the works block (works, castle, towers and landmarks), `bakeStats()` has 121 images and 11.0 MB in summer, and once the Options' Season turns it to winter with the page open, 102 images and 10.1 MB after 100 rebakes, nothing evicted; the town at zoom 1.15 settles at 133–154 images and 11.2–12.5 MB in every season and palette, by day and at night.

## 19. Held back and out of scope

**Held back:** the Orc and Night Elf sheets in full (their lines in §5.3 are sketches; their Build rows, counterpart tables, words, palettes, headquarters, landmarks, works, seasons, favicons, panels and sounds follow Human's pattern when their turn comes) — Undead's is specified in its own sheet ([Undead spec](undead.md)); baked night steps (§11.1).

**Taken up after the build** (the wrap-up, 2026-12-06): the cannon's further polish (*Races in City's art style: an inked Human tower line* → *Human: the cannon tower's further polish*); carts hauling gold from the gold mine when tickets are earned (*Human's ways, traffic, river, suburbs, country and rim* → *Human: carts haul gold from the gold mine when tickets are earned*, which must square with §14.5's scenery-only mine); a yule tree in the market square from December 1 to Twelfth Night, as a setting (*Seasons in Warcraft Town, and where seasons sit in Town flow* → *Human: a yule tree in the market square, December 1 to Twelfth Night*).

**Out of scope:**
- **StarCraft Town** (Terran, Zerg, Protoss): a later, separate theme following this pattern (*Warcraft Town: the races on Town flow as a new theme beside Warcraft*). When it comes, the caution in *Each race's agent building in 3D, after the Human tower line* stands: don't put a command center, hatchery or nexus on every lot beside the town's own hall.
- **Any change to the Warcraft theme** or its Game flow (§3.1). Game-flow work on it, such as the unit sent to agents in trouble and the NEXT.md soldier ideas, stays with that theme. New Game-flow features stay paused until this spec lands.
- **Park**, which keeps its own flow.
- **three.js beyond the races.** City, Japan and Park stay 2D Field guide.

## 20. Reconciliations made while writing this spec

- **Superseded in part: *Warcraft and StarCraft as one theme* by *Warcraft Town: the races on Town flow*.** *Warcraft and StarCraft as one theme with eras, as Japan has* put a Race setting on the existing Warcraft and StarCraft themes, drew the races "inked with 3D moving parts", and kept all seven races with Human and Terran first. *Warcraft Town: the races on Town flow as a new theme beside Warcraft* moved Race onto the new Warcraft Town theme, left the old theme with no Race setting, and moved StarCraft to a later theme; *Races in City's art style: an inked Human tower line* made the art fully 3D. The spec follows *Warcraft Town: the races on Town flow* and *An inked Human tower line*. The split in *Warcraft and StarCraft as one theme* of what a theme holds (what its races share: the ground and the art style) against what a race sheet holds (building and tiers, headquarters, workers, palette, words, sounds, optional features) is read as applying to Warcraft Town. It also tied Race to Japan's Era control; *Warcraft Town's chrome and settings: picker, favicon, panels, Race* kept that, relabelled (§9.2).
- **The bakes in *Warcraft bakes checked* no longer constrain.** *Warcraft bakes checked against what Town flow needs* found Orc, Undead and Night Elf have no baked tier line and no race a burning strip, and proposed one shared brazier fire for errors. Under 3D art, *Each race's agent building in 3D* took its place with one shared **3D** flame. It stays as an inventory of what can be read (voices), not a limit.
- **"Until a race switches", in *One town every theme dresses*, is moot.** *Town flow: one town per theme, or one town every theme dresses* (and Japan spec §3.2) say the races keep their Game-flow state "until they move onto Town flow". Under *Warcraft Town: the races on Town flow* no race moves: the old theme keeps that state for good, and Warcraft Town never reads it (§3.1). The second question in *Warcraft Town's counterpart tables on the shared town*, the Game-flow town on the switch, was struck for the same reason.
- **The tier-crossing upgrade: settled by *Human's tower ladder*.** *Town flow: what an agent is in a race* plays "the game's upgrade animation (its `-upgrade` strip)" when a tier is crossed in view. That strip is a Game-flow bake, and the read-only reuse in *Warcraft Town: the races on Town flow* covers voices, sounds, palettes and words, not sprites. *Human's tower ladder: the storey count, the upgrade moment, and cannon or arcane* keeps that behaviour (only when seen; a tower seen first just stands) and makes it about 5 s of the new top rising from scaffold (§5.4). It also places the *"Upgrade complete"* of *Human's sounds and Ambience* at the end of the moment, panned from the tower and skipped off screen, which that ticket hadn't said.
- **"Construction frames" become scaffold: confirmed by *Human's tower ladder*.** *What an agent is in a race* builds the tower "through the game's construction frames" to 60K. Under *An inked Human tower line* the building is 3D, and the storey going up stands in scaffold; *Human's tower ladder* confirms the scaffold for every storey, to 200K as the ladder then stood (700K since *spec: Warcraft Town's tower ladder tops out at 2M*), which the prototype draws only below 60K (§5.1).
- **Storey count: settled by *Human's tower ladder*.** *An inked Human tower line* said a storey every ~35K from 60K to 200K and 7 storeys at 200K, implying 3 at 60K, and didn't say whether the guard tower keeps them. *Human's tower ladder: the storey count, the upgrade moment, and cannon or arcane* confirms 3 at 60K and 7 at 200K, the guard tower keeps all 7, the cannon tower keeps 7 (the prototype's drop to 6 is a bug) and the arcane tower has 8 (§5.1).
- **The ladder tops out at 2M: settled by the owner in *spec: Warcraft Town's tower ladder tops out at 2M*.** The tower ladder's guard tower at 200K and top at 400K became 220K · 380K · 540K, the guard tower at 700K and the top at 2M, City's tower PEAK; the first tower still finishes at 60K, and the storey counts stand. The upgrade moment, Tier sound, panel text and the works' annexes moved with it (§5.1, §5.4, §16.3). The bullets above keep the tower ladder's numbers as it said them.
- **The cannon tower's height: settled by the owner.** Seven storeys alone left the cannon tower around 125–130 px, under the guard tower's 156 px cone apex, because the guard tower's height is mostly its cone. An amendment to *Human's tower ladder: the storey count, the upgrade moment, and cannon or arcane* sets the rule that a top tier is never shorter than the tier before it: the cannon's gun platform is raised so its top stands at least as high as the guard tower's apex (§5.1).
- **The cannon or arcane pick: settled by *Human's tower ladder*.** *What an agent is in a race* picked the tier-3 tower from the agent's id (the prototype hashes its name). *Human's tower ladder: the storey count, the upgrade moment, and cannon or arcane* makes them Human's two Kinds, picked by place so neighbours differ, and offered in Change look before the five works (§5.5). The id pick is withdrawn.
- **Team colour: settled by *Human's palette, night look and team colour*.** *What an agent is in a race* said "team colour is the model's, as today", and *An inked Human tower line* drew a team band at the tower's foot and team-coloured roofs. *Human's palette, night look and team colour* keeps that for towers (the model's player colour, through `modelBand`) and gives the castle its own Castle colour setting (§11.2).
- **The hall's word: *Warcraft Town's words* amended by *Human's headquarters*.** The resolution of *Warcraft Town's words: Human's lot, hall, agent and states* named the hall *town hall* ("Move town hall"). *Human's headquarters: the castle* renamed it *castle* ("Move castle"), and *keep* until 25 h under *Ring by ring*; the words ticket carries the amendment. The spec follows *Human's headquarters* (§10), and the hall's click follows the word by an amendment on *Human's sounds and Ambience* (§13).
- **The castle's bake was measured before it shrank.** §4.1's 21–29 ms castle bake was the prototype's first castle, about 4.1 squares across. *Human's headquarters* fits it to 3×3, raises the keep, and adds seed variants, a separate 120 h piece, and (under *Ring by ring*) a look per stage. *The races' 3D bake: zoom steps, big buildings, the image cache and worker frames* had it re-measured at build time: *Human: the castle, the Hall and Castle colour settings, and the favicon* did, on SwiftShader only, its 40-solid parts at median 0.3 ms (p90 about 2 ms) and each look's finishing frame over the 4 ms budget once, at about 10–15 ms after a `gl.flush()` per part brought it down from about 37 ms. Not yet measured on a GPU.
- **Night as one multiply: built in *Human: the three palettes, night and team colour*.** *Human's palette, night look and team colour* darkens Human by one multiply over the whole map at draw time, where City's `light.js` dims each colour with `dim(c)`. The Town-flow slice that takes light and time of day from the sheet (*Town flow: voices, Ambience, light and time of day from the sheet*) doesn't offer that choice; a comment there asks it to leave room if that costs nothing, and otherwise Warcraft Town adds it after the seam (§2.1). *Human: the three palettes, night and team colour* added it to Town flow: a sheet's look can carry `nightBy: 'multiply'` beside City's per-colour `dim(c)`, and Human's does. Its braziers "at the junctions" are now placed by Human's ways (§14.1).
- **Building sound against Japan's rule.** Japan spec §5.7 says building makes no sound. *Human's sounds and Ambience* makes *"Upgrade complete"* a deliberate exception for Warcraft Town, behind the Tier sound setting. Japan's rule was decided for Japan's eras and isn't a Town-flow rule, so nothing shared changes.
- **"Works" means two things: settled by *Human's zoning and industry*.** Japan spec §5.4 uses *Works* for the agent's alternate form on industrial lots; *Warcraft Town's counterpart tables* named Human's second Build row *Works*. *Human's zoning and industry: works lots and the estate* renamed the row **Trades**, as Japan's eras call it, and that ticket carries the amendment (§7, §16.1).
- **Zoning and industry: settled by *Human's zoning and industry*.** It is a core feature, so Human had to supply its works and estate. It gives five works, annexes at 700K and 2M (it and *Human: the works and the estate* said 200K and 400K; *spec: Warcraft Town's tower ladder tops out at 2M* moved them with the tower's tiers, and the owner confirmed it on 2026-12-05), the castle staying on industrial lots with a wagon yard, and a wagon-yard estate (§16). The proposal in *Human's ways* had sketched a different five (foundry, watermill, brewery, windmill, stables) and an estate of a timber yard and quarry; that sketch was a note there, not part of its decision, and the zoning ticket's choices stand.
- **Seasons in Town flow: settled by *Seasons in Warcraft Town*; the Japan spec and glossary caught up by *Town flow: seasons as a third optional feature*.** *Which Game flow pieces carry* gave Warcraft Town its own **Seasons**, but Town flow's sheet contract listed only two optional features (Japan spec §2.2 `keeps: { railway, supply }`, §3.1). *Seasons in Warcraft Town, and where seasons sit in Town flow* makes seasons a third, `keeps.seasons`, added by Warcraft Town's build after the seam (§17.1). *Town flow: seasons as a third optional feature, and Human's seasons* built it, and the Japan spec (§2.2, §3.1) and the glossary's *Seasons* and *Optional feature* now list it.
- **The prototype's 2D workers setting.** The prototype had a "Workers and moving parts drawn: 3d / 2d" setting. The resolution of *An inked Human tower line* keeps inked 2D only as the stand-in (no WebGL, or a bake over budget), not as a setting, and the spec follows the resolution.
- **Settings without a place: settled by *Warcraft Town's chrome and settings*.** *Human's palette*, *Human's headquarters* and *Human's sounds and Ambience* each added a setting without saying, beyond the Palette, where it sits in Options or how it's kept. *Warcraft Town's chrome and settings: picker, favicon, panels, Race* places and keys them all (§9.3). The palette ticket also didn't say how *One colour for all your towns* picks its colour: the chrome ticket makes it one of the eight player colours, blue by default. It names the Hall setting's default *Whole*, where *Human's headquarters* described it only as the castle the same every day; the spec uses the chrome ticket's name (§12).
- **Spring's blossom "on the orchard": settled by the owner.** *Seasons in Warcraft Town, and where seasons sit in Town flow* puts spring blossom "on the orchard and oak trees", but Human has no orchard (the *Tirisfal apple orchard* was an alternative in *Human's four landmarks*, not taken). It reads as blossom on the oaks and on any fruit trees a farmstead has.
- **The estate's braziers: settled by the owner.** *Human's zoning and industry: works lots and the estate* lights the wagon-yard estate with "braziers on tall stone posts", too close to the **Signal beacon** (§7). The estate's are low ground braziers instead, so the beacon stays unmistakable.
- **The footman's barracks.** *Warcraft Town's counterpart tables* has the footmen set out from the barracks, which is a Build piece and may not exist. *Human's ways, traffic, river, suburbs, country and rim* adds the fallback: the nearest barracks on that lot or its neighbours, otherwise the castle gate (§6). Not a conflict; recorded so §7's "set out from here" isn't read as needing a barracks.
- **One pace on the roads: as built in *Human: responders and traffic*.** §14.2 gave the walkers, riders, the cart and the wagons speeds of their own (0.6 to 1.3 squares/s). Town flow's lanes have no overtaking, so a faster one would drive through a slower one ahead of it; the build keeps them all at one pace, 0.7, as Japan's eras do. The responders keep their own (2.4 and 1.6, §6): they already pass through the traffic, as City's do. A follow-up to that build put the roads on foot: the riders, the horse-drawn covered cart, the supply wagons and the lumber cart became peasants carrying loads, a peasant-pulled handcart and a share of ox wagons (§14.2). With the rider gone, the spread is 0.6 to 0.8 and one pace still holds.
- **Responders on foot: as built in *Human: responders and traffic*.** Town flow brings a responder in from the map's edge along the lane it parks on. Human's set out from a point on that lane abreast of the castle gate, or of the nearest barracks (§6), and walk back to it when the trouble ends (Town flow's optional `call.from`). Town flow parks a responder on the nearest street past its tower's front, which can be beyond a neighbour's tower, so on arrival they walk on from the road to the tower's own front.
