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
import { quarter, LEVEL, VARIANTS, plume, folk } from './quarters-plan.js';
import { paneY, paneX, panesY, panesX, doorOnY, roof, thatch, stack, dormer, frameY, frameX, joistsY } from './house-kit.js';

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

// ---------- the five, lifted (the art pass, #24, #31) ----------

/** A lifted kind's look by its variant (its place's: quarters-plan.js VARIANTS): its roof, its walls, a piece placed or not. */
const look = (L, st) => L[(st.variant || 0) % L.length];
/** A roof as its covering wants it: thatch deep and rolled; tiles, slates and shingles with a ridge cap. */
const covered = (Q, walls, z, h, m, alongY = false) => (m === 'thatch' ? thatch(Q, walls, z, h, { alongY }) : roof(Q, walls, z, h, m, { alongY, eave: 0.06, drop: 2, ridge: m === 'redtile' ? 'brick' : 'darkstone' }));

const COTTAGE_LOOKS = [
  { roof: 'thatch', wall: 'whitewash', piece: 'stack' }, // (a second stack, at its far gable)
  { roof: 'redtile', wall: 'cream', piece: 'shutters' },
  { roof: 'slate', wall: 'stone', piece: 'woodpile' },
];
const cottageH = (st) => 11 + 2 * Math.min(st.level, 2);
const COTTAGE = {
  title: 'cottage', annexes: ['a vegetable patch', 'a barn'], door: [-0.1, 0.32], main: [-0.62, -0.38, 1.0, 0.7], variants: VARIANTS,
  build(Q, st) {
    const L = look(COTTAGE_LOOKS, st), h = cottageH(st), M = [-0.62, -0.38, 1.0, 0.7], [x0, y0, w, d] = M, yf = y0 + d;
    Q.box(x0 - 0.02, y0 - 0.02, w + 0.04, d + 0.04, 0, 2, 'plinth');
    Q.box(x0, y0, w, d, 2, h - 2, L.wall);
    doorOnY(Q, -0.1, yf, 0.15, 10);
    paneY(Q, 0.2, yf, 4, 0.13, 5);
    paneX(Q, y0 + 0.16, x0 + w, 4, 0.12, 5);
    covered(Q, M, h, 17, L.roof);
    stack(Q, x0 + w + 0.06, y0 + d / 2, 0, h + 23, 'stone', { w: 0.16, d: 0.22, pots: 2 }); // (its big stack at its gable end)
    if (st.level >= 1) { // (a wing to the front, its gable to the lane)
      const G = [x0 + 0.02, yf, 0.4, 0.28];
      Q.box(G[0], G[1], G[2], G[3], 2, h - 3, L.wall);
      paneY(Q, G[0] + 0.2, yf + G[3], 4, 0.12, 5);
      covered(Q, G, h - 1, 14, L.roof, true);
    }
    if (st.level >= 2) { Q.box(x0 - 0.22, y0 + 0.1, 0.22, d - 0.2, 0, 9, 'timber'); Q.gable(x0 - 0.22, y0 + 0.1, 0.22, d - 0.2, 9, 5, 'shingle', true); } // (a lean-to at its back gable)
    if (st.level >= 3) dormer(Q, 0.16, yf, h + 1, { wall: L.wall, roofM: L.roof }); // (a dormer over its door: a room in the roof)
    if (st.level >= 4) { for (const u of [-0.2, -0.02]) Q.box(u, yf + 0.13, 0.03, 0.03, 0, 9, 'timber'); roof(Q, [-0.2, yf, 0.21, 0.16], 9, 5, L.roof === 'thatch' ? 'thatch' : L.roof, { alongY: true, eave: 0.03, drop: 0 }); } // (its porch)
    if (L.piece === 'stack') stack(Q, x0 + 0.12, y0 + d / 2, h + 6, 14, 'brick');
    if (L.piece === 'shutters') for (const u of [0.2 - 0.105, 0.2 + 0.075]) Q.box(u, yf - 0.004, 0.03, 0.018, 3.4, 6.2, 'greenpaint', false);
    if (L.piece === 'woodpile') { Q.box(x0 + w + 0.02, 0.12, 0.12, 0.2, 0, 6, 'wood'); Q.box(x0 + w + 0.02, 0.12, 0.13, 0.21, 6, 1, 'crate', false); }
    hedge(Q, 'y', 0.84, -0.84, -0.22); hedge(Q, 'y', 0.84, 0.02, 0.84); hedge(Q, 'x', 0.84, -0.84, 0.84);
    if (st.annex >= 1) for (let i = 0; i < 4; i++) Q.box(0.06 + i * 0.16, 0.5, 0.1, 0.26, 0, 2.5, 'hedge', false); // (the vegetable patch, in rows)
    if (st.annex >= 2) { Q.box(-0.86, -0.86, 0.5, 0.34, 0, 14, 'wood'); roof(Q, [-0.86, -0.86, 0.5, 0.34], 14, 10, L.roof === 'thatch' ? 'thatch' : 'shingle', { eave: 0.04, drop: 1 }); } // (the barn, its eaves kept on its plot)
  },
  live(ctx, cx, cy, st, g, o) {
    smokeAt(ctx, cx, cy, [0.44, -0.03, cottageH(st) + 27], o);
    if (o.busy && !o.panel) folk(ctx, cx, cy, [0, 0.46, 0.8, 0.8], 2, o.t, o.seed, ['#6b4a2e', '#3f6e9a']);
  },
};

