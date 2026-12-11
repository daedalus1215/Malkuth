// The carousel, drawn (Field guide; PARK.md: An attraction's contract): a chat's carousel and the one you build
// yourself (the park's white), from the rides prototype's take A, "Striped tent" (prototype/park-rides's
// proto-rides/carousel.js), the look the owner picked. A 16-gore canopy striped in the model's colour and white
// on a rounding board in the model's colour, a scalloped valance and a ring of bulbs under its rim, a pennant on its
// top; a gilt column; eight horses rising and falling on brass poles round a turning wooden deck, their coats white and
// fawn by turns, their saddles and manes in the model's colour; the deck's skirt striped the same; the band organ at the
// back right. Flat faces, outlined in a darker shade of their own colour; every colour through dim().
//
// Its stages go up as PARK.md's outline has them: the plot hoarded, the sign and a pile of materials (0); dug, a ring
// of footings poured, one in the middle (1); the platform (2); the column half up, a scaffold beside it (3); full
// height, the frame the canopy hangs from swept out from its top, the crane over it (4); the turntable's deck and the
// horses on their poles (5); the livery: the canopy, the rounding board, the colour on the skirt, the saddles and
// the column (6); the organ, the bulbs and the pennant, the front hoarding down (7). Open, the hoarding's gone and it
// stands on a paved apron with its entrance at the front left (site.js).
//
// The run loop (run: 16) turns it two horses round (90°), so the loop's last phase runs on into its first: every part
// turned (turned.js) repeats every horse or less, the horses' coats and their bob repeat every two, and so do their
// riders (riders.js: a seat numbered by its horse's place in two). It turns as fast as the Blender carousel did, at
// its fps. Every seat's full in loaded and run: one rider a horse, sat astride, facing the way it goes.
//
// Lit while it's built and awake (idle, loaded, run): the bulbs round the rim, as its -lit strip's, and the one at
// its top; each its own warm colour once it's dark (lit()) and its glow recorded (light()). All on while it stands;
// while it runs, two on and two off chasing round (by each bulb's place on the turning top, so the seam doesn't show).
// Off while it's going up and while it's asleep (the caller's SLEEP_GREY is how it knows). Snow lies on the canopy's
// white gores, the apron and the bare platform while it's going up, never on the model's colour.
//
// Simplified, against the Blender carousel: no ring of outer posts (the canopy rides on its column and the horses'
// poles), no notes floating up from the organ, and the crane holds still (the build loop's live, PARK.md). Its run
// keeps all 16 phases, the loop's true period (two horses round, so coats and riders line up): at zoom 2 a bake is
// about 0.4 MB, 6.4 MB a colour, under the ferris wheel's (PARK.md: the bench), so no phases needed trimming.
import { iso, clamp, faceCols, shade } from '../../../../draw.js';
import { dim } from '../../../../fieldguide/dim.js';
import { box, beam, line, stroke, inkPoly } from '../../../../fieldguide/ink.js';
import { snowy } from '../../../../fieldguide/snow.js';
import { PALETTE } from '../palette.js';
import { SLEEP_GREY } from '../buildings.js';
import { rider } from './riders.js';
import { CREAM, model, patch, hoarding, materials, sign, scaffold, crane, entrance } from './site.js';
import { TAU, at, drum, disc, cone, valance, bulbs, bulb } from './turned.js';

const META = {
  kind: 'ride', fps: 8, run: 16, capacity: 8, entrance: [-0.6, 1.75], exit: [0.7, 1.75], board_secs: 4,
  height: 2.1, // (tiles over its footprint's back corner: the crane's top at stage 4; open, the pennant's well under)
};

