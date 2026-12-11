// Town flow's people on foot: the paths a walker takes, how many there are, and the zebras they cross by. The
// paths are the flow's, the same under every sheet: each block's pavement, a ring just in from its edge; a zebra across
// the street from each corner of a block to the next block's (the crossings by the junctions, where the stripes are);
// and in the park in the middle, its four footpaths in to the civic square and a way round the square's clock tower.
// Not the country lanes, nor across a street anywhere but by a junction. Who walks them, and how they look, is the sheet's
// (its roster's walker: { speed, quiet, perBusy, most, perCells, crossing, draw }); a sheet whose roster has none has
// nobody walking. How many: the cars' rule (traffic.js countOf) over the walker's own numbers, a third as many after
// dark and a handful through the small hours.
//
// Where a walker crosses a street is the flow's, the same under every sheet: by the junctions. How it crosses is the
// sheet's choice of the flow's two rules (its walker's crossing), and whether anything's painted there is its ground's:
//   'zebra' (the default; City, whose ground paints the stripes): a crossing a walker's on (or stepping onto) is in use,
//     the traffic coming to it waits at the line (traffic.js crossingHolds), and a walker waits at the kerb while a
//     vehicle's on the stripes.
//   'gap' (an unmarked street: Japan's earth ones): nobody gives way to a walker. One waits at the street's edge till
//     nothing's on its crossing or coming up to it (GAP), and then goes over without stopping.
//
// And a crowd out of a stadium when its cheer dies away (crowdOut): each out of one of its gates, straight to its
// block's pavement, and on along the paths, extra to those wanted, till each goes, after its own while.
//
// Nothing here but numbers: no clock, no imports with timers of their own (a drawing module's load order is the golden
// images', tools/golden/README.md), and the same seed walks the same way.
import { hash2, clamp } from '../draw.js';

const CELL = 12;
const PLOT = 10;
const IN = 0.2;       // (how far in from a block's edge its pavement's walked: clear of the corner lamps, on the zebras' stripes)
const ZEBRA = 0.25;   // (half a zebra's width, across its stripes)
const GAP = 3.5;      // (an unmarked crossing: how far along the street, and across it into the junction, it must be clear, in squares:
                      //  as far as traffic at a walking pace comes in the time a walker takes to cross)
const CROWD_LIFE = [8, 30]; // (seconds one of a stadium's crowd walks on before it goes, by its seed)
const CROWD_QUIET = 90;    // (seconds at least from one crowd out of a stadium to the next)
const PATIENCE = 6;   // (seconds a walker waits for a gap before it gives up and goes on along its side of the street)
const AFTER_DARK = 1 / 3; // (as many after dark as by day)
const SMALL_HOURS = [1, 5]; // (from one in the morning to five: a handful)
const HANDFUL = 3;
const FADE = 1.2;     // (seconds to come in, or go)

// the park in the middle (Town flow's placement: PARK) and its square (the world's plaza, -2 to 2): its footpaths come
// in along x = 0.5 and y = 0.5 from the park's edge; round the clock tower's plinth (-0.1 to 1.1), clear of the planters
const PARK_PATHS = (() => {
  const [lo, hi, a, b, m] = [-4 + 0.3, 6 - 0.3, -0.6, 1.6, 0.5];
  const ring = [[a, a], [m, a], [b, a], [b, m], [b, b], [m, b], [a, b], [a, m]];
  const edges = ring.map((p, i) => [p, ring[(i + 1) % ring.length]]);
  edges.push([[m, lo], [m, a]], [[m, hi], [m, b]], [[lo, m], [a, m]], [[hi, m], [b, m]]);
  return edges;
})();

const keyOf = (x, y) => `${x.toFixed(2)},${y.toFixed(2)}`;
/** The way one heading from point a to point b goes: E, W, S or N (paths run along x or y). */
const dirOf = (a, b) => (a[1] === b[1] ? (b[0] > a[0] ? 'E' : 'W') : b[1] > a[1] ? 'S' : 'N');

