// The cafés' regulars: a figure for each agent at work, in its harness's colour, up to six to a café (four at its two
// tables outside, two in its window). One walks in from the kerb and sits down as its agent starts work, and gets up
// and goes as it stops; one already at work when the page opens (or when a café it's seen loads) is sat there already.
// A café just built fills as you watch. Each keeps its seat while it works; a new one takes the café with the most
// seats free, and one at work with every seat taken waits for the next. build.js keeps the seats each frame (hear)
// and draws them with each café (PARTS.cafe).
import { iso, rr } from '../../../draw.js';
import { figure as drawFigure, flatStride } from '../../../fieldguide/figure.js';
import { dim } from '../../../fieldguide/dim.js';
import { HARNESS } from './palette.js';

const SEATS = 6;                 // (a café's: 0 to 3 at its tables, 4 and 5 in its window)
const FILL = [0, 2, 1, 3, 4, 5]; // (the order they're taken in: one at each table first, then their second chairs, then the window)
const WALK_MS = 1600;            // (in from the kerb and sat down, or up and away: a window seat fades in and out as long)
const FRESH_MS = 10e3;           // (a café built this long ago or less, newly seen: its regulars walk in, not sat there already)

// the seats taken: agent id -> { cafe, seat, harness, since (when it sat down, or -Infinity: sat there already), left (when it got up, or null) }
const TAKEN = new Map();
const WATCHED = new Set(); // (the agents seen before this frame: one seen for the first time, sat there already)
const KNOWN = new Set();   // (the cafés seen before this frame)

/**
 * Who's sat where now: agents ([{ id, busy, harness }], in the world's order) and the cafés ([{ id, built }], in
 * the order to fill them), at wall time now.
 */
function seat(agents, cafes, now) {
  const here = new Map(cafes.map((c) => [c.id, c]));
  const by = new Map(agents.map((a) => [a.id, a]));
  for (const [id, s] of TAKEN) {
    if (!here.has(s.cafe)) { TAKEN.delete(id); continue; } // (its café taken down: no one to see them go)
    if (s.left != null && now - s.left >= WALK_MS) { TAKEN.delete(id); continue; } // (gone)
    const a = by.get(id);
    if (a) s.harness = a.harness;
    if (s.left == null && !a?.busy) s.left = now; // (stopped, or gone: up and away)
    else if (s.left != null && a?.busy) { s.since = now - Math.max(0, WALK_MS - (now - s.left)); s.left = null; } // (back at work on the way out: back from where it's got to)
  }
  const free = new Map(cafes.map((c) => [c.id, new Set(FILL)]));
  for (const s of TAKEN.values()) free.get(s.cafe)?.delete(s.seat);
  for (const a of agents) {
    if (!a.busy || TAKEN.has(a.id)) continue;
    let best = null;
    for (const c of cafes) if (free.get(c.id).size > (best ? free.get(best.id).size : 0)) best = c;
    if (!best) break; // (every seat taken: it waits)
    const k = FILL.find((n) => free.get(best.id).has(n));
    free.get(best.id).delete(k);
    const loaded = !KNOWN.has(best.id) && !(now - (best.built ?? -Infinity) < FRESH_MS); // (a café seen for the first time, built a while ago: the page has just opened on it)
    TAKEN.set(a.id, { cafe: best.id, seat: k, harness: a.harness, since: WATCHED.has(a.id) && !loaded ? now : -Infinity, left: null });
  }
  WATCHED.clear();
  for (const a of agents) WATCHED.add(a.id);
  KNOWN.clear();
  for (const c of cafes) KNOWN.add(c.id);
}

/** The figures at café id now: [{ seat, harness, k (0 at the kerb, or not yet in the window, to 1 sat down), leaving }]. */
function regulars(id, now) {
  const out = [];
  for (const [agent, s] of TAKEN) {
    if (s.cafe !== id) continue;
    const k = s.left != null ? 1 - (now - s.left) / WALK_MS : (now - s.since) / WALK_MS;
    out.push({ agent, seat: s.seat, harness: s.harness, k: Math.max(0, Math.min(1, k)), leaving: s.left != null });
  }
  return out.sort((a, b) => a.seat - b.seat);
}

// ---------- drawing them ----------

/**
 * A figure, its feet at screen point (x, y): standing (sit 0) to sat down (sit 1), walking (step: its stride's phase,
 * or null standing still), in its harness's colour; its looks (skin, hair) by who it is. It's Field guide's Figure,
 * 12px tall, flat (whatever Park's figures are set to).
 */
function figure(ctx, x, y, { harness, who = '', sit = 1, step = null, alpha = 1 }) {
  const H = HARNESS[harness] || HARNESS.claude;
  const plan = step == null ? { pose: 'sit', sit } : { pose: 'walk', phase: step, sit };
  drawFigure(ctx, x, y, { who, kit: { top: H.body, shade: H.shade }, height: 12, alpha, renderer: 'flat', ...plan });
}

// where they sit, in the café's frame (build.js frameOf: u along its front, v back from it): two at each table, either side
const TABLES = [[0.3, 0.2], [0.7, 0.18]];
const CHAIR = 0.13; // (a chair's way from its table's middle, along the front)
const KERB = -0.16; // (where they come in from, and go back to)
const WINDOW = [0.27, 0.73]; // (along its window, behind the glass)
const tableSeat = (k) => { const [u, v] = TABLES[k >> 1]; return [u + (k % 2 ? CHAIR : -CHAIR), v]; };

/**
 * Those at table i of a café (its frame f; who: regulars) with the table itself: [d (depth: drawn the far ones
 * first), draw()] each, a chair either side, sat in or not.
 */
function atTable(ctx, f, i, who) {
  const out = [];
  for (const k of [2 * i, 2 * i + 1]) {
    const [u, v] = tableSeat(k);
    const r = who.find((p) => p.seat === k);
    const [cx, cy] = f(u, v);
    out.push([cx + cy, () => rr(ctx, ...iso(cx, cy, 5).map((c, j) => c - (j ? 0 : 2)), 4, 5, 1, dim('#3d434e'))]); // (its chair)
    if (!r) continue;
    // in from the kerb (the first 80% of the way), then down into the chair; going, the same backwards, fading at the
    // kerb: its stride by where it is on the screen, so its feet keep their place and step the way it goes
    const walk = Math.min(1, r.k / 0.8);
    const sit = Math.max(0, (r.k - 0.8) / 0.2);
    const [gx, gy] = f(u, KERB + (v - KERB) * walk);
    const [x, y] = iso(gx, gy);
    out.push([gx + gy + 0.01, () => figure(ctx, x, y, { harness: r.harness, who: r.agent, sit, step: sit > 0 ? null : flatStride(x, 12, k), alpha: Math.min(1, r.k * 4) })]);
  }
  return out;
}

/** Those in the window of a café (its face toward you, v back from its front; z0 its sill), fading in and out. */
function inWindow(ctx, f, v, z0, who) {
  for (const r of who) {
    if (r.seat < 4) continue;
    const [x, y] = iso(...f(WINDOW[r.seat - 4], v), z0);
    figure(ctx, x, y + 2, { harness: r.harness, who: r.agent, sit: 1, alpha: r.k * 0.9 });
  }
}

/** (for the tests: everyone up and gone at once) */
function clearSeats() { TAKEN.clear(); WATCHED.clear(); KNOWN.clear(); }

export { SEATS, FILL, WALK_MS, FRESH_MS, TAKEN, seat, regulars, figure, TABLES, atTable, inWindow, tableSeat, clearSeats };
