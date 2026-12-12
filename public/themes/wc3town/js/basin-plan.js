// Human's harbour basin (docs/specs/warcraft-town.md §16.8, The Harbour's basin): no lot is on the water, so a block
// zoned harbor gets a basin dug into it, the castle's own: an L before its gate and down its side, on the ground the
// default slots never take, the same however many agents come and go. Whatever stands there keeps its ground and the
// water goes round it (keptOf): the castle and its gate's forecourt, the agents' buildings wherever they stand, the
// landmarks' places, the hitching rail's (City's bays), the Build pieces, the kerbs and street trees. A piece of water
// narrower than a square, or smaller than one and a half, is left dry, so there are never puddles. At its mouth, the
// front basin's end toward the street, a lock of two timber gates, closed, and the harbour light on the pierhead; two of
// the river's barges moored in it (piecesOf: the ways' pieces, baked as theirs are). Each harbour building bordering it
// turns its water side to it (faceOf). A block's basin is worked out from what stands on it (sigOf) and kept till that
// changes, and laid with the ground (drawBasin, into Town flow's kept backdrop), not drawn every frame. Only Human has
// one: a race with no basin module has none. Nothing here reads a renderer. (Its prototype, #23: prototype/harbour-basin.)
import { iso, hash, hash2 } from '../../../draw.js';
import { dim } from '../../../fieldguide/dim.js';

export const STEP = 0.25; // (the grid's step, in squares)
export const N = 40; // (cells a side: the block's ten squares)
export const DIP = 3; // (how far below the ground the water lies: the river's)
const MIN_CELLS = 24; // (a piece under a square and a half: dry)

/** The castle's basin on its block (squares from its corner): before the gate, and down the side. */
export const CASTLE_BASIN = Object.freeze([Object.freeze([0.3, 4.55, 5.1, 6.15]), Object.freeze([4.2, 0.3, 5.1, 4.55])]);
/** Its mouth, the front basin's end toward the street: the lock across it, the harbour light on its pierhead. */
export const MOUTH = Object.freeze({ x: 0.3, y0: 4.55, y1: 6.15 });
/** What keeps its ground besides the agents' buildings and the Build pieces: the kerbs, the castle, its forecourt, City's bays. */
export const KEPT = Object.freeze({
  kerbs: Object.freeze([[0, 0, 10, 0.3], [0, 0, 0.3, 10], [9.15, 0, 10, 10], [0, 9.15, 10, 10]]),
  castle: Object.freeze([0.9, 0.9, 4.1, 4.1]),
  forecourt: Object.freeze([1.7, 4.05, 3.7, 4.5]), // (its gate's, and the barrel cart on it)
  bays: Object.freeze([0.9, 6.3, 4.5, 7.9]), // (City's: the hitching rail's, #22)
});
const MARGIN = 0.2; // (round a building or a Build piece)

/**
 * What keeps its ground on block p ([x0, y0, x1, y1] each, squares from its corner): the kerbs, the castle and its
 * forecourt, City's bays, and with a margin its agents' buildings (towers: on the block), the landmarks' places
 * (landmarks: on the block) and the Build pieces (items: on the map).
 */
export function keptOf(p, { towers = [], landmarks = [], items = [] } = {}) {
  const out = [...KEPT.kerbs, KEPT.castle, KEPT.forecourt, KEPT.bays];
  for (const [x0, y0, x1, y1] of towers) out.push([x0 - MARGIN, y0 - MARGIN, x1 + MARGIN, y1 + MARGIN]);
  for (const [x0, y0, x1, y1] of landmarks) out.push([x0 - 0.15, y0 - 0.15, x1 + 0.15, y1 + 0.15]);
  for (const [x0, y0, x1, y1] of items) out.push([x0 - p.ox - MARGIN, y0 - p.oy - MARGIN, x1 - p.ox + MARGIN, y1 - p.oy + MARGIN]);
  return out;
}
/** What the basin's worked out from on block p: where it is, and what stands on it (a change lays it again). */
export const sigOf = (p, { towers = [], items = [] } = {}) => `${p.ox},${p.oy}|${towers.map((b) => b.join(',')).join(';')}|${items.map((b) => b.join(',')).join(';')}`;