/**
 * The paths for the blocks on the map (plots: { ox, oy } each, its corner): { nodes: key -> { at: [x, y], out: [edge] },
 * sig }, each edge { to (a node's key), len, cross } where cross, for a zebra, is { along: the axis its street runs
 * along, k: the street (its lanes: traffic.js laneOf), at: where along that street the stripes are }.
 */
const blocksOf = (plots) => [...(plots?.values?.() || plots || [])].map((p) => [p.ox, p.oy]);
/** What the paths are laid for: the blocks' corners. */
const sigOf = (plots) => blocksOf(plots).map((b) => b.join(',')).sort().join(';');
function pathsFor(plots) {
  const blocks = blocksOf(plots);
  const nodes = new Map();
  const node = ([x, y]) => { const k = keyOf(x, y); if (!nodes.has(k)) nodes.set(k, { key: k, at: [x, y], out: [] }); return k; };
  const link = (a, b, cross = null) => {
    const [ka, kb] = [node(a), node(b)];
    const len = Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);
    nodes.get(ka).out.push({ to: kb, len, cross });
    nodes.get(kb).out.push({ to: ka, len, cross });
  };
  for (const [a, b] of PARK_PATHS) link(a, b);
  const has = new Set(blocks.map(([x, y]) => `${x},${y}`));
  for (const [ox, oy] of blocks) {
    const [x0, y0, x1, y1] = [ox + IN, oy + IN, ox + PLOT - IN, oy + PLOT - IN];
    link([x0, y0], [x1, y0]); link([x1, y0], [x1, y1]); link([x1, y1], [x0, y1]); link([x0, y1], [x0, y0]);
    // (to the block across the street, east and south: from each corner, over its zebra)
    if (has.has(`${ox + CELL},${oy}`)) {
      const k = Math.round((ox + PLOT - 6) / CELL); // (the street along y between them: its squares CELL k + 6 and + 7)
      for (const y of [y0, y1]) link([x1, y], [ox + CELL + IN, y], { along: 'y', k, at: y });
    }
    if (has.has(`${ox},${oy + CELL}`)) {
      const k = Math.round((oy + PLOT - 6) / CELL);
      for (const x of [x0, x1]) link([x, y1], [x, oy + CELL + IN], { along: 'x', k, at: x });
    }
  }
  return { nodes, sig: sigOf(plots) };
}

/**
 * How many should be walking, for an entry of the roster (the walker: { quiet, perBusy, most, perCells }), busy agents
 * at work, a map of bounds b, at hour h: the cars' rule (count: traffic.js countOf), a third of it after dark (dark: 0
 * by day to 1), and no more than a handful through the small hours.
 */
function walkersFor(count, dark, h) {
  if (h >= SMALL_HOURS[0] && h < SMALL_HOURS[1]) return Math.min(HANDFUL, count);
  return Math.round(count * (1 - (1 - AFTER_DARK) * clamp(dark, 0, 1)));
}

/** Where walker w is now, on its way from one node to the next (or out of a stadium's gate to the pavement): [x, y]. */
function walkerAt(w, P) {
  if (w.out) { const { from: f, to, u, len } = w.out, k = len ? u / len : 1; return [f[0] + (to[0] - f[0]) * k, f[1] + (to[1] - f[1]) * k]; }
  const a = P.nodes.get(w.from).at, b = P.nodes.get(w.edge.to).at;
  const k = w.edge.len ? w.u / w.edge.len : 0;
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
}

/** The paths' stretches off the streets, each once (one way along it): [{ from, edge }], and their length all told. */
function stretchesOf(P) {
  if (P.stretches) return P.stretches;
  const list = [];
  let total = 0;
  for (const n of P.nodes.values()) for (const e of n.out) if (!e.cross && n.key < e.to) { list.push({ from: n.key, edge: e, at: total }); total += e.len; }
  return (P.stretches = { list, total });
}
/**
 * A new walker, the nth: somewhere along the paths (seeded, any square of them as likely as another: the park's short
 * ways round the square no likelier than a block's long side), heading one way or the other, at its own pace about speed.
 */
