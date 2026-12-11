// The shops: what an agent is on a block zoned commercial (zones.js) in place of a tower (skyline.js), or anywhere it's
// chosen for one (Change look). Five kinds, each its own (sets.js draws and measures them as the works are):
//   a parade: a high street's row of shops, their fronts glazed under striped awnings, flats over them;
//   a department store: stone floors over a glazed ground floor, its name in lights up its corner;
//   a mall: a long low box, its glazed entrance, the car park on its roof and cars along the front;
//   a multiplex: a windowless box, its foyer glazed, the big sign over it and the posters along its side;
//   a hotel: a tower of rooms over its podium, the canopy over its door, its name across its top.
// Each grows with the tokens its agent's used, on the towers' curve: the parade two storeys to four, the store four to
// ten, the mall two to five (its roof deck filling with cars), the multiplex three to six, the hotel six to twenty. After
// dark its signs are lit, the more while its agent works; by day, while it works, its doors are busy.
import { iso, hash2, poly, ellipse, glow, faceCols, quadOnY, quadOnX } from '../../../draw.js';
import { box, bandCols, inkPoly, stroke } from '../../../fieldguide/ink.js';
import { DARK } from './light.js';
import { zoneSet, paint, storeys, pane, windowsY, windowsX, storeyWindows, doorY, tree, paving, topOf } from './sets.js';

const S = 11; // (a storey, in pixels: a tower's)
const AWNINGS = ['#c0392b', '#2e7d5b', '#2f5d8a', '#d4a017', '#7b3f8c', '#e07a5f'];
const CARS = ['#c0392b', '#f4f1ea', '#2f5d8a', '#1f2328', '#9aa0a8', '#d4a017', '#2e7d5b'];

/** Shop glass: warm and bright after dark (shops keep their lights on), the sky by day. */
const shopGlass = (P) => (P.asleep ? paint(P, '#5b6470') : DARK > 0.3 ? '#ffe4a8' : paint(P, '#bcdcef'));

/** A sign in col on the +y face (at y), u0 to u1, z0 to z1; lit after dark (the brighter while its agent works). */
function signY(ctx, P, y, u0, u1, z0, z1, col) {
  quadOnY(ctx, y + 0.01, u0, u1, z0, z1, paint(P, col));
  if (DARK > 0.3 && !P.asleep) {
    const [cx, cy] = iso((u0 + u1) / 2, y, (z0 + z1) / 2);
    glow(ctx, cx, cy, 10 + (u1 - u0) * 20, `rgba(255,220,150,${0.18 + 0.3 * P.life})`);
  }
}
/** And on the +x face (at x), v0 to v1. */
function signX(ctx, P, x, v0, v1, z0, z1, col) {
  quadOnX(ctx, x + 0.01, v0, v1, z0, z1, paint(P, col));
  if (DARK > 0.3 && !P.asleep) {
    const [cx, cy] = iso(x, (v0 + v1) / 2, (z0 + z1) / 2);
    glow(ctx, cx, cy, 10 + (v1 - v0) * 20, `rgba(255,220,150,${0.18 + 0.3 * P.life})`);
  }
}
/** A striped awning out from the +y face (at y), u0 to u1, its top at z, in col. */
function awningY(ctx, P, y, u0, u1, z, col) {
  const c = paint(P, col), w = paint(P, '#f4f1ea');
  const k = 4, cw = (u1 - u0) / k;
  for (let i = 0; i < k; i++) {
    const a = u0 + i * cw, b = a + cw;
    poly(ctx, [iso(a, y, z), iso(b, y, z), iso(b, y + 0.14, z - 4), iso(a, y + 0.14, z - 4)], i % 2 ? w : c);
  }
  ctx.beginPath(); ctx.moveTo(...iso(u0, y + 0.14, z - 4)); ctx.lineTo(...iso(u1, y + 0.14, z - 4)); stroke(ctx, c, 0.6);
}
/** Shoppers at a door on the +y face at (u, y): a few figures coming and going while its agent works. */
function shoppers(ctx, P, u, y, k = 3) {
  if (P.life < 0.3) return;
  for (let i = 0; i < k; i++) {
    const ph = (P.t * 0.12 + i / k + (P.seed % 13) / 13) % 1;
    const [px, py] = iso(u + Math.sin(i * 2.1) * 0.12, y + 0.08 + ph * 0.4);
    ctx.fillStyle = paint(P, AWNINGS[(i + P.seed) % AWNINGS.length]);
    ctx.fillRect(px - 1, py - 5, 2, 3.4);
    ellipse(ctx, px, py - 6, 1, 1, paint(P, '#e2b08a'));
  }
}
/** A car at (gx, gy) on a deck at z, along x (or y), in col. */
function car(ctx, P, gx, gy, z, col, along = 'x') {
  const [w, d] = along === 'x' ? [0.22, 0.11] : [0.11, 0.22];
  box(ctx, gx, gy, w, d, 3, faceCols(paint(P, col)), z);
  box(ctx, gx + (along === 'x' ? 0.05 : 0.015), gy + (along === 'x' ? 0.015 : 0.05), along === 'x' ? 0.11 : 0.08, along === 'x' ? 0.08 : 0.11, 2, faceCols(paint(P, '#3c4656')), z + 3);
}

