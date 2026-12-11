// Human's trade: what an agent is on a block in the Merchant quarter (zoned commercial) in place
// of a tower, or anywhere Change look makes it one. Five kinds, each a build for quarters-plan.js (which grows, draws,
// bakes and measures them as the works are):
//   inn            a timber-framed inn, its sign hung out on a bracket, its stable at the side;
//                  a level more: a storey more, then its back wing;                    annexes: a beer garden, a coaching yard
//   markethall     a timber hall up on stone pillars, the market's stalls under it, a cupola on top;
//                  a level more: its hall higher, its cupola taller;                    annexes: a market cross, a weigh house
//   guildhall      a stone hall of tall windows, its tower over the door;
//                  a level more: its tower higher;                                      annexes: the guild's banners, a bell
//   countinghouse  a narrow stone house, its gable to the street, an iron door;
//                  a level more: a storey more;                                         annexes: a strongroom, a vault tower
//   merchant       a merchant's house, a hoist on its gable, its yard of crates and barrels;
//                  a level more: its stock piled higher, its house taller;              annexes: a second warehouse, a cart
// Its motion, live over it while its agent works: the inn's chimney smokes and its sign swings, folk come and go under
// the market hall, the guild's flag flies in its model's colour, the merchant's hoist lifts a bale.
import { iso } from '../../../draw.js';
import { stroke, inkPoly, box } from '../../../fieldguide/ink.js';
import { faceCols } from '../../../draw.js';
import { dim } from '../../../fieldguide/dim.js';
import { quarter, LEVEL, plume, folk } from './quarters-plan.js';
import { windowsY, windowsX, doorY, framingY, framingX, chimney } from './homes-plan.js';

const smokeAt = (ctx, cx, cy, [x, y, z], o, ph = 0) => { if (o.busy || o.t % 9 < 3) plume(ctx, ...iso(cx + x, cy + y, z), o.t, o.busy ? 1 : 0.3, o.seed + ph); };
const FOLK = ['#6b4a2e', '#3f6e9a', '#9a3a30', '#4f7d5a', '#d6a548'];

// ---------- the five ----------

