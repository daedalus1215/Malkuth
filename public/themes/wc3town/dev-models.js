// DEV ONLY, not part of the app: the prototype's models put through solid.js, for the dev pages (test-solid.html,
// test-bake.html). Lifted as they are from prototype/race-agent, prototype-race-inked.html (solidTower's scout tiers,
// solidHall's castle, crystal3dRaw), palette A. A first representation; Human's own pieces come with their issues.
import { seg, at, AXES } from '../../solid/solid.js';
import { UNIT } from '../../solid/solid-math.js';
import { kit, P3 } from './js/kit.js';
import { shade, clamp } from '../../draw.js';

/** Palette A's colours, and the rest the prototype's buildings are drawn in. */
export const COLOURS = {
  stone: '#e7e4dd', plinth: '#bdb8ad', course: shade('#e7e4dd', 0.93), door: '#b07b40', slit: '#2c2826', yard: '#d9cba8',
  lit: '#ffd77a', gold: '#e6b53e', clock: '#fbf6e6', beam: '#8b5a36', plaster: '#efe9da', chim: '#a1785a', shingle: '#d3d6dc',
  iron: '#7d8490', barrel: '#9a6a3c', wood: '#8a5a32', steel: '#dfe3e8', crystal: '#9fe3ff', team: '#2a5cff',
};
/** Names every colour the models use on S (team: its first; each look sets its own when it's baked). */
export function materials(S) {
  for (const [k, h] of Object.entries(COLOURS)) S.material(k, h);
  return S;
}

const PL = 4, SH = 15; // (the plinth's height and a storey's, in pixels)
const add = (p, v) => [p[0] + v[0], p[1] + v[1], p[2] + v[2]], mul = (p, k) => [p[0] * k, p[1] * k, p[2] * k], sub = (p, q) => [p[0] - q[0], p[1] - q[1], p[2] - q[2]];

/**
 * The prototype's scout tower (solidTower, kind scout): tier 0 battlemented, tier 1 with a lookout, ballista bolts and
 * a spiked team cone; storeys tall. Its square: B 100, cy -70.
 */
export function scoutTower(S, f, { storeys = 3, tier = 0 } = {}) {
  const { cyl3, box3, onDrum, courses3, merlons3, spikedCone3 } = kit(S, f);
  const [r0, r1] = [0.56, 0.43], zb = PL + storeys * SH, H = zb;
  const rAt = (z) => r0 + (r1 - r0) * clamp((z - PL) / (H - PL), 0, 1);
  cyl3(0, 0, r0 + 0.08, r0 + 0.06, 0, PL, 'plinth');
  cyl3(0, 0, r0, rAt(zb), PL, zb, 'stone'); courses3(0, 0, r0, rAt(zb), PL, zb, 'course');
  cyl3(0, 0, r0 + 0.012, rAt(PL + 9) + 0.012, PL + 2, PL + 9, 'team');
  onDrum(0, 0, r0, Math.PI / 4, PL, 0.16, 9, 'door', 1.4, true);
  box3(Math.cos(Math.PI / 4) * (r0 + 0.04) - 0.14, Math.sin(Math.PI / 4) * (r0 + 0.04) - 0.14, 0.28, 0.28, 0, PL - 1, 'plinth');
  for (let s = 1; s < storeys; s++) for (let j = 0; j < 6; j++) {
    const ang = Math.PI / 4 + (j * Math.PI) / 3 + (s % 2) * 0.4, z = PL + s * SH + 3;
    onDrum(0, 0, rAt(z), ang, z, 0.045, 6, 'slit', 1, true);
  }
  const r = rAt(zb);
  if (tier === 0) { cyl3(0, 0, r, r + 0.09, zb, zb + 4, 'stone'); cyl3(0, 0, r + 0.09, r + 0.09, zb + 4, zb + 9, 'stone'); merlons3(0, 0, r + 0.04, zb + 9); return; }
  cyl3(0, 0, r, r + 0.1, zb, zb + 4, 'stone'); cyl3(0, 0, r + 0.1, r + 0.1, zb + 4, zb + 18, 'stone'); courses3(0, 0, r + 0.1, r + 0.1, zb + 4, zb + 18, 'course', 7);
  for (let j = 0; j < 6; j++) onDrum(0, 0, r + 0.1, Math.PI / 4 + (j * Math.PI) / 3, zb + 7, 0.07, 6, 'slit', 1, false);
  for (const s of [-1, 1]) { const p0 = P3(s * 0.3, -s * 0.3, zb + 11), p1 = P3(s * 1.0, -s * 1.0, zb + 12);
    f.put(S.G.cyl, 'wood', seg(p0, p1, [0, 0, 1], 0.9, 0.9)); f.put(S.G.cone, 'steel', seg(p1, add(p1, mul(sub(p1, p0), 0.22)), [0, 0, 1], 2.4, 2.4)); }
  spikedCone3(0, 0, r + 0.24, zb + 17, 30, 6);
}
/** How tall a scout tower stands, in pixels (to put a moving part on its top). */
export const towerTop = (storeys) => PL + storeys * SH + 9;

