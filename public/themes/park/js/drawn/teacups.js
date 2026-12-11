// The teacups, drawn (Field guide; PARK.md: An attraction's contract): a chat's teacups and the one you build yourself
// (the park's white), from the rides prototype's take A, "Teapot and saucers" (prototype/park-rides'
// proto-rides/teacups.js). A round base with a skirt in the model's colour striped white, under a cream floor that
// turns, marked round its edge in the model's colour; a big teapot in the model's colour (its spout, handle, white lid
// and knob) on a gold saucer in the middle, standing still; three cups in the model's colour with white rims and
// handles, each on its gold saucer, spinning on the floor as it turns; bulbs round the skirt. Round parts are faceted
// drums and cones (round.js), so a turn shows; every colour through dim().
//
// Its stages go up as PARK.md's outline has them: the plot hoarded, a sign in the model's colour and a pile of
// materials (0); dug, a ring of pads and one in the middle (1); the base (2); the teapot's foot on its saucer, a
// scaffold over it (3); the teapot at full height, the crane over it (4); the floor, the cups' pedestals, the teapot's
// spout, handle and lid (5); the colour on: the skirt, the floor's marks, the teapot, the cups on their saucers (6);
// the bulbs, the front hoarding down (7). Open, it stands on a paved apron, its booth and queue rail at its front left.
//
// The run loop (run: 16, at 8 a second, as the Blender strip's) turns the floor a third of the way round, so each cup
// ends where the next began, and spins each cup once back round on the floor: its parts all come back where they
// started. Simplified from the prototype's take (a whole turn of the floor in 32 phases): the drawn loop goes into
// sprites.json's 16 frames, and a third of a turn bakes half the phases of a whole one, at 7.5° a phase, not 11°. So
// every cup carries the same two riders (riders.js: a seat numbered by its place in its cup), as the Blender strip's
// did. Every seat's full in loaded and run: two riders a cup, sat facing its middle, their heads and shoulders over
// its rim.
//
// Lit while it's built and awake (idle, loaded, run): the bulbs round its skirt (take A's; the Blender teacups had no
// -lit strip), each its own warm colour once it's dark (lit()) and its glow recorded (light()). They stand still, as
// the skirt does. Off while it's going up and while it's asleep (the caller's SLEEP_GREY is how it knows). Snow lies on
// its floor, the saucers and the apron in winter, never on the model's colour (the floor's marks are drawn over it).
import { iso, clamp, faceCols, ellipse, alpha } from '../../../../draw.js';
import { dim, lit, light } from '../../../../fieldguide/dim.js';
import { box, beam, line, inkPoly } from '../../../../fieldguide/ink.js';
import { PALETTE } from '../palette.js';
import { SLEEP_GREY } from '../buildings.js';
import { rider } from './riders.js';
import { CREAM, back, front, pads, scaffold, crane } from './site.js';
import { snowy } from '../../../../fieldguide/snow.js';
import { TAU, at, near, ring, disc, drum, cone, painter } from './round.js';

const META = {
  kind: 'ride', fps: 8, run: 16, capacity: 6, entrance: [-0.6, 1.75], exit: [0.7, 1.75], board_secs: 4,
  height: 1.1, // (tiles over its footprint's back corner: the crane's top at stage 4; open, it's barely a tile)
};

// ---------- its shape (tiles across, pixels up, as iso() takes them) ----------
const BASE = 1.32; // the base's radius, and the floor's
const DECK = 5; // the floor's height
const CUPS = 3;
const ORBIT = 0.88; // how far out the cups ride
const CUP = { r: 0.31, h: 9, lift: 2 }; // a cup: its rim's radius, its height, how far its saucer lifts it
const SEATS = 2; // (riders a cup)
const F0 = 0.4; // (the floor's turn, standing)
const POT = 1.15; // (the teapot's scale)
const STEEL = '#e4e1da';
const CONCRETE = '#d2cfc7';
const WHITE = '#f4efe4'; // (the cups' rims and handles, the skirt's stripes, the lid)
const FLOOR = '#efe6d2';
const SAUCER = '#e8b84a'; // (gold)
const INSIDE = '#e6dece';
const BULB = '#ffd98a'; // (a bulb lit: a warm amber)
const BULB_OFF = '#5a4024'; // (and off: its dark glass)
const PARK_WHITE = '#f2ead8'; // (the park's white, for teacups drawn with no band)

/** The floor's turn and each cup's spin (cup j's, on the map) at phase p of the run. */
const floorAt = (p) => F0 + (p / META.run) * (TAU / CUPS);
const spinAt = (j, p) => 2.1 + j * (TAU / CUPS) - (p / META.run) * (2 * TAU / CUPS); // (on the floor: once back round a loop)

