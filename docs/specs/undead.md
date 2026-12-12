# Spec: Undead, the second Race sheet

Decided in *which race is second, and how it starts*, written for step 6 of *Wayfinder: Fantasy* from the step-2 prototype, *Undead: the dev-page prototype, stepped line, blight and bake budget* (its findings comment and its two Decisions comments). This is Undead's **Sheet**, written the way Human's sheet is written in the town spec in this directory, section for section: §3 the tiers, §4 the signs, §6 the responders, §10 the works, with blight (§9) as Undead's own section, Human having none.

Words in **bold** that are capitalised (Theme, Sheet, Race, Town flow, Town, Core feature, Landmark, Ladder, Look, Kind, Crown, Responder, Figure, Works, Season, Ticket) are defined in `GLOSSARY.md`.

**Names marked † are working names.** They are the prototype's names, carried here unchanged and marked for renaming in step 3 of the map (the Fantasy rename: the theme label, ids such as `fantasy.undead`† and the `malkuth.fantasy.undead.*`† keys, words and this spec). No name from the game is used. "Undead", "gold" and the other generic words kept by the map stay as they are.

**Core first** (decision 2): Undead ships Town flow's core features and **one palette**. Seasons (§15), extra palettes, a split of the top tier into **Kinds**, and zone sets for the other zones (§10.7) are follow-ups. **The art is a first representation, enough to build from; it can be tweaked during and after the build**, as Human's sheet says of its own.

The prototype is branch `prototype/undead-agent`, commit fbfd4b13, never merged: `public/prototype-undead.html` with `public/prototype-undead/{mound,town,folk}.js`, the shots in `prototype-undead-shots/`. It edits no shared file; the one shared change it proposes is the flat-shaded taper (§2), which lands with the build. To run it, serve `public/` statically on a scratch port (never the live 4747) and open `/prototype-undead.html`. `?view=` takes `ladder`, `lots`, `kit`, `towers`, `team`, `blight` (`&play=1`), `hq`, `works`, `pieces`, `town`, `folk` and `figcost`, and `all` is the default. `?kit=smooth` shows the kit's old taper, and `?bench=1` and `?sweep=1` give the timings of §2.1.

## 1. What is being built

Undead is the second **Race** sheet of the Fantasy theme (that name, and the ids under it, land in step 3; until then the code's current ids stand). It dresses the one shared **Town**, as every Town flow sheet does. It comes after the seam slice that makes Human one sheet of many (decision 6; map step 1), so Human's looks pass unchanged and Undead plugs into the same seam Human's sheet plugs into. Human's sheet is not edited by Undead's build, except where the seam itself moves a shared piece (the flame, the music choice, the rig colours) into the shared layer. What the seam slice made shared, and what a race's sheet hands in, is in the town spec §2.3.

Every **Core feature** is supplied, in Undead's own nouns:

| Core feature | Undead | Where |
|---|---|---|
| The agent's building | the stepped mound line: terraces to 700K, then the spire mound, then the spined mound — a sequence, no Kinds | §3 |
| What it shows | Undead's signs: its picked worker at its work, a rune ring, the gold "!" | §4, §5 |
| Headquarters | the dark citadel†, ring by ring | §7 |
| Responders | a repair party of one of each worker; a bone guard† stands by | §6 |
| Build menu | Buildings · Trades, paid in gold; nine pieces prototyped | §11 |
| Town pulse | each piece reacts as its City pair does | §11 |
| Landmarks | four of its own, in the same four places and hours | §13 |
| Time of day | the one palette's sky and night tint, one multiply at night, lights on top | §8 |
| Cues | follow Human's cue places | §14 |
| Ways | Human's ways drawing in the one palette, over blighted ground (§9) | §12 |
| Traffic | the three workers on foot, the bone cart†, supply and lumber runs | §12 |
| River | following Human's pattern (§12) | §12 |
| Zoning and industry | five works†; the citadel's lot zoned industrial; an estate† | §10 |
| Suburbs and country | following Human's pattern (§12) | §12 |
| The island's rim | City's layers, recoloured, with no modern pipes | §12 |

**Optional features:** Undead drops the railway and the supply network, as Human does, and drops **Seasons** in the core build (§15).

## 2. Art: Field guide, modelled in 3D

Human's art rules hold unchanged (town spec §4): everything modelled in three.js in **Field guide** light bands, baked once per look through the shared bake cache at the map's exact projection, the inked massing only as the stand-in while a look bakes or with no WebGL, what moves drawn live on top. Undead differs in four ways, all decided on the prototype's ticket:

- **The terraces use the flat-shaded taper (`ftaper`).** The kit's `taper(k, 4)` has smooth normals, so a battered terrace's faces shade as one rounded surface with a lighter wedge. `ftaper` — `CylinderGeometry(k, 1, 1, 4).toNonIndexed()` with `computeVertexNormals()` in the shared solids — gives one light band per face and costs the same to render within noise. It is a new entry in the solids' geometries, so no Human look moves.
- **Team colour goes in all four places on a mound** (§8.3): the banner, the terrace lips, the glow and the cap. This is the prototype's default.
- **Blight is all 2D ground** (§9): no kit or bake change.
- **Three workers, each with its own work, picked by agent** (§5), and the soldier is the bone guard† (§6).

*The stepped line at every step*

### 2.1 Measured

From the prototype's findings comment, all in headless Chromium with WebGL in software (SwiftShader, no GPU) at dpr 1 on a busy machine; nothing was measured on a GPU. The build re-measures its own looks as Human's did (§17).

- **Solids:** 19–48 a look for the mound line, against Human's tower at the same tokens (19 / 45 / 74 / 88 / 123 / 127). Every mound look is under 120 solids, so each bakes whole in one step; nothing is baked in parts.
- **In the page, by the bake cache's own clock** (the 4 ms budget's measure), each page baking its ladder at zoom 1.15, 3–4 runs: Undead's ladder (13 looks) took 9–11 baking frames, median 3.0–4.3 ms, 1–5 over 4 ms, longest 5.8–7.8 ms; Human's ladder (30 looks) took 33–34 frames, median 1.2–1.7 ms, 3–7 over, longest 5.3–9.4 ms. What goes over is the page's first bake (shader set-up) and frames baking two looks at once. Human's frames run more often but lighter, since its ladder includes small moving-part looks.
- **Zoom sweep 0.5 → 1 → 2 → 3 → 1**, once warm: 16–17 baking frames, median 2.4–2.5 ms, longest 3.6 ms, **none over 4 ms**; the cache held 9.4 MB in 52 images.
- **Each look alone at zoom 2** (render, then the copy out of the WebGL canvas forced to finish): rendering 0.4–0.9 ms for Undead against 0.6–1.1 ms for Human; the copy 9–10 ms up to 700K and 15–21 ms at 2M, against Human's 9–11 ms and 16–23 ms. In software the cost follows a look's pixels, not its solids, and the bake cache never forces that copy, so this column only compares the races. Undead's line fits the budget as well as Human's does, and better in frames over budget per look baked.
- **Figures:** all of Undead's figure frames come to 324 at zoom 2, about 9.0 MB in the cache; Human's are 232 frames, about 8.3 MB (§5, §17).

