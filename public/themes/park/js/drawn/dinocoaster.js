// The dinosaur coaster, drawn (Field guide; PARK.md: An attraction's contract): a chat's dinosaur coaster and the one
// you build yourself (the park's white), from the rides prototype's take B (prototype/park-rides's
// proto-rides/dinocoaster.js), the owner's pick: "Long-neck arches". A long-neck stands in the middle of a low steel
// loop, its neck reaching up and out over the track on the right, its tail arched down to the ground on the left, and
// the trains dive under both. The track, its posts, the trains and the thatched station are track.js's (the coaster's
// too); this is its plan, its cars' dinosaur heads, the long-neck, the palms and the ferns. Flat faces, outlined in a
// darker shade of their own colour; every colour through dim().
//
// Its stages go up as PARK.md's outline has them: the plot hoarded, a sign in the model's colour and a pile of
// materials (0); dug, the track's footings and the long-neck's leg pads in (1); the station's platform (2); the posts
// half up and the long-neck's leg bones, a scaffold beside them (3); the posts at full height, the long-neck's bones
// (its ribs, its neck and its tail) up, the crane over it (4); the track laid in bare primer (5); the long-neck's skin,
// and the track, its posts, the hut and the trains in the model's colour (6); the palms and ferns, the hut's bulbs, the
// front hoarding down (7). Open, it stands on a paved apron with its booth and queue rails at the front.
//
// Simplified from the take (against the ferris wheel's bar and the owner's note on memory): two trains of two
// cars, half a lap apart, in place of its one train of four, so its run loop is half a lap (run: 16, not 32) and its
// bakes take half the memory. The two carry the same four riders, car for car and seat for seat (a rider repeats every
// four seats), so at half a lap each train is where the other began and the seam doesn't show; it's still 8 riders a
// load, two to a car, each train led by a dinosaur's head. The long-neck nods once a loop (twice a lap, as the take's
// did), and the train goes round as fast as the take's (a lap in 3.2 s at its fps). Stood (idle, loaded), the second
// train waits at the back, short of the crest. Nothing else is left out: the long-neck's bones and skin, every post and
// tie, the hut, the palms and the ferns are all there (9.2 MB of bakes a colour at zoom 2, against the wheel's 8).
//
// Added to the take, for the model's colour to be a fifth of it (the take's was 16%: its long-neck, its own
// blue-grey, is most of what it is): the long-neck painted the chat's colour down its back, as a ride's dinosaur is
// (plates along its back and tail, a saddle cloth over its middle), and its posts and ties in the model's colour once
// it's painted (6).
//
// Every seat's full in loaded and run: two riders a car, sat facing the way it goes, arms thrown up down the drops.
// Lit while it's built and awake (idle, loaded, run): today's -lit strip lights its T-rex's eyes and its volcano's
// lava; take B gives up the volcano and the T-rex, so its long-neck's eye (amber, as the T-rex's) glows in their
// place, with the bulbs under the hut's eaves, each lit() once it's dark and its glow recorded (light()). Off while
// it's going up and while it's asleep (the caller's SLEEP_GREY is how it knows). Snow lies on its apron, the station's
// platform and the booth in winter, never on the model's colour.
import { iso, clamp, faceCols, ellipse, alpha } from '../../../../draw.js';
import { dim, lit, light } from '../../../../fieldguide/dim.js';
import { beam, line, inkOf, inkPoly, lineWidth } from '../../../../fieldguide/ink.js';
import { PALETTE } from '../palette.js';
import { SLEEP_GREY } from '../buildings.js';
import * as site from './site.js';
import { ZT, depth, off, at, spline, track, nearestU, railItems, supportItems, footings, obox, trainItems, stationItems,
  drawItems } from './track.js';

const META = {
  kind: 'ride', fps: 10, run: 16, capacity: 8, entrance: [-0.6, 1.75], exit: [0.7, 1.75], board_secs: 5,
  height: 2.6, // (tiles over its footprint's back corner: the crane's top at stage 4, the long-neck's head once it's up)
};

// ---------- its plan ----------

// the track, round the way the train goes (tiles across from its middle, pixels up): a low loop, out of the station
// along the front, round the left, up over its crest at the back and down the right, under the long-neck's head
const PLAN = [6, 12, 8, 12, 6, 22, 36, 22].map((z, i) => {
  const a = (i / 8) * Math.PI * 2;
  return [Math.cos(a) * 0.98, Math.sin(a) * 0.98, z];
});
const POINTS = 120;
const T = track('dinocoaster', PLAN, POINTS);
const START = nearestU(T, -0.3, 0.98) + 0.07; // (where the front train's head stands to load)
const TRAINS = 2; // (half a lap apart while it runs: see Simplified, above)
// (stood, the other train's held at the back, its head short of the crest: half a lap round, it would be tipped over
// it; as it starts it moves on to there, a small step)
const HELD = (((nearestU(T, 0, -0.98) - 0.03 - START) % 1) + 1) % 1;
const CARS = 2;
const SEATS = 2;
const GAP = 0.29 / T.total; // (car to car, in u)
// its posts: steel columns under every sixth point of the track that's off the ground
const POSTS = { kind: 'post', every: 6, min: 16, col: '#e4e1da', w: 1.8 };
const PRIMER = '#b9b2a4'; // (the track as it's laid, before it's painted)
const TIE = '#8c8f96';
const WHITE = '#f2ead8'; // (the park's white, for a coaster drawn with no band)

