// Human's quarters: what an agent is on a block zoned residential, commercial, harbor or
// civic (the Cottage, Merchant and Temple quarters and the Harbour, wc3town.js ZONES) in place of a tower, or anywhere
// Change look makes it one. Each quarter is a set of five kinds, each described once, as a build: what solids it's made
// of (boxes, round shafts, gabled roofs, pyramids, balls, barrels; squares round its middle, +x and +y toward you,
// pixels up) for its stage. That one description is put three ways: recorded (its massing, its apex: for its shadow,
// its picture, what floats over it, its silhouette while it bakes), drawn flat in the field guide's ink (the stand-in
// with no WebGL, and while its 3D module loads), and put as solids into the bake (quarters.js). Everything about a
// quarter but its solids is here, so it can be worked out and tested without three.js.
//
// Each grows up the race's ladder as the works do (works-plan.js stageOf, §16.3): in scaffold to 60K (its walls going
// up in thirds), then a level more at 220K, 380K, 540K and 700K (each kind says what a level is: a storey, a wing, a
// taller tower), and its two annexes at 700K and 2M. Its tallest part stays under the guard tower's apex plus works-
// plan.js MARGIN, always under the castle's keep (§12). While its agent works, its motion is drawn live over it (each
// kind's own), its banner in its model's colour stirs over its door, its peasant hammers at its foot; after dark a
// lantern's lit by its door; in error, the race's flames.
import { iso, hash, glow, castShadow, faceCols, poly } from '../../../draw.js';
import { inkPoly, stroke, box } from '../../../fieldguide/ink.js';
import { dim, darkness, overNight } from '../../../fieldguide/dim.js';
import { lightOf } from './palettes.js';
import { stepAt, tierOf, peasantAt } from './tower-plan.js';
import { SIXTHS } from './ladder.js';
import { drawError } from './flame-plan.js';
import { coloursOf as worksColours, APEX_CAP } from './works-plan.js';

export { tierOf, APEX_CAP };

/** A level's height, as the kinds use it (a storey, pixels). */
export const LEVEL = 13;
/** The quarters' own colours beside the works' (works-plan.js coloursOf: the palette remaps its materials). */
const EXTRA = Object.freeze({
  slate: '#5d6470', redtile: '#b2573e', whitewash: '#f1ece2', lead: '#7d8790', gold: '#d6a548', water: '#4f86ab',
  hedge: '#4f7d43', glass: '#9fc4dc', bluepaint: '#3f6e9a', greenpaint: '#4f7d5a', redpaint: '#9a3a30', cream: '#ece2c6',
  rope: '#b49a6a', hull: '#5a3d24', marble: '#e9e6df', ochre: '#e2c68f',
});
/** Every colour a quarter's solids are in: palette p's, team's. */
export const coloursOf = (p, team) => ({ ...EXTRA, ...worksColours(p, team) });

/**
 * Where tokens put a quarter's building: { kind, tier (0, 1 at 700K, 2 at 2M), built (60K or more), floors (its walls'
 * thirds up while it's going up: 0–2), level (0 at 60K to 4 at 700K), annex (0, 1 at 700K, 2 at 2M), part (sixths of
 * what's going up: 0–5) }, as works-plan.js stageOf.
 */
export function stageOf(tokens, kind) {
  const { n, next } = stepAt(tokens);
  const part = Math.min(SIXTHS - 1, Math.floor(next * SIXTHS));
  if (n <= 3) return { kind, tier: 0, built: false, floors: n - 1, level: 0, annex: 0, part };
  if (n <= 7) return { kind, tier: 0, built: true, floors: 3, level: n - 4, annex: 0, part };
  return { kind, tier: n === 8 ? 1 : 2, built: true, floors: 3, level: 4, annex: n === 8 ? 1 : 2, part: 0 };
}

// ---------- the three ways a build is put ----------