function spawnWalker(n, P, speed) {
  const r = (k) => hash2(n * 6151 + k, 3301);
  const S = stretchesOf(P);
  const at = r(1) * S.total;
  let lo = 0, hi = S.list.length - 1; // (the stretch that far along them all)
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (S.list[m].at <= at) lo = m; else hi = m - 1; }
  const s = S.list[lo];
  const u = Math.min(s.edge.len, at - s.at);
  const back = r(2) < 0.5; // (the other way along it)
  const from = back ? s.edge.to : s.from;
  const edge = back ? P.nodes.get(s.edge.to).out.find((e) => e.to === s.from && !e.cross) : s.edge;
  const w = { seed: n, from, edge, u: back ? edge.len - u : u, pace: speed * (0.8 + 0.4 * r(4)), n: 0, k: 0, going: false, wait: false };
  w.dir = dirOf(P.nodes.get(from).at, P.nodes.get(edge.to).at);
  return w;
}

/** Walker w at a node (at): on to one of its paths, by its seed: straight on most often, never back unless it must. */
function onward(w, P) {
  const here = P.nodes.get(w.edge.to);
  const back = w.from;
  const ways = here.out.filter((e) => e.to !== back);
  w.n++;
  let next;
  if (!ways.length) next = here.out.find((e) => e.to === back) || here.out[0]; // (a dead end: the footpath's end at the kerb)
  else {
    const r = hash2(w.seed * 131 + w.n, 977);
    const ahead = ways.find((e) => dirOf(here.at, P.nodes.get(e.to).at) === w.dir);
    next = ahead && (r < 0.5 || ways.length === 1) ? ahead : ways[Math.floor(hash2(w.seed * 71 + w.n, 433) * ways.length)];
  }
  w.from = here.key;
  w.edge = next;
  w.u = 0;
  w.dir = dirOf(here.at, P.nodes.get(next.to).at);
}

/** Walker w, at the kerb of a crossing it's given up waiting at: on along the pavement instead, by its seed. */
function giveUp(w, P) {
  const here = P.nodes.get(w.from);
  const ways = here.out.filter((e) => !e.cross);
  const next = ways[Math.floor(hash2(w.seed * 53 + w.n, 211) * ways.length)];
  w.n++;
  w.edge = next;
  w.u = 0;
  w.wait = false;
  w.waited = 0;
  w.dir = dirOf(here.at, P.nodes.get(next.to).at);
}

/** Whether a vehicle ([vehicle, half its length]) is on a zebra's stripes (cross), on either lane of its street. */
function onStripes([c, half], cross, laneOf) {
  const along = cross.along === 'y' ? c.dir === 'S' || c.dir === 'N' : c.dir === 'E' || c.dir === 'W';
  if (!along) return false;
  const lane = cross.along === 'y' ? c.x : c.y;
  const dirs = cross.along === 'y' ? ['S', 'N'] : ['E', 'W'];
  if (!dirs.some((d) => Math.abs(lane - laneOf(d, cross.k)) < 0.45)) return false;
  const a = cross.along === 'y' ? c.y : c.x;
  return Math.abs(a - cross.at) < half + ZEBRA + 0.02;
}

/**
 * Whether a vehicle ([vehicle, half its length]) is on an unmarked crossing (cross) or coming up to it: within GAP of
 * it along its street, on that street heading toward it (or still on it), or in the junction by it whichever way (it
 * may turn onto it). One that's gone by doesn't count.
 */