// ---------- the parade ----------

const paradeH = (g) => storeys(2, 4, g) * S;
function parade(ctx, x, y, P) {
  const h = paradeH(P.g);
  const fp = [x + 0.08, y + 0.3, x + 1.72, y + 1.1];
  const C = faceCols(paint(P, '#d9c7a6'));
  paving(ctx, P, x + 0.04, y + 0.04, x + 1.76, y + 1.76);
  box(ctx, fp[0], fp[1], fp[2] - fp[0], fp[3] - fp[1], h, C);
  const w = (fp[2] - fp[0]) / 4;
  for (let i = 0; i < 4; i++) { // (each shop its front, its awning, its sign; the flats over it)
    const u0 = fp[0] + i * w, col = AWNINGS[Math.floor(hash2(i, P.seed) * AWNINGS.length)];
    quadOnY(ctx, fp[3], u0 + 0.03, u0 + w - 0.03, 0, 8, shopGlass(P));
    doorY(ctx, fp[3], u0 + w * 0.36, u0 + w * 0.58, 7, paint(P, '#3a3f47'));
    signY(ctx, P, fp[3], u0 + 0.04, u0 + w - 0.04, 8.5, 10.5, i === 0 ? P.accent : col);
    awningY(ctx, P, fp[3], u0 + 0.03, u0 + w - 0.03, 8.4, col);
    for (let s = 1; s * S < h; s++) windowsY(ctx, P, fp[3], u0 + 0.05, u0 + w - 0.05, 2, s * S + 2, s * S + 8, s * 40 + i * 2);
    if (i) { ctx.beginPath(); ctx.moveTo(...iso(u0, fp[3], 11)); ctx.lineTo(...iso(u0, fp[3], h)); stroke(ctx, C.left, 0.6); }
  }
  quadOnX(ctx, fp[2], fp[1] + 0.06, fp[3] - 0.06, 0, 8, shopGlass(P)); // (the corner shop's side)
  signX(ctx, P, fp[2], fp[1] + 0.08, fp[3] - 0.08, 8.5, 10.5, P.accent);
  for (let s = 1; s * S < h; s++) windowsX(ctx, P, fp[2], fp[1] + 0.08, fp[3] - 0.08, 3, s * S + 2, s * S + 8, 400 + s * 5);
  box(ctx, fp[0] - 0.01, fp[1] - 0.01, fp[2] - fp[0] + 0.02, fp[3] - fp[1] + 0.02, 2.5, bandCols(paint(P, '#b8a684')), h); // (its parapet)
  shoppers(ctx, P, fp[0] + w * 1.5, fp[3], 4);
  for (const u of [0.3, 0.9, 1.5]) tree(ctx, P, x + u, y + 1.62, 0.8);
  const [bx, by] = topOf(fp, h + 2.5);
  return { top: by, beacon: [bx, by - 2], face: fp, faceZ: Math.max(h - 5, 16) };
}

// ---------- the department store ----------