const innS = (st) => 2 + Math.min(st.level, 2);
const INN = {
  title: 'inn', annexes: ['a beer garden', 'a coaching yard'], door: [-0.3, 0.2], main: [-0.8, -0.5, 1.1, 0.7],
  build(Q, st) {
    const n = innS(st), [x0, y0, w, d] = [-0.8, -0.5, 1.1, 0.7], H = n * LEVEL;
    Q.box(x0, y0, w, d, 0, LEVEL, 'stone');
    doorY(Q, -0.3, y0 + d, 0.18, 11);
    windowsY(Q, x0 + 0.04, x0 + 0.36, y0 + d, 4, 2, 6, 'glass');
    windowsY(Q, x0 + 0.62, x0 + w - 0.04, y0 + d, 4, 2, 6, 'glass');
    for (let s = 1; s < n; s++) {
      Q.box(x0, y0, w, d + 0.03, s * LEVEL, LEVEL, 'plaster');
      framingY(Q, x0, x0 + w, y0 + d + 0.03, s * LEVEL, LEVEL, 0.183);
      framingX(Q, y0, y0 + d + 0.03, x0 + w, s * LEVEL, LEVEL, 0.18);
      windowsY(Q, x0, x0 + w, y0 + d + 0.03, s * LEVEL + 4, 4, 5, 'glass');
    }
    Q.gable(x0, y0, w, d + 0.03, H, 18, 'shingle');
    chimney(Q, x0 + 0.14, y0 + 0.36, H + 4, 20);
    Q.box(-0.06, y0 + d + 0.03, 0.04, 0.24, LEVEL + 2, 1.4, 'iron'); // (the bracket its sign hangs from: the sign's live)
    Q.box(x0 + w, y0 + 0.08, 0.36, 0.5, 0, 12, 'wood'); Q.gable(x0 + w, y0 + 0.08, 0.36, 0.5, 12, 7, 'thatch', true); // (its stable)
    for (const v of [0.18, 0.4]) Q.box(x0 + w + 0.355, y0 + v, 0.02, 0.14, 0, 9, 'door', false);
    if (st.level >= 3) { Q.box(x0 + 0.1, y0 - 0.36, 0.6, 0.36, 0, 2 * LEVEL, 'plaster'); framingX(Q, y0 - 0.36, y0, x0 + 0.7, 0, 2 * LEVEL, 0.18); Q.gable(x0 + 0.1, y0 - 0.36, 0.6, 0.36, 2 * LEVEL, 12, 'shingle', true); } // (its back wing)
    if (st.annex >= 1) for (const [u, v] of [[-0.6, 0.5], [-0.2, 0.62], [0.2, 0.5]]) { Q.box(u - 0.12, v - 0.06, 0.24, 0.12, 4, 1.4, 'wood'); Q.box(u - 0.02, v - 0.02, 0.04, 0.04, 0, 4, 'wood'); Q.barrel(u + 0.18, v - 0.02); } // (the beer garden's tables)
    if (st.annex >= 2) { Q.box(0.46, 0.4, 0.38, 0.3, 4, 6, 'wood'); for (const u of [0.5, 0.78]) Q.cyl(u, 0.72, 0.07, 0.07, 0, 4, 'wood'); Q.box(0.5, 0.44, 0.3, 0.22, 10, 6, 'canvas'); } // (a coach in the yard)
  },
  live(ctx, cx, cy, st, g, o) {
    smokeAt(ctx, cx, cy, [-0.66, -0.14, innS(st) * LEVEL + 26], o);
    const [sx, sy] = iso(cx - 0.04, cy + 0.43, LEVEL + 2), a = o.busy ? Math.sin(o.t * 2.4 + o.seed) * 0.25 : 0.05;
    const dx = Math.sin(a) * 8, dy = Math.cos(a) * 8;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + dx * 0.4, sy + dy * 0.4); stroke(ctx, dim('#3a3530'), 0.6);
    inkPoly(ctx, [[sx + dx * 0.4 - 5, sy + dy * 0.4], [sx + dx * 0.4 + 5, sy + dy * 0.4], [sx + dx + 5, sy + dy + 2], [sx + dx - 5, sy + dy + 2]], dim(o.team), dim('#3a3530'), 0.6); // (its sign, in its model's colour)
    if (o.busy && !o.panel && st.annex >= 1) folk(ctx, cx, cy, [-0.7, 0.42, 0.3, 0.78], 3, o.t, o.seed, FOLK);
  },
};

