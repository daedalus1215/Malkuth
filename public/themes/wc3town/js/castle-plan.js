// Human's headquarters, the castle (docs/specs/warcraft-town.md §12): everything about it but its solids, so it
// can be worked out, tested and drawn as a stand-in without three.js. Its solids are castle.js's, baked through the
// shared bake cache and laid on the map; what moves is drawn here, live, over the bake.
//
// The prototype's decided castle (prototype/race-agent, prototype-race-inked.html: castleVariant, castleSpec,
// castleGeom, drawCastle), fitted to City's 3×3 headquarters squares: walls at ±1.22 squares, towers to ±1.47, the
// barrel cart just outside the gate; the keep's apex at 195 px, above a grown guard tower (~156) and below City's
// tallest (~278). A first representation, to be tweaked.
//
// The Hall setting (labelled Castle): 'whole' (the default), the same every day, varied by the project's seed in 12
// ways (3 keeps × the clock tower left or right × 1 or 2 dormers); or 'rings', ring by ring at the landmark hours: a
// keep on a motte in a palisade on day one, the curtain wall and gatehouse at 10 h, the corner towers and the keep's
// roof at 25 h, the great hall and clock tower at 60 h. (The keep stands at 60% of its height until its roof comes at
// 25 h, as the prototype had it: a guess, to react to.)
//
// The project's colour (the Castle colour setting, §11.2) goes on the cone roofs, the keep's roof, the clock tower's
// roof, the porch gable and dormers, the banners and the flags; the walls stay stone.
import { iso, hash, glow, castShadow, faceCols, clamp } from '../../../draw.js';
import { inkPoly, stroke, box } from '../../../fieldguide/ink.js';
import { dim, darkness, overNight } from '../../../fieldguide/dim.js';
import { remapped, lightOf } from './palettes.js';

/** The game's eight player colours, Warcraft Town's own, by name. */
export const PLAYER = Object.freeze({ red: '#e01f1f', blue: '#2a5cff', teal: '#1ce6b9', purple: '#8a2bd6', yellow: '#fffc01', orange: '#feba0e', green: '#20c000', pink: '#e55bb0' });
const PLAYERS = Object.keys(PLAYER);
/** The eight in the game's order (the sheet's bands: §11.2). */
export const BANDS = Object.values(PLAYER);

// A model's team colour: each Claude family keeps its own player colour, so the models you run side by side never
// share a shirt; any other model takes one of the other four by the hash of its name.
const FAMILY = [[/opus/i, BANDS[0]], [/sonnet/i, BANDS[1]], [/haiku/i, BANDS[2]], [/fable/i, BANDS[3]]];
const OTHER_BANDS = BANDS.slice(4);
/** An agent's model's player colour (m: the model's name): Opus red, Sonnet blue, Haiku teal, Fable purple; others yellow, orange, green or pink. */
export function modelBand(m) {
  for (const [re, c] of FAMILY) if (re.test(m)) return c;
  return OTHER_BANDS[hash(m) % OTHER_BANDS.length];
}

/**
 * The castle's colour under the Castle colour setting (§11.2): 'project', the project's key hashed into the eight
 * player colours; one of the eight by name, for all your towns; 'hue', City's free hue (its block's roof colour).
 */
export function castleColour(setting, key, hue) {
  if (PLAYER[setting]) return PLAYER[setting];
  if (setting === 'hue') return hue || PLAYER.blue;
  return PLAYER[PLAYERS[hash(`castle|${key || ''}`) % PLAYERS.length]];
}

/** The castle's own colours (palette A, Field guide Lordaeron; coloursIn: under another). */
export const COLOURS = Object.freeze({
  stone: '#e7e4dd', plinth: '#bdb8ad', course: '#d7d4cd', door: '#b07b40', slit: '#2c2826', yard: '#d9cba8',
  lit: '#ffd77a', gold: '#e6b53e', clock: '#fbf6e6', beam: '#8b5a36', plaster: '#efe9da', chim: '#a1785a', shingle: '#d3d6dc',
  iron: '#7d8490', barrel: '#9a6a3c', oak: '#7a5233', turf: '#6fae3b', log: '#8a5a32', plank: '#c08a52',
  cinder: '#8f8068', canvas: '#e6dcc4', // (an industrial lot's ward, and its wagons' covers: §16.5)
});

