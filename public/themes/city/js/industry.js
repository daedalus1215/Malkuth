// The industrial pieces you can build (Build, B: build.js keeps them with the rest, in their own row of the menu):
//   a water tower: its tank on four braced legs, a walkway round it, and its band in the colour you turn it to;
//   a gasholder: its bell in a round guide frame, rising as more agents are at work and settling as they stop;
//   a container yard: stacks of containers under a gantry crane, where lorries call from the street it faces
//   (traffic.js: yardStops), pull in, are loaded off the middle stack and drive off with it, as a bus calls at a stop.
// Like the rest, they go on the lawns, anywhere: an industrial block's neighbours or out in the suburbs. The row's last,
// the freight railway, is laid a square at a time rather than put up (rail.js; its goods trains, train.js).
import { iso, hash, clamp, ellipse, glow, faceCols, shade, softShadow, castShadow, poly } from '../../../draw.js';
import { stroke, inkOf, lineWidth } from '../../../fieldguide/ink.js';
import { DARK } from './light.js';
import { dim } from '../../../fieldguide/dim.js';
import { fbox, fslab, fline, onFace, unframe } from './frame.js';
import { drum, container, CONTAINERS } from './works.js';

const GROUP = 'Industry';
// each: as build.js's KINDS (what it's called, what it costs, its squares a side, whether it turns), its menu row, and
// how tall it stands (its hit box). A water tower turns to change its band's colour (paint), not to face a street;
// a container yard faces the street its lorries call from (stop). The freight railway's track is laid, not put up:
// dragged out a square at a time, its price a square's (rail.js), with what the menu says of it (tip, how).
const INDUSTRY = {
  watertower: { title: 'Water tower', price: 90, size: 1, turns: true, paint: true, group: GROUP, tall: 86 },
  gasholder: { title: 'Gasholder', price: 160, size: 2, group: GROUP, tall: 70 },
  yard: { title: 'Container yard', price: 200, size: 2, turns: true, stop: 'lorry', group: GROUP, tall: 60 },
  track: { title: 'Freight railway', price: 6, size: 1, laid: true, group: GROUP, tall: 0,
    tip: ' a square · drag to lay a line · a goods train runs on one of six squares or more',
    how: 'Drag across the lawns to lay track, 6 🎟 a square · straight over a street for a level crossing · a line of six or more gets a goods train · Ctrl-drag to take some up · Esc to stop' },
};

const RX = 32 * Math.SQRT2; // (a circle of radius 1 on the ground, on the screen: its half width)
const RY = 16 * Math.SQRT2; // (and its half height)
const lit = () => DARK > 0.3;
const lerp = (a, b, k) => a + (b - a) * k;
const ease = (k) => { const x = clamp(k, 0, 1); return x * x * (3 - 2 * x); };

/** A steel bar from map point a to b ([gx, gy, z] each), w wide on the screen, in col, with its line either side. */
function bar(ctx, a, b, col, w) {
  ctx.beginPath();
  ctx.moveTo(...iso(...a));
  ctx.lineTo(...iso(...b));
  ctx.lineCap = 'round';
  ctx.lineWidth = w + 2 * lineWidth(0.7);
  ctx.strokeStyle = inkOf(col);
  ctx.stroke();
  ctx.lineWidth = w;
  ctx.strokeStyle = col;
  ctx.stroke();
}
/** A thin line from map point a to b, in the line of col (bracing, rails, ropes). */
function wire(ctx, a, b, col, k = 0.8) {
  ctx.beginPath();
  ctx.moveTo(...iso(...a));
  ctx.lineTo(...iso(...b));
  stroke(ctx, col, k);
}

/**
 * A cone standing on the circle of radius r round (cx, cy) at z0, its point at z1, in col, lit from the left: its
 * outline is the two lines from its point that just touch the circle, and the front of the circle between them.
 */