const TOWNHOUSE_LOOKS = [
  { roof: 'shingle', wall: 'plaster', piece: 'sign' }, // (a sign hung from a bracket)
  { roof: 'slate', wall: 'cream', piece: 'oriel' }, // (a bay window out over the street)
  { roof: 'redtile', wall: 'ochre', piece: 'dormer' }, // (a dormer out of its roof's side)
];
const townS = (st) => 2 + st.level;
const TOWN_J = 0.08; // (how far each floor's jettied out over the one below, toward the street: at most three)
const TOWNHOUSE = {
  title: 'townhouse', annexes: ['a shop front', 'a dovecote'], door: [-0.22, 0.5], main: [-0.42, -0.6, 0.78, 1.1], variants: VARIANTS,
  build(Q, st) {
    const L = look(TOWNHOUSE_LOOKS, st), n = townS(st), [x0, y0, w, d] = [-0.42, -0.6, 0.78, 1.1], H = LEVEL * n;
    const jet = (s) => Math.min(s, 3) * TOWN_J, xr = x0 + w; // (its front's reach at floor s; its side wall straight up)
    Q.box(x0, y0, w, d, 0, LEVEL, 'stone');
    doorOnY(Q, -0.22, y0 + d, 0.15, 10);
    paneY(Q, 0.14, y0 + d, 3, 0.2, 6); // (its shop window)
    for (let s = 1; s < n; s++) { // (each floor framed, jettied out over the one below toward the street)
      const o = jet(s), z = s * LEVEL, yf = y0 + d + o;
      Q.box(x0, y0, w, d + o, z, LEVEL, L.wall);
      joistsY(Q, x0, xr, yf, z + 1.8);
      frameY(Q, x0, xr, yf, z, LEVEL, 0.26);
      frameX(Q, y0, yf, xr, z, LEVEL, 0.3);
      panesY(Q, x0 + 0.06, xr - 0.06, yf, z + 4, 2, { w: 0.09, h: 6 });
      paneX(Q, y0 + d * 0.72 + o, xr, z + 4, 0.09, 6, null);
    }
    const o = jet(n - 1), top = [x0, y0, w, d + o];
    covered(Q, top, H, 26, L.roof, true); // (its steep gable to the street)
    paneY(Q, x0 + w / 2, y0 + d + o, H + 4, 0.09, 7); // (a light in its gable)
    Q.box(xr, y0 + 0.24, 0.12, 0.26, 0, H + 6, 'brick'); // (its chimney breast up its side wall, and its stack over the eaves)
    stack(Q, xr + 0.06, y0 + 0.37, H + 6, 18, 'brick', { w: 0.12, d: 0.2, pots: 2 });
    if (L.piece === 'sign') { Q.box(x0 + w + 0.03, y0 + d + 0.02, 0.15, 0.02, LEVEL + 5, 1.2, 'iron', false); Q.box(x0 + w + 0.1, y0 + d + 0.01, 0.1, 0.02, LEVEL - 3, 7, 'wood', false); }
    if (L.piece === 'oriel') { const yo = y0 + d + jet(1); Q.box(x0 + 0.42, yo, 0.24, 0.08, LEVEL + 2, 9, L.wall); paneY(Q, x0 + 0.54, yo + 0.08, LEVEL + 4, 0.16, 6); Q.box(x0 + 0.41, yo, 0.26, 0.1, LEVEL + 11, 1.5, L.roof === 'redtile' ? 'brick' : 'darkstone', false); }
    if (L.piece === 'dormer') dormer(Q, y0 + d * 0.75, xr, H + 2, { face: 'x', wall: L.wall, roofM: L.roof });
    if (st.annex >= 1) { Q.box(x0 + 0.04, y0 + d, w - 0.08, 0.14, 9, 1.4, 'team'); Q.box(x0 + 0.04, y0 + d + 0.13, w - 0.08, 0.02, 6, 3, 'team', false); for (const u of [0.16, 0.6]) Q.box(x0 + u, y0 + d + 0.02, 0.06, 0.12, 0, 3, 'crate'); } // (a shop front: its awning, its wares)
    if (st.annex >= 2) { Q.box(0.5, 0.4, 0.06, 0.06, 0, 20, 'beam'); Q.box(0.4, 0.3, 0.26, 0.26, 20, 10, 'whitewash'); Q.pyr(0.53, 0.43, 0.32, 30, 10, L.roof === 'thatch' ? 'shingle' : L.roof); } // (a dovecote on its post)
  },
  live(ctx, cx, cy, st, g, o) { smokeAt(ctx, cx, cy, [0.42, -0.23, LEVEL * townS(st) + 28], o); },
};