/** The castle's colours under palette (A, B or C: §11), the team not among them. */
export const coloursIn = (palette = 'A') => remapped(COLOURS, palette);

/** The three keeps a project's seed picks from: their height to the parapet, roof and roof's height (apex 195 each). */
export const KEEPS = Object.freeze([
  { name: 'tall keep, high roof', KH: 118, roof: 'high', RH: 72 },
  { name: 'keep under a tiered roof', KH: 104, roof: 'tiered', RH: 86 },
  { name: 'taller keep, shorter roof', KH: 132, roof: 'high', RH: 58 },
]);
/** The hours of all-time agent time each ring lands at, under Ring by ring (the landmarks' first three). */
export const RING_HOURS = Object.freeze([0, 10, 25, 60]);
/** How many ways a project's castle can be. */
export const VARIANTS = 12;

/** The project's variant, by its key's seed (n, 0–11: that one): { n, keep (0–2), clockLeft, dormers (1 or 2) }. */
export function variantOf(key, n = null) {
  const h = n != null ? n : hash(`castle|${key || ''}`) % VARIANTS;
  return { n: h, keep: h % 3, clockLeft: Math.floor(h / 3) % 2 === 0, dormers: 1 + (Math.floor(h / 6) % 2) };
}

/** Which ring it's at, under Ring by ring, at hours of all-time agent time: 0 (day one) to 3. */
export const ringAt = (hours) => RING_HOURS.filter((h) => (hours || 0) >= h).length - 1;

/** What the castle has: variant v, under the Hall setting hall ('whole' | 'rings'), at hours of all-time agent time. */
export function specOf(hall, hours, v) {
  const o = { ...v, ring: 3, wall: true, gate: true, towers: true, turrets: true, roofed: true, hall: true, clock: true, palisade: false, motte: false, short: false };
  if (hall !== 'rings') return o;
  const i = ringAt(hours);
  return { ...o, ring: i, palisade: i === 0, motte: i === 0, wall: i >= 1, gate: i >= 1, towers: i >= 2, turrets: i >= 2, roofed: i >= 2, short: i < 2, hall: i >= 3, clock: i >= 3 };
}
/** A look's name for the bake key: what tells one castle's solids from another's (w: on an industrial lot, §16.5). */
export const lookName = (o) => `k${o.keep}${o.clockLeft ? 'L' : 'R'}${o.dormers}r${o.ring}${o.works ? 'w' : ''}`;

/** Where everything is, in squares from the castle's middle and pixels up. */
export function geomOf(o) {
  const K = KEEPS[o.keep], R = 1.22, kw = 0.82, KH = Math.round(K.KH * (o.short ? 0.6 : 1)), kz0 = o.motte ? 8 : 0;
  const kx = o.motte ? -0.55 - kw / 2 : -0.98, ky = kx, kz = kz0 + KH;
  const RH = o.roofed ? K.RH : 0, apex = kz + 5 + (o.roofed ? RH : 10);
  const clock = o.clockLeft ? { tx: -0.86, ty: 0.06, tw: 0.36 } : { tx: 0.64, ty: 0.02, tw: 0.36 };
  const hall = { x0: -0.06, y0: -0.78, w: 1.04, d: 0.66 };
  return { K, R, kw, KH, kz0, kx, ky, kz, RH, roof: K.roof, apex, kc: [kx + kw / 2, ky + kw / 2], clock, hall, chim: [hall.x0 + hall.w * 0.8, hall.y0 + 0.1],
    gate: { gx0: -0.32, gy0: R - 0.17, gw: 0.64, gd: 0.34, GH: 24 }, TW: 30, TR: 0.25 };
}

