// Town flow's railway (spec §2.3): track laid a square at a time, joining edge to edge but never branching, straight
// over a street (a level crossing) or the river (a rail bridge); its lines, end to end or round, and the way along
// each for a train. A sheet that doesn't keep one (keeps.railway false) draws none, lays none and runs no train, but
// its saved track is kept. The words and the drawing are the sheet's. Moved from City's rail.js, unchanged.
import { CELL, waterAt } from './river.js';
import { onWear } from './wear.js';

const TRACK = 'track';
const DIRS = [[0, 1], [1, 0], [0, -1], [-1, 0]]; // (a square's sides, as a step out of it: +y, +x, -y, -x, as build.js's)
const MIN_TRAIN = 6; // (a line's squares, at least, for a goods train to run on it: its sheds take one at each end)
const sqKey = (x, y) => (x + 32768) * 65536 + (y + 32768);
const keySq = (k) => [Math.floor(k / 65536) - 32768, (k % 65536) - 32768];
const across = (v) => { const m = ((v % CELL) + CELL) % CELL; return m === 6 || m === 7; };
/** Whether square (x, y) is a street's (track there is a level crossing's). */
const onStreet = (x, y) => across(x) || across(y);

// the track laid, by square (its key -> its item's id), as build.js has it; one more each time it's laid or taken up
let SQ = new Map();
let V = 0;
let LINES = null; // (the lines it makes, as of V: lines)
// whether the sheet keeps a railway (keeps.railway): one that doesn't still keeps its saved track, undrawn, unrun
let KEPT = true;
/** Whether the sheet worn keeps a railway. */
const railKept = () => KEPT;
/** The sheet's keeps.railway (true unless false): its track and trains, or none of them (the track still kept). */
function keepRailway(on) {
  const k = on !== false;
  if (k === KEPT) return;
  KEPT = k;
  V++;
  LINES = null;
}

/** The track as build.js has it ([id, [x, y]] for each square): true if it's changed. */
function adoptTrack(entries) {
  const next = new Map(entries.map(([id, [x, y]]) => [sqKey(x, y), id]));
  if (next.size === SQ.size && [...next].every(([k, id]) => SQ.get(k) === id)) return false;
  SQ = next;
  V++;
  LINES = null;
  return true;
}
const hasTrack = (x, y) => SQ.has(sqKey(x, y));
/** The id of the square of track at (x, y), or null. */
const trackAt = (x, y) => SQ.get(sqKey(x, y)) ?? null;
/** The squares of track laid (their keys: keySq), drawn or not. */
const trackKeys = () => [...SQ.keys()];
/** One more each time track's laid or taken up (for the backdrop's key: it's laid on the ground). */
const trackV = () => V;

/**
 * Whether track on square (x, y) can run out of its side d: any way on a lawn; on a street only straight over it, and
 * nowhere at a junction; on the river only straight across it (it runs along y, so along x).
 */
function opens(x, y, d) {
  const [ax, ay] = [across(x), across(y)];
  if (ax && ay) return false;
  if (waterAt(x, y)) return !ay && DIRS[d][0] !== 0; // (never on a street's bridge over it)
  if (ax) return DIRS[d][0] !== 0; // (a street along y: over it is along x)
  if (ay) return DIRS[d][1] !== 0;
  return true;
}
/** The sides of square (x, y) its track joins the track next to it by, as has (whether a square has track) has it. */
function linksOf(x, y, has = hasTrack) {
  const out = [];
  for (let d = 0; d < 4; d++) {
    const [dx, dy] = DIRS[d];
    if (has(x + dx, y + dy) && opens(x, y, d) && opens(x + dx, y + dy, (d + 2) % 4)) out.push(d);
  }
  return out;
}
/**
 * The squares of track in a run over the river with square (x, y), along its row: its whole rail bridge (or none, on
 * dry land).
 */
