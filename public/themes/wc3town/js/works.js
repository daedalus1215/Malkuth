// Human's works in 3D (spec §16, §4, §18): their solids, baked once per look through Warcraft Town's bake cache
// (bakery.js), and laid on the map like a sprite; what moves is works-plan.js's, drawn live over it. A look is the
// works' stage (works-plan.js lookName: which works, its yard's thirds or its rising part's steps, the sixth going up,
// its annexes, the upgrade's sixth), its palette and its team, baked by day; the night (and an asleep works'
// darkening) is one multiply as it's drawn (§11.1). Every look goes to the bake cache as a parts object through its
// keys() ({ subject: 'works', band, stage, phase }), never as a key built by hand, so the season can join the key in
// one place (§17.4). A zoom under way bakes nothing till it settles; while a works' new look bakes, the look it last
// showed stays up. A big look is baked in parts by the cache (about 40 solids a frame), its silhouette standing in.
//
// The busy peasant and the error's flames are the towers' (tower.js: the figures' peasant; Warcraft Town's flame,
// flame.js, as the tower draws it).
import { seg, at, AXES } from '../../../solid/solid.js';
import { UNIT } from '../../../solid/solid-math.js';
import { dim } from '../../../fieldguide/dim.js';
import { kit, P3 } from './kit.js';
import { bakery, frameStart, zoomOf, nightShade, mulShade, heldZoom, showLook } from './bakery.js';
import { ASLEEP } from './tower-plan.js';
import { SIXTHS } from './ladder.js';
import { SQUARE, coloursOf, lookName, massOf, annexAt } from './works-plan.js';

export { drawFlame, drawPeasant } from './tower.js'; // (the shared flame as the tower draws it, and its peasant)

const ensure = (S, colours) => { for (const [m, h] of Object.entries(colours)) if (!S.has(m)) S.material(m, h); };

/**
 * The helpers, clipped: everything put through B (a box) and C (a round shaft) stops at height lim, so what's going up
 * shows only as far as it's got (a yard built in thirds, a step of a chimney in sixths, an annex rising in its moment).
 */
function clipped(K, lim) {
  const B = (x, y, w, d, z0, h, m, ink = true) => { if (z0 >= lim - 0.05) return; K.box3(x, y, w, d, z0, Math.min(h, lim - z0), m, ink); };
  const C = (x, y, r0, r1, z0, z1, m, ink = true) => {
    if (z0 >= lim - 0.05) return;
    const z = Math.min(z1, lim);
    K.cyl3(x, y, r0, r0 + (r1 - r0) * ((z - z0) / (z1 - z0)), z0, z, m, ink);
  };
  const whole = (top) => top <= lim + 0.05; // (a roof, a cap, a bell: put only once it's all there)
  return { B, C, whole };
}
/** A timber scaffold round a box (x0, y0, w, d) from z, h high. */
function scaffold(box3, x0, y0, w, d, z, h) {
  const o = 0.06, [xa, ya, xb, yb] = [x0 - o, y0 - o, x0 + w + o, y0 + d + o];
  for (const [x, y] of [[xa, ya], [xb, ya], [xb, yb], [xa, yb]]) box3(x - 0.022, y - 0.022, 0.044, 0.044, z - 2, h + 5, 'timber');
  for (const zz of [z + h * 0.45, z + h + 2]) {
    box3(xa, ya - 0.018, xb - xa, 0.036, zz, 1.4, 'timber'); box3(xa, yb - 0.018, xb - xa, 0.036, zz, 1.4, 'timber');
    box3(xa - 0.018, ya, 0.036, yb - ya, zz, 1.4, 'timber'); box3(xb - 0.018, ya, 0.036, yb - ya, zz, 1.4, 'timber');
  }
}
/** A gabled roof over a hall (x0, y0, w, d) from z, h high, its ridge along x (or along y). */
function gable(K, x0, y0, w, d, z, h, m, alongY = false) {
  if (alongY) K.prism3(P3(x0 + w / 2, y0 - 0.05, z), P3(x0 + w / 2, y0 + d + 0.05, z), (w / 2 + 0.06) * UNIT, h, m);
  else K.prism3(P3(x0 - 0.05, y0 + d / 2, z), P3(x0 + w + 0.05, y0 + d / 2, z), (d / 2 + 0.06) * UNIT, h, m);
}
/** The awning over its door in its model's colour (§11.2), on its hall's +y face. */
function awning(K, x, yf, z) {
  K.box3(x - 0.17, yf, 0.34, 0.13, z, 1.6, 'team');
  K.box3(x - 0.17, yf + 0.12, 0.34, 0.02, z - 3, 3, 'team', false);
}
/** A horizontal round thing (a boiler, a cask) from map point a to b (P3 points), radius r squares. */
const lying = (S, f, a, b, r, m, ink = true) => f.put(S.G.cyl, m, seg(a, b, [0, 0, 1], r * UNIT, r * UNIT), ink);