const hallZ = (st) => 12 + 2 * Math.min(st.level, 4);
const hallH = (st) => 14 + 3 * Math.min(st.level, 4);
const cupola = (st) => 6 + 5 * st.level;
const MARKETHALL = {
  title: 'market hall', annexes: ['a market cross', 'a weigh house'], door: [-0.1, 0.5], main: [-0.7, -0.5, 1.2, 1.0],
  build(Q, st) {
    const [x0, y0, w, d] = [-0.7, -0.5, 1.2, 1.0], z1 = hallZ(st), h = hallH(st);
    for (const u of [0, 0.33, 0.66, 1]) for (const v of [0, 0.5, 1]) Q.box(x0 + u * (w - 0.08), y0 + v * (d - 0.08), 0.08, 0.08, 0, z1, 'stone'); // (its pillars)
    for (let i = 0; i < 3; i++) { Q.box(x0 + 0.14 + i * 0.34, y0 + 0.3, 0.22, 0.14, 0, 4, 'wood'); Q.box(x0 + 0.16 + i * 0.34, y0 + 0.32, 0.18, 0.1, 4, 2, i === 1 ? 'sack' : 'crate'); } // (the stalls under it)
    Q.box(x0 - 0.03, y0 - 0.03, w + 0.06, d + 0.06, z1, 2, 'beam');
    Q.box(x0 - 0.02, y0 - 0.02, w + 0.04, d + 0.04, z1 + 2, h, 'plaster');
    framingY(Q, x0 - 0.02, x0 + w + 0.02, y0 + d + 0.02, z1 + 2, h, 0.2);
    framingX(Q, y0 - 0.02, y0 + d + 0.02, x0 + w + 0.02, z1 + 2, h, 0.2);
    windowsY(Q, x0, x0 + w, y0 + d + 0.02, z1 + 6, 5, 6, 'glass');
    windowsX(Q, y0, y0 + d, x0 + w + 0.02, z1 + 6, 4, 6, 'glass');
    const top = z1 + 2 + h;
    Q.gable(x0 - 0.02, y0 - 0.02, w + 0.04, d + 0.04, top, 18, 'redtile');
    const c = cupola(st), cx = x0 + w / 2, cy = y0 + d / 2;
    Q.box(cx - 0.1, cy - 0.1, 0.2, 0.2, top + 10, c, 'whitewash');
    Q.box(cx - 0.12, cy - 0.12, 0.24, 0.24, top + 10 + c, 1.5, 'beam');
    Q.pyr(cx, cy, 0.26, top + 11.5 + c, 10, 'lead');
    Q.ball(cx, cy, top + 23 + c, 1.6, 'gold');
    if (st.annex >= 1) { Q.box(0.56, 0.56, 0.2, 0.2, 0, 3, 'stone'); Q.box(0.62, 0.62, 0.08, 0.08, 3, 18, 'stone'); Q.box(0.58, 0.64, 0.16, 0.04, 15, 3, 'stone'); } // (the market cross)
    if (st.annex >= 2) { Q.box(-0.86, 0.56, 0.4, 0.3, 0, 12, 'stone'); Q.gable(-0.86, 0.56, 0.4, 0.3, 12, 7, 'redtile'); Q.box(-0.56, 0.84, 0.12, 0.02, 0, 9, 'door', false); } // (the weigh house)
  },
  live(ctx, cx, cy, st, g, o) { if (o.busy && !o.panel) folk(ctx, cx, cy, [-0.68, 0.1, 0.48, 0.78], 5, o.t, o.seed, FOLK); },
};

const guildT = (st) => 34 + 16 * st.level;
const GUILDHALL = {
  title: 'guildhall', annexes: ["the guild's banners", 'a bell'], door: [-0.14, 0.62], main: [-0.8, -0.7, 1.4, 1.1],
  build(Q, st) {
    const [x0, y0, w, d] = [-0.8, -0.7, 1.4, 1.1], H = 30;
    Q.box(x0 - 0.02, y0 - 0.02, w + 0.04, d + 0.04, 0, 4, 'plinth');
    Q.box(x0, y0, w, d, 4, H - 4, 'stone');
    for (let z = 10; z < H - 2; z += 6) Q.box(x0 - 0.004, y0 - 0.004, w + 0.008, d + 0.008, z, 0.4, 'course', false);
    windowsY(Q, x0 + 0.04, x0 + w - 0.04, y0 + d, 8, 6, 16, 'glass'); // (its tall windows)
    windowsX(Q, y0 + 0.04, y0 + d - 0.04, x0 + w, 8, 5, 16, 'glass');
    Q.gable(x0, y0, w, d, H, 22, 'slate');
    // its tower over the door, higher a level at a time
    const T = guildT(st), [tx, ty] = [-0.14, y0 + d - 0.1];
    Q.box(tx - 0.2, ty - 0.18, 0.4, 0.36, 0, T, 'stone');
    doorY(Q, tx, ty + 0.18, 0.18, 14);
    for (let z = 34; z < T - 8; z += 16) Q.box(tx - 0.05, ty + 0.17, 0.1, 0.02, z, 8, 'glass', false);
    Q.box(tx - 0.22, ty - 0.2, 0.44, 0.4, T, 3, 'darkstone');
    for (const [u, v] of [[-0.18, -0.16], [0.13, -0.16], [-0.18, 0.12], [0.13, 0.12]]) Q.box(tx + u, ty + v, 0.05, 0.05, T + 3, 5, 'stone'); // (its pinnacles)
    Q.pyr(tx, ty, 0.36, T + 3, 20, 'slate');
    if (st.annex >= 1) for (const u of [x0 + 0.2, x0 + w - 0.3]) Q.box(u, y0 + d, 0.12, 0.02, 10, 16, 'team', false); // (the guild's banners down its front)
    if (st.annex >= 2) { Q.box(0.5, 0.5, 0.06, 0.06, 0, 26, 'beam'); Q.box(0.64, 0.5, 0.06, 0.06, 0, 26, 'beam'); Q.box(0.48, 0.48, 0.24, 0.1, 26, 2, 'beam'); Q.cyl(0.6, 0.53, 0.07, 0.05, 16, 24, 'bronze'); } // (a bell on its frame)
  },
  live(ctx, cx, cy, st, g, o) { // (its flag on the tower's spire, in its model's colour)
    const [px, py] = iso(cx - 0.14, cy + 0.3, guildT(st) + 23);
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, py - 12); stroke(ctx, dim('#4a3420'), 0.8);
    const f = o.busy ? Math.sin(o.t * 4 + o.seed) * 1.6 : 0.6, out = o.busy ? 11 : 5;
    inkPoly(ctx, [[px, py - 12], [px + out, py - 10 + f], [px + out, py - 6 + f], [px, py - 6]], dim(o.team), dim(o.team), 0.6);
  },
};

