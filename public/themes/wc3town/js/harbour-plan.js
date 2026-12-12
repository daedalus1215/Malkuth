// Human's harbour: what an agent is on a block in the Harbour (zoned harbor) in place of a
// tower, or anywhere Change look makes it one. Five kinds, each a build for quarters-plan.js (which grows, draws, bakes
// and measures them as the works are):
//   wharfstore   a stone storehouse on the quay, its doors over the water, a crane-arm over them;
//                a level more: a storey more;                                  annexes: a bollarded jetty, a moored cog
//   lighthouse   a whitewashed round tower on a rock, its lantern on top;
//                a level more: its tower higher;                               annexes: the keeper's cottage, a bell buoy
//   slip         a shipwright's slip running down to the water, a hull on it, more of it planked a level at a time;
//                annexes: its saw-pit shed, the hull's masts stepped
//   customs      a customs house, an arcade along its front, the crown's flag over it;
//                a level more: a storey more;                                  annexes: a bonded store, a watch turret
//   fishmarket   an open fish market under a long roof, its slabs and baskets, nets hung to dry;
//                a level more: its roof longer;                                annexes: a smokehouse, a moored fishing boat
// Every one stands at the water: a strip of harbour along its plot's back edge, or on a harbour block, where the castle
// has its basin, none of its own (§16.8): one bordering the basin turns its water side to it (quarters-plan.js turnPt,
// as the town says: st.turn, st.strip false), and one that doesn't stands on dry ground. Its motion, live over it while its agent
// works: gulls wheel, the lighthouse's lamp turns, the wharf's crane swings a bale, the shipwright's mallet, the smokehouse.
import { iso } from '../../../draw.js';
import { stroke, inkPoly } from '../../../fieldguide/ink.js';
import { dim } from '../../../fieldguide/dim.js';
import { quarter, LEVEL, plume, folk } from './quarters-plan.js';
import { windowsY, windowsX, doorY, chimney } from './homes-plan.js';

const FOLK = ['#6b4a2e', '#3f6e9a', '#9a3a30', '#4f7d5a', '#d6a548'];
/** The harbour along the plot's back (-x) edge, and its quay: none where it keeps no strip of its own (st.strip false). */
function quay(Q, st, x1 = -0.5) {
  if (st.strip === false) return;
  Q.box(-0.92, -0.92, x1 + 0.92, 1.84, 0, 0.6, 'water', false);
  Q.box(x1, -0.92, 0.08, 1.84, 0, 3, 'stone');
}
/** A cog (a round-bellied ship) at (x, y), its length along y; masted or not. */
function cog(Q, x, y, len = 0.7, mast = true) {
  Q.box(x - 0.12, y - len / 2, 0.24, len, 0.6, 5, 'hull');
  Q.box(x - 0.1, y - len / 2 - 0.06, 0.2, 0.1, 3, 5, 'hull'); Q.box(x - 0.1, y + len / 2 - 0.06, 0.2, 0.12, 3, 7, 'hull');
  Q.box(x - 0.08, y - len / 2 + 0.06, 0.16, len - 0.12, 5.6, 0.6, 'wood', false);
  if (mast) { Q.cyl(x, y, 0.02, 0.016, 6, 40, 'wood'); Q.box(x - 0.012, y - 0.16, 0.024, 0.32, 18, 18, 'canvas'); }
}
/** Offset (dx, dy) from a building's middle, turned as it stands (o.T: quarters-plan.js turnPt). */
const off = (o, dx, dy) => (o.T ? o.T(dx, dy) : [dx, dy]);
/** A rectangle [x0, y0, x1, y1] about its middle, turned as it stands. */
const area = (o, [x0, y0, x1, y1]) => { const [ax, ay] = off(o, x0, y0), [bx, by] = off(o, x1, y1); return [Math.min(ax, bx), Math.min(ay, by), Math.max(ax, bx), Math.max(ay, by)]; };
/** Gulls wheeling over (x, y, z) from its middle. */
function gulls(ctx, cx, cy, [x0, y0, z], o, n = 3) {
  const [x, y] = off(o, x0, y0);
  for (let i = 0; i < n; i++) {
    const a = o.t * 0.7 + i * 2.1 + o.seed, [gx, gy] = iso(cx + x + Math.cos(a) * 0.35, cy + y + Math.sin(a) * 0.35, z + 6 * Math.sin(a * 1.3));
    const f = Math.sin(o.t * 8 + i) * 1.5;
    ctx.beginPath(); ctx.moveTo(gx - 3, gy - f); ctx.lineTo(gx, gy); ctx.lineTo(gx + 3, gy - f); stroke(ctx, dim('#f4f1ea'), 0.9);
  }
}