/** Clips a putter at height lim: what's going up shows only as far as it's got. */
function clipTo(Q, lim) {
  if (!Number.isFinite(lim)) return Q;
  return {
    ...Q,
    box: (x, y, w, d, z, h, m, ink) => { if (z < lim - 0.05) Q.box(x, y, w, d, z, Math.min(h, lim - z), m, ink); },
    cyl: (x, y, r0, r1, z0, z1, m, ink) => { if (z0 < lim - 0.05) { const z = Math.min(z1, lim); Q.cyl(x, y, r0, r0 + (r1 - r0) * ((z - z0) / (z1 - z0 || 1)), z0, z, m, ink); } },
    gable: (x0, y0, w, d, z, h, m, alongY) => { if (z + h <= lim + 0.05) Q.gable(x0, y0, w, d, z, h, m, alongY); },
    pyr: (x, y, side, z0, h, m) => { if (z0 + h <= lim + 0.05) Q.pyr(x, y, side, z0, h, m); },
    ball: (x, y, z, r, m) => { if (z + r <= lim + 0.05) Q.ball(x, y, z, r, m); },
    barrel: (x, y, z = 0) => { if (z + 8 <= lim + 0.05) Q.barrel(x, y, z); },
  };
}

/** A putter that records each solid (its box round it, its material, its top): for the massing, the apex, the stand-in. */
function recorder() {
  const parts = [];
  const add = (p) => parts.push(p);
  return {
    parts,
    box: (x, y, w, d, z, h, m, ink = true) => add({ t: 'box', x, y, w, d, z, h, m, ink, top: z + h }),
    cyl: (x, y, r0, r1, z0, z1, m, ink = true) => add({ t: 'cyl', x: x - r0, y: y - r0, w: 2 * r0, d: 2 * r0, z: z0, h: z1 - z0, cx: x, cy: y, r0, r1, m, ink, top: z1 }),
    gable: (x0, y0, w, d, z, h, m, alongY = false) => add({ t: 'gable', x: x0, y: y0, w, d, z, h, m, alongY, top: z + h }),
    pyr: (x, y, side, z0, h, m) => add({ t: 'pyr', x: x - side / 2, y: y - side / 2, w: side, d: side, z: z0, h, m, top: z0 + h }),
    ball: (x, y, z, r, m) => add({ t: 'ball', x: x - r / 45, y: y - r / 45, w: (2 * r) / 45, d: (2 * r) / 45, z: z - r, h: 2 * r, cx: x, cy: y, cz: z, r, m, top: z + r }),
    barrel: (x, y, z = 0) => add({ t: 'cyl', x: x - 0.09, y: y - 0.09, w: 0.18, d: 0.18, z, h: 8, cx: x, cy: y, r0: 0.09, r1: 0.09, m: 'barrel', ink: true, top: z + 8 }),
  };
}

/**
 * A point (x, y) about a building's middle, turned a quarter turn at a time (turn 0–3): what's built toward -x comes to
 * face -x, -y, +x or +y (a harbour building's water side, turned to its basin: §16.8).
 */
export function turnPt(turn, x, y) {
  switch (turn & 3) {
    case 1: return [-y, x];
    case 2: return [-x, -y];
    case 3: return [y, -x];
    default: return [x, y];
  }
}
/** A rectangle [x, y, w, d] about a building's middle, turned as turnPt: [x, y, w, d] again. */
export function turnRect(turn, x, y, w, d) {
  const [ax, ay] = turnPt(turn, x, y), [bx, by] = turnPt(turn, x + w, y + d);
  return [Math.min(ax, bx), Math.min(ay, by), Math.abs(bx - ax), Math.abs(by - ay)];
}
/** Putter Q, everything put into it turned (turnPt): a gable's ridge turned with it. */
function turned(Q, turn) {
  if (!(turn & 3)) return Q;
  const odd = (turn & 1) === 1;
  return {
    ...Q,
    box: (x, y, w, d, z, h, m, ink) => { const [a, b, c, e] = turnRect(turn, x, y, w, d); Q.box(a, b, c, e, z, h, m, ink); },
    cyl: (x, y, r0, r1, z0, z1, m, ink) => { const [a, b] = turnPt(turn, x, y); Q.cyl(a, b, r0, r1, z0, z1, m, ink); },
    gable: (x0, y0, w, d, z, h, m, alongY = false) => { const [a, b, c, e] = turnRect(turn, x0, y0, w, d); Q.gable(a, b, c, e, z, h, m, odd ? !alongY : alongY); },
    pyr: (x, y, side, z0, h, m) => { const [a, b] = turnPt(turn, x, y); Q.pyr(a, b, side, z0, h, m); },
    ball: (x, y, z, r, m) => { const [a, b] = turnPt(turn, x, y); Q.ball(a, b, z, r, m); },
    barrel: (x, y, z = 0) => { const [a, b] = turnPt(turn, x, y); Q.barrel(a, b, z); },
  };
}
/**
 * How many looks a lifted kind has (the art pass, #24: its own variants, VARIANTS of them; a kind not yet lifted, one).
 * Which a building wears is picked by its place, as the kinds are (st.variant). Each kind's build says what differs:
 * its roof's covering, its walls' colour, a piece placed or left out.
 */
