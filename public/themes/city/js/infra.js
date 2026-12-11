// The City's infrastructure, to build (Build, B: build.js keeps it with the rest, in a row of its own):
//   a pylon: a steel lattice tower. Pylons string themselves together with sagging cables: each to the nearest
//   within four squares (diagonals too), and as many more as join each run of them into one line, never a loop (the
//   shortest spans that do: a spanning tree), and into a substation or a nuclear plant within four squares;
//   a wind turbine: its three blades turn while agents work, faster the more there are, and stop when none are;
//   a construction site: a tower crane lifting loads off the pile onto the frame going up, a digger in its pit, the
//   site cabins, hoarding round it all: at work while the agents are, still while they aren't;
//   a substation: transformers in a fenced yard under the gantry its lines come in to, and its control hut;
//   a nuclear plant: two cooling towers steaming, the harder the more agents work, the reactor's dome, its turbine
//   hall, its stack, and the gantry its lines leave from.
// Like the rest, they go on the lawns, anywhere (build.js siteAt). The town's wind is from +y (toward you, on the
// left), so every rotor faces you, three-quarters on, and the steam drifts off to the right, as the smoke does.
import { iso, hash, clamp, ellipse, glow, faceCols, shade, softShadow, castShadow, poly, quadOnY, quadOnX } from '../../../draw.js';
import { box, stroke, lineWidth, ribs } from '../../../fieldguide/ink.js';
import { DARK } from './light.js';
import { dim } from '../../../fieldguide/dim.js';
import { fslab } from './frame.js';
import { drum, smoke, coolingTower } from './works.js';
import { bar, wire, fence } from './industry.js';
import { stamp } from './sprites.js';
import { gapOf, strung as flowStrung } from '../../../townflow/grid.js';

const GROUP = 'Infrastructure';
// each: as build.js's KINDS (what it's called, what it costs, its squares a side), its menu row, and how tall it
// stands (its hit box). None turns: a turbine faces the wind, and the rest work from any side.
const INFRA = {
  pylon: { title: 'Pylon', price: 15, size: 1, group: GROUP, tall: 92 },
  turbine: { title: 'Wind turbine', price: 70, size: 1, group: GROUP, tall: 166 },
  site: { title: 'Construction site', price: 140, size: 2, group: GROUP, tall: 150 },
  substation: { title: 'Substation', price: 180, size: 2, group: GROUP, tall: 56 },
  nuclear: { title: 'Nuclear plant', price: 450, size: 3, group: GROUP, tall: 140 },
};
const GRID = new Set(['pylon', 'substation', 'nuclear', 'turbine']); // (what the cables join: a turbine by a short cable of its own)
const REACH = 4; // (how many squares apart two can be and still be strung together)

const RX = 32 * Math.SQRT2; // (a circle of radius 1 on the ground, on the screen: its half width)
const RY = 16 * Math.SQRT2; // (and its half height)
const lit = () => DARK > 0.3;
const lerp = (a, b, k) => a + (b - a) * k;
const ease = (k) => { const x = clamp(k, 0, 1); return x * x * (3 - 2 * x); };

let AT_WORK = 0; // (how many agents are at work now: build.js hears it each frame)
/** How many agents are at work now (build.js: hear). */
function hearWork(n) { AT_WORK = Math.max(0, n | 0); }

/**
 * Something that eases toward where it's heading each time it's drawn (a rotor's speed, a site's work, a plant's
 * steam), kept by id in map, with when it was last drawn (t: the world's clock, seconds). A new one starts there.
 */
function easeTo(map, id, t, want, tau, init) {
  let s = map.get(id);
  if (!s) { map.set(id, (s = { v: want, t, ...init })); return [s, 0]; }
  const dt = clamp(t - s.t, 0, 1);
  s.t = t;
  s.v += (want - s.v) * (1 - Math.exp(-dt / tau));
  if (!want && Math.abs(s.v) < 0.02) s.v = 0;
  return [s, dt];
}

const darkStep = () => Math.round(DARK * 32); // (the light, in the steps dim() takes it in)
/**
 * Draws what never moves of one (key: which, and anything that changes how it looks) through the sheet of pre-drawn
 * pieces (sprites.js), within bounds [x0, y0, x1, y1] on the screen round map point (gx, gy): drawn once at this zoom
 * and this light, and stamped after that. What moves, and the glows (they'd be cut off at its edges), go over it, live.
 */
function still(ctx, key, [gx, gy], [l, t, r, b], draw) {
  const [x, y] = iso(gx, gy);
  stamp(ctx, `${key}|${darkStep()}`, [x + l, y + t, x + r, y + b], draw);
}

// ---------- the wind turbine ----------

const HUB = 112; // (its hub's height)
const BLADE = 46; // (its blades' length, at their true size)
const TURN = (Math.PI * 2) / 3; // (a third of a turn: it looks the same again)
const ROTOR_STEPS = 48; // (the ways round it's drawn in, a third of a turn: 2.5° apart, too close to see, so each is pre-drawn once)
const SPIN_S = 3.5; // (seconds its rotor takes to get most of the way to its speed, up or down)
/** How fast a turbine's rotor turns with busy agents at work, in radians a second: still with none, faster with more. */
const spinFor = (busy) => (busy > 0 ? 0.9 + 1.9 * (1 - Math.exp(-busy / 3)) : 0);
const SPIN = new Map(); // (each rotor as it turns: id -> { v: its speed, a: its angle, t })
/** Turbine id's rotor at time t (seconds): { a: its angle, v: its speed }, easing toward spinFor(the agents at work). */
function rotorAt(id, t, busy = AT_WORK) {
  if (id === 'ghost') return { a: 0.35, v: spinFor(busy) };
  const [s, dt] = easeTo(SPIN, id, t, spinFor(busy), SPIN_S, { a: ((hash(String(id)) % 997) / 997) * TURN });
  s.a = (s.a + s.v * dt) % TURN;
  return s;
}
/** Whether a turbine drawn lately (by the world's clock t) is still slowing down with no agents at work: keep it smooth. */
function stirring(t) {
  if (AT_WORK > 0) return false;
  for (const s of SPIN.values()) if (s.v > 0 && t - s.t < 2) return true;
  return false;
}

/** A point in a rotor's plane (p across, along the map's x; q up; both at their true size) as an offset on the screen. */
const inRotor = (p, q) => [(p * 32) / RX, (p * 16) / RX - q];
// a blade, out from the hub: how far along it, and across it (its leading edge, round its tip, back down its trailing)
const BLADE_SHAPE = [[3, 2.2], [11, 3.2], [BLADE, 0.7], [BLADE, -0.3], [11, -1.7], [3, -1.7]];
/** Its three blades round the hub at (hx, hy) on the screen, the first at angle a, in col. */
function rotor(ctx, hx, hy, a, col) {
  for (let k = 0; k < 3; k++) {
    const th = a + k * TURN;
    const [c, s] = [Math.cos(th), Math.sin(th)];
    ctx.beginPath();
    BLADE_SHAPE.forEach(([r, w], i) => {
      const [dx, dy] = inRotor(r * c - w * s, r * s + w * c);
      if (i) ctx.lineTo(hx + dx, hy + dy);
      else ctx.moveTo(hx + dx, hy + dy);
    });
    ctx.closePath();
    ctx.fillStyle = shade(col, 0.93 + 0.07 * s);
    ctx.fill();
    stroke(ctx, col, 0.75);
  }
}