/**
 * The works' solids, round its foot: stage st (works-plan.js stageOf), geometry g (geomOf). rise: in the upgrade
 * moment, the new annex's sixths up (0–5): only what's below that line of it is put, in a scaffold.
 */
export function putWorks(S, f, st, g, rise = null) {
  const K = kit(S, f), L = g.L, { hall, riser } = L;
  const H = clipped(K, st.built ? Infinity : g.hall), R = clipped(K, g.riserTop);
  const P = { S, f, K, st, g, L, H, R };
  // the yard's ground, packed earth under it all
  K.box3(-0.88, -0.88, 1.76, 1.76, 0, 0.5, 'plinth', false);
  PUT[st.works](P);
  if (!st.built) scaffold(K.box3, hall.x0, hall.y0, hall.w, hall.d, Math.max(0, g.hall - 12), 14); // (the yard going up)
  if (g.going) { // (the next step of its rising part, in its scaffold)
    const rr = riser.r + (st.works === 'windmill' ? -0.08 : 0);
    RISERS[st.works](P, g.going.z0, g.going.z1);
    scaffold(K.box3, riser.x - rr, riser.y - rr, rr * 2, rr * 2, g.going.z0, 16);
  }
  for (let n = 1; n <= st.annex; n++) {
    const lim = n === st.annex && rise != null ? annexAt(st, n).h * ((rise + 1) / SIXTHS) : Infinity;
    ANNEX[st.works][n - 1]({ ...P, A: clipped(K, lim), a: annexAt(st, n), lim });
    if (n === st.annex && rise != null) { // (its scaffold, the annex rising inside it)
      const a = annexAt(st, n);
      if (st.works === 'windmill' && n === 1) { const r = 0.26; scaffold(K.box3, riser.x - r, riser.y - r, 2 * r, 2 * r, g.riserTop - 4, 18); }
      else scaffold(K.box3, a.x, a.y, a.w, a.d, 0, a.h);
    }
  }
}

// ---------- each works ----------

/** Its rising part from z0 to z1 (a chimney, a flue, a kiln, a mill tower, a mast): the step going up uses it too. */
const RISERS = {
  foundry: ({ K, L }, z0, z1) => { const { x, y, r } = L.riser; K.box3(x - r, y - r, 2 * r, 2 * r, z0, z1 - z0, 'brick'); },
  workshop: ({ K, L }, z0, z1) => { const { x, y, r } = L.riser; K.cyl3(x, y, r, r * 0.95, z0, z1, 'iron'); },
  brewery: ({ K, L }, z0, z1) => { const { x, y, r } = L.riser; K.box3(x - r, y - r, 2 * r, 2 * r, z0, z1 - z0, 'stone'); },
  windmill: ({ K, L }, z0, z1) => { const { x, y } = L.riser; K.cyl3(x, y, millR(z0), millR(z1), z0, z1, 'stone'); },
  storehouse: ({ K, L }, z0, z1) => { const { x, y, r } = L.riser; K.box3(x - r, y - r, 2 * r, 2 * r, z0, z1 - z0, 'wood'); },
};
/** The windmill's tower's radius at height z: 0.42 at its foot, tapering to 0.3 at its top at 700K. */
const millR = (z) => 0.42 - 0.12 * Math.min(1, z / 124);

