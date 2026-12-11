// Human's civic buildings: what an agent is on a block in the Temple quarter (zoned civic) in
// place of a tower, or anywhere Change look makes it one. Five kinds, each a build for quarters-plan.js (which grows,
// draws, bakes and measures them as the works are), every one under the guard tower's apex plus the margin and so
// always under the castle's keep (§12):
//   chapel       a stone chapel, its belfry over the west door;
//                a level more: its belfry higher;                         annexes: a lychgate, a churchyard's stones
//   scriptorium  a long library of tall lancet windows, buttressed, its reading-room lantern on the roof;
//                a level more: its range longer, then higher;            annexes: a cloister walk, a bookbinder's shed
//   academy      a courtyard college: a gatehouse, ranges round a green;
//                a level more: a range more round its court, its gate higher; annexes: its clock over the gate, an observatory
//   infirmary    a long whitewashed hall, its herb garden, a well;
//                a level more: its hall longer, then a storey more;       annexes: a physic garden, a bathhouse
//   courthouse   a columned stone court on a flight of steps, a dome over it;
//                a level more: its dome higher;                           annexes: the stocks, a gaol
// Its motion, live over it while its agent works: the chapel's bell swings, a candle in the scriptorium's lantern,
// scholars on the academy's green, the infirmary's chimney, the court's scales over its door in its model's colour.
import { iso } from '../../../draw.js';
import { stroke, inkPoly } from '../../../fieldguide/ink.js';
import { dim } from '../../../fieldguide/dim.js';
import { quarter, LEVEL, plume, folk } from './quarters-plan.js';
import { windowsY, windowsX, doorY, chimney, hedge } from './homes-plan.js';

const FOLK = ['#2b2b33', '#5a3d24', '#3f6e9a', '#7a2a2a', '#4f7d5a'];
const buttressesY = (Q, x0, x1, y, k, h) => { for (let i = 0; i <= k; i++) Q.box(x0 + ((x1 - x0 - 0.06) * i) / k, y - 0.01, 0.06, 0.06, 0, h, 'stone'); };

// ---------- the five ----------

const belfry = (st) => 40 + 18 * Math.min(st.level, 4);
const CHAPEL = {
  title: 'chapel', annexes: ['a lychgate', "a churchyard's stones"], door: [0.42, 0.0], main: [-0.6, -0.3, 1.0, 0.6],
  build(Q, st) {
    const [x0, y0, w, d] = [-0.6, -0.3, 1.0, 0.6], H = 24;
    Q.box(x0, y0, w, d, 0, H, 'stone');
    buttressesY(Q, x0, x0 + w - 0.2, y0 + d, 3, H - 6);
    windowsY(Q, x0 + 0.06, x0 + w - 0.24, y0 + d + 0.05, 7, 3, 12, 'glass');
    Q.gable(x0, y0, w, d, H, 18, 'slate');
    Q.box(x0 - 0.22, y0 + 0.12, 0.22, d - 0.24, 0, 18, 'stone'); Q.gable(x0 - 0.22, y0 + 0.12, 0.22, d - 0.24, 18, 10, 'slate'); // (its apse)
    // its belfry over the west door, higher a level at a time
    const B = belfry(st), [bx, by] = [x0 + w + 0.04, 0];
    Q.box(bx - 0.18, by - 0.18, 0.36, 0.36, 0, B, 'stone');
    Q.box(bx + 0.17, by - 0.08, 0.02, 0.16, 0, 13, 'door', false);
    Q.box(bx + 0.17, by - 0.05, 0.02, 0.1, B - 14, 9, 'slit', false); Q.box(bx - 0.05, by + 0.17, 0.1, 0.02, B - 14, 9, 'slit', false); // (its louvres)
    Q.box(bx - 0.2, by - 0.2, 0.4, 0.4, B, 2, 'darkstone');
    Q.pyr(bx, by, 0.34, B + 2, 26, 'lead');
    Q.box(bx - 0.006, by - 0.006, 0.012, 0.012, B + 28, 6, 'gold'); Q.box(bx - 0.006, by - 0.04, 0.012, 0.08, B + 31.5, 1.2, 'gold', false); // (its cross)
    if (st.annex >= 1) { for (const u of [0.66, 0.86]) Q.box(u, 0.6, 0.05, 0.05, 0, 12, 'timber'); Q.gable(0.62, 0.56, 0.32, 0.12, 12, 6, 'shingle'); } // (a lychgate)
    if (st.annex >= 2) for (let i = 0; i < 6; i++) Q.box(-0.7 + (i % 3) * 0.26, 0.48 + Math.floor(i / 3) * 0.22, 0.08, 0.03, 0, 4 + (i % 2), 'stone'); // (the churchyard's stones)
  },
  live(ctx, cx, cy, st, g, o) { // (its bell, swinging while its agent works)
    const B = belfry(st), a = o.busy ? Math.sin(o.t * 3 + o.seed) * 0.6 : 0, [px, py] = iso(cx + 0.44, cy, B - 5);
    const bx = px + Math.sin(a) * 4, by = py + Math.cos(a) * 4;
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(bx, by); stroke(ctx, dim('#3a3530'), 0.6);
    inkPoly(ctx, [[bx - 2, by - 1], [bx + 2, by - 1], [bx + 3, by + 3], [bx - 3, by + 3]], dim('#b08a3c'), dim('#3a3530'), 0.5);
  },
};

