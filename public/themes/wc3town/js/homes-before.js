// THE ART PASS (#31), on its branch only: the Cottage quarter as it was before its lift, for the dev page's before=1
// (test-quarters.html). Removed once the owner signs the lift off.
// Human's homes: what an agent is on a block in the Cottage quarter (zoned residential) in place
// of a tower, or anywhere Change look makes it one. Five kinds, each a build for quarters-plan.js (which grows, draws,
// bakes and measures them as the works are):
//   cottage     whitewashed walls under thatch, its chimney at the gable end, a hedge round its garden;
//               a level more: its walls a little higher, then a lean-to, a porch;      annexes: a vegetable patch, a barn
//   townhouse   a stone ground floor, timber-framed plaster floors over it, its gable to the street;
//               a level more: a storey more;                                            annexes: a shop front, a dovecote
//   tenement    a row of three jettied houses, each floor out over the one below, their gables to the street;
//               a level more: a storey more on each;                                    annexes: a well, a bakehouse
//   almshouse   a low range of rooms round a court, the bell-cote over its gate;
//               a level more: its ranges longer, its bell-cote higher;                  annexes: a herb garden, a chapel
//   manor       a stone house of two floors, its tower at the corner, a slate roof;
//               a level more: its tower higher, then a third floor;                     annexes: a stable, a walled garden
// Its motion, live over it while its agent works: the chimneys smoke, the almshouse's bell swings, the manor's pennant
// flies in its model's colour, folk come and go in the cottage's garden.
import { iso } from '../../../draw.js';
import { stroke, inkPoly } from '../../../fieldguide/ink.js';
import { dim } from '../../../fieldguide/dim.js';
import { quarter, LEVEL, plume, folk } from './quarters-plan.js';

/** Windows (dark slits) along a +y face at y, from x0 to x1, k of them, from z up h. */
export const windowsY = (Q, x0, x1, y, z, k, h = 6, m = 'slit') => { const s = (x1 - x0) / k; for (let i = 0; i < k; i++) Q.box(x0 + s * (i + 0.3), y - 0.01, s * 0.4, 0.02, z, h, m, false); };
/** And along a +x face at x, from y0 to y1. */
export const windowsX = (Q, y0, y1, x, z, k, h = 6, m = 'slit') => { const s = (y1 - y0) / k; for (let i = 0; i < k; i++) Q.box(x - 0.01, y0 + s * (i + 0.3), 0.02, s * 0.4, z, h, m, false); };
/** A door on a +y face at y, centred on x, w wide, h high. */
export const doorY = (Q, x, y, w = 0.16, h = 11) => Q.box(x - w / 2, y - 0.01, w, 0.02, 0, h, 'door', false);
/** Timber framing on a +y face: posts every step from x0 to x1, a rail at the top and bottom, from z up h. */
export function framingY(Q, x0, x1, y, z, h, step = 0.2) {
  for (let x = x0; x <= x1 + 0.001; x += step) Q.box(x - 0.015, y - 0.01, 0.03, 0.02, z, h, 'beam', false);
  for (const zz of [z, z + h - 1.2]) Q.box(x0, y - 0.01, x1 - x0, 0.02, zz, 1.2, 'beam', false);
}
/** And on a +x face. */
export function framingX(Q, y0, y1, x, z, h, step = 0.2) {
  for (let y = y0; y <= y1 + 0.001; y += step) Q.box(x - 0.01, y - 0.015, 0.02, 0.03, z, h, 'beam', false);
  for (const zz of [z, z + h - 1.2]) Q.box(x - 0.01, y0, 0.02, y1 - y0, zz, 1.2, 'beam', false);
}
/** A chimney at (x, y) from z up h. */
export const chimney = (Q, x, y, z, h, m = 'brick') => { Q.box(x - 0.06, y - 0.06, 0.12, 0.12, z, h, m); Q.box(x - 0.075, y - 0.075, 0.15, 0.15, z + h - 2, 2, m); };
/** A hedge along y from x0 to x1 (or along x: face 'x'), h high. */
export const hedge = (Q, face, at, a0, a1, h = 5) => (face === 'y' ? Q.box(a0, at - 0.04, a1 - a0, 0.08, 0, h, 'hedge') : Q.box(at - 0.04, a0, 0.08, a1 - a0, 0, h, 'hedge'));

