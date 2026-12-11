# Golden images and the cue log

The drift check for moving City onto Town flow (and for Japan's eras, and Warcraft Town's Human): each drawn
from a made-up map at fixed clocks and zooms, and every note a scripted session plays, compared **exactly** with
the baselines in `test/golden/`.

```sh
npm run golden                     # check: exits 1 and names what differs
npm run golden -- --only city-day  # just one (names: see SHOTS in golden.mjs, and `cues`)
npm run golden -- --only 'japan*'  # a trailing * takes every name starting so: here, Japan's
npm run golden -- --update         # new baselines, for a change on purpose
```

**When to run it.** Before and after every slice that touches City's code, the shared stores or the app's wiring. A
slice is done only when it passes with the baselines it started from.

**A change on purpose** gets its own commit: run `--update`, look at the new images (and the diff images a failing run
left behind), and commit `test/golden/` on its own, saying why.

**What's in it**

| file | what |
|---|---|
| `fixture.mjs` | the made-up map: four projects, agents in every state, finished towers, an industrial block, Build items, every landmark. Nobody's real work |
| `stub.mjs` | a stand-in server: serves `public/` and opens its stream with the fixture. It never touches 4747 or anyone's state |
| `freeze.mjs` | runs before the page's own code: a stopped clock, seeded random numbers, timers and frames run only when stepped, and an audio stand-in that writes down every node, value and start |
| `golden.mjs` | the runner: one headless tab per shot (software canvas, device pixel ratio 1, UTC, CSS animations held; Warcraft Town's in a second browser with SwiftShader WebGL), then the cue log |
| `png.mjs` | reads and writes PNGs, and compares two pixel by pixel, with no dependencies |

**Warcraft Town's Human** (`wc3town-human-*`) is drawn **with its 3D bakes**: the page's camera by day, at dusk and
by night; palettes B and C by day; close by day and night on `alpha-1` (towers and signs); close on `beta-1` (the
industrial block: works, the castle's yard); far (zoom step 0.5); the Hall *Ring by ring*; a red castle, close; spring,
autumn and winter, and winter by night; and a second random seed. Each in a browser context of its own, so none of it
reaches another shot, and `--only` draws what a full run does.

```sh
npm run golden -- --only 'wc3town*'           # Warcraft Town's images and its cue log
```

- **A browser of its own, with WebGL on the CPU.** Shots marked `gl: true` (only Warcraft Town's) go to a second headless
  Chromium launched with `launch({ gpu: false, webgl: 'swiftshader' })` (`tools/profile/browser.mjs`: ANGLE's
  SwiftShader, `--use-angle=swiftshader --enable-unsafe-swiftshader`;
  never `--enable-gpu`). It's started only when a gl shot is drawn. City and Japan keep the
  first browser, with no WebGL, so their baselines don't move (Japan's modelled people would change under WebGL). The
  run prints both browsers' pids: kill them by pid if a run is interrupted.
- **Its 3D modules in step with the frames.** The theme loads its models' modules the first time each is drawn
  (`wc3town.js` `lazy()`, by `import()`), and an `import()` resolves as a task, while the frozen `step()` runs frames as
  microtasks only. So before any frame the harness loads every module in that `lazy()` list, and steps Warcraft Town's
  frames one at a time, each followed by an `import()` of all of them: a module the theme asks for comes in the next
  frame, on every run, however the run is split.
- **The bakes settled.** After the usual steps, frames are stepped until the bake queue is empty and nothing new has been
  asked for, baked or stood in for over four frames (`bakeStats()`, which `bakery.js` sets as `window.__wc3townBakes` in
  golden pages only), capped at 4000 frames: a shot that never empties fails, named. The clock is frozen, so the bake
  budget never cuts a frame short: how many solids a frame bakes decides how many frames it takes.
- **Determinism.** SwiftShader drew the same pixels on every run on the machine the baselines were made on (two full
  `--only 'wc3town*'` runs in a row, then the update, all byte-identical). If it ever doesn't on another machine, look
  at the diff images; don't add a tolerance.

Its cue log (`wc3town-human-cues`) is the spec's §13 table over the same scripted session, in the first browser:
its sounds are all synthesized, so each cue shows with every node, value and start that came of it, as City's do.

**The cue log** (`test/golden/city-cues.log`) is a scripted agent going through thinking → tool → blocked → tool →
error → tool → done, ten seconds a step. Lines starting `cue` are what the theme was asked to play (with where it's
heard from); the rest is every audio node, value and start that came of it.

**Machines.** The baselines are exact for one machine's Chromium and fonts. On another machine, re-baseline first, in
its own commit, before relying on it.

## When a pure move drifts

A refactor that changes nothing drawn can still drift if it changes **the order modules load in**. Modules that set
up timers or frame callbacks as they load then do so in a different order, the frozen timers fire in that order, and
the seeded randomness is shared out differently: a car turns up a few frames early, sparks move. (Seen once, when City's
`infra.js` imported a flow module that loaded `townflow/stores.js` early.) The fix is to keep what a drawing module
imports from the flow free of further imports (as `townflow/grid.js` is), not `--update`.

## The server's stream counts as loading

The stub ends the map's first word with a `golden-ready` event, and the frozen page counts its stream as loading
until it has heard it. Without that, `settle()` could finish before the agents arrived on a busy machine (other agents'
builds running), and they came in a few frames later: different images on different runs. Checked clean under eight
CPU-burning processes.