function spanOf(x, y) {
  if (!waterAt(x, y) || !hasTrack(x, y)) return [];
  let [a, b] = [x, x];
  while (waterAt(a - 1, y) && hasTrack(a - 1, y)) a--;
  while (waterAt(b + 1, y) && hasTrack(b + 1, y)) b++;
  return Array.from({ length: b - a + 1 }, (_, i) => [a + i, y]);
}
/** A street square of track's other half of its crossing (the next square over the street that has track), or null. */
function partnerOf(x, y) {
  if (!onStreet(x, y)) return null;
  for (const d of linksOf(x, y)) {
    const [dx, dy] = DIRS[d];
    if (onStreet(x + dx, y + dy)) return [x + dx, y + dy];
  }
  return null;
}

// ---------- laying it ----------

/**
 * Why square (x, y) can't take track, by what it is (free(x, y): what of yours or the agents' stands on it;
 * footpath(x, y): whether it's the park's footpath; words: the sheet's), or null.
 */
function squareWhy(x, y, ground, free, footpath, words) {
  const g = ground(x, y);
  if (!g) return words.edge;
  if (across(x) && across(y)) return words.junction;
  if (footpath(x, y)) return words.footpath;
  if (waterAt(x, y) && across(y)) return words.bridge;
  if (g !== 'grass' && g !== 'path') return words.lawns;
  return free(x, y);
}

/**
 * Where track would go laid along stroke (squares, in order, as the pointer passed over them): each square's say,
 * { at, ok, why } or { at, paved } (track already, that it joins), those past what the tickets run to not ok; a
 * square that'd branch a line, or a crossing that doesn't get right over its street, not ok either. { spot (the last
 * square), ok (any to lay), why, tiles, n (to lay), cost }. up (a Ctrl-drag): the squares of track it passes over to
 * take up instead, each { at, ok, id } (or { at, skip }: none there), a crossing whole; cost, what comes back. words:
 * the sheet's (railWords); footpath: whether a square's the park's. Where the sheet keeps no railway, none.
 */
function railSiteAt(stroke, { ground, free = () => null, price, have = Infinity, up = false, footpath = () => false, words }) {
  if (!KEPT) return { spot: stroke[stroke.length - 1], ok: false, why: words.dropped, tiles: [], n: 0, cost: 0, ...(up ? { up: true } : {}) };
  const seen = new Set();
  const tiles = [];
  if (up) {
    const add = ([x, y]) => {
      const k = sqKey(x, y);
      if (seen.has(k)) return;
      seen.add(k);
      tiles.push(SQ.has(k) ? { at: [x, y], ok: true, id: SQ.get(k) } : { at: [x, y], skip: true });
    };
    for (const sq of stroke) { add(sq); const p = hasTrack(...sq) && partnerOf(...sq); if (p) add(p); for (const s of spanOf(...sq)) add(s); }
    const n = tiles.filter((t) => t.ok).length;
    return { spot: tiles[tiles.length - 1]?.at || stroke[stroke.length - 1], ok: n > 0, why: n ? null : words.none, tiles, n, cost: -n * price, up: true };
  }
  const S = new Set(); // (the squares going down)
  const has = (x, y) => SQ.has(sqKey(x, y)) || S.has(sqKey(x, y));
  const fits = (x, y) => linksOf(x, y, has).length <= 2;
  for (const [x, y] of stroke) {
    const k = sqKey(x, y);
    if (seen.has(k)) continue;
    seen.add(k);
    if (SQ.has(k)) { tiles.push({ at: [x, y], paved: true }); continue; }
    const why = squareWhy(x, y, ground, free, footpath, words);
    if (why) { tiles.push({ at: [x, y], ok: false, why }); continue; }
    S.add(k);
    if (!fits(x, y) || DIRS.some(([dx, dy]) => has(x + dx, y + dy) && !fits(x + dx, y + dy))) {
      S.delete(k);
      tiles.push({ at: [x, y], ok: false, why: words.branch });
      continue;
    }
    tiles.push({ at: [x, y], ok: true });
  }
  const no = (t, why) => { t.ok = false; t.why = why; S.delete(sqKey(...t.at)); };
  let spent = 0;
  for (const t of tiles) {
    if (!t.ok) continue;
    if (spent + price > have) no(t, words.tickets(price));
    else spent += price;
  }
  // a crossing only whole: each of its squares on the street joined both ways, over it (taking one off can leave its
  // other half short, so round again till none is); a rail bridge the same, each of its squares over the water
  for (let again = true; again;) {
    again = false;
    for (const t of tiles) {
      if (t.ok && (onStreet(...t.at) || waterAt(...t.at)) && linksOf(...t.at, has).length < 2) { no(t, onStreet(...t.at) ? words.cross : words.over); again = true; }
    }
  }
  const n = tiles.filter((t) => t.ok).length;
  const why = n ? null : tiles.find((t) => t.why)?.why || words.there;
  return { spot: tiles[tiles.length - 1]?.at || stroke[stroke.length - 1], ok: n > 0, why, tiles, n, cost: n * price };
}