function cone(ctx, cx, cy, z0, z1, r, col) {
  const [bx, by] = iso(cx, cy, z0);
  const [ax, ay] = iso(cx, cy, z1);
  const [w, h] = [r * RX, r * RY];
  const A = Math.max(by - ay, h * 1.05); // (its point above the circle's middle: always above its back)
  const a = Math.asin(h / A); // (where the lines from its point touch the circle: sin θ = -h/A)
  const g = ctx.createLinearGradient(bx - w, 0, bx + w, 0);
  g.addColorStop(0, shade(col, 0.9));
  g.addColorStop(0.35, shade(col, 1.02));
  g.addColorStop(1, shade(col, 0.66));
  ctx.beginPath();
  ctx.moveTo(ax, by - A);
  ctx.lineTo(bx + w * Math.cos(a), by - h * Math.sin(a));
  ctx.ellipse(bx, by, w, h, 0, -a, Math.PI + a, false);
  ctx.closePath();
  ctx.fillStyle = g;
  ctx.fill();
  stroke(ctx, col, 0.8);
  return [ax, by - A];
}

// ---------- the water tower ----------

const BANDS = ['#c0392b', '#2e6fbf', '#5a8f4e', '#d9a13b']; // (its band, as you turn it: red, blue, green, gold)
/** A water tower's band: the colour it's turned to (side: 0 to 3). */
const bandOf = (side) => BANDS[(((side ?? 0) % 4) + 4) % 4];
const LEGS = 46; // (its legs' height: its tank on top)
const TANK = 22; // (its tank's)
const TANK_R = 0.36;

/** A water tower in its frame f: its legs, braced, round its riser; its walkway; its tank, banded; its roof and lamp; its ladder. */
function waterTower(ctx, f, side, t, id) {
  return [[0.5, () => {
    const [cx, cy] = f(0.5, 0.5);
    const steel = dim('#8f9aa6');
    const white = dim('#eeebe3');
    const band = dim(bandOf(side));
    const foot = [[-0.3, -0.3], [0.3, -0.3], [0.3, 0.3], [-0.3, 0.3]]; // (its legs' feet, from its middle: the far one first, the near one third)
    const at = (i, k) => [cx + foot[i][0] * (1 - 0.4 * k), cy + foot[i][1] * (1 - 0.4 * k), LEGS * k]; // (k of the way up leg i)
    const brace = (i, j) => {
      for (const [k0, k1] of [[0.03, 0.5], [0.5, 0.97]]) { wire(ctx, at(i, k0), at(j, k1), steel, 0.75); wire(ctx, at(j, k0), at(i, k1), steel, 0.75); }
      wire(ctx, at(i, 0.5), at(j, 0.5), steel, 0.9);
    };
    const leg = (i) => bar(ctx, at(i, 0), at(i, 1), steel, 1.8);
    brace(0, 1);
    brace(0, 3);
    leg(0);
    leg(1);
    leg(3);
    drum(ctx, cx, cy, 0, LEGS, 0.05, 0.05, steel); // (its riser, up the middle)
    brace(1, 2);
    brace(3, 2);
    leg(2);
    // its walkway round the foot of the tank, and its rail (the back of it behind the tank, the front over it after)
    const [wx, wy] = iso(cx, cy, LEGS);
    const [rw, rh] = [(TANK_R + 0.09) * RX, (TANK_R + 0.09) * RY];
    ellipse(ctx, wx, wy, rw, rh, dim('#7d8794'));
    stroke(ctx, '#7d8794', 0.8);
    const rail = (from, to) => {
      ctx.beginPath();
      ctx.ellipse(wx, wy - 6, rw, rh, 0, from, to);
      for (let a = from; a <= to + 1e-6; a += Math.PI / 4) { ctx.moveTo(wx + Math.cos(a) * rw, wy + Math.sin(a) * rh); ctx.lineTo(wx + Math.cos(a) * rw, wy - 6 + Math.sin(a) * rh); }
      stroke(ctx, '#9aa3ad', 0.9);
    };
    rail(Math.PI, Math.PI * 2);
    drum(ctx, cx, cy, LEGS, LEGS + 8, TANK_R, TANK_R, white);
    drum(ctx, cx, cy, LEGS + 8, LEGS + 14, TANK_R, TANK_R, band);
    drum(ctx, cx, cy, LEGS + 14, LEGS + TANK, TANK_R, TANK_R, white);
    rail(0, Math.PI);
    if (side < 2) { // (its ladder, up its front to the walkway and on up the tank)
      const ladder = (v, z0, z1) => {
        ctx.lineWidth = 0.8;
        ctx.strokeStyle = dim('#6d7782');
        for (const u of [0.46, 0.54]) fline(ctx, f, [u, v, z0], [u, v, z1]);
        ctx.lineWidth = 0.6;
        for (let z = z0 + 3; z < z1; z += 4) fline(ctx, f, [0.46, v, z], [0.54, v, z]);
      };
      ladder(0.04, 0, LEGS + 6);
      ladder(0.13, LEGS + 6, LEGS + TANK);
    }
    const [tx, ty] = cone(ctx, cx, cy, LEGS + TANK, LEGS + TANK + 12, TANK_R + 0.03, dim('#b4bcc6'));
    ellipse(ctx, tx, ty - 1, 1.8, 1.8, dim('#5d6470'));
    // its lamp on top: red, blinking, glowing after dark
    const on = Math.sin(t * 2 + (hash(String(id)) % 7)) > -0.3;
    ellipse(ctx, tx, ty - 3.5, 1.7, 1.7, on ? '#ff4a3a' : dim('#a33a30'));
    if (on && DARK > 0.2) glow(ctx, tx, ty - 3.5, 14, `rgba(255,74,58,${0.5 * DARK})`);
    if (lit()) glow(ctx, wx, wy - 10, 26, `rgba(255,222,160,${0.22 * DARK})`); // (its walkway lamp on the tank)
  }]];
}