const TENEMENT_LOOKS = [
  { roofs: ['shingle', 'redtile', 'shingle'], walls: ['plaster', 'cream', 'plaster'], piece: 'awning' }, // (an awning over a shop on the corner)
  { roofs: ['slate', 'slate', 'slate'], walls: ['ochre', 'plaster', 'cream'], piece: 'hoist' }, // (a hoist beam at the middle gable)
  { roofs: ['redtile', 'shingle', 'redtile'], walls: ['cream', 'whitewash', 'ochre'], piece: 'boxes' }, // (window boxes)
];
const tenS = (st) => 2 + st.level;
const TEN_J = 0.05; // (each floor out over the one below: at most four)
const TENEMENT = {
  title: 'tenement row', annexes: ['a well', 'a bakehouse'], door: [-0.48, 0.3], main: [-0.84, -0.3, 1.5, 0.6], variants: VARIANTS,
  build(Q, st) {
    const L = look(TENEMENT_LOOKS, st), n = tenS(st), w = 0.5, y0 = -0.3, d = 0.6;
    for (let i = 0; i < 3; i++) { // (three houses in a row, the middle one a floor higher)
      const x0 = -0.84 + i * w, ns = n + (i === 1 ? 1 : 0);
      Q.box(x0, y0, w, d, 0, LEVEL, 'stone');
      doorOnY(Q, x0 + 0.36, y0 + d, 0.12, 9);
      paneY(Q, x0 + 0.14, y0 + d, 3, 0.1, 5);
      for (let s = 1; s < ns; s++) {
        const o = Math.min(s, 4) * TEN_J, z = s * LEVEL;
        Q.box(x0, y0, w, d + o, z, LEVEL, L.walls[i]);
        frameY(Q, x0 + 0.02, x0 + w - 0.02, y0 + d + o, z, LEVEL, 0.24);
        paneY(Q, x0 + w / 2, y0 + d + o, z + 4, 0.1, 6);
      }
      const o = Math.min(ns - 1, 4) * TEN_J, H = ns * LEVEL;
      covered(Q, [x0 + 0.01, y0, w - 0.02, d + o], H, i === 1 ? 22 : 18, L.roofs[i], true);
      stack(Q, x0 + 0.07, y0 + 0.1, H - 2, 16, 'brick');
    }
    frameX(Q, y0, y0 + d, 0.66, LEVEL, (n - 1) * LEVEL, 0.3); // (the row's end wall, framed)
    panesX(Q, y0 + 0.08, y0 + d - 0.08, 0.66, 3, 2, { h: 5, frame: null });
    const yf1 = y0 + d + TEN_J; // (the first floor's front)
    if (L.piece === 'awning') { Q.box(-0.84, y0 + d, 0.3, 0.13, 8, 1.2, 'canvas', false); Q.box(-0.84, y0 + d + 0.12, 0.3, 0.02, 6, 2.4, 'redpaint', false); }
    if (L.piece === 'hoist') { const om = Math.min(n, 4) * TEN_J; Q.box(-0.105, y0 + d + om - 0.02, 0.03, 0.18, (n + 1) * LEVEL - 4, 2, 'beam', false); }
    if (L.piece === 'boxes') for (let i = 0; i < 3; i++) Q.box(-0.84 + i * w + 0.14, yf1, 0.22, 0.05, LEVEL + 1.5, 2, 'hedge', false);
    if (st.annex >= 1) { Q.cyl(0.4, 0.62, 0.12, 0.12, 0, 6, 'stone'); for (const v of [-0.1, 0.1]) Q.box(0.4 + v - 0.015, 0.6, 0.03, 0.03, 6, 12, 'beam'); Q.gable(0.26, 0.56, 0.28, 0.12, 18, 5, 'shingle'); } // (the well)
    if (st.annex >= 2) { Q.box(-0.84, 0.44, 0.5, 0.4, 0, 12, 'brick'); Q.gable(-0.84, 0.44, 0.5, 0.4, 12, 8, 'redtile'); stack(Q, -0.4, 0.64, 12, 14); } // (the bakehouse)
  },
  live(ctx, cx, cy, st, g, o) {
    smokeAt(ctx, cx, cy, [-0.77, -0.2, LEVEL * tenS(st) + 18], o);
    smokeAt(ctx, cx, cy, [0.23, -0.2, LEVEL * tenS(st) + 18], o, 3);
    if (st.annex >= 2) smokeAt(ctx, cx, cy, [-0.4, 0.64, 30], { ...o, busy: true }, 5);
  },
};