// ---------- the five ----------

const wharfS = (st) => 2 + Math.min(st.level, 3);
const WHARFSTORE = {
  title: 'wharf storehouse', annexes: ['a bollarded jetty', 'a moored cog'], door: [-0.1, 0.62], main: [-0.42, -0.6, 0.9, 1.2],
  build(Q, st) {
    quay(Q, st);
    const n = wharfS(st), [x0, y0, w, d] = [-0.42, -0.6, 0.9, 1.2], H = n * LEVEL;
    Q.box(x0, y0, w, d, 0, H, 'stone');
    for (let s = 1; s < n; s++) Q.box(x0 - 0.004, y0 - 0.004, w + 0.008, d + 0.008, s * LEVEL, 1, 'course', false);
    for (let s = 0; s < n; s++) { Q.box(x0 + w / 2 - 0.09, y0 + d - 0.01, 0.18, 0.02, s * LEVEL + 1, 10, 'door', false); windowsX(Q, y0 + 0.06, y0 + d - 0.06, x0 + w, s * LEVEL + 4, 4, 5); }
    Q.gable(x0, y0, w, d, H, 20, 'redtile', true);
    chimney(Q, x0 + w - 0.14, y0 + 0.16, H + 4, 14, 'stone');
    Q.box(x0 - 0.28, -0.03, 0.3, 0.06, H - 4, 3, 'beam'); // (its crane-arm out over the water: the bale's live)
    for (let i = 0; i < 2 + Math.min(st.level, 3); i++) Q.box(x0 + 0.02 + i * 0.17, y0 + d + 0.06, 0.14, 0.12, 0, 6, i % 2 ? 'sack' : 'crate'); // (its goods on the quay)
    if (st.annex >= 1) { Q.box(-0.86, 0.52, 0.4, 0.2, 0, 3, 'wood'); for (const u of [-0.82, -0.62]) Q.cyl(u, 0.62, 0.03, 0.03, 3, 7, 'iron'); } // (a jetty, its bollards)
    if (st.annex >= 2) cog(Q, -0.74, -0.2, 0.84);
  },
  live(ctx, cx, cy, st, g, o) {
    const H = wharfS(st) * LEVEL, z = o.busy ? 6 + (0.5 + 0.5 * Math.sin(o.t * 0.9 + o.seed)) * (H - 14) : H - 10;
    const [ax, ay] = off(o, -0.68, 0), [hx, hy] = iso(cx + ax, cy + ay, H - 2), [lx, ly] = iso(cx + ax, cy + ay, z);
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(lx, ly); stroke(ctx, dim('#3a3530'), 0.6);
    inkPoly(ctx, [[lx - 3, ly], [lx + 3, ly], [lx + 3, ly + 4], [lx - 3, ly + 4]], dim('#d8c9a3'), dim('#3a3530'), 0.5);
    if (o.busy) gulls(ctx, cx, cy, [-0.6, 0, H + 18], o);
  },
};