/** The lit windows (the keep's, the tiered roof's, the clock tower's, the great hall's and its dormers'): [x, y, z, face, w, h]. */
export function windowsOf(o, g) {
  const out = [], { kx, ky, kw, kz0, kz } = g;
  for (let z = kz0 + 20; z < kz - 12; z += 16) for (const u of [0.14, kw - 0.22]) out.push([kx + u, ky + kw, z, 'y', 0.08, 7], [kx + kw, ky + u, z, 'x', 0.08, 7]);
  if (o.roofed && g.roof === 'tiered') for (const u of [0.3, kw - 0.38]) out.push([kx + u, ky + kw - 0.17, kz + 9, 'y', 0.07, 6], [kx + kw - 0.17, ky + u, kz + 9, 'x', 0.07, 6]);
  if (o.clock) { const { tx, ty, tw } = g.clock; out.push([tx + tw - 0.01, ty + 0.14, 22, 'x', 0.08, 6]); }
  if (o.hall) {
    const { x0, y0, w, d } = g.hall;
    for (const u of [0.08, 0.24, 0.66, 0.84]) out.push([x0 + u * w, y0 + d, 13, 'y', 0.07, 6]);
    for (const u of [0.3, 0.6]) out.push([x0 + w, y0 + u * d, 13, 'x', 0.07, 6]);
    for (let i = 0; i < o.dormers; i++) { const dx = x0 + w * (o.dormers === 1 ? 0.55 : [0.22, 0.62][i]), dy = y0 + d * 0.62; out.push([dx + 0.06, dy + 0.16, 32, 'y', 0.08, 5]); }
  }
  return out;
}

/** The castle's square, for the bake: ±B map pixels round a point cy above its middle. */
export const SQUARE = Object.freeze({ B: 170, cy: -80 });

/**
 * Its massing, as a few boxes (squares across from its middle, pixels up, back to front): the bake's flat silhouette
 * while a look bakes, and the stand-in with no WebGL. material: a COLOURS name, or 'team'.
 */
export function massOf(o, g) {
  const b = (x, y, w, d, h, material, z = 0) => ({ x, y, w, d, z, h, material });
  const { R, kx, ky, kw, kz, RH, hall, clock } = g, out = [];
  if (o.wall) out.push(b(-R, -R - 0.1, 2 * R, 0.2, 18, 'stone'), b(-R - 0.1, -R, 0.2, 2 * R, 18, 'stone'));
  if (o.towers) out.push(b(-R - 0.25, -R - 0.25, 0.5, 0.5, 37, 'stone'), b(-R - 0.2, -R - 0.2, 0.4, 0.4, 22, 'team', 37));
  out.push(b(kx, ky, kw, kw, kz + 5, 'stone'));
  if (RH) out.push(b(kx + 0.16, ky + 0.16, kw - 0.32, kw - 0.32, RH * 0.6, 'team', kz + 5));
  if (o.clock) out.push(b(clock.tx, clock.ty, clock.tw, clock.tw, 48, 'plaster'), b(clock.tx + 0.06, clock.ty + 0.06, clock.tw - 0.12, clock.tw - 0.12, 16, 'team', 48));
  if (o.hall) out.push(b(hall.x0, hall.y0, hall.w, hall.d, 18, 'plaster'), b(hall.x0, hall.y0 + 0.16, hall.w, hall.d - 0.32, 12, 'shingle', 18));
  if (o.wall) out.push(b(R - 0.1, -R, 0.2, 2 * R, 18, 'stone'), b(-R, R - 0.1, 2 * R, 0.2, 18, 'stone'));
  if (o.towers) for (const [x, y] of [[R, -R], [-R, R], [R, R]]) out.push(b(x - 0.25, y - 0.25, 0.5, 0.5, 37, 'stone'), b(x - 0.2, y - 0.2, 0.4, 0.4, 22, 'team', 37));
  if (o.gate && o.wall) out.push(b(-0.42, R - 0.17, 0.84, 0.34, 27, 'stone'));
  if (o.palisade) out.push(b(-R, -R, 2 * R, 0.08, 15, 'log'), b(-R, -R, 0.08, 2 * R, 15, 'log'), b(R - 0.08, -R, 0.08, 2 * R, 15, 'log'), b(-R, R - 0.08, 2 * R, 0.08, 15, 'log'));
  if (o.works) for (const w of WAGONS) out.push(b(w.x - 0.14, w.y - 0.09, 0.28, 0.18, 12, 'canvas', 4));
  return out;
}