/** A wind turbine in its frame f: its tapering tower on its footing, its nacelle, its rotor in front, facing the wind. */
function turbine(ctx, f, side, t, id) {
  return [[0.5, () => {
    const [cx, cy] = f(0.5, 0.5);
    const white = dim('#f2f0ea');
    still(ctx, 'turbine', [cx, cy], [-14, -128, 14, 8], (ctx) => { // (its tower and nacelle: every turbine's alike)
      drum(ctx, cx, cy, 0, 4, 0.17, 0.17, dim('#c9c4b8'), dim('#d6d1c5'));
      drum(ctx, cx, cy, 4, HUB - 4, 0.085, 0.05, white);
      for (const z of [10, 16]) drum(ctx, cx, cy, z, z + 3, 0.083, 0.082, dim('#7fae6a')); // (the green rings at its foot)
      const door = iso(cx + 0.03, cy + 0.083, 4);
      poly(ctx, [[door[0] - 1.6, door[1]], [door[0] + 1.6, door[1] + 0.8], [door[0] + 1.6, door[1] - 6.2], [door[0] - 1.6, door[1] - 7]], dim('#8f9aa6'));
      box(ctx, cx - 0.055, cy - 0.2, 0.11, 0.3, 9, faceCols(white), HUB - 5); // (its nacelle, along the wind)
    });
    const tap = tapOf(id); // (strung to a pylon: its junction box, on the side its cable leaves by, if that's toward you)
    if (tap && tap[0] + tap[1] > cx + cy - 0.05) box(ctx, tap[0] - 0.035, tap[1] - 0.035, 0.07, 0.07, 7, faceCols(dim('#8f9aa6')), TAP_Z - 4);
    const step = Math.round((rotorAt(id, t).a / TURN) * ROTOR_STEPS) % ROTOR_STEPS;
    still(ctx, `rotor|${step}`, [cx, cy + 0.16], [-36, -HUB - 50, 36, -HUB + 50], (ctx) => {
      const [hx, hy] = iso(cx, cy + 0.16, HUB);
      rotor(ctx, hx, hy, (step / ROTOR_STEPS) * TURN, white);
      ellipse(ctx, hx, hy, 3.4, 3.7, white); // (its nose)
      stroke(ctx, white, 0.75);
    });
    if (DARK > 0.2) { // (its light, red after dark, on its nacelle: every turbine's flashes together, as a wind farm's do)
      const [lx, ly] = iso(cx, cy - 0.12, HUB + 5);
      const on = t % 2 < 0.9;
      ellipse(ctx, lx, ly, 1.6, 1.6, on ? '#ff4a3a' : dim('#a33a30'));
      if (on) glow(ctx, lx, ly, 14, `rgba(255,74,58,${0.5 * DARK})`);
    }
  }]];
}

// ---------- the pylons, and the cables strung between them ----------

const ARMS = [[50, 0.42], [66, 0.32]]; // (its cross-arms: how high, and how far out each way)
const WAIST = 62; // (where its legs stop drawing in)
const PEAK = 84; // (its top, where the earth wire runs)
const INSULATOR = 7; // (each conductor hangs this far under its arm, on its string of insulators)
/** A pylon's legs at height z: how far out from its middle each is, each way. */
const legAt = (z) => (z < WAIST ? 0.2 + (0.065 - 0.2) * (z / WAIST) : 0.065 + (0.03 - 0.065) * ((z - WAIST) / (PEAK - WAIST)));
// where a substation and a nuclear plant take their lines in: their gantry's middle (from their corner), the way its
// beam runs, how far out its posts are, and where along it the four conductors come in (each way)
const GANTRY = {
  substation: { at: [1, 1.45], n: [1, 0], half: 0.88, pts: [0.42, 0.16] },
  nuclear: { at: [2.85, 2.0], n: [0, 1], half: 0.45, pts: [0.36, 0.13] },
};
const BEAM = 42; // (a gantry's beam's height)
const ARM_STEP = Math.PI / 32; // (a pylon's arms point one of 64 ways: those in a line alike, so they're pre-drawn once)

let GRID_ITEMS = []; // (the pylons, substations, nuclear plants and turbines, as build.js has them: [{ id, kind, at }])
let NET = null; // (how they're strung, worked out when first asked after a change)
/** What's built that the cables join (build.js, after each change): [[id, { kind, at }]]. */
function adoptGrid(list) {
  GRID_ITEMS = list.filter(([, it]) => GRID.has(it?.kind)).map(([id, it]) => ({ id, kind: it.kind, at: it.at }));
  NET = null;
}
/**
 * One on the grid: its squares, where its lines meet (a pylon's middle, a gantry's), its gantry if it has one, and
 * (tap) whether it's a turbine, which joins by a cable of its own to a pylon and is never a part of the line.
 */
function nodeOf({ id, kind, at }) {
  const n = INFRA[kind]?.size || 1;
  const g = GANTRY[kind] || null;
  return { id, kind, box: [at[0], at[1], at[0] + n, at[1] + n], c: g ? [at[0] + g.at[0], at[1] + g.at[1]] : [at[0] + 0.5, at[1] + 0.5], g, tap: kind === 'turbine' };
}
/** Which are strung together (Town flow's: the shortest spans within REACH squares joining each run into one line). */
const strung = (nodes) => flowStrung(nodes, REACH);
/**
 * The grid of items ([{ id, kind, at }]): its nodes, which are strung together (links, and each node's neighbours,
 * near), each pylon's arms square across its line (a corner's halfway round it), each span's wires, and the pieces
 * the world draws them in (pieces: [{ d, draw }]).
 */
function netOf(items) {
  const nodes = items.map(nodeOf);
  const links = strung(nodes);
  const near = nodes.map(() => []);
  for (const [i, j] of links) { near[i].push(j); near[j].push(i); }
  nodes.forEach((N, i) => {
    if (N.g) { N.n = N.g.n; return; }
    if (N.tap) { N.n = [1, 0]; return; }
    const main = near[i].filter((j) => !nodes[j].tap); // (its arms go by the line; by a turbine's cable only on a pylon with nothing else)
    const dirs = (main.length ? main : near[i]).map((j) => Math.atan2(nodes[j].c[1] - N.c[1], nodes[j].c[0] - N.c[0]));
    const [C, S] = dirs.reduce(([c, s], a) => [c + Math.cos(2 * a), s + Math.sin(2 * a)], [0, 0]);
    const line = !dirs.length ? 0 : C * C + S * S > 1e-6 ? Math.atan2(S, C) / 2 // (its arms then point along the corner's inside: halfway between its two)
      : Math.atan2(dirs.reduce((s, a) => s + Math.sin(a), 0), dirs.reduce((c, a) => c + Math.cos(a), 0)) - Math.PI / 2; // (a square corner: the same)
    N.arm = Math.round((line + Math.PI / 2) / ARM_STEP) * ARM_STEP;
    N.n = [Math.cos(N.arm), Math.sin(N.arm)];
  });
  const spans = links.map(([i, j]) => spanOf(nodes[i], nodes[j]));
  const pieces = spans.flatMap((s) => s.depth.map((d, j) => ({ d, draw: (ctx) => { drawPiece(ctx, s, j); return null; } })));
  return { nodes, links, near, spans, pieces, byId: new Map(nodes.map((N, i) => [N.id, i])) };
}
/** The grid as built now. */
const grid = () => (NET ||= netOf(GRID_ITEMS));

/**
 * Where node N's five wires hang, with its left arm (or gantry end) toward s·n: its two lower conductors, its two
 * upper ones, and its earth wire, each [gx, gy, z].
 */
function hangs(N, s) {
  const [nx, ny] = N.n;
  const at = (k, z) => [N.c[0] + nx * k * s, N.c[1] + ny * k * s, z];
  if (N.g) { const [o, i] = N.g.pts; return [at(o, BEAM - 6), at(-o, BEAM - 6), at(i, BEAM - 6), at(-i, BEAM - 6), at(0, BEAM + 5)]; }
  const [[z0, L0], [z1, L1]] = ARMS;
  return [at(L0, z0 - INSULATOR), at(-L0, z0 - INSULATOR), at(L1, z1 - INSULATOR), at(-L1, z1 - INSULATOR), at(0, PEAK)];
}
/** How far a span L squares long sags in its middle (pixels). */
const sagOf = (L) => 2.5 + 2.2 * L;
const TAP_Z = 10; // (where a turbine's cable leaves it: the junction box on its tower, over its door)
const TAP_R = 0.1; // (and how far out from the tower's middle that is)
/**
 * Where a turbine's cable runs, T to pylon P (L squares apart): from the junction box on T's tower, on the side toward
 * P, to the nearer of P's two lower conductors. [[T's end], [P's end]], each [gx, gy, z].
 */