// ---------- the gasholder ----------

let AT_WORK = 0; // (how many agents are at work now: build.js hears it each frame)
/** How many agents are at work now (build.js: hear). */
function atWork(n) { AT_WORK = Math.max(0, n | 0); }
const RISE_S = 8; // (seconds its bell takes to go most of the way to where it's heading: a gasholder is slow)
/** How full a gasholder is with busy agents at work: never quite empty or quite full, 0.08 to 1. */
const levelFor = (busy) => 0.08 + 0.92 * (1 - Math.exp(-Math.max(0, busy) / 3));
const GAS = new Map(); // (each gasholder's bell, as it rises and falls: id -> { lv, t })
/** Gasholder id's level at time t (seconds): heading for levelFor(the agents at work now), slowly. */
function gasLevel(id, t, busy = AT_WORK) {
  const want = levelFor(busy);
  if (id === 'ghost') return want;
  const s = GAS.get(id);
  if (!s) { GAS.set(id, { lv: want, t }); return want; }
  const dt = clamp(t - s.t, 0, 1);
  s.t = t;
  s.lv += (want - s.lv) * (1 - Math.exp(-dt / RISE_S));
  return s.lv;
}
const FRAME_H = 62; // (its guide frame's height: its bell at its fullest just under its top ring)
const LIFT = 24; // (how far each of its two lifts rises)