// ---------- its lines: each a run of track, end to end (or round), and the way along it ----------

/** The side of square a that square b is next to. */
const sideTo = ([ax, ay], [bx, by]) => DIRS.findIndex(([dx, dy]) => ax + dx === bx && ay + dy === by);
/**
 * The way across square (x, y), in its side a and out of its side b: straight (opposite sides), or a quarter round
 * the corner between them. { x, y, a, b, curve, len }.
 */
function segOf(x, y, a, b) {
  const curve = (a + 2) % 4 !== b;
  return { x, y, a, b, curve, len: curve ? Math.PI / 4 : 1 };
}
/** Where the way across a square is t along it (0 to its len): [gx, gy, and its heading tx, ty]. */
function pointOn(seg, t) {
  const [cx, cy] = [seg.x + 0.5, seg.y + 0.5];
  const [A, B] = [DIRS[seg.a], DIRS[seg.b]];
  if (!seg.curve) {
    const k = t - 0.5;
    return [cx + B[0] * k, cy + B[1] * k, B[0], B[1]];
  }
  const [ox, oy] = [cx + (A[0] + B[0]) * 0.5, cy + (A[1] + B[1]) * 0.5]; // (the corner it curves round)
  const ta = Math.atan2(A[1] * 0.5 + cy - oy, A[0] * 0.5 + cx - ox);
  const tb = Math.atan2(B[1] * 0.5 + cy - oy, B[0] * 0.5 + cx - ox);
  let dt = tb - ta;
  if (dt > Math.PI) dt -= Math.PI * 2;
  if (dt < -Math.PI) dt += Math.PI * 2;
  const th = ta + dt * (t / seg.len);
  const s = Math.sign(dt);
  return [ox + Math.cos(th) * 0.5, oy + Math.sin(th) * 0.5, -Math.sin(th) * s, Math.cos(th) * s];
}
/** That point moved off sideways by off (to the heading's left, + ; right, -). */
function offAt(seg, t, off) {
  const [px, py, tx, ty] = pointOn(seg, t);
  return [px - ty * off, py + tx * off];
}

/** The sides square (x, y)'s track is drawn across, in and out: its two links; one, and straight on; none, along its street or x. */
function shapeOf(x, y, has = hasTrack) {
  const l = linksOf(x, y, has);
  if (l.length >= 2) return [l[0], l[1]];
  if (l.length === 1) return [(l[0] + 2) % 4, l[0]];
  return across(y) && !across(x) ? [2, 0] : [3, 1];
}

/**
 * A run of track (its squares' keys): { id (its first square's key), sig (all of them), squares ([x, y] in order,
 * end to end, from the end with the lowest key; a loop from its lowest), ids, loop, segs (the way along it, each with
 * s0: how far along the line it starts), L (its length), crossings }. Each crossing: { id, s0, s1 (how far along the
 * line it is), axis (the way its street runs: 'x' or 'y'), k (which street), a0 (where the track is along it: from
 * a0 to a0 + 1) }.
 */