const storeH = (g) => storeys(4, 10, g) * S;
function deptstore(ctx, x, y, P) {
  const h = storeH(P.g);
  const s1 = h / S;
  const fp = [x + 0.14, y + 0.14, x + 1.62, y + 1.5];
  const stone = paint(P, '#e3dac6');
  paving(ctx, P, x + 0.04, y + 0.04, x + 1.76, y + 1.76);
  box(ctx, fp[0], fp[1], fp[2] - fp[0], fp[3] - fp[1], h, faceCols(stone));
  quadOnY(ctx, fp[3], fp[0] + 0.05, fp[2] - 0.05, 0, S - 1, shopGlass(P)); // (its windows on the street, all glass)
  quadOnX(ctx, fp[2], fp[1] + 0.05, fp[3] - 0.05, 0, S - 1, shopGlass(P));
  for (let s = 1; s < s1; s++) {
    windowsY(ctx, P, fp[3], fp[0] + 0.1, fp[2] - 0.32, 5, s * S + 2, s * S + 9, s * 31, 0.26);
    windowsX(ctx, P, fp[2], fp[1] + 0.1, fp[3] - 0.32, 4, s * S + 2, s * S + 9, s * 31 + 9, 0.26);
  }
  doorY(ctx, fp[3], fp[0] + 0.5, fp[0] + 0.78, 8, paint(P, '#3a3f47'));
  inkPoly(ctx, [iso(fp[0] + 0.3, fp[3], S), iso(fp[2] - 0.3, fp[3], S), iso(fp[2] - 0.3, fp[3] + 0.18, S - 2), iso(fp[0] + 0.3, fp[3] + 0.18, S - 2)], paint(P, P.accent)); // (its canopy)
  // its name in lights up the corner: a tall sign standing out from both faces
  const sz0 = S + 4, sz1 = Math.min(h - 4, sz0 + 70);
  signY(ctx, P, fp[3], fp[2] - 0.22, fp[2] - 0.06, sz0, sz1, P.accent);
  signX(ctx, P, fp[2], fp[3] - 0.22, fp[3] - 0.06, sz0, sz1, P.accent);
  box(ctx, fp[0] - 0.03, fp[1] - 0.03, fp[2] - fp[0] + 0.06, fp[3] - fp[1] + 0.06, 4, bandCols(paint(P, '#cfc3a8')), h - 2); // (its cornice)
  poly(ctx, [iso(fp[0] + 0.03, fp[1] + 0.03, h + 2), iso(fp[2] - 0.03, fp[1] + 0.03, h + 2), iso(fp[2] - 0.03, fp[3] - 0.03, h + 2), iso(fp[0] + 0.03, fp[3] - 0.03, h + 2)], paint(P, '#bdb9b0'));
  box(ctx, fp[0] + 0.3, fp[1] + 0.3, 0.5, 0.4, 10, faceCols(paint(P, '#cfc3a8')), h + 2); // (its roof's clock and flagstaff house)
  const [fx, fy] = iso(fp[0] + 0.55, fp[1] + 0.5, h + 12);
  ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx, fy - 18); stroke(ctx, paint(P, '#6b6f76'), 0.6);
  const flap = Math.sin(P.t * 4 + P.seed) * 1.5 * P.life;
  poly(ctx, [[fx, fy - 18], [fx + 8, fy - 16 + flap], [fx, fy - 13]], paint(P, P.accent));
  shoppers(ctx, P, fp[0] + 0.64, fp[3], 4);
  const [bx, by] = topOf(fp, h + 12);
  return { top: fy - 18, beacon: [bx, by - 2], face: fp, faceZ: Math.min(h - 6, 40) };
}

// ---------- the mall ----------