// ---------- its shape (tiles across, pixels up, as iso() takes them) ----------
const R = 1.2; // the platform's radius
const DECK = 6; // its deck's height
const HR = 0.9; // the horses' ring
const RB = 1.3; // the rounding board's radius
const Z0 = 44; // the rounding board's foot (the poles' tops)
const Z1 = 51; // and its top, where the canopy starts
const CR = 1.38; // the canopy's radius at its rim
const CH = 26; // its height, rim to point
const HORSES = 8;
const LOOP = 2; // (horses it turns through in its run loop: its coats, bobs and riders repeat every LOOP)
const AT = 0.2; // (how it's turned at rest: no horse hidden straight behind the column)
const RIDER = 10; // (a rider's height, standing: a little smaller than a guest on the path)
const C0 = [0, 0];

const STEEL = '#e4e1da';
const CONCRETE = '#d2cfc7';
const SLAB = '#bdbab2'; // (the platform's bare top, before its deck)
const WOOD = '#c99a66';
const BRASS = '#d8b25a';
const GOLD = '#e8c45a';
const COATS = ['#f4efe4', '#d8b48a']; // (white and fawn, by turns)
const MANE = '#d9d2c3'; // (a mane before its colour's on)
const EARTH = PALETTE.strata[1].c; // (the subsoil, dug)
const DUG = '#86683f';
const APRON = PALETTE.ground.plaza[0];
const WHITE = '#f2ead8'; // (the park's white, for a carousel drawn with no band)

// ---------- the parts ----------

/** The grey footing pads poured at stage 1: one under each horse's place, one in the middle. */
function footings(ctx, a) {
  const pad = faceCols(dim('#a9a6a0'));
  const P = [[0, 0], ...Array.from({ length: HORSES }, (_, i) => [HR * Math.cos(a + (i / HORSES) * TAU), HR * Math.sin(a + (i / HORSES) * TAU)])];
  P.sort((p, q) => p[0] + p[1] - q[0] - q[1]);
  for (const [x, y] of P) box(ctx, x - 0.1, y - 0.1, 0.2, 0.2, 1.6, pad);
}
/** The platform: its skirt (concrete; striped in the model's colour and white once dressed), its top or its deck. */
function platform(ctx, st, band, a) {
  const dressed = st >= 6;
  drum(ctx, R, R, 0, DECK, dressed ? dim(band) : dim(CONCRETE), { n: 32, a, stripe: dressed ? dim(CREAM) : null, every: 4 });
  if (st < 5) { // (its bare slab, unturned: snow lies on it while it's open to the sky)
    const pts = Array.from({ length: 32 }, (_, i) => at(C0, R, (i / 32) * TAU, DECK));
    inkPoly(ctx, pts, dim(SLAB));
    snowy(ctx, pts, { fill: dim(SLAB) });
    return;
  }
  const wood = dim(WOOD);
  disc(ctx, R, DECK, wood, { n: 32, a });
  ctx.beginPath(); // (its boards, turning with it)
  for (let i = 0; i < 16; i++) {
    const t = a + (i / 16) * TAU;
    ctx.moveTo(...at(C0, 0.34, t, DECK));
    ctx.lineTo(...at(C0, R - 0.04, t, DECK));
  }
  stroke(ctx, wood, 0.6);
}
/** The column up the middle: steel going up (half height at stage 3), the model's colour and gilt once dressed. */
function column(ctx, st, band, a) {
  const dressed = st >= 6;
  drum(ctx, 0.3, 0.3, DECK, st === 3 ? 26 : Z0, dressed ? dim(band) : dim(STEEL), { n: 16, a, stripe: dressed ? dim(GOLD) : null });
  if (dressed) { // (gilt collars at its foot and its top)
    drum(ctx, 0.33, 0.33, DECK, DECK + 3, dim(GOLD), { n: 16, a });
    drum(ctx, 0.33, 0.33, Z0 - 4, Z0, dim(GOLD), { n: 16, a });
  }
}
/** A brass pole at angle t round the horses' ring, from the deck to the rounding board. */
function pole(ctx, t) {
  const p = [HR * Math.cos(t), HR * Math.sin(t)];
  beam(ctx, iso(p[0], p[1], DECK), iso(p[0], p[1], Z0), 1.1, dim(BRASS));
}
/**
 * A horse at angle t round the ring, its hooves z px up, facing the way it goes (anticlockwise on the map): galloping
 * legs, its body and head in coat, its mane and saddle as given. Gives the screen point a rider's feet go at.
 */
