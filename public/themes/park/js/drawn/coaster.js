// The coaster, drawn (Field guide; PARK.md: An attraction's contract): a chat's coaster and the one you build yourself
// (the park's white), from the rides prototype's take B (prototype/park-rides's proto-rides/coaster.js), the
// owner's pick: a wooden out-and-back on a white timber trestle. From the station at the front it climbs a tall lift up
// the right, runs a long drop along the back, and comes home over camelbacks down the left. The track and its trestle,
// the trains and the station are track.js's (the dinosaur coaster's too); this is its plan, its cars' look, the flag
// on its crest and the lamps up its lift. Flat faces, outlined in a darker shade of their own colour; every colour
// through dim().
//
// Its stages go up as PARK.md's outline has them: the plot hoarded, a sign in the model's colour and a pile of
// materials (0); dug, the trestle's footings in (1); the station's platform (2); the trestle half up, a scaffold beside
// it (3); the trestle at full height and braced, the crane over it (4); the track laid in bare timber (5); the track,
// the station's canopy and the trains in the model's colour (6); the flag, the lamps and the station's bulbs, the front
// hoarding down (7). Open, it stands on a paved apron with its booth and queue rails at the front.
//
// Simplified from the take (against the ferris wheel's bar and the owner's note on memory): two trains, half a
// lap apart, in place of its one, so its run loop is half a lap (run: 16, not 32) and its bakes take half the memory.
// The two carry the same three riders, car for car (a rider repeats every three seats), so at half a lap each train is
// where the other began and the seam doesn't show. Each car seats one, so it's still 6 riders a load, in 2 trains of 3
// cars; the train goes round as fast as the take's did (a lap in 3.2 s at its fps). Stood (idle, loaded), the second
// train waits up the lift. Nothing else is left out: the trestle, its ledgers and braces, every tie, the station and
// the lamps are all there (9.3 MB of bakes a colour at zoom 2, against the wheel's 8.4; 18.6 with the take's one train).
//
// Every seat's full in loaded and run: a rider a car, sat facing the way it goes, its arms thrown up down the drops.
// Lit while it's built and awake (idle, loaded, run): the lamps up its lift and the bulbs along the station's canopy
// (today's strip lit only the mine train's camera flash, which the take doesn't have), each lit() once it's dark and
// its glow recorded (light()); the lift's lamps chase up it while it runs. Off while it's going up and while it's
// asleep (the caller's SLEEP_GREY is how it knows). Snow lies on its apron, the station's platform and the booth in
// winter, never on the model's colour.
import { iso, clamp, faceCols } from '../../../../draw.js';
import { dim } from '../../../../fieldguide/dim.js';
import { box, bandCols, beam } from '../../../../fieldguide/ink.js';
import { SLEEP_GREY } from '../buildings.js';
import * as site from './site.js';
import { off, at, track, nearestU, railItems, supportItems, footings, obox, trainItems, stationItems, bulb,
  drawItems } from './track.js';

const META = {
  kind: 'ride', fps: 10, run: 16, capacity: 6, entrance: [-0.6, 1.75], exit: [0.7, 1.75], board_secs: 4,
  height: 3.1, // (tiles over its footprint's back corner: the crane's top at stage 4, the crest's flag once it's up)
};

// ---------- its plan ----------

// the track, round the way the train goes (tiles across from its middle, pixels up): out of the station along the
// front, up the lift on the right, the drop along the back, and home over the camelbacks down the left
const PLAN = [[-0.75, 0.95, 8], [0.0, 0.95, 8], [0.5, 0.92, 30], [0.98, 0.72, 14], [1.18, 0.12, 20], [1.02, -0.45, 52],
  [0.55, -0.72, 92], [0.12, -0.78, 104], [-0.25, -0.74, 86], [-0.62, -0.66, 26], [-1.02, -0.42, 14], [-1.2, 0.08, 34],
  [-1.1, 0.68, 12]];
const POINTS = 132;
const T = track('coaster', PLAN, POINTS);
const STATION = nearestU(T, -0.35, 0.95); // (where a train stands to load)
const CREST = T.frames[Math.round(nearestU(T, 0.12, -0.78) * POINTS) % POINTS]; // (the flag's place)
const TRAINS = 2; // (half a lap apart while it runs: see Simplified, above)
// (stood, the other train's held up the lift, short of the crest: half a lap round it would be tipped over the drop,
// so as it starts it jumps on two phases' worth, as small a step as a state's change shows)
const HELD = 0.44;
const CARS = 3;
const GAP = 0.29 / T.total; // (car to car, in u)
// the trestle: white timber bents under every fourth point of the track that's off the ground
const TRESTLE = { kind: 'trestle', every: 4, min: 12, col: '#f1ead8', half: 0.08, spread: 0.7, ledger: 16, w: 1.1 };
const TIMBER = '#c89a5a'; // (the track as it's laid, before it's painted)
const TIE = '#a07a4a';
const CREAM = '#f4efe4';
const WHITE = '#f2ead8'; // (the park's white, for a coaster drawn with no band)
const LAMP_EVERY = 5; // (a lamp on every fifth point up the lift, and over its crest)
const LAMP_AT = 40; // (pixels up the track must be to have one)