## 3. The agent's building

### 3.1 The ladder (every race)

Human's step table is used unchanged (town spec §5.1), with a **terrace** for each storey. No race needs a different way to grow.

| tokens | terraces built | what stands (Undead) |
|---|---|---|
| 0 → 20K → 40K | 0 → 1 → 2 | going up: the terrace being laid in a timber scaffold, in sixths |
| 60K | 3 | finished as a **stepped mound†**: battered stone terraces, a bone lip on each, a squat shrine on top under a dark pyramid roof, a soul light above it |
| 220K · 380K · 540K | 4 · 5 · 6 | the stepped mound, a terrace more each time |
| 700K | 7 | tier 2: **spire mound†**, keeping all 7 terraces: an obelisk with a soul gem, four bone ribs leaning in to it; apex about 153 px |
| 2M | 7 kept | tier 3, the top: **spined mound†**: a carapace crown, six spines arching out and one tall spine in the middle; apex about 157 px |

- **Steps:** 20K, 40K, 60K, 220K, 380K, 540K, 700K, 2M. Past 2M nothing grows.
- **The terrace going up stands in scaffold, all the way to 700K**, in sixths, the same looks Human bakes. Town flow's progress to the next step drives it; no Town-flow change is needed.
- **The one difference from Human:** a stepped form grows at its top, under its crown. So the shrine on top **rides up on the rising terrace**, a sixth at a time, where Human's battlements step up once the storey is done. It reads well.
- **Heights:** the apex is about 73 px at 60K, 112 px at 540K, 153 px at 700K and 157 px at 2M — close to Human's guard tower (about 156 px) and below the citadel's keep (§7). "A top tier is never shorter than the tier before it" holds: 157 ≥ 153.
- **Footprint:** each terrace is narrower than the one under it (a step in of about 0.075 squares a terrace, battered at 0.035), so a 7-terrace mound fits the same footprint as Human's tower: a plinth about 1.6 squares across, each terrace 13 px high on a 4 px plinth, the terraces alternating two stone tones.

### 3.2 The tiers, crown by crown

Everything is built from the existing kit: boxes, the flat-shaded four-sided taper for the battered terraces and the obelisk, cones, a dome, an octahedron and balls. **No branching or extrusion is needed:** each curved rib and spine is two straight segments with a knee, which reads as a curve at map zooms.

- **Stepped mound† (60K):** a squat shrine (about 0.4 squares across) on the top terrace, a glowing slit in its front, a dark pyramid roof, a soul ball glowing over it, and a bone tusk up off each corner of the top terrace. A slit glows on each face toward you on every terrace up from the first, and the door is in the first terrace's front, with the banner beside it (§8.3).
- **Spire mound† (700K):** the obelisk rises off the top terrace in place of the shrine — a battered shaft tapering to a point, a glowing slit up its front, a soul gem (an octahedron) over its tip — with four bone ribs leaning in to it from the corners, each in two segments through a knee.
- **Spined mound† (2M):** a carapace crown in place of the obelisk — a battered drum and dome — with six spines arching out in two joints, bone tips, one tall central spine, and the soul ball glowing at its heart.

What moves is drawn live over the bake: the soul light's glow (§8.3), the rune circle of §4, scaffold dust. There is no live flag: the banner is baked beside the door.

### 3.3 The upgrade moment, and no Kinds

The tiers are **a sequence**, as the town spec's sketch of the line has it: one tier at 700K, the next at 2M. The prototype's other shape — one tier at 700K and two **Kinds** at 2M, picked by place as Human's top tier is — is dropped, and kept in the prototype only to look back at. So:

- There is **no Kind choice at 2M** and no look stored for the top tier. The card names the tier it is, and below the next tier it says what's coming, as Human's does: *Stepped mound† · becomes a spire mound† at 700K*, then *Spire mound† · becomes a spined mound† at 2M*.
- **Change look** steps through the five works† (§10), so any Undead agent can be a works anywhere; the mound form itself is the tokens', not a look's.
- **Crossing a tier while you're watching** plays Human's upgrade moment unchanged (town spec §5.4): about 5 s, a timber scaffold round the top, the new top rising out of it in baked steps in the same sixths a terrace goes up in, dust puffs live, the agent's own picked worker (§5) up on the scaffold at its work instead of at the foot, and the tier sound at the end, placed and panned from the mound and skipped off screen. A mound seen for the first time is just there at its tier; a jump across both tiers plays one moment, to the tier reached; at 700K the 7th terrace's scaffold rolls straight into the upgrade scaffold. Over this, Undead draws its rune circle live round the rising work, as its busy sign does (§4).