const lightT = (st) => 46 + 18 * Math.min(st.level, 4);
const LIGHTHOUSE = {
  title: 'lighthouse', annexes: ["the keeper's cottage", 'a bell buoy'], door: [0.1, 0.3], main: [-0.3, -0.3, 0.6, 0.6],
  build(Q, st) {
    quay(Q, st, -0.62);
    Q.cyl(0, 0, 0.42, 0.36, 0, 6, 'darkstone'); // (its rock)
    const T = lightT(st);
    Q.cyl(0, 0, 0.21, 0.21, 6, T, 'whitewash');
    for (let z = 6 + 20; z < T - 6; z += 20) Q.cyl(0, 0, 0.215, 0.215, z, z + 4, 'redpaint', false);
    Q.box(0.05, 0.22, 0.1, 0.02, 6, 10, 'door', false);
    Q.cyl(0, 0, 0.25, 0.25, T, T + 2, 'iron'); // (its gallery)
    Q.cyl(0, 0, 0.14, 0.14, T + 2, T + 12, 'glass'); // (its lantern)
    Q.cyl(0, 0, 0.17, 0.001, T + 12, T + 20, 'lead');
    Q.ball(0, 0, T + 21, 1.2, 'gold');
    if (st.annex >= 1) { Q.box(0.3, 0.3, 0.5, 0.42, 0, 12, 'whitewash'); Q.gable(0.3, 0.3, 0.5, 0.42, 12, 8, 'slate'); doorY(Q, 0.46, 0.72, 0.12, 9); chimney(Q, 0.7, 0.4, 16, 8, 'stone'); } // (the keeper's cottage)
    if (st.annex >= 2) { Q.cyl(-0.8, 0.6, 0.08, 0.06, 0.6, 4, 'redpaint'); Q.box(-0.82, 0.58, 0.04, 0.04, 4, 8, 'iron'); Q.cyl(-0.8, 0.6, 0.04, 0.04, 8, 12, 'bronze'); } // (a bell buoy)
  },
  live(ctx, cx, cy, st, g, o) { // (its lamp turning: lit after dark and while its agent works)
    if (!o.lit && !o.busy) return;
    const T = lightT(st), [x, y] = iso(cx, cy, T + 7), a = o.t * 1.6 + o.seed, L = 46;
    for (const s of [0, Math.PI]) {
      const dx = Math.cos(a + s) * L, dy = Math.sin(a + s) * L * 0.5;
      const gr = ctx.createLinearGradient(x, y, x + dx, y + dy);
      gr.addColorStop(0, 'rgba(255,236,160,0.55)'); gr.addColorStop(1, 'rgba(255,236,160,0)');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + dx - dy * 0.18, y + dy + dx * 0.18); ctx.lineTo(x + dx + dy * 0.18, y + dy - dx * 0.18); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,240,180,0.95)'; ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill();
    if (o.busy) gulls(ctx, cx, cy, [-0.4, 0, T * 0.6], o, 2);
  },
};

const SLIP = {
  title: "shipwright's slip", annexes: ['its saw-pit shed', "the hull's masts stepped"], door: [0.4, 0.5], main: [-0.5, -0.3, 1.1, 0.6],
  build(Q, st) {
    quay(Q, st, -0.6);
    Q.box(-0.6, -0.36, 1.3, 0.72, 0, 1.2, 'wood'); // (the slip, down to the water)
    for (let i = 0; i < 6; i++) Q.box(-0.5 + i * 0.2, -0.3, 0.04, 0.6, 1.2, 1, 'beam', false);
    // the hull on its stocks: ribs, then planked further a level at a time
    const L = 1.0, x0 = -0.44, ribs = 7, planked = Math.min(st.level + 1, 5) / 5;
    for (let i = 0; i < ribs; i++) { const u = x0 + 0.04 + (i * (L - 0.08)) / (ribs - 1), k = 1 - Math.abs(i / (ribs - 1) - 0.5) * 0.9; Q.box(u, -0.2 * k, 0.025, 0.4 * k, 4, 18 * k + 4, 'hull'); }
    Q.box(x0, -0.02, L, 0.04, 2, 3, 'hull'); // (its keel)
    for (const v of [-0.28, 0.24]) for (let i = 0; i < 3; i++) Q.box(x0 + 0.1 + i * 0.36, v, 0.04, 0.04, 1.2, 8, 'beam'); // (its stocks)
    if (planked > 0) { const pl = L * planked; Q.box(x0 + (L - pl) / 2, -0.17, pl, 0.34, 4, 14, 'hull'); Q.box(x0 + (L - pl) / 2 + 0.02, -0.14, pl - 0.04, 0.28, 18, 0.6, 'wood', false); }
    if (st.level >= 4) { Q.box(x0 - 0.06, -0.12, 0.14, 0.24, 6, 18, 'hull'); Q.box(x0 + L - 0.1, -0.12, 0.16, 0.24, 6, 22, 'hull'); } // (its castles fore and aft)
    for (let i = 0; i < 3; i++) Q.box(0.4 + i * 0.12, 0.5, 0.1, 0.36, 0, 2 + i * 1.5, 'timber'); // (its timber stacked)
    for (const v of [-0.5, 0.5]) Q.box(0.62, v - 0.03, 0.06, 0.06, 0, 32, 'beam'); Q.box(0.6, -0.5, 0.1, 1.0, 32, 3, 'beam'); // (its sheer-legs, a beam across)
    if (st.annex >= 1) { Q.box(0.36, -0.86, 0.5, 0.42, 0, 14, 'timber'); Q.gable(0.36, -0.86, 0.5, 0.42, 14, 8, 'thatch', true); } // (the saw-pit shed)
    if (st.annex >= 2) for (const u of [-0.2, 0.2]) Q.cyl(u, 0, 0.022, 0.016, 18, 66, 'wood');
  },
  live(ctx, cx, cy, st, g, o) {
    if (!o.busy) return;
    const hit = Math.max(0, Math.sin(o.t * 6 + o.seed)), [mx, my] = off(o, 0.1, 0.2), [x, y] = iso(cx + mx, cy + my, 20 + hit * 5);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 4, y - 3); stroke(ctx, dim('#6b4a2e'), 1.2); // (the shipwright's mallet)
    if (hit > 0.95) { ctx.fillStyle = 'rgba(230,210,170,0.8)'; ctx.fillRect(x - 3, y + 2, 1.5, 1.5); ctx.fillRect(x + 2, y + 3, 1.5, 1.5); }
    if (!o.panel) folk(ctx, cx, cy, area(o, [0.2, 0.3, 0.8, 0.8]), 2, o.t, o.seed, FOLK);
  },
};