const centre = (i) => (i + 0.5) * STEP;
const cellIn = (rects, i, j) => { const x = centre(i), y = centre(j); return rects.some(([x0, y0, x1, y1]) => x > x0 && x < x1 && y > y0 && y < y1); };
/** An opening (eroded r cells, then grown back): drops what's narrower than 2r + 1 cells. */
function opened(w, r) {
  const at = (i, j) => i >= 0 && j >= 0 && i < N && j < N && w[j * N + i];
  const er = new Uint8Array(N * N), out = new Uint8Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    let all = !!w[j * N + i];
    for (let dj = -r; all && dj <= r; dj++) for (let di = -r; all && di <= r; di++) if (!at(i + di, j + dj)) all = false;
    er[j * N + i] = all ? 1 : 0;
  }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    if (!er[j * N + i]) continue;
    for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) if (at(i + di, j + dj)) out[(j + dj) * N + i + di] = 1;
  }
  return out;
}
/** Its pieces of water: each a list of cells (4-connected). */
export function piecesOfWater(w) {
  const seen = new Uint8Array(N * N), out = [];
  for (let s = 0; s < N * N; s++) {
    if (!w[s] || seen[s]) continue;
    const list = [], q = [s]; seen[s] = 1;
    while (q.length) {
      const c = q.pop(), i = c % N, j = (c / N) | 0;
      list.push(c);
      for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) if (a >= 0 && b >= 0 && a < N && b < N && w[b * N + a] && !seen[b * N + a]) { seen[b * N + a] = 1; q.push(b * N + a); }
    }
    out.push(list);
  }
  return out;
}

/**
 * Block p's basin, given what keeps its ground (keptOf's): { water (N×N cells, 1 where it's water, j * N + i), cells (how
 * many), mouth (MOUTH, if its water reaches it), boats ([{ cx, cy, ux, uy, n }]: moored, squares from its corner), key
 * (its shape, short: the same water, the same key, whatever else changed on the block) }.
 */
export function basinOf(p, kept, { boats = 2 } = {}) {
  const w = new Uint8Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (cellIn(CASTLE_BASIN, i, j) && !cellIn(kept, i, j)) w[j * N + i] = 1;
  const water = new Uint8Array(N * N);
  for (const list of piecesOfWater(opened(w, 1))) if (list.length >= MIN_CELLS) for (const c of list) water[c] = 1;
  const wet = (x, y) => { const i = Math.floor(x / STEP), j = Math.floor(y / STEP); return i >= 0 && j >= 0 && i < N && j < N && !!water[j * N + i]; };
  const mouth = wet(MOUTH.x + 0.1, (MOUTH.y0 + MOUTH.y1) / 2) ? MOUTH : null;
  // moored barges (0.9 by 0.3, and a little room round them): along whichever way the water runs there, seeded by the block
  const out = [], h = hash(p.key || '');
  const fits = (cx, cy, ux, uy) => {
    for (let a = -0.55; a <= 0.55; a += 0.1) for (let b = -0.2; b <= 0.2; b += 0.1) if (!wet(cx + ux * a - uy * b, cy + uy * a + ux * b)) return false;
    return !out.some((o) => Math.hypot(o.cx - cx, o.cy - cy) < 1.1);
  };
  const spots = [];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (water[j * N + i]) spots.push([centre(i), centre(j)]);
  spots.sort((a, b) => hash2(a[0] * 13 + (h % 97), a[1] * 7) - hash2(b[0] * 13 + (h % 97), b[1] * 7));
  for (const [cx, cy] of spots) {
    if (out.length >= boats) break;
    for (const [ux, uy] of [[1, 0], [0, 1]]) if (fits(cx, cy, ux, uy)) { out.push({ cx, cy, ux, uy, n: (h + out.length * 7) % 31 }); break; }
  }
  let k = 0x811c9dc5; // (FNV-1a over its wet cells)
  for (let c = 0; c < N * N; c++) if (water[c]) { k ^= c & 0xff; k = Math.imul(k, 0x01000193); k ^= c >> 8; k = Math.imul(k, 0x01000193); }
  const cells = water.reduce((s, v) => s + v, 0);
  return { water, cells, mouth, boats: out, key: `${cells}.${(k >>> 0).toString(36)}` };
}

/** Whether cell (i, j) of basin b is water. */
export const wetAt = (b, i, j) => i >= 0 && j >= 0 && i < N && j < N && !!b.water[j * N + i];

/**
 * Which way a harbour building standing on [x0, y0, x1, y1] (squares from its block's corner) turns its water side
 * (built toward -x): 0 (-x), 1 (-y), 2 (+x) or 3 (+y), toward whichever side the basin runs along most, at least half a
 * square of it; null if none does (it stands on dry ground).
 */
export function faceOf(b, [x0, y0, x1, y1]) {
  const band = 0.5, along = (xa, ya, xb, yb, rows) => { // (how far the water runs along the band [xa, ya, xb, yb] beside a side)
    const seen = new Set();
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = centre(i), y = centre(j);
      if (x > xa && x < xb && y > ya && y < yb && wetAt(b, i, j)) seen.add(rows ? j : i);
    }
    return seen.size * STEP;
  };
  const sides = [along(x0 - band, y0, x0, y1, true), along(x0, y0 - band, x1, y0, false), along(x1, y0, x1 + band, y1, true), along(x0, y1, x1, y1 + band, false)];
  let best = null;
  sides.forEach((s, k) => { if (s >= 0.5 && (best == null || s > sides[best])) best = k; });
  return best;
}