function tapEnds(T, P, L) {
  const u = [(P.c[0] - T.c[0]) / L, (P.c[1] - T.c[1]) / L];
  const off = (p) => Math.hypot(p[0] - T.c[0], p[1] - T.c[1]);
  const [l, r] = hangs(P, 1);
  return [[[T.c[0] + u[0] * TAP_R, T.c[1] + u[1] * TAP_R, TAP_Z]], [off(l) <= off(r) ? l : r]];
}
/**
 * The span from A to B: its five wires, each from the same place on each (left to left, as you look along it), sagging
 * between, as points on the screen; drawn in pieces, each at its own depth (so a car or a house under it, or a tower
 * beside it, comes before or after the right part of it). A turbine's (tap) is the one cable, sagging half as much.
 */
function spanOf(A, B) {
  const d = [B.c[0] - A.c[0], B.c[1] - A.c[1]];
  const L = Math.hypot(d[0], d[1]);
  const left = [-d[1], d[0]];
  const sideOf = (N) => Math.sign(N.n[0] * left[0] + N.n[1] * left[1]) || 1;
  const tap = A.tap || B.tap;
  const [pa, pb] = !tap ? [hangs(A, sideOf(A)), hangs(B, sideOf(B))] : A.tap ? tapEnds(A, B, L) : tapEnds(B, A, L).reverse();
  const P = Math.max(1, Math.ceil(L));
  const K = P * 3;
  const sag = sagOf(L) * (tap ? 0.5 : 1);
  const wires = pa.map((p, w) => {
    const q = pb[w];
    return Array.from({ length: K + 1 }, (_, i) => { const k = i / K; return iso(lerp(p[0], q[0], k), lerp(p[1], q[1], k), lerp(p[2], q[2], k) - sag * 4 * k * (1 - k)); });
  });
  const depth = Array.from({ length: P }, (_, j) => lerp(A.c[0] + A.c[1], B.c[0] + B.c[1], (j + 0.5) / P));
  return { a: A.id, b: B.id, len: L, sag, ends: [pa, pb], wires, depth, tap: A.tap ? A.id : B.tap ? B.id : null }; // (tap: the turbine's, if it's one's cable)
}
/** Piece j of span s: its stretch of each of its wires. */
function drawPiece(ctx, s, j) {
  ctx.beginPath();
  for (const pts of s.wires) {
    ctx.moveTo(pts[j * 3][0], pts[j * 3][1]);
    for (let i = j * 3 + 1; i <= j * 3 + 3; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  }
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = lineWidth(0.85);
  ctx.strokeStyle = dim('#4a515c');
  ctx.stroke();
}
/** The cables, in their pieces, for the world to draw in among the rest (build.js builtItems). */
const cablePieces = () => grid().pieces;
/** What node id is strung to: [{ id, kind }]. */
function linksOf(id) {
  const net = grid();
  const i = net.byId.get(id);
  return i == null ? [] : net.near[i].map((j) => ({ id: net.nodes[j].id, kind: net.nodes[j].kind }));
}

// while one's being put up (or moved): how it would be strung, its arms that way, its spans drawn with it
let GHOST = null;
let GHOST_NET = null;
/** The grid as it would be with kind put up at spot (or moved there: except, its id), for its ghost. */
function ghostGrid(kind, spot, except = null) {
  if (!GRID.has(kind) || !spot) { GHOST = GHOST_NET = null; return null; }
  const net = netOf([...GRID_ITEMS.filter((g) => g.id !== except), { id: 'ghost', kind, at: spot }]);
  GHOST = net.nodes[net.byId.get('ghost')];
  GHOST_NET = net;
  return net;
}
/** Its spans, as they'd be (drawn with its ghost, faint, by build.js drawGhost). */
function drawGhostGrid(ctx, kind, spot, except) {
  const net = ghostGrid(kind, spot, except);
  if (!net) return;
  for (const s of net.spans) if (s.a === 'ghost' || s.b === 'ghost') for (let j = 0; j < s.depth.length; j++) drawPiece(ctx, s, j);
}
/** Where turbine id's cable leaves it ([gx, gy, z]: its junction box), if it's strung to a pylon; else null. */
function tapOf(id) {
  const net = id === 'ghost' ? GHOST_NET : grid();
  const s = net?.spans.find((S) => S.tap === id);
  return s ? s.ends[s.a === id ? 0 : 1][0] : null;
}
/** Which way pylon id's arms point (radians, on the map). */
function armOf(id) {
  if (id === 'ghost') return GHOST?.arm ?? Math.PI / 2;
  const net = grid();
  const i = net.byId.get(id);
  return i == null ? Math.PI / 2 : net.nodes[i].arm;
}

/** A pylon standing at (cx, cy), its arms along angle a: its four legs drawing in to its waist, braced, its arms, its insulators. */
function drawPylon(ctx, cx, cy, a) {
  const [c, s] = [Math.cos(a), Math.sin(a)];
  const at = (u, v, z) => iso(cx + u * c - v * s, cy + u * s + v * c, z);
  const steel = dim('#8d97a3');
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  const levels = [0, 13, 26, 38, ARMS[0][0], WAIST, ARMS[1][0], 75, PEAK];
  const leg = (k, z) => at(corners[k][0] * legAt(z), corners[k][1] * legAt(z), z);
  const seg = (p, q) => { ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); };
  ctx.beginPath(); // (its bracing: a tie round each level, crossed on each face between)
  for (let i = 0; i < levels.length - 1; i++) {
    const [z0, z1] = [levels[i], levels[i + 1]];
    for (let k = 0; k < 4; k++) {
      const n = (k + 1) % 4;
      seg(leg(k, z1), leg(n, z1));
      seg(leg(k, z0), leg(n, z1));
      seg(leg(n, z0), leg(k, z1));
    }
  }
  for (const [z, L] of ARMS) { // (its arms, each a truss out both ways from its sides)
    for (const sg of [-1, 1]) {
      const w = legAt(z);
      const tip = at(sg * L, 0, z);
      const top = at(sg * L, 0, z + 1.5);
      seg(at(sg * w, -w, z), tip);
      seg(at(sg * w, w, z), tip);
      seg(at(sg * w, -w, z + 6), top);
      seg(at(sg * w, w, z + 6), top);
    }
  }
  seg(at(0, 0, PEAK + 3), leg(0, PEAK)); // (its peak, for the earth wire)
  seg(at(0, 0, PEAK + 3), leg(2, PEAK));
  ctx.lineCap = 'round';
  ctx.lineWidth = lineWidth(0.6);
  ctx.strokeStyle = steel;
  ctx.stroke();
  ctx.beginPath(); // (its legs, heavier)
  for (let k = 0; k < 4; k++) { const p = leg(k, 0); ctx.moveTo(p[0], p[1]); for (const z of levels) { const q = leg(k, z); ctx.lineTo(q[0], q[1]); } }
  ctx.lineWidth = lineWidth(1.25);
  ctx.strokeStyle = shade(steel, 0.8);
  ctx.stroke();
  ctx.beginPath(); // (its insulator strings, under each arm's tip)
  for (const [z, L] of ARMS) for (const sg of [-1, 1]) seg(at(sg * L, 0, z), at(sg * L, 0, z - INSULATOR));
  ctx.lineWidth = lineWidth(1.9);
  ctx.strokeStyle = dim('#5f8596');
  ctx.stroke();
}
/** A pylon in its frame f, its arms as it's strung (armOf). */
function pylon(ctx, f, side, t, id) {
  return [[0.5, () => {
    const [cx, cy] = f(0.5, 0.5);
    const a = armOf(id);
    still(ctx, `pylon|${Math.round(a / ARM_STEP)}`, [cx, cy], [-24, -94, 24, 10], (ctx) => drawPylon(ctx, cx, cy, a));
  }]];
}