const PUT = {
  foundry({ S, f, K, st, g, L, H, R }) {
    const { x0, y0, w, d, h, roof } = L.hall, { x, y, r } = L.riser;
    H.B(x0 - 0.02, y0 - 0.02, w + 0.04, d + 0.04, 0, 4, 'plinth');
    H.B(x0, y0, w, d, 4, h - 4, 'stone');
    for (let z = 10; z < h - 2; z += 6) H.B(x0 - 0.004, y0 - 0.004, w + 0.008, d + 0.008, z, 0.4, 'course', false);
    H.B(L.door[0] - 0.12, y0 + d - 0.01, 0.24, 0.02, 0, 13, 'slit', false); // (its door, dark: the furnace glows in it, live)
    for (const u of [0.15, 0.8]) H.B(x0 + u * w, y0 + d - 0.01, 0.08, 0.02, 11, 7, 'slit', false);
    for (const u of [0.3, 0.7]) H.B(x0 + w - 0.01, y0 + u * d, 0.02, 0.08, 11, 7, 'slit', false);
    if (st.built) { gable(K, x0, y0, w, d, h, roof, 'shingle'); awning(K, L.door[0] + 0.02, y0 + d, 15); }
    RISERS.foundry({ K, L }, 0, g.riserTop);
    if (st.built) { K.box3(x - r - 0.03, y - r - 0.03, 2 * r + 0.06, 2 * r + 0.06, g.riserTop - 3, 3, 'brick'); for (let z = 14; z < g.riserTop - 6; z += 18) K.box3(x - r - 0.012, y - r - 0.012, 2 * r + 0.024, 2 * r + 0.024, z, 1.2, 'darkstone', false); }
    if (st.built) { // (moulds and a cast barrel in the yard)
      const { x: yx, y: yy } = L.yard;
      K.box3(yx - 0.2, yy - 0.12, 0.18, 0.12, 0, 4, 'darkstone'); K.box3(yx + 0.04, yy - 0.12, 0.18, 0.12, 0, 4, 'darkstone');
      K.cyl3(yx, yy + 0.12, 0.08, 0.07, 0, 9, 'bronze');
    }
  },
  workshop({ S, f, K, st, g, L, H }) {
    const { x0, y0, w, d, h, roof } = L.hall, { x, y, r } = L.riser;
    H.B(x0, y0, w, d, 0, 7, 'stone');
    H.B(x0, y0, w, d, 7, h - 7, 'plaster');
    for (let i = 0; i <= 4; i++) H.B(x0 + (i / 4) * (w - 0.04), y0 + d - 0.01, 0.04, 0.02, 7, h - 7, 'beam', false);
    for (let i = 0; i <= 3; i++) H.B(x0 + w - 0.01, y0 + (i / 3) * (d - 0.04), 0.02, 0.04, 7, h - 7, 'beam', false);
    H.B(x0 - 0.01, y0 - 0.01, w + 0.02, d + 0.02, 14, 1.2, 'beam', false);
    H.B(L.door[0] - 0.16, y0 + d - 0.01, 0.32, 0.02, 0, 14, 'door', false);
    if (st.built) { gable(K, x0, y0, w, d, h, roof, 'shingle', true); awning(K, L.door[0], y0 + d, 16); }
    if (st.built || g.frac > 0.5) { // (its brass boiler on its stone bed, the flue up from it)
      K.box3(x - 0.2, y - 0.2, 0.4, 0.4, 0, 4, 'darkstone');
      lying(S, f, P3(x, y - 0.2, 11), P3(x, y + 0.2, 11), 0.16, 'brass');
      for (const v of [-0.12, 0.12]) lying(S, f, P3(x, y + v - 0.012, 11), P3(x, y + v + 0.012, 11), 0.168, 'copper', false);
    }
    RISERS.workshop({ K, L }, L.riser.z0, Math.max(L.riser.z0, g.riserTop));
    if (st.built) {
      K.cyl3(x, y, r * 1.5, r * 1.4, g.riserTop - 3, g.riserTop, 'iron');
      const { x: yx, y: yy } = L.yard; // (a mortar on the apron)
      K.box3(yx - 0.1, yy - 0.1, 0.2, 0.2, 0, 4, 'wood');
      f.put(S.G.cyl, 'iron', seg(P3(yx, yy, 4), P3(yx + 0.08, yy + 0.08, 13), [0, 0, 1], 3.2, 3.2));
    }
  },
  brewery({ S, f, K, st, g, L, H }) {
    const { x0, y0, w, d, h, roof } = L.hall, { x, y, r } = L.riser;
    H.B(x0, y0, w, d, 0, 6, 'stone');
    H.B(x0, y0, w, d, 6, h - 6, 'plaster');
    for (let i = 0; i <= 3; i++) H.B(x0 + (i / 3) * (w - 0.04), y0 + d - 0.01, 0.04, 0.02, 6, h - 6, 'beam', false);
    H.B(L.door[0] - 0.12, y0 + d - 0.01, 0.24, 0.02, 0, 12, 'door', false);
    if (st.built) {
      gable(K, x0, y0, w, d, h, roof, 'shingle');
      K.box3(x0 + w * 0.3, y0 + d / 2 - 0.12, w * 0.4, 0.24, h + roof - 4, 7, 'timber'); // (the louvre on its ridge)
      gable(K, x0 + w * 0.28, y0 + d / 2 - 0.15, w * 0.44, 0.3, h + roof + 3, 5, 'shingle');
      awning(K, L.door[0], y0 + d, 14);
    }
    RISERS.brewery({ K, L }, 0, g.riserTop); // (the malt kiln, its courses, its vents)
    for (let z = 8; z < g.riserTop - 3; z += 8) K.box3(x - r - 0.005, y - r - 0.005, 2 * r + 0.01, 2 * r + 0.01, z, 0.5, 'course', false);
    for (let z = 14; z < g.riserTop - 8; z += 22) { K.box3(x - 0.06, y + r - 0.01, 0.12, 0.02, z, 6, 'slit', false); K.box3(x + r - 0.01, y - 0.06, 0.02, 0.12, z, 6, 'slit', false); }
    if (st.built) {
      K.pyr3(x, y, 2 * r + 0.06, g.riserTop, 18, 'shingle');
      K.cyl3(x, y, 0.07, 0.07, g.riserTop + 15, g.riserTop + 21, 'timber');
      K.pyr3(x, y, 0.2, g.riserTop + 21, 4, 'timber'); // (its cowl)
      const { x: yx, y: yy } = L.yard; // (copper vats, barrels stacked)
      for (const v of [0, 0.34]) { K.cyl3(yx, yy + v, 0.15, 0.15, 0, 15, 'copper'); f.put(S.G.dome, 'copper', at(P3(yx, yy + v, 15), AXES, [0.15 * UNIT, 0.15 * UNIT, 5])); }
      for (const [bx, by, bz] of [[0.0, 0.62, 0], [0.18, 0.62, 0], [0.09, 0.62, 8]]) K.barrel3(bx, by, bz);
    }
  },
  windmill({ S, f, K, st, g, L, H }) {
    const { x0, y0, w, d, h, roof } = L.hall, { x, y } = L.riser;
    H.B(x0, y0, w, d, 0, 4, 'stone');
    H.B(x0, y0, w, d, 4, h - 4, 'timber');
    for (let i = 0; i <= 4; i++) H.B(x0 + (i / 4) * (w - 0.03), y0 + d - 0.01, 0.03, 0.02, 4, h - 4, 'beam', false);
    if (st.built) { gable(K, x0, y0, w, d, h, roof, 'thatch'); awning(K, x0 + w * 0.5, y0 + d, 10); }
    RISERS.windmill({ K, L }, 0, g.riserTop);
    for (let z = 8; z < g.riserTop - 4; z += 7) K.cyl3(x, y, millR(z) + 0.004, millR(z + 0.6) + 0.004, z, z + 0.6, 'course', false);
    K.onDrum(x, y, millR(0), Math.PI / 4, 0, 0.1, 10, 'door', 1.2, true);
    for (let z = 22; z < g.riserTop - 8; z += 20) K.onDrum(x, y, millR(z), Math.PI / 4 + 0.5, z, 0.04, 6, 'slit', 1, true);
    if (st.built) { // (its cap, and the windshaft's housing toward you: the sails are live)
      const rt = millR(g.riserTop);
      K.cyl3(x, y, rt + 0.05, rt + 0.03, g.riserTop, g.riserTop + 3, 'wood');
      K.cyl3(x, y, rt + 0.03, 0.04, g.riserTop + 3, g.cap, 'thatch');
      f.put(S.G.cyl, 'wood', seg(P3(x + 0.14, y + 0.14, g.hub[2]), P3(g.hub[0], g.hub[1], g.hub[2]), [0, 0, 1], 2.2, 2.2));
      const { x: yx, y: yy } = L.yard; // (sacks of grain at its door)
      for (const [dx, dy] of [[0, 0], [0.12, 0.04], [0.05, 0.14]]) f.put(S.G.sphere, 'sack', at(P3(yx + dx, yy + dy, 3), AXES, [3.2, 3.2, 3.4]));
    }
  },
  storehouse({ S, f, K, st, g, L, H }) {
    const { x0, y0, w, d, roof } = L.hall, { x, y, r } = L.riser, top = g.hall;
    H.B(x0, y0, w, d, 0, 8, 'stone');
    H.B(x0, y0, w, d, 8, top - 8, 'timber');
    for (let z = 14; z < top - 1; z += 14) H.B(x0 - 0.01, y0 - 0.01, w + 0.02, d + 0.02, z, 1.4, 'beam', false);
    for (let z = 17; z < top - 6; z += 14) { // (a loading door each floor up, windows round)
      H.B(L.door[0] - 0.09, y0 + d - 0.01, 0.18, 0.02, z, 8, 'door', false);
      for (const u of [0.3, 0.7]) H.B(x0 + w - 0.01, y0 + u * d, 0.02, 0.07, z + 1, 5, 'slit', false);
    }
    H.B(L.door[0] - 0.12, y0 + d - 0.01, 0.24, 0.02, 0, 11, 'door', false);
    if (st.built) {
      K.pyr3(x0 + w / 2, y0 + d / 2, w + 0.08, top, roof, 'shingle');
      K.box3(L.door[0] - 0.03, y0 + d - 0.02, 0.06, 0.18, top - 4, 2, 'beam'); // (its hoist beam)
      awning(K, L.door[0], y0 + d, 13);
    }
    if (st.built) { // (the treadwheel at the crane's foot, its mast up from it)
      lying(S, f, P3(x - 0.2, y, 12), P3(x - 0.08, y, 12), 12 / UNIT, 'wood');
      K.box3(x - 0.16, y - 0.04, 0.04, 0.08, 0, 12, 'timber');
    }
    RISERS.storehouse({ K, L }, 0, g.riserTop);
    if (st.built) {
      for (const s of [-1, 1]) f.put(S.G.box, 'wood', at(P3(x + s * 0.14, y, 10), AXES, [1.6, 1.6, 22])); // (its braces)
      K.box3(x - r - 0.02, y - r - 0.02, 2 * r + 0.04, 2 * r + 0.04, g.riserTop - 2, 2, 'iron');
      const { x: yx, y: yy } = L.yard; // (crates, sacks and barrels stacked)
      K.box3(yx - 0.14, yy - 0.1, 0.16, 0.16, 0, 7, 'crate'); K.box3(yx + 0.04, yy - 0.1, 0.16, 0.16, 0, 7, 'crate'); K.box3(yx - 0.05, yy - 0.08, 0.14, 0.14, 7, 6, 'crate');
      for (const [dx, dy] of [[0.24, 0.0], [0.3, 0.12]]) f.put(S.G.sphere, 'sack', at(P3(yx + dx, yy + dy, 3), AXES, [3, 3, 3.2]));
      K.barrel3(yx - 0.2, yy + 0.14);
    }
  },
};