// the long-neck, standing in the middle (tiles across, pixels up, and how wide it is there, px): its body, its neck up
// and out over the track on the right, its tail arched down to the ground on the left, its four legs, its head
const LONG = {
  body: [[-0.55, -0.15, 42, 16], [-0.25, -0.15, 48, 22], [0.15, -0.13, 52, 22], [0.45, -0.12, 56, 15]],
  neck: [[0.45, -0.12, 56, 14], [0.58, -0.1, 80, 10], [0.72, -0.08, 100, 8], [0.92, -0.04, 110, 7], [1.08, 0.0, 106, 6]],
  tail: [[-0.55, -0.15, 42, 14], [-0.82, -0.18, 48, 9], [-1.04, -0.22, 34, 6], [-1.2, -0.26, 12, 3.5], [-1.3, -0.27, 3, 2]],
  legs: [[0.28, -0.28], [-0.32, -0.3], [0.28, 0.02], [-0.32, 0.0]],
  head: [1.12, 0.01, 104],
  // (its head's frame: looking out to the right, its snout tipped a little down)
  face: { fw: [0.97, 0.1, -0.2], sd: [-0.1, 0.99, 0], up: [0.2, 0, 0.98] },
};
const SKIN = '#7f9fc2';
const BELLY = '#e6dcb8';
const BONE = '#efe6cf';
const EYE = '#f6c343'; // (its eye: amber, as the T-rex's in today's strip, lit once it's dark)
const NOD = 3; // (how far its head dips as it nods, px)
const LEAF = '#4f9a46';

/** A colour's faces in the model's colour, kept bare of snow. */
const model = (c) => ({ ...faceCols(dim(c)), model: true });

// ---------- the long-neck ----------

/** An open curve through P ([gx, gy, z, width], as LONG's), k points a span, its ends its own. */
function curve(P, k = 6) {
  const out = [];
  const n = P.length;
  for (let i = 0; i < n - 1; i++) {
    const [a, b, c, d] = [P[Math.max(0, i - 1)], P[i], P[i + 1], P[Math.min(n - 1, i + 2)]];
    for (let j = 0; j < k; j++) out.push(spline(a, b, c, d, j / k));
  }
  out.push(P[n - 1]);
  return out;
}
/**
 * A tube along the curve Q ([gx, gy, z, width]), its width following it: its ink all along first and then its fill,
 * so it has no seams where its pieces meet; given a belly, a paler stripe along its underside.
 */
function tube(ctx, Q, fill, belly = null) {
  const pts = Q.map((q) => iso(q[0], q[1], q[2]));
  const pass = (col, extra, k = 1, dz = 0) => {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = col;
    for (let i = 0; i < pts.length - 1; i++) {
      ctx.beginPath();
      ctx.moveTo(pts[i][0], pts[i][1] + dz * Q[i][3]);
      ctx.lineTo(pts[i + 1][0], pts[i + 1][1] + dz * Q[i + 1][3]);
      ctx.lineWidth = ((Q[i][3] + Q[i + 1][3]) / 2) * k + extra;
      ctx.stroke();
    }
  };
  pass(inkOf(fill), 2 * lineWidth());
  pass(fill, 0);
  if (belly) pass(belly, 0, 0.45, 0.22);
}
/** Bones along the curve Q: a thin spine, and, where it's a body's width, ribs hanging from it. */
function bones(ctx, Q, ribs = true) {
  const bone = dim(BONE);
  const pts = Q.map((q) => iso(q[0], q[1], q[2]));
  line(ctx, pts, 1.3, bone);
  if (!ribs) return;
  for (let i = 0; i < Q.length; i += 2) {
    if (Q[i][3] < 12) continue;
    const r = Q[i][3] * 0.42;
    const [x, y] = pts[i];
    line(ctx, [[x - 1.5, y], [x - 2.5, y + r * 0.6], [x, y + r]], 0.8, bone);
  }
}
/**
 * Plates along the top of the curve Q, in the model's colour (band, dimmed): a ride's dinosaur, painted the chat's
 * colour down its back. A round-topped plate every fourth point, as tall as k of the tube's width there; drawn before
 * the tube, so their feet are under its skin.
 */