/**
 * On an industrial lot (§16.5), the wagon yard outside its gate, in place of the barrel cart: its supply wagons (x, y:
 * each one's middle, squares from the castle's; along x), its barrels and its stacked timber, either side of the gate.
 */
export const WAGONS = Object.freeze([{ x: -1.02, y: 1.5 }, { x: -0.62, y: 1.62 }, { x: 0.96, y: 1.58 }]);
export const YARD_GOODS = Object.freeze({ barrels: [[0.58, 1.44], [0.66, 1.56], [0.52, 1.6]], timber: { x: 1.04, y: 1.3, w: 0.36, d: 0.14 } });
/** The packed-earth and cinder colours of an industrial lot's yard, in place of its flagstones (§16.5). */
export const CINDER = Object.freeze({ A: ['#a8977b', '#6f6456'], B: ['#857558', '#544a3c'], C: ['#858a83', '#5a5f5a'] });
let SPECKS = null;
/**
 * An industrial lot's yard (§16.5): its block's squares (from ox, oy, n a side) as packed earth, cinders scattered on
 * it, drawn on its ground before anything stands there.
 */
export function drawYard(ctx, ox, oy, palette = 'A', n = 10) {
  const [earth, cinder] = CINDER[palette] || CINDER.A;
  ctx.beginPath();
  for (const [x, y] of [[ox, oy], [ox + n, oy], [ox + n, oy + n], [ox, oy + n]]) ctx.lineTo(...iso(x, y));
  ctx.closePath(); ctx.fillStyle = dim(earth); ctx.fill();
  if (!SPECKS || SPECKS.n !== n) { // (its cinders: one path, the same for every lot, round its corner)
    const path = new Path2D();
    for (let i = 0; i < n * n * 6; i++) { const [x, y] = iso((hash(`c${i}`) % 1000) / 1000 * n, (hash(`d${i}`) % 1000) / 1000 * n); path.rect(x - 0.8, y - 0.4, 1.6, 0.8); }
    SPECKS = { n, path };
  }
  const [x0, y0] = iso(ox, oy);
  ctx.save(); ctx.translate(x0, y0); ctx.fillStyle = dim(cinder); ctx.fill(SPECKS.path); ctx.restore();
}
/** The stand-in with no WebGL: its massing, flat, inked, at (cx, cy) on the map, in colours (COLOURS, team). */
export function drawMass(ctx, cx, cy, mass, colours) {
  for (const m of mass) box(ctx, cx + m.x, cy + m.y, m.w, m.d, m.h, faceCols(dim(colours[m.material])), m.z);
}

/** Its shadow on its block, long by day and faint at night. */
export function drawShadow(ctx, cx, cy, g) {
  castShadow(ctx, cx - 1.3, cy - 1.3, 2.6, 2.6, Math.min(80, g.apex * 0.4), 0.26 * (1 - darkness() * 0.75));
}

// ---------- what moves, live over the bake ----------