// ---------- the parts ----------

/**
 * The floor at z, turned a: cream, snowy, then its marks round its edge (the model's colour once it's on). Its snow
 * stops short of its edge, so the cap's lip lies on the floor's own rim, not over the skirt's colour.
 */
function floor(ctx, z, a, mark) {
  const fill = dim(FLOOR);
  disc(ctx, 0, 0, BASE, z, fill, { n: 36, a, face: { bare: true } });
  snowy(ctx, ring(0, 0, BASE - 0.12, z, 36, a), { fill });
  const n = 12;
  for (let i = 0; i < n; i++) {
    const t = a + (i / n) * TAU;
    const r0 = BASE - 0.05, r1 = BASE - 0.27;
    inkPoly(ctx, [at(0, 0, r0, t - 0.085, z), at(0, 0, r0, t + 0.085, z), at(0, 0, r1, t + 0.07, z), at(0, 0, r1, t - 0.07, z)], mark);
  }
}
/** The teapot in the middle at stage st, standing on its saucer at z: its body in k (steel till the colour's on). */
function teapot(ctx, z, st, band) {
  const Z = (v) => z + v * POT;
  const k = st >= 6 ? dim(band) : dim(STEEL);
  const face = st >= 6 ? { model: true } : {};
  const spout = -0.35, handleAt = Math.PI - 0.35;
  const handle = () => line(ctx, [0, 0.8, 1.6, 2.4, 3.14].map((u) => at(0, 0, (0.38 + 0.16 * Math.sin(u)) * POT, handleAt, Z(11 + 5 * Math.cos(u)))), 2, k);
  if (st >= 5) handle();
  const saucer = dim(st >= 6 ? SAUCER : CONCRETE);
  drum(ctx, 0, 0, 0.42, 0.42, Z(-2), z, saucer, { top: saucer });
  drum(ctx, 0, 0, 0.28 * POT, 0.4 * POT, Z(0), Z(7), k);
  if (st < 4) return disc(ctx, 0, 0, 0.4 * POT, Z(7), dim('#8d9097'));
  drum(ctx, 0, 0, 0.4 * POT, 0.34 * POT, Z(7), Z(13), k);
  drum(ctx, 0, 0, 0.34 * POT, 0.2 * POT, Z(13), Z(16), k, { top: k, face });
  if (st >= 6) drum(ctx, 0, 0, 0.405 * POT, 0.405 * POT, Z(6), Z(8), dim(WHITE)); // (its white band)
  if (st < 5) return;
  cone(ctx, 0, 0, 0.2 * POT, 4 * POT, Z(16), dim(st >= 6 ? WHITE : STEEL));
  const kn = iso(0, 0, Z(21)); // (the lid's knob)
  inkPoly(ctx, Array.from({ length: 10 }, (_, i) => [kn[0] + 1.8 * Math.cos((i / 10) * TAU), kn[1] + 1.5 * Math.sin((i / 10) * TAU)]), k);
  const s0 = at(0, 0, 0.36 * POT, spout, Z(9)), s1 = at(0, 0, 0.72 * POT, spout, Z(19));
  beam(ctx, s0, s1, 2.6, k);
  beam(ctx, s1, [s1[0] + 2.4, s1[1] - 1.5], 2.2, k);
}
/**
 * A cup at (gx, gy) on its gold saucer, its foot at z, spun to psi: its body in the model's colour, a white rim and
 * handle, its riders (full) sat round its middle facing in, the near ones over the far, and its near side again over
 * their laps.
 */