const countS = (st) => 2 + st.level;
const COUNTINGHOUSE = {
  title: 'counting house', annexes: ['a strongroom', 'a vault tower'], door: [0, 0.42], main: [-0.3, -0.62, 0.6, 1.04],
  build(Q, st) {
    const n = countS(st), [x0, y0, w, d] = [-0.3, -0.62, 0.6, 1.04], H = n * LEVEL;
    Q.box(x0 - 0.02, y0 - 0.02, w + 0.04, d + 0.04, 0, 4, 'plinth');
    Q.box(x0, y0, w, d, 4, H - 4, 'stone');
    for (let s = 1; s < n; s++) Q.box(x0 - 0.004, y0 - 0.004, w + 0.008, d + 0.008, s * LEVEL, 1, 'course', false);
    for (let s = 0; s < n; s++) { windowsY(Q, x0 + 0.04, x0 + w - 0.04, y0 + d, s * LEVEL + 4, 3, 6, 'glass'); windowsX(Q, y0 + 0.04, y0 + d - 0.04, x0 + w, s * LEVEL + 4, 4, 6, 'glass'); }
    Q.box(-0.09, y0 + d - 0.01, 0.18, 0.02, 0, 12, 'iron', false); // (its iron door)
    Q.gable(x0, y0, w, d, H, 22, 'slate', true);
    // its stepped gable to the street
    for (let i = 0; i < 4; i++) Q.box(x0 + 0.04 + i * 0.07, y0 + d - 0.06, w - 0.08 - i * 0.14, 0.06, H + i * 5, 5, 'stone');
    chimney(Q, x0 + 0.12, y0 + 0.2, H + 6, 16, 'stone');
    if (st.annex >= 1) { Q.box(x0 + w, y0 + 0.2, 0.34, 0.5, 0, 14, 'darkstone'); Q.box(x0 + w + 0.33, y0 + 0.36, 0.02, 0.16, 2, 9, 'iron', false); } // (the strongroom)
    if (st.annex >= 2) { Q.cyl(-0.62, 0.5, 0.2, 0.18, 0, 52, 'stone'); Q.cyl(-0.62, 0.5, 0.22, 0.22, 52, 55, 'darkstone'); Q.cyl(-0.62, 0.5, 0.22, 0.001, 55, 72, 'slate'); } // (the vault tower)
  },
  live(ctx, cx, cy, st, g, o) { // (a glint of coin at its door while its agent works)
    if (!o.busy) return;
    const [x, y] = iso(cx, cy + 0.44, 4);
    for (let i = 0; i < 3; i++) { const u = (o.t * 0.8 + i / 3) % 1; ctx.fillStyle = `rgba(255,215,90,${(1 - u).toFixed(2)})`; ctx.fillRect(x - 3 + i * 3, y - 2 - u * 8, 1.6, 1.6); }
  },
};