/** The castle's square: ±185 map pixels round a point 55 above its middle. */
export const CASTLE = { B: 185, cy: -55 };
/** The prototype's castle (solidHall), about 4.1 squares across: curtain wall, corner towers, keep, clock tower, great hall, gatehouse. */
export function castle(S, f) {
  const { cyl3, box3, onDrum, courses3, merlons3, spikedCone3 } = kit(S, f);
  const pyr = S.G.pyramid(), prism = S.G.prism();
  const R = 2.05, TH = 24, TR = 0.42, TOWER = 40, kx = -1.45, ky = -1.45, kw = 1.25, KH = 74, kz = KH + 6;
  const tx = -1.7, ty = 0.05, tw = 0.55, x0 = -0.3, y0 = -0.55, w = 1.75, d = 1.15, chx = x0 + w * 0.78, chy = y0 + 0.2;
  box3(-R + 0.1, -R + 0.1, 2 * R - 0.2, 2 * R - 0.2, 0, 0.6, 'yard', false);
  const wallX = (xa, xb, y) => { box3(xa, y - 0.12, xb - xa, 0.24, 0, TH, 'stone'); box3(xa - 0.02, y - 0.14, xb - xa + 0.04, 0.28, TH - 2, 2, 'plinth');
    for (let u = xa + 0.05; u < xb - 0.1; u += 0.3) for (const s of [-1, 1]) box3(u, y + s * 0.1 - 0.04, 0.15, 0.08, TH, 6, 'stone'); };
  const wallY = (ya, yb, x) => { box3(x - 0.12, ya, 0.24, yb - ya, 0, TH, 'stone'); box3(x - 0.14, ya - 0.02, 0.28, yb - ya + 0.04, TH - 2, 2, 'plinth');
    for (let u = ya + 0.05; u < yb - 0.1; u += 0.3) for (const s of [-1, 1]) box3(x + s * 0.1 - 0.04, u, 0.08, 0.15, TH, 6, 'stone'); };
  wallX(-R + 0.2, R - 0.2, -R); wallY(-R + 0.2, R - 0.2, -R); wallY(-R + 0.2, R - 0.2, R); wallX(-R + 0.2, -0.55, R); wallX(0.55, R - 0.2, R);
  const wtower = (x, y, r, h, roof = true) => {
    cyl3(x, y, r + 0.05, r + 0.04, 0, 3, 'plinth'); cyl3(x, y, r, r * 0.92, 3, h, 'stone'); courses3(x, y, r, r * 0.92, 3, h);
    for (const z of [h * 0.35, h * 0.68]) for (let j = 0; j < 4; j++) onDrum(x, y, r * (1 - 0.08 * (z / h)), Math.PI / 4 + j * Math.PI / 2, z, 0.035, 5, 'slit', 1, true);
    const rr = r * 0.92; cyl3(x, y, rr, rr + 0.07, h, h + 3, 'stone'); cyl3(x, y, rr + 0.07, rr + 0.07, h + 3, h + 8, 'stone'); cyl3(x, y, rr + 0.078, rr + 0.078, h + 4, h + 6, 'team', false);
    if (roof) spikedCone3(x, y, rr + 0.13, h + 8, 26 + r * 10); else merlons3(x, y, rr + 0.01, h + 8, 8, 0.085, 4);
  };
  for (const [x, y] of [[-R, -R], [R, -R], [-R, R], [R, R]]) wtower(x, y, TR, TOWER);
  // the keep
  box3(kx - 0.05, ky - 0.05, kw + 0.1, kw + 0.1, 0, 6, 'plinth'); box3(kx, ky, kw, kw, 6, KH - 6, 'stone');
  for (let z = 12; z < KH; z += 6) box3(kx - 0.006, ky - 0.006, kw + 0.012, kw + 0.012, z, 0.5, 'course', false);
  for (const z of [30, 48]) for (const u of [0.28, kw - 0.28]) { box3(kx + u - 0.06, ky + kw, 0.12, 0.02, z, 8, 'lit', false); box3(kx + kw, ky + u - 0.06, 0.02, 0.12, z, 8, 'lit', false); box3(kx + u - 0.06, ky - 0.02, 0.12, 0.02, z, 8, 'lit', false); box3(kx - 0.02, ky + u - 0.06, 0.02, 0.12, z, 8, 'lit', false); }
  box3(kx + kw / 2 - 0.13, ky + kw, 0.26, 0.02, 20, 42, 'team', false); box3(kx + kw / 2 - 0.05, ky + kw + 0.02, 0.1, 0.01, 40, 10, 'gold', false);
  box3(kx - 0.08, ky - 0.08, kw + 0.16, kw + 0.16, KH, 6, 'stone');
  for (let u = kx; u < kx + kw; u += 0.26) for (const [a, b] of [[u, ky - 0.08], [u, ky + kw], [kx - 0.08, u], [kx + kw, u]]) box3(a, b, a === u ? 0.13 : 0.08, a === u ? 0.08 : 0.13, kz, 6, 'stone');
  f.put(pyr, 'team', seg(P3(kx + kw / 2, ky + kw / 2, kz), P3(kx + kw / 2, ky + kw / 2, kz + 46), [1, 0, 0], ((kw - 0.32) / 2) * UNIT * Math.SQRT2, ((kw - 0.32) / 2) * UNIT * Math.SQRT2));
  for (const [x, y] of [[kx - 0.02, ky - 0.02], [kx + kw + 0.02, ky - 0.02], [kx - 0.02, ky + kw + 0.02], [kx + kw + 0.02, ky + kw + 0.02]]) {
    cyl3(x, y, 0.2, 0.18, KH - 14, KH + 18, 'stone'); cyl3(x, y, 0.22, 0.22, KH + 18, KH + 22, 'stone'); spikedCone3(x, y, 0.27, KH + 22, 22, 4); }
  // the clock tower
  box3(tx, ty, tw, tw, 0, 10, 'stone'); box3(tx, ty, tw, tw, 10, 50, 'plaster');
  for (const u of [0, tw - 0.05]) { box3(tx + u, ty + tw - 0.01, 0.05, 0.02, 10, 50, 'beam', false); box3(tx + tw - 0.01, ty + u, 0.02, 0.05, 10, 50, 'beam', false); }
  box3(tx - 0.04, ty - 0.04, tw + 0.08, tw + 0.08, 60, 3, 'beam');
  f.put(S.G.cyl, 'clock', seg(P3(tx + tw / 2, ty + tw - 0.01, 50), P3(tx + tw / 2, ty + tw + 0.03, 50), [0, 0, 1], 7.4, 7.4));
  f.put(pyr, 'team', seg(P3(tx + tw / 2, ty + tw / 2, 63), P3(tx + tw / 2, ty + tw / 2, 93), [1, 0, 0], ((tw + 0.16) / 2) * UNIT * Math.SQRT2, ((tw + 0.16) / 2) * UNIT * Math.SQRT2));
  // the great hall, its chimney and roof
  box3(x0, y0, w, d, 0, 10, 'stone'); box3(x0, y0, w, d, 10, 22, 'plaster');
  for (let i = 0; i <= 4; i++) { const u = x0 + (i / 4) * (w - 0.05); box3(u, y0 + d - 0.01, 0.05, 0.02, 10, 22, 'beam', false); box3(u, y0 - 0.01, 0.05, 0.02, 10, 22, 'beam', false); }
  for (let i = 0; i <= 2; i++) { const u = y0 + (i / 2) * (d - 0.05); box3(x0 + w - 0.01, u, 0.02, 0.05, 10, 22, 'beam', false); box3(x0 - 0.01, u, 0.02, 0.05, 10, 22, 'beam', false); }
  for (const zz of [10, 31]) { box3(x0 - 0.01, y0 + d - 0.01, w + 0.02, 0.02, zz, 1.5, 'beam', false); box3(x0 + w - 0.01, y0 - 0.01, 0.02, d + 0.02, zz, 1.5, 'beam', false); }
  for (const u of [0.1, 0.62, 0.82]) box3(x0 + u * w, y0 + d, 0.11, 0.015, 16, 7, 'lit', false);
  for (const u of [0.2, 0.62]) box3(x0 + w, y0 + u * d, 0.015, 0.13, 16, 7, 'lit', false);
  box3(x0 + 0.33 * w, y0 + d, 0.32, 0.02, 0, 15, 'door', false);
  f.put(prism, 'team', seg(P3(x0 + 0.33 * w + 0.16, y0 + d - 0.05, 15), P3(x0 + 0.33 * w + 0.16, y0 + d + 0.3, 15), [0, 0, -1], 0.22 * UNIT, 8));
  box3(chx, chy, 0.18, 0.18, 0, 62, 'chim'); box3(chx - 0.02, chy - 0.02, 0.22, 0.22, 62, 3, 'chim');
  f.put(prism, 'shingle', seg(P3(x0 - 0.1, y0 + d / 2, 32), P3(x0 + w + 0.1, y0 + d / 2, 32), [0, 0, -1], (d / 2 + 0.1) * UNIT, 28));
  f.put(prism, 'plaster', seg(P3(x0 - 0.02, y0 + d / 2, 32), P3(x0 + w + 0.02, y0 + d / 2, 32), [0, 0, -1], (d / 2 - 0.02) * UNIT, 26), false);
  const dx = x0 + w * 0.6, dy = y0 + d * 0.72; box3(dx, dy, 0.28, 0.22, 36, 9, 'plaster'); box3(dx + 0.08, dy + 0.22, 0.11, 0.01, 38, 4, 'lit', false);
  f.put(pyr, 'team', seg(P3(dx + 0.14, dy + 0.11, 45), P3(dx + 0.14, dy + 0.11, 54), [1, 0, 0], 0.18 * UNIT * Math.SQRT2, 0.18 * UNIT * Math.SQRT2));
  // the gatehouse
  wtower(-0.52, R, 0.28, 32, false); wtower(0.52, R, 0.28, 32, false);
  const gx0 = -0.4, gy0 = R - 0.2, gw = 0.8, gd = 0.42, GH = 30;
  box3(gx0, gy0, gw, gd, 0, GH, 'stone'); box3(gx0 - 0.03, gy0 - 0.03, gw + 0.06, gd + 0.06, GH, 3, 'stone');
  box3(gx0 + 0.22, gy0 + gd, gw - 0.44, 0.02, 0, 12, 'slit', false);
  f.put(S.G.cyl, 'slit', seg(P3(0, gy0 + gd, 12), P3(0, gy0 + gd + 0.02, 12), [0, 0, 1], (gw / 2 - 0.22) * UNIT, 6), false);
  for (let u = gx0 + 0.26; u < gx0 + gw - 0.22; u += 0.07) box3(u, gy0 + gd + 0.02, 0.012, 0.01, 6, 10, 'iron', false);
  for (let u = gx0; u < gx0 + gw; u += 0.2) box3(u, gy0 + gd - 0.1, 0.12, 0.08, GH + 3, 6, 'stone');
  box3(-0.11, gy0 + gd + 0.025, 0.22, 0.01, 15, 12, 'team', false);
  for (const [bx, by] of [[0.75, R + 0.45], [0.98, R + 0.38]]) { cyl3(bx, by, 0.11, 0.11, 0, 9, 'barrel'); cyl3(bx, by, 0.116, 0.116, 2, 3, 'iron', false); cyl3(bx, by, 0.116, 0.116, 6, 7, 'iron', false); }
}
/** The castle's flat silhouette (the prototype's hallSilhouette): its massing in boxes, grid squares across, pixels up, back to front. */
export const CASTLE_MASS = (() => {
  const R = 2.05, b = (x, y, w, d, h, material, z = 0) => ({ x, y, w, d, z, h, material });
  return [
    b(-R, -R - 0.12, 2 * R, 0.24, 24, 'stone'), b(-R - 0.12, -R, 0.24, 2 * R, 24, 'stone'),
    b(-1.45, -1.45, 1.25, 1.25, 80, 'stone'), b(-1.29, -1.29, 0.93, 0.93, 24, 'team', 80),
    b(-1.7, 0.05, 0.55, 0.55, 60, 'plaster'), b(-1.62, 0.13, 0.39, 0.39, 18, 'team', 60),
    b(-0.3, -0.55, 1.75, 1.15, 32, 'plaster'), b(-0.3, -0.25, 1.75, 0.55, 16, 'shingle', 32),
    b(R - 0.12, -R, 0.24, 2 * R, 24, 'stone'), b(-R, R - 0.12, 2 * R, 0.24, 24, 'stone'),
    ...[[-R, -R], [R, -R], [-R, R], [R, R]].flatMap(([x, y]) => [b(x - 0.38, y - 0.38, 0.76, 0.76, 48, 'stone'), b(x - 0.3, y - 0.3, 0.6, 0.6, 26, 'team', 48)]),
    b(-0.5, R - 0.25, 1, 0.5, 34, 'stone'),
  ];
})();

/** The arcane tower's crystal (crystal3dRaw), its spin one of 24 phases: a moving part, baked as steps. Its square: B 34, cy -16. */
export const CRYSTAL = { B: 34, cy: -16, period: 24 };
export function crystal(S, f, phase) {
  const spin = ((phase + 0.5) / CRYSTAL.period) * 2 * Math.PI;
  f.put(S.G.octa, 'crystal', at([0, 0, 10], AXES, [5.2, 5.2, 9]));
  for (let i = 0; i < 3; i++) { const ang = (i / 3) * Math.PI * 2 - spin * 1.6, r = 9.5;
    f.put(S.G.octa, 'crystal', at([Math.cos(ang) * r, Math.sin(ang) * r, 11 + Math.sin(i * 2) * 2], AXES, [1.4, 1.4, 2.6])); }
}
