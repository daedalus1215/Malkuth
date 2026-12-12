// PROTOTYPE for #23, never merged as it stands: a harbour block's basin, dug into the lot's free ground. Its findings
// go to the town spec's §16.8, and the build is its own task. Switched by the page's ?basin= (wc3town.js):
//   castle   a basin of the castle's own: an L round its square, before its gate and down its side, on the ground the
//            default slots leave free; whatever stands on it (a building moved there, a landmark, a Build piece) keeps
//            its ground, and the water goes round it
//   shared   all the lot's free ground, flooded: it grows and shrinks as agents come and go
//   off      as now: no basin, each harbour building with its strip of water along its back
// The water is the lot's ground, drawn on it each frame below the quay (the river's dip), its far walls showing; what
// floats in it (moored barges, the river's own, never team-coloured: §14.3) and its light at the mouth are scenery.
import { iso, hash, hash2, glow, faceCols } from '../../../draw.js';
import { dim, darkness, overNight } from '../../../fieldguide/dim.js';
import { box } from '../../../fieldguide/ink.js';

/** Whether each harbour building keeps its own strip of water along its back (harbour-plan.js quay()): the page's. */
export const STRIP = { on: true };

export const STEP = 0.25; // (the grid's step, in squares)
const N = 40; // (cells a side: the block's ten squares)
const DIP = 3; // (how far below the ground the water lies: the river's, city/js/river.js)

/** The shape of the castle's basin on its block (squares from its corner): before the gate, and down the side. */
export const CASTLE_BASIN = Object.freeze([[0.3, 4.55, 5.1, 6.15], [4.2, 0.3, 5.1, 4.55]]);
/** Where its mouth is (the lock to the street, and its light): the front basin's left end. */
export const MOUTH = Object.freeze({ x: 0.3, y0: 4.55, y1: 6.15 });

/**
 * What stands on block p and keeps its ground ([x0, y0, x1, y1], squares from its corner): its kerbs and street trees,
 * the castle and its gate's forecourt, its agents' buildings (towers: City's towersOf), the landmarks' places, City's
 * bays, and the Build pieces on it (items: world boxes).
 */
export function keptOf(p, { towers = [], landmarks = [], items = [] } = {}) {
  const m = 0.2, out = [];
  out.push([0, 0, 10, 0.3], [0, 0, 0.3, 10], [9.15, 0, 10, 10], [0, 9.15, 10, 10]); // (kerbs, street trees, lamps)
  out.push([0.9, 0.9, 4.1, 4.1], [1.7, 4.05, 3.7, 4.5]); // (the castle, its gate's forecourt and its cart)
  for (const [x0, y0, x1, y1] of towers) out.push([x0 - m, y0 - m, x1 + m, y1 + m]);
  for (const [x0, y0, x1, y1] of landmarks) out.push([x0 - 0.15, y0 - 0.15, x1 + 0.15, y1 + 0.15]);
  out.push([0.9, 6.3, 4.5, 7.9]); // (City's bays: Human's hitching rail, #22)
  for (const [x0, y0, x1, y1] of items) out.push([x0 - p.ox - m, y0 - p.oy - m, x1 - p.ox + m, y1 - p.oy + m]);
  return out;
}

const cellIn = (rects, i, j) => { const x = (i + 0.5) * STEP, y = (j + 0.5) * STEP; return rects.some(([x0, y0, x1, y1]) => x > x0 && x < x1 && y > y0 && y < y1); };
/** An opening (eroded r cells, then grown back): drops what's narrower than 2r + 1 cells. */
function opened(w, r) {
  const at = (g, i, j) => i >= 0 && j >= 0 && i < N && j < N && g[j * N + i];
  const er = new Uint8Array(N * N), out = new Uint8Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    let all = !!w[j * N + i];
    for (let dj = -r; all && dj <= r; dj++) for (let di = -r; all && di <= r; di++) if (!at(w, i + di, j + dj)) all = false;
    er[j * N + i] = all ? 1 : 0;
  }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    if (!er[j * N + i]) continue;
    for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) { const a = i + di, b = j + dj; if (a >= 0 && b >= 0 && a < N && b < N && w[b * N + a]) out[b * N + a] = 1; }
  }
  return out;
}
/** Its pieces of water, each a list of cells; those under min cells dropped. */
function pieces(w, min) {
  const seen = new Uint8Array(N * N), out = [];
  for (let s = 0; s < N * N; s++) {
    if (!w[s] || seen[s]) continue;
    const list = [], q = [s]; seen[s] = 1;
    while (q.length) { const c = q.pop(); list.push(c); const i = c % N, j = (c / N) | 0; for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) if (a >= 0 && b >= 0 && a < N && b < N && w[b * N + a] && !seen[b * N + a]) { seen[b * N + a] = 1; q.push(b * N + a); } }
    if (list.length >= min) out.push(list);
  }
  return out;
}