const merchS = (st) => (st.level >= 2 ? 3 : 2);
const MERCHANT = {
  title: "merchant's house", annexes: ['a second warehouse', 'a cart'], door: [-0.5, 0.0], main: [-0.84, -0.84, 0.7, 0.8],
  build(Q, st) {
    const n = merchS(st), [x0, y0, w, d] = [-0.84, -0.84, 0.7, 0.8], H = n * LEVEL;
    Q.box(x0, y0, w, d, 0, LEVEL, 'stone');
    doorY(Q, -0.5, y0 + d, 0.16, 11);
    for (let s = 1; s < n; s++) { Q.box(x0, y0, w, d, s * LEVEL, LEVEL, 'cream'); framingY(Q, x0, x0 + w, y0 + d, s * LEVEL, LEVEL, 0.175); framingX(Q, y0, y0 + d, x0 + w, s * LEVEL, LEVEL, 0.2); windowsY(Q, x0, x0 + w, y0 + d, s * LEVEL + 4, 3, 5, 'glass'); }
    windowsX(Q, y0 + 0.1, y0 + d - 0.1, x0 + w, 4, 2);
    Q.gable(x0, y0, w, d, H, 20, 'redtile', true);
    Q.box(-0.52, y0 + d - 0.02, 0.06, 0.26, H + 6, 2, 'beam'); // (its hoist's beam out over the yard)
    for (let s = 1; s < n; s++) Q.box(-0.56, y0 + d - 0.01, 0.14, 0.02, s * LEVEL + 1, 10, 'door', false); // (its loading doors, one over another)
    // its warehouse along the back, its yard of stock, piled higher with each level
    Q.box(-0.1, -0.84, 0.94, 0.5, 0, 22, 'timber'); Q.gable(-0.1, -0.84, 0.94, 0.5, 22, 12, 'shingle');
    Q.box(0.3, -0.35, 0.24, 0.02, 0, 16, 'door', false);
    const piles = 2 + Math.min(st.level, 4);
    for (let i = 0; i < piles; i++) {
      const u = -0.04 + (i % 3) * 0.24, v = -0.2 + Math.floor(i / 3) * 0.26;
      if (i % 2) Q.barrel(u + 0.08, v + 0.08); else Q.box(u, v, 0.16, 0.16, 0, 7 + (i % 3) * 3, 'crate');
    }
    if (st.annex >= 1) { Q.box(0.4, 0.3, 0.44, 0.54, 0, 20, 'timber'); Q.gable(0.4, 0.3, 0.44, 0.54, 20, 10, 'shingle', true); } // (a second warehouse)
    if (st.annex >= 2) { Q.box(-0.4, 0.4, 0.4, 0.2, 4, 5, 'wood'); for (const u of [-0.32, -0.08]) Q.cyl(u, 0.62, 0.07, 0.07, 0, 4, 'wood'); for (let i = 0; i < 3; i++) Q.box(-0.38 + i * 0.12, 0.42, 0.1, 0.14, 9, 5, 'sack'); } // (a cart, loaded)
  },
  live(ctx, cx, cy, st, g, o) { // (a bale going up and down on its hoist while its agent works)
    const H = merchS(st) * LEVEL, z = o.busy ? 4 + (0.5 + 0.5 * Math.sin(o.t * 0.8 + o.seed)) * (H - 4) : H - 6;
    const [hx, hy] = iso(cx - 0.49, cy + 0.2, H + 6), [lx, ly] = iso(cx - 0.49, cy + 0.2, z + 6);
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(lx, ly); stroke(ctx, dim('#3a3530'), 0.6);
    box(ctx, cx - 0.55, cy + 0.14, 0.12, 0.12, 6, faceCols(dim('#d8c9a3')), z);
  },
};

export const TRADE = quarter('trade', { inn: INN, markethall: MARKETHALL, guildhall: GUILDHALL, countinghouse: COUNTINGHOUSE, merchant: MERCHANT });
export default TRADE;