/** A gasholder in its frame f: its guide frame of eight columns and three rings, its tank, its two lifts telescoping up. */
function gasholder(ctx, f, side, t, id) {
  return [[1, () => {
    const [cx, cy] = f(1, 1);
    const lv = gasLevel(id, t);
    const steel = dim('#7c8ea0');
    const lift = dim('#b3c3a8');
    const bell = dim('#c8d4bd');
    const rim = dim('#c94a3b');
    const wall = dim('#d3ccbd');
    const N = 8;
    const R = 0.93;
    const cols = Array.from({ length: N }, (_, i) => {
      const a = ((i + 0.5) / N) * Math.PI * 2;
      return [cx + Math.cos(a) * R, cy + Math.sin(a) * R, Math.cos(a) + Math.sin(a)]; // (and how near you it is)
    });
    const half = (back) => { // (its frame: the half behind its bell, or the half in front)
      for (let i = 0; i < N; i++) {
        const [a, b] = [cols[i], cols[(i + 1) % N]];
        if ((a[2] + b[2] < 0) !== back) continue;
        for (const z of [22, 42, FRAME_H]) bar(ctx, [a[0], a[1], z], [b[0], b[1], z], steel, 1.1);
        const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        wire(ctx, [a[0], a[1], 42], [...m, FRAME_H], steel, 0.75); // (the lattice in its top tier)
        wire(ctx, [...m, FRAME_H], [b[0], b[1], 42], steel, 0.75);
      }
      for (const c of cols) if ((c[2] < 0) === back) bar(ctx, [c[0], c[1], 0], [c[0], c[1], FRAME_H], steel, 2.1);
    };
    half(true);
    drum(ctx, cx, cy, 0, 8, 0.86, 0.86, wall, dim('#4f6a78')); // (its tank, the water in it)
    const zA = 8 + LIFT * ease(2 * lv - 1); // (its outer lift: up once its bell's all the way up)
    const zB = zA + 4 + LIFT * ease(2 * lv); // (its bell)
    if (zA > 8.5) {
      drum(ctx, cx, cy, 8, zA - 2, 0.79, 0.79, lift);
      drum(ctx, cx, cy, zA - 2, zA, 0.8, 0.8, rim, dim('#4f6a78')); // (its cup, the water seal in it)
    }
    drum(ctx, cx, cy, zA, zB - 2.5, 0.73, 0.73, bell);
    drum(ctx, cx, cy, zB - 2.5, zB, 0.735, 0.735, rim, shade(bell, 1.05));
    const [tx, ty] = iso(cx, cy, zB);
    ellipse(ctx, tx - 5, ty - 1.5, 0.42 * RX, 0.42 * RY, 'rgba(255,255,255,0.16)'); // (its crown, domed a little)
    drum(ctx, cx, cy, zB, zB + 3, 0.06, 0.06, steel, dim('#5d6470'));
    if (DARK > 0.2) { ellipse(ctx, tx, ty - 5, 1.6, 1.6, '#ff4a3a'); glow(ctx, tx, ty - 5, 12, `rgba(255,74,58,${0.45 * DARK})`); }
    half(false);
  }]];
}

// ---------- the container yard ----------

const COLS = [[0.12, 0.68], [0.72, 1.28], [1.32, 1.88]]; // (its stacks: three along its front, u)
const ROWS = [[1.54, 1.82], [1.22, 1.5], [0.9, 1.18]]; // (three rows back from it, v)
const RAILS = [0.3, 1.9]; // (its gantry's legs run on rails along u, at these v)
const GIRDER = 42; // (the gantry's girder, from over the back of the yard out over the street in front)
const PARK = 1.36; // (where its trolley waits: over the middle stack, whose top container is the next out)
const HOIST = 33; // (a container lifted, its foot: clear of the stacks, under the girder)
const BED = 4.5; // (a lorry's flatbed's top)
const DROP = 0.58; // (how far through a lorry's call its container's set down on it)
const YARD_WAIT = 10; // (seconds a lorry waits at the yard, being loaded)
const YARD_GAP = [30, 12]; // (seconds from one leaving to the next coming on: with nobody at work, and with someone)
/** How long from a lorry leaving the yard to the next coming on, now. */
const yardGap = () => YARD_GAP[AT_WORK > 0 ? 1 : 0];
/** How many containers stack i, j of yard id has (the middle one three: the crane works off its top). */
const stackOf = (id, i, j) => (i === 1 && j === 1 ? 3 : 1 + (hash(`${id}:${i}:${j}`) % 3));
const paintOf = (id, i, j, k) => CONTAINERS[hash(`${id}:${i}:${j}:${k}`) % CONTAINERS.length];
/** The container the nth lorry to call at yard id takes away. */
const cargoOf = (id, n) => CONTAINERS[hash(`${id}:out:${n}`) % CONTAINERS.length];
const REST = (stackOf('', 1, 1) - 1) * 8; // (the middle stack's top container's foot: where the crane picks up from)