/** A gantry with its middle at map point [mx, my], its beam along n: its two lattice posts, its beam, its insulators. */
function drawGantry(ctx, [mx, my], g) {
  const [nx, ny] = g.n;
  const at = (k, z, o = 0) => iso(mx + nx * k - ny * o, my + ny * k + nx * o, z);
  const steel = dim('#8d97a3');
  const seg = (p, q) => { ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); };
  ctx.beginPath();
  for (const k of [-g.half, g.half]) { // (each post: two legs, laced, up to over the beam)
    for (const o of [-0.05, 0.05]) seg(at(k, 0, o), at(k, BEAM + 6, o));
    for (let z = 0; z < BEAM; z += 7) { seg(at(k, z, -0.05), at(k, z + 7, 0.05)); seg(at(k, z + 7, -0.05), at(k, z + 7, 0.05)); }
  }
  seg(at(-g.half, BEAM), at(g.half, BEAM));
  seg(at(-g.half, BEAM + 4), at(g.half, BEAM + 4));
  for (let k = -g.half; k < g.half - 0.05; k += 0.15) seg(at(k, BEAM), at(k + 0.15, BEAM + 4));
  seg(at(0, BEAM + 4), at(0, BEAM + 5));
  ctx.lineCap = 'round';
  ctx.lineWidth = lineWidth(1.05);
  ctx.strokeStyle = steel;
  ctx.stroke();
  ctx.beginPath();
  for (const p of g.pts) for (const sg of [-1, 1]) seg(at(sg * p, BEAM), at(sg * p, BEAM - 6));
  ctx.lineWidth = lineWidth(1.9);
  ctx.strokeStyle = dim('#5f8596');
  ctx.stroke();
}

// ---------- the substation ----------

/** A transformer over [x0, x1] × [y0, y1]: its tank, its cooling fins, its three bushings up top. Returns their tops. */
function transformer(ctx, x0, y0, x1, y1) {
  const body = faceCols(dim('#7d8a82'));
  box(ctx, x0, y0, x1 - x0, y1 - y0, 14, body);
  ribs(ctx, 'y', y1, x0 + 0.04, x1 - 0.04, 2, 12, body.left, 0.045);
  ribs(ctx, 'x', x1, y0 + 0.04, y1 - 0.04, 2, 12, body.right, 0.045);
  box(ctx, x0 + 0.05, y0 + 0.04, x1 - x0 - 0.1, 0.09, 5, faceCols(dim('#8c978f')), 18); // (its conservator, on its stand)
  const tops = [];
  for (let i = 0; i < 3; i++) {
    const bx = lerp(x0 + 0.1, x1 - 0.1, i / 2);
    const by = (y0 + y1) / 2 + 0.06;
    drum(ctx, bx, by, 14, 25, 0.03, 0.02, dim('#9b5d3e'));
    for (const z of [17, 20, 23]) { const [px, py] = iso(bx, by, z); ellipse(ctx, px, py, 2.4, 1.2, dim('#b06a47')); }
    tops.push([bx, by, 25]);
  }
  return tops;
}
/** A substation in its frame f: its fence, its two transformers, the gantry the lines come in to, its control hut. */
function substation(ctx, f, side, t, id) {
  return [[1, () => {
    const [x0, y0] = f(0, 2);
    still(ctx, 'substation', [x0, y0], [-68, -44, 68, 68], (ctx) => substationBody(ctx, x0, y0));
    if (lit()) { // (its hut's window, and its floodlight's pool)
      glow(ctx, ...iso(x0 + 1.51, y0 + 1.95, 7), 16, `rgba(255,214,140,${0.3 * DARK})`);
      const [px, py] = iso(x0 + 0.12, y0 + 0.12, 35);
      glow(ctx, px + 8, py + 10, 30, `rgba(255,248,220,${0.3 * DARK})`);
    }
  }]];
}
/** A substation's still parts, from its corner (x0, y0) on the map, nearest you last. */
function substationBody(ctx, x0, y0) {
  {
    const g = (u, v) => [x0 + u, y0 + v]; // (on the map, from its corner)
    const parts = [];
    const add = (u, v, draw) => parts.push([u + v, draw]);
    for (let k = 0; k < 8; k++) { const a = 0.04 + k * 0.24; add(a + 0.12, 0.04, () => fence(ctx, g, [a, 0.04], [a + 0.24, 0.04])); add(0.04, a + 0.12, () => fence(ctx, g, [0.04, a], [0.04, a + 0.24])); }
    for (let k = 0; k < 8; k++) { const a = 0.04 + k * 0.24; add(1.96, a + 0.12, () => fence(ctx, g, [1.96, a], [1.96, a + 0.24])); }
    for (const k of [0, 1, 4, 5, 6, 7]) { const a = 0.04 + k * 0.24; add(a + 0.12, 1.96, () => fence(ctx, g, [a, 1.96], [a + 0.24, 1.96])); } // (its gate between)
    const tops = [];
    add(0.55, 0.8, () => tops.push(...transformer(ctx, x0 + 0.3, y0 + 0.55, x0 + 0.8, y0 + 1.05)));
    add(1.45, 0.8, () => tops.push(...transformer(ctx, x0 + 1.2, y0 + 0.55, x0 + 1.7, y0 + 1.05)));
    const G = GANTRY.substation;
    add(1, 1.45, () => {
      drawGantry(ctx, g(...G.at), G);
      ctx.beginPath(); // (the droppers, from where the lines come in down to the transformers)
      const ends = [-G.pts[0], -G.pts[1], G.pts[1], G.pts[0]].map((k) => iso(x0 + G.at[0] + k, y0 + G.at[1], BEAM - 6));
      const to = [tops[0], tops[2], tops[3], tops[5]].filter(Boolean).map((p) => iso(...p));
      ends.forEach((e, i) => { if (!to[i]) return; ctx.moveTo(e[0], e[1]); ctx.quadraticCurveTo((e[0] + to[i][0]) / 2, (e[1] + to[i][1]) / 2 + 3, to[i][0], to[i][1]); });
      ctx.lineWidth = lineWidth(0.6);
      ctx.strokeStyle = dim('#4f5661');
      ctx.stroke();
    });
    add(1.62, 1.76, () => { // (its control hut, in the front corner)
      const [hx, hy, hw, hd, H] = [x0 + 1.35, y0 + 1.6, 0.55, 0.3, 13];
      box(ctx, hx, hy, hw, hd, H, faceCols(dim('#b5654a')));
      box(ctx, hx - 0.02, hy - 0.02, hw + 0.04, hd + 0.04, 1.6, faceCols(dim('#6b6f78')), H);
      const win = lit() ? '#ffd98a' : dim('#7fa6c2');
      quadOnY(ctx, hy + hd, hx + 0.08, hx + 0.24, 5, 10, win);
      quadOnY(ctx, hy + hd, hx + 0.34, hx + 0.46, 0, 9, dim('#4a3a2c'));
      quadOnX(ctx, hx + hw, hy + 0.08, hy + 0.22, 5, 10, win);
    });
    add(0.45, 1.97, () => { // (the danger sign on its fence)
      const [sx, sy] = iso(x0 + 0.45, y0 + 1.97, 6);
      poly(ctx, [[sx, sy - 4], [sx + 3.5, sy + 2], [sx - 3.5, sy + 2]], dim('#f6c343'));
      stroke(ctx, '#f6c343', 0.6);
    });
    add(0.12, 0.12, () => { // (its floodlight, in the back corner)
      const [lx, ly] = [x0 + 0.12, y0 + 0.12];
      bar(ctx, [lx, ly, 0], [lx, ly, 34], dim('#8f9aa6'), 1.4);
      const [px, py] = iso(lx, ly, 35);
      poly(ctx, [[px - 4, py - 2], [px + 4, py - 2], [px + 3, py + 1.5], [px - 3, py + 1.5]], dim('#3d434e'));
      if (lit()) ellipse(ctx, px, py, 3, 1.2, '#fffbe8');
    });
    parts.sort((a, b) => a[0] - b[0]);
    for (const [, draw] of parts) draw();
  }
}

// ---------- the construction site ----------