const mallH = (g) => storeys(2, 5, g) * S;
function mall(ctx, x, y, P) {
  const h = mallH(P.g);
  const fp = [x + 0.1, y + 0.1, x + 1.7, y + 1.3];
  const clad = paint(P, '#e8e2d6');
  paving(ctx, P, x + 0.04, y + 0.04, x + 1.76, y + 1.76);
  box(ctx, fp[0], fp[1], fp[2] - fp[0], fp[3] - fp[1], h, faceCols(clad));
  quadOnY(ctx, fp[3], fp[0], fp[2], h * 0.45, h * 0.45 + 3, paint(P, P.accent)); // (its band of colour)
  quadOnX(ctx, fp[2], fp[1], fp[3], h * 0.45, h * 0.45 + 3, paint(P, P.accent));
  // its glazed entrance, rising the whole height, its name over it
  const e0 = fp[0] + 0.55, e1 = fp[0] + 1.05;
  box(ctx, e0, fp[3] - 0.02, e1 - e0, 0.14, h + 6, faceCols(paint(P, '#d2d9e0')));
  quadOnY(ctx, fp[3] + 0.12, e0 + 0.04, e1 - 0.04, 0, h - 2, shopGlass(P));
  signY(ctx, P, fp[3] + 0.12, e0 + 0.06, e1 - 0.06, h, h + 5, P.accent);
  windowsX(ctx, P, fp[2], fp[1] + 0.1, fp[3] - 0.1, 3, 2, h * 0.4, 50, 0.2);
  // its roof: the car park, its bays, its ramp; cars on it the more it's grown
  const deck = h + 0.5;
  poly(ctx, [iso(fp[0] + 0.02, fp[1] + 0.02, deck), iso(fp[2] - 0.02, fp[1] + 0.02, deck), iso(fp[2] - 0.02, fp[3] - 0.02, deck), iso(fp[0] + 0.02, fp[3] - 0.02, deck)], paint(P, '#9b9a96'));
  ctx.beginPath();
  for (let u = fp[0] + 0.15; u < fp[2] - 0.1; u += 0.15) { ctx.moveTo(...iso(u, fp[1] + 0.12, deck)); ctx.lineTo(...iso(u, fp[1] + 0.42, deck)); ctx.moveTo(...iso(u, fp[3] - 0.42, deck)); ctx.lineTo(...iso(u, fp[3] - 0.12, deck)); }
  stroke(ctx, paint(P, '#f4f1ea'), 0.5);
  const parked = Math.round(3 + 12 * P.g);
  for (let i = 0; i < parked; i++) {
    const row = i % 2, slot = ((i >> 1) * 5 + P.seed) % 9; // (each its own bay: 5 and 9 share no factor)
    car(ctx, P, fp[0] + 0.17 + slot * 0.15, row ? fp[3] - 0.38 : fp[1] + 0.16, deck, CARS[(i + P.seed) % CARS.length], 'y');
  }
  // cars along the front, coming and going while its agent works
  for (let i = 0; i < 4; i++) {
    const drift = P.life > 0.3 ? ((P.t * 0.05 + i * 0.27) % 1) : i * 0.25;
    car(ctx, P, x + 0.1 + drift * 1.4, y + 1.48, 0, CARS[(i * 3 + P.seed) % CARS.length]);
  }
  shoppers(ctx, P, (e0 + e1) / 2, fp[3] + 0.12, 4);
  const [bx, by] = topOf(fp, h + 6);
  return { top: by, beacon: [bx, by - 2], face: fp, faceZ: Math.max(h * 0.4, 14) };
}

// ---------- the multiplex ----------

const plexH = (g) => storeys(3, 6, g) * S;
function cinema(ctx, x, y, P) {
  const h = plexH(P.g);
  const fp = [x + 0.12, y + 0.12, x + 1.6, y + 1.38];
  paving(ctx, P, x + 0.04, y + 0.04, x + 1.76, y + 1.76);
  box(ctx, fp[0], fp[1], fp[2] - fp[0], fp[3] - fp[1], h, faceCols(paint(P, '#3f4654'))); // (its halls: dark, windowless)
  // the posters down its side
  for (let i = 0; i < 4; i++) {
    const v = fp[1] + 0.12 + i * 0.28;
    quadOnX(ctx, fp[2] + 0.01, v, v + 0.18, 3, 3 + Math.min(h * 0.5, 22), paint(P, AWNINGS[(i + P.seed) % AWNINGS.length]));
  }
  // its foyer in front: glass the whole way across, the big sign over it, its letters running while its agent works
  const fo = [fp[0] + 0.1, fp[3], fp[2] - 0.1, fp[3] + 0.26];
  box(ctx, fo[0], fo[1], fo[2] - fo[0], fo[3] - fo[1], 16, faceCols(paint(P, '#d2d9e0')));
  quadOnY(ctx, fo[3], fo[0] + 0.04, fo[2] - 0.04, 0, 14, shopGlass(P));
  quadOnX(ctx, fo[2], fo[1] + 0.03, fo[3] - 0.03, 0, 14, shopGlass(P));
  const sz = Math.min(h - 4, 38);
  signY(ctx, P, fp[3], fp[0] + 0.15, fp[2] - 0.15, sz - 12, sz, P.accent);
  const k = 9;
  for (let i = 0; i < k; i++) { // (its marquee's lights)
    const on = P.asleep ? false : DARK > 0.3 ? (P.life > 0.3 ? (Math.floor(P.t * 6) + i) % 3 !== 0 : true) : false;
    const [lx, ly] = iso(fp[0] + 0.2 + (i / (k - 1)) * (fp[2] - fp[0] - 0.4), fp[3] + 0.015, sz + 1.5);
    ellipse(ctx, lx, ly, 1, 1, on ? '#fff3c4' : paint(P, '#b9b6ae'));
  }
  shoppers(ctx, P, (fo[0] + fo[2]) / 2, fo[3], 5);
  const [bx, by] = topOf(fp, h);
  return { top: by, beacon: [bx, by - 2], face: [fp[0], fp[1], fp[2], fp[3] + 0.26], faceZ: 8 };
}

// ---------- the hotel ----------

