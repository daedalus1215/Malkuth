# Grill: City · Roman (`city.roman`)

Questions for the session that settles City's **Roman** era under the complete-sheet standard ([`docs/specs/eras.md`](../specs/eras.md) §2.4, §4). Every answer maps onto a hook or a field that Edo and Sengoku already fill in, so the build becomes "a third sheet like those two", not new architecture.

**How to answer.** Reply per question with `yes` (take the recommendation), `A1`/`A2` (take an alternative), or a sentence. A whole section can be answered with one `yes`.

**Tags.**
- **[forced]**: the spec, ADR 0001 or an owner decision already settles it. It's listed so the sheet is complete. Confirm it and move on.
- **[stamp]**: low-stakes, follows an Edo or City precedent. You can likely rubber-stamp it.
- **[taste]**: a real call for you.

**Ground rules from the spec, applied throughout.**
- Loosely inspired, not strict. Nothing post-antique appears (no glass, no steel, no street lamps, no cars, no fireworks, no rails), but scale bends.
- One town on the shared 10×10 grid (ADR 0001). This is a gift for Roman: Roman towns *were* grid-planned (cardo and decumanus, *insulae* blocks), so the shared grid is historically right, not a compromise.
- **Not a reskin of Modern City.** Each place where Roman could slide into "City in beige" is flagged ⚠ and given a deliberately different answer: towers rising storey by storey, the crane, statue, clock arch, garden court and spire, fireworks, zebra stripes, street lamps, steel truss bridges and vans.
- Reference sheets: `public/themes/japan/edo.js` (data fields), `public/themes/japan.js` `dressed()` (how a sheet's settings dress its hooks), `public/themes/city.js` `SHEET` (the anchor's features and `wear`) and `public/townflow/theme.js` `FEATURES` (15 core features plus `flag` and `area`). Short paths below (`japan/…`, `city/js/…`) are relative to `public/themes/`.

---

## 0. Identity

**R1. Which Rome? [taste]**
- **Recommended:** Early Imperial, about 1st–2nd century AD (Augustus to Hadrian): marble and travertine civic buildings, red-tile roofs, painted stucco, basalt-paved streets, aqueducts, Pompeii/Ostia as the street-level reference.
- A1: Late Republic, more austere (tufa and stucco, less marble, no great baths).
- A2: Late Empire, with walls and towers and a more fortified, Christianising town.
- Why: the early Empire is the most recognisable Rome, and every later recommendation (vigiles, aqueducts, thermae, amphitheatre) is from that window.

**R2. Label, hint and id. [forced]**
- `label: 'Roman'`, `era: { label: 'Roman', dates: 'antiquity' }`, sheet id `city.roman`, era id `roman` (eras.md §4 table, §3.1).
- Why: settled in #97 and the spec.

**R3. Sheet description (picker or tooltip line). [stamp]**
- **Recommended:** "A Roman town that grows with the day's work".
- A1: "A forum town that grows with the day's work".
- Why: this mirrors Edo's "A castle town that grows with the day's work" (`japan/edo.js`).

---

## 1. The agent's building (`building`)

Edo's pattern is `ladder.steps`, `kindsOf`, `crownsOf`, `weights`, `bands` and `titles` in the sheet, drawn through `eraBuilding(sheet, CITY.features, { draw, heightAt })` (`japan/building.js`, `japan/edo/machiya.js`).

**R4. What is an agent? [taste] ⚠ reskin risk**
- **Recommended:** a **domus · house** that grows out and up round its courtyard, read like Edo's machiya widening rather than City's tower climbing.
- A1: an **insula** (apartment block) rising storey by storey with tabernae at street level and timber balconies. It's iconic, but it climbs like City's brick tower and risks reading as City in terracotta.
- A2: a **temple** growing podium, cella, columns, pediment and then gilding. It's grand, but a town of temples reads as a sanctuary, not a town.
- Why: the reskin risk is greatest here. A courtyard house that spreads and gains storeys has a silhouette Modern City never has.

**R5. The ladder (tokens at each step). [taste]**
- **Recommended:** 7 fixed steps on Edo's token table `[0, 15K, 40K, 70K, 110K, 170K, 280K]`:
  1. a tabernae-fronted house with one shop opening;
  2. an atrium with an open *compluvium*;
  3. an upper floor (*cenaculum*);
  4. a peristyle garden behind;
  5. a corner tower room (*turris*);
  6. a second wing round the peristyle;
  7. a roof terrace with a pergola.