const WORK = new Map(); // (each site at work: id -> { v: how hard at it, 0 to 1; p: how far it's got, in loads lifted; t })
const LIFT_S = 16; // (seconds its crane takes over a load, at full work)
/** Site id at time t: { v: how hard at it (easing to 1 while agents work, 0 while none do), p: loads lifted so far }. */
function workAt(id, t, busy = AT_WORK) {
  if (id === 'ghost') return { v: busy > 0 ? 1 : 0, p: 0.3 };
  const [s, dt] = easeTo(WORK, id, t, busy > 0 ? 1 : 0, 1.2, { p: (hash(String(id)) % 100) / 100 });
  s.p += (dt * s.v) / LIFT_S;
  return s;
}
const JIB = 112; // (the crane's jib's height)
const HIGH = 80; // (its hook, hoisted)
const PILE_Z = 10; // (its hook, on a load on the pile)
const DROP_Z = 50; // (its hook, a load set on the frame's top: its slab at 42)
/**
 * Where a site's crane is k of the way through a load (0 to 1): s, how far it's slewed from over the pile (0) to over
 * the frame (1); z, its hook's height; load, whether a load's on its hook. It comes down on the pile, hoists the load,
 * slews over, sets it on the frame, hoists and slews back.
 */
function liftAt(k) {
  if (k < 0.12) return { s: 0, z: lerp(HIGH, PILE_Z, ease(k / 0.12)), load: false };
  if (k < 0.25) return { s: 0, z: lerp(PILE_Z, HIGH, ease((k - 0.12) / 0.13)), load: true };
  if (k < 0.5) return { s: ease((k - 0.25) / 0.25), z: HIGH, load: true };
  if (k < 0.62) return { s: 1, z: lerp(HIGH, DROP_Z, ease((k - 0.5) / 0.12)), load: true };
  if (k < 0.72) return { s: 1, z: lerp(DROP_Z, HIGH, ease((k - 0.62) / 0.1)), load: false };
  if (k < 0.95) return { s: 1 - ease((k - 0.72) / 0.23), z: HIGH, load: false };
  return { s: 0, z: HIGH, load: false };
}
/** Its digger's boom and arm, q of the way through a dig: [boom's angle up, arm's angle from it], in radians. */
const digAt = (q) => [0.3 + 0.55 * (0.5 - 0.5 * Math.cos(q * Math.PI * 2)), -1.3 + 0.8 * (0.5 - 0.5 * Math.cos(q * Math.PI * 2 - 0.7))];
// where things stand on it, from its corner on the map: the crane's mast in the middle, the pile to its left on the
// screen and the frame going up to its right (so its jib swings across the view, not end on to you), the digger and
// its pit in front, the cabins at the back
const MAST = [0.75, 0.75];
const PILE = [0.38, 1.42];
const FRAME = [1.1, 0.12, 1.85, 0.82];
const PIT = [1.05, 1.3, 1.8, 1.85];
const DIGGER = [1.45, 1.02];
const LOADS = ['#a5503a', '#9aa1ab', '#b5654a']; // (steel, a skip of concrete, a pallet of bricks)
const DIG_STEPS = 32; // (the poses its digger's drawn in through a dig, each pre-drawn once)

/** The frame going up over [x0, x1] × [y0, y1]: its lift core, three storeys of columns and slabs, its scaffold, rebar on top. */
function frameRising(ctx, x0, y0, x1, y1) {
  const conc = faceCols(dim('#d9d5cb'));
  box(ctx, x0 + 0.08, y0 + 0.08, 0.24, 0.24, 52, faceCols(dim('#c9c4b8'))); // (its lift core, ahead of the rest)
  const cols = [];
  for (const u of [0.03, 0.5, 0.97]) for (const v of [0.03, 0.5, 0.97]) cols.push([lerp(x0, x1, u), lerp(y0, y1, v)]);
  for (const z of [0, 14, 28]) {
    for (const [cx, cy] of cols) if (!(cx < x0 + 0.35 && cy < y0 + 0.35)) box(ctx, cx - 0.03, cy - 0.03, 0.06, 0.06, 12, conc, z);
    box(ctx, x0, y0, x1 - x0, y1 - y0, 2, conc, z + 12);
  }
  ctx.beginPath(); // (its rebar, up from the columns on top)
  for (const [cx, cy] of cols) { const [px, py] = iso(cx, cy, 42); ctx.moveTo(px - 1, py); ctx.lineTo(px - 1, py - 5); ctx.moveTo(px + 1, py); ctx.lineTo(px + 1, py - 5); }
  ctx.lineWidth = lineWidth(0.6);
  ctx.strokeStyle = dim('#8a5a3a');
  ctx.stroke();
  ctx.beginPath(); // (its scaffold, up its two faces toward you: standards and ledgers)
  for (let k = 0; k <= 4; k++) {
    const [ax, ay] = iso(lerp(x0, x1, k / 4), y1 + 0.06, 0);
    const [bx, by] = iso(x1 + 0.06, lerp(y0, y1, k / 4), 0);
    ctx.moveTo(ax, ay); ctx.lineTo(ax, ay - 44);
    ctx.moveTo(bx, by); ctx.lineTo(bx, by - 44);
  }
  for (const z of [7, 14, 21, 28, 35, 42]) {
    for (const [p, q] of [[iso(x0, y1 + 0.06, z), iso(x1 + 0.06, y1 + 0.06, z)], [iso(x1 + 0.06, y1 + 0.06, z), iso(x1 + 0.06, y0, z)]]) { ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); }
  }
  ctx.lineWidth = lineWidth(0.55);
  ctx.strokeStyle = dim('#9aa1ab');
  ctx.stroke();
}
/** A load on the crane (n: which: steel, a skip, bricks), its foot at z, under map point (gx, gy). */
function drawLoad(ctx, gx, gy, z, n) {
  const col = dim(LOADS[n % LOADS.length]);
  if (n % 3 === 0) box(ctx, gx - 0.17, gy - 0.05, 0.34, 0.1, 4, faceCols(col), z); // (a bundle of beams)
  else box(ctx, gx - 0.1, gy - 0.1, 0.2, 0.2, 5, faceCols(col), z);
}
/** A tower crane's mast at map point m, up to its jib, laced. */
function drawMast(ctx, [mx, my]) {
  const yellow = dim('#f2b705');
  const w = 0.07;
  const seg = (p, q) => { ctx.moveTo(...iso(...p)); ctx.lineTo(...iso(...q)); };
  ctx.beginPath();
  for (const [dx, dy] of [[-w, -w], [w, -w], [w, w], [-w, w]]) seg([mx + dx, my + dy, 0], [mx + dx, my + dy, JIB - 4]);
  for (let z = 0; z < JIB - 8; z += 8) { seg([mx - w, my + w, z], [mx + w, my + w, z + 8]); seg([mx + w, my - w, z], [mx + w, my + w, z + 8]); }
  ctx.lineWidth = lineWidth(1.05);
  ctx.strokeStyle = yellow;
  ctx.stroke();
  box(ctx, mx - w - 0.02, my - w - 0.02, 2 * w + 0.04, 2 * w + 0.04, 3, faceCols(dim('#8f9aa6'))); // (its footing)
}
/**
 * Its crane's top over map point m, slewed to angle a: its jib out to the front and counter-jib behind with its
 * weights, its apex and ties, its cab; its trolley r out along the jib, the hook down to z, and a load on it (n).
 */