const POLE = '#6b4a2e', BARS = '#4a4e57', HANDS = '#3a3530';
/** A flag on a pole from (x, y) on the screen, h high, stirring (id: its own phase); full (0–1): flying out full, straight and long. */
function flag(ctx, x, y, h, team, t, id, full = 0) {
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - h); stroke(ctx, dim(POLE), 1.2);
  const w = Math.sin(t * (5 + 7 * full) + id) * 1.6 * (1 - 0.7 * full), L = 13 + 6 * full;
  inkPoly(ctx, [[x, y - h + 1], [x + L, y - h + 3 + w - 2 * full], [x + L - 3.5, y - h + 5.5 + w * 0.6 - full], [x + L, y - h + 8 + w - 2 * full], [x, y - h + 8]], team, team, 0.8);
}
/** A banner hanging down a +y face from z1 to z0, w across, its foot swinging with the wind (full, 0–1: blown out); a gold device. */
function banner(ctx, x, yf, z0, z1, team, w, t, id, full = 0) {
  const s = Math.sin(t * 1.7 + id) * 0.025 + Math.sin(t * 3.1 + id * 2) * 0.012 + 0.09 * full;
  const P = (u, z) => { const k = (z1 - z) / (z1 - z0); return iso(x + u + s * k * k, yf + Math.abs(s) * k, z); };
  inkPoly(ctx, [P(0, z1), P(w, z1), P(w, z0), P(w / 2, z0 + 6), P(0, z0)], team, team, 0.8);
  const ctr = P(w / 2, (z0 + z1) / 2 + 4);
  ctx.beginPath(); ctx.arc(ctr[0], ctr[1], 2.4, 0, 7); ctx.fillStyle = dim(COLOURS.gold); ctx.fill();
}
/** A chimney's smoke rising from (x, y) on the screen. */
function smoke(ctx, x, y, t) {
  const a = ctx.globalAlpha, c = dim('#d8d4cc');
  for (let i = 0; i < 4; i++) {
    const k = (t * 0.35 + i / 4) % 1;
    ctx.globalAlpha = a * 0.5 * (1 - k);
    ctx.beginPath(); ctx.arc(x + Math.sin(k * 5) * 3 + k * 7, y - k * 26, 2.2 + k * 4.5, 0, 7); ctx.fillStyle = c; ctx.fill();
  }
  ctx.globalAlpha = a;
}
/** A torch's flame at (x, y) on the screen. */
function flame(ctx, x, y, s, t, ph) {
  const fl = Math.sin(t * 13 + ph) * 2 + Math.sin(t * 7.3 + ph * 2) * 1.5;
  const path = (k) => { ctx.beginPath(); ctx.moveTo(x - s * 4 * k, y); ctx.quadraticCurveTo(x - s * 5.5 * k, y - s * 8 * k, x + fl * 0.4, y - s * 15 * k - fl); ctx.quadraticCurveTo(x + s * 5.5 * k, y - s * 8 * k, x + s * 4 * k, y); ctx.closePath(); };
  path(1); ctx.fillStyle = '#ff8a2a'; ctx.fill(); stroke(ctx, '#e0461e', 0.7);
  path(0.55); ctx.fillStyle = '#ffd35a'; ctx.fill();
}

const GATES = new Map(); // (each castle's portcullis: { up: how far, 0–1; t: when }, by its key)
const GATE_RATE = 0.36; // (of its travel a second: about 3 s up or down, whatever the frame rate)
/** How far up a portcullis stands at t (s), easing toward up (busy, by day) or down. */
function gateAt(key, want, t) {
  const g = GATES.get(key) ?? { up: want, t };
  const dt = clamp(t - g.t, 0, 0.5);
  g.up += clamp(want - g.up, -GATE_RATE * dt, GATE_RATE * dt); g.t = t;
  GATES.set(key, g);
  return g.up;
}

/**
 * What moves on the castle at (cx, cy), over its bake: the keep's banner and the flags on the keep and the corner
 * towers, stirring; the clock at the real local time (hour, 0–24 with its minutes); the great hall's chimney smoking
 * while any agent on the lot is at work (busy); the portcullis up while any agent works, down when all rest, or at
 * night; and after dark the windows and a torch each side of the gate. key: its block's (for its portcullis).
 */