const custS = (st) => 2 + Math.min(st.level, 2);
const CUSTOMS = {
  title: 'customs house', annexes: ['a bonded store', 'a watch turret'], door: [0.12, 0.66], main: [-0.4, -0.56, 1.1, 1.0],
  build(Q, st) {
    quay(Q, st, -0.6);
    const n = custS(st), [x0, y0, w, d] = [-0.4, -0.56, 1.1, 1.0], H = n * LEVEL + 2;
    Q.box(x0 - 0.02, y0 - 0.02, w + 0.04, d + 0.04, 0, 3, 'plinth');
    Q.box(x0, y0, w, d - 0.18, 3, H - 3, 'stone');
    // its arcade along the front
    for (let i = 0; i <= 5; i++) Q.box(x0 + i * ((w - 0.06) / 5), y0 + d - 0.08, 0.06, 0.06, 3, LEVEL - 2, 'stone');
    Q.box(x0, y0 + d - 0.2, w, 0.2, LEVEL + 1, H - LEVEL - 1, 'stone');
    doorY(Q, 0.12, y0 + d - 0.18, 0.2, 11);
    for (let s = 1; s < n; s++) windowsY(Q, x0 + 0.04, x0 + w - 0.04, y0 + d, s * LEVEL + 5, 5, 6, 'glass');
    windowsX(Q, y0 + 0.06, y0 + d - 0.06, x0 + w, LEVEL + 5, 4, 6, 'glass');
    Q.box(x0 - 0.02, y0 - 0.02, w + 0.04, d + 0.04, H, 2, 'course');
    Q.pyr(x0 + w / 2, y0 + d / 2, Math.min(w, d) + 0.02, H + 2, 16, 'slate');
    Q.box(x0 + w / 2 - 0.01, y0 + d / 2 - 0.01, 0.02, 0.02, H + 18, 14, 'wood'); // (its flagpole: the flag's live)
    if (st.annex >= 1) { Q.box(-0.36, 0.56, 0.5, 0.32, 0, 16, 'darkstone'); Q.gable(-0.36, 0.56, 0.5, 0.32, 16, 8, 'redtile'); Q.box(-0.04, 0.87, 0.14, 0.02, 0, 10, 'iron', false); } // (a bonded store)
    if (st.annex >= 2) { Q.cyl(x0 + w - 0.02, y0 + 0.02, 0.14, 0.12, H, H + 24, 'stone'); Q.cyl(x0 + w - 0.02, y0 + 0.02, 0.16, 0.001, H + 24, H + 38, 'slate'); } // (a watch turret)
  },
  live(ctx, cx, cy, st, g, o) {
    const n = custS(st), H = n * LEVEL + 2, [fx, fy] = off(o, 0.15, -0.06), [px, py] = iso(cx + fx, cy + fy, H + 32);
    const f = o.busy ? Math.sin(o.t * 4 + o.seed) * 1.6 : 0.6, out = o.busy ? 11 : 5;
    inkPoly(ctx, [[px, py], [px + out, py + 2 + f], [px + out, py + 6 + f], [px, py + 6]], dim(o.team), dim(o.team), 0.6);
    if (o.busy && !o.panel) folk(ctx, cx, cy, area(o, [-0.3, 0.5, 0.6, 0.85]), 3, o.t, o.seed, FOLK);
  },
};