function drawJib(ctx, [mx, my], a, r, z, load, n, t) {
  const yellow = dim('#f2b705');
  const [dx, dy] = [Math.cos(a), Math.sin(a)];
  const P = (k, h) => [mx + dx * k, my + dy * k, h];
  const seg = (p, q) => { ctx.moveTo(...iso(...p)); ctx.lineTo(...iso(...q)); };
  const [front, back] = [1.45, 0.5];
  box(ctx, mx - 0.09, my - 0.09, 0.18, 0.18, 4, faceCols(yellow), JIB - 4); // (its slewing deck)
  if (load) drawLoad(ctx, mx + dx * r, my + dy * r, z - 8, n);
  wire(ctx, P(r, JIB - 1), P(r, z), '#3d434e', 0.7);
  box(ctx, mx + dx * r - 0.03, my + dy * r - 0.03, 0.06, 0.06, 3, faceCols(dim('#d9a13b')), z - 3); // (its hook's block)
  ctx.lineCap = 'round';
  ctx.strokeStyle = yellow;
  ctx.beginPath(); // (its lacing, and the ties down from its apex)
  for (let k = -back; k < front - 0.1; k += 0.14) seg(P(k, JIB), P(k + 0.14, JIB + 4 - (2.5 * (k + 0.14 + back)) / (front + back)));
  seg(P(0, JIB + 18), P(front * 0.7, JIB + 2.3));
  seg(P(0, JIB + 18), P(-back, JIB + 4));
  ctx.lineWidth = lineWidth(0.75);
  ctx.stroke();
  ctx.beginPath(); // (its chords, and its apex)
  seg(P(-back, JIB), P(front, JIB));
  seg(P(-back, JIB + 4), P(front, JIB + 1.5));
  seg(P(0.05, JIB), P(0, JIB + 18));
  seg(P(-0.05, JIB), P(0, JIB + 18));
  ctx.lineWidth = lineWidth(1.7);
  ctx.stroke();
  const [wx, wy] = P(-back + 0.08, 0);
  box(ctx, wx - 0.06, wy - 0.06, 0.12, 0.12, 7, faceCols(dim('#a9a59b')), JIB - 6); // (its counterweights)
  box(ctx, mx + dx * 0.12 - 0.05, my + dy * 0.12 - 0.05, 0.1, 0.1, 6, faceCols(yellow), JIB - 7); // (its cab)
  box(ctx, mx + dx * r - 0.04, my + dy * r - 0.04, 0.08, 0.08, 2, faceCols(dim('#5d6470')), JIB - 2); // (its trolley)
  if (DARK > 0.2) { // (its lights: the jib's tip and the apex, red)
    for (const p of [P(front, JIB + 2), P(0, JIB + 19)]) {
      const [lx, ly] = iso(...p);
      const on = Math.sin(t * 2.4 + p[0]) > -0.3;
      ellipse(ctx, lx, ly, 1.5, 1.5, on ? '#ff4a3a' : dim('#a33a30'));
      if (on) glow(ctx, lx, ly, 12, `rgba(255,74,58,${0.5 * DARK})`);
    }
  }
}
/**
 * A digger's arm, at map point (gx, gy) facing +y, its boom and arm at angles [b, g]: [its boom's pivot, its elbow, its
 * bucket's tip], each [gx, gy, z] (its boom's a third of a square long, its arm a little less; a square's 45 pixels).
 */
function diggerArm(gx, gy, [b, g]) {
  const pv = [gx + 0.06, gy + 0.13, 9];
  const el = [pv[0], pv[1] + 0.38 * Math.cos(b), pv[2] + 17 * Math.sin(b)];
  return [pv, el, [el[0], el[1] + 0.3 * Math.cos(g), el[2] + 13.5 * Math.sin(g)]];
}
/**
 * Where a site's crane's trolley is, s of the way slewed from over the pile (0) to over the frame (1): [its angle,
 * how far out along its jib], from its mast; and the map point under it (from the site's corner).
 */
function slewAt(s) {
  const pile = [PILE[0] + 0.1 - MAST[0], PILE[1] + 0.04 - MAST[1]];
  const top = [(FRAME[0] + FRAME[2]) / 2 - MAST[0], (FRAME[1] + FRAME[3]) / 2 - MAST[1]];
  const a0 = Math.atan2(pile[1], pile[0]);
  let da = Math.atan2(top[1], top[0]) - a0;
  da -= Math.round(da / (Math.PI * 2)) * Math.PI * 2;
  const [a, r] = [a0 + da * s, lerp(Math.hypot(...pile), Math.hypot(...top), s)];
  return { a, r, under: [MAST[0] + Math.cos(a) * r, MAST[1] + Math.sin(a) * r] };
}
/** A digger at map point (gx, gy), facing +y, its boom and arm at angles [b, g] and dirt in its bucket (full). */
function drawDigger(ctx, gx, gy, [b, g], full) {
  const yellow = dim('#f2b705');
  box(ctx, gx - 0.17, gy - 0.19, 0.34, 0.38, 4, faceCols(dim('#3d434e'))); // (its tracks)
  box(ctx, gx - 0.14, gy - 0.17, 0.28, 0.32, 7, faceCols(yellow), 4);
  box(ctx, gx - 0.14, gy - 0.17, 0.28, 0.07, 5, faceCols(dim('#5d6470')), 11); // (its counterweight, at its back)
  box(ctx, gx - 0.14, gy + 0.01, 0.14, 0.14, 8, faceCols(yellow), 11); // (its cab)
  quadOnY(ctx, gy + 0.15, gx - 0.12, gx - 0.02, 13, 18, lit() ? '#ffd98a' : dim('#7fa6c2'));
  const [pv, el, tip] = diggerArm(gx, gy, [b, g]);
  bar(ctx, pv, el, yellow, 2.6);
  bar(ctx, el, tip, yellow, 2);
  // its bucket, in the plane of its arm (p along, q across, at their true size: a square's 45 of them), curled
  // back as it fills and open as it empties
  const curl = g + 1.9 + 0.6 * full;
  const [c, sn] = [Math.cos(curl), Math.sin(curl)];
  const pt = (p, q) => iso(tip[0], tip[1] + (p * c - q * sn) / 45, tip[2] + p * sn + q * c);
  poly(ctx, [iso(...tip), pt(4.5, 0), pt(4.5, 3.5), pt(1, 4.5)], dim('#4a5260'));
  if (full > 0.5) ellipse(ctx, ...pt(3, 4), 3, 1.6, dim('#8f6f4c'));
}
/**
 * A construction site in its frame f: its hoarding round it, its gate at the front; the frame going up at the back, a
 * digger in its pit, the materials' pile, two site cabins in the front corner; its tower crane over all of it. At work
 * (its crane lifting, its digger digging) while agents are; still where it stopped while none are.
 */
function site(ctx, f, side, t, id) {
  return [[1, () => {
    const [x0, y0] = f(0, 2);
    const w = workAt(id, t);
    const n = Math.floor(w.p);
    const L = liftAt(w.p - n);
    still(ctx, 'site-back', [x0, y0], [-68, -94, 68, 68], (ctx) => siteBack(ctx, x0, y0));
    drawLoad(ctx, x0 + PILE[0] - 0.08, y0 + PILE[1] - 0.06, 2, n + 1); // (the pile: what its crane's to lift next)
    if (!L.load || L.s > 0) drawLoad(ctx, x0 + PILE[0] + 0.1, y0 + PILE[1] + 0.04, 2, n); // (the next, till it's lifted)
    const q = Math.round(((w.p * 3) % 1) * DIG_STEPS) % DIG_STEPS; // (how far through a dig: three to a load)
    const [dx, dy] = [x0 + DIGGER[0], y0 + DIGGER[1]];
    still(ctx, `digger|${q}`, [dx, dy], [-40, -46, 22, 28], (ctx) => drawDigger(ctx, dx, dy, digAt(q / DIG_STEPS), q > 0.4 * DIG_STEPS && q < 0.9 * DIG_STEPS ? 1 : 0));
    still(ctx, 'site-front', [x0, y0], [-68, 0, 68, 68], (ctx) => siteFront(ctx, x0, y0));
    // its crane's top, over everything: slewed from over the pile to over the frame as far as it's got
    const { a, r } = slewAt(L.s);
    drawJib(ctx, [x0 + MAST[0], y0 + MAST[1]], a, r, L.z, L.load, n, t);
    if (lit()) {
      glow(ctx, ...iso(x0 + 0.38, y0 + 0.45, 8), 22, `rgba(255,214,140,${0.3 * DARK})`); // (its cabins' windows)
      glow(ctx, ...iso(x0 + 1, y0 + 1), 60, `rgba(255,246,215,${0.12 * DARK})`, 0.5);
    }
  }]];
}
/** A site's hoarding, from its corner on the map. */
function hoarding(ctx, x0, y0, x, y, wd, d) {
  box(ctx, x0 + x, y0 + y, wd, d, 8, faceCols(dim('#eeeae0')));
  box(ctx, x0 + x, y0 + y, wd, d, 1.6, faceCols(dim('#f08a24')), 6.4);
}
/** The front of a site from its corner (x0, y0) on the map, in front of its digger: its hoarding along the faces toward you, its cones. */
function siteFront(ctx, x0, y0) {
  hoarding(ctx, x0, y0, 0.02, 1.94, 0.62, 0.04);
  hoarding(ctx, x0, y0, 1.94, 0.06, 0.04, 1.9);
  for (const u of [0.7, 1.0]) { // (the cones at its gate)
    const [px, py] = iso(x0 + u, y0 + 1.86);
    poly(ctx, [[px - 2.6, py], [px + 2.6, py], [px, py - 7]], dim('#f26b1d', 0.7));
    poly(ctx, [[px - 1.7, py - 2.6], [px + 1.7, py - 2.6], [px + 1.1, py - 4.2], [px - 1.1, py - 4.2]], dim('#ffffff', 0.7));
  }
  hoarding(ctx, x0, y0, 1.06, 1.94, 0.88, 0.04);
}
/**
 * The still back of a site from its corner (x0, y0) on the map, behind its digger and the loads on its pile: its
 * hoarding's far sides, its cabins, its crane's mast, the pile's pallet, the frame going up, the spoil heap; nearest you last.
 */