const scrLen = (st) => 0.9 + 0.12 * Math.min(st.level, 2);
const scrH = (st) => 26 + 6 * Math.max(0, Math.min(st.level, 4) - 2);
const SCRIPTORIUM = {
  title: 'scriptorium', annexes: ['a cloister walk', "a bookbinder's shed"], door: [0.0, 0.2], main: [-0.6, -0.4, 1.1, 0.5],
  build(Q, st) {
    const L = scrLen(st), H = scrH(st), [x0, y0, w, d] = [-L / 2 - 0.1, -0.4, L, 0.5];
    Q.box(x0, y0, w, d, 0, H, 'stone');
    buttressesY(Q, x0, x0 + w, y0 + d, 5, H - 4);
    windowsY(Q, x0 + 0.04, x0 + w - 0.04, y0 + d + 0.05, 6, 5, H - 12, 'glass'); // (its lancets)
    windowsX(Q, y0 + 0.06, y0 + d - 0.06, x0 + w, 6, 2, H - 12, 'glass');
    doorY(Q, 0.0, y0 + d + 0.05, 0.12, 12);
    Q.gable(x0, y0, w, d, H, 16, 'slate');
    const lx = x0 + w / 2;
    Q.box(lx - 0.08, y0 + d / 2 - 0.08, 0.16, 0.16, H + 10, 8, 'glass'); Q.pyr(lx, y0 + d / 2, 0.2, H + 18, 10, 'lead'); // (its lantern)
    if (st.annex >= 1) { Q.box(x0, 0.2, w, 0.2, 0, 10, 'stone'); for (let i = 0; i < 6; i++) Q.box(x0 + 0.04 + (i * (w - 0.1)) / 5, 0.38, 0.03, 0.03, 0, 10, 'marble', false); Q.gable(x0, 0.2, w, 0.2, 10, 5, 'slate'); Q.box(x0, 0.4, w, 0.42, 0, 0.6, 'hedge', false); } // (a cloister walk round its garth)
    if (st.annex >= 2) { Q.box(0.5, -0.86, 0.34, 0.34, 0, 12, 'timber'); Q.gable(0.5, -0.86, 0.34, 0.34, 12, 7, 'thatch', true); chimney(Q, 0.76, -0.78, 16, 6, 'stone'); } // (a bookbinder's shed)
  },
  live(ctx, cx, cy, st, g, o) { // (a candle in its lantern, after dark or while its agent works)
    if (!o.lit && !o.busy) return;
    const L = scrLen(st), H = scrH(st), [x, y] = iso(cx - 0.1, cy - 0.15, H + 14), f = 0.7 + 0.3 * Math.sin(o.t * 9 + o.seed);
    ctx.fillStyle = `rgba(255,214,120,${(0.6 * f).toFixed(2)})`; ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill();
    void L;
  },
};