function lineOf(keys) {
  const set = new Set(keys);
  const ends = keys.filter((k) => linksOf(...keySq(k)).length < 2).sort((a, b) => a - b);
  const loop = !ends.length;
  const start = loop ? Math.min(...keys) : ends[0];
  const order = [start];
  const seen = new Set([start]);
  for (let cur = start, prev = null; ;) {
    const [x, y] = keySq(cur);
    const next = linksOf(x, y).map((d) => sqKey(x + DIRS[d][0], y + DIRS[d][1])).find((k) => k !== prev && set.has(k) && !seen.has(k));
    if (next == null) break;
    seen.add(next);
    order.push(next);
    [prev, cur] = [cur, next];
  }
  const squares = order.map(keySq);
  const n = squares.length;
  const closes = loop && n > 2 && sideTo(squares[n - 1], squares[0]) >= 0;
  const segs = [];
  let s = 0;
  squares.forEach(([x, y], i) => {
    const prev = i > 0 ? squares[i - 1] : closes ? squares[n - 1] : null;
    const next = i < n - 1 ? squares[i + 1] : closes ? squares[0] : null;
    let a = prev ? sideTo([x, y], prev) : -1;
    let b = next ? sideTo([x, y], next) : -1;
    if (a < 0 && b < 0) [a, b] = shapeOf(x, y);
    else if (a < 0) a = (b + 2) % 4;
    else if (b < 0) b = (a + 2) % 4;
    const seg = segOf(x, y, a, b);
    seg.s0 = s;
    s += seg.len;
    segs.push(seg);
  });
  const crossings = [];
  for (let i = 0; i < n; i++) {
    const j = i + 1 < n ? i + 1 : closes ? 0 : -1;
    if (j < 0 || !onStreet(...squares[i]) || !onStreet(...squares[j])) continue;
    const [x, y] = squares[i];
    const axis = across(y) ? 'x' : 'y'; // (the way its street runs)
    const s1 = j ? segs[j].s0 + segs[j].len : segs[i].s0 + segs[i].len + segs[0].len;
    crossings.push({ id: `${start}:${i}`, s0: segs[i].s0, s1, axis, k: Math.floor(((axis === 'x' ? y : x) - 6) / CELL), a0: axis === 'x' ? x : y });
  }
  return { id: start, sig: order.join(','), squares, ids: order.map((k) => SQ.get(k)), loop: closes, segs, L: s, crossings, keys: set };
}

/** The lines the track makes now, each a run of it end to end (lineOf), the first square's lowest first; none where the sheet keeps no railway. */
function lines() {
  if (LINES?.v === V) return LINES.list;
  if (!KEPT) { LINES = { v: V, list: [], byKey: new Map() }; return LINES.list; }
  const seen = new Set();
  const list = [];
  const byKey = new Map();
  for (const k0 of [...SQ.keys()].sort((a, b) => a - b)) {
    if (seen.has(k0)) continue;
    const comp = [];
    const todo = [k0];
    seen.add(k0);
    while (todo.length) {
      const k = todo.pop();
      comp.push(k);
      const [x, y] = keySq(k);
      for (const d of linksOf(x, y)) {
        const n = sqKey(x + DIRS[d][0], y + DIRS[d][1]);
        if (!seen.has(n)) { seen.add(n); todo.push(n); }
      }
    }
    const line = lineOf(comp);
    list.push(line);
    for (const k of comp) byKey.set(k, line);
  }
  LINES = { v: V, list, byKey };
  return list;
}
/** The line the square of track at (x, y) is on, or null. */
const lineAt = (x, y) => { lines(); return LINES.byKey.get(sqKey(x, y)) || null; };

/**
 * Where line is s along it (a loop's: round and round; a line's, past its ends, straight on out of them): [gx, gy,
 * and its heading tx, ty].
 */
function routeAt(line, s) {
  const { segs, L } = line;
  if (line.loop) s = ((s % L) + L) % L;
  else if (s < 0 || s > L) {
    const end = s < 0 ? segs[0] : segs[segs.length - 1];
    const [px, py, tx, ty] = pointOn(end, s < 0 ? 0 : end.len);
    const k = s < 0 ? s : s - L;
    return [px + tx * k, py + ty * k, tx, ty];
  }
  let lo = 0;
  let hi = segs.length - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (segs[m].s0 <= s) lo = m; else hi = m - 1; }
  const seg = segs[lo];
  return pointOn(seg, Math.min(seg.len, s - seg.s0));
}

export { TRACK, DIRS, MIN_TRAIN, sqKey, keySq, across, onStreet, adoptTrack, hasTrack, trackAt, trackKeys, trackV, railKept, keepRailway, opens, linksOf,
  partnerOf, spanOf, squareWhy, railSiteAt, sideTo, segOf, pointOn, offAt, shapeOf, lineOf, lines, lineAt, routeAt };

onWear(() => { LINES = null; }); // (worn again: the lines worked out afresh from the track kept)