function plates(ctx, Q, band, k = 0.5) {
  for (let i = 2; i < Q.length - 2; i += 4) {
    const [a, p, b] = [Q[i - 2], Q[i], Q[i + 2]].map((q) => iso(q[0], q[1], q[2] + q[3] * 0.35));
    const h = Q[i][3] * k + 2;
    const mid = (u, v) => [(u[0] + v[0]) / 2, (u[1] + v[1]) / 2 - h * 0.75];
    inkPoly(ctx, [a, mid(a, p), [p[0], p[1] - h], mid(p, b), b], band);
  }
}
/**
 * A saddle cloth over the middle of its body (Q, its curve), in the model's colour (band, dimmed), as a carousel's horse
 * wears one: from over its back down its near side, a cream hem along its foot.
 */
function saddle(ctx, Q, band) {
  const part = Q.slice(Math.floor(Q.length * 0.3), Math.ceil(Q.length * 0.75));
  const top = part.map((q) => iso(q[0], q[1], q[2] + q[3] * 0.45));
  const foot = part.map((q) => iso(q[0], q[1] + 0.06, q[2] - q[3] * 0.2)).reverse();
  inkPoly(ctx, [...top, ...foot], band);
  line(ctx, foot, 1.4, dim('#f4efe4'));
}
/** Its neck's points, its head dipped by nod (px): the further up it, the further it dips. */
const neckOf = (nod) => LONG.neck.map(([x, y, z, w], i) => [x, y, z + (i >= 2 ? nod * (i - 1) : 0), w]);

/** Its legs and body: bones (its legs alone at stage 3, its ribs too from 4), skin from 6. */
function body(ctx, st, band) {
  if (st < 6) {
    for (const [x, y] of LONG.legs) beam(ctx, iso(x, y, 0), iso(x, y, 46), 1.8, dim(BONE));
    if (st >= 4) bones(ctx, curve(LONG.body));
    return;
  }
  const skin = dim(SKIN);
  for (const [x, y] of LONG.legs) tube(ctx, [[x, y, 0, 8], [x, y, 24, 8], [x, y, 42, 10]], skin);
  const Q = curve(LONG.body);
  plates(ctx, Q, band);
  tube(ctx, Q, skin);
  saddle(ctx, Q, band);
}
/** Its tail, arched down to the ground on the left: bones, then skin from 6. */
function tail(ctx, st, band) {
  const Q = curve(LONG.tail);
  if (st < 6) return bones(ctx, Q, false);
  plates(ctx, Q, band);
  tube(ctx, Q, dim(SKIN));
}
/**
 * Its neck, reaching up and out over the track on the right, and its head: bones, then skin from 6, its eye lit (on:
 * built and awake), its head dipped by nod (px).
 */
function neck(ctx, st, band, nod, on) {
  const Q = curve(neckOf(nod));
  if (st < 6) return bones(ctx, Q, false);
  plates(ctx, Q, band);
  tube(ctx, Q, dim(SKIN), dim(BELLY));
  const [hx, hy, hz] = LONG.head;
  obox(ctx, [hx - 0.06, hy, hz - 4 + nod * 4], LONG.face, 0.24, 0.13, 8, faceCols(dim(SKIN)));
  const e = iso(hx - 0.06, hy + 0.07, hz + 1 + nod * 4);
  ellipse(ctx, e[0], e[1], 1.2, 1.2, lit(EYE, on));
  ellipse(ctx, e[0] + 0.3, e[1], 0.5, 0.6, dim('#1f1f24'));
  if (on) light(e, 5, alpha(PALETTE.lights, 0.5));
}

// ---------- its setting ----------

/** A palm at (x, y): a leaning trunk h px tall, six fronds drooping from its top. */
function palm(ctx, x, y, h, lean) {
  const top = [x + lean, y - lean * 0.3, h];
  line(ctx, [iso(x, y, 0), iso(x + lean * 0.3, y, h * 0.5), iso(...top)], 2.2, dim('#8a6440'));
  const leaf = dim(LEAF);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    const [c, s] = [Math.cos(a) * 0.28, Math.sin(a) * 0.28];
    line(ctx, [iso(...top), iso(top[0] + c * 0.6, top[1] + s * 0.6, h + 4), iso(top[0] + c, top[1] + s, h - 6)], 2.4, leaf);
  }
}
/** A fern at (x, y): five fronds out of the ground. */
function fern(ctx, x, y) {
  const leaf = dim(LEAF);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.25;
    beam(ctx, iso(x, y, 0), iso(x + Math.cos(a) * 0.12, y + Math.sin(a) * 0.12, 6), 1.6, leaf);
  }
}
const PALMS = [[-1.22, -1.0, 46, 0.1], [1.2, -1.2, 40, -0.1]];
const FERNS = [[0.5, 0.45], [-0.45, 0.35]];