## 4. State signs (every race)

Shown in the game's own signs, on and around the building (and on a works, §10.4), with Undead's worker and rune ring in place of Human's hammering peasant and spark:

| state | sign |
|---|---|
| busy (thinking, tool, responding) | the agent's picked worker at its foot, at its own work (§5); thinking adds a faint rune ring pulsing round its feet |
| needs you (blocked) | a gold "!" bobbing above it |
| error | **3D flames** on the building, with smoke — the one flame shared by every race — and a ring of runes round its foot |
| done | a gold glint |
| asleep | the building darkened, with a "z" |
| idle | nothing |

The rune rings are drawn live over the bake, turning slowly, in the soul light's green (§8). Not chosen: the ring and pennant state marks, as for Human.

*The signs: each worker busy, the upgrade's rune circle, the error's party, the bone guard by the door*

## 5. Workers and the soldier

Undead's people are built on Human's figure machinery: the same rig and scale, the same square, 4 facings × 8 phases a moving pose (a still pose 1 phase), the same bake cache, and team colour drawn on at draw time (the tint), so their frames compare one for one with Human's peasant and footman.

**Three workers, each with its own work.** All three walk the road and haul; each does its own work animation when busy (§4):

| worker | at its work (busy) | on the road | carries |
|---|---|---|---|
| **cultist†** | **channel**: kneeling, staff raised, rocking | walk, the staff a walking stick | a sack of gold over the left shoulder |
| **ghoul†** | **claw**: planted, raking at the stone, one arm then the other | lope: hunched, long arms swinging low | a log on the right shoulder; both hands forward on the bone cart†'s shafts (§12) |
| **gravedigger†** | **dig**: the spade lifted, driven in, levered back, a clod lifted and tossed aside | shamble: a slow stride, the spade on its right shoulder, the left arm hanging | — |

What they are: the cultist is the rig's body under a hooded robe — a team mantle over its shoulders and team cuffs, a rope belt with a bone charm, a crooked staff with a bone knob and a green light at its head, pale eyes in a shadowed face. The ghoul is not the rig's upright body: its own poses on the rig's legs, spine pitched forward, a ribbed trunk with knuckled vertebrae, long clawed hands and feet, a team rag at its loins and tied round one arm. The gravedigger is the rig's body again: a shambling corpse in a torn shirt (team colour, one sleeve whole, one torn off), patched trousers, a spade.

**Picked by agent:** a busy agent's worker is a stable hash of the agent's id, so each mound keeps the same worker across runs, models and reloads — no re-rolling, no by-place spread. The same pick is the worker who climbs for the upgrade moment (§3.3) and who stands at a works (§10.4). On the road the three mix freely (§12).

**The soldier is a bone guard†, not a ghoul.** A skeleton under a rusty half-helm, a team tabard front and back, a notched sword and a team shield, built on the footman's own march and stand poses (the stand is one phase). It stays out of the traffic (§6, §12).

Frames: cultist 96 (channel, walk, gold), ghoul 128 (claw, lope, lumber, pull), gravedigger 64 (dig, shamble), bone guard 36 (march, stand) — **324 in all**, about 9.0 MB at zoom 2, against Human's 232 frames (peasant 196, footman 36) at about 8.3 MB (§17).

## 6. Responders

The **Responder** rules are Town flow's. Undead's two responders follow Human's table (town spec §6) with its own people:

| Trouble | Responder (every race) | Undead |
|---|---|---|
| error | the race's workers come to **repair** its building | one of each worker — cultist†, ghoul†, gravedigger† |
| waiting on you | a **soldier** comes and **stands by** it | a bone guard† |

| | Who | From | How they travel | At the building | At night |
|---|---|---|---|---|---|
| **Error** | **a repair party of three: one of each worker**, each at its own work (§5) | the citadel gate of that agent's lot | on foot, running about 2.4 squares/s along the roads | they leave the road at the nearest point and go onto the lot, one round each front, working at the burning mound until the error clears, then walk home; a ring of runes round the mound while they work (§4) | one carries a lantern |
| **Waiting on you** | **a bone guard†**, with sword and shield | the **nearest barrow hall†** you've built (§11); with none on that lot or its neighbours, the citadel gate | marching about 1.6 squares/s | he stands at attention by the mound's door, under its gold "!", and marches back when the wait ends | he carries a torch |

- **On foot**, as the workers go about. Town flow's kerb parking still works: they leave the way where a vehicle would park.
- **Overflow:** as Human's. Several bone guards stand in a row by the door. Each error gets its own party.
- **Told apart from the busy sign** (one picked worker at its work, §4) by the flames, by **three** workers — one of each — and by the rune ring.
- **No soldiers in the traffic** (§12), so a skeleton on the road always means an agent waiting on you — which is why the soldier is a bone guard† and not a ghoul: a ghoul on the road is traffic, hauling, and says nothing.
- Their sounds are in §14.

*The workers and the bone guard, beside Human's*

## 7. Headquarters: the dark citadel†

- **What it is:** the prototype's citadel, fitted to 3×3: a battered keep with a tall dark spire block and a soul gem at its top, glowing seams up its front faces; then battered walls with a bone lip and a gated corner, two pylons and team banners either side of the gate; then four corner obelisks and bone ribs crowning the keep; then a crypt hall along the back and a bell spire beside the gate with a cold green clock face. Team colour is on its banners only (§8.3).
- **It grows ring by ring** at the landmark hours, as Human's castle does under *Ring by ring*:

| all-time hours | the citadel gains |
|---|---|
| day one | a keep in a ring of bone stakes |
| 10 h | its walls and gate |
| 25 h | four corner obelisks, and the keep crowned in bone ribs |
| 60 h | a crypt hall and a bell spire |

- Under the Hall setting's *Whole* (the default, as Human's; §16) the citadel stands complete — the 60 h form — the same every day. Under *Ring by ring* it grows through the four rings above, and a stage lands at the same moment as a landmark: **one celebration covers both**, at the landmark, and the new ring simply stands.
- **Size:** it fits the 3×3 headquarters squares. The keep's gem tops out at about 170 px, above a spined mound (157 px, §3) and every works (§10), below the tallest town tower. No moat or outer bailey.
- **Project colour** (from the citadel colour setting, §8.3 and §16) goes on the gate banners and the corner banners. The walls stay stone.
- **Zones:** the citadel stands on every lot, whatever its zone. It is never swapped for a works. On an industrial lot the zone shows round it (§10.5).
- **The fourth landmark (120 h)** goes on the keep, in place of the town spire, **baked as a separate piece laid over it** (§13), as Human's crown is.
- **What it shows** is baked: its glowing seams and gem are colour, caught by the night multiply like the rest (§8.2). The prototype has no live parts on the citadel; anything that moves there is build-time work, in Human's pattern.

*The citadel, ring by ring*

## 8. Palette, night and team colour

### 8.1 The one palette

**One palette in the core build** (§1); extra palettes are a follow-up. It has the shape a palette has for Human (town spec §11): the ground's colours, a remap of the named materials, the night tint, the sky (day, dusk, night) and the lights' colour. Team and project colours are not part of it. The prototype lays it as City's palette A ground, with Undead's own materials:

| | Ground | Materials | Night |
|---|---|---|---|
| A (the core palette, working name†) | City's palette A ground: grass greens, pale plaza, dark paths | stone `#7f7689` and its darker course, plinth `#57515f`, dark stone `#3e3947`, bone `#e6dec6`, pale timber `#6f5b49`, chitin `#2d3447`, a cold green glow `#8cf0b0` for every lit part | City's palette A night and sky |

Blight is drawn from these ground colours (§9), so the one palette carries it with no second colour set.

### 8.2 Night

As Human's (town spec §11.1): **buildings are baked by day** in the palette's colours; the night tint is laid over the whole map as **one multiply at draw time**, and the lights painted on top. It is dark from **20:30 to 5:00**, by Town flow's times. Undead's lights:

- every mound's soul light and glowing slits (§8.3), and a lantern over its door;
- the citadel's gem and seams and its bell spire's clock face;
- the works' glows: the kiln's mouth, the soul engine†'s tanks, the plague vats†' slime, the bone forge†'s pit (§10, §11);
- the waymarker†'s skull lantern and the soul well†'s column of light (§11); the bone cart†'s skull light (§12);
- the repair party's lantern and the bone guard's torch (§6), and the walkers' and carts' lanterns (§12).

### 8.3 Team colour: all four places

Decided on the prototype's ticket, closing the question its findings left open. Fixed rules, the same under every palette (and every season, when seasons come):

| What | Takes | How |
|---|---|---|
| **An agent's mound** | its **lot's citadel colour** | **in all four places at once**: the **banner** beside the door, always; the **terrace lips** on every finished terrace; the **glow** — the slits on the terraces above the first and the soul light drawn live over the bake; and the **cap** — the top piece itself: the stepped mound's pyramid roof, the spire mound's obelisk, the spined mound's carapace |
| The citadel (§7), and a works (§10) and a Build piece (§11) | the citadel colour setting, as Human's castle colour setting works (town spec §11.2) | on their **banners only**, as the prototype has them; a Build piece takes its nearest citadel's colour, as Human's pieces do |
| A figure (§5) | its agent's or lot's team colour, drawn on at draw time | the cultist's mantle and cuffs, the ghoul's loin rag and arm band, the gravedigger's shirt and whole sleeve, the bone guard's tabard and shield |

So a mound reads as one player's at town zoom in four places at once; the prototype's `?view=team` row shows all four together over each place alone. A mound still going up carries the places it has built: the banner and the lips from its first built terrace, the glow on the terraces above the first, and the cap once it is roofed.

*Team colour in all four places, then each alone*

## 9. Blight

Undead's own ground rule, with no Human counterpart: **a lot's ground blights as its buildings rise, step by step**, and is green before that. Decided on the prototype's ticket: blight spreads with each step of the lot's building ladder and covers the whole lot by 700K. It does not arrive all at once.

### 9.1 How far, and when

A lot's spread is its ladder step out of eight (the steps of §3.1, counted as the ladder counts them), taken from the **highest step reached by any agent's building on the lot** — mound or works, the ladder is the same (§10.3). An empty lot is green.

| the lot's furthest building has reached | blight |
|---|---|
| nothing built | green (0/8) |
| put down, under 20K | a dark patch round the building's foot (1/8) |
| 20K · 40K | 2/8 · 3/8 |
| 60K (first building finished) | half the lot (4/8) |
| 220K · 380K · 540K | 5/8 · 6/8 · 7/8 |
| 700K and past | **the whole lot (8/8)**, and no further |

### 9.2 How it's drawn