export const VARIANTS = 3;
/** How a building stands where it is, as its look's name and its solids' key have it: its variant (v1, v2), turned (t1–t3), on dry ground (d). */
const sited = (st) => `${st.variant ? `v${st.variant}` : ''}${st.turn & 3 ? `t${st.turn & 3}` : ''}${st.strip === false ? 'd' : ''}`;
/**
 * The windows that glow after dark (at most two: the art pass, #24), of a stage's solids g: its lit windows ('lit') nearest
 * the view, so on a face that's seen. Kept on g.
 */
export function litOf(g) {
  if (g.lit) return g.lit;
  const near = (p) => p.x + p.w + p.y + p.d + p.z * 0.001;
  const lit = g.parts.filter((p) => p.m === 'lit').sort((a, b) => near(b) - near(a)), out = [];
  for (const p of lit) { if (out.length >= 2) break; if (!out.some((o) => Math.abs(o.x - p.x) + Math.abs(o.y - p.y) < 0.12 && Math.abs(o.z - p.z) < 3)) out.push(p); }
  return (g.lit = out);
}

/** Runs kind's build for stage st into putter Q, clipped while it's going up, and turned as it stands (st.turn). */
function run(set, st, Q) {
  const K = set.KINDS[st.kind];
  Q = turned(Q, st.turn || 0);
  if (!st.built) {
    const R = recorder();
    K.build(R, { ...st, built: true, level: 0, annex: 0 });
    const full = Math.max(0, ...R.parts.map((p) => p.top));
    const lim = Math.max(3, full * Math.min(1, (st.floors + st.part / SIXTHS) / 3));
    scaffold(Q, K.main, lim);
    Q = clipTo(Q, lim);
  }
  K.build(Q, st);
}
/** A timber scaffold round its main block ([x0, y0, w, d]) up to a little over lim: what's going up. */
function scaffold(Q, [x0, y0, w, d], lim) {
  const o = 0.06, [xa, ya, xb, yb] = [x0 - o, y0 - o, x0 + w + o, y0 + d + o], h = lim + 5;
  for (const [x, y] of [[xa, ya], [xb, ya], [xb, yb], [xa, yb]]) Q.box(x - 0.022, y - 0.022, 0.044, 0.044, 0, h, 'timber');
  for (const z of [h * 0.5, h - 1.4]) {
    Q.box(xa, yb - 0.018, xb - xa, 0.036, z, 1.4, 'timber');
    Q.box(xb - 0.018, ya, 0.036, yb - ya, z, 1.4, 'timber');
  }
}