/** Smoke from a chimney at (x, y, z) round (cx, cy). */
const smokeAt = (ctx, cx, cy, [x, y, z], o, ph = 0) => { if (o.busy || o.t % 9 < 3) plume(ctx, ...iso(cx + x, cy + y, z), o.t, o.busy ? 1 : 0.3, o.seed + ph); };

// ---------- the five ----------

const cottageH = (st) => 14 + 3 * Math.min(st.level, 2);
const COTTAGE = {
  title: 'cottage', annexes: ['a vegetable patch', 'a barn'], door: [-0.1, 0.32], main: [-0.62, -0.38, 1.0, 0.7],
  build(Q, st) {
    const h = cottageH(st), [x0, y0, w, d] = [-0.62, -0.38, 1.0, 0.7];
    Q.box(x0 - 0.02, y0 - 0.02, w + 0.04, d + 0.04, 0, 3, 'plinth');
    Q.box(x0, y0, w, d, 3, h - 3, 'whitewash');
    doorY(Q, -0.1, y0 + d, 0.16, 11);
    windowsY(Q, x0 + 0.06, x0 + 0.36, y0 + d, 5, 1);
    windowsY(Q, x0 + 0.6, x0 + w - 0.06, y0 + d, 5, 1);
    windowsX(Q, y0 + 0.1, y0 + d - 0.1, x0 + w, 5, 2);
    Q.gable(x0, y0, w, d, h, 16, 'thatch');
    chimney(Q, x0 + w - 0.1, y0 + d / 2, h + 6, 14);
    if (st.level >= 3) { Q.box(x0 + w, y0 + 0.1, 0.32, d - 0.2, 0, 11, 'timber'); Q.gable(x0 + w, y0 + 0.1, 0.32, d - 0.2, 11, 6, 'shingle', true); } // (its lean-to)
    if (st.level >= 4) { Q.box(-0.24, y0 + d, 0.28, 0.16, 0, 10, 'timber'); Q.gable(-0.24, y0 + d, 0.28, 0.16, 10, 5, 'thatch', true); } // (its porch)
    hedge(Q, 'y', 0.84, -0.84, -0.22); hedge(Q, 'y', 0.84, 0.02, 0.84); hedge(Q, 'x', 0.84, -0.84, 0.84);
    if (st.annex >= 1) for (let i = 0; i < 4; i++) Q.box(0.06 + i * 0.16, 0.5, 0.1, 0.26, 0, 2.5, 'hedge', false); // (the vegetable patch, in rows)
    if (st.annex >= 2) { Q.box(-0.86, -0.86, 0.5, 0.34, 0, 14, 'wood'); Q.gable(-0.86, -0.86, 0.5, 0.34, 14, 10, 'thatch'); }
  },
  live(ctx, cx, cy, st, g, o) {
    smokeAt(ctx, cx, cy, [0.28, -0.03, cottageH(st) + 22], o);
    if (o.busy && !o.panel) folk(ctx, cx, cy, [0, 0.46, 0.8, 0.8], 2, o.t, o.seed, ['#6b4a2e', '#3f6e9a']);
  },
};