function horse(ctx, t, z, { coat, saddle, mane }) {
  const tx = -Math.sin(t), ty = Math.cos(t); // (its way, on the map)
  const len = 0.3; // (tiles nose to tail)
  const f = [(tx - ty) * 32 * len, (tx + ty) * 16 * len]; // (its length on the screen)
  const b = iso(HR * Math.cos(t), HR * Math.sin(t), z);
  const P = (u, v) => [b[0] + u * f[0], b[1] + u * f[1] - v]; // (u along it, nose +; v px up)
  const c = dim(coat);
  beam(ctx, P(0.2, 4.6), P(0.5, 1.4), 1.1, shade(c, 0.86));
  beam(ctx, P(-0.3, 4.6), P(-0.62, 2.2), 1.1, shade(c, 0.86));
  inkPoly(ctx, [P(-0.4, 4.2), P(0.18, 4.2), P(0.3, 6.2), P(0.48, 9.6), P(0.66, 8.8), P(0.68, 10.4), P(0.46, 12.6), P(0.32, 11.8),
    P(0.18, 8.2), P(-0.36, 8.0), P(-0.5, 7.2), P(-0.66, 4.0), P(-0.46, 6.0)], c);
  inkPoly(ctx, [P(0.46, 12.6), P(0.3, 11.8), P(0.16, 8.3), P(0.06, 8.6), P(0.22, 12.4)], dim(mane));
  inkPoly(ctx, [P(-0.2, 8.4), P(0.12, 8.4), P(0.1, 5.6), P(-0.18, 5.6)], dim(saddle));
  return P(-0.05, 6);
}
/** The frame the canopy hangs from (stages 4 and 5): sweeps from the column's top out to a ring, turned a. */
function sweeps(ctx, a) {
  const top = iso(0, 0, Z0);
  const steel = dim(STEEL);
  for (let i = 0; i < HORSES; i++) beam(ctx, top, at(C0, RB, a + (i / HORSES) * TAU, Z0), 1.2, steel);
  line(ctx, Array.from({ length: 24 }, (_, i) => at(C0, RB, a + (i / 24) * TAU, Z0)), 1.2, steel, true);
}
/** The band organ at the back right: a cabinet in the model's colour, a gilt top, four gilt pipes at its front. */
function organ(ctx, band) {
  const x = 1.0, y = -1.38;
  box(ctx, x, y, 0.38, 0.26, 11, model(band));
  box(ctx, x - 0.02, y - 0.02, 0.42, 0.3, 1.6, faceCols(dim(GOLD)), 11);
  for (let i = 0; i < 4; i++) {
    const p = iso(x + 0.07 + i * 0.08, y + 0.26, 3);
    beam(ctx, p, [p[0], p[1] - 5 - (i % 2) * 2], 1, dim(GOLD));
  }
}
/**
 * The top: the rounding board in the model's colour with its gilt edge, the valance, the bulbs (from stage 7), the
 * striped canopy and its pennant (and the bulb under that), turned a. on: lit; chase: the run's phase, or none.
 */