const hotelH = (g) => storeys(6, 20, g) * S;
function hotel(ctx, x, y, P) {
  const h = hotelH(P.g);
  const s1 = h / S;
  const pod = [x + 0.08, y + 0.08, x + 1.72, y + 1.6];
  const fp = [x + 0.32, y + 0.24, x + 1.48, y + 1.1];
  paving(ctx, P, x + 0.04, y + 0.04, x + 1.76, y + 1.76);
  // its podium: the lobby, the restaurant, the canopy over its door
  box(ctx, pod[0], pod[1], pod[2] - pod[0], pod[3] - pod[1], 2 * S, faceCols(paint(P, '#c9c0ae')));
  quadOnY(ctx, pod[3], pod[0] + 0.06, pod[2] - 0.06, 2, 2 * S - 4, shopGlass(P));
  quadOnX(ctx, pod[2], pod[1] + 0.06, pod[3] - 0.06, 2, 2 * S - 4, shopGlass(P));
  poly(ctx, [iso(pod[0] + 0.02, pod[1] + 0.02, 2 * S), iso(pod[2] - 0.02, pod[1] + 0.02, 2 * S), iso(pod[2] - 0.02, pod[3] - 0.02, 2 * S), iso(pod[0] + 0.02, pod[3] - 0.02, 2 * S)], paint(P, '#a5b78f')); // (a roof terrace)
  // its tower of rooms: a balcony's rail along each storey, its name across its top
  const wall = paint(P, '#efe9dc');
  box(ctx, fp[0], fp[1], fp[2] - fp[0], fp[3] - fp[1], h, faceCols(wall), 2 * S);
  storeyWindows(ctx, P, fp, { z0: 2 * S, s1: s1 - 2, h: S, kY: 5, kX: 4, wh: 0.55, sill: 0.2, inset: 0.06 });
  for (let s = 3; s < s1; s++) quadOnY(ctx, fp[3] + 0.03, fp[0], fp[2], s * S, s * S + 1.2, paint(P, '#8a8f96'));
  const top = 2 * S + h;
  box(ctx, fp[0] - 0.02, fp[1] - 0.02, fp[2] - fp[0] + 0.04, fp[3] - fp[1] + 0.04, 3, bandCols(paint(P, P.accent)), top - 1);
  signY(ctx, P, fp[3], fp[0] + 0.15, fp[2] - 0.15, top - 10, top - 3, P.accent);
  signX(ctx, P, fp[2], fp[1] + 0.12, fp[3] - 0.12, top - 10, top - 3, P.accent);
  doorY(ctx, pod[3], pod[0] + 0.7, pod[0] + 0.94, 9, paint(P, '#3a3f47'));
  inkPoly(ctx, [iso(pod[0] + 0.6, pod[3], 11), iso(pod[0] + 1.04, pod[3], 11), iso(pod[0] + 1.04, pod[3] + 0.16, 10), iso(pod[0] + 0.6, pod[3] + 0.16, 10)], paint(P, '#2e3440')); // (its canopy)
  if (P.life > 0.3) car(ctx, P, pod[0] + 1.1, pod[3] + 0.04, 0, '#1f2328'); // (a taxi at the door while its agent works)
  const [bx, by] = topOf(fp, top + 2);
  return { top: by, beacon: [bx, by - 2], face: pod, faceZ: 2 * S - 2 };
}

/** The five, each with its title, how it's drawn, how high it reaches with growth g, and its shadows' blocks. */
const SHOPS = zoneSet({
  parade: { title: 'a parade of shops', draw: parade, top: (g) => paradeH(g) + 3, shadows: (g) => [[0.08, 0.3, 1.64, 0.8, paradeH(g) + 2]] },
  deptstore: { title: 'a department store', draw: deptstore, top: (g) => storeH(g) + 30, shadows: (g) => [[0.14, 0.14, 1.48, 1.36, storeH(g) + 2]] },
  mall: { title: 'a shopping mall', draw: mall, top: (g) => mallH(g) + 6, shadows: (g) => [[0.1, 0.1, 1.6, 1.2, mallH(g)]] },
  cinema: { title: 'a multiplex', draw: cinema, top: (g) => plexH(g), shadows: (g) => [[0.12, 0.12, 1.48, 1.26, plexH(g)]] },
  hotel: { title: 'a hotel', draw: hotel, top: (g) => hotelH(g) + 2 * S + 2, shadows: (g) => [[0.08, 0.08, 1.64, 1.52, 2 * S], [0.32, 0.24, 1.16, 0.86, hotelH(g) + 2 * S]] },
});

export { SHOPS };
export default SHOPS;