/**
 * Where a yard's crane is p of the way through a lorry's call (null: no lorry calling): k, how far out it is from over
 * the middle stack (0) to over the lorry's bed (1); z, its load's foot (or its spreader's, empty); and where its load
 * is: on the crane ('crane'), being set down on the lorry ('lorry': drawn with the lorry, in front of the yard), or
 * none. It lifts the middle stack's top container, runs it out over the street, sets it down on the lorry, rises,
 * runs back and comes down on the next.
 */
function craneAt(p) {
  if (p == null) return { k: 0, z: REST, load: null }; // (resting on the next one out)
  if (p < 0.12) return { k: 0, z: lerp(REST, HOIST, ease(p / 0.12)), load: 'crane' };
  if (p < 0.35) return { k: ease((p - 0.12) / 0.23), z: HOIST, load: 'crane' };
  if (p < DROP) return { k: 1, z: lerp(HOIST, BED, ease((p - 0.35) / (DROP - 0.35))), load: 'lorry' };
  if (p < 0.75) return { k: 1, z: lerp(BED, HOIST, ease((p - DROP) / (0.75 - DROP))), load: null };
  if (p < 0.92) return { k: 1 - ease((p - 0.75) / 0.17), z: HOIST, load: null };
  return { k: 0, z: lerp(HOIST, REST, ease((p - 0.92) / 0.08)), load: null };
}
// the lorries calling at each yard now, as traffic.js has them each frame: id -> { p (how far through its call),
// n (which lorry it is: its cargo), bed (its flatbed's middle, on the map) }; and each yard's next container out
const YARD_CALLS = new Map();
const NEXT = new Map();

/** A container in frame f over [u0, u1] × [v0, v1], its foot at z. */
function fcontainer(ctx, f, u0, v0, u1, v1, z, col) {
  const [a, b] = [f(u0, v0), f(u1, v1)];
  container(ctx, Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), z, col);
}
/** A run of chain-link fence in frame f from (u, v) to (u, v): its posts, its top rail, the mesh between. */
function fence(ctx, f, [u0, v0], [u1, v1]) {
  const H = 9;
  const [a, b] = [f(u0, v0), f(u1, v1)];
  poly(ctx, [iso(...a, 0), iso(...b, 0), iso(...b, H), iso(...a, H)], `rgba(150,160,172,${0.2 + 0.1 * DARK})`);
  ctx.beginPath();
  ctx.moveTo(...iso(...a, H));
  ctx.lineTo(...iso(...b, H));
  for (const p of [a, b]) { ctx.moveTo(...iso(...p, 0)); ctx.lineTo(...iso(...p, H)); }
  stroke(ctx, '#a9b1ba', 0.9);
}
/** One of its gantry's legs, in frame f at u along the rail at v: two posts in to the girder, a bogie at their foot. */
function gantryLeg(ctx, f, u, v, col) {
  fbox(ctx, f, u - 0.26, v - 0.05, u + 0.26, v + 0.05, 3, faceCols(dim('#4a5260')));
  for (const s of [-1, 1]) bar(ctx, [...f(u + s * 0.2, v), 3], [...f(u + s * 0.06, v), GIRDER], col, 2);
  bar(ctx, [...f(u - 0.15, v), GIRDER * 0.45], [...f(u + 0.15, v), GIRDER * 0.45], col, 1.2);
}

/**
 * A container yard in its frame f: its fence round the back and sides, its gate's cabin, its stacks, its gantry crane
 * over them and out over the street it faces, loading the lorry calling (traffic.js) off its middle stack; a
 * floodlight at its back corner. Drawn as one, its parts in order of how near you they are, whichever way it faces.
 */