- A1: City's curve (`LADDER` in `city/js/tower.js`, up to 2M tokens). This needs a building that can keep climbing, so it pairs with R4-A1.
- A2: 5 steps like Sengoku's `[0, 30K, 70K, 130K, 250K]`.
- Why: a fixed step table suits a house that changes shape, and the news ticker gets one sentence per step (Edo's `news.steps`).

**R6. Kinds (the look's kind). [taste]**
- **Recommended:** 5 by facing, built from named materials so that palettes remap them (Kind glossary entry):
  - **painted stucco** (Pompeian red and ochre bands);
  - **brick-faced** (*opus latericium*, Ostia);
  - **net-work stone** (*opus reticulatum*);
  - **marble-faced**;
  - **timber-and-plaster** (*opus craticium*).
- Plus one special kind (R7).
- A1: by trade, like Edo (baker, fuller, wine seller, potter, bronzesmith). This is close to Edo's model, so Roman would feel like "Edo in Latin".
- Why: City's kinds are materials (glass, brick, stone, deco, modern) and Edo's are trades. Roman as a City era follows City's material idea, in ancient materials.

**R7. A special kind like the pagoda (always in Change look, own ladder, fixed weight)? [taste]**
- **Recommended:** **a small temple** (*aedes*) on a podium. Its ladder is 5 steps: podium, cella, columns, pediment, then gilded acroteria. Weight 1 in 10. It always wears its acroterion, so Change crown is off for it (Edo pagoda rule, japan-theme.md §5.2).
- A1: no special kind.
- A2: a **shrine of the Lares** (*aedicula*), smaller and commoner (1 in 6).
- Why: the pagoda device gives the skyline a sacred accent. It is already supported by `growthOf`'s `{ ladder: PAGODA, sign: false }` branch in `japan/building.js`.

**R8. Crowns (what tops it). [stamp]**
- **Recommended:** 6:
  1. plain ridge with antefixes;
  2. vine pergola;
  3. dovecote (*columbarium*);
  4. bronze statue acroterion;
  5. rooftop water cistern;
  6. rooftop shrine niche.
- A1: drop the cistern and keep 5.
- Why: Edo has 6 (`crownsOf`). Each crown is a distinct silhouette at map zoom.

**R9. Band (the model's colour on the building). [taste]**
- **Recommended:** a **cloth awning over the shop opening** in the model's colour.
- A1: a **painted frieze stripe** under the eaves, which is closer to City's band under the roof.
- Why: the awning reads at a distance, as Edo's noren does, without copying a noren's shape.

**R10. Band colours (8, the same under every palette). [stamp]**
- **Recommended:** Tyrian purple, madder red, saffron, woad blue, verdigris green, yellow ochre, umber, chalk white.
- Why: these are the period's dyes and pigments. Edo did the same with its 8 dyes (`bands` in `japan/edo.js`).

**R11. Sign (the harness glyph). [stamp]**
- **Recommended:** a **painted signboard** over the door, after Pompeii's shop signs, carrying the harness glyph.
- A1: a terracotta relief plaque beside the door.
- Why: it plays the part of Edo's standing andon and City's tower sign.

**R12. Beacon (the state sign: lit, blinking or unlit). [taste]**
- **Recommended:** a **bronze brazier on a tripod** on the highest roof. Its fire is the state colour, and it blinks when the agent needs you.
- A1: a hanging **bronze oil lamp** (*lucerna*) on a bracket off the roof. It's more domestic but smaller at map zoom.
- Why: the brazier reads at City zoom, and fire is the era's only light. Edo's lantern-on-a-pole is the precedent (`japan/key.js` `LIT_STATES`).

**R13. Working sign (progress to the next step). [stamp] ⚠ reskin risk**
- **Recommended:** the next part in timber scaffolding with a **treadwheel crane** (*polyspastos*), its wheel turning while the agent works.
- A1: scaffolding only, with no crane.
- Why: it's the ancestor of City's crane and visibly not it.

**R14. Subagents (`o.minion`, drawn by City as white vans). [taste]**
- **Recommended:** a **mule with panniers**, its saddle cloth in the agent's band colour.
- A1: a two-wheeled handcart (*carrus*).
- A2: a runner carrying a wax tablet.
- Why: City draws subagents as vans (`city/js/skyline.js:406` `drawVan`).
- ⚠ Finding: today Edo and Sengoku fall through to City's van too (`japan/building.js:45`: `if (o.minion || !o.agent) return cityFeatures.building.drawAgent(...)`). So the Japanese eras currently show a 20th-century van. Roman must override this. Do you want a ticket to fix Edo and Sengoku as well (a kago runner, or a packhorse)?

## 2. What it shows (`shows`)

**R15. Particles, overlay and rings. [stamp]**
- **Recommended:** keep City's `particle`, `drawOverlay` and `drawRings` as Edo and Sengoku do (both spread `CITY.features`), with the brazier's smoke as the only Roman addition.
- Why: these are flow-level signals, and every era reuses them today.

## 3. Flag (`flag`: a group's mark)

**R16. The mark by each chat's building in a group. [stamp]**
- **Recommended:** a **vexillum**: a square cloth hung from a crossbar on a pole, in the group's colour.
- A1: a round painted shield on a post.
- Why: it plays the part of Edo's nobori and City's pennant, and it's instantly Roman.

## 4. Area (`area`)

**R17. How a group's Area is drawn. [stamp]**
- **Recommended:** a low marble kerb, a paved square with a tall vexillum standard, and an **inscribed stone** (*titulus*, capitals) as the area's sign.
- A1: a portico (colonnade) on two sides of the square.
- Why: it follows Edo's pattern (`japan/area.js`: gate, square and sign) and City's (`city/js/area.js`: kerb, square, flagpole, sign).

## 5. Headquarters (`headquarters`)

**R18. What stands as a project's headquarters? [taste]**
- **Recommended:** a **basilica**: a long colonnaded hall with a clerestory and a red-tile roof, and a pediment on its short end facing the street. It fits City's 3×3 footprint (`HQ = [1, 1, 3, 3]` in `city/js/tower.js`). The project's colour hangs as a banner between the front columns.
- A1: the **curia** (a senate house): a tall plain brick box with bronze doors. It's more "hall" but less recognisable.
- A2: a **Capitolium temple**. This collides with R7's temple kind.
- Why: the basilica is the civic heart of a Roman town and reads differently from both City's low tower and Edo's keep.

**R19. Per-project variation. [stamp]**
- **Recommended:** by seed, choose 6, 8 or 10 front columns and whether the far end has an apse (Edo keeps vary their tiers by seed).
- Why: it's the keep precedent (`japan/keep.js`).

**R20. On an industrial or zoned lot, does the HQ change? [taste]**
- **Recommended:** no. The basilica stands on every lot, as Edo's keep does (japan-theme.md §5.3).
- A1: City's rule, where an industrial lot's HQ becomes a works office (here a *collegium*'s guild hall).
- Why: a single HQ is cheaper and matches the zoning answer recommended in R43.

## 6. Responders (`responders`)

**R21. Error: who comes? [stamp]**
- **Recommended:** the **vigiles** (Augustus' fire brigade). A squad of 4 runs in with buckets, a hand **siphon** pump and long hooks, forms a bucket line at the building and stands by. At night one holds a torch.
- Why: this is a historical one-to-one with City's fire engine. Traffic words: `fire: ['vigiles squad', 'vigiles squads']`.

**R22. Waiting on you: who comes? [taste]**
- **Recommended:** **two lictors with fasces** at the door, waiting to summon you. Lictors summoned citizens before a magistrate, which fits "needs you".
- A1: a **courier** (*tabellarius*) on horseback with sealed tablets, waiting for a reply. This is close to Sengoku's horo messenger.
- Why: lictors are unmistakably Roman and don't echo either Japanese era.

**R23. Police setting (`police`: "a unit across the road" or "two at the kerb"), as Edo and Sengoku have it? [taste]**
- **Recommended:** **no setting**. Lictors are always a pair at the kerb.
- A1: keep the setting, choosing between a unit of urban cohort soldiers across the road and two lictors at the kerb.
- Why: the spec says no new settings without a genuine either/or (§2.3), and this one only exists in Japan because of the modelled-people work.

## 7. Build menu (`build`)

Prices, sizes, facings, stops and behaviour are City's (japan-theme.md §5.5: "Only the look and name change"). **[forced]** The piece list comes from `KINDS` in `city/js/build.js`, `INDUSTRY` in `city/js/industry.js` and `INFRA` in `city/js/infra.js`. The pattern to follow is `tablesOf`/`catalogOf`/`ownKinds` in `japan/build.js`.

**R24. Rows. [stamp]**
- **Recommended:** **Buildings · Trades · Aqueduct**, mirroring Edo (if R48 keeps the supply network). Otherwise **Buildings · Trades**.

**R25. Counterpart for each City piece. [stamp]** Answer with "yes", or name the row numbers you want changed.

| # | City (price, size) | Recommended Roman | Alternative |
|---|---|---|---|
| a | Bus stop (10, 1) | **Raeda halt**: a mounting block, a bench and a milestone; the raeda stops here | Litter stand |
| b | Corner shop (40, 1) | **Thermopolium**: a hot-food counter with sunk jars (*dolia*) | Bakery counter |
| c | Café (50, 1) | **Caupona**: a tavern with benches under a vine pergola, a figure per agent at work | Wine bar (*popina*) |
| d | Pocket park (60, 2) | **Hortus**: cypresses, box hedges, a herm | Small vineyard |
| e | Fountain plaza (80, 2) | **Nymphaeum**: an apsed fountain house | Shrine of the Lares |
| f | Footbridge (100, 1×4) | **Stone arch footbridge**, river only (streets: *kept, not drawn*, as in Japan) | Timber footbridge |
| g | Radio mast (120, 1) | **Signal tower**: a timber tower with a fire beacon and the vigiles' horn | Water-clock tower |
| h | Station (150, 2) | **Mansio**: a posting inn; the raeda stops here, and its whitewashed notice board (*album*) lists the running agents | Stables (*stabulum*) |
| i | Stadium (300, 3) | **Amphitheatre**: a ring of arches and a striped awning (*velarium*). Crowd only, **no combat drawn**. Cheers when an agent finishes | Theatre (semicircle) |
| j | Water tower (90, 1, turned for colour) | **Dyer's vats**: cloth drying on a frame; turning it changes the dye and so the band colour (Trades) | Fuller's frame |
| k | Gasholder (160, 2) | **Granary** (*horreum*): grain heaps rise with agents at work (Trades) | Amphora store |
| l | Container yard (200, 2) | **Amphora yard**: ox carts (*plaustra*) call to load (Trades) | Carters' yard |
| m | Construction site (140, 2) | **Builders' site**: a treadwheel crane lifting a column drum (Aqueduct row, as Edo files it) | Road-builders laying paving |
| n | Pylon (15, 1) | **Aqueduct arch**: a pier and arch carrying the channel to the next | Water pipe junction |
| o | Wind turbine (70, 1) | **Street fountain** (*lacus*): its spout runs while agents work | Water-lifting wheel |
| p | Substation (180, 2) | **Castellum divisorium**: the distribution house where the mains branch | Settling tank |
| q | Nuclear plant (450, 3) | **Aqueduct head**: a spring-house and reservoir behind a dam, its spill rising with more agents at work | Mountain spring |
| r | Freight railway (6, laid) | **kept, not drawn** **[forced]**: no railway (#97: "no railway in Roman") | none |

**R26. A piece of Roman's own (like Edo's bathhouse or Sengoku's Noh stage)? [taste]**
- **Recommended:** **Thermae · baths** (110, 2×2): steam rises from the hot room while agents work. Give it a **direct pair** with Edo's public bathhouse, both ways, so a bath stays a bath across sheets. The spec allows `direct` "only where a pair needs one" (§3.4), and this is that case.
- A1: no own piece.
- Why: the baths are the most Roman building there is, and Japan has the hook already (`ownKinds`, `addKinds`).

**R27. Edo's bathhouse and Sengoku's Noh stage, seen under Roman. [stamp]**
- **Recommended:** bathhouse → Roman thermae (the R26 direct pair). Noh stage → **kept, not drawn**.
- A1: Noh stage → a small **odeon** (roofed theatre).

## 8. Town pulse (`pulse`)

**R28. What the pulse hears. [stamp]**
- **Recommended:** City's own pulse (traffic, bridges, built items, supply) with the era and palette appended to `backdropKey`, exactly as `dressed()` does in `japan.js`.
- Why: hooks only draw (ADR 0001). This is plumbing.

## 9. Landmarks (`landmarks`)

The hours (10 / 25 / 60 / 120) and the four places are flow rules **[forced]** (japan-theme.md §3.6). None of the landmarks may copy a Build-menu piece.

**R29. The 10 h landmark (the statue's spot, beside the door line). [taste] ⚠ reskin risk**
- **Recommended:** a **sundial** (*hemicyclium*) on a carved pedestal. Its gnomon's shadow follows the real hour, as Edo's time bell keeps the town's time.
- A1: a **bronze equestrian statue**. This is the honest Roman answer, but it is literally City's statue.
- A2: an **altar** with a garland.

**R30. The 25 h landmark (the arch's spot, over the way in). [taste]**
- **Recommended:** a **triumphal arch**: a single bay with an inscription panel in the project's colour, garlanded.
- A1: a **Janus gate** (*quadrifrons*: a four-way arch).
- Why: City's clock arch descends from this. It's a deliberate ancestor echo, not a reskin, because it has no clock and is marble with an inscription. Say if you'd rather avoid any arch.

**R31. The 60 h landmark (the garden's spot, front corner). [taste] ⚠ reskin risk**
- **Recommended:** an **honorific column** with a spiral frieze and a gilded statue on top (Trajan's column at small scale). It's tall, so it reads from afar.
- A1: a **sacred grove**: three cypresses round a small altar.
- A2: a **nymphaeum**. This clashes with R25e, and City's garden court already has a fountain.

**R32. The 120 h landmark (added to the headquarters). [stamp]**
- **Recommended:** a **gilded bronze quadriga** on the basilica's pediment, with gilded roof tiles. It's bold enough to read across the map, like Edo's shachi.
- A1: a **gilded eagle** on the ridge.

**R33. Celebration (the moment a landmark is earned; silent). [taste]**
- **Recommended:** **rose petals** drift down over the lot and the braziers flare. This uses the `drawAir` hook. **No fireworks [forced: anachronism].**
- A1: make it a **Celebration setting** like Sengoku's: *Rose petals* or *Triumph*, where a small procession (a chariot, standard-bearers and garlands) rolls along the main way.
- Why: fireworks are out of era. A Triumph is grand but costs a moving procession. The setting pattern already exists (`celebrate(settingOf(era, 'celebration'))` in `japan.js`).

**R34. Landmark names (English / Latin with gloss). [stamp]**
- **Recommended:** Sundial · *solarium*, Triumphal arch, Column of honour, Quadriga.

## 10. Time of day (`time`)

**R35. Sky and night. [stamp]**
- **Recommended:** a warm Mediterranean day, an ochre-rose dusk and a deep blue-violet night. Night is lit only by firelight: brazier beacons, torches at the basilica's steps, a glow at the doors of open taverns, and a lighthouse on the harbour yard piece.
- The dark hours (20:30–5:00) are the flow's **[forced]** (`townflow/light.js`).

## 11. Cues (`cues`) and voices

There are eight cues by name: start, done, blocked, error, bus, cheer, fire, police (`city/js/sound.js` `VOICES`). They are synthesised and measured to City's loudness, as Japan's are (`japan/sound.js`, `japan/instruments.js`). This needs a new **Roman instruments** module: lyre (*kithara*), double pipe (*aulos*), horns (*cornu*, *bucina*, *lituus*), drum (*tympanum*), cymbals, bronze bells (*tintinnabula*) and the water organ (*hydraulis*).

**R36. The eight voices. [taste]** Answer with "yes", or name the cues to change.

| Cue | Recommended | Alternative |
|---|---|---|
| start | two plucked kithara notes, rising | two soft tympanum taps |
| done | a bronze tintinnabulum struck twice, the second lower, long tail | a struck bronze bowl |
| blocked | two short aulos pips, the second higher (a question) | two finger-cymbal ticks |
| error | a short falling cornu blast | two low tympanum thuds (close to Edo's taiko) |
| bus (the raeda pulls in) | hooves slowing, iron tyres grinding on basalt, a harness bell | none |
| cheer (amphitheatre; also the landmark's only sound) | City's crowd made lower, no whistles, a **hydraulis** flourish over it | the crowd only |
| fire (vigiles) | a bucina call and the clank of the siphon pump | running feet and shouted orders (but no voices, like Japan) |
| police (lictors) | a two-note lituus fanfare | the measured tap of rods on paving |

## 12. Ways (`ways`)

**R37. Streets. [stamp] ⚠ reskin risk**
- **Recommended:** **polygonal basalt paving** with ruts, raised kerbs and pavements, and **stepping stones** at the crossings in place of zebra stripes.
- The walker's `crossing` stays `'zebra'` (traffic stops for a walker on the stones). Only the ground draws stones instead of stripes. The `walker` roster field is in `city/js/traffic.js` `ROSTER`.
- A1: `crossing: 'gap'` like Edo, with no stepping stones.
- Why: Pompeii's stepping stones are the Roman zebra crossing.

**R38. Lamps and decor. [stamp]**
- **Recommended:** **no street lamps** (as Edo has none). Decor is milestones, street fountains, herms, umbrella pines and cypresses.
- At the main-way corner of each lot, a **crossroads shrine** (*compitum*), as scenery only. It plays the part of Edo's kido gate.

## 13. Traffic (`traffic`: the roster)

**R39. The roster. [taste]**

| Slot | Recommended | Alternative |
|---|---|---|
| car (the street's own) | people on foot, porters with amphorae, a mule with panniers, the odd litter (*lectica*) with bearers | handcarts |
| bus (calls at stops) | a **raeda**: a four-wheeled carriage drawn by two mules | a litter with four bearers (too close to Edo's kago) |
| lorry (calls at yards) | an **ox cart** (*plaustrum*) loaded with amphorae | a mule train |
| walker | tunics, togas and stolas, some carrying baskets or amphorae; torches after dark | none |
| rush | more people on foot and more porters (the Edo rule) | none |

- Why: these are the City slots (`city/js/traffic.js` `ROSTER`), with the era's vehicles laid over them as `eraRoster` does in `japan/traffic.js`.
- A note for flavour only: Caesar's law kept carts off Rome's streets by day. That can't become a rule, because counts are the flow's **[forced]**.

**R40. People: drawn or modelled? [taste]**
- **Recommended:** **drawn (2D)**, as City's are, with no People setting.
- A1: modelled 3D people like Edo's (`japan/people3d.js`, `public/solid/`), with new tunic, toga and stola models and the People setting.
- Why: modelled people are a large asset job. Drawn people keep Roman's first slice shippable, and they can be added later as a setting.

## 14. River (`river`)

**R41. Bridges and boats. [stamp] ⚠ reskin risk**
- **Recommended:** **stone arch bridges** (one to three arches, after the Pons Fabricius) where streets cross. Boats are **towed barges** (*naves caudicariae*) with amphorae, and a small oared passenger boat. Stone quays in town, earth banks in the country, and the waterfall is kept.
- A1: timber pile bridges, which are cheaper but read as Sengoku.
- Why: City's steel trusses must go. The hook is `useBridges(river)`, as in `japan/river.js`.

## 15. Zoning and industry (`zoning`)

**R42. Works for an industrial lot (City: factory / power station / refinery / grain mill / depot). [stamp]**
- **Recommended:** a **fullery** (*fullonica*) / a **brick and tile kiln** (*figlina*) / an **olive press** (*torcularium*) / a **watermill** (after Barbegal) / **warehouses** (*horrea*).
- The industrial estate (a cell of suburb or country zoned industrial) is an **emporium**: rows of horrea, amphora stacks and ox carts.
- Why: these mirror `KINDS` in `japan/works.js`.

**R43. How do the other four zones show? [taste]**
- **Recommended:** **Asia's model**. Agents stay domus and the basilica stays, and each lot shows one **yard piece** per zone by seed (`japan/yards.js` `zonesOf`):
  - **Residential:** an insula (apartment block) / a street fountain and washing yard / a crossroads shrine / a vegetable garden / a cistern.
  - **Commercial:** a row of tabernae / a market hall (*macellum*) with its round fountain house / a bakery with donkey mill / a barber's under a portico / a bookseller's.
  - **Harbor:** a merchant ship (*corbita*) at a stone quay / quay horrea / a **pharos** lighthouse / fish-salting tanks (garum) / boat sheds.
  - **Civic:** a small temple / the curia / a schoolroom under a portico / a rostra with statues / a public latrine. (For the last, A: a library.)
- A1: **City's model**, a **zone set**. Agents become five ladder buildings per zone (for example, residential: insulae, domus and villas). That's 20 new ladder buildings, and it's a large build.
- Why: City's anchor uses zone sets, so this is the one place Roman would behave unlike its own theme. The GLOSSARY's **Zone** entry would need "and Roman" beside Asia. A1 is the faithful choice. The recommendation keeps the first slice buildable.

**R44. Zone names in Roman words. [stamp]**
- **Recommended:** Downtown → *Forum*, Industrial → *Workshops*, Residential → *Houses*, Commercial → *Market*, Harbor → *Port*, Civic → *Public*.

## 16. Suburbs and country (`country`)

**R45. Suburbs. [stamp]**
- **Recommended:** small tile-roofed houses and walled gardens. Where lanes leave town, **tomb monuments** line them (Roman law buried the dead outside the town, along the roads).
- A1: leave the tombs out.
- Why: the tomb-lined road (Via Appia) is the most Roman thing about leaving a Roman town. Say if it's too sombre.

**R46. Country. [stamp]**
- **Recommended:** a **villa rustica**, vineyards and olive groves on **centuriated** fields (a grid of field strips), oxen ploughing, sheep and umbrella pines. If R48 keeps the supply network, aqueduct arches stride across the country.

## 17. Rim (`rim`)

**R47. The island's rim. [stamp]**
- **Recommended:** City's layers recoloured (as `japan/rim.js` does). Where streets run off the edge, the cut shows a **Roman road's layers** (*statumen*, *rudus*, *nucleus*, then the basalt *summa crusta*), not mains and cables.
- A1: plain recoloured layers.

## 18. Optional features (`keeps`)

**R48. Supply network. [taste]**
- **Recommended:** **kept, as the aqueduct**, using the Aqueduct row (R25n–q). A lot the aqueduct reaches gets a **street fountain at its door**, and its open taverns glow after dark.
- A1: dropped (`supply: false`), like Sengoku.
- Why: Rome is the archetype aqueduct. It deliberately echoes Edo's Tamagawa aqueduct, so the same built pylons become arches in Roman and well-heads in Edo.

**R49. Railway. [forced]**
- `railway: false`. Track is kept, not drawn (#97).

**R50. Seasons. [stamp]**
- **Recommended:** `seasons: false` (City, Edo and Sengoku don't keep them).
- A1: keep them, with a winter of bare vines and the olive harvest.

## 19. Settings (genuine either/or only; §2.3, §7)

**R51. Palette (three, like Edo's). [taste]**
- **Recommended:**
  - **A · Marble and terracotta** (default): travertine-cream civic stone, red tile, ochre and white stucco, umbrella-pine greens, a warm brown night.
  - **B · Pompeian fresco**: saturated Pompeian red, yellow ochre, black and cinnabar on the houses, a deep-blue night.
  - **C · City's ground, Rome's materials**: City's lawns, sky and night (as Edo's C is).
- A1: B as *Ostia brick*: an all-brick-and-tile town.
- Don't: a "white marble ruins" palette. Ruins are the modern view of Rome, so it's out of era. Roman buildings were painted.
- Why: these are the same three ideas as Edo (`japan/palettes.js`). C keeps Roman sitting comfortably beside Modern.

**R52. Words: *Latin with gloss* or *English*? [stamp]**
- **Recommended:** keep the Words setting. Latin leads only for things English has no plain word for, or that are the era's signature: *domus, basilica, vigiles, lictor, vexillum, raeda, mansio, thermae, thermopolium, caupona, horreum, castellum, nymphaeum, lacus, insula, quadriga*. Everything else is plain English, and UI action words stay English. **No macrons.** Capitals inscriptions appear only drawn on the map, the way kanji is in Japan (japan-theme.md §4.4).

**R53. Other settings. [taste]**
- **Recommended:** **Celebration** only if you take R33-A1.
- Don't add People or Police settings unless R40-A1 or R23-A1.

**R54. Does City gain theme-level Ambience and Tunes in Sound, shown only while an era with them is worn? [taste]**
- **Recommended:** **yes.** Roman gets Ambience (R58) and a score (R59). The toggles mirror Asia's (`setAmbience`, `setMusicOrder` in `japan.js`) and hide under Modern, which has neither.
- A1: Roman stays silent like Modern: no ambience and no score.
- Why: §2.3 allows "cross-era sound toggles where the theme has them". It's a genuine on/off, but it's new City-level UI, so it's your call.

## 20. Words (sheet `words`, `labels`, `short`, `news`, `traffic`, map key)

**R55. Nouns. [taste]**

| | City | Recommended Roman | Alternative |
|---|---|---|---|
| lot | block | **insula · block** (*insula* is literally the Roman word for a city block) | vicus · ward |
| hall | hall | **basilica** ("Move basilica") | forum |
| agent | tower | **domus · house** (plain: *house*) | none |
| ticket | tickets 🎟 | **sesterces**, with a bronze coin icon (a laureate head) | denarii |
| empty title | none | "The forum is quiet" | none |
| canvas label | none | "Isometric Roman town of running agents" | none |

- If lot = insula, the residential yard piece in R43 becomes "apartment house (*cenacula*)" so the two don't collide.
- The GLOSSARY's **Ticket** entry would gain "Roman says sesterces".

**R56. State labels. [taste]**

| state | City | Edo | Recommended Roman |
|---|---|---|---|
| thinking | Thinking | Reckoning | **Deliberating** |
| tool | Working | At work | **Labouring** |
| responding | Replying | Sending word | **Dispatching** |
| blocked | Needs you | Calls for you | **Summons you** |
| done | Finished | Done for the day | **Concluded** |
| idle | Idle | Idle | Idle |
| error | Error | Ablaze | **Afire** |
| asleep | Asleep | Asleep | Asleep |
| rested | At rest | Shuttered | **Shutters up** |

- Counts bar: *labouring · summon you · idle · afire*.

**R57. News ticker steps, traffic card words and map key wording. [stamp]**
- **Recommended:** derive them mechanically from the answers above, the way `japan/edo.js` `news` and `traffic` and `japan/key.js` do. For example: "{town}'s domus adds an upper floor" and "Brazier on a tripod off a house's roof".

## 21. Sounds beyond cues: Ambience and score

**R58. Ambience (only if R54 = yes). [taste]**
- **Recommended:**
  - a **cockcrow** at dawn (5:30);
  - the **vigiles' night round**, a horn and footsteps after dark every few minutes;
  - **fountain splash**, only when zoomed in close;
  - a **smith's hammer** by day, from a workshops yard;
  - **cart wheels on basalt** after dark (the night carts of Caesar's law);
  - **oars and lapping water** on the river.
- These play 6 dB under the bus cue, at most one every 20–40 s (japan-theme.md §3.5).
- A1: a "Roman hour" crier on the hour. That is a voice, and the precedent is no voices.

**R59. Score (only if R54 = yes): two tunes, day and night. [taste]**
- **Recommended:**
  - *Morning in the Forum* (by day): kithara and aulos over tympanum and cymbals, Dorian mode on E, at 100.
  - *Lamps on the Palatine* (after dark): solo kithara with a syrinx between phrases, Hypolydian on F, at 60.
- Written for the theme and synthesised as Japan's are (`japan/tunes.js`, `japan/score.js`). Nothing borrowed.
- A1: day as a **hydraulis** (water organ) piece. It's louder and more "games day".

## 22. Chrome: favicon, sheetLabel, panel

**R60. Favicon. [stamp]**
- **Recommended:** a temple-front pediment on four columns, cream on a **Pompeian-red** rounded square, with a gold acroterion. Build it with the same `icon()` approach as `japan.js`.
- A1: the basilica's long side.

**R61. sheetLabel and Map key title. [forced]**
- `sheetLabel: 'Roman'`, so the key reads **City · Roman** (§3.3).

**R62. Panel palette (fixed per era; targets `data-sheet="city.roman"`). [taste]**
- **Recommended:** dark **Tyrian-purple glass** with **gilt** lines and accent, plus a light variant through City's family rule.
- A1: **terracotta glass** with marble-cream lines.

## 23. Goldens and cue log (new only; nothing existing re-baselined) [forced]

**R63. Shots to add. [stamp]**
- **Recommended:** mirror Japan's set in `tools/golden/golden.mjs` `SHOTS`, with the query `?theme=city&era=roman`:
  - `city-roman-day`, `-dusk`, `-night`;
  - `-b` and `-c` (palettes);
  - `-close` (claude:alpha-1, z 2);
  - `-zones` (ZONED);
  - `-area`, `-area-close`, `-area-view`;
  - the cue log `city-roman-cues.log`.
- Add `city-roman-supply` (an aqueduct line from the fixture) if R48 = kept, and `city-roman-celebration` if R33-A1.
- A1: also add a `-far` shot (z 0.5) to prove the silhouette isn't City's at a distance. This is worth it given the reskin risk.

---

### Already decided (no need to ask)
- Sheet id `city.roman`, era id `roman`, label `Roman · antiquity`.
- Items built under Roman are `city.roman:…`, and looks go in `towns.sheetLooks['city.roman']`.
- Counterparts route through the `city` anchor.
- Landmark hours and places, the 3×3 HQ footprint and the 10×10 grid are fixed.
- City's prices and sizes stand.
- No railway, no fireworks, no glass, steel or lamps.
- New goldens only.
- Era-level keys are `malkuth.city.roman.<key>` (eras.md §3, §4, §7, §9).

---

## Decisions (settled 2026-12-24)

All `[forced]` and `[stamp]` items stand as recommended in this brief. The `[taste]` calls were settled with the owner:

- **R1:** Early Imperial (1st–2nd c. AD) for the first Roman sheet. Keep the design open to adding the Late Republic and Late Empire as later period choices/eras.
- **R4:** Start with the **domus · house** as the agent's building. The owner wants all three building styles eventually (domus, insula, temple), potentially varying by zone; domus comes first.
- **R5:** Use **City's curve to 2M tokens** (all buildings should eventually share it, Edo included; Edo is out of this ticket's scope).
- **R6:** Materials (painted stucco, brick-faced, opus reticulatum, marble-faced, timber-and-plaster) plus the special temple.
- **R7:** Small temple (*aedes*) special kind, 5-step ladder, weight 1 in 10, no Change crown.
- **R9:** Cloth awning over the shop opening in the model's colour.
- **R12:** Bronze brazier on a tripod on the highest roof.
- **R14:** Mule with panniers, saddle cloth in the agent's band colour. (#112 covers Edo/Sengoku's van fallback separately.)
- **R18:** Basilica as headquarters.
- **R20:** Works-office rule: on an industrial/zoned lot, the HQ is a *collegium* guild hall instead of the basilica.
- **R22:** Two lictors with fasces at the door.
- **R23:** Keep a Police setting: a unit of urban cohort soldiers across the road, or two lictors at the kerb.
- **R26:** Thermae · baths own piece (110, 2×2, steam while agents work), direct pair with Edo's bathhouse both ways.
- **R29:** Sundial (*hemicyclium*) on a carved pedestal.
- **R30:** Triumphal arch.
- **R31:** Honorific column with spiral frieze and gilded statue.
- **R33:** Rose petals only (no Celebration setting; fireworks forbidden).
- **R36:** All eight recommended cue voices.
- **R39:** Recommended traffic roster (foot traffic/porters/litters, raeda, ox cart, walkers, rush porters).
- **R40:** **Modelled 3D people** (tunic, toga, stola figures) with a People setting, following Asia's People pattern.
- **R43:** Asia model: agents stay domus, HQ stays basilica (except industrial collegium), zones use yard pieces by seed. All-three building styles by zone is a later path, not this slice.
- **R48:** Keep supply as the aqueduct.
- **R51:** Palettes A Marble and terracotta (default), B Pompeian fresco, C City's ground with Rome's materials.
- **R54:** Yes: City gains theme-level Ambience and Tunes in Sound, shown only while an era with them is worn (Roman).
- **R55:** Recommended nouns (*insula · block*, *basilica*, *domus · house*, *sesterces* with bronze coin icon, "The forum is quiet").
- **R56:** Recommended state labels (Deliberating, Labouring, Dispatching, Summons you, Concluded, Idle, Afire, Asleep, Shutters up).
- **R58:** Recommended ambience set.
- **R59:** Recommended score pair (*Morning in the Forum*, *Lamps on the Palatine*).
- **R62:** Dark Tyrian-purple glass with gilt lines/accent, plus light variant via City's family rule.