/**
 * Block p's basin under variant ('castle' | 'shared'), given what keeps its ground (keptOf's): { water (N×N, 1 where
 * it's water), cells (how many), mouth (the castle basin's, if its water reaches it), boats ([{ cx, cy, ux, uy, n }],
 * block squares) }.
 */
export function basinOf(p, variant, kept, { boats = 2 } = {}) {
  const w = new Uint8Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    if (cellIn(kept, i, j)) continue;
    if (variant === 'castle' && !cellIn(CASTLE_BASIN, i, j)) continue;
    w[j * N + i] = 1;
  }
  const open = opened(w, 1), water = new Uint8Array(N * N);
  for (const list of pieces(open, 24)) for (const c of list) water[c] = 1; // (no puddles: a piece under 1.5 squares goes)
  const wet = (x, y) => { const i = Math.floor(x / STEP), j = Math.floor(y / STEP); return i >= 0 && j >= 0 && i < N && j < N && !!water[j * N + i]; };
  const mouth = variant === 'castle' && wet(MOUTH.x + 0.1, (MOUTH.y0 + MOUTH.y1) / 2) ? MOUTH : null;
  // moored barges (0.9 by 0.3, and a little room): along whichever way the water runs there, seeded by the block
  const out = [], h = hash(p.key || ''), fits = (cx, cy, ux, uy) => {
    for (let a = -0.55; a <= 0.55; a += 0.1) for (let b = -0.2; b <= 0.2; b += 0.1) if (!wet(cx + ux * a - uy * b, cy + uy * a + ux * b)) return false;
    return !out.some((o) => Math.hypot(o.cx - cx, o.cy - cy) < 1.1);
  };
  const spots = [];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (water[j * N + i]) spots.push([(i + 0.5) * STEP, (j + 0.5) * STEP]);
  spots.sort((a, b) => hash2(a[0] * 13 + h % 97, a[1] * 7) - hash2(b[0] * 13 + h % 97, b[1] * 7));
  for (const [cx, cy] of spots) {
    if (out.length >= boats) break;
    for (const [ux, uy] of [[1, 0], [0, 1]]) if (fits(cx, cy, ux, uy)) { out.push({ cx, cy, ux, uy, n: (h + out.length * 7) % 31 }); break; }
  }
  return { water, cells: water.reduce((s, v) => s + v, 0), mouth, boats: out };
}

/** City's river, as palette A has it (city/js/river.js C: far, mud, near, water, deep, edge, ripple). */
const RIVER_A = ['#6c983a', '#7d6c48', '#93c95c', '#3e9fa8', '#34909b', '#c2e7e2', '#c6ebe6'];
/** Its colours (palette p's river water and its quay's stone: wc3town palettes.js and ways-plan.js WAYS). */
export const coloursOf = (river = RIVER_A, way) => ({ deep: river[4], water: river[3], glint: river[5], quay: way.quay, face: way.quayFace, joint: way.quayJoint });

/**
 * Draws basin b of block p (its corner at ox, oy) on the ground: its far walls down to the water, the water below the
 * quay, its glints stirring, and the quay's coping round it, its joints.
 */