function top(ctx, st, band, a, on, chase) {
  const c = dim(band);
  const white = dim(CREAM);
  drum(ctx, RB, RB, Z0, Z1, c, { n: 32, a });
  drum(ctx, RB + 0.01, RB + 0.01, Z1 - 1.6, Z1, dim(GOLD), { n: 32, a });
  valance(ctx, RB, Z0, 32, a, white, c);
  // (two on, two off, round the rim, the pattern stepping a bulb each phase: the top turns four bulbs a loop)
  const shines = chase == null ? undefined : (k) => (((k - Math.floor(chase)) % 4) + 4) % 4 < 2;
  if (st >= 7) bulbs(ctx, RB + 0.02, Z0 + 3.4, 16, a, on, { shines, size: 1.1 });
  cone(ctx, CR, CH, Z1, c, { n: 16, a, stripe: white });
  const ap = iso(0, 0, Z1 + CH);
  beam(ctx, ap, [ap[0], ap[1] - 8], 1.2, dim(GOLD));
  inkPoly(ctx, [[ap[0] + 0.6, ap[1] - 8], [ap[0] + 6, ap[1] - 6.5], [ap[0] + 0.6, ap[1] - 5]], c);
  if (st >= 7) bulb(ctx, [ap[0], ap[1] - 1], on, 1.3);
}

// ---------- the whole ride ----------

/**
 * Draws the carousel, its footprint's middle at the origin, in zoom-1 pixels: stage (0–7, or 'open'), state ('idle',
 * 'loaded', 'run'), phase (of the run: 0 to run, it turned LOOP horses round over it), band (the model's colour;
 * SLEEP_GREY asleep), seed (its riders').
 */
function draw(ctx, { stage = 'open', state = 'idle', phase = 0, band, seed = 0 } = {}) {
  const colour = band || WHITE;
  const open = stage === 'open';
  const st = open ? 8 : clamp(Math.floor(Number(stage) || 0), 0, 7);
  const running = open && state === 'run';
  const turn = running ? ((Number(phase) || 0) * LOOP) / META.run : 0; // (horses' places turned)
  const a = AT + (turn / HORSES) * TAU;
  const full = open && state !== 'idle';
  const on = open && colour !== SLEEP_GREY; // (lit: built and awake)
  // the ground: earth while it's a site, a paved apron once it's open
  if (open) patch(ctx, -1.45, -1.45, 1.45, 1.45, dim(APRON), true);
  else patch(ctx, -1.42, -1.42, 1.42, 1.42, dim(EARTH));
  if (st === 1) patch(ctx, -1.1, -1.1, 1.1, 1.1, dim(DUG));
  if (!open) hoarding(ctx, 'back');
  if (st <= 4) materials(ctx);
  if (st === 1) footings(ctx, a);
  if (st >= 2) platform(ctx, st, colour, a);
  if (st >= 7) organ(ctx, colour);
  // the column and the horses, back to front
  const items = [];
  if (st >= 3) items.push({ d: 0, f: () => column(ctx, st, colour, a) });
  if (st >= 5) {
    for (let i = 0; i < HORSES; i++) {
      const t = a + (i / HORSES) * TAU;
      const z = DECK + 4 + 4 * Math.cos(Math.PI * (i + turn)) * (running ? 1 : 0.6); // (up and down by turns)
      const dressed = st >= 6;
      items.push({ d: HR * (Math.cos(t) + Math.sin(t)), f: () => {
        pole(ctx, t);
        const feet = horse(ctx, t, z, { coat: COATS[i % 2], saddle: dressed ? colour : CREAM, mane: dressed ? colour : MANE });
        if (full) rider(ctx, feet[0], feet[1], 'carousel', i % LOOP, { seed, height: RIDER, facing: t + Math.PI / 2 });
      } });
    }
  }
  items.sort((p, q) => p.d - q.d).forEach((it) => it.f());
  if (st === 3) scaffold(ctx, 28, { x: -0.55, y: -0.15, w: 0.5, d: 0.7 });
  if (st === 4 || st === 5) sweeps(ctx, a);
  if (st === 4) crane(ctx, { top: 120, hook: Z0 + 6, end: [0, 0] });
  if (st >= 6) top(ctx, st, colour, a, on, running ? Number(phase) || 0 : null);
  if (open) entrance(ctx, colour);
  else {
    if (st < 7) hoarding(ctx, 'front');
    sign(ctx, colour);
  }
}

export { META, draw };