- The ground is laid as City lays it, in the palette's colours, one colour at a time. The blighted parts are then **drawn again through the palette recolouring** Human uses on its ground (the `recoloured` proxy), clipped to the blight's edge, so the blight follows the palette with no second ground set. Nothing in the kit or the bake changes; the blight is all 2D ground.
- The edge is a square round the lot's middle, grown to the spread's share of the lot's half-width, pushed out raggedly by 0.35–0.9 of a square past it (the raggedness grows with the spread too), and stroked dark. **At full spread it runs a little way into the streets round the lot** — that settles the findings' open question: yes, up to about 0.9 of a square past the lot's edge, and no further. The tiles recoloured are the lot's own and that ragged margin's.
- Its colours are the palette ground recoloured: grass to cold purples, plaza to greys, paths darker still, from the one palette's ground lists (§8.1).
- **The hook Town flow lacks, settled here:** the sheet hands the ground laying the lot's plots with their spread (through the ground options Human's `ways.drawGround` already takes), and the blighted set — each lot's key with its spread rounded to its step, 0–8 — joins the backdrop key. So the ground is laid again only when a lot crosses a step: at most eight lays for a lot that fills, never a lay a frame, and a lot turning blight is exactly a backdrop-key change.
- **Cost:** the ground is laid once into the backdrop, not every frame. For 364 tiles the findings measured 1.8–1.9 ms green against 4.7 ms with the blighted lot — a cost on each lay, not per frame (§2.1).

*Blight spreads with each step: green, then spreading 1/8 and 4/8, then blighted*

## 10. Zoning and industry

Town flow owns zoning's mechanism; zones are shared across sheets.

### 10.1 One meaning for *works*

**Works** means only what an agent is on an industrial lot, in every sheet. Undead's second Build row is therefore **Trades**, not *Works*, as Human's is (§11).

### 10.2 Undead's five works†

On an industrial lot each agent is a works instead of a mound. A lot hands its works out in turn by place, so neighbours differ, as City's do. Every works is about 2×2 squares, built from the same kit (battered blocks in the flat-shaded taper, cylinders, balls, cones), with team colour on its banner (§8.3).

| City pair | Undead works† | What rises with tokens | While working |
|---|---|---|---|
| Factory | **bone kiln†**: a kiln house with a bone-ribbed chimney, glowing at its mouth | the chimney, a ribbed ring more at each step | the glow at the chimney mouth and door |
| Power station | **soul engine†**: an engine hall with a glass soul tank in bone hoops, glowing green | the soul tank | the tank's glow |
| Refinery | **plague vats†**: cauldrons by a still house | the still, a drum more at each step, a pipe across to the vats | the slime glowing in the vats |
| Grain mill | **gaunt mill†**: a battered stone mill tower with four tattered sails — a bone spar and pale cloth to each | the mill tower | the sails turn |
| Depot | **bone yard†**: a storehouse with a gallows crane, coffins and barrels stacked | the crane's mast and jib, a crate's height more at each step | the crane swings and lifts |

That is more than mounds, as the prototype's town view showed: the citadel, these five works, and the Build pieces of §11 stand beside the mound line in the same kit and bake.

*The five works, up their ladder*

### 10.3 How a works grows

- **The same ladder as a mound's** (§3.1): built in scaffold to 60K (the yard laid in sixths), then its rising part — chimney, tank, still, mill tower, crane — gains a step at 220K, 380K, 540K and 700K.
- **At 700K and 2M it gains an annex**, with the same upgrade moment and tier sound as a mound (§3.3):

| Works† | 700K | 2M |
|---|---|---|
| bone kiln† | a second kiln | a bone obelisk |
| soul engine† | a second tank | two arc spires† |
| plague vats† | more vats | a green beacon† |
| gaunt mill† | a second pair of sails | a crypt granary† |
| bone yard† | a second crane | a loading crypt† |

- **Its tallest part tops out near the spire mound's apex (about 153 px)**, always below the citadel's keep (about 170 px, §7).
- A works' tokens count toward its lot's blight on the same ladder (§9.1).

### 10.4 Signs and colour on a works