function siteBack(ctx, x0, y0) {
  {
    const parts = [];
    const add = (u, v, draw) => parts.push([u + v, draw]);
    add(-1, 0, () => { hoarding(ctx, x0, y0, 0.02, 0.02, 1.96, 0.04); hoarding(ctx, x0, y0, 0.02, 0.06, 0.04, 1.9); });
    add(0.92, 1.15, () => { // (the spoil heap, out of its pit)
      const [hx, hy] = iso(x0 + 0.92, y0 + 1.15);
      ellipse(ctx, hx, hy - 3, 15, 7, dim('#a5835b'));
      ellipse(ctx, hx - 3, hy - 6, 8, 4, dim('#b8946a'));
    });
    add(...MAST, () => drawMast(ctx, [x0 + MAST[0], y0 + MAST[1]]));
    add(1.5, 0.55, () => frameRising(ctx, x0 + FRAME[0], y0 + FRAME[1], x0 + FRAME[2], y0 + FRAME[3]));
    add(...PILE, () => box(ctx, x0 + PILE[0] - 0.24, y0 + PILE[1] - 0.16, 0.48, 0.32, 2, faceCols(dim('#a07a52')))); // (the pile's pallet)
    add(0.36, 0.24, () => { // (its cabins, one on the other, along its back)
      const [cx, cy, cw, cd] = [x0 + 0.08, y0 + 0.08, 0.56, 0.32];
      box(ctx, cx, cy, cw, cd, 9, faceCols(dim('#f39a2b')));
      box(ctx, cx, cy, cw, cd, 9, faceCols(dim('#e8e4da')), 9.5);
      const win = lit() ? '#ffd98a' : dim('#b4d8ee');
      for (const z of [3, 12.5]) {
        quadOnY(ctx, cy + cd, cx + 0.08, cx + 0.24, z, z + 4, win);
        quadOnY(ctx, cy + cd, cx + 0.32, cx + 0.48, z, z + 4, win);
        quadOnX(ctx, cx + cw, cy + 0.08, cy + 0.24, z, z + 4, win);
      }
    });
    parts.sort((a, b) => a[0] - b[0]);
    for (const [, draw] of parts) draw();
  }
}

// ---------- the nuclear plant ----------

const STEAM = new Map(); // (each plant's steam: id -> { v, t })
/** How hard a plant's towers steam with busy agents at work: always a little (it runs day and night), more with more. */
const steamFor = (busy) => 0.3 + 0.7 * (1 - Math.exp(-Math.max(0, busy) / 3));
/** Plant id's steam at time t, heading for steamFor(the agents at work now), slowly. */
function steamAt(id, t, busy = AT_WORK) {
  if (id === 'ghost') return steamFor(busy);
  return easeTo(STEAM, id, t, steamFor(busy), 6)[0].v;
}
const TOWERS = [[0.78, 0.8], [2.2, 0.75]]; // (its cooling towers, from its corner on the map: the far one, the right one)
const TOWER_H = 118;
const TOWER_S = 1.12;

/** A dome on the round top at map point (cx, cy, z), r round and h high, in col. */
function dome(ctx, cx, cy, z, r, h, col) {
  const [x, y] = iso(cx, cy, z);
  const [w, e] = [r * RX, r * RY];
  const g = ctx.createLinearGradient(x - w, 0, x + w, 0);
  g.addColorStop(0, shade(col, 0.86));
  g.addColorStop(0.35, shade(col, 1.03));
  g.addColorStop(1, shade(col, 0.66));
  ctx.beginPath();
  ctx.moveTo(x - w, y);
  ctx.ellipse(x, y, w, h + e * 0.2, 0, Math.PI, Math.PI * 2);
  ctx.ellipse(x, y, w, e, 0, 0, Math.PI);
  ctx.closePath();
  ctx.fillStyle = g;
  ctx.fill();
  stroke(ctx, col, 0.8);
}
/**
 * A nuclear plant in its frame f: its fence; two cooling towers at the back steaming (the harder the more agents
 * work); the reactor's dome; its stack; its turbine hall; the gantry its lines leave from.
 */
