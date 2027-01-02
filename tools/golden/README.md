# Golden images and the cue log

The drift check for moving City onto Town flow (and for Japan's eras, Asia's, and Matter's scales): each drawn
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
| `golden.mjs` | the runner: one headless tab per shot (software canvas, device pixel ratio 1, UTC, CSS animations held), then the cue log |
| `png.mjs` | reads and writes PNGs, and compares two pixel by pixel, with no dependencies |
| `fonts.mjs`, `fonts/` | the pinned fonts: Noto Sans, Symbols, Symbols 2, Math and Color Emoji, and JetBrains Mono, cut to the characters in `fonts/chars.txt` (`fonts/build.sh` makes them; SIL OFL 1.1, `fonts/OFL.txt`) |
| `chars.mjs` | writes down every character a page draws, for the check that the pinned fonts cover them |

**The cue log** (`test/golden/city-cues.log`) is a scripted agent going through thinking → tool → blocked → tool →
error → tool → done, ten seconds a step. Lines starting `cue` are what the theme was asked to play (with where it's
heard from); the rest is every audio node, value and start that came of it.

**Fonts and emoji are pinned** (#210). The pages never use the system's fonts: every font the page asks for (the
CSS's `--sans` and `--mono`, form controls' and code's defaults, inline SVG text, every canvas font, and SVG pictures
given as data) is swapped for the pinned ones, handed to the page as data. An OS update that changes the system's
fonts or emoji (#201: 50 of 69 images drifted after one) no longer moves a pixel. So the shots show Noto Sans and
Noto's emoji, not a Mac's San Francisco and Apple's. Not covered: text a web worker draws (Park's bakes; Park has no
shots yet).

**A new character.** The pinned fonts hold only the characters the runs draw. A run that draws one they don't cover
fails, naming it and the first shot that drew it. Add it to `fonts/chars.txt` (`--chars FILE` writes every
character a run drew, in the same form), run `fonts/build.sh` (it fetches the fonts from Google Fonts' repo; needs
fonttools and brotli, see its head), then retake.

**Machines.** The baselines are exact for one Chromium, still: a different Chromium (or another OS's) can draw the
same fonts a pixel differently. On another machine, re-baseline first, in its own commit, before relying on it.

## Matter

Matter's shots (`matter-*`): each scale fitted, close, with an Area and with its eight pieces placed (Dust's kinds,
which each scale draws as its own counterpart on the same squares), Dust far out, and `matter-glide`: the change from
Dust to Cells caught halfway (0.8 s of its 1.6 s), motes morphing and the two mediums crossing. The motes move (roam's
flocking), but on the frozen clock and seeded random numbers, so they land in the same place every run.
`matter-glide` is taken below the top bar (`below: 60`): changing the scale rebuilds the top bar's chips, and their
CSS glow, held at its start in every other shot, came out a compositor frame in on about one run in three.

They're drawn in software like the rest, so *Particles: Auto* picks **Light** on purpose: no bloom, fewer particles.
The Full look needs a GPU, and a GPU's pixels differ from one machine and driver to the next, so it isn't covered
here: check it by eye.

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