const ALMSHOUSE_LOOKS = [
  { roof: 'slate', wall: 'stone', piece: 'lamp' }, // (a lamp at its gate)
  { roof: 'redtile', wall: 'whitewash', piece: 'bench' }, // (a bench in its court)
  { roof: 'shingle', wall: 'cream', piece: 'pump' }, // (a pump in its court)
];
const almsLen = (st) => 0.9 + 0.1 * Math.min(st.level, 4); // (its gate at most 0.78 out: inside its plot)
const almsCote = (st) => 26 + 8 * st.level;
const ALMSHOUSE = {
  title: 'almshouse', annexes: ['a herb garden', 'a chapel'], door: [0, 0.56], main: [-0.8, -0.8, 1.6, 0.4], variants: VARIANTS,
  build(Q, st) {
    const L = look(ALMSHOUSE_LOOKS, st), Lr = almsLen(st), h = 12;
    // its back range and two side ranges round the court, the gate in the front wall
    for (const [x0, y0, w, d, along] of [[-Lr / 2 - 0.2, -0.8, Lr + 0.4, 0.36, false], [-Lr / 2 - 0.2, -0.44, 0.34, Lr - 0.1, true], [Lr / 2 - 0.14, -0.44, 0.34, Lr - 0.1, true]]) {
      Q.box(x0, y0, w, d, 0, h, L.wall);
      covered(Q, [x0, y0, w, d], h, 9, L.roof, along);
    }
    const k = 3 + Math.min(st.level, 2); // (a door to each room along the back range, a light beside it)
    for (let i = 0; i < k; i++) { const u = -Lr / 2 + ((i + 0.5) * Lr) / k; doorOnY(Q, u - 0.05, -0.44, 0.08, 8); paneY(Q, u + 0.06, -0.44, 4, 0.06, 4, null); }
    panesX(Q, -0.4, -0.44 + Lr - 0.14, Lr / 2 + 0.2, 4, 3, { h: 4, frame: null });
    for (let i = 0; i < 4; i++) stack(Q, -Lr / 2 + i * (Lr / 3), -0.62, h + 4, 7, 'stone', { w: 0.1, pots: 0 });
    const yf = -0.44 + Lr - 0.1;
    Q.box(-Lr / 2 + 0.14, yf - 0.06, Lr - 0.28, 0.06, 0, 6, L.wall); // (its front wall)
    // the gatehouse, its bell-cote over it
    const c = almsCote(st);
    Q.box(-0.12, yf - 0.16, 0.24, 0.22, 0, c, 'stone');
    doorOnY(Q, 0, yf + 0.06, 0.12, 10);
    Q.box(-0.1, yf - 0.14, 0.2, 0.18, c, 1.5, 'darkstone');
    Q.pyr(0, yf - 0.05, 0.28, c + 9, 10, L.roof === 'thatch' ? 'shingle' : L.roof);
    for (const u of [-0.08, 0.08]) Q.box(u - 0.02, yf - 0.07, 0.04, 0.04, c, 9, 'stone');
    if (L.piece === 'lamp') { Q.box(0.2, yf + 0.02, 0.03, 0.03, 0, 12, 'iron'); Q.box(0.185, yf + 0.005, 0.06, 0.06, 12, 3, 'lit', false); }
    if (L.piece === 'bench') Q.box(-0.26, -0.3, 0.3, 0.07, 0, 3, 'wood');
    if (L.piece === 'pump') { Q.box(0.18, -0.26, 0.06, 0.06, 0, 9, 'iron'); Q.box(0.14, -0.27, 0.12, 0.02, 8, 1, 'iron', false); }
    if (st.annex >= 1) for (let i = 0; i < 3; i++) Q.box(-0.3 + i * 0.22, -0.2, 0.14, Lr - 0.7, 0, 2.5, 'hedge', false); // (the herb garden in its court)
    if (st.annex >= 2) { Q.box(0.5, 0.36, 0.34, 0.48, 0, 18, 'stone'); covered(Q, [0.5, 0.36, 0.34, 0.48], 18, 12, L.roof, true); panesX(Q, 0.42, 0.78, 0.84, 6, 2, { w: 0.08, h: 9 }); } // (the chapel)
  },
  live(ctx, cx, cy, st, g, o) { // (its bell, swinging while its agent works)
    const Lr = almsLen(st), yf = -0.44 + Lr - 0.1, c = almsCote(st), [bx, by] = iso(cx, cy + yf - 0.05, c + 6);
    const a = o.busy ? Math.sin(o.t * 3 + o.seed) * 0.6 : 0;
    ctx.beginPath(); ctx.moveTo(bx, by - 2); ctx.lineTo(bx + Math.sin(a) * 4, by + Math.cos(a) * 4 - 2); stroke(ctx, dim('#3a3530'), 0.8);
    ctx.beginPath(); ctx.arc(bx + Math.sin(a) * 4, by + Math.cos(a) * 4, 2.2, 0, 7); ctx.fillStyle = dim('#c99a3c'); ctx.fill();
  },
};