function cup(ctx, gx, gy, z, psi, band, full, seed) {
  const { r, h } = CUP;
  const body = dim(band);
  const rim = dim(WHITE);
  const saucer = dim(SAUCER);
  drum(ctx, gx, gy, r * 1.32, r * 1.32, z - 1.6, z, saucer, { n: 16, a: psi, top: saucer });
  const hz = z + h * 0.55;
  const handle = () => line(ctx, [0, 0.8, 1.6, 2.4, 3.14].map((u) => at(gx, gy, r * 0.86 + 0.09 * Math.sin(u), psi, hz + 3 * Math.cos(u))), 1.3, rim);
  const handleNear = near(psi);
  if (!handleNear) handle();
  drum(ctx, gx, gy, r * 0.7, r, z, z + h, body, { n: 16, a: psi });
  disc(ctx, gx, gy, r * 0.94, z + h, dim(INSIDE), { n: 16, a: psi, face: { bare: true } });
  if (full) {
    const seats = Array.from({ length: SEATS }, (_, k) => {
      const t = psi + Math.PI / 2 + (k / SEATS) * TAU;
      return { k, t, gx: gx + r * 0.45 * Math.cos(t), gy: gy + r * 0.45 * Math.sin(t) };
    }).sort((p, q) => p.gx + p.gy - q.gx - q.gy);
    for (const s of seats) {
      const [x, y] = iso(s.gx, s.gy, z);
      rider(ctx, x, y, 'teacups', s.k, { seed, height: 12, facing: s.t + Math.PI });
    }
    drum(ctx, gx, gy, r * 0.7, r, z, z + h, body, { n: 16, a: psi });
  }
  drum(ctx, gx, gy, r, r * 1.02, z + h - 2, z + h, rim, { n: 16, a: psi });
  if (handleNear) handle();
}
/** The bulbs round the skirt's near side: on (it's built and awake), each lit and its glow recorded; off, dark glass. */
function bulbs(ctx, on) {
  const n = 24;
  for (let i = 0; i < n; i++) {
    const t = ((i + 0.5) / n) * TAU;
    if (!near(t, -0.3)) continue;
    const p = at(0, 0, BASE + 0.01, t, 3);
    ellipse(ctx, p[0], p[1], 1.1, 1.1, on ? lit(BULB) : dim(BULB_OFF));
    if (on) light(p, 5, alpha(PALETTE.lights, 0.5));
  }
}
/** The booth at the front left (a roof in the model's colour) and the queue's rail. */
function entrance(ctx, band) {
  box(ctx, -1.4, 0.95, 0.34, 0.34, 10, faceCols(dim(CREAM)));
  box(ctx, -1.45, 0.9, 0.44, 0.44, 2.4, { ...faceCols(dim(band)), model: true }, 10);
  const rail = dim(WHITE);
  const y = 1.38;
  for (let u = -0.9; u <= 0.01; u += 0.3) beam(ctx, iso(u, y, 0), iso(u, y, 6), 0.8, rail);
  beam(ctx, iso(-0.9, y, 6), iso(0, y, 6), 1, rail);
}

// ---------- the whole ride ----------

/**
 * Draws the teacups, its footprint's middle at the origin, in zoom-1 pixels: stage (0–7, or 'open'), state ('idle',
 * 'loaded', 'run'), phase (of the run: 0 to run, the floor a third of the way round over it), band (the model's
 * colour; SLEEP_GREY asleep), seed (its riders').
 */
function draw(ctx, { stage = 'open', state = 'idle', phase = 0, band, seed = 0 } = {}) {
  const colour = band || PARK_WHITE;
  const open = stage === 'open';
  const st = open ? 8 : clamp(Math.floor(Number(stage) || 0), 0, 7);
  const p = open && state === 'run' ? Number(phase) || 0 : 0;
  const full = open && state !== 'idle';
  const on = open && colour !== SLEEP_GREY; // (lit: built and awake)
  const F = floorAt(p);
  back(ctx, st);
  if (st === 1) pads(ctx, [[0, 0], ...Array.from({ length: 6 }, (_, i) => [0.78 * Math.cos(0.4 + (i / 6) * TAU), 0.78 * Math.sin(0.4 + (i / 6) * TAU)])]);
  if (st >= 2) {
    const dressed = st >= 6;
    drum(ctx, 0, 0, BASE, BASE, 0, DECK, dim(dressed ? colour : CONCRETE), { n: 32, stripe: dressed ? dim(WHITE) : null, every: 4 });
    if (st >= 5) floor(ctx, DECK, F, dim(dressed ? colour : '#cfc6b4'));
    else disc(ctx, 0, 0, BASE, DECK, dim('#bdbab2'), { n: 32 });
  }
  const items = [];
  if (st >= 3) items.push({ d: 0, f: () => teapot(ctx, DECK + 2, st, colour) });
  if (st >= 5) {
    for (let j = 0; j < CUPS; j++) {
      const t = F + (j / CUPS) * TAU;
      const [gx, gy] = [ORBIT * Math.cos(t), ORBIT * Math.sin(t)];
      const psi = spinAt(j, p);
      items.push({ d: gx + gy, f: () => {
        if (st < 6) return drum(ctx, gx, gy, 0.4, 0.4, DECK, DECK + 1.6, dim(STEEL), { n: 16, a: psi, top: dim(STEEL) }); // (its pedestal)
        cup(ctx, gx, gy, DECK + CUP.lift, psi, colour, full, seed);
      } });
    }
  }
  painter(items);
  if (st === 3) scaffold(ctx, 14, { x: -0.5, y: -0.5, w: 0.5, d: 0.6 });
  if (st === 4) crane(ctx, { top: 76, hook: DECK + 24, end: [0, 0] });
  if (st >= 7) bulbs(ctx, on);
  front(ctx, st, colour);
  if (open) entrance(ctx, colour);
}

export { META, draw };