export function drawBasin(ctx, p, b, C, t = 0) {
  const { water } = b, wet = (i, j) => i >= 0 && j >= 0 && i < N && j < N && !!water[j * N + i];
  const X = (i) => p.ox + i * STEP, Y = (j) => p.oy + j * STEP;
  const top = new Path2D(), low = new Path2D();
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    if (!wet(i, j)) continue;
    const q = [[X(i), Y(j)], [X(i + 1), Y(j)], [X(i + 1), Y(j + 1)], [X(i), Y(j + 1)]];
    const P = q.map(([x, y]) => iso(x, y)), L = q.map(([x, y]) => iso(x, y, -DIP));
    top.moveTo(...P[0]); for (const v of P.slice(1)) top.lineTo(...v); top.closePath();
    low.moveTo(...L[0]); for (const v of L.slice(1)) low.lineTo(...v); low.closePath();
  }
  ctx.save();
  ctx.clip(top);
  ctx.fillStyle = dim(C.face); ctx.fill(top); // (its far walls: what the water, a dip below, leaves showing)
  ctx.fillStyle = dim(C.water); ctx.fill(low);
  // its glints: short strokes drifting, seeded per cell
  ctx.strokeStyle = dim(C.glint); ctx.lineWidth = 0.8; ctx.globalAlpha *= 0.55;
  ctx.beginPath();
  for (let j = 0; j < N; j += 2) for (let i = (j / 2) % 2; i < N; i += 3) {
    if (!wet(i, j) || hash2(i + p.ox, j + p.oy) > 0.45) continue;
    const s = Math.sin(t * 0.6 + hash2(j, i) * 6) * 0.08, [x, y] = iso(X(i) + 0.1 + s, Y(j) + 0.1, -DIP);
    ctx.moveTo(x - 3, y); ctx.lineTo(x + 3, y);
  }
  ctx.stroke();
  ctx.restore();
  // the coping: a dressed stone edge along every side the water meets the quay, its joints
  const cope = new Path2D(), joints = new Path2D(), e = 0.07;
  const strip = (x0, y0, x1, y1) => { const a = [iso(x0, y0), iso(x1, y0), iso(x1, y1), iso(x0, y1)]; cope.moveTo(...a[0]); for (const v of a.slice(1)) cope.lineTo(...v); cope.closePath(); };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    if (!wet(i, j)) continue;
    if (!wet(i - 1, j)) { strip(X(i) - e, Y(j), X(i), Y(j + 1)); joints.moveTo(...iso(X(i) - e, Y(j))); joints.lineTo(...iso(X(i), Y(j))); }
    if (!wet(i + 1, j)) { strip(X(i + 1), Y(j), X(i + 1) + e, Y(j + 1)); joints.moveTo(...iso(X(i + 1), Y(j))); joints.lineTo(...iso(X(i + 1) + e, Y(j))); }
    if (!wet(i, j - 1)) { strip(X(i), Y(j) - e, X(i + 1), Y(j)); joints.moveTo(...iso(X(i), Y(j) - e)); joints.lineTo(...iso(X(i), Y(j))); }
    if (!wet(i, j + 1)) { strip(X(i), Y(j + 1), X(i + 1), Y(j + 1) + e); joints.moveTo(...iso(X(i), Y(j + 1))); joints.lineTo(...iso(X(i), Y(j + 1) + e)); }
  }
  ctx.fillStyle = dim(C.quay); ctx.fill(cope);
  ctx.strokeStyle = dim(C.joint); ctx.lineWidth = 0.5; ctx.stroke(joints);
  // (the near wall's lip, over the water: the quay's face as the river's, a dip deep, along the edges toward you)
  ctx.beginPath();
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    if (!wet(i, j)) continue;
    if (!wet(i, j + 1)) { const a = iso(X(i), Y(j + 1)), c = iso(X(i + 1), Y(j + 1)); ctx.moveTo(...a); ctx.lineTo(...c); }
    if (!wet(i + 1, j)) { const a = iso(X(i + 1), Y(j)), c = iso(X(i + 1), Y(j + 1)); ctx.moveTo(...a); ctx.lineTo(...c); }
  }
  ctx.strokeStyle = dim(C.joint); ctx.lineWidth = 0.7; ctx.stroke();
}

/**
 * The basin's lock at its mouth (two timber gates across its end, closed) and its harbour light on the pierhead: a
 * stone post, a lantern on it lit after dark, its light over the night (§11.1). Scenery: [{ kind, d, draw }].
 */
export function mouthScenery(p, b, { light = true, lightOf } = {}) {
  if (!b.mouth) return [];
  const { x, y0, y1 } = b.mouth, gx = p.ox + x, out = [];
  const timber = '#7a5233', iron = '#575b63', stone = '#cfc9bb';
  out.push({ kind: 'lock', d: gx + p.oy + y1, draw: (ctx) => {
    const ym = p.oy + (y0 + y1) / 2;
    box(ctx, gx - 0.04, p.oy + y0, 0.08, ym - p.oy - y0 - 0.03, 7, faceCols(dim(timber)), -DIP);
    box(ctx, gx - 0.04, ym + 0.03, 0.08, p.oy + y1 - ym - 0.03, 7, faceCols(dim(timber)), -DIP);
    for (const yy of [p.oy + y0 + 0.1, p.oy + y1 - 0.1]) box(ctx, gx - 0.3, yy - 0.025, 0.3, 0.05, 1.5, faceCols(dim(timber)), 4); // (their balance beams, out over the quay)
  } });
  if (light) {
    const ly = p.oy + y0 - 0.2;
    out.push({ kind: 'harbourlight', d: gx + ly + 0.1, draw: (ctx, t) => {
      box(ctx, gx - 0.12, ly - 0.12, 0.24, 0.24, 9, faceCols(dim(stone)));
      box(ctx, gx - 0.03, ly - 0.03, 0.06, 0.06, 14, faceCols(dim(iron)), 9);
      box(ctx, gx - 0.06, ly - 0.06, 0.12, 0.12, 5, faceCols(dim('#e9d9a6')), 23);
      const dark = darkness();
      if (dark > 0.05) { const [lx, lyy] = iso(gx, ly, 26); overNight(ctx, (c) => { glow(c, lx, lyy, 30, lightOf(0.6 * dark)); glow(c, lx, lyy + 18, 40, lightOf(0.2 * dark), 0.4); }); }
    } });
  }
  return out;
}