const townS = (st) => 2 + st.level;
const TOWNHOUSE = {
  title: 'townhouse', annexes: ['a shop front', 'a dovecote'], door: [-0.04, 0.5], main: [-0.42, -0.6, 0.78, 1.1],
  build(Q, st) {
    const n = townS(st), [x0, y0, w, d] = [-0.42, -0.6, 0.78, 1.1], H = LEVEL * n;
    Q.box(x0, y0, w, d, 0, LEVEL, 'stone');
    doorY(Q, -0.04, y0 + d, 0.16, 11);
    windowsX(Q, y0 + 0.1, y0 + d - 0.1, x0 + w, 4, 3);
    for (let s = 1; s < n; s++) { // (each floor jettied a little over the one below, framed)
      const o = Math.min(s, 2) * 0.03, z = s * LEVEL;
      Q.box(x0 - o, y0, w + 2 * o, d + o, z, LEVEL, 'plaster');
      framingY(Q, x0 - o, x0 + w + o, y0 + d + o, z, LEVEL, 0.195);
      framingX(Q, y0, y0 + d + o, x0 + w + o, z, LEVEL, 0.22);
      windowsY(Q, x0, x0 + w, y0 + d + o, z + 4, 2, 5, 'glass');
    }
    const o = Math.min(n - 1, 2) * 0.03;
    Q.gable(x0 - o, y0, w + 2 * o, d + o, H, 20, 'shingle', true); // (its gable to the street)
    chimney(Q, x0 + 0.12, y0 + 0.14, H + 4, 22);
    if (st.annex >= 1) { Q.box(x0 + 0.04, y0 + d, w - 0.08, 0.14, 9, 1.4, 'team'); Q.box(x0 + 0.04, y0 + d + 0.13, w - 0.08, 0.02, 6, 3, 'team', false); for (const u of [0.16, 0.6]) Q.box(x0 + u, y0 + d + 0.02, 0.06, 0.12, 0, 3, 'crate'); } // (a shop front: its awning, its wares)
    if (st.annex >= 2) { Q.box(0.5, 0.4, 0.06, 0.06, 0, 20, 'beam'); Q.box(0.4, 0.3, 0.26, 0.26, 20, 10, 'whitewash'); Q.pyr(0.53, 0.43, 0.32, 30, 10, 'shingle'); } // (a dovecote on its post)
  },
  live(ctx, cx, cy, st, g, o) { smokeAt(ctx, cx, cy, [-0.3, -0.46, LEVEL * townS(st) + 28], o); },
};

const tenS = (st) => 2 + st.level;
const TENEMENT = {
  title: 'tenement row', annexes: ['a well', 'a bakehouse'], door: [-0.5, 0.3], main: [-0.84, -0.3, 1.5, 0.6],
  build(Q, st) {
    const n = tenS(st), w = 0.5, y0 = -0.3, d = 0.6;
    for (let i = 0; i < 3; i++) {
      const x0 = -0.84 + i * w, mat = i === 1 ? 'cream' : 'plaster';
      Q.box(x0, y0, w, d, 0, LEVEL, 'stone');
      doorY(Q, x0 + 0.34, y0 + d, 0.12, 10);
      windowsY(Q, x0 + 0.02, x0 + 0.24, y0 + d, 4, 1);
      for (let s = 1; s < n; s++) {
        const o = Math.min(s, 3) * 0.035, z = s * LEVEL;
        Q.box(x0, y0, w, d + o, z, LEVEL, mat);
        framingY(Q, x0, x0 + w, y0 + d + o, z, LEVEL, 0.165);
        windowsY(Q, x0, x0 + w, y0 + d + o, z + 4, 2, 5, 'glass');
      }
      const o = Math.min(n - 1, 3) * 0.035;
      Q.gable(x0 + 0.01, y0, w - 0.02, d + o, n * LEVEL, 18, i === 1 ? 'redtile' : 'shingle', true);
      chimney(Q, x0 + 0.02, y0 + 0.1, n * LEVEL + 6, 14);
    }
    framingX(Q, y0, y0 + d, 0.66, LEVEL, (n - 1) * LEVEL, 0.2);
    windowsX(Q, y0 + 0.08, y0 + d - 0.08, 0.66, 4, 2);
    if (st.annex >= 1) { Q.cyl(0.4, 0.62, 0.12, 0.12, 0, 6, 'stone'); for (const v of [-0.1, 0.1]) Q.box(0.4 + v - 0.015, 0.6, 0.03, 0.03, 6, 12, 'beam'); Q.gable(0.26, 0.56, 0.28, 0.12, 18, 5, 'shingle'); } // (the well)
    if (st.annex >= 2) { Q.box(-0.84, 0.44, 0.5, 0.4, 0, 12, 'brick'); Q.gable(-0.84, 0.44, 0.5, 0.4, 12, 8, 'redtile'); chimney(Q, -0.4, 0.64, 12, 14); } // (the bakehouse)
  },
  live(ctx, cx, cy, st, g, o) {
    smokeAt(ctx, cx, cy, [-0.82, -0.2, LEVEL * tenS(st) + 20], o);
    smokeAt(ctx, cx, cy, [0.18, -0.2, LEVEL * tenS(st) + 20], o, 3);
    if (st.annex >= 2) smokeAt(ctx, cx, cy, [-0.4, 0.64, 26], { ...o, busy: true }, 5);
  },
};