const ACADEMY = {
  title: 'academy', annexes: ['its clock over the gate', 'an observatory'], door: [0.1, 0.72], main: [-0.8, -0.8, 1.6, 1.6],
  build(Q, st) {
    const H = 2 * LEVEL + 2, t = 0.32, ranges = 1 + Math.min(st.level, 3);
    Q.box(-0.8, -0.8, 1.6, 1.6, 0, 0.6, 'hedge', false); // (its green)
    // ranges round its court, one more a level at a time: back, left, right, then the front with its gatehouse
    const R = [[-0.8, -0.8, 1.6, t, false], [-0.8, -0.8 + t, t, 1.6 - t, true], [0.8 - t, -0.8 + t, t, 1.6 - t, true], [-0.8 + t, 0.8 - t, 1.6 - 2 * t, t, false]];
    for (let i = 0; i < ranges; i++) {
      const [x, y, w, d, along] = R[i];
      Q.box(x, y, w, d, 0, H, 'stone');
      if (along) windowsX(Q, y + 0.04, y + d - 0.04, x + w, 6, 4, 6, 'glass'); else windowsY(Q, x + 0.04, x + w - 0.04, y + d, 6, 5, 6, 'glass');
      if (along) windowsX(Q, y + 0.04, y + d - 0.04, x + w, LEVEL + 5, 4, 6, 'glass'); else windowsY(Q, x + 0.04, x + w - 0.04, y + d, LEVEL + 5, 5, 6, 'glass');
      Q.gable(x, y, w, d, H, 14, 'slate', along);
    }
    // its gatehouse (with its first range, on the front edge until the front range comes)
    const [gx, gy] = [0.1, 0.62], G = H + 10 + 4 * Math.min(st.level, 4); // (higher a level at a time)
    Q.box(gx - 0.2, gy - 0.18, 0.4, 0.36, 0, G, 'stone');
    Q.box(gx - 0.07, gy + 0.17, 0.14, 0.02, 0, 14, 'door', false);
    for (const u of [-0.2, 0.15]) for (const v of [-0.18, 0.13]) Q.cyl(gx + u + 0.025, gy + v + 0.025, 0.04, 0.04, G - 6, G + 8, 'stone');
    Q.box(gx - 0.21, gy - 0.19, 0.42, 0.38, G, 2, 'darkstone');
    if (st.annex >= 1) { Q.cyl(gx, gy + 0.18, 0.08, 0.08, G - 12, G - 11, 'gold', false); Q.box(gx - 0.06, gy + 0.18, 0.12, 0.01, G - 16, 9, 'cream', false); } // (its clock)
    if (st.annex >= 2) { Q.cyl(-0.5, -0.5, 0.16, 0.16, H, H + 14, 'stone'); Q.cyl(-0.5, -0.5, 0.17, 0.12, H + 14, H + 19, 'lead'); Q.cyl(-0.5, -0.5, 0.12, 0.02, H + 19, H + 22, 'lead'); } // (an observatory on the back range)
  },
  live(ctx, cx, cy, st, g, o) { if (o.busy && !o.panel) folk(ctx, cx, cy, [-0.4, -0.4, 0.4, 0.4], 4, o.t, o.seed, FOLK); }, // (scholars on the green)
};

const infLen = (st) => 1.0 + 0.1 * Math.min(st.level, 3);
const infS = (st) => (st.level >= 4 ? 2 : 1);
const INFIRMARY = {
  title: 'infirmary', annexes: ['a physic garden', 'a bathhouse'], door: [0.0, 0.0], main: [-0.6, -0.5, 1.1, 0.5],
  build(Q, st) {
    const L = infLen(st), n = infS(st), [x0, y0, w, d] = [-L / 2 - 0.08, -0.6, L, 0.5], H = n * LEVEL + 8;
    Q.box(x0, y0, w, d, 0, H, 'whitewash');
    windowsY(Q, x0 + 0.04, x0 + w - 0.04, y0 + d, 5, 6, 8, 'glass');
    if (n > 1) windowsY(Q, x0 + 0.04, x0 + w - 0.04, y0 + d, LEVEL + 9, 6, 6, 'glass');
    windowsX(Q, y0 + 0.06, y0 + d - 0.06, x0 + w, 5, 2, 8, 'glass');
    doorY(Q, -0.08, y0 + d, 0.14, 12);
    Q.gable(x0, y0, w, d, H, 16, 'redtile');
    chimney(Q, x0 + 0.16, y0 + 0.24, H + 4, 14, 'stone');
    Q.box(-0.12, y0 + d, 0.08, 0.02, 15, 8, 'cream', false); Q.box(-0.152, y0 + d, 0.144, 0.02, 17.6, 2.8, 'redpaint', false); Q.box(-0.1, y0 + d + 0.001, 0.04, 0.02, 15, 8, 'redpaint', false); // (its cross over the door)
    // its herb garden, its well
    for (let i = 0; i < 3; i++) Q.box(-0.7 + i * 0.3, 0.12, 0.22, 0.3, 0, 2, 'greenpaint');
    Q.cyl(0.62, 0.52, 0.1, 0.1, 0, 5, 'stone'); for (const u of [0.54, 0.68]) Q.box(u, 0.5, 0.03, 0.03, 5, 10, 'wood'); Q.gable(0.52, 0.46, 0.2, 0.12, 15, 4, 'shingle');
    if (st.annex >= 1) { hedge(Q, 'y', 0.82, -0.8, 0.3); for (let i = 0; i < 4; i++) Q.box(-0.74 + i * 0.26, 0.52, 0.18, 0.2, 0, 3, i % 2 ? 'hedge' : 'greenpaint'); } // (a physic garden, hedged)
    if (st.annex >= 2) { Q.box(0.36, -0.88, 0.48, 0.24, 0, 12, 'stone'); Q.cyl(0.6, -0.76, 0.12, 0.001, 12, 22, 'lead'); } // (a bathhouse, domed)
  },
  live(ctx, cx, cy, st, g, o) {
    const H = infS(st) * LEVEL + 8, L = infLen(st);
    if (o.busy || o.t % 9 < 3) plume(ctx, ...iso(cx - L / 2 + 0.08, cy - 0.36, H + 18), o.t, o.busy ? 0.8 : 0.3, o.seed);
    if (o.busy && !o.panel) folk(ctx, cx, cy, [-0.7, 0.1, 0.2, 0.42], 2, o.t, o.seed, FOLK);
  },
};