/** A colour's faces in the model's colour, kept bare of snow. */
const model = (c) => ({ ...faceCols(dim(c)), model: true });

// ---------- the parts ----------

/** The front car's nose: a cowl in cream over its front. */
function nose(ctx, F, p, l, w, h) {
  obox(ctx, off(p, F.fw, l * 0.56), F, l * 0.18, w * 0.9, h * 0.5, faceCols(dim(CREAM)));
}
/** The flag on the crest, in the model's colour, flying (wave: how far its tip is lifted, px). */
function flagItem(band, wave) {
  const f = CREST;
  return {
    d: f.d + 0.05,
    draw: (ctx) => {
      const b = at(off(f.p, f.sd, -0.12));
      beam(ctx, b, [b[0], b[1] - 22], 0.8, dim('#6c7078'));
      ctx.beginPath();
      ctx.moveTo(b[0], b[1] - 22);
      ctx.lineTo(b[0] + 11, b[1] - 19 + wave);
      ctx.lineTo(b[0], b[1] - 15);
      ctx.closePath();
      ctx.fillStyle = dim(band);
      ctx.fill();
    },
  };
}
/**
 * The lamps up the lift and over the crest, on the track's outside: on (built and awake), each lit; while it runs
 * (chase: its phase), every fourth one off in turn, climbing as it goes.
 */
function lampItems(on, chase) {
  const items = [];
  for (let i = 0, j = 0; i < POINTS; i += LAMP_EVERY, j++) {
    const f = T.frames[i];
    if (f.p[2] < LAMP_AT) continue;
    const shines = on && (chase == null || (((chase - j) % 4) + 4) % 4 !== 0);
    const p = at(off(f.p, f.sd, f.sd[0] + f.sd[1] > 0 ? 0.09 : -0.09));
    items.push({ d: f.d + 0.02, draw: (ctx) => bulb(ctx, p, shines, 1) });
  }
  return items;
}
/** The way in at the front left, once it's open: the booth (its roof in the model's colour) and the queue's rails. */
function entrance(ctx, band) {
  box(ctx, -1.4, 0.95, 0.34, 0.34, 10, faceCols(dim(CREAM)));
  box(ctx, -1.45, 0.9, 0.44, 0.44, 2.4, model(band), 10);
  const rail = dim(CREAM);
  const y = 1.38;
  for (let u = -0.9; u <= 0.01; u += 0.3) beam(ctx, iso(u, y, 0), iso(u, y, 6), 0.8, rail);
  beam(ctx, iso(-0.9, y, 6), iso(0, y, 6), 1, rail);
}

// ---------- the whole ride ----------

/**
 * Draws the coaster, its footprint's middle at the origin, in zoom-1 pixels: stage (0–7, or 'open'), state ('idle',
 * 'loaded', 'run'), phase (of the run: 0 to run, the trains half a lap round over it), band (the model's colour;
 * SLEEP_GREY asleep), seed (its riders').
 */
function draw(ctx, { stage = 'open', state = 'idle', phase = 0, band, seed = 0 } = {}) {
  const colour = band || WHITE;
  const open = stage === 'open';
  const st = open ? 8 : clamp(Math.floor(Number(stage) || 0), 0, 7);
  const running = open && state === 'run';
  const ph = running ? Number(phase) || 0 : 0;
  const on = open && colour !== SLEEP_GREY; // (lit: built and awake)
  site.back(ctx, st);
  if (st === 1) footings(ctx, T, TRESTLE);
  const items = [];
  if (st >= 2) items.push(...stationItems(st, dim(colour), -0.85, 0.05, 0.52, 0.8, { roof: 22, on }));
  if (st >= 3) items.push(...supportItems(T, { ...TRESTLE, col: dim(TRESTLE.col), k: st === 3 ? 0.5 : 1, brace: st >= 4 }));
  if (st >= 5) {
    const c = dim(st >= 6 ? colour : TIMBER);
    items.push(...railItems(T, { rail: c, railW: 1.6, gauge: 0.07, spine: c, spineW: 3.2, tie: dim(TIE), every: 1 }));
  }
  if (st >= 6) {
    const u = STATION + 0.02 + ph / (TRAINS * META.run);
    const o = {
      ride: 'coaster', seed, cars: CARS, seats: 1, riders: open && state !== 'idle', seatOf: (c) => c,
      body: (c) => (c % 2 ? faceCols(dim(CREAM)) : model(colour)), chassis: dim('#6c7078'),
      l: 0.22, w: 0.16, h: 6, height: 11, arms: (F) => F.fw[2] < -0.2, head: nose,
    };
    for (let t = 0; t < TRAINS; t++) items.push(...trainItems(T, u + (t && !running ? HELD : t / TRAINS), GAP, o));
  }
  if (st >= 7) {
    items.push(flagItem(colour, running ? Math.sin((Math.PI * 2 * 2 * ph) / META.run) * 1.5 : 0));
    items.push(...lampItems(on, running ? ph : null));
  }
  drawItems(ctx, items);
  if (st === 3) site.scaffold(ctx, 56, { x: 0.3, y: -0.3 });
  if (st === 4) site.crane(ctx, { top: 140, hook: 80, end: [0.1, -0.7] });
  site.front(ctx, st, colour);
  if (open) entrance(ctx, colour);
}

export { META, draw, PLAN };