/** Its pieces standing in it and at its mouth, on the map: [{ kind ('barge' | 'lock' | 'harbourlight'), gx, gy, ... }]. */
export function piecesOf(p, b) {
  const out = b.boats.map((t) => ({ kind: 'barge', gx: p.ox + t.cx, gy: p.oy + t.cy, ux: t.ux, uy: t.uy, n: t.n }));
  if (b.mouth) {
    const { x, y0, y1 } = b.mouth;
    out.push({ kind: 'lock', gx: p.ox + x, gy: p.oy + (y0 + y1) / 2, half: (y1 - y0) / 2 });
    out.push({ kind: 'harbourlight', gx: p.ox + x, gy: p.oy + y0 - 0.2 });
  }
  return out;
}

/** Basin b's shapes on the map (block p's corner at ox, oy), worked out once and kept on it: Path2Ds, iso pixels. */
function shapesOf(p, b) {
  if (b.shapes) return b.shapes;
  const X = (i) => p.ox + i * STEP, Y = (j) => p.oy + j * STEP, wet = (i, j) => wetAt(b, i, j);
  const top = new Path2D(), low = new Path2D(), cope = new Path2D(), joints = new Path2D(), lip = new Path2D(), glints = new Path2D(), e = 0.07;
  const quad = (path, xa, ya, xb, yb, z = 0) => { const q = [iso(xa, ya, z), iso(xb, ya, z), iso(xb, yb, z), iso(xa, yb, z)]; path.moveTo(...q[0]); for (const v of q.slice(1)) path.lineTo(...v); path.closePath(); };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { // (its water a row's run at a time)
    if (!wet(i, j) || wet(i - 1, j)) continue;
    let k = i;
    while (wet(k + 1, j)) k++;
    quad(top, X(i), Y(j), X(k + 1), Y(j + 1));
    quad(low, X(i), Y(j), X(k + 1), Y(j + 1), -DIP);
  }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    if (!wet(i, j)) continue;
    const line = (path, a, c) => { path.moveTo(...a); path.lineTo(...c); };
    // the coping: a dressed stone edge along every side the water meets the quay, its joints
    if (!wet(i - 1, j)) { quad(cope, X(i) - e, Y(j), X(i), Y(j + 1)); line(joints, iso(X(i) - e, Y(j)), iso(X(i), Y(j))); }
    if (!wet(i + 1, j)) { quad(cope, X(i + 1), Y(j), X(i + 1) + e, Y(j + 1)); line(joints, iso(X(i + 1), Y(j)), iso(X(i + 1) + e, Y(j))); line(lip, iso(X(i + 1), Y(j)), iso(X(i + 1), Y(j + 1))); }
    if (!wet(i, j - 1)) { quad(cope, X(i), Y(j) - e, X(i + 1), Y(j)); line(joints, iso(X(i), Y(j) - e), iso(X(i), Y(j))); }
    if (!wet(i, j + 1)) { quad(cope, X(i), Y(j + 1), X(i + 1), Y(j + 1) + e); line(joints, iso(X(i), Y(j + 1)), iso(X(i), Y(j + 1) + e)); line(lip, iso(X(i), Y(j + 1)), iso(X(i + 1), Y(j + 1))); }
    // its glints: short strokes, seeded per cell
    if (j % 2 === 0 && (i + j / 2) % 3 === 0 && hash2(i + p.ox, j + p.oy) <= 0.45) { const [x, y] = iso(X(i) + 0.1, Y(j) + 0.1, -DIP); glints.moveTo(x - 3, y); glints.lineTo(x + 3, y); }
  }
  return (b.shapes = { top, low, cope, joints, lip, glints });
}

/**
 * Lays basin b of block p on the ground g (its kept backdrop): its far walls down to the water, the water a dip below
 * the quay, its glints, and the quay's coping round it. C: its colours ({ water, glint } as the river's in the palette
 * and season; { face, quay, joint } as its quay's: ways-plan.js WAYS).
 */
export function drawBasin(g, p, b, C) {
  if (!b.cells) return;
  const S = shapesOf(p, b);
  g.save();
  g.clip(S.top);
  g.fillStyle = dim(C.face); g.fill(S.top); // (its far walls: what the water, a dip below, leaves showing)
  g.fillStyle = dim(C.water); g.fill(S.low);
  g.globalAlpha *= 0.55; g.strokeStyle = dim(C.glint); g.lineWidth = 0.8; g.stroke(S.glints);
  g.restore();
  g.save();
  g.fillStyle = dim(C.quay); g.fill(S.cope);
  g.strokeStyle = dim(C.joint); g.lineWidth = 0.5; g.stroke(S.joints);
  g.lineWidth = 0.7; g.stroke(S.lip); // (the near walls' lip, over the water)
  g.restore();
}