/** Each works' annexes (§16.3), 700K then 2M: A is clipped to the annex's rise in its moment. */
const ANNEX = {
  foundry: [
    ({ A, a }) => { const x = a.x + a.w / 2, y = a.y + a.d / 2; A.C(x, y, 0.21, 0.19, 0, 24, 'brick'); A.C(x, y, 0.19, 0.08, 24, 34, 'brick'); A.C(x, y, 0.05, 0.05, 34, a.h, 'iron'); A.B(x - 0.08, a.y + a.d - 0.04, 0.16, 0.06, 0, 9, 'slit', false); },
    ({ S, f, A, a, whole }) => { // (a great bell in its frame)
      const x0 = a.x, x1 = a.x + a.w, y = a.y + a.d / 2;
      for (const x of [x0 + 0.04, x1 - 0.08]) A.B(x, y - 0.03, 0.05, 0.06, 0, a.h - 2, 'timber');
      A.B(x0, y - 0.04, a.w, 0.08, a.h - 4, 4, 'timber');
      if (A.whole(a.h - 6)) { A.C((x0 + x1) / 2, y, 0.16, 0.08, 4, 20, 'bronze'); A.C((x0 + x1) / 2, y, 0.08, 0.04, 20, a.h - 4, 'bronze'); }
    },
  ],
  workshop: [
    ({ S, f, A, a, lim }) => { // (a second boiler, its flue)
      if (lim < 4) return;
      A.B(a.x, a.y, a.w, a.d, 0, 4, 'darkstone');
      if (lim >= 18) { lying(S, f, P3(a.x + 0.02, a.y + a.d / 2, 11), P3(a.x + a.w - 0.02, a.y + a.d / 2, 11), 0.13, 'brass'); lying(S, f, P3(a.x + a.w * 0.5 - 0.012, a.y + a.d / 2, 11), P3(a.x + a.w * 0.5 + 0.012, a.y + a.d / 2, 11), 0.138, 'copper', false); }
      A.C(a.x + a.w * 0.7, a.y + a.d / 2, 0.06, 0.055, 14, a.h + 20, 'iron');
    },
    ({ S, f, A, a }) => { // (a gyrocopter pad, its gyrocopter on it)
      const x = a.x + a.w / 2, y = a.y + a.d / 2;
      A.C(x, y, 0.27, 0.27, 0, 2, 'plinth');
      A.B(x - 0.1, y - 0.06, 0.2, 0.12, 2, 7, 'brass');
      A.B(x + 0.1, y - 0.02, 0.16, 0.04, 6, 2, 'wood');
      A.C(x, y, 0.015, 0.015, 9, 15, 'iron');
      if (A.whole(16)) { A.B(x - 0.26, y - 0.02, 0.52, 0.04, 15, 0.8, 'wood', false); A.B(x - 0.02, y - 0.26, 0.04, 0.52, 15, 0.8, 'wood', false); }
    },
  ],
  brewery: [
    ({ K, A, a }) => { // (a second vat house: a timber shed, a vat at its side)
      A.B(a.x, a.y, a.w, a.d * 0.7, 0, 18, 'timber');
      if (A.whole(a.h)) gable(K, a.x, a.y, a.w, a.d * 0.7, 18, 10, 'shingle');
      A.C(a.x + a.w * 0.5, a.y + a.d * 0.86, 0.11, 0.11, 0, 12, 'copper');
    },
    ({ A, a }) => { // (a tasting tavern's sign on its post, a cask for a table)
      A.B(a.x, a.y, 0.04, 0.04, 0, a.h, 'wood');
      A.B(a.x - 0.18, a.y, 0.22, 0.03, a.h - 4, 2, 'wood');
      A.B(a.x - 0.16, a.y + 0.005, 0.14, 0.02, a.h - 15, 10, 'brass');
      A.C(a.x - 0.24, a.y + 0.14, 0.07, 0.07, 0, 8, 'barrel');
    },
  ],
  windmill: [
    () => {}, // (a second pair of sails: live, works-plan.js drawLive)
    ({ K, A, a }) => { const x = a.x + a.w / 2, y = a.y + a.d / 2; A.C(x, y, 0.22, 0.21, 0, 28, 'stone'); if (A.whole(a.h)) K.cyl3(x, y, 0.25, 0.02, 28, a.h, 'shingle'); A.B(x - 0.05, a.y + a.d / 2 + 0.2, 0.1, 0.02, 0, 9, 'door', false); },
  ],
  storehouse: [
    ({ S, f, A, a }) => { const x = a.x + a.w / 2, y = a.y + a.d / 2; A.B(x - 0.06, y - 0.06, 0.12, 0.12, 0, a.h, 'wood'); A.B(x - 0.08, y - 0.08, 0.16, 0.16, a.h - 2, 2, 'iron'); if (A.whole(20)) lying(S, f, P3(x - 0.2, y, 10), P3(x - 0.1, y, 10), 10 / UNIT, 'wood'); },
    ({ K, A, a }) => { // (a covered wharf: posts, a roof)
      for (const u of [0.04, 0.5, 0.94]) for (const v of [0.06, 0.9]) A.B(a.x + u * a.w - 0.02, a.y + v * a.d - 0.02, 0.04, 0.04, 0, 18, 'timber');
      A.B(a.x, a.y, a.w, a.d, 0, 1.4, 'wood', false);
      if (A.whole(a.h)) gable(K, a.x, a.y, a.w, a.d, 18, 8, 'shingle');
    },
  ],
};