const domeH = (st) => 12 + 6 * Math.min(st.level, 4);
const COURTHOUSE = {
  title: 'courthouse', annexes: ['the stocks', 'a gaol'], door: [0.0, 0.5], main: [-0.6, -0.6, 1.2, 1.0],
  build(Q, st) {
    const [x0, y0, w, d] = [-0.6, -0.66, 1.2, 0.96], H = 34;
    for (let i = 0; i < 3; i++) Q.box(x0 - 0.12 + i * 0.04, y0 - 0.04 + i * 0.02, w + 0.24 - i * 0.08, d + 0.44 - i * 0.06, i * 2, 2, 'stone'); // (its steps)
    Q.box(x0, y0, w, d, 6, H - 6, 'marble');
    for (let i = 0; i < 6; i++) Q.cyl(x0 + 0.08 + (i * (w - 0.16)) / 5, y0 + d + 0.12, 0.05, 0.045, 6, H - 2, 'marble'); // (its columns)
    Q.box(x0 - 0.02, y0, w + 0.04, d + 0.2, H - 2, 3, 'marble');
    Q.gable(x0 - 0.02, y0 + d - 0.02, w + 0.04, 0.22, H + 1, 10, 'marble', false); // (its pediment)
    Q.box(-0.1, y0 + d - 0.01, 0.2, 0.02, 6, 16, 'door', false);
    windowsX(Q, y0 + 0.08, y0 + d - 0.08, x0 + w, 12, 3, 12, 'glass');
    Q.box(x0, y0, w, d - 0.02, H + 1, 6, 'marble');
    // its drum and dome, higher a level at a time
    const D = domeH(st), z = H + 7;
    Q.cyl(0, y0 + d / 2, 0.3, 0.3, z, z + D, 'marble');
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; Q.box(Math.cos(a) * 0.3 - 0.015, y0 + d / 2 + Math.sin(a) * 0.3 - 0.015, 0.03, 0.03, z + 3, D - 6, 'glass', false); }
    const dome = (lo, hi, r0, r1) => Q.cyl(0, y0 + d / 2, r0, r1, z + D + lo, z + D + hi, 'lead'); // (its dome, in drums)
    dome(0, 5, 0.31, 0.27); dome(5, 9, 0.27, 0.2); dome(9, 12, 0.2, 0.08);
    Q.cyl(0, y0 + d / 2, 0.06, 0.05, z + D + 12, z + D + 20, 'marble'); Q.ball(0, y0 + d / 2, z + D + 22, 2, 'gold');
    if (st.annex >= 1) { Q.box(0.56, 0.62, 0.24, 0.04, 0, 6, 'wood'); for (const u of [0.56, 0.76]) Q.box(u, 0.6, 0.04, 0.08, 0, 9, 'wood'); } // (the stocks)
    if (st.annex >= 2) { Q.box(-0.88, 0.4, 0.4, 0.46, 0, 18, 'darkstone'); Q.box(-0.89, 0.41, 0.42, 0.44, 18, 3, 'darkstone'); windowsX(Q, 0.46, 0.8, -0.48, 10, 2, 3, 'iron'); } // (a gaol)
  },
  live(ctx, cx, cy, st, g, o) { // (its scales over its door, in its model's colour, tipping while its agent works)
    const [x, y] = iso(cx, cy + 0.32, 30), a = o.busy ? Math.sin(o.t * 1.5 + o.seed) * 0.25 : 0;
    const dx = Math.cos(a) * 6, dy = Math.sin(a) * 6;
    ctx.beginPath(); ctx.moveTo(x, y + 4); ctx.lineTo(x, y - 2); ctx.moveTo(x - dx, y - 2 - dy); ctx.lineTo(x + dx, y - 2 + dy); stroke(ctx, dim(o.team), 1);
    for (const s of [-1, 1]) { const px = x + s * dx, py = y - 2 + s * dy; inkPoly(ctx, [[px - 2, py + 3], [px + 2, py + 3], [px, py + 5]], dim(o.team), dim(o.team), 0.4); }
  },
};

export const CIVIC = quarter('civic', { chapel: CHAPEL, scriptorium: SCRIPTORIUM, academy: ACADEMY, infirmary: INFIRMARY, courthouse: COURTHOUSE });
export default CIVIC;