export function drawLive(ctx, cx, cy, o, g, team, { t = 0, busy = false, hour = 12, key = '', palette = 'A', full = 0, crowned = false } = {}) {
  const dark = darkness(), night = dark > 0.5, tm = dim(team); // (full: its flags and banners flying out, a landmark's Level-up light; crowned: the Royal crown's standard flies in place of the keep's flag)
  if (o.roofed) banner(ctx, cx + g.kx + g.kw / 2 - 0.09, cy + g.ky + g.kw + 0.01, g.kz - 52, g.kz - 8, tm, 0.18, t, 1, full);
  const A = iso(cx + g.kc[0], cy + g.kc[1], g.apex);
  if (!crowned) flag(ctx, A[0], A[1], 16, tm, t, 7, full);
  if (o.towers) for (const [x, y, id] of [[g.R, -g.R, 3], [-g.R, g.R, 5], [g.R, g.R, 9]]) { const p = iso(cx + x, cy + y, g.TW + 7 + 24.5 + 3); flag(ctx, p[0], p[1], 10, tm, t, id, full); }
  if (o.hall && busy) { const [hx, hy] = g.chim, s = iso(cx + hx + 0.065, cy + hy + 0.065, 53); smoke(ctx, s[0], s[1], t); }
  if (o.clock) {
    const { tx, ty, tw } = g.clock, fx = cx + tx + tw / 2, fy = cy + ty + tw + 0.035, h = hour % 12, m = (hour % 1) * 60;
    const hand = (ang, len, k) => { const a = iso(fx, fy, 37), b = iso(fx + Math.sin(ang) * len, fy, 37 + Math.cos(ang) * len * 45); ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); stroke(ctx, dim(HANDS), k); };
    hand((h / 12) * Math.PI * 2 + (m / 720) * Math.PI * 2, 0.06, 1.1); hand((m / 60) * Math.PI * 2, 0.095, 0.8);
  }
  if (o.gate && o.wall) {
    const { gy0, gd } = g.gate, yf = cy + gy0 + gd + 0.012;
    banner(ctx, cx - 0.08, yf + 0.004, 15, 24, tm, 0.16, t, 4, full);
    const up = gateAt(key, busy && !night ? 1 : 0, t), bottom = up * 9, top = 11; // (the bars hang from the arch's top; raised, only their feet show)
    for (let u = -0.12; u <= 0.121; u += 0.04) {
      const zt = top - (1 - Math.sqrt(Math.max(0, 1 - (u / 0.13) ** 2))) * 4;
      if (zt <= bottom) continue;
      ctx.beginPath(); ctx.moveTo(...iso(cx + u, yf, bottom)); ctx.lineTo(...iso(cx + u, yf, zt)); stroke(ctx, dim(BARS), 1);
    }
    for (let z = bottom + 2; z < top - 1; z += 3.5) { ctx.beginPath(); ctx.moveTo(...iso(cx - 0.12, yf, z)); ctx.lineTo(...iso(cx + 0.12, yf, z)); stroke(ctx, dim(BARS), 0.7); }
    if (dark > 0.1) for (const s of [-1, 1]) { const [x, y] = iso(cx + s * 0.24, yf, 16); overNight(ctx, (c) => { flame(c, x, y, 0.4, t, s * 2); glow(c, x, y - 4, 26, `rgba(255,170,80,${0.55 * dark})`); }); } // (the torches: over the night)
  }
  if (dark > 0.05) for (const [x, y, z, face, w, h] of windowsOf(o, g)) {
    const [px, py] = iso(cx + x + (face === 'y' ? w / 2 : 0.02), cy + y + (face === 'y' ? 0.02 : w / 2), z + h * 0.6);
    overNight(ctx, (c) => glow(c, px, py, 7, lightOf(palette, 0.5 * dark))); // (lit over the night: §11.1)
  }
}