function yard(ctx, f, side, t, id) {
  return [[1, () => {
    const call = YARD_CALLS.get(id);
    const c = craneAt(call ? call.p : null);
    const [bu, bv] = call ? unframe(f, call.bed) : [1, PARK];
    const ug = lerp(1, clamp(bu, 0.6, 1.4), c.k); // (its gantry, along its rails)
    const vt = lerp(PARK, bv, c.k); // (its trolley, along its girder)
    const yellow = dim('#f2b705');
    const top = call ? (c.load === 'crane' ? call.n : call.n + 1) : NEXT.get(id) ?? 1; // (which lorry's the container on top of the middle stack: the next out)
    if (call && c.load !== 'crane') NEXT.set(id, call.n + 1);
    const parts = [];
    const add = (u, v, draw) => { const [gx, gy] = f(u, v); parts.push([gx + gy, draw]); };
    // its fence: along the back, down the right side to the front, and down the left to its cabin; open at its gate
    for (let k = 0; k < 8; k++) { const u0 = 0.04 + k * 0.24; add(u0 + 0.12, 1.96, () => fence(ctx, f, [u0, 1.96], [u0 + 0.24, 1.96])); }
    for (let k = 0; k < 8; k++) { const v0 = 0.04 + k * 0.24; add(1.96, v0 + 0.12, () => fence(ctx, f, [1.96, v0], [1.96, v0 + 0.24])); }
    for (let k = 0; k < 6; k++) { const v0 = 0.52 + k * 0.24; add(0.04, v0 + 0.12, () => fence(ctx, f, [0.04, v0], [0.04, v0 + 0.24])); }
    for (let k = 0; k < 2; k++) { const u0 = 1.48 + k * 0.24; add(u0 + 0.12, 0.04, () => fence(ctx, f, [u0, 0.04], [u0 + 0.24, 0.04])); }
    add(0.28, 0.22, () => { // (its cabin by the gate)
      fbox(ctx, f, 0.08, 0.08, 0.48, 0.36, 11, faceCols(dim('#eef1ee')));
      fbox(ctx, f, 0.06, 0.06, 0.5, 0.38, 1.5, faceCols(dim('#5d6b7a')), 11);
      onFace(ctx, f, side, 0.08, 0.13, 0.31, 4.5, 8.5, lit() ? '#ffd98a' : dim('#7fa6c2'));
      onFace(ctx, f, side, 0.08, 0.35, 0.44, 0, 8, dim('#2e6fbf'));
      if (lit() && side < 2) glow(ctx, ...iso(...f(0.22, 0.04), 7), 18, `rgba(255,214,140,${0.3 * DARK})`);
    });
    COLS.forEach(([u0, u1], i) => ROWS.forEach(([v0, v1], j) => {
      const mid = i === 1 && j === 1;
      const n = stackOf(id, i, j) - (mid && c.load === 'crane' ? 1 : 0); // (the middle stack's top: on the crane, lifted off)
      add((u0 + u1) / 2, (v0 + v1) / 2, () => {
        for (let k = 0; k < n; k++) fcontainer(ctx, f, u0, v0, u1, v1, k * 8, dim(mid && k === 2 ? cargoOf(id, top) : paintOf(id, i, j, k)));
      });
    }));
    for (const v of RAILS) add(ug, v, () => gantryLeg(ctx, f, ug, v, yellow));
    if (c.load !== 'lorry') { // (its spreader on its ropes, and what it's lifting; set down on the lorry, the lorry draws it)
      add(ug, vt, () => {
        const foot = c.z + 8; // (its spreader: on its load's top, or where that would be, empty)
        for (const s of [-1, 1]) wire(ctx, [...f(ug + s * 0.18, vt), GIRDER], [...f(ug + s * 0.18, vt), foot + 1.5], '#3d434e', 0.7);
        fbox(ctx, f, ug - 0.29, vt - 0.03, ug + 0.29, vt + 0.03, 1.5, faceCols(yellow), foot);
        if (c.load === 'crane') fcontainer(ctx, f, ug - 0.28, vt - 0.14, ug + 0.28, vt + 0.14, c.z, dim(cargoOf(id, top)));
      });
    }
    add(1.9, 1.9, () => { // (its floodlight)
      const [gx, gy] = f(1.9, 1.9);
      bar(ctx, [gx, gy, 0], [gx, gy, 60], dim('#8f9aa6'), 1.6);
      const [lx, ly] = iso(gx, gy, 62);
      poly(ctx, [[lx - 6, ly - 3], [lx + 6, ly - 3], [lx + 5, ly + 2], [lx - 5, ly + 2]], dim('#3d434e'));
      if (lit()) { ellipse(ctx, lx, ly, 4.5, 1.6, '#fffbe8'); glow(ctx, lx, ly + 2, 30, `rgba(255,248,220,${0.4 * DARK})`); }
    });
    parts.sort((a, b) => a[0] - b[0]);
    for (const [, draw] of parts) draw();
    // its girder over all of it, out past its front over the lorries' bay; its trolley along it
    fbox(ctx, f, ug - 0.07, -0.44, ug + 0.07, 1.96, 5, faceCols(yellow), GIRDER);
    fbox(ctx, f, ug - 0.12, vt - 0.1, ug + 0.12, vt + 0.1, 5, faceCols(dim('#d9a13b')), GIRDER + 5);
  }]];
}