const fishLen = (st) => 0.8 + 0.18 * Math.min(st.level, 4) / 2;
const FISHMARKET = {
  title: 'fish market', annexes: ['a smokehouse', 'a moored fishing boat'], door: [0.1, 0.3], main: [-0.3, -0.3, 0.7, 0.6],
  build(Q, st) {
    quay(Q, st, -0.6);
    const L = fishLen(st), [x0, y0] = [-0.4, -L / 2 - 0.04], w = 0.64, P = 16 + 2 * Math.min(st.level, 4);
    for (const u of [0, w - 0.06]) for (let i = 0; i <= 4; i++) Q.box(x0 + u, y0 + (i * (L - 0.06)) / 4, 0.06, 0.06, 0, P, 'timber');
    Q.gable(x0 - 0.04, y0 - 0.04, w + 0.08, L + 0.08, P, 12, 'shingle', true);
    Q.box(x0 + w / 2 - 0.08, y0 + 0.1, 0.16, L - 0.2, P + 10, 4, 'shingle'); // (its louvre)
    for (let i = 0; i < 3; i++) { const v = y0 + 0.12 + (i * (L - 0.3)) / 2; Q.box(x0 + 0.12, v, 0.4, 0.14, 0, 5, 'stone'); Q.box(x0 + 0.16, v + 0.03, 0.32, 0.08, 5, 0.6, 'lead', false); } // (its slabs)
    for (let i = 0; i < 2 + Math.min(st.level, 3); i++) Q.cyl(x0 + w + 0.1 + (i % 2) * 0.16, y0 + 0.2 + Math.floor(i / 2) * 0.22, 0.06, 0.07, 0, 5, 'rope'); // (its baskets)
    // nets hung to dry on their poles
    for (const v of [0.5, 0.82]) Q.box(0.5, v - 0.02, 0.04, 0.04, 0, 16, 'wood');
    Q.box(0.51, 0.5, 0.02, 0.32, 6, 9, 'rope', false);
    if (st.annex >= 1) { Q.box(0.36, -0.86, 0.4, 0.36, 0, 14, 'timber'); Q.gable(0.36, -0.86, 0.4, 0.36, 14, 8, 'thatch'); chimney(Q, 0.56, -0.68, 22, 4, 'stone'); } // (a smokehouse)
    if (st.annex >= 2) cog(Q, -0.76, 0.4, 0.5, false);
  },
  live(ctx, cx, cy, st, g, o) {
    const [sx, sy] = off(o, 0.56, -0.68); // (its smokehouse's chimney)
    if (st.annex >= 1 && (o.busy || o.t % 9 < 3)) plume(ctx, ...iso(cx + sx, cy + sy, 28), o.t, o.busy ? 0.8 : 0.3, o.seed);
    if (o.busy) { gulls(ctx, cx, cy, [-0.2, 0, 44], o, 4); if (!o.panel) folk(ctx, cx, cy, area(o, [-0.3, -0.3, 0.3, 0.3]), 3, o.t, o.seed, FOLK); }
  },
};

export const HARBOUR = quarter('harbour', { wharfstore: WHARFSTORE, lighthouse: LIGHTHOUSE, slip: SLIP, customs: CUSTOMS, fishmarket: FISHMARKET });
export default HARBOUR;