const almsLen = (st) => 0.9 + 0.1 * Math.min(st.level, 4); // (its gate at most 0.78 out: inside its plot)
const almsCote = (st) => 26 + 8 * st.level;
const ALMSHOUSE = {
  title: 'almshouse', annexes: ['a herb garden', 'a chapel'], door: [0, 0.56], main: [-0.8, -0.8, 1.6, 0.4],
  build(Q, st) {
    const L = almsLen(st), h = 12;
    // its back range and two side ranges round the court, the gate in the front wall
    for (const [x0, y0, w, d, along] of [[-L / 2 - 0.2, -0.8, L + 0.4, 0.36, false], [-L / 2 - 0.2, -0.44, 0.34, L - 0.1, true], [L / 2 - 0.14, -0.44, 0.34, L - 0.1, true]]) {
      Q.box(x0, y0, w, d, 0, h, 'stone');
      Q.gable(x0, y0, w, d, h, 9, 'slate', along);
    }
    windowsY(Q, -L / 2, L / 2, -0.44, 4, 5);
    windowsX(Q, -0.4, -0.44 + L - 0.14, L / 2 + 0.2, 4, 4);
    for (let i = 0; i < 4; i++) chimney(Q, -L / 2 + i * (L / 3), -0.62, h + 4, 7);
    const yf = -0.44 + L - 0.1;
    Q.box(-L / 2 + 0.14, yf - 0.06, L - 0.28, 0.06, 0, 6, 'stone'); // (its front wall)
    // the gatehouse, its bell-cote over it
    const c = almsCote(st);
    Q.box(-0.12, yf - 0.16, 0.24, 0.22, 0, c, 'stone');
    doorY(Q, 0, yf + 0.06, 0.12, 10);
    Q.box(-0.1, yf - 0.14, 0.2, 0.18, c, 1.5, 'darkstone');
    Q.pyr(0, yf - 0.05, 0.28, c + 9, 10, 'slate');
    for (const u of [-0.08, 0.08]) Q.box(u - 0.02, yf - 0.07, 0.04, 0.04, c, 9, 'stone');
    if (st.annex >= 1) for (let i = 0; i < 3; i++) Q.box(-0.3 + i * 0.22, -0.3, 0.14, L - 0.6, 0, 2.5, 'hedge', false); // (the herb garden in its court)
    if (st.annex >= 2) { Q.box(0.5, 0.36, 0.34, 0.48, 0, 18, 'stone'); Q.gable(0.5, 0.36, 0.34, 0.48, 18, 12, 'slate', true); windowsX(Q, 0.42, 0.78, 0.84, 6, 2, 9, 'glass'); } // (the chapel)
  },
  live(ctx, cx, cy, st, g, o) { // (its bell, swinging while its agent works)
    const L = almsLen(st), yf = -0.44 + L - 0.1, c = almsCote(st), [bx, by] = iso(cx, cy + yf - 0.05, c + 6);
    const a = o.busy ? Math.sin(o.t * 3 + o.seed) * 0.6 : 0;
    ctx.beginPath(); ctx.moveTo(bx, by - 2); ctx.lineTo(bx + Math.sin(a) * 4, by + Math.cos(a) * 4 - 2); stroke(ctx, dim('#3a3530'), 0.8);
    ctx.beginPath(); ctx.arc(bx + Math.sin(a) * 4, by + Math.cos(a) * 4, 2.2, 0, 7); ctx.fillStyle = dim('#c99a3c'); ctx.fill();
  },
};