/** Its solids drawn flat (painter's order: back to front) at map point (cx, cy) in colours, dimmed by k. */
export function drawFlat(ctx, cx, cy, parts, colours, k = 1) {
  const col = (m) => dim(shadeHex(colours[m] || '#c8c2b6', k));
  const sorted = parts.slice().sort((p, q) => p.x + p.y + p.w + p.d + p.z * 0.002 - (q.x + q.y + q.w + q.d + q.z * 0.002));
  for (const p of sorted) {
    const c = col(p.m);
    if (p.t === 'box' || p.t === 'cyl') box(ctx, cx + p.x, cy + p.y, p.w, p.d, p.h, faceCols(c), p.z);
    else if (p.t === 'gable') {
      const C = faceCols(c), [x0, y0, x1, y1] = [cx + p.x, cy + p.y, cx + p.x + p.w, cy + p.y + p.d], z = p.z, r = p.h;
      if (!p.alongY) {
        const ym = (y0 + y1) / 2;
        inkPoly(ctx, [iso(x0, y0, z), iso(x1, y0, z), iso(x1, ym, z + r), iso(x0, ym, z + r)], C.top);
        inkPoly(ctx, [iso(x1, y0, z), iso(x1, y1, z), iso(x1, ym, z + r)], C.right);
        inkPoly(ctx, [iso(x0, y1, z), iso(x1, y1, z), iso(x1, ym, z + r), iso(x0, ym, z + r)], C.left);
      } else {
        const xm = (x0 + x1) / 2;
        inkPoly(ctx, [iso(x0, y0, z), iso(x0, y1, z), iso(xm, y1, z + r), iso(xm, y0, z + r)], C.top);
        inkPoly(ctx, [iso(x0, y1, z), iso(x1, y1, z), iso(xm, y1, z + r)], C.left);
        inkPoly(ctx, [iso(x1, y0, z), iso(x1, y1, z), iso(xm, y1, z + r), iso(xm, y0, z + r)], C.right);
      }
    } else if (p.t === 'pyr') {
      const C = faceCols(c), [x0, y0, x1, y1] = [cx + p.x, cy + p.y, cx + p.x + p.w, cy + p.y + p.d], tip = iso((x0 + x1) / 2, (y0 + y1) / 2, p.z + p.h);
      inkPoly(ctx, [iso(x0, y1, p.z), iso(x1, y1, p.z), tip], C.left);
      inkPoly(ctx, [iso(x1, y0, p.z), iso(x1, y1, p.z), tip], C.right);
    } else if (p.t === 'ball') {
      const [bx, by] = iso(cx + p.cx, cy + p.cy, p.cz);
      ctx.beginPath(); ctx.arc(bx, by, p.r, 0, 7); ctx.fillStyle = c; ctx.fill(); stroke(ctx, c, 0.6);
    }
  }
}
const shadeHex = (h, k) => (k === 1 ? h : '#' + [1, 3, 5].map((i) => Math.round(parseInt(h.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join(''));

// ---------- a set ----------

const BUSY = new Set(['thinking', 'tool', 'responding']);
const SMOKE = '#8d8a86';
/** A puff at (x, y) on the screen, radius r, opacity a. */
export function puff(ctx, x, y, r, col, a) {
  const was = ctx.globalAlpha;
  ctx.globalAlpha = was * a; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = col; ctx.fill(); stroke(ctx, col, 0.6);
  ctx.globalAlpha = was;
}
/** Smoke rising from (x, y) on the screen (a chimney's): k its strength, ph its phase. */
export function plume(ctx, x, y, t, k = 1, ph = 0, rise = 26, col = SMOKE) {
  for (let i = 0; i < 4; i++) {
    const u = (t * 0.5 + i / 4 + ph * 0.13) % 1;
    puff(ctx, x + Math.sin(u * 5 + i) * 3 + u * 8, y - u * rise, (1.6 + u * 5) * (0.6 + 0.4 * k), dim(col), (0.2 + 0.4 * k) * (1 - u));
  }
}
/** Figures wandering over [x0, y0, x1, y1] round (cx, cy), k of them, in cols: while its agent works. */
export function folk(ctx, cx, cy, [x0, y0, x1, y1], k, t, seed, cols) {
  for (let i = 0; i < k; i++) {
    const a = t * 0.35 + i * 2.4 + seed;
    const gx = cx + x0 + (x1 - x0) * (0.5 + 0.42 * Math.sin(a * 0.7 + i)), gy = cy + y0 + (y1 - y0) * (0.5 + 0.42 * Math.cos(a * 0.5 + i * 1.3));
    const [px, py] = iso(gx, gy);
    ctx.fillStyle = dim(cols[i % cols.length]); ctx.fillRect(px - 1.2, py - 6, 2.4, 4.4);
    ctx.beginPath(); ctx.arc(px, py - 7.4, 1.3, 0, 7); ctx.fillStyle = dim('#e2b08a'); ctx.fill();
  }
}

/**
 * A quarter over its kinds: { name: { title, annexes: [at 700K, at 2M], door: [x, y] (on its front: its banner and its
 * lantern), main: [x0, y0, w, d] (its main block: the error's flames), variants? (how many looks: VARIANTS once it's
 * lifted), build(Q, st), live?(ctx, cx, cy, st, g, o) } }.
 * id: its bake keys' name for it. Returns everything wc3town.js asks of it.
 */
export function quarter(id, KINDS) {
  const NAMES = Object.freeze(Object.keys(KINDS));
  const TITLES = Object.freeze(Object.fromEntries(NAMES.map((k) => [k, KINDS[k].title])));
  const has = (kind) => NAMES.includes(kind);
  const set = { id, KINDS, NAMES, TITLES, has };
  const GEOMS = new Map();
  /** Its stage's solids recorded, and its apex: { parts, apex, L (its kind) }. */
  function geomOf(st) {
    const key = `${st.kind}|${st.built}|${st.floors}|${st.level}|${st.annex}|${st.part}${sited(st)}`;
    let g = GEOMS.get(key);
    if (!g) {
      const R = recorder();
      run(set, st, R);
      g = { parts: R.parts, apex: Math.max(4, ...R.parts.map((p) => p.top)), L: KINDS[st.kind] };
      if (GEOMS.size > 400) GEOMS.clear();
      GEOMS.set(key, g);
    }
    return g;
  }
  const stage = (tokens, kind) => stageOf(tokens, has(kind) ? kind : NAMES[0]);
  /** Its card's line (§10): its name (going up, in scaffold), and below 2M its next annex. */
  function line(tokens, kind) {
    const st = stage(tokens, kind), name = st.built ? TITLES[st.kind] : `${TITLES[st.kind]} going up`, cap = name[0].toUpperCase() + name.slice(1);
    if (st.annex >= 2) return cap;
    return `${cap} · ${KINDS[st.kind].annexes[st.annex]} at ${st.annex ? '2M' : '700K'}`;
  }
  /** Its massing as boxes (the bake's silhouette). */
  const massOf = (g) => g.parts.map((p) => ({ x: p.x, y: p.y, w: p.w, d: p.d, z: p.z, h: p.h, material: p.m }));
  /** Its shadow on its block, long by day and faint at night. */
  const drawShadow = (ctx, cx, cy, g) => castShadow(ctx, cx - 0.85, cy - 0.85, 1.7, 1.7, Math.max(16, g.apex * 0.55 - 18), 0.22 * (1 - darkness() * 0.75));
  /** The bake key's stage part (quarters.js passes it to the bake's keys(), never a key by hand). */
  const lookName = (st, p = 'A') => `${p}.${id}.${st.kind}.${st.built ? `l${st.level}` : `f${st.floors}`}p${st.part}a${st.annex}${sited(st)}`;
  /** Runs its build into a putter (quarters.js's, putting solids). */
  const put = (Q, st) => run(set, st, Q);

  /**
   * Draws an agent's building at map point (cx, cy): tokens, vs, t, team, kind, palette, place (its own key), panel
   * (its picture: no peasant, nothing at work), turn (0–3: how it's turned where it stands, turnPt) and strip (false: it
   * keeps no strip of water of its own, a harbour building by its block's basin: §16.8) and variant (which of its kind's
   * looks: picked by its place). m: the 3D module (quarters.js) once loaded; till then (and with no WebGL) its solids
   * flat. Returns { st, g, top, spark }.
   */
  function drawAgent(ctx, cx, cy, { tokens = 0, vs = 'idle', t = 0, team, kind, palette = 'A', place = '', panel = false, turn = 0, strip = true, variant = 0 }, m = null) {
    const s0 = stage(tokens, kind), v = Math.abs(Math.floor(variant)) % (KINDS[s0.kind].variants || 1);
    const st = turn & 3 || strip === false || v ? { ...s0, turn: turn & 3, strip, variant: v } : s0, g = geomOf(st), busy = BUSY.has(vs) && !panel, asleep = vs === 'asleep', seed = hash(String(place)) % 97;
    if (!m || m.drawQuarter(ctx, cx, cy, set, st, g, { palette, team, place, asleep }) === false) drawFlat(ctx, cx, cy, g.parts, coloursOf(palette, team), asleep ? 0.6 : 1);
    const K = KINDS[st.kind], dark = darkness(), T = (dx, dy) => turnPt(st.turn || 0, dx, dy), door = T(...K.door);
    if (st.built && !asleep) {
      K.live?.(ctx, cx, cy, st, g, { t, busy, seed, dark, team, panel, T });
      const [x, y] = iso(cx + door[0] + 0.2, cy + door[1] + 0.04, 16), s = Math.sin(t * 2 + seed) * 1.2 * (busy ? 1 : 0.3);
      inkPoly(ctx, [[x, y], [x + 6, y + 3], [x + 6, y + 11 + s], [x + 3, y + 8.5 + s], [x, y + 8]], dim(team), dim(team), 0.6); // (its banner, in its model's colour: §11.2)
    }
    if (!st.built && busy) { // (dust off its walls going up)
      for (let i = 0; i < 4; i++) {
        const u = (t * 0.45 + i / 4 + seed * 0.13) % 1, p = iso(cx + Math.cos(i * 2.4) * 0.4, cy + Math.sin(i * 2.4) * 0.4, g.apex * 0.6 + u * 14);
        puff(ctx, p[0], p[1], 2.5 + u * 4, dim('#e4dccb'), 0.7 * (1 - u));
      }
    }
    if (dark > 0.05 && st.built && !asleep) { // (a lantern by its door, lit over the night: §11.1)
      const [lx, ly] = iso(cx + door[0] - 0.1, cy + door[1] + 0.03, 12);
      ctx.fillStyle = '#3a3530'; ctx.fillRect(lx - 1.6, ly - 3.2, 3.2, 4.6);
      overNight(ctx, (c) => { glow(c, lx, ly, 20, lightOf(palette, (0.6 * dark).toFixed(3))); c.fillStyle = lightOf(palette); c.fillRect(lx - 1, ly - 2.4, 2, 3); });
      if (!panel) for (const p of litOf(g)) { // (its lit windows, two at most, glowing as the castle's do)
        const [px, py] = iso(cx + p.x + p.w / 2, cy + p.y + p.d / 2, p.z + p.h * 0.6);
        overNight(ctx, (c) => glow(c, px, py, 7, lightOf(palette, (0.5 * dark).toFixed(3))));
      }
    }
    if (vs === 'error') { // (the shared flames on its main block, smoke off its top)
      const [x0, y0, w, d] = turnRect(st.turn || 0, ...K.main), zh = Math.min(g.apex, 40);
      drawError(ctx, [[x0 + w * 0.3, y0 + d + 0.02, zh * 0.4, 1.1], [x0 + w + 0.02, y0 + d * 0.5, zh * 0.65, 0.9], [x0 + w * 0.75, y0 + d + 0.02, zh * 0.9, 0.8]]
        .map(([x, y, z, s]) => [cx + x, cy + y, z, s]), iso(cx, cy, Math.max(20, Math.min(g.apex, 60)) + 10), t, m);
    }
    let spark = null;
    if (busy) { // (its peasant hammering at its foot)
      const fig = peasantAt(cx, cy, { r0: 0.78, rAt: () => 0.78, zb: 0 }, t, seed);
      if (m) m.drawPeasant(ctx, fig, team, t, seed);
      spark = iso(fig.wx, fig.wy, fig.z);
    }
    return { st, g, top: iso(cx, cy, g.apex)[1], spark };
  }
  return Object.assign(set, { stageOf: stage, geomOf, line, massOf, drawShadow, lookName, put, drawAgent });
}

export { drawFlat as flat, poly };
