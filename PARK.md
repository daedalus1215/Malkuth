# The theme park: what an attraction is, and how the crowd moves

The contract every attraction is built to (by hand or by an agent in parallel), and how the park's guests behave.
An attraction is its drawn module (An attraction's contract); `public/themes/park.js` runs the park, from its modules in
`public/themes/park/js/` (How work is split, below, has the map).

## The prompt cycle

A chat is a cluster of buildings: its first prompt's **ride**, and a **stall** for each prompt after. A prompt is a turn:
from the prompt you send to the agent's reply.

| The chat | Its ride |
| --- | --- |
| No prompt yet | Plot staked out, "coming soon" |
| First prompt, turn running | Going up: stages 0–7, by time into the turn |
| Prompt sent (any later one) | **Boards:** guests from the crowd walk to its entrance and take their seats |
| Turn running | **Runs**, full |
| Needs you (a permission prompt, a question mid-turn) | **Stalls** mid-ride: stopped with its riders on, warning light |
| Turn ends (finished, asked you something, error) | **Stops and unloads:** its riders get off at the exit and join the crowd |
| Idle | Open and empty, gate closed |
| Asleep | Faded and grey, empty |

**Its status is on its ride.** The bubble (thinking, the tool, needs you, `!`, `?`) floats just over the top of the
ride, its name sits at the ride's front edge, and its rings (picked out, news for you) go round the ride's base. No
figure stands in for the chat. Clicking the ride or any of its stalls opens the chat.

A later prompt's stall goes up while its turn runs (its stages 0–2) and opens when the turn ends. Its ride
boards and runs alongside.

The ride is never the bottleneck. Boarding that's still going when the turn ends just stops. If the crowd has
too few guests to fill it, new guests arrive from the park's entrance to make up the rest.

## An attraction's contract

An attraction is a ride or a stall. Under the Field guide art style each is **drawn**: one module, drawn in code and
baked. Until every one is, the Blender renders are the fallback (Art style), and their old contract is
kept at the end of this section for the subjects still on them.

### One module, `META` and `draw`
- **One module per subject** in `public/themes/park/js/drawn/` (the ferris wheel's is `drawn/ferris.js`), exporting
  `META` and `draw`, listed by hand in `drawn/index.js`. Its name is the `sprites.json` subject it takes over from, and
  the runtime prefers it to that entry (which stays as the Blender fallback). Nothing is generated: one ride, one file,
  one agent. The ride you build yourself is the same ride drawn in the park's white.
- **`draw(ctx, { stage, state, phase, band, seed })`**, plus `kind` and `facing` for a stall. `stage` is 0–7 going up
  (0–2 a stall's) or `'open'` (a stall's Blender frame calls it 3: its drawing takes either); `state` is `idle`, `loaded` or `run`
  (or `spin`, for a ride with a spin-up: Open, below); `phase` is where in its run loop it is (0 to
  `run`, and `run` itself must draw the same as 0), or in its spin-up (0 to `spin`). It draws in **zoom-1 pixels**, its origin the middle of its footprint
  on the ground; the zoom is the caller's transform, line widths Field guide's `inkZoom`.
- **Read, not passed:** the dark (Field guide's `dim`, `lit`, `light`) and the snow (`snowy`, and `box()`'s tops),
  set for the frame by `frameNight`, as scenery has them.
- **Asleep isn't an input:** the caller passes `SLEEP_GREY` as the band and `state: 'idle'`, and fades it as before;
  the drawing knows it's asleep by that band. **Stalled** is `loaded`; its warning light stays live in `rides.js`. The
  **build loop** (the builders, the sparks) stays live and shared, drawn over whichever stage it's at.
- **`seed`** is always 0 from the runtime for an attraction: its bake is every chat's (below).
- **The rest of a chat's arcade**, its trim and its arch (`drawn/trim.js`, `drawn/arch.js`), are drawn modules too,
  `META.kind: 'decor'`, baked as a stall is (by the contract's key, never which chat). The trim's `draw` takes `kind`
  (`flags`, `lights`, `tower`), `phase` (the lights' step, 0 or 1: `chase: 2`) and `facing`, its bay's; the arch's,
  only its `band`, its origin the middle of its span across the ride's front (`META.size: 3`). A stall, its trim and
  its arch are made of the same shapes (`drawn/arcade.js`, not a subject): a bay drawn in its own terms (across it,
  out through its front, pixels up) and truly turned to face, never mirrored.

### What it promises (`META`)
```js
const META = {
  kind: 'ride',              // or 'stall'
  fps: 6, run: 16,           // its loop: phases a second; how many phases its loop truly takes (at most 32)
  capacity: 16,              // riders a full load carries
  entrance: [-0.6, 1.75],    // tiles from its middle: where the queue's head stands
  exit: [0.7, 1.75],         // where riders step off
  board_secs: 6,             // how long a full load takes to board (and to unload)
  height: 2.6,               // tiles over its footprint's back corner (at most 3.6): sizes its bake, places its bubble
  sameAs: (p) => p,          // optional: the run phase that phase p is drawn exactly as (its bake is that one's)
  spin: 12,                  // optional: its spin-up's phases, from loaded into run (at most 32; the swing ride's)
};
```
- The **footprint** is fixed by kind (a ride 3 × 3, a stall 1 × 1), not declared. The entrance and exit are on the
  front edge (+gy on the map, lower left on screen), clear of each other; nothing stands past the footprint but the
  gate, the queue rail and the sign at the front, at most 0.3 tiles out.
- `height` replaces Blender's `w`, `h`, `ax`, `ay`. Blender's `keep`, `snow`, `lit` and `colors` are dropped.
- `sameAs` is for a loop that draws some phases exactly as others: the pirate ship's swing looks the same going up as
  coming down (phase p as 12 − p), so its 24 phases take 13 bakes. A phase and the one it names must draw pixel for
  pixel the same (tested); it changes nothing but what the bake keeps them by.
- Until the Blender renders retire, the park counts a ride's frames by `sprites.json`'s `run` and `fps` (a chat's
  ride may still be Blender): a drawn ride keeps the same `fps`, its `run` goes into `sprites.json`'s a whole number
  of times, and `frameArgs` gives it its own phase. The other fields are `sprites.json`'s, the same.

### Stages: eight for a ride, four for a stall
Each stage must look clearly further on than the one before at 1× zoom, by adding something you can see. A ride's
parts go up in the order you'd build it for real:

| Stage | Ride | Stall |
| --- | --- | --- |
| 0 | Plot staked out: hoarding, sign, a pile of materials | Staked out, taped off |
| 1 | Ground dug, footings poured (grey pads where the legs will stand) | Floor and posts |
| 2 | The base or platform | Walls and counter, open roof |
| 3 | The structure's lower half (legs, lattice, tower to half height), scaffold going up | Open: awning, goods on top |
| 4 | The structure at full height, crane at work | |
| 5 | The moving parts: wheel, arms, track, turntable | |
| 6 | The livery: canopy, panels, seats, the colour going on | |
| 7 | Finishing: scaffold coming down, lights and trim, the gate and sign | |

Stages advance with time into the turn, quickly at first and slower after, so a quick turn sees the start, a long one
sees it nearly done, and it opens as soon as the turn ends, whatever stage it got to:

| Ride stage | 1 | 2 | 3 | 4 | 5 | 6 | 7 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| reached after | 8 s | 20 s | 40 s | 70 s | 2 min | 3 min | 5 min |

| Stall stage | 1 | 2 |
| --- | --- | --- |
| reached after | 8 s | 25 s |

A stage it reaches, it shows with the build loop going (the crane swinging, sparks). A turn that waits on you stops the
build loop where it is.

### Open: idle, loaded and the run loop
- `idle`: built, open, **empty**, stopped. `loaded`: built, stopped, **full** (while boarding, stalled, letting off).
  `run`: running, full, a **seamless loop**: phase `run` is phase 0 again. `run` is the loop's true period: the ferris
  wheel's 16 phases turn it two cabins round, so its parts (all the same every cabin) and its riders (every two) come
  back where they started; the teacups' 16 turn the floor a third round, each cup on to the next's place. Trim run
  phases before detail: a loop doesn't need to bring each rider back to its own seat, only to one that looks the same
  (the bumper cars' 16 are half a lap, each car ending where the car four on began, its riders repeating every four
  cars; 32 phases would be a whole lap at twice the cache; the coaster's 16 are half a lap too, two trains half a lap
  apart carrying the same riders: `drawn/coaster.js`, and the dinosaur coaster's: `drawn/dinocoaster.js`; the octopus
  splash pad's 8 are its wave once round the arms, a third of the Blender pool's 24, since nothing on it goes anywhere).
- **Seats and riders** belong to the drawing: `loaded` and `run` have exactly `capacity` riders, every seat full, no
  partial loads. Riders are Field guide's Figure sat (`drawn/riders.js`: `rider()`, a guest's shirt), each one's kit
  picked by the ride and its seat, so it's the same in every phase. A ride numbers its seats so the seam doesn't show
  (the wheel's repeat every two cabins, as its loop does; the bumper cars' every four cars; the pirate ship's riders
  never change seats, as its loop is one swing there and back; the teacups' are numbered by their place in their cup,
  so every cup carries the same two; the swing ride's every two chairs, as its loop does). A ride with no seats still has its riders: the splash pad's are
  kids on their feet in its water (`rider()`'s `sit: 0`), each where it always stands. The runtime never needs
  seat coordinates. The building site every ride's stages
  go up inside (hoarding, materials, sign, scaffold, crane) is `drawn/site.js`, and the faceted round parts a spinning
  ride is made of (a drum, a disc, a cone, each turnable) `drawn/round.js`.
- **A spin-up** (`META.spin`, optional): a ride that comes up to speed rather than starting at it (the swing ride: its
  chairs swing out as it speeds up) draws `state: 'spin'`, phases 0 to `spin`, as the frames between `loaded` and its
  run. Phase 0 draws as `loaded` does; its last runs on into the run's phase 0, so it turns a whole number of its
  loop's seat-repeats over them and every seat keeps its rider. Every seat's full, and it's lit as it is running. The
  park plays it from when the run began (`rides.js`: `spinFrame`, from the chat's `spunAt`, kept where it's drawn),
  then the run from its phase 0; under Blender renders, or for a ride without one, the run starts as before. Its
  frames are `spin0`…, which only a drawn ride is asked for (`frameArgs`); not baked yet, a spin-up's phase is stood in
  for by its nearest baked, or its `loaded`. (A ride of your own still starts straight into its run: `items.js`'s
  `ownRideFrame` would ask `spinFrame` too.)

### Colour
The model's colour (the band) goes on the ride's livery (canopy, cars, seats, trim; a stall's awning), each face in it
marked `model: true` (or set through `setModel`, which the runtime does), so no snow lies on it. Everything else keeps
its own colour. At least **a fifth** of the ride is the model's colour, so you can tell chats apart. None on riders.

### Lights
On whenever it's built and awake (idle, loaded, run), off going up and asleep: the parts its `-lit` strip had (the
ferris wheel's bulbs round its front rim; the carousel's round its canopy's rim, and one at its top; the pirate ship's skull lanterns, its cannon's flash as it fires, and its
stern lantern). The drawing paints each with `lit(c)` and records its glow with `light(point, r, colour)`; the glows
are drawn live over the stamp. A stall's counter follows the same rule (its hatch lit, its glow out over its counter
whichever way it faces), as do the trim's bulbs (every other one, the two phases the others) and the arch's two
globes.

### The bake cache (`bake.js`)
Each frame of a drawn attraction is drawn once and stamped after (`stampBaked`, from `drawDrawn`):
- **Kept by** its subject, band, zoom (to a quarter), stage, state and phase (or the phase its `sameAs` names), and a
  stall's kind and facing, within its look (the darkness step, the snow, the season). Never which chat: every chat's
  wheel in a colour is one bake.
- **Cut down** to what its drawing drew (the points it drew through, watched as it draws: nothing's read back from
  the GPU), from its box: its footprint and `height` tiles over its back corner, with a margin.
- **Least recently used** dropped past **64 MB** of pixels (scenery's bakes share it); the looks last used are kept
  (the map's and the console's portrait's), the rest dropped as the dark comes down a step.
- **Baked lazily, off the main thread** where the browser can: a bake is mostly the canvas rasterizing it, on
  the CPU whether or not the map's canvas is on the GPU (a ferris wheel's, about 6 ms on a Ryzen 5 2600), so a bake not
  kept yet is asked of a worker (`bake-worker.js`, the same `make()` given the look: a bake comes out the same, pixel
  for pixel) and kept when it's back, a frame or so later; at most 64 asked at once, the rest asked as those come back.
  A frame not baked yet shows the **nearest phase already baked**, or its `idle`; with neither it's baked here and now.
  Never a blank. A worker that fails, or **hangs** (its oldest ask out past **8 s**, twice the longest a busy park on
  a software canvas kept one waiting), is let go and the baking comes back here. With no worker (no `Worker` or
  `OffscreenCanvas`, the tests), it's **about 4 ms an animation frame**
  here (a bake that would take a frame past that waits for the next, by how long its subject's last bake took).
- **The bench** (`node tools/profile/rides.mjs`, on a scratch server; `--gpu 1` for the GPU's canvas; `--ride <name>`
  for another drawn ride): 40 ferris wheels running at zoom 2, in four colours. Drawn live they take
  about 24 ms a frame; baked, 0.2 ms (the Blender strips', 0.3); the whole cache for them (16 phases × 4 colours) is
  32 MB. 40 pirate ships baked take 0.3 ms, their cache 25 MB (13 bakes of its 24 phases, `sameAs`, × 4 colours).
  From cold, on the GPU's canvas a frame that bakes takes 2–4 ms; on a software canvas one bake alone is about 9 ms
  (its raster), so it can't keep to 4.
  40 teacups baked stamp in 0.3 ms a frame, their cache 18.7 MB (16 phases × 4 colours). 40 swing rides: about 60 ms
  a frame live (their riders and gores), 0.2 baked; the cache for them (8 run phases and 12 of spin-up × 4 colours)
  39 MB. 40 carousels: about 58 ms a frame live, 0.3 ms baked on a software canvas, their cache 25.6 MB
  (16 phases × 4 colours, about 0.4 MB a bake). The helter-skelter's run loop takes
  about 7.3 MB a colour at zoom 2.
- **Memory is the risk**, not time: a ride's bakes at zoom 2 are about half a megabyte each. Trim a ride's run phases
  before its detail: a loop needn't run until every rider's back in its own seat, only until each seat holds a rider
  that looks the same, so number them to repeat every few seats (the swing ride's every two: 8 phases, not 32).

### Checked (`test/park-rides.test.js`, for every drawn ride)
Its `META` (as above); every frame inside its bake's box (its spin-up's too), by day and at night, in summer and winter; **every stage
reads at 1×** (each changes plenty of pixels from the one before); **the loop is seamless** (phase `run` against
phase 0); **the colour share** (baked in red, blue, green and yellow, in pairs, at least a fifth of its pixels
differ; asleep grey differs from each as much); its riders (every seat full in loaded, spin-up and run, none otherwise); its
lights (at night only, never going up nor asleep); snow in winter, never on its colour; a phase drawn as its
`sameAs` names, pixel for pixel. Each ride adds its own lights and snow checks (the wheel's bulbs; the carousel's
bulbs chasing two on, two off, and snow on its canopy's white gores only). The swing ride's spin-up: from loaded, its chairs swinging out phase by phase, on into
its run's phase 0. The pixels are counted on `test/raster.js`, a canvas in node. What it looks like at
1× is still for your eye.

What's a ride's own (the drop tower's one shot a loop, its beacon blinking as it runs, its pad's paint under the snow)
is checked in its own file beside it: `test/park-droptower.test.js`.

So is the haunted house's own (`test/park-haunted.test.js`): its eyes
(the windows) flickering as it runs and lit standing, what else it lights, its riders vanishing inside (drawn, every
seat full, but under the shed's walls), and snow on its roof, never its canopy. At zoom 2 its idle, loaded and 16 run
phases bake to about 8.5 MB a colour (the ferris wheel's, 9).

What's a ride's own is checked in its own file beside it: the log flume's (`test/park-logflume.test.js`) its loop of a
third of a lap (12 phases, into the Blender strip's 36: its three logs carry the same two riders each, so a log a
third of the way on is the one before it), its splash as each log hits the pool, the station canopy's bulbs (its
lit parts: the Blender flume had no `-lit` strip), its snow, and its group.

The arcade is held to the same in `test/park-stalls.test.js`: every Blender frame of the stall, the trim and the arch
drawn inside its box; every stall kind, every way it faces, at least a fifth the model's colour; its four stages
reading at 1×; each kind's goods told apart from the rest; the counter, the trim's chasing bulbs and the arch's
globes lit as above; snow on a stall, never its awning; and the group rule (a chat with a drawn ride all drawn, a
ride not drawn yet all Blender). A ride's own lights and snow are checked in its own file beside it
(`test/park-bumpercars.test.js`, `test/park-octopus.test.js`).

### The Blender contract (the fallback, till it retires)
A subject with no drawn module is still its `sprites.json` strip, finished art: rendered in Blender from models that
aren't in this repository ([ADR 0003](docs/adr/0003-parks-blender-sources-arent-published.md) says why). Its frames are
`stage0`–`stage7`, `idle`, `loaded`, `run0`…`runN-1`, and its `sprites.json` entry gives the runtime fields above plus
`w`, `h`, `ax`, `ay`. The parts that take the model's colour are its `-tint.png` strip, its lit parts a `-lit.png`
strip, its snow a `-snow.png`.

## Scenery's contract

Scenery (what isn't a ride, a stall or a chat's trim: the planting, the street furniture, the park buildings, the
wall, the water) has a smaller contract than an attraction's. It has no stages, no run, no riders, no capacity
and no entrance or exit, and nothing about it is a chat's.

- **One module per subject** in `public/themes/park/js/drawn/`, exporting `META` and `draw`, listed by hand in
  `drawn/index.js` (`DRAWN`). Its name is the `sprites.json` subject it takes over from (`tree`, `bench`, ...), and
  under Field guide it's drawn as soon as it has a module, one subject at a time (Art style).
- **`META`**: `kind: 'scenery'`; `size`, its footprint in squares a side (1 if it doesn't say; it's what `SCENERY`
  gives what you build of it: the garden and the picnic lawn 2, the lake 3); `height` in tiles, at most 3.6 (it sizes
  the bake and the click's box); `frames`, the frames it draws, exactly its Blender strip's (what the park asks for:
  `oak` and `pine`, `bench0`..`bench3`, `lit0`..); and, for one that turns, `facings` (the bench 4, the hedge 2).
- **Facing and footprint stay as scenery has them**: one that turns has its facing as its frame's last figure
  (`bench2`: 0 its front to +y on the map, each next a quarter turn round, as the park's sides go: 1 +x, 2 −y, 3 −x;
  the hedge's 0 runs along x, 1 along y), and `frameArgs` gives it as `facing`.
- **What the drawing is given:** `draw(ctx, { frame, facing, phase, band, seed })`: its frame's name (an animated
  one's, `lake7`, says where in its loop it is), its facing, a frame by number as `phase`, the band it's tinted (only
  a ghost being placed has one) and a seed. It draws in zoom-1 pixels with the origin at its footprint's middle on the
  ground, as an attraction does; line widths from Field guide's `inkZoom`.
- **Read, not passed:** the season (`seasons.js` `SEASON`: greenery in the palette's swap, `greenery`), the dark
  (Field guide's `dim`, `lit`) and the snow (Field guide's `snowy`, and `box()`'s tops), each set for the frame by
  `frameNight`.
- **Greenery** (leaves, needles, lawns, blossom) takes the season's swap and is unlined (trees and the ground get no
  line); what's built (a bench, a hedge's clipped block, a lamp, a bed's edge, a basket) is outlined. Snow lies on its
  neutral up-facing faces in winter. A lamp's glass is lit with `lit()` and its glow recorded with `light()`; its
  pool of light on the ground is the park's own (`pool`, from whoever draws it), as before.
- **The park buildings** are scenery too, each lit where its Blender strip's `-lit` was and nowhere else: the
  kiosk (an area's hall, three squares, in its area's colour as its band, kept bare of snow) by its frame, `on<i>`
  while the area's chats work (its windows, fanlight and lamps, its bulbs chasing round in three) and `off<i>` while
  they don't; the photo stand's flash on `photobooth0`. The fountain's water and the maze's hedges loop by their
  frames; the fountain's shrubs, the kiosk's tubs and the maze's hedges take the season's swap, and the fountain's
  water is never snowed on (its pools are laid over the snow on their rims). What they're made of beside `arcade.js`'s
  boxes (a turned profile in stripes for a cone, a drum or a dome; a pane on a wall; a shrub in a tub) is
  `drawn/shapes.js`. Baked as the rest: a view at zoom 2 over two areas' halls, the buildings and the rides keeps
  about 51 MB of bakes, made once and kept (the maze's 24 frames and each hall's 12 are most of it).
- **Baked, by bench.** Scenery is drawn once for each look and stamped after (`bake.js`, `stampBaked`, from
  `drawDrawn`): kept by what it is (subject, frame, facing, phase, band, seed) and its look (how dark and warm, the
  snow, the season, and the zoom to a quarter). A park's 600 trees, bushes and lamps take about 11 ms a frame drawn
  live, 2.5 baked (`tools/profile/scenery.mjs`: the gate is the figures', 3 ms). The glows a bake recorded are drawn
  live over its stamp. The two looks last used are kept (the map's and the console's portrait's) and the rest dropped
  as the dark comes down a step, least recently used dropped past 64 MB; baking is done off the main thread where the
  browser can (else at most 4 ms of a frame: The bake cache), and a subject not baked yet is drawn live meanwhile,
  never a blank. The bake holds `height` tiles over the footprint's back
  corner, and its size squares across, with a margin. The rides and stalls are stamped from the same cache (An
  attraction's contract: The bake cache).
- **Checked** (`test/park-scenery.test.js`): its frames are its strip's, its size is `SCENERY`'s, it keeps inside its
  bake's box in every season by day and at night, its greenery is in the season's swap and its snow only in winter;
  the park buildings' own (lit, band, loops, water) in `test/park-buildings.test.js`.

## Your park: what you build that isn't a chat

Besides the chats' rides, you can build scenery and rides of your own (Build in the top bar, or B with nothing picked
out). **The rule that keeps it readable: work always wears its signs, what you build never does.** A chat's ride has a
name tag, a status bubble, rings, an arcade of stalls, its model's colour, and moves with its turns. Yours have none of
these:

- **Scenery** (trees, bushes, benches, lamps, flower beds, fountains, ponds, bandstands) is just scenery.
- **A ride of yours** is painted the park's own white (no model's colour), stands inside a low hedge with a gap for its
  gate, and runs on its own timetable, never stalling, building or showing `!`/`?`. Hovering says "Your …, not a
  chat"; clicking it opens Run it now / Move / Take down, never a chat.

**Riding yours.** Guests ride your rides as they ride a chat's (the same `boardAndUnload`), through the gap in the
hedge. Every 2½ minutes (`OWN_PERIOD`; its own time in that, by its id and the time of day, so every page calls it at
once) a ride of yours calls the guests about it: they queue outside the hedge, by the gap at the middle of its front
(`OWN_GATE`), the line running back along it, and board one at a time (its `board_secs` a load). It runs once full, or
once it's waited 20 s more on the rest (`OWN_WAIT`) with whoever's aboard; for 40 s (`OWN_RUN`); then lets them off
just past the hedge, right of the gap, and they set off into the crowd together. **Run it now** in its menu starts a
call straight away (its menu says where it is: boarding, running, letting riders off, or when it next goes). A page
opened mid-run finds it running, full. The area whose ground it's on (`areaOf`'s `items`, walkways' far ends included)
boards it; on two areas' ground, the first to step it keeps it (`stepCrowd`: `A.own`). One on no chat's area's ground
has no crowd, and fills and empties as it goes, its riders the ones in its pictures (`ownStep`). Each page boards its
own guests, as for a chat's ride, so Run it now is that page's. The run is in `OWN` (by item id), not kept.

**Tickets.** You start with 100, and earn 5 for each prompt sent and 1 for each tool call an agent makes, since the
park opened (its first build, or the city's; the server counts both from the saved days, `lib/day.js` `workSince`, and sends
`parkEarned: { prompts, tools }` with the day; the rates are `PER_PROMPT` and `PER_TOOL` in `public/tickets.js`). The
balance is one with the City's Build menu: each building theme keeps a ledger there (`ledger('park', …)`), and what
stands in the city is spent from the same tickets. A prompt a
ticket alone was too slow: a busy day was ~30 prompts, a tenth of a ride. Counting the tool calls too, the same day's
~850 calls make it ~1000, three rides.

**Takings.** What you've built takes tickets in as it stands: 1% of its price an hour when new, slowing as it ages
(price × ln(1 + hours / 100), `TAKINGS_HOURS` in `park/js/items.js`). So it has taken its price back in about a week and twice
that in four weeks, and it never stops. The slowing keeps a park that has paid for itself from running away with the
tickets. It counts from the item's `built` time, kept with it (a move keeps it; an item from before build times counts
from its `rev`). So it runs while Malkuth is closed and is the same in every browser. Taking an item down keeps what it
took in: the page sends it as `park.takings[id]`, and the first word on an id stands, so two pages can't count it
twice. The Build button's tooltip and the build menu show the takings and their rate now (`+n/h`). Clicking something
you built shows what it has taken in.

What stands costs its price, and taking it down gives the price back, so the balance is always *start + work + takings −
what stands*; there's no spending to keep track of. Prices are `SCENERY` and `RIDE_PRICE` in `park/js/items.js` (2 a square of walkway, 5 for small scenery, 10 a flower bed,
60 a fountain, 80 a pond, 120 a bandstand, 300 a ride). The pond, bandstand and the clipped hedge round your rides are their own subjects (`pond`, `bandstand`, `hedge`, the hedge in two frames, one for each way round).

**Turning a bench**: R while you place it (or move it) turns it a quarter round, and its menu has **Turn**.
It keeps which way it faces (`side`, 0 to 3: +y, +x, -y, -x on the map, as a station's sides go; `TURNS` in
`park/js/items.js`), its sprite is that way's (`bench0`..`bench3`, its model turned a quarter each), and a guest who
comes to sit stands on the side it faces, looking out that way (`itemGoal`'s third, `g.face`). An old bench faces the
front, as before.

**Where it can go.** Only on grass (not a path, the square or off the map, nor the squares along the map's rim, where
the park's wall stands: The wall), clear of a kiosk, a chat's ride and its
arcade, and the rest of what you've built; a ride of yours takes its hedge's ring too. A chat's ride put down (placing,
Move ride) keeps clear of what you've built in turn. Lamps and wild trees where you build give way.

**Kept** on the server with the town (`lib/towns.js` `park: { opened, items, takings }`, each item `{ kind, at, built, rev }`), across
days, the same in every browser. Options → *Show what you've built* hides it all for a view of the work alone.

## The railway

Build a **railway station** (250, 2 tiles) and a line is laid round the park, with a train running on it.

- **The line** runs along the tiles 2 in from the map's edge (`RAIL_IN`), its corners rounded (`RAIL_R`, 1.5 tiles). It's
  drawn by `park.js` on the ground, in the backdrop (`drawOnGround`, the world's hook after the tiles; `backdropKey`
  carries the line, so the cached ground is laid again when it changes): a gravel bed, sleepers, two rails.
- **The station** only goes on the line, on its inside: its ghost snaps to the side nearest the pointer, clear of the
  corners, and shows the line it would lay (green, or red with why). One station only. It keeps which side it's on
  (`side`, 0 to 3: front left +y, front right +x, back right -y, back left -x; kept by the server with the item), and
  its sprite is that side's (`station0`..`station3`, the model turned a quarter round each). The side it's on stays by it
  if the map grows after (a new area); the other three follow the map's edges.
- **Kept clear:** nothing of yours goes on the line, nor a chat's ride ("That's the railway"); a station can't go where
  its line would run over something of yours or a chat's ride ("Your bench is in the way of the line"). Lamps and wild
  trees on it give way. (Something you built before the map grew can end up on a side that moved: the train runs
  through it. Not handled.)
- **The train**, an engine and three open carriages (each car in the four ways a line runs), runs to a timetable by the
  time of day (`trainAt`), so every page has it in the same place: 8 s at the station, getting up to 2 tiles a second
  over 2 s, once round, slowing to a stop with its middle by the station's. Its steam is drawn with the fireworks
  (`drawSteam`: each puff left where it was let out, rising and fading), and it whistles leaving (`sound`,
  `train-whistle`: two notes and a hiss, made with Web Audio, only with sound on).
- **Guests ride it.** As the train comes in (`TRAIN_CALL`, 15 s before it's due), its station calls for riders: the
  guests about it queue at its front door, on the park's side, the line running along its wall. At the station, who's
  aboard gets off first (out of the door, to its right, and off into the crowd together), then the queue gets on, one
  at a time (`TRAIN_BOARD`, 3 s a full load), till it's full (`TRAIN_CAP`: two to a carriage, six) or its doors close
  half a second before it leaves; it leaves on time, full or not, and the rest go back to the crowd. Its carriages
  show who's aboard, filled from the front: `car<d>` two riders, `carhalf<d>` one, `carempty<d>` none. The area whose
  ground the station's on boards it (`stepCrowd`: `A.train`; on two areas', the first to step it keeps it), with the
  same `boardAndUnload` as a ride, gated by `L.doors` (in at the station) and its riders off before any get on
  (`trainStep`). A station on no area's ground has no crowd: its train fills and empties as it goes (`tripLoad`, two to
  six by the trip, the same in every page), as does a trip already under way when the page opened (those riders get
  off into the crowd at the station). Who's aboard is each page's own, as a ride's is. Clicking the station says who's
  aboard and when it's due in.
- Guests also stop at the station's door a while, as at anything you've built.
- Hidden with the rest of what you've built (Options -> *Show what you've built*).
- **Under Field guide** the station and the train are drawn (`drawn/station.js`, `drawn/train.js`), their
  frames their strips' (`station0`..`station3` its side, turned a true quarter round each; `engine<d>`, `car<d>`,
  `carhalf<d>`, `carempty<d>`, the way the line runs). The station: a cream house under a red hipped roof, its door
  toward the park, its platform out to the line under a striped canopy. The train: a green engine, its chimney where
  its steam's let out, and three open carriages under striped canopies, who's aboard sat in them as the shared Figure
  (`drawn/riders.js`), each carriage its own riders (`trainCars` passes the car's place in the train as its seed).
  Neither lights (their strips had no `-lit`); snow on their roofs and canopies in winter.

## The gate

The park's way in (3 squares across, 1 deep): two round cream towers, each with a ticket window in its foot under a
striped awning and a cone roof in red and white stripes with a pennant; an arch between them over three turnstiles,
carrying the park's sign (MALKUTH, edged in bulbs that chase round) and a flag; lamps and tubs of flowers out front. Its
flags ripple (12 frames at 6 fps), and at night its bulbs, ticket windows and lamps are lit (its lit strip). It's the
park's own, not yours: it costs nothing, can't be moved, and stays when what you've built is hidden.

- **Where it stands** (`layGate`, laid again whenever what it's laid round changes: the map's edges, its ground, what
  you've built, the line): by the middle of the map's front-left edge (+y), on its rim, in the park's wall (The wall),
  the railings either side running up into its towers. If something's in the way there, the nearest place along the
  edge that's clear.
- **The avenue,** in a warm brick (`AVENUE_TONES`; your walkways are a pale stone): from the gate straight in
  (`GATE_IN`, 3 squares; or, with a line, over it and 3 squares on past it) and the shortest way from there to the
  square that turns the fewest times (`avenueFrom`, an A* in which a turn costs `GATE_TURN`, 4 squares), round the
  areas' yards, the chats' rides and the fronts of them where their queues stand, and what you've built (it runs over
  your walkways). Laid on the ground with the railway (`drawAvenue`, in the backdrop; its key carries the avenue).
  Lamps stand along it, every fourth square, on its sides in turn; wild trees and the world's lamps on it give way.
  Guests walk faster on it, as on any paving (`pavedSet`), and it has puddles in the rain.
- **Kept clear:** nothing of yours goes on the gate or its avenue, nor a chat's ride ("That's the park's
  gate", "That's the avenue to the gate"); a walkway dragged across it joins it.
- **The level crossing:** with a line, the avenue crosses its front-left straight, just in from the gate, square on, clear of its curves:
  boards between and either side of the rails (`drawCrossing`), and a sign each side of the line (`crossbuck`: a white
  cross edged in red, two red lamps that flash while it's shut). It's shut (`crossingShut`) from when the train is
  `SHUT_AHEAD` (4) tiles off, coming, till its last carriage is over: guests coming to it wait, one behind another,
  either side, facing the line, and go on over once it's open. (A train standing at a station by the crossing shuts it
  too.)
- **Guests in:** a trickle (`stepGate`: one every 8 to 20 s, `ARRIVE_EVERY`) walks in from the map's edge, through the
  turnstiles, over the crossing and along the avenue to the square, stops a moment at the fountain, and goes out
  along the path to an area's door (`gateRoute`), into its crowd: one of the areas being drawn with room for it (ten
  short of `CROWD_MAX`), the busier the likelier (a share for each of its rides).
- **Under Field guide** it's drawn (`drawn/gate.js`), its frames its strip's (`gate0`..`gate11`: its flags
  rippling and the sign's bulbs chasing, a step a frame). Lit after dark as its `-lit` strip was: the sign's bulbs,
  the ticket windows and its two lamps (`lit()`, each glow `light()`); its tubs' leaves in the season's greens,
  flowers in spring and summer; snow on its apron, awnings and sign in winter.
- **Guests out:** of the guests going home, half (`BY_GATE`) don't leave at their area's door but walk on by the
  square and down the avenue, out through the gate and off the edge (`gateHome`), what they bought still in hand.

## The wall

The park's boundary, round the map's rim (a tile of it a frame). It's the park's own, as the gate is: it costs nothing,
can't be moved, and stays when what you've built is hidden.

- **Back and front.** Along the two back edges (-x and -y, behind everything on the map), a brick wall, its courses
  staggered, under a stone coping (`wall0`, `wall1`: along x, along y). Along the two edges toward you (+x and +y,
  in front of everything), iron railings with gold tips on a low brick wall (`rail0`, `rail1`), so the front rows
  are seen through them, not hidden. A brick pier under a stone cap and ball (`pier`) at each corner and every
  `BOUND_PIER` (4) squares along an edge, none within two squares of a corner.
- **Where it stands:** along the middle of the squares on the rim (`BOUND_IN`, half a tile in from the rim's line),
  the gate's line; its corners are those squares' middles, and it's laid a tile at a time from corner to corner, so
  none runs on past one (`boundaryOf`). Laid again whenever the map's edges or the gate move (`boundary`, kept with
  what it was laid from), so it goes out with the map as the park grows (a new area). The railway, 2 in, runs inside
  it.
- **The gate in it:** the gate stands in the front-left edge, the two tiles of railings where it is left out, and
  those either side run up into its towers, their ends inside them. No pier within two squares of it.
  With no gate laid, the railings run on unbroken.
- **Drawn among the rest** (`boundaryDrawables`, with the gate's): the back walls and the pier at their corner before
  everything (their depth less `BOUND_D`), the railings, the other piers and the gate after it all (their depth plus
  `BOUND_D`), each in order among its own: a pier after the tiles either side of it, and the tile of railings that
  runs into the gate's right-hand tower before the gate (`gateDepth`), so the tower stands over its end. A guest out
  past the railings (coming in at the gate, or going home through it) is drawn among them (`boundDepth`), in front of
  the gate or behind it as it stands. In winter, snow on its coping and caps (its snow strip).
- **Under Field guide** it's drawn (`drawn/boundary.js`), a tile a frame as the strip's, on the Field guide
  rim: a run's lines go along it, never across its ends, so the tiles join up; only its faces toward you are drawn.
  Snow on its coping and the piers' caps in winter.
- **Kept clear:** nothing of yours goes on the squares along the rim, nor a chat's ride put down there (its own
  squares and the row in front of it, for its gate): "That's the park's wall" (`onBoundary`; asked last, so the
  railway, the gate and the rest say so first). Walkways can, flat under it. What was built there before keeps its
  place.

## Walkways

Build → **Walkway** (2 tickets a square, first in the menu) and drag across the grass: every square the pointer passes
over, edge to edge, gets one, as far as the tickets go. A click lays a single square. It stays in hand till Esc or a
right-click; a right or middle drag still moves the map.

- **While dragging**, the ghost shows each square green, red where it can't go (the kiosk, a chat's ride or its
  boardwalk, the railway, something of yours, off the map, or out of tickets), and a tag by the last: `12 × 2 🎟 = 24`.
  The park's own paths and the square are paving already: a walkway joins them, and isn't laid over them. Letting go
  lays the green ones, in one word to the server; the toast says how many, and why any weren't.
- **Taking it up:** with the walkway in hand, **Ctrl-drag** over it (orange: `Take up 6 · +12 🎟`). Or click a square
  of one with nothing in hand: *Take up this square*, or *Take up all n* (every square joined to it edge to edge,
  `walkwayOf`). A ride's or the hall's click box can cover the squares beside it; Ctrl-drag reaches those. What a
  walkway took in is kept whole when it's taken up together (`removeItems` adds up the squares' fractions first).
- **Kept** as items, one a square (`kind: 'walkway'`, `at` its square), with the rest (`lib/towns.js`), but under a cap
  of their own (3000 squares; the rest keep theirs of 500). They take in tickets like anything you build. Like
  everything you build they hide with *Show what you've built*, lamps and wild trees on them give way, and a chat's ride
  keeps off them (a ride's default slot with a walkway across it goes to the next).
- **Drawn** flat on the ground with the railway (`drawOnGround`, in the kept backdrop: `backdropKey` carries the
  walkways' version), a colour at a time (`walkSquares`), pale stone in four slabs a square, a kerb where it meets
  the grass, heavier on the two edges toward you. Not between a walkway and the park's paths. The console's portrait
  lays them too.
- **Guests walk faster on paving**: `PAVED_PACE` (1.6×) on your walkways, the park's paths and the square, easing in
  and out over a third of a second. Visitors between areas walk the paths, so they're at that pace all the way.
- **And they take them when it's quicker.** Where an area has walkway squares in its ground (`A.walks`), a guest
  heading somewhere more than two tiles off works out the quickest way over the area's squares (`findWay`, A* on its
  grid: grass costs 1, paving 1/1.6, what can't be walked can't be crossed, nor its corners cut), and if that way goes
  on paving at all, walks it: the squares pulled straight into a few points (`wayPoints`: on the paving it keeps to it,
  off it it heads for where it steps on). A walkway two rows off its straight line is worth the detour; three isn't.
  With no walkways near, guests go as they always did. A guest stuck on its way drops it and goes straight.
- **Strolls:** now and then (three in ten of the goals that would have been "anywhere"), a guest strolls to a square of
  one of its area's walkways (out along one too) and stands there a moment.
- **Out along them.** An area's ground reaches out along any walkway joined to it (a square of it in the area's
  box, or touching it, and every square joined to that edge to edge), up to `WALK_REACH` (30) squares past the box
  (`walksOf`, kept till the box or the walkways change). What you've built beside one of those squares out there is
  the area's to visit too, with the ground round it (an *annex*, where a guest stands to see it), however far off.
  Out there a guest keeps to the walkway (`walkable`: the box, or a square of one, or a little either side of it, so
  a staircase's corners can be got past, or an annex; `offBox`), and the box's walls stand back where a walkway leads
  out of it. Its random wandering spots stay in the box, so the crowd doesn't spread over the grass: out on a walkway,
  a guest is always going somewhere. One that joins two areas is both areas' to walk. Cut one (a square taken up), and
  the far piece isn't the area's any more: guests out there walk back over the grass.
- **Over to the next area by one.** A guest off to see another area (*Visitors keep to the paths*, below) that a walkway joins to
  its own (a square of the area's walkways that's on the other's ground too) walks there along it, if that's quicker
  than out of the door, by the square and the fountain and in at the other's door (`linkTo`: the quickest way over
  the area's squares, against the way round at the paved pace), and joins the other's crowd where the walkway meets
  its ground (`arrive`). A quarter of them go by the fountain anyway, to see it (`BY_FOUNTAIN`).

## Seasons

The park goes through the year: spring from March, summer from June, autumn from September, winter from
December, or one season always (Options → Season, which Warcraft Town's Human lands share; `?season=winter` in the
address for a look). Only winter's snow on the buildings and the Christmas tree are
rendered for it; the rest is the summer's, recoloured or drawn over:

- **The ground, the rim and the sky** take the season's colours (`SEASON_GROUND`, `RIMS`, `SKIES`, from the
  palette's seasonal swap: see Palette): fresh green in
  spring, olive in autumn, snow in winter (the paths swept, but pale). The world's ground is laid from the theme's
  `ground`, a getter by the season; `backdropKey` lays it again when the season turns (the calendar's at midnight,
  or the Options'), once.
- **The greenery** is recoloured from its summer strips, once a season, by what it is (`FOLIAGE`, `seasonPixel`):
  an oak's crown (`leaf`) turns red, orange and gold in clumps in autumn, is snow-laden in winter with bare twigs in
  its shade, and blossoms pink in spring; a bush (`shrub`) the same, but green under its snow; a pine, a clipped hedge
  and the maze (`needle`) keep green, with snow on top in winter; a lawn (`grass`: the garden's, the picnic lawn's)
  yellows in autumn and snows over in winter. Only green pixels change, so trunks, flowers and water stay.
- **The wild flowers** are fallen leaves in autumn and under the snow in winter; a flower bed you built is
  chrysanthemums in autumn and snowed over in winter.
- **The air** (`drawWeather`, over everything): snow falling in winter (unless Options → In winter says it lies),
  leaves drifting down in autumn, petals in spring. On the screen, a tile of them repeated, moving with the map.
- **Snow lies on the rides, the halls, the stalls and the rest** in winter: each has a snow strip (`<name>-snow.png`,
  `snow: true` in its json) that `sprite()` draws over it (`snowOf`, loaded the first time winter wants it). It's a
  third pass the Blender render made of every frame: white where snow would settle, a face turned up (a roof at 55° or
  flatter) above the ground (paths and plots swept), open to the sky (ambient occlusion: not a carousel's floor under
  its canopy), in drifts with gaps (a noise in each part's own space, so a turning canopy takes its snow round with it),
  more gaps on what wears the chat's colour so a ride still says whose it is, and never on water, faces, hair or
  anything lit. post.py made it a ramp of snow's own shades by how lit it is, cropped as the strip is. The greenery
  park.js recolours itself and the people have none.
- **What's drawn** (Field guide) wears its season from the palette (`palette.js`) rather than being recoloured: its
  leaves, needles, lawns and blossom in the season's swap (`greenery`), and in winter Field guide's snow
  (`public/fieldguide/snow.js`, its colour the palette's, set by `frameNight`): a cap on every `box()`'s top and on
  the roofs, ledges and platforms a drawing marks `snowy()`, on up-facing neutral faces only. Never on the model's
  colour (the band `drawDrawn` passes is kept bare, `setModel`, its shades too), nor figures, water or what's lit
  (`model`, `figure`, `water`, `lit`, `bare` on a box's colours). A cap is the snow's colour, dimmed at night,
  outlined in a darker shade of itself, with a small lip over its front edges.
- **The square's Christmas tree** (`yuletree`): from the first of December to Twelfth Night (or all winter,
  when winter's chosen in Options or `?season=winter`) it stands in the fountain's basin, the water frozen round it
  (`yuleOn`, `drawCenter`): a fir in five tiers on a red skirt, baubles, a gold star, presents on the ice, and strings
  of lights round each tier twinkling (`lit0`–`lit3`, at META's fps), with a dusting of snow. Under Field guide it's
  drawn (`drawn/yuletree.js`), the fountain's footprint (`size` 2): the stone basin frozen over, snow along its
  rim; the fir in the season's needles, unlined, a fringe of snow under each tier; a string of red, yellow, blue and
  green bulbs round each tier's skirt, a quarter of them dark each frame, a different quarter each (`bulbOn`), so it
  twinkles; a gold star; presents on the ice in front. The bulbs and the star are its lights: their own colours after
  dark (`lit`), each glow recorded (`light`) and drawn over its stamp.

## Palette

Park has one palette (`palette.js`, `PALETTE`), in Japan's shape: the ground's colours; a **seasonal swap**,
each season's ground and rim over it and its greenery (leaf, needle, grass and blossom colours), with the snow on top
in winter (`swapIn`, `greenery`, `snowIn`); the night's and the dusk's tints (`night`, `dusk`, how far each reaches);
the sky by day (each season's), at dusk and at night; the colour of its lights; and, for the ground under Field
guide, the earth its rim's cut through (`strata`) and its water's colours (`water`). What's drawn takes its colours
from it in place of the per-pixel recolouring the Blender strips get. A Palette setting with variants can come later
without changing the code.

## Night

The park follows your clock (Options → Season and time of day → **Time of day**: *follows your clock* or *always
day*; `?hour=22` in the address for a look): night from nine to five, dusk and dawn warm, an hour or two each side
(`nightAt`, as Town flow has its own). After dark:

- **The dark** is one deep blue (`NIGHT_BLUE`) multiplied over everything drawn so far, warmer at dusk and dawn
  (`DUSK`), in `drawNight` at the start of `drawAir`: the steam, the weather, the fireworks and the bubbles and names
  are drawn after it, so they show as by day.
- **What shines of its own** is lit again over the dark: the parts of a model that glow (the carousel's, the Ferris
  wheel's and the bumper cars' bulbs while they run, a hall's windows and bulbs while its chats work, the haunted
  house's lanterns, the lighthouse, the drop tower's beacon, the photo stand's flash, the Christmas tree's lights...).
  Each such model has a lit strip, `<name>-lit.png` (`lit: true` in its json): the strip's own pixels where it shines,
  from a fourth pass the Blender render made of every frame (white where a material shines, everything else held out, so
  what's in front still hides it; a frame where nothing shines has none). `sprite()` notes each one it draws at night
  (`LITS`, with where it was drawn and on which canvas, so the console's portrait isn't lit onto the map), and
  `drawNight` draws them again at full strength, with a soft halo (the strip blurred once, `litOf`).
- **Pools of light** on the ground (`pool()`, drawn additively): round each lamp; a chat's ride floodlit (in its
  colour while its turn runs, a plain warm light, dimmer, while it's idle; a site going up has its work lights while
  it's building); an open stall's counter; a hall's steps (brighter while its chats work).
- Nothing changes by day: the notes are only taken after dark, and the dark costs one fill and a draw for each light.

**Under the Field guide art style** there's no layer: everything darkens itself, as City's buildings do.
`frameNight` (from `backdropKey`, each frame, before anything's drawn) works out the dark by the park's own clock and
tells Field guide (`public/fieldguide/dim.js`): its darkness and warmth, in one of 16 steps (`STEPS`, `nightStep`),
and the park's tints, its palette's night blue and warm dusk as far as the layer took them (`NIGHT_TINT`,
`DUSK_TINT`, `warmthOf`), so `dim()` makes of a colour what the layer made of it. City's `darkAt` isn't used.

- **What's drawn** dims its colours with `dim()`, paints what lights up with `lit(c, on)` (its own colour once it's
  dark enough and the part's on, else dimmed) and records each light's glow with `light(point, r, colour)`; the
  glows are drawn over it after (`drawDrawn`: `takeLights`, `drawLights`).
- **A Blender strip still drawn** is a darkened copy of itself (`darkened`, in `sprites.js`: multiplied by the
  night's tint, made once per step, only the step it's in kept): its base, its colour's strip and its snow strip.
  Its lit strip (and halo) and the pools of light go over it as they do over the layer.
- **The ground** (the grass, what's laid on it, the lake, the pond and the swan boats' pool, the rim) and **the sky** are drawn in Field guide
  and darken themselves (`ground.js`: see The ground); the backdrop's key has the step, so it's laid again a step at a
  time.
- **What's drawn by hand** (what guests carry and balloons let go of, umbrellas, the crossing's sign, the weld
  sparks, the wild flowers, the flower beds, the rings round a chat's ride or a picked hall, the worn paths' earth:
  the theme's `trail`, an area's sign) dims its colours. The console's portrait is always by day (`daylit`).
- The weather, the steam, the fireworks and the bubbles and names are drawn after, as under the layer.

Under Blender renders nothing changes: Field guide's darkness stays at day, and the layer does the dark.

## The ground

Under Field guide the ground is drawn the way City's streets are (`ground.js`); under Blender renders it's the
world's tiles, as ever. **Where** things lie doesn't change: the world lays the square, the areas' yards, the paths
and the boardwalks under the stalls (`world/layout.js`), the gate lays its avenue, and the lake, the pond, the swan
boats and the walkways are what you build. Only the drawing changes.

- **One picture, a colour at a time.** Each square is a flat fill of its colour in the season (the palette's swap:
  the world lays the ground in it), darkened for the hour by Field guide's `dim()`. The ground's shapes are worked
  out once each time it's laid (`paintOf`) and filled a colour at a time, never a tile at a time; the world keeps
  the picture while the camera's still.
- **Paving.** The paths, the square, the avenue (brick, in courses) and your walkways (stone, four slabs a square)
  have hairline seams and a pale kerb where they meet the grass; none between paving, so a walkway runs on into the
  path it joins. The boardwalks' planks run across them, with a darker edge.
- **The lake and the pond are ground**, drawn as City's river is: a bank round them in the season's grass (the snow
  in winter), flat water with a deeper middle, the earth along the far waterline and the light off the near one.
  They're still what you build, placed and priced as ever. Their drawn modules (`drawn/lake.js`, `drawn/pond.js`)
  put on them only what moves or floats (the lake's ripples, through its loop; the pond's lily pads), and give the
  click its size (`META.size`).
- **So is the swan boats' pool**: round (`WATER`'s `pool`: no wobble to its shore), its bank a coping of pale
  stones with their joints (snowed over in winter), flat water with a deeper middle and the coping's shadow on the
  water along its far side. What floats on it is `drawn/swanboats.js`: the carousel on its stone island (a striped
  column, a gold pole, a striped canopy with its valance and finial), six gold arms and a swan boat on each, a rider
  in each (the Figure, sat: `riders.js`, numbered by the swan's place in three, so the loop's seam doesn't show), and
  the jetty at the front. Its 24 frames, as its strip's, turn it half round; each swan bobs twice a loop. Nothing on
  the water is ever snowed on, only the jetty's boards; nothing on it lights (its strip had no lit strip).
- **Laid again** when it changes: the backdrop's key has the walkways' version, the avenue's and the water's
  (`waterSig`), so putting a walkway, a lake or a pond down, moving it or taking it up draws the ground again.
- **Over it:** the railway line as City's track is drawn (ballast edged in a shade of itself, a sleeper every half
  square, steel rails with a shine along them; City's square-by-square track doesn't fit a line that curves round
  the park, so it's the look that's shared, along the park's own line); the crossing's boards, outlined; puddles on
  the paving while it rains, the sky in them.
- **The rim** is Field guide's island cut-away (`public/fieldguide/rim.js`, City's moved there): the turf's lip in
  the season's rim colour (the snow in winter) over the park's own earth (`PALETTE.strata`: loam, the subsoil, clay,
  chalk, bedrock), pebbles and cracks in the rock, and the cloud it sits in. The park's wall stands on it. Where
  paving runs off the edge it's cut through on its bed of sand; under the gate's way in, the avenue's brick, with the
  park's water main and a drain. Options → **Rim** (`malkuth.rim`, `?rim=island` or `plain` for a visit) puts the
  plain rim back.
- **The sky** darkens itself, from the season's day toward the palette's dusk and night.
- **An area's sign** is the park's own under Field guide: a board on two posts, outlined, dimmed, snow on its top in
  winter.

Field guide's rim takes each sheet's strata, not City's or Park's: `drawRim(ctx, right, left, { layers, turfEdge,
cut, under, mouth })`, where `cut` says what runs off the edge at a square (its beds, cut through), `under` what's
buried beneath, `mouth` anything else on a face (City's river and its falls).

## Rain

Some days it rains (`rainAt`): which days by the date (`RAIN_DAYS`: about a third of spring's and autumn's, a fifth of
summer's; winter has its snow instead), so every page has the same weather. On a rainy day the showers come and go in
20-minute spells (`SPELL`), each wet or dry by the day and its number (half of them wet), easing in and out over a
minute and a half and running on from one wet spell into the next. Options → Season and time of day → **Weather**:
*some days rain*, *never rains* or *always raining*; `?weather=rain` (or `dry`) in the address for a look. While it
rains (`RAIN`, 0 to 1, worked out each frame in `backdropKey`):

- **The park goes grey** under the cloud (`overcast`, multiplied over everything before the night's dark).
- **Rain streaks down** over everything, slanting, as many as it's raining hard, and **splashes** open and fade where
  it lands (`drawRain`, in place of the season's leaves or petals; a tile of it repeated, moving with the map, as the
  snow is). At night it's drawn over the dark, so it shows.
- **The paths have puddles** (`drawPuddles`: some squares of the paving, by where they are), laid with the ground: the
  backdrop's key says wet or dry, so it's laid again as a shower sets in and once it's over.
- **Most guests put their umbrellas up** (`umbrella`: four in five, by who they are, in one of `BROLLIES`).

## Art style

Park is moving from its Blender renders to the **Field guide** art style (City's), subject by subject. One switch
covers the whole park (`art.js`): Options → **Art style**, *Blender renders* or *Field guide*, saved as
`malkuth.artStyle` and shown only for a theme that offers it (Park's `setArt`); `?art=fieldguide` (or `blender`) in the
address overrides it for one visit without saving, as `?hour=`, `?season=` and `?weather=` do. Field guide is the
default (2026-12-02: every ride and stall is drawn, and its gates passed on a real GPU); a saved choice still wins.

Which subjects are drawn depends only on which drawn modules exist. Under Field guide, `sprite()` asks `drawnOf`:

1. A drawn module listed in `public/themes/park/js/drawn/index.js` (`DRAWN`, by name, written by hand: nothing scans
   the folder). A name is the `sprites.json` subject it takes over from; one with no entry there goes in `NEW` too, so
   the test that checks the names knows it's meant.
2. Otherwise the `sprites.json` entry and its strip, as today.
3. A name in neither is an error as the park loads (`checkNames`, from `ensure`): it says which, in the console, and
   the park doesn't draw, rather than leaving a blank where the subject should be.

**A chat's group switches as a whole.** Its ride, its stalls, its trim and its arch are drawn only once the ride, a
stall of every kind (the `stall` module's `META.kinds`, all of `STALL_KINDS`), the trim and the arch all have modules
(`groupDrawn`); until then the whole group is Blender, so no chat is ever half drawn. The calls that draw a part of a
chat pass its ride as `group`. Everything else falls back one subject at a time: what you build yourself (scenery,
your own rides) is drawn as soon as its kind is.

Under Blender renders nothing drawn is used, ground included: what draws the ground asks `fieldGuide()`. Under Field
guide the ground is always drawn (The ground), so nothing drawn ever stands on Blender ground.

A drawn module is given the Blender frame's meaning as the drawn contract's arguments (`frameArgs`: a ride's
`stage`, `state`, `phase`; a stall's `kind`, `stage`, `facing`; the trim's part; scenery's `facing`, where it turns),
with `band` and `seed`; a drawn ride's run phase in its own loop. Everything drawn is baked (Scenery's contract; An
attraction's contract: The bake cache). Drawn so far: the lake and the pond (on the ground), the planting and street
furniture (tree, bush, hedge, garden, picnic lawn, bench, lamp), the park buildings (the kiosk, an area's hall;
the bandstand, the food court, the restrooms, the photo stand, the fountain, the square's and yours; the maze), the ferris wheel, the carousel, the
bumper cars, the arcade (all eleven stall kinds, the trim and the arch), the pirate ship, the
teacups, the swing ride, the helter-skelter, the coaster, the dinosaur coaster, the
octopus splash pad, the swan boats (on their pool), and the seasonal: the square's yule tree (Seasons) and the
fireworks stand (a crate on a plinth, four mortar tubes stood in it, white with red bands; its tallest mouth,
`MOUTH`, is where a show's rockets go up from, under either art style; the shows are drawn live over everything, as
ever), and the wall, the gate and the railway (the boundary, the gate, the station and the train). So a chat
with a ferris wheel,
a carousel, the bumper cars, a pirate ship, the teacups, a swing ride, a helter-skelter, a coaster, a dinosaur coaster
or the splash pad is drawn, all of it; a chat with any other ride stays all Blender until its ride is drawn.

The helter-skelter (`drawn/helterskelter.js`, the rides prototype's take A) is simplified in its run loop only: six
mats half a turn apart, carried two on in 12 phases (`run: 12`, riders repeating every two mats), not each down the
whole slide in 32. That keeps a mat's step at 30 degrees in about 7 MB a colour at zoom 2 (the wheel's 8; 32 phases
would be 19). It has no `-lit` strip to follow: it lights take A's bunting bulbs and portholes.

The dinosaur coaster (`drawn/dinocoaster.js`, the rides prototype's take B, "Long-neck arches") is simplified as the
coaster is: two trains of two cars half a lap apart, carrying the same four riders, in place of the take's one train
of four (`run: 16`, not 32; about 9 MB a colour at zoom 2). The take's own colours left the model's colour at 16% of it
(its long-neck, in its own blue-grey, is most of the ride), so it gains the chat's colour down the long-neck's back
(plates, a saddle cloth) and on its posts and ties once painted. Its `-lit` strip lights the T-rex's eyes and the
volcano's lava, which take B gives up: the long-neck's eye glows in their place, with the bulbs under the hut's eaves.

**Figures.** Under Field guide every person in the park is Field guide's shared **Figure** (`public/fieldguide/figure.js`,
City's cafés' too): a body and a Kit, posed stand, walk, hammer, sit or queue, facing any way round, about 22px tall,
its hands and head its attachment points (`points`). A crowd's figures are baked by step (`baked: true`). Options →
**Park figures**, *flat* or *3D*, saved as `malkuth.figures` (Park's `setFigures`): the flat renderer, City's café
look, is the default; the 3D one is a stub for now and draws them flat. City's cafés are always flat.

Park's people are on it (`people.js`), in place of the `guest` and `staff` strips (still drawn under Blender
renders). A guest wears a shirt in its own colour (`GUEST_COLORS`, and a hard hat once it's bought one), staff wear
hi-vis over a work shirt, a hard hat and a hammer, and a subagent wears its chat's band colour (the theme's
`drawMinions`, under Field guide only: under Blender renders the world draws them). Each is posed by Park flow
(`planOf`): walking when it moves, swaying in a queue, sat at a bench, standing; builders hammer at what's going up.
It faces the way it heads, any angle round. What a guest carries and its umbrella are drawn as before (`carry.js`,
`rain.js`, their colours through `dim`), held at the Figure's hand on the side it faces and over its head
(`guestPoints`, `points`); what's in its hand goes behind it when its back is to you. A tool call's float is a token
(`floats.js`): its glyph on a little card in the call's colour, lit on its left and inked, lit after dark. The bench:
`node tools/profile/figures.mjs --park` (the park's own crowd, copied to 600, at zoom 2; gate under 3 ms for its
Figures).

## Music

The ♫ button (or <kbd>Shift</kbd>+<kbd>M</kbd>, and Music in the Options) plays the park's **band organ**, quietly, at
the music volume; off until you turn it on. Nothing is recorded: `organ.js` makes it
with Web Audio, as the fireworks and the train's whistle are made, and the tunes are written for the park, not
borrowed. Three of them, played in turn, about a minute and a half each, with a breath between:

- **The Carousel**, a waltz in C, its middle in A minor;
- **The Helter-Skelter Galop**, quick, in F, its trio in B flat;
- **Lanterns on the Lake**, a slower waltz in G on the organ's flutes, its middle in E minor.

**A tune** (`TUNES`) is its sections, each written out bar by bar: the bar's chord, then its melody, a pitch and a
length in beats to each note (`'C: E5/2 D#5 | G7: F5 E5 D5'`), and its form, the order the sections go in (`A2` is A
again, dressed differently). `arrange` turns it into what the organ plays: the melody on its trumpets (two ranks a
touch apart, wavering with the tremolo), the piccolo an octave up with it on a repeat, the glockenspiel on the first
note of each bar in the middle and the last time round; under it oom-pah-pah (a waltz: the bass on the one, the
chord on two and three, the bass going to the fifth when a chord holds; the galop: bass and chord on each half of
the beat, the snare on the offbeats); the bass drum on the beat, a roll into the tune, a cymbal at the top of each
part and over the last chord. A bar that doesn't add up to its beats, or a note that isn't one, throws, and the tests
check every bar, the range, that the chords fit the tune and that each ends home.

**The organ** (`rig`) is a bus for each voice, mixed through a few short echoes (the air round it; a convolver's
reverb cost twice what the whole organ does) and a compressor that keeps its peaks in. It plays at about −16 LUFS,
and costs about 5% of a core while it plays.

**In turn** (`score`, the app's `theme.score`: a theme can make its music instead of naming files) lays four seconds
down at a time, so turning it off stops it at once, another theme stops it, and a page that stalls only pauses it
(it picks up where the clock is, not with a burst of what it missed). Turned off and on again it goes on to the next
tune. The browser won't let audio play before a click or a key it counts as one (Shift alone isn't); with the music
on, the organ starts on the first that is.

## What guests carry

A guest that goes to an open stall's counter and stands there comes away with what it sells (`carryOn`, `CARRY`): an
ice cream, a hot dog or a drink, eaten or drunk up over a minute or so; a map, looked at a while, then put away; a
book; a teddy from the games; a hard hat from the workshop (worn the rest of its visit); or a balloon from the balloon
stall, held till it goes home. Now and then (`LET_GO`, each time it sets off somewhere new) one lets go of its
balloon, and it floats off up over the park (`LOOSE`, `drawLoose`). The tickets, the info desk and the finder sell
nothing to carry. Drawn in the page, small, on the side the guest faces (behind it, with its back to you). The crowd
has its own random numbers for this (`c.carry`), so its walks go as they did.

## The crowd

Guests are one pool across the park, each a small sprite walking in 4 directions with a shirt colour of its own.

### Where they come from and go
- **Unloading:** each turn that ends adds its ride's riders to the pool at the exit.
- **The gate:** a trickle of guests walks in at the park's gate, along the avenue and by the square to an area
  (The gate).
- **Walk-ins:** when a ride needs more riders than the pool can spare, the rest walk in at its area's door (the corner
  of the area nearest the square) and go straight to its queue.
- **Leaving:** a guest stays for a while (8–20 minutes, its own), then heads for its area's door and leaves, or (half
  of them) walks on home by the gate. Each area's crowd is capped at **60**; past it, the oldest leave first.
- A fresh page starts with a few guests per area running at the moment (two each), so the park is never empty.

### How they move: boids, with goals
Each guest, every frame, steers by the sum of:

| Rule | What it does | Neighbours within | Weight |
| --- | --- | --- | --- |
| **Separation** | away from guests too close, harder the closer | 0.35 tiles | 1.6 |
| **Alignment** | toward the average heading of those near | 1.0 tiles | 0.6 |
| **Cohesion** | toward the centre of those near | 1.4 tiles | 0.4 |
| **Goal** | toward where it's going (below) | — | 1.0 |
| **Walls** | away from anything it can't walk on, within 0.4 tiles | — | 2.0 |

Speed 0.5–0.8 tiles a second (each its own), 1.6× that on paving (Walkways, above), turning at most 4 radians a
second, so groups drift together and part round obstacles rather than snapping. Neighbours are found through a spatial hash of 1-tile cells.

**Walkable:** path, plaza and yard tiles, and the grass between. **Not:** rides' decks, stalls, the kiosk, the
fountain, trees.

**Goals** (each guest picks one, goes there, lingers, picks again):
- a ride that's boarding (if it's been called to board, it has priority and goes straight to the queue)
- a stall's counter (stands there a few seconds: buying)
- the fountain, or a bench
- wandering along a path

Guests that finish a ride together tend to keep going together. They leave the exit with the same goal, so
alignment and cohesion keep them in a group until it thins out.

### Queues
A ride's queue runs back from its entrance along the front of the ride, outside the rail. Queued guests stand in a
line, a quarter of a tile apart, and step forward as the ones ahead board. They don't flock while queued.

## The attractions

Wanted, in rough order. Each is a 3 × 3 ride unless it says so. The existing five (carousel, Ferris wheel, drop tower,
teacups, coaster) are rebuilt to this contract too.

| Attraction | Runs | Its colour | Notes |
| --- | --- | --- | --- |
| **Dinosaur coaster** | A train of cars, the front one a dinosaur's head, round a track that dives under a big dinosaur's arched neck and tail | Cars, the track | The big dinosaur is the centrepiece: built in the later stages (bones/frame at 4, skin at 6). Riders in every car. |
| **Octopus splash pad** | A splash pad with a big friendly octopus in the middle, its arms curling out and spraying water arcs that pulse | The octopus | No seats: "riders" are kids splashing on the pad (baked in), and they come and go with the crowd as other riders do. Water arcs in the run loop. |
| Swing ride | Chairs on chains flying out as the canopy spins | Canopy, chairs | Chains swing out with speed: a spin-up in `loaded`→`run` (drawn: `META.spin`). |
| Pirate ship | A ship swinging on an A-frame | Hull stripe, sails | The loop is one full swing there and back. |
| Bumper cars | Cars bumping about under a roof | Cars, roof trim | Cars wander a fixed loop; sparks on the poles. |
| Log flume | Logs down a chute into a splash | Logs | 3 × 3, chute along the back, splash at the front. |
| Haunted house | Cars into a spooky house; windows flicker | Trim, shutters | Riders vanish inside: `loaded` shows the car at the door. |
| Helter-skelter | Mats down a spiral slide round a tower | The stripes | Riders climb inside, slide down outside. |

## How work is split

1. **Contract (this file)**: An attraction's contract, one module with its `META` and `draw`. Done once, first.
2. **Attractions**, one per agent, each in its own worktree: its drawn module, `public/themes/park/js/drawn/<name>.js`.
   Nothing else is touched, so nothing collides.
3. **The crowd** (boids, queues, boarding and unloading), one agent, in `park/js/crowd.js` (and `ways.js`,
   `visitors.js`) and its tests.
4. **Merge:** list each new module in `drawn/index.js`, screenshot every attraction in the live app, run the tests.

### Where the code is

`public/themes/park.js` is the theme object the world sees, put together from a module per part of the park in
`public/themes/park/js/`. Each module says what it is at its head, imports what it uses from the others and
lists what it gives them at its foot. A change to one part of the park is a change to its module, so sessions working
on different parts don't touch the same file. The tests import the modules they test; the few steps they take that
no module exports as such (the ground laid again, the gate or the train cleared, the clock set) are in
`test/park-setup.js`.

| Module | What's in it |
| --- | --- |
| `buildings.js` | A chat's buildings: ride kinds, what a stall sells (`stallKind`), stage times, slots, the arcade's `RING`, what stage each is at (`buildings`), the arcade's `MILESTONES` |
| `sprites.js` | Loading `sprites.json` and the strips, tinting, `sprite()` (a drawn module in a strip's place, where there is one) |
| `art.js` | The Art style (`setArt`, `fieldGuide`), the drawn-module lookup (`drawnOf`, `groupDrawn`), the names checked as the park loads |
| `bake.js` | The bake: drawn scenery, rides and stalls stamped from a picture made once a look (`stampBaked`, `boxOf`, `keyOf`), its stand-ins while it fills |
| `drawn/index.js` | The drawn subjects, by name (`DRAWN`), and those new on purpose (`NEW`); each subject's module is its own file in `drawn/` (a ride's riders: `drawn/riders.js`; the shapes a chat's arcade is made of, a bay turned to face: `drawn/arcade.js`; the building site every ride goes up on and its entrance: `drawn/site.js`; a spinning ride's round parts: `drawn/round.js`; its turned parts, drums, cones, valance and bulbs: `drawn/turned.js`; and a coaster's track, its supports, trains and station, the coaster's and the dinosaur coaster's: `drawn/track.js`; and the shapes the park buildings share, turned profiles, snow on a turned roof, panes and tubbed shrubs: `drawn/shapes.js`) |
| `placement.js` | Where each ride stands: slots, overflow, rides you've put down, `HELD` |
| `items.js` | Your park: `SCENERY`, prices, tickets and takings, placing, turning and taking down what you build |
| `map.js` | The map as the world last laid it: its edges (`BOUNDS`) and its squares (`GROUND`) |
| `railway.js` | The station, the line, the train and its riders |
| `walkways.js` | Walkways, the lookup of what's built (`index`), what's paved (`paved`) |
| `tick.js` | A chat's `tick` and the world's clock, `NOW` |
| `fireworks.js` | Fireworks, the stand's shows |
| `rides.js` | A ride's load (who's aboard), the build loop, drawing a ride (`drawStation`), see-through (`seeThrough`) |
| `agents.js` | Subagents as guests (under Field guide, `drawMinions`), a chat's crew sign, a tool call's float |
| `people.js` | Under Field guide: guests, staff and subagents as the Figure, their kits and poses (`planOf`) |
| `floats.js` | Under Field guide: a tool call's float as a token |
| `crowd.js` | The crowd: flocking, goals (`pickGoal`, `itemGoal`), queues, boarding and unloading (`moveCrowd`) |
| `ways.js` | A guest's way over the squares (`findWay`, `routeFor`) |
| `visitors.js` | Guests off to another area (`visitRoute`, `TRAVEL`) |
| `gate.js` | The gate, its avenue, the level crossing, guests in and out by it |
| `boundary.js` | The park's wall round the map's rim (`boundaryOf`, `onBoundary`, `boundDepth`) |
| `carry.js` | What guests carry, and balloons let go of |
| `grounds.js` | The area, the square, the fountain, lamps, signs; what's laid flat on the ground (`drawOnGround`); under Field guide, ground.js's |
| `seasons.js` | The seasons' colours, `snowOf`, `seasonal`, `drawWeather` (snow, leaves, petals) |
| `rain.js` | `rainAt`, the overcast, rain, puddles, umbrellas |
| `night.js` | The time of day: the dark, the lit strips, pools of light; under Field guide, `frameNight` and the darkened copies' tint |
| `ground.js` | Under Field guide: the ground drawn as City's (`drawGround`, `paintOf`), the line, the crossing and the puddles over it, the sky, the rim (island or plain: `setRim`), an area's sign |
| `water.js` | The lake's, the pond's and the swan boats' pool's shore (`shoreOf`), for the ground and their drawn modules |
| `palette.js` | The park's one palette: ground, seasonal swap, night and dusk tints, sky, lights |
| `console.js` | The console's SVG art and layout (`C`), its commands, the portrait |

A variable that's set from outside its own module (the theme object's `backdropKey` sets the season, the rain, the
map's edges and the ground each frame) has a setter at the foot of the module that has it (`setNow`, `setRain`,
`setSeasonNow`, `setBounds`, …), since what's imported can't be assigned to.