const LOOKS = new Map(); // (a look's id → { keys, put, colours, mass })
const looksFull = () => { if (LOOKS.size > 600) LOOKS.clear(); };

/**
 * Draws works st (geometry g) at map point (cx, cy) on ctx, its foot there, in palette and team: its baked look,
 * darkened by the night (and asleep), or what stands in while it bakes (the look it last showed at place; else its
 * silhouette). rise: the upgrade moment's sixths up. Returns false with no WebGL (the caller draws the stand-in), else
 * what the bake cache did.
 */
export function drawWorks(ctx, cx, cy, st, g, { palette = 'A', team, rise = null, place, asleep = false }) {
  const b = bakery();
  if (!b) return false;
  frameStart();
  const { S, bk } = b, stage = lookName(st, palette, rise), id = `${stage}|${team}`;
  let l = LOOKS.get(id);
  if (!l) {
    looksFull();
    const colours = coloursOf(palette, team);
    ensure(S, colours);
    const mass = massOf(st, g), parts = { subject: 'works', band: team, stage, phase: 0 };
    l = { parts, keys: bk.keys(parts), put: (f) => putWorks(S, f, st, g, rise), colours, mass: () => mass.map((m) => ({ ...m, hex: dim(colours[m.material]) })) };
    LOOKS.set(id, l);
  }
  const shade = asleep ? mulShade(nightShade(), ASLEEP) : nightShade();
  return showLook(bk, ctx, `works|${place}`, l, { wx: cx, wy: cy, ...SQUARE, zoom: heldZoom(zoomOf(ctx)), shade });
}