function nearCrossing([c, half = 0], cross) {
  const mid = CELL * cross.k + 7; // (the street's middle, across it)
  const [across, along] = cross.along === 'y' ? [c.x, c.y] : [c.y, c.x];
  if (Math.abs(across - mid) >= 2 || Math.abs(along - cross.at) >= GAP) return false;
  const onIt = cross.along === 'y' ? c.dir === 'S' || c.dir === 'N' : c.dir === 'E' || c.dir === 'W';
  if (!onIt) return true; // (in the junction)
  const sign = c.dir === 'S' || c.dir === 'E' ? 1 : -1;
  return (cross.at - along) * sign > -(half + ZEBRA); // (coming, or not yet off it)
}

/**
 * The walkers (state: { walkers, n, paths }) on dt seconds, for the blocks (plots), want of them now, at the roster's
 * walker speed; vehicles ([vehicle, half]) on the streets, and the lanes (laneOf), for the crossings, by the rule
 * (rule: the walker's crossing, 'zebra' or 'gap'): at a zebra one at the kerb waits while a vehicle's on the stripes;
 * at an unmarked crossing, while one's on it or near (nearCrossing). One too many goes (fading out where it is); one
 * short comes (fading in, on a path). Into state.crossing, the zebras in use: those a walker's on, or waiting at the
 * kerb to step onto (none, by the 'gap' rule: nobody's held).
 */
function stepWalkers(state, dt, plots, want, speed, vehicles = [], laneOf = null, rule = 'zebra') {
  const gap = rule === 'gap';
  state.walkers ??= [];
  state.n ??= 0;
  const first = !state.started; // (the first time: there already, not coming in)
  state.started = true;
  if (!state.paths || state.paths.sig !== sigOf(plots)) { state.paths = pathsFor(plots); state.walkers = []; } // (blocks moved: afresh)
  const P = state.paths;
  const crossing = new Map();
  let live = 0;
  for (let i = state.walkers.length - 1; i >= 0; i--) {
    const w = state.walkers[i];
    if (w.going) { w.k -= dt / FADE; if (w.k <= 0) state.walkers.splice(i, 1); continue; }
    if (w.crowd != null) { if ((w.crowd -= dt) <= 0) w.going = true; } // (a stadium's: extra, and on its way off after a while)
    else live++;
    w.k = Math.min(1, w.k + dt / FADE);
    let go = w.pace * dt;
    if (w.out) { // (out of its gate to the pavement first)
      w.out.u += go;
      if (w.out.u < w.out.len) continue;
      go = w.out.u - w.out.len;
      w.out = null;
      w.dir = dirOf(P.nodes.get(w.from).at, P.nodes.get(w.edge.to).at); // (on the pavement now: along it)
    }
    for (let j = 0; j < 4 && go > 0; j++) {
      if (w.edge.cross && w.u === 0) { // (at the kerb: over once the stripes are clear, or by an unmarked crossing, once there's a gap)
        if (!gap) crossing.set(w.edge.cross, true);
        w.wait = gap ? vehicles.some((v) => nearCrossing(v, w.edge.cross)) : laneOf != null && vehicles.some((v) => onStripes(v, w.edge.cross, laneOf));
        if (w.wait && gap && (w.waited = (w.waited || 0) + dt) > PATIENCE) { giveUp(w, P); continue; } // (no gap coming: on along its side)
        if (gap && !w.wait) w.waited = 0;
        if (w.wait) break;
      }
      const left = w.edge.len - w.u;
      if (left > go) { w.u += go; break; }
      go -= left;
      onward(w, P);
    }
    if (!gap && w.edge.cross && (w.u > 0 || w.wait)) crossing.set(w.edge.cross, true);
  }
  for (let i = state.walkers.length - 1; i >= 0 && live > want; i--) { // (too many: the last come go first; a crowd's go in their own time)
    if (!state.walkers[i].going && state.walkers[i].crowd == null) { state.walkers[i].going = true; live--; }
  }
  while (live < want && P.nodes.size) { const w = spawnWalker(state.n++, P, speed); if (first) w.k = 1; state.walkers.push(w); live++; }
  state.crossing = [...crossing.keys()];
  return state;
}