// ---------- the trains ----------

/** A train's front car's head, in the model's colour: a dinosaur's, its snout out over the front, an eye, its teeth. */
const dinoHead = (colour) => (ctx, F, p, l, w, h) => {
  const c = model(colour);
  const q = off(off(p, F.fw, l * 0.5), F.up, (h * 0.4) / ZT);
  obox(ctx, q, F, l * 0.5, w * 0.95, h * 1.25, c);
  obox(ctx, off(q, F.fw, l * 0.38), F, l * 0.3, w * 0.8, h * 0.6, c);
  const e = at(off(off(q, F.up, h / ZT), F.fw, l * 0.05));
  ellipse(ctx, e[0], e[1], 1.3, 1.3, dim('#f4efe4'));
  ellipse(ctx, e[0] + 0.3, e[1], 0.6, 0.6, dim('#1f1f24'));
  const t0 = at(off(off(q, F.fw, l * 0.25), F.up, (h * 0.35) / ZT));
  const t1 = at(off(off(q, F.fw, l * 0.52), F.up, (h * 0.35) / ZT));
  beam(ctx, t0, t1, 0.7, dim('#f4efe4'));
};

// ---------- the whole ride ----------

/**
 * Draws the dinosaur coaster, its footprint's middle at the origin, in zoom-1 pixels: stage (0–7, or 'open'), state
 * ('idle', 'loaded', 'run'), phase (of the run: 0 to run, the trains half a lap round over it), band (the model's
 * colour; SLEEP_GREY asleep), seed (its riders').
 */
function draw(ctx, { stage = 'open', state = 'idle', phase = 0, band, seed = 0 } = {}) {
  const colour = band || WHITE;
  const open = stage === 'open';
  const st = open ? 8 : clamp(Math.floor(Number(stage) || 0), 0, 7);
  const running = open && state === 'run';
  const ph = running ? Number(phase) || 0 : 0;
  const on = open && colour !== SLEEP_GREY; // (lit: built and awake)
  const nod = running ? Math.sin((Math.PI * 2 * ph) / META.run) * NOD : 0; // (once a loop: twice a lap)
  site.back(ctx, st);
  if (st === 1) {
    footings(ctx, T, POSTS);
    site.pads(ctx, LONG.legs);
  }
  const items = [];
  if (st >= 2) items.push(...stationItems(st, dim(colour), -0.75, 0.05, 0.4, 0.7, { hut: true, roof: 20, on }));
  if (st >= 3) {
    items.push(...supportItems(T, { ...POSTS, col: dim(st >= 6 ? colour : POSTS.col), k: st === 3 ? 0.5 : 1 }));
    items.push({ d: depth(0, -0.15) + 0.25, draw: (g) => body(g, st, dim(colour)) });
  }
  if (st >= 4) {
    items.push({ d: depth(0.95, -0.06) + 0.05, draw: (g) => neck(g, st, dim(colour), nod, on) });
    items.push({ d: depth(-0.95, -0.22) + 0.05, draw: (g) => tail(g, st, dim(colour)) });
  }
  if (st >= 5) {
    const c = dim(st >= 6 ? colour : PRIMER);
    items.push(...railItems(T, { rail: c, railW: 1.6, spine: c, spineW: 3, tie: st >= 6 ? c : dim(TIE), every: 2 }));
  }
  if (st >= 6) {
    const u = START + ph / (TRAINS * META.run);
    const o = {
      ride: 'dinocoaster', seed, cars: CARS, seats: SEATS, riders: open && state !== 'idle',
      seatOf: (c, k) => c * SEATS + k, body: () => model(colour), chassis: dim('#6c7078'),
      l: 0.25, w: 0.16, h: 6, height: 11, arms: (F) => F.fw[2] < -0.15, head: dinoHead(colour),
    };
    for (let t = 0; t < TRAINS; t++) items.push(...trainItems(T, u + (t && !running ? HELD : t / TRAINS), GAP, o));
  }
  if (st >= 7) {
    for (const [x, y, h, lean] of PALMS) items.push({ d: depth(x, y), draw: (g) => palm(g, x, y, h, lean) });
    for (const [x, y] of FERNS) items.push({ d: depth(x, y), draw: (g) => fern(g, x, y) });
  }
  drawItems(ctx, items);
  if (st === 3) site.scaffold(ctx, 56, { x: 0.6, y: -0.2 });
  if (st === 4) site.crane(ctx, { top: 128, hook: 90, end: [0.7, -0.1] });
  site.front(ctx, st, colour);
  if (open) site.entrance(ctx, colour);
}

export { META, draw, PLAN, LONG };