/** Its ground, flat, before anything stands on it, and the shadow it casts: true if it's one of these. */
function industryFloor(ctx, kind, f) {
  const fade = 1 - DARK * 0.75;
  if (kind === 'watertower') {
    fslab(ctx, f, 0.1, 0.1, 0.9, 0.9, dim('#c4beb1'));
    const [cx, cy] = f(0.5, 0.5);
    castShadow(ctx, cx - 0.3, cy - 0.3, 0.6, 0.6, 50, 0.12 * fade);
    softShadow(ctx, ...iso(cx + 1.1, cy - 0.25), 18, 9, 0.2 * fade); // (its tank's, out on the ground)
    return true;
  }
  if (kind === 'gasholder') {
    fslab(ctx, f, 0.04, 0.04, 1.96, 1.96, dim('#c9c3b5'));
    const [cx, cy] = f(1, 1);
    softShadow(ctx, ...iso(cx + 0.45, cy - 0.1), 58, 28, 0.24 * fade);
    return true;
  }
  if (kind === 'yard') {
    fslab(ctx, f, 0.02, 0, 1.98, 1.98, dim('#cdc8bd'));
    ctx.lineWidth = 1;
    ctx.strokeStyle = `rgba(222,178,40,${0.75 - 0.35 * DARK})`;
    for (const [u0, u1] of COLS) for (const [v0, v1] of ROWS) { // (each stack's bay)
      ctx.beginPath();
      for (const [u, v] of [[u0 - 0.02, v0 - 0.02], [u1 + 0.02, v0 - 0.02], [u1 + 0.02, v1 + 0.02], [u0 - 0.02, v1 + 0.02]]) ctx.lineTo(...iso(...f(u, v)));
      ctx.closePath();
      ctx.stroke();
    }
    ctx.setLineDash([4, 4]);
    fline(ctx, f, [0.1, 0.66, 0], [1.9, 0.66, 0]); // (the lane in front of them)
    ctx.setLineDash([]);
    ctx.strokeStyle = dim('#6d6a64');
    ctx.lineWidth = 1.2;
    for (const v of RAILS) for (const dv of [-0.04, 0.04]) fline(ctx, f, [0.5, v + dv, 0], [1.5, v + dv, 0]); // (the gantry's rails)
    const [a, b] = [f(0.12, 0.9), f(1.88, 1.82)];
    castShadow(ctx, Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), 16, 0.16 * fade);
    if (lit()) glow(ctx, ...iso(...f(1, 1)), 64, `rgba(255,246,215,${0.14 * DARK})`, 0.5); // (its floodlight's pool)
    return true;
  }
  return false;
}

const PARTS = { watertower: waterTower, gasholder, yard };

export { INDUSTRY, PARTS, BANDS, bandOf, atWork, levelFor, gasLevel, GAS, FRAME_H, LIFT, craneAt, YARD_CALLS, NEXT, cargoOf,
  stackOf, REST, HOIST, BED, DROP, PARK, GIRDER, YARD_WAIT, YARD_GAP, yardGap, industryFloor, bar, wire, fence };