const manorS = (st) => (st.level >= 3 ? 3 : 2);
const manorT = (st) => 40 + 18 * st.level;
const MANOR = {
  title: 'manor house', annexes: ['a stable', 'a walled garden'], door: [-0.2, 0.42], main: [-0.72, -0.62, 1.2, 1.04],
  build(Q, st) {
    const n = manorS(st), H = n * LEVEL, [x0, y0, w, d] = [-0.72, -0.62, 1.2, 1.04];
    Q.box(x0 - 0.02, y0 - 0.02, w + 0.04, d + 0.04, 0, 4, 'plinth');
    Q.box(x0, y0, w, d, 4, H - 4, 'stone');
    for (let s = 1; s < n; s++) Q.box(x0 - 0.004, y0 - 0.004, w + 0.008, d + 0.008, s * LEVEL, 1, 'course', false);
    for (let s = 0; s < n; s++) { windowsY(Q, x0 + 0.04, x0 + w - 0.04, y0 + d, s * LEVEL + 4, 5, 6, 'glass'); windowsX(Q, y0 + 0.04, y0 + d - 0.04, x0 + w, s * LEVEL + 4, 4, 6, 'glass'); }
    doorY(Q, -0.2, y0 + d, 0.2, 12);
    Q.box(-0.34, y0 + d, 0.28, 0.08, 12, 1.6, 'stone');
    Q.gable(x0, y0, w, d, H, 20, 'slate');
    chimney(Q, x0 + 0.2, y0 + 0.3, H + 6, 18, 'stone');
    chimney(Q, x0 + w - 0.2, y0 + 0.3, H + 6, 18, 'stone');
    // its tower at the front corner, higher with each level, under a slate cap
    const T = manorT(st), [tx, ty] = [x0 + w + 0.02, y0 + d - 0.12];
    Q.box(tx - 0.2, ty - 0.2, 0.4, 0.4, 0, T, 'stone');
    for (let z = 14; z < T - 6; z += 14) { Q.box(tx + 0.19, ty - 0.05, 0.02, 0.1, z, 6, 'slit', false); Q.box(tx - 0.05, ty + 0.19, 0.1, 0.02, z, 6, 'slit', false); }
    Q.box(tx - 0.22, ty - 0.22, 0.44, 0.44, T, 2, 'darkstone');
    Q.pyr(tx, ty, 0.44, T + 2, 22, 'slate');
    if (st.annex >= 1) { Q.box(-0.86, 0.5, 0.7, 0.34, 0, 13, 'timber'); Q.gable(-0.86, 0.5, 0.7, 0.34, 13, 9, 'thatch'); for (const u of [-0.74, -0.52, -0.3]) Q.box(u, 0.83, 0.12, 0.02, 0, 9, 'door', false); } // (the stable)
    if (st.annex >= 2) { hedge(Q, 'y', 0.86, -0.1, 0.86, 7); hedge(Q, 'x', 0.86, 0.36, 0.86, 7); Q.box(0.3, 0.6, 0.14, 0.14, 0, 3, 'water'); } // (the walled garden, its pool)
  },
  live(ctx, cx, cy, st, g, o) { // (its pennant on the tower, in its model's colour)
    const [px, py] = iso(cx + 0.5, cy + 0.3, manorT(st) + 24);
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, py - 12); stroke(ctx, dim('#4a3420'), 0.8);
    const f = o.busy ? Math.sin(o.t * 4 + o.seed) * 1.6 : 0.6, out = o.busy ? 11 : 5;
    inkPoly(ctx, [[px, py - 12], [px + out, py - 10 + f], [px, py - 7]], dim(o.team), dim(o.team), 0.6);
  },
};

export const HOMES = quarter('homes-before', { cottage: COTTAGE, townhouse: TOWNHOUSE, tenement: TENEMENT, almshouse: ALMSHOUSE, manor: MANOR });
export default HOMES;