const MANOR_LOOKS = [
  { roof: 'slate', wall: 'stone', piece: 'finials' }, // (stone balls on its gables)
  { roof: 'shingle', wall: 'plaster', piece: 'bay' }, // (its upper floor framed; a bay window on its wing)
  { roof: 'redtile', wall: 'cream', piece: 'sundial' }, // (a sundial before its door)
];
const manorS = (st) => (st.level >= 3 ? 3 : 2);
const manorT = (st) => 40 + 18 * st.level;
const MANOR = {
  title: 'manor house', annexes: ['a stable', 'a walled garden'], door: [-0.03, 0.4], main: [-0.72, -0.62, 1.2, 0.86], variants: VARIANTS,
  build(Q, st) {
    const L = look(MANOR_LOOKS, st), n = manorS(st), H = n * LEVEL, hall = [-0.72, -0.62, 1.2, 0.86], [x0, y0, w, d] = hall, yf = y0 + d;
    Q.box(x0 - 0.02, y0 - 0.02, w + 0.04, d + 0.04, 0, 4, 'plinth');
    Q.box(x0, y0, w, d, 4, H - 4, L.wall);
    for (let s = 0; s < n; s++) panesY(Q, -0.3, 0.26, yf, s * LEVEL + 4, 2, { h: 6 }); // (its hall's front, between its wing and its tower)
    panesX(Q, y0 + 0.06, y0 + 0.5, x0 + w, 4, 2, { h: 6, frame: null });
    covered(Q, hall, H, 20, L.roof);
    stack(Q, x0 + 0.24, y0 + 0.22, H + 2, 20, 'stone', { w: 0.12, d: 0.24, pots: 2 }); // (its tall stacks, clustered)
    stack(Q, x0 + w - 0.3, y0 + 0.22, H + 2, 20, 'stone', { w: 0.12, d: 0.24, pots: 2 });
    // its cross-wing, out to the front, its gable to the drive
    const G = [x0, yf, 0.42, 0.44];
    Q.box(G[0], G[1], G[2], G[3], 4, H - 4, L.wall);
    for (let s = 0; s < n; s++) paneY(Q, G[0] + 0.21, yf + G[3], s * LEVEL + 4, 0.14, 6);
    covered(Q, G, H, 20, L.roof, true);
    if (L.wall === 'plaster') for (let s = 1; s < n; s++) { frameY(Q, G[0], G[0] + G[2], yf + G[3], s * LEVEL, LEVEL, 0.21); frameY(Q, -0.3, 0.26, yf, s * LEVEL, LEVEL, 0.28); }
    // its porch, a floor and a half, its door
    Q.box(-0.16, yf, 0.26, 0.16, 0, 18, 'stone');
    doorOnY(Q, -0.03, yf + 0.16, 0.13, 11);
    covered(Q, [-0.16, yf, 0.26, 0.16], 18, 7, L.roof, true);
    // its tower at the front corner, higher with each level, under its cap
    const T = manorT(st), [tx, ty] = [x0 + w + 0.02, yf - 0.12];
    Q.box(tx - 0.2, ty - 0.2, 0.4, 0.4, 0, T, 'stone');
    for (let z = 14; z < T - 6; z += 14) { Q.box(tx + 0.19, ty - 0.05, 0.02, 0.1, z, 6, 'slit', false); Q.box(tx - 0.05, ty + 0.19, 0.1, 0.02, z, 6, 'slit', false); }
    paneY(Q, tx, ty + 0.2, T - 12, 0.1, 6, null);
    Q.box(tx - 0.22, ty - 0.22, 0.44, 0.44, T, 2, 'darkstone');
    Q.pyr(tx, ty, 0.44, T + 2, 22, L.roof === 'redtile' ? 'slate' : L.roof);
    if (L.piece === 'finials') for (const [bx, by, bz] of [[G[0] + 0.21, yf + G[3] + 0.02, H + 21], [-0.03, yf + 0.18, 26]]) Q.ball(bx, by, bz, 1.6, 'stone');
    if (L.piece === 'bay') { Q.box(G[0] + 0.08, yf + G[3], 0.26, 0.08, 2, 11, L.wall); paneY(Q, G[0] + 0.21, yf + G[3] + 0.08, 4, 0.18, 6); }
    if (L.piece === 'sundial') { Q.cyl(-0.03, yf + 0.36, 0.05, 0.04, 0, 6, 'stone'); Q.box(-0.06, yf + 0.33, 0.06, 0.06, 6, 0.6, 'bronze', false); }
    if (st.annex >= 1) { Q.box(0.52, -0.84, 0.32, 0.6, 0, 13, 'timber'); Q.gable(0.52, -0.84, 0.32, 0.6, 13, 9, 'thatch', true); for (const v of [-0.74, -0.54, -0.34]) Q.box(0.83, v, 0.02, 0.12, 0, 9, 'door', false); } // (the stable)
    if (st.annex >= 2) { hedge(Q, 'y', 0.86, -0.1, 0.86, 7); hedge(Q, 'x', 0.86, 0.36, 0.86, 7); Q.box(0.36, 0.56, 0.14, 0.14, 0, 3, 'water'); } // (the walled garden, its pool)
  },
  live(ctx, cx, cy, st, g, o) { // (its pennant on the tower, in its model's colour)
    const [px, py] = iso(cx + 0.5, cy + 0.12, manorT(st) + 24);
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, py - 12); stroke(ctx, dim('#4a3420'), 0.8);
    const f = o.busy ? Math.sin(o.t * 4 + o.seed) * 1.6 : 0.6, out = o.busy ? 11 : 5;
    inkPoly(ctx, [[px, py - 12], [px + out, py - 10 + f], [px, py - 7]], dim(o.team), dim(o.team), 0.6);
  },
};

export const HOMES = quarter('homes', { cottage: COTTAGE, townhouse: TOWNHOUSE, tenement: TENEMENT, almshouse: ALMSHOUSE, manor: MANOR });
export default HOMES;