function nuclear(ctx, f, side, t, id) {
  return [[1.5, () => {
    const [x0, y0] = f(0, 3);
    const k = steamAt(id, t);
    still(ctx, 'nuclear', [x0, y0], [-100, -112, 100, 100], (ctx) => nuclearBody(ctx, x0, y0));
    const rt = 0.46 * TOWER_S; // (its towers' rims: coolingTower's)
    TOWERS.forEach(([u, v], i) => {
      const [tx, ty] = iso(x0 + u, y0 + v, TOWER_H);
      smoke(ctx, tx - 4, ty - 3, t, hash(`${id}:${i}`) % 997, k, { col: '#f6f6f2', size: rt * RX * 0.36, rise: 82, n: 7, rate: 0.065, drift: 0.62 });
      if (DARK > 0.2) for (const s of [-1, 1]) { // (its red lights, either side of its rim)
        const [lx, ly] = [tx + s * rt * RX * 0.92, ty - 1];
        ellipse(ctx, lx, ly, 1.5, 1.5, '#ff4a3a');
        glow(ctx, lx, ly, 11, `rgba(255,74,58,${0.45 * DARK})`);
      }
    });
    if (DARK > 0.2) { const [lx, ly] = iso(x0 + 1.5, y0 + 1.6, 138); ellipse(ctx, lx, ly, 1.6, 1.6, '#ff4a3a'); glow(ctx, lx, ly, 12, `rgba(255,74,58,${0.5 * DARK})`); } // (its stack's)
    if (lit()) glow(ctx, ...iso(x0 + 1.95, y0 + 2.8, 12), 40, `rgba(255,214,140,${0.25 * DARK})`); // (its hall's windows)
  }]];
}
/** A nuclear plant's still parts, from its corner (x0, y0) on the map, nearest you last. */
function nuclearBody(ctx, x0, y0) {
  {
    const g = (u, v) => [x0 + u, y0 + v];
    const conc = dim('#e2ddd2');
    const parts = [];
    const add = (u, v, draw) => parts.push([u + v, draw]);
    for (let i = 0; i < 12; i++) { const a = 0.04 + i * 0.243; add(a + 0.12, 0.04, () => fence(ctx, g, [a, 0.04], [a + 0.243, 0.04])); add(0.04, a + 0.12, () => fence(ctx, g, [0.04, a], [0.04, a + 0.243])); add(2.96, a + 0.12, () => fence(ctx, g, [2.96, a], [2.96, a + 0.243])); }
    for (const i of [0, 1, 2, 3, 6, 7, 8, 9, 10, 11]) { const a = 0.04 + i * 0.243; add(a + 0.12, 2.96, () => fence(ctx, g, [a, 2.96], [a + 0.243, 2.96])); } // (its gate between)
    TOWERS.forEach(([u, v]) => add(u, v, () => coolingTower(ctx, x0 + u, y0 + v, TOWER_H, conc, TOWER_S)));
    add(1.5, 1.6, () => { // (its stack, banded at its top)
      const [cx, cy] = [x0 + 1.5, y0 + 1.6];
      drum(ctx, cx, cy, 0, 128, 0.075, 0.05, dim('#d9d4ca'));
      drum(ctx, cx, cy, 128, 136, 0.05, 0.048, dim('#c0392b'), dim('#3d434e'));
    });
    add(0.85, 2.15, () => { // (the reactor: its round containment, its dome)
      const [cx, cy] = [x0 + 0.85, y0 + 2.15];
      drum(ctx, cx, cy, 0, 44, 0.45, 0.45, dim('#ebe7de'));
      drum(ctx, cx, cy, 30, 34, 0.452, 0.452, dim('#2e6fbf')); // (its band)
      dome(ctx, cx, cy, 44, 0.45, 26, dim('#ebe7de'));
    });
    add(2.05, 2.3, () => { // (its turbine hall: long and ribbed, its band and windows on the faces toward you)
      const [hx, hy, hw, hd, H] = [x0 + 1.45, y0 + 1.85, 1.15, 0.9, 30];
      const hall = faceCols(dim('#dcd7cc'));
      box(ctx, hx, hy, hw, hd, H, hall);
      ribs(ctx, 'y', hy + hd, hx + 0.04, hx + hw - 0.04, 2, H - 4, hall.left, 0.08);
      ribs(ctx, 'x', hx + hw, hy + 0.04, hy + hd - 0.04, 2, H - 4, hall.right, 0.08);
      box(ctx, hx - 0.01, hy - 0.01, hw + 0.02, hd + 0.02, 3, { top: null, left: shade(dim('#2e6fbf'), 0.84), right: shade(dim('#2e6fbf'), 0.66) }, H - 6);
      const glass = lit() ? '#ffd98a' : dim('#7fa6c2');
      for (let i = 0; i < 5; i++) quadOnY(ctx, hy + hd, hx + 0.1 + i * 0.21, hx + 0.22 + i * 0.21, 8, 18, glass);
      for (let i = 0; i < 3; i++) quadOnX(ctx, hx + hw, hy + 0.12 + i * 0.26, hy + 0.26 + i * 0.26, 8, 18, glass);
      box(ctx, hx + 0.15, hy + 0.3, hw - 0.3, 0.28, 5, faceCols(dim('#93a9bf')), H); // (its roof's monitor)
    });
    add(2.85, 2.0, () => drawGantry(ctx, g(...GANTRY.nuclear.at), GANTRY.nuclear));
    add(1.25, 2.99, () => { // (its sign at the gate: the trefoil)
      const [sx, sy] = iso(x0 + 1.25, y0 + 2.97, 7);
      ellipse(ctx, sx, sy, 3.6, 3.6, dim('#f6c343'));
      ctx.fillStyle = dim('#2e3440');
      for (let i = 0; i < 3; i++) {
        const a = -Math.PI / 2 + (i * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.arc(sx, sy, 3, a - 0.5, a + 0.5);
        ctx.closePath();
        ctx.fill();
      }
      ellipse(ctx, sx, sy, 0.8, 0.8, dim('#f6c343'));
    });
    parts.sort((a, b) => a[0] - b[0]);
    for (const [, draw] of parts) draw();
  }
}

/** Its ground, flat, before anything stands on it, and the shadow it casts: true if it's one of these. */
function infraFloor(ctx, kind, f) {
  const fade = 1 - DARK * 0.75;
  const n = INFRA[kind]?.size;
  if (!n) return false;
  // each kind's alike, so it's pre-drawn once (round its corner on the screen: far enough out for its shadow, to the right)
  const at = f(0, n);
  const B = { turbine: [-20, 4, 110, 60], pylon: [-20, 4, 74, 44], substation: [-66, -2, 72, 66], site: [-66, -4, 94, 66], nuclear: [-100, -8, 156, 100] }[kind];
  still(ctx, `floor|${kind}`, at, B, (ctx) => floorOf(ctx, kind, f, fade));
  return true;
}
/** A piece's ground and shadow (infraFloor's), drawn. */
function floorOf(ctx, kind, f, fade) {
  if (kind === 'turbine') {
    const [cx, cy] = f(0.5, 0.5);
    const [x, y] = iso(cx, cy);
    ellipse(ctx, x, y, 0.3 * RX, 0.3 * RY, dim('#c9c4b8'));
    castShadow(ctx, cx - 0.05, cy - 0.05, 0.1, 0.1, HUB, 0.12 * fade);
    softShadow(ctx, ...iso(cx + 2.2, cy - 0.3), 26, 10, 0.12 * fade); // (its rotor's, far out on the grass)
  }
  if (kind === 'pylon') {
    const [cx, cy] = f(0.5, 0.5);
    for (const [dx, dy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const [x, y] = iso(cx + dx * 0.2, cy + dy * 0.2); ellipse(ctx, x, y, 3.5, 1.8, dim('#bdb8ad')); }
    castShadow(ctx, cx - 0.12, cy - 0.12, 0.24, 0.24, PEAK, 0.06 * fade);
  }
  if (kind === 'substation') {
    fslab(ctx, f, 0.03, 0.03, 1.97, 1.97, dim('#bcb7ab'));
    const [x0, y0] = f(0, 2);
    castShadow(ctx, x0 + 0.3, y0 + 0.55, 1.4, 0.5, 20, 0.14 * fade);
  }
  if (kind === 'site') {
    fslab(ctx, f, 0.02, 0.02, 1.98, 1.98, dim('#c4a57c'));
    const [x0, y0] = f(0, 2);
    const [p0, q0, p1, q1] = PIT;
    poly(ctx, [iso(x0 + p0, y0 + q0), iso(x0 + p1, y0 + q0), iso(x0 + p1, y0 + q1), iso(x0 + p0, y0 + q1)], dim('#8f6f4c')); // (its pit)
    poly(ctx, [iso(x0 + p0, y0 + q0), iso(x0 + p1, y0 + q0), iso(x0 + p1, y0 + q0 + 0.08), iso(x0 + p0, y0 + q0 + 0.08)], dim('#a5835b')); // (its far wall)
    poly(ctx, [iso(x0 + p0, y0 + q0), iso(x0 + p0 + 0.08, y0 + q0), iso(x0 + p0 + 0.08, y0 + q1), iso(x0 + p0, y0 + q1)], dim('#9c7b55'));
    ctx.setLineDash([3, 3]);
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = dim('#a98b63');
    ctx.beginPath(); // (tyre tracks in from the gate)
    for (const dx of [0.7, 0.84]) { ctx.moveTo(...iso(x0 + dx, y0 + 1.95)); ctx.lineTo(...iso(x0 + dx + 0.1, y0 + 1.05)); }
    ctx.stroke();
    ctx.setLineDash([]);
    castShadow(ctx, x0 + FRAME[0], y0 + FRAME[1], FRAME[2] - FRAME[0], FRAME[3] - FRAME[1], 44, 0.16 * fade);
  }
  if (kind === 'nuclear') {
    fslab(ctx, f, 0.03, 0.03, 2.97, 2.97, dim('#cfc9bd'));
    const [x0, y0] = f(0, 3);
    fslab(ctx, (u, v) => [x0 + u, y0 + v], 1.05, 2.75, 1.5, 2.97, dim('#b9b2a2')); // (the road in at its gate)
    for (const [u, v] of TOWERS) softShadow(ctx, ...iso(x0 + u + 0.9, y0 + v - 0.2), 70, 30, 0.2 * fade);
    castShadow(ctx, x0 + 1.45, y0 + 1.85, 1.15, 0.9, 30, 0.16 * fade);
    softShadow(ctx, ...iso(x0 + 1.4, y0 + 2.2), 34, 15, 0.16 * fade);
  }
}

const PARTS = { pylon, turbine, site, substation, nuclear };

export { INFRA, GRID, REACH, PARTS, hearWork, stirring, spinFor, rotorAt, SPIN, SPIN_S, TURN, workAt, WORK, LIFT_S, liftAt, digAt,
  steamFor, steamAt, STEAM, MAST, PILE, FRAME, PIT, DIGGER, diggerArm, slewAt, adoptGrid, grid, netOf, strung, nodeOf, gapOf, hangs, sagOf, cablePieces, linksOf, armOf, ghostGrid,
  tapOf, TAP_Z,
  drawGhostGrid, drawPylon, GANTRY, ARMS, PEAK, BEAM, HUB, JIB, HIGH, PILE_Z, DROP_Z, infraFloor };