**Undead's signs, unchanged** (§4): the agent's picked worker at its foot at its own work (plus the works' own motion above — the turning sails, the swinging crane, the glows), the gold "!", the shared 3D flames, the glint, darkened with a "z". Its lot's citadel colour goes on its banner (§8.3).

### 10.5 The citadel's lot, zoned industrial

**The citadel stays** (§7). The zone shows round it: the lot's ground is blighted in any case (§9), and outside the gate stands a **bone-cart yard†** in Human's wagon-yard pattern — two or three bone carts† (§12), barrels and stacked timber.

### 10.6 The industrial estate

A cell zoned industrial is a **bone-cart yard†**, mapped from City's estate one for one, in Human's pattern (town spec §16.6): bone carts in bays in place of the lorries, stacks of crates, barrels, cut stone and seasoned timber down the middle, and low ground braziers at two corners, lit after dark. It is drawn in the build in Human's pattern; the prototype does not show it.

### 10.7 Zone words, Change look, and the other zones

- **Zone labels** in the lot's card are sheet words, working names until step 3 settles them, following Human's pattern (town spec §16.7): the works zone is the *Works quarter*† in Undead's words, and the town's other zone likewise. The blight (§9) shows on every Undead lot, whatever its zone.
- **Change look** goes on through the five works† (§3.3), so any Undead agent can be a works anywhere.
- **The other zones show towers in the core build.** Undead has no zone sets of its own yet: on a residential, commercial, harbour or civic lot the agent is a mound, as a sheet with no set for a zone shows its towers. Zone sets follow Human's pattern as a follow-up (§18).

## 11. Build menu, counterparts and words

### 11.1 Build menu and gold

- **Tickets are called gold** under every sheet of the theme, as Human's are (§1). It is the one **Ticket** balance.
- **Rows: Buildings · Trades.** The Buildings row holds Undead's own buildings that no agent stands for; the Trades pieces stay in the works zone, as City's zoning requires. Every piece is modelled in 3D in the same kit, takes its City pair's footprint and price in gold, and reacts to agents the way its City pair does.
- Nine pieces are prototyped and specified here. The rest of Human's rows — the river footbridge, the beacon, the lists, the sheet's own church†, and the lumber mill — follow Human's rows in the build (first representation, §18), their names working until step 3.

| City pair | Undead piece† | What it is | Behaviour |
|---|---|---|---|
| Bus stop | **bone waymarker†** | a battered stone post with a skull lantern hung from a bone arm | the bone cart† stops here |
| Corner shop | **carrion cart†** | a covered cart under a dark awning, sacks aboard, a lantern at its front | its City pair's |
| Café | **crypt tavern†** | a half-sunk crypt under a dark gable, a glowing door, a bone sign | its City pair's |
| Pocket park | **dead grove†** | gnarled dead trees round a cracked stone bench and a gravestone | its City pair's |
| Fountain plaza | **soul well†** | a round stone well with a column of green light rising from it, bone posts round it | its City pair's |
| Water tower | **skull totem†** | a tall bone pole stacked with skulls, a team banner on a crossbar | its City pair's |
| Gasholder | **burial field†** | rows of gravestones in dark earth behind a bone fence, one grave open | its City pair's |
| Construction site | **bone forge†** | an anvil and a glowing pit under a shelter of bone ribs | its City pair's |
| Station | **barrow hall†** | a long earth mound with a stone portal at its front and standing stones round it | the bone cart† stops here; the bone guards who stand by waiting agents set out from here (§6) |

*The nine Build pieces: bone waymarker, carrion cart, crypt tavern, dead grove, soul well, skull totem, burial field, bone forge, barrow hall*

### 11.2 Counterpart table

Through City, as Human's table goes (town spec §8): the Japan spec's counterpart rules hold unchanged — exact squares and `side`, a piece turned for colour keeps its position, what can't fill the footprint is *kept, not drawn*, **Looks** never translate, a drawn counterpart takes the showing sheet's name. Landmarks map one for one (§13). Zones, agents' buildings (mounds and works) and the headquarters are always drawn by the showing sheet.

| City | Undead |
|---|---|
| Bus stop | bone waymarker† |
| Corner shop | carrion cart† |
| Café | crypt tavern† |
| Pocket park | dead grove† |
| Fountain plaza | soul well† |
| Water tower | skull totem† |
| Gasholder | burial field† |
| Construction site | bone forge† |
| Station | barrow hall† |
| Footbridge (river, street), Radio mast, Stadium, Container yard, Pylon, Wind turbine, Substation, Nuclear plant, Freight railway | *kept, not drawn* until the build prototypes their Human-pattern pieces (§11.1); the Pylon and the rest stay kept, not drawn for good, as in Human's table |

### 11.3 Words

Every word Town flow puts on screen is sheet data. Undead's words follow Human's pattern (town spec §10), settled in step 3's pass over the words. What the prototype fixes:

| | City | `fantasy.undead`† |
|---|---|---|
| lot | block | town, as Human's |
| hall | hall | **dark citadel†** ("Move dark citadel†"); under *Ring by ring*, the name follows the ring's stage as Human's keep does |
| agent | tower | mound; the card names the tier — *stepped mound†*, *spire mound†* or *spined mound†* — and below the next tier says what's coming (§3.3). On an industrial lot, the works' name (§10.2) |
| zone | Downtown · Industrial | *Works quarter*† and its fellow (working names, §10.7) |
| landmarks | Statue · Clock arch · Garden court · Spire | Undead's own four (§13), working names |

- **State words** (thinking, tool, responding, blocked, done, idle, error, asleep, rested) follow Human's pattern in the build; step 3 settles Undead's. The done word is the one game line heard and shown, as Human's is.
- **Counts bar** follows the state words, as Human's does.
- **Empty town and canvas label** follow Human's pattern (town spec §10), in Undead's words at step 3.
- City's **+ New agent** button stays. There is no **Words** setting.

## 12. Ways, traffic, river, suburbs, country and rim

Town flow owns the rules halves (lanes, counts, the rush, night lights, the river's course); these are Undead's nouns and drawing, following Human's (§14 of the town spec) in the one palette (§8) and over blighted ground (§9). The prototype shows a strip of road and the lot ground; the rest is drawn in the build in Human's pattern, as a first representation. Responders are in §6.

### 12.1 Ways

- **The lot's ground** is blighted as §9 says, its ragged margin running into the streets round it at full spread. **Streets** are Human's cobbled roads in the palette's colours — grey setts, a low stone edge, no centre line, no zebras. **In the country** they go on as dirt tracks with two cart ruts. **Paths** on the lots are flagstone, blighted with the lot.
- **The middle** becomes Human's market square pattern: a stone well under a little roof, a market cross and oaks, in the palette's colours.
- **Street lights** are braziers at the junctions, as Human's are.

### 12.2 Traffic

City's roles kept one for one, so Town flow's lanes, stops and counts need no change. The roster is Undead's three workers (§5) and the bone cart†:

| City | Undead | Speed (squares/s) | Ways | At night |
|---|---|---|---|---|
| Car | **walkers**: the three workers on foot — cultist† walking or with a gold sack, ghoul† loping or with a log, gravedigger† shambling slower with his spade | 0.6, the shamble slower | roads and tracks | fewer about; each walker carries a lantern |
| Bus (stops at bus stops) | **the bone cart†**: a low cart with bone ribs over its load and a skull light on its front board, a ghoul† pulling it in the *pull* pose, stopping at bone waymarkers† and barrow halls† | 0.6 | roads | a lantern |
| Lorry (works) | **supply run**: a worker carrying gold or lumber on foot | 0.6 | roads and tracks | a lantern |
| Container yard's flatbed | **lumber run**: a ghoul† walks to the lumber mill with nothing on his shoulder, waits while the logs are bundled, then leaves carrying them | 0.6 | the road the mill faces | a lantern |
| Goods train | none (railway dropped) | | | |
| The rush | **market day**†: more walkers and carts, as Human's rush is | | | |

- The loads are pose frames, as Human's are: the cultist's gold sack and the ghoul's log are walking poses of the figure (§5's sets already carry them), and the ghoul's *pull* is the cart pose.
- **The rush is kept free of soldiers**, so a bone guard† on the road always means an agent waiting on you (§6).
- **Walkers are Figures**, so they count against the figure limit (§17).

### 12.3 River, suburbs, country, rim

Following Human's pattern (town spec §14.3–§14.6) in the one palette: stone arch bridges with a lantern at each end, a stone quay in town, barges with plain sails (never team-coloured) and a stern lantern, the waterfall kept; cottages in the suburbs, 3–4 kinds baked once and reused; strip fields with hedgerows, farmsteads and beasts, stands of pine thickening toward the rim, and a gold mine as scenery only far out; and City's rim layers recoloured, with a packed-stone road bed under each road end and no modern pipes or cables. Blight is a town-lot ground (§9): suburbs and country stay the palette's green.

*A blighted lot with the citadel, mounds, works and pieces, beside a green lot just starting*

## 13. Landmarks

A **Core feature**: Undead supplies its own four, in the same four places and at the same hours as every sheet's, and each keeps its City counterpart's role and shape. None copies a Build piece (§11) or an agent's *done* glint. Their designs are a first representation made in the build, as the other races' are — the prototype does not show them — so their names and shapes here are working and land with the build and step 3:

| Hours | Place | City spot | Undead |
|---|---|---|---|
| 10 | statue's spot, beside the door line | Statue | Undead's standing figure† on a stepped plinth |
| 25 | arch's spot, over the way in | Clock arch | Undead's gate arch† over the way in, carrying the project's arms in the citadel colour |
| 60 | garden's spot, front corner | Garden court | Undead's garden piece† in a small paved court |
| 120 | the keep | Spire | a crown† on the citadel's keep (§7) |

- **What each does** follows Human's pattern (town spec §15.2), live over the baked piece and **none tied to agents**: still by day, lit from below after dark; banners stirring at the arch; the garden piece's glow breathing; the crown's standard flying, plain gold by day and catching the keep's lamplight at night. The footlight, the arch lantern and the garden glow join the night lights (§8.2).
- **How they're drawn** follows Human's pattern (town spec §15.3): modelled in 3D, baked once per look per palette (one, §8.1) and citadel colour, the inked massing only as stand-in; what moves drawn live on top. The crown is its own piece laid over the keep, baked to fit it, so earning it never re-bakes the citadel, and it stays under about 70 px above the keep's apex. The project's arms are a small per-project piece on the arch, as Human's are.
- **The celebration** follows Human's setting (§16): *Level-up light* (default) — golden rings round the new landmark and gold motes, about 4 s, silent apart from §14's cheer — or *Fireworks*, City's rockets in the citadel colour and gold. It plays only for a threshold crossed with the page open, and not under reduced motion.
- Under *Ring by ring* (§7) a citadel stage and a landmark land together: **one celebration covers both**, and the lot card names both.

## 14. Sounds and Ambience

Cue places follow Human's table (town spec §13) one for one; the recordings are step 4's (Fantasy sound: licensed voices and music filed beside their licences, effects synthesized), so until then cues are synthesized. **Voice lines play one at a time.**

- Start, done, blocked and error cues at Human's places in the flow — worker and guard set-outs (§6) included, with the repair party's and the bone guard's own acknowledgements following Human's responder cues.
- The bone cart† stopping at a waymarker† or barrow hall†: creaking wheels and a handbell, synthesized, as Human's cart cue is.
- **Tier crossed (700K or 2M):** the tier sound at the end of the upgrade moment (§3.3), behind the **Tier sound** setting, placed and panned from the mound and skipped off screen.
- Hall and mound clicks under *Unit responses*, following the hall's word (*citadel*†) as Human's follows *castle*.
- **Ambience** (one setting, On by default) follows Human's pattern in the build: a bell at dawn and dusk and the town's day sounds, synthesized or licensed under step 4, never a cue about an agent.
- **Music** behind the ♫ button, on the shared music key (§16), its recordings step 4's.

## 15. Seasons

**Not kept in the core build.** Undead's sheet sets `keeps.seasons` false, so the Options' Season section does not show for it and no season joins any bake key (§17); *always summer* in the app-wide Season is how Human's seasons are turned off, and Undead simply has none to turn. When Undead takes seasons up as a follow-up, it follows Human's pattern (town spec §17) — winter and summer only to begin with, blight recoloured with the ground (§9) and never itself seasonal, team colours and the soul glows never seasonal.

## 16. Chrome and settings

Following Human's chrome and settings (town spec §9), in Fantasy's names once step 3 lands them (marked †):

- **The Race setting** — labelled *Race*, in the Game section directly under Theme, shown only in Fantasy — now lists two built races, so the row shows. It is kept per browser (`malkuth.fantasy.race`†, migrated once from the old key in step 3), overridden by `?race=`, falling back to the default race when the value is unknown or unbuilt. Switching wears the whole sheet live with no reload; each race remembers its own Palette and citadel colour. Race is page-wide: no per-lot race, and each item keeps the sheet it was built in.
- **Picker, favicon, panels:** one picker entry for the theme, placed as Human's place is; Undead's favicon and panel colours are sheet data made in the build (step 3 settles the theme's chrome around them working names), following Human's pattern. **Font:** the theme's OFL title font (step 4), titles only; body text stays in City's sans. **Cursor:** the normal pointer.
- **No `configure()` hook, no Words setting, no Flow setting, no old Building options** — as Human's, for the same reasons.

| Setting | Where (Options) | Values | Default | Kept |
|---|---|---|---|---|
| Race | Game section, directly under Theme, Fantasy only | the built races, Undead among them | Human | `malkuth.fantasy.race`†, `?race=` |
| Palette | section titled with the race's name (*Undead*) | the one core palette (§8.1) | that palette | per race, `malkuth.fantasy.undead.palette`† |
| Citadel colour† | race section | Human's Castle colour choices (town spec §9.3) | By project | per race, `malkuth.fantasy.undead.citadelColour`† |
| Hall, labelled ***Citadel***† | race section | *Whole*, *Ring by ring* (§7) | Whole | per race, `malkuth.fantasy.undead.hall`† |
| Celebration | race section | *Level-up light*, *Fireworks* (§13) | Level-up light | per race, `malkuth.fantasy.undead.celebration`† |
| Tier sound | Sound section, Fantasy only | On, Off (§14) | On | one for all of Fantasy, `malkuth.fantasy.tierSound`† |
| Ambience | Sound section, Fantasy only | On, Off (§14) | On | one for all of Fantasy, `malkuth.fantasy.ambience`† |
| Music | Sound section, existing control and ♫ button | On, Off | Off | the existing global music key, shared with every theme |
| Unit responses | Sound section, existing | On, Off | On | the existing global responses key |
| Season, In winter | Season and time of day, existing, shown only when the showing sheet keeps seasons (§15) | as today | as today | the existing global season keys |

## 17. The 3D bake

Park's limits hold, as Human's sheet holds them (town spec §18): 600 figures under 3 ms a frame at zoom 2, baking within 4 ms a frame, a 64 MB image cache. The shared rules are unchanged — fixed zoom steps 0.5, 1, 2, 3 cropped to bounds and never scaled up; big buildings baked in parts (about 40 solids a frame) into one kept render target; the same look at another zoom step, else a flat silhouette, as the stand-in while baking; the bake key's contract (subject, band, zoom step, stage, phase, facing for figures). Undead's measures against them are in §2.1. What is Undead's own:

- **`ftaper` joins the shared solids' geometries** (§2): a new entry, so no Human look moves and no Human bake changes key.
- **Mound looks bake whole** (19–48 solids, §2.1); works, pieces and citadel rings are each their own look through the same cache, and a look over the parts budget bakes in parts by the shared rule.
- **Figures:** 324 frames (cultist 96, ghoul 128, gravedigger 64, bone guard 36) at about 9.0 MB at zoom 2 (§5), team colour tinted at draw time so no per-team copies are baked. A busy worker, a responder and a walker are all the one baked set.
- **Moving parts** are drawn live or baked as steps, never live in 3D: the soul light's pulse and the rune rings live over the bake; the shared flame on an error; the mill's sails and the crane's swing as baked steps, following Human's works pattern (§10.4).
- **Stand-in:** each look's massing as boxes (terrace stack and crown, works yard, citadel keep and walls) is its silhouette while it bakes and its drawing with no WebGL.
- **No season in any key** in the core build (§15); when seasons come, they join the key only in winter, as Human's do.

## 18. Held back and out of scope

- **Held back from the core build:** extra palettes; seasons (§15); zone sets for the non-industrial zones and a **Kind** split of the top tier — the sequence of §3.3 is the line, and two Kinds at 2M is dropped for good; seeded variation of the citadel beyond the rings (§7); the estate's drawing (§10.6) and the remaining Build pieces (§11.1), which follow Human's rows in the build; the landmarks' designs (§13), made in the build; baked night steps (§8.2).
- **Step 3 renames every † name** in this spec — buildings, works, pieces, people, the citadel, the sheet id and the setting keys — and replaces the town spec's §3 ("read from the old theme") for the theme as a whole. Until it lands, † names are the names to build with.
- **Step 4** supplies licensed voices and music and the OFL title font (§14, §16); until then, synthesized cues and City's sans.
- **Out of scope:** any change to the old themes or their flows; the other races' sheets beyond their sketches; three.js beyond the races.

## 19. Reconciliations made while writing this spec

- **The sequence over the Kinds.** The prototype's findings put the choice to this spec: follow the town spec's sketch of Undead's line (one tier after the other), or Human's shape (one tier, then two Kinds). The Decisions comment settles it: **a sequence**, one tier at 700K and the next at 2M. §3.3 follows that, and §18 drops the Kinds split for good.
- **Blight all at once, superseded.** The findings proposed blight arriving whole when the first building finished at 60K, and listed the hook Town flow lacks. The Decisions comment replaces the timing: **blight spreads with each step**, whole by 700K. §9 follows the decision and settles the hook (the lots handed to the ground laying, the blighted set in the backdrop key) and the findings' open edge question (the ragged edge may run into the streets, about 0.9 of a square past the lot).
- **Team colour: one place superseded by four.** The findings and the first Decisions comment left where team colour goes open (banner, lips, glow or cap, each prototyped). The second Decisions comment closes it: **all four places at once** on a mound (§8.3), the headquarters, works and pieces keeping theirs on their banners, as that comment notes they still do.
- **The soldier: ghoul superseded by the bone guard.** The prototype's first round stood a ghoul by as its soldier; the Decisions comment replaces it with the bone guard† on the footman's poses, kept out of the traffic so a skeleton on the road still means an agent is waiting (§5, §6).
- **The upgrade moment: Human's mechanism, with Undead's ring.** The findings left the upgrade moment unprototyped, to be Human's unchanged. The prototype's signs round then drew the rising top in a rune circle with no scaffold. §3.3 keeps Human's mechanism (scaffold, sixths, the worker up on it, the sound at the end) and keeps the rune circle as the live overlay round the work, so nothing Human built is reworked for Undead.
- **Names.** The town spec's sketch of Undead's line used the game's building names. Per the map's rename decisions, this spec uses none of them: the prototype's working names stand, marked † for step 3's Fantasy rename (§18). Generic words the map keeps — Undead, gold, works, guard — stay.