/**
 * A crowd out of a stadium (stadium: { id, at: its corner, size: squares a side }), n strong, on the walkers (state,
 * as stepWalkers keeps them, its paths laid), at their speed, at time t (seconds; not again from the same stadium
 * within CROWD_QUIET): each out of one of its four gates (the middle of a side, by its seed), straight to its block's
 * pavement on that side (plots: the blocks), and on along the paths from there, either way, till it goes after its
 * own while (CROWD_LIFE). One on no block (the park's, a street's) has none. How many came out.
 */
function crowdOut(state, plots, stadium, n, speed, t = 0) {
  const P = state.paths;
  if (!P || n <= 0) return 0;
  state.crowded ??= {};
  if (t - (state.crowded[stadium.id] ?? -Infinity) < CROWD_QUIET) return 0;
  const { at: [sx, sy], size } = stadium;
  const [cx, cy] = [sx + size / 2, sy + size / 2];
  const block = blocksOf(plots).find(([ox, oy]) => cx > ox + IN && cx < ox + PLOT - IN && cy > oy + IN && cy < oy + PLOT - IN);
  if (!block) return 0;
  state.crowded[stadium.id] = t;
  const [ox, oy] = block;
  const [x0, y0, x1, y1] = [ox + IN, oy + IN, ox + PLOT - IN, oy + PLOT - IN];
  const clampTo = (v, lo, hi) => Math.min(hi - 0.05, Math.max(lo + 0.05, v));
  let out = 0;
  for (let i = 0; i < n; i++) {
    const seed = state.n++;
    const r = (k) => hash2(seed * 4967 + k, 2711);
    const dir = ['E', 'S', 'W', 'N'][Math.floor(r(1) * 4)];
    const spread = (r(2) - 0.5) * size * 0.3; // (about its gate)
    const gate = dir === 'E' ? [sx + size, cy + spread] : dir === 'W' ? [sx, cy + spread] : dir === 'S' ? [cx + spread, sy + size] : [cx + spread, sy];
    const on = dir === 'E' ? [x1, clampTo(gate[1], y0, y1)] : dir === 'W' ? [x0, clampTo(gate[1], y0, y1)]
      : dir === 'S' ? [clampTo(gate[0], x0, x1), y1] : [clampTo(gate[0], x0, x1), y0];
    // (its block's pavement on that side: one edge, corner to corner; set off along it one way or the other)
    const ends = dir === 'E' ? [[x1, y0], [x1, y1]] : dir === 'W' ? [[x0, y0], [x0, y1]] : dir === 'S' ? [[x0, y1], [x1, y1]] : [[x0, y0], [x1, y0]];
    const [a, b] = r(3) < 0.5 ? ends : [ends[1], ends[0]];
    const from = keyOf(...a), to = keyOf(...b);
    const edge = P.nodes.get(from)?.out.find((e) => e.to === to);
    if (!edge) continue;
    const u = Math.abs(on[0] - a[0]) + Math.abs(on[1] - a[1]);
    const len = Math.abs(on[0] - gate[0]) + Math.abs(on[1] - gate[1]);
    state.walkers.push({ seed, from, edge, u, pace: speed * (0.8 + 0.4 * r(4)), n: 0, k: 0, going: false, wait: false,
      dir: len > 1e-6 ? dir : dirOf(a, b), crowd: CROWD_LIFE[0] + (CROWD_LIFE[1] - CROWD_LIFE[0]) * r(5), out: len > 1e-6 ? { from: gate, to: on, u: 0, len } : null });
    out++;
  }
  return out;
}

export { CELL, IN, CROWD_LIFE, CROWD_QUIET, crowdOut, sigOf, ZEBRA, GAP, PATIENCE, AFTER_DARK, SMALL_HOURS, HANDFUL, FADE, PARK_PATHS, pathsFor, stretchesOf, walkersFor, walkerAt, spawnWalker, onward, giveUp, onStripes, nearCrossing, stepWalkers, dirOf };
