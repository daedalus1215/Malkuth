// Human's four landmarks (docs/specs/warcraft-town.md §15): everything about them but their solids, so they can
// be worked out, tested and drawn as a stand-in without three.js. Their solids are landmarks.js's, baked through the
// shared bake cache and laid on the map; what moves or shines is drawn here, live, over the bake. None is tied to
// agents (§15.2).
//
//   10 h   Paladin statue, at City's statue's spot: white stone on a stepped plinth, warhammer raised, its head gilded,
//          a short cloak in the castle colour. Still by day, with no glint; after dark a footlight from below and a
//          faint warm glow on the hammer's head.
//   25 h   Herald's arch, at City's arch's spot over the way in: a round stone arch, the project's arms at its keystone
//          (a small baked piece of its own: a shield in the castle colour, one gold charge of six by the project's
//          seed), a long banner in the castle colour down each pillar, stirring, a stone herald with a trumpet on each
//          pillar's top, a lantern under the arch after dark.
//   60 h   Fountain of Health, at City's garden's spot: a round basin, a carved column, a gilded bowl, its water running,
//          a faint green-gold glow breathing always (one of the night's lights); a small paved court, a clipped hedge,
//          two benches.
//   120 h  Royal crown, on the keep (City's spire's place): its own baked piece laid over the keep, fitted to its seeded
//          roof (high or tiered), so earning it never re-bakes the castle: a gold band with eight points and balls, the
//          gold royal spire out of it, a gold-fringed standard in the castle colour flying live. Its spire's ball stays
//          CROWN.rise over the keep's apex (under 70 px), so the crowned keep stays under City's tallest tower.
//
// And the moment one's earned (§15.5), the Celebration setting's two shows, drawn over the town: Level-up light (golden
// rings swirling up round the new landmark, round the keep at 120 h, gold motes rising, for about 4 s, while every flag
// and banner on the castle flies out full: fullAt) or Fireworks (City's 9 rockets, here launched from the castle's
// walls, in gold, white and the castle colour only; City's drawShows copied so each show has its own colours and launch
// points). Silent: the tournament lists' cheer is City's, as it stands.
//
// The art reads no theme and no Town flow: wc3town.js hands in where a block is, its castle, its colour and the clock.
// A first representation, to be tweaked.
import { iso, hash, glow, castShadow, faceCols, clamp } from '../../../draw.js';
import { inkPoly, stroke, box } from '../../../fieldguide/ink.js';
import { dim, darkness, overNight } from '../../../fieldguide/dim.js';
import { remapped, lightOf } from './palettes.js';

/** The four, in the order they're earned: which City landmark each is the counterpart of (City's ids), its own id. */
export const IDS = Object.freeze([
  { id: 'statue', city: 'statue' },
  { id: 'arch', city: 'arch' },
  { id: 'fountain', city: 'garden' },
  { id: 'crown', city: 'spire' },
]);

/** Where each on the ground stands on its block, from its corner: City's places (city/js/landmarks.js PLACES, copied). */
export const PLACES = Object.freeze({
  statue: Object.freeze([3.48, 8.82, 4.16, 9.5]),
  arch: Object.freeze([1.95, 9.05, 3.25, 9.45]),
  fountain: Object.freeze([0.15, 8.3, 1.65, 9.8]),
});
/** A ground landmark's middle on block p (its corner at p.ox, p.oy). */
export const middleOf = (p, id) => { const [x0, y0, x1, y1] = PLACES[id]; return [p.ox + (x0 + x1) / 2, p.oy + (y0 + y1) / 2]; };

/** Their own colours (palette A); a palette remaps the stone (coloursIn). The castle colour (team) is not among them. */
export const COLOURS = Object.freeze({
  stone: '#e7e4dd', plinth: '#bdb8ad', course: '#d7d4cd', marble: '#f4f2ec', gold: '#e6b53e', oak: '#7a5233',
  hedge: '#4f8c36', water: '#7cc3d6', paving: '#d6d0c2', iron: '#4a4e57',
});
/** Their colours under palette (A, B or C: §11), the team not among them. */
export const coloursIn = (palette = 'A') => remapped(COLOURS, palette);

/** The six charges the project's arms take one of, by its seed (§15.4). */
export const CHARGES = Object.freeze(['lion', 'eagle', 'tower', 'swords', 'crown', 'sun']);
/** The project's charge (key: its block's), the same every day. */
export const chargeOf = (key) => CHARGES[hash(`arms|${key || ''}`) % CHARGES.length];

/** Each baked piece's square, for the bake: ±B map pixels round a point cy above its anchor. */
export const SQUARES = Object.freeze({
  statue: Object.freeze({ B: 56, cy: -44 }),
  arch: Object.freeze({ B: 60, cy: -40 }),
  fountain: Object.freeze({ B: 64, cy: -14 }),
  arms: Object.freeze({ B: 14, cy: -51 }),
});
/** How high each stands (px, its top), for its shadow, its hit box and the celebration round it. */
export const HEIGHTS = Object.freeze({ statue: 84, arch: 76, fountain: 28 });

// ---------- the arch's parts, in squares from its middle (along x across the way in, its face toward +y) ----------

export const ARCH = Object.freeze({ X: 0.65, P: 0.28, D: 0.2, H: 44, top: 59, herald: 0.51, keyZ: 51 });

// ---------- the crown: fitted to the keep ----------

/** The crown's measures: its spire's ball's top over the keep's apex (rise), the band's height, the standard's place. */
export const CROWN = Object.freeze({ rise: 49, band: 6, points: 7, flagTop: 44, flagH: 14 });
/**
 * Where the crown sits on keep geometry g (castle-plan.js geomOf): its band's foot z (top) on the roof, a third of the
 * way up a high roof or on the tiered roof's upper pyramid, and the roof's half-width there (half), in squares.
 */
export function crownFit(g) {
  if (g.roof === 'tiered') {
    const z0 = g.kz + 21, h = g.RH - 16, top = z0 + h * 0.3;
    return { top, half: ((g.kw - 0.26) / 2) * (1 - (top - z0) / h), z0, h, side: g.kw - 0.26 };
  }
  const z0 = g.kz + 5, h = g.RH, top = z0 + h * 0.36;
  return { top, half: ((g.kw - 0.16) / 2) * (1 - (top - z0) / h), z0, h, side: g.kw - 0.16 };
}
/** The crowned keep's top (px): the spire's ball. */
export const crownTop = (g) => g.apex + CROWN.rise;
/** The crown's square for the bake, round the keep's middle: its band to its spire's top. */
export const crownSquare = (g) => { const f = crownFit(g); return { B: Math.ceil((crownTop(g) - f.top) / 2) + 16, cy: -Math.round((crownTop(g) + f.top) / 2) }; };
/** A keep's look name for the crown's bake (the crown fits the keep's roof): its keep, k0–k2. */
export const crownName = (o) => `k${o.keep}`;

// ---------- the stand-in: massing ----------

/**
 * A piece's massing, as a few boxes (squares across from its anchor, pixels up, back to front): the bake's flat
 * silhouette while a look bakes, and the stand-in with no WebGL. material: a COLOURS name, or 'team'. g: the keep's
 * geometry (the crown's).
 */
export function massOf(kind, g = null) {
  const b = (x, y, w, d, h, material, z = 0) => ({ x, y, w, d, z, h, material });
  if (kind === 'statue') return [b(-0.3, -0.3, 0.6, 0.6, 4, 'plinth'), b(-0.2, -0.2, 0.4, 0.4, 20, 'stone', 4), b(-0.08, -0.1, 0.12, 0.06, 26, 'team', 26), b(-0.07, -0.05, 0.14, 0.12, 34, 'marble', 24), b(0.1, -0.03, 0.06, 0.06, 6, 'gold', 76)];
  if (kind === 'arch') {
    const { X, P, D, H, top } = ARCH;
    return [b(-X, -D, P, 2 * D, H, 'stone'), b(-X, -D, 2 * X, 2 * D, top - H, 'stone', H), b(X - P, -D, P, 2 * D, H, 'stone'),
      b(-ARCH.herald - 0.05, -0.05, 0.1, 0.1, 14, 'marble', top), b(ARCH.herald - 0.05, -0.05, 0.1, 0.1, 14, 'marble', top)];
  }
  if (kind === 'fountain') return [b(-0.72, -0.72, 1.44, 1.44, 1, 'paving'), b(-0.74, -0.74, 1.48, 0.12, 7, 'hedge'), b(-0.74, -0.62, 0.12, 1.36, 7, 'hedge'), b(-0.36, -0.36, 0.72, 0.72, 6, 'stone'), b(-0.06, -0.06, 0.12, 0.12, 14, 'stone', 6), b(-0.14, -0.14, 0.28, 0.28, 4, 'gold', 20)];
  if (kind === 'arms') return [b(-0.09, 0.2, 0.18, 0.03, 13, 'team', 44), b(-0.04, 0.23, 0.08, 0.01, 6, 'gold', 48)];
  if (kind === 'crown') {
    const f = crownFit(g), r = f.half + 0.03;
    return [b(-r, -r, 2 * r, 2 * r, CROWN.band + CROWN.points, 'gold', f.top), b(-0.04, -0.04, 0.08, 0.08, crownTop(g) - g.apex + 8, 'gold', g.apex - 8)];
  }
  return [];
}
/** The stand-in with no WebGL: its massing, flat, inked, at (cx, cy) on the map, in colours (COLOURS, team). */
export function drawMass(ctx, cx, cy, mass, colours) {
  for (const m of mass) box(ctx, cx + m.x, cy + m.y, m.w, m.d, m.h, faceCols(dim(colours[m.material])), m.z);
}
/** A piece's shadow on its block, long by day and faint at night. */
export function drawShadow(ctx, kind, gx, gy) {
  const s = kind === 'fountain' ? 0.5 : kind === 'arch' ? 0.66 : 0.3, d = kind === 'arch' ? 0.2 : s;
  castShadow(ctx, gx - s, gy - d, 2 * s, 2 * d, HEIGHTS[kind] * 0.4, 0.22 * (1 - darkness() * 0.75));
}

// ---------- what moves or shines, live over the bake ----------

const POLE = '#6b4a2e';
/** A banner hanging down a +y face at x from z1 to z0, w across, stirring; a gold device (castle-plan.js's banner). */
function banner(ctx, x, yf, z0, z1, team, w, t, id) {
  const s = Math.sin(t * 1.7 + id) * 0.025 + Math.sin(t * 3.1 + id * 2) * 0.012;
  const P = (u, z) => { const k = (z1 - z) / (z1 - z0); return iso(x + u + s * k * k, yf + Math.abs(s) * k, z); };
  inkPoly(ctx, [P(0, z1), P(w, z1), P(w, z0), P(w / 2, z0 + 5), P(0, z0)], team, team, 0.8);
  const c = P(w / 2, z1 - 7);
  ctx.beginPath(); ctx.arc(c[0], c[1], 2.2, 0, 7); ctx.fillStyle = dim(COLOURS.gold); ctx.fill();
}
/** The royal standard, flying from a pole at (x, y) on the screen (its top), h deep: the castle colour, a gold fringe and a gold device. */
function standard(ctx, x, y, h, team, t) {
  const w = Math.sin(t * 4) * 2, pts = [[x, y], [x + 22, y + 2 + w], [x + 22, y + h + w], [x, y + h]];
  inkPoly(ctx, pts, team, team, 0.8);
  ctx.beginPath(); ctx.moveTo(x + 22, y + 2 + w); ctx.lineTo(x + 22, y + h + w); ctx.lineTo(x, y + h); stroke(ctx, dim(COLOURS.gold), 1.6);
  ctx.beginPath(); ctx.arc(x + 11, y + h / 2 + 1 + w * 0.5, 2.8, 0, 7); ctx.fillStyle = dim(COLOURS.gold); ctx.fill();
}

/** The statue's live parts at its middle (gx, gy): nothing by day (no glint); after dark its footlight and its hammer's glow. */
function statueLive(ctx, gx, gy, { palette = 'A' } = {}) {
  const dark = darkness();
  if (dark <= 0.3) return;
  const [fx, fy] = iso(gx, gy + 0.32, 2), [hx, hy] = iso(gx + 0.12, gy, 80);
  overNight(ctx, (c) => {
    glow(c, fx, fy - 30, 32, lightOf(palette, 0.32 * dark), 1.5); // (the footlight, up its front)
    glow(c, fx, fy, 9, lightOf(palette, 0.6 * dark));
    glow(c, hx, hy, 9, `rgba(255,206,120,${0.5 * dark})`); // (the hammer's head, warm)
  });
}
/** The arch's live parts at its middle (gx, gy): its two banners stirring, the lantern under it after dark. */
function archLive(ctx, gx, gy, team, { t = 0, palette = 'A', full = 0 } = {}) {
  const { X, P, D } = ARCH, tm = dim(team), yf = gy + D + 0.012;
  for (const [x, id] of [[gx - X + P / 2 - 0.08, 2], [gx + X - P / 2 - 0.08, 6]]) banner(ctx, x, yf, 8, 40, tm, 0.16, t * (1 + full), id);
  const [lx, ly] = iso(gx, gy + 0.05, 36);
  ctx.beginPath(); ctx.moveTo(lx, ly - 6); ctx.lineTo(lx, ly - 2); stroke(ctx, dim(COLOURS.iron), 0.8);
  const dark = darkness();
  ctx.fillStyle = dark > 0.3 ? '#ffe2a0' : dim('#d9c48a');
  ctx.fillRect(lx - 1.6, ly - 2, 3.2, 4.4);
  ctx.beginPath(); ctx.rect(lx - 1.6, ly - 2, 3.2, 4.4); stroke(ctx, dim(COLOURS.iron), 0.7);
  if (dark > 0.3) overNight(ctx, (c) => { glow(c, lx, ly, 22, lightOf(palette, 0.55 * dark)); glow(c, lx, ly + 30, 26, lightOf(palette, 0.18 * dark), 0.5); });
}
const HEALTH = [200, 236, 140]; // (the fountain's glow: a faint green-gold)
/** The fountain's live parts at its middle (gx, gy): its water running from the gilded bowl, rings on the basin, its glow breathing. */
function fountainLive(ctx, gx, gy, { t = 0 } = {}) {
  const [fx, fy] = iso(gx, gy, 6), [bx, by] = iso(gx, gy, 23), R = 0.36 * 32 * Math.SQRT2 - 3;
  ctx.save();
  for (let k = 0; k < 2; k++) { // (rings spreading on the basin)
    const u = (t * 0.45 + k * 0.5) % 1, rx = 5 + u * (R - 6);
    ctx.strokeStyle = `rgba(255,255,255,${0.5 * (1 - u)})`; ctx.lineWidth = 0.7;
    ctx.beginPath(); ctx.ellipse(fx, fy, rx, rx / 2, 0, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(220,242,255,0.8)'; ctx.lineWidth = 0.9; // (spilling from the bowl's rim all round, down to the basin)
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2, c = Math.cos(a), s = Math.sin(a), r0 = 6.2, r1 = R * 0.62;
    ctx.moveTo(bx + c * r0, by + s * r0 * 0.5);
    ctx.quadraticCurveTo(bx + c * (r0 + 3), by + s * r0 * 0.5 + 2, fx + c * r1, fy + s * r1 * 0.5);
  }
  ctx.stroke();
  ctx.fillStyle = 'rgba(235,248,255,0.9)'; ctx.beginPath(); // (drops falling)
  for (let i = 0; i < 6; i++) { const u = (t * 1.2 + i / 6) % 1, a = i * 2.3, x = bx + Math.cos(a) * (6 + u * 6), y = by + u * u * 15; ctx.moveTo(x + 0.7, y); ctx.arc(x, y, 0.7, 0, 7); }
  ctx.fill();
  ctx.restore();
  const breath = 0.5 + 0.5 * Math.sin(t * 0.9), dark = darkness(), a = 0.1 + 0.08 * breath; // (breathing, always; brighter after dark)
  glow(ctx, bx, by + 6, 20 + 4 * breath, `rgba(${HEALTH.join(',')},${a})`);
  if (dark > 0.05) overNight(ctx, (c) => glow(c, bx, by + 8, 34 + 6 * breath, `rgba(${HEALTH.join(',')},${(0.25 + 0.15 * breath) * dark})`, 0.8));
}

/**
 * A ground landmark (kind: statue, arch or fountain) at its middle (gx, gy): its shadow, its bake (m: landmarks.js, or
 * null: its flat massing stands in), the project's arms on the arch (charge), then what moves or shines. place: what it
 * last showed baked stays up while a new look bakes. Returns its hit box.
 */
export function drawLandmark(ctx, kind, gx, gy, { team, palette = 'A', charge = 'lion', t = 0, place = '' } = {}, m = null) {
  drawShadow(ctx, kind, gx, gy);
  const colours = { ...coloursIn(palette), team };
  if (!m || m.drawLandmark(ctx, kind, gx, gy, { team, palette, place }) === false) drawMass(ctx, gx, gy, massOf(kind), colours);
  if (kind === 'arch' && (!m || m.drawArms(ctx, gx, gy, { team, charge, place }) === false)) drawMass(ctx, gx, gy, massOf('arms'), colours);
  if (kind === 'statue') statueLive(ctx, gx, gy, { palette });
  else if (kind === 'arch') archLive(ctx, gx, gy, team, { t, palette });
  else if (kind === 'fountain') fountainLive(ctx, gx, gy, { t });
  const [x, y] = iso(gx, gy), w = kind === 'statue' ? 22 : 50;
  return { x0: x - w, y0: y - HEIGHTS[kind] - 6, x1: x + w, y1: y + 18 };
}
/**
 * The Royal crown on castle (cx, cy), its keep's geometry g (castle-plan.js geomOf) and look o (specOf): its bake laid
 * over the keep (m: landmarks.js, else its massing), then the standard flying and, after dark, the keep's lamplight on it.
 */
export function drawCrown(ctx, cx, cy, o, g, team, { palette = 'A', t = 0, place = '' } = {}, m = null) {
  const [kx, ky] = [cx + g.kc[0], cy + g.kc[1]];
  if (!m || m.drawCrown(ctx, kx, ky, o, g, team, { palette, place }) === false) drawMass(ctx, kx, ky, massOf('crown', g), { ...coloursIn(palette), team });
  const [sx, sy] = iso(kx, ky, g.apex + CROWN.flagTop);
  standard(ctx, sx + 0.6, sy, CROWN.flagH, dim(team), t);
  const dark = darkness();
  if (dark > 0.3) { const [lx, ly] = iso(kx, ky, crownFit(g).top + 4); overNight(ctx, (c) => glow(c, lx, ly, 20, lightOf(palette, 0.4 * dark), 0.7)); }
}

// ---------- the celebration (§15.5) ----------

export const SHOWS = []; // (each show up: { kind: 'light' | 'fireworks', key, t0, ... })
export const LIGHT_S = 4; // (Level-up light: about 4 s)
const RISE = 1.1, BURST = 1.8; // (a rocket's seconds going up, and its burst's: City's)
const WHITE = '#ffffff';
/** A seeded random number from 0 to 1, a new one each call (City's). */
function rng(seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => { s = (s + 0x6d2b79f5) | 0; let x = Math.imul(s ^ (s >>> 15), 1 | s); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
}
/** Whether the viewer asks for less motion (no show then: §15.5). */
export const reduceMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
/** The colours a Fireworks show's sparks take: gold, white and the castle colour, only. */
export const sparksOf = (team) => [COLOURS.gold, WHITE, team];

/**
 * Starts the celebration of a landmark just earned, at now (s): kind 'light' or 'fireworks' (the Celebration setting).
 * at: { key (the block's), team, spot: [gx, gy] (the new landmark's middle; the keep's at 120 h), z0, z1 (its foot and
 * top, px), r (squares round it), castle: [gx, gy] (the castle's middle), R (its walls' half-width, squares) }. None
 * under reduced motion. Returns how many shows it started (0 or 1).
 */
export function launch(kind, at, now, seed = 1) {
  if (reduceMotion()) return 0;
  if (kind === 'fireworks') {
    const r = rng(seed), [cx, cy] = at.castle, R = at.R || 1.22, [tx, ty] = iso(cx, cy), rockets = [];
    for (let i = 0; i < 9; i++) { // (City's 9, from along the castle's four walls)
      const u = (r() * 2 - 1) * R, side = Math.floor(r() * 4), [wx, wy] = [[u, -R], [R, u], [u, R], [-R, u]][side];
      rockets.push({ from: iso(cx + wx, cy + wy, 20), to: [tx + (r() - 0.5) * 240, ty - 220 - r() * 120], t0: now + i * 0.42 + r() * 0.2, seed: seed + i * 97 });
    }
    SHOWS.push({ kind, key: at.key, t0: now, rockets, sparks: sparksOf(at.team) });
  } else SHOWS.push({ kind: 'light', key: at.key, t0: now, spot: at.spot, z0: at.z0 || 0, z1: at.z1 || 60, r: at.r || 0.5, seed });
  return 1;
}
/** How far the castle on block key flies its flags and banners out full at now (0–1): while its Level-up light is up. */
export function fullAt(key, now) {
  let f = 0;
  for (const s of SHOWS) if (s.kind === 'light' && s.key === key) { const a = now - s.t0; if (a >= 0 && a < LIGHT_S) f = Math.max(f, clamp(a / 0.4, 0, 1) * clamp((LIGHT_S - a) / 0.6, 0, 1)); }
  return f;
}
/** Whether any show is up at now (the world kept drawing smoothly meanwhile). */
export const showing = (now) => SHOWS.some((s) => now - s.t0 < (s.kind === 'light' ? LIGHT_S : 4.4 + RISE + BURST));

/** Level-up light at now: golden rings swirling up round its spot, gold motes rising, a glow at its foot. */
function drawLight(ctx, s, now) {
  const a = now - s.t0;
  if (a < 0) return;
  const k = clamp(a / 0.3, 0, 1) * clamp((LIGHT_S - a) / 0.8, 0, 1), [gx, gy] = s.spot, rx = s.r * 32 * Math.SQRT2 + 8;
  const [bx, by] = iso(gx, gy, s.z0);
  ctx.save();
  glow(ctx, bx, by, rx * 1.4, `rgba(255,214,110,${0.35 * k})`, 0.6);
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) { // (three rings, one after another, each swirling up from its foot past its top)
    const u = ((a * 0.55 + i / 3) % 1), z = s.z0 + (s.z1 - s.z0 + 20) * u, [x, y] = iso(gx, gy, z), w = rx * (1 - u * 0.35);
    ctx.globalAlpha = k * (1 - u * 0.7);
    ctx.strokeStyle = '#ffd45a'; ctx.lineWidth = 2.2;
    ctx.setLineDash?.([w * 0.9, w * 0.35]); ctx.lineDashOffset = -a * 60 - i * 20; // (its arcs going round)
    ctx.beginPath(); ctx.ellipse(x, y, w, w / 2, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#fff6c8'; ctx.lineWidth = 0.8; ctx.stroke();
  }
  ctx.setLineDash?.([]);
  const r = rng(s.seed);
  ctx.fillStyle = '#ffe48a';
  for (let i = 0; i < 26; i++) { // (gold motes rising, wavering)
    const ph = r(), ang = r() * Math.PI * 2, rr = r() * 0.9, u = (a * (0.35 + r() * 0.2) + ph) % 1;
    const [x, y] = iso(gx + Math.cos(ang) * s.r * rr, gy + Math.sin(ang) * s.r * rr, s.z0 + u * (s.z1 - s.z0 + 40));
    ctx.globalAlpha = k * Math.sin(u * Math.PI);
    ctx.fillRect(x + Math.sin(a * 3 + ph * 9) * 2 - 1, y - 1, 2, 2);
  }
  ctx.restore();
}
/** '#rrggbb' at opacity a, as rgba(). */
const alphaOf = (c, a) => `rgba(${parseInt(c.slice(1, 3), 16)},${parseInt(c.slice(3, 5), 16)},${parseInt(c.slice(5, 7), 16)},${a})`;
/** One rocket of a Fireworks show at now, going up, then its burst falling and fading (City's drawShows, its colours the show's). */
function drawRocket(ctx, s, sparks, now) {
  const age = now - s.t0;
  if (age < 0 || age > RISE + BURST) return;
  const r = rng(s.seed), c1 = sparks[Math.floor(r() * sparks.length)], c2 = sparks[Math.floor(r() * sparks.length)];
  if (age < RISE) {
    for (let k = 0; k < 6; k++) {
      const u = clamp(age / RISE - k * 0.035, 0, 1), x = s.from[0] + (s.to[0] - s.from[0]) * u, y = s.from[1] + (s.to[1] - s.from[1]) * (1 - (1 - u) ** 2);
      ctx.globalAlpha = 1; ctx.fillStyle = k ? `rgba(255,244,214,${0.5 - k * 0.08})` : '#fff6d0'; // (white, warm)
      ctx.fillRect(x - 1, y - 1, k ? 2 : 3, k ? 2 : 3);
    }
    return;
  }
  const b = age - RISE, fade = 1 - b / BURST, speed = 120 + r() * 60;
  const at = (a, v, tt) => { const d = (v * (1 - Math.exp(-tt * 2.2))) / 2.2; return [s.to[0] + Math.cos(a) * d, s.to[1] + Math.sin(a) * d * 0.85 + 20 * tt * tt]; };
  glow(ctx, s.to[0], s.to[1] + 10 * b * b, speed * 0.42 * (1 - Math.exp(-b * 2.2)) + 10, alphaOf(c1, 0.3 * fade));
  for (let k = 0; k < 44; k++) {
    if (fade < 0.35 && (k + Math.floor(b * 20)) % 3 === 0) continue;
    const inner = k % 3 === 0, a = (k / 44) * Math.PI * 2 + r() * 0.15, v = speed * (inner ? 0.5 : 0.82 + 0.18 * Math.sin(k * 7.3));
    const [x, y] = at(a, v, b), [px, py] = at(a, v, Math.max(0, b - 0.14)), c = inner ? c2 : c1;
    ctx.globalAlpha = Math.max(0, fade) * 0.8; ctx.strokeStyle = c; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(x, y); ctx.stroke();
    ctx.globalAlpha = Math.max(0, fade); ctx.fillStyle = fade > 0.85 ? '#fffbe8' : c; ctx.fillRect(x - 2, y - 2, 4, 4);
  }
  ctx.globalAlpha = 1;
  if (b < 0.12) { ctx.globalAlpha = 1 - b / 0.12; ctx.fillStyle = '#fff8e0'; ctx.beginPath(); ctx.arc(s.to[0], s.to[1], 14, 0, Math.PI * 2); ctx.fill(); }
}
/** What's in the air at now (the world's drawAir, over all that stands): each show up; those over, cleared. */
export function drawShows(ctx, now) {
  for (let i = SHOWS.length - 1; i >= 0; i--) {
    const s = SHOWS[i];
    if (s.kind === 'light') { if (now - s.t0 > LIGHT_S) { SHOWS.splice(i, 1); continue; } drawLight(ctx, s, now); continue; }
    if (s.rockets.every((q) => now - q.t0 > RISE + BURST)) { SHOWS.splice(i, 1); continue; }
    ctx.save(); ctx.lineCap = 'round';
    for (const q of s.rockets) drawRocket(ctx, q, s.sparks, now);
    ctx.restore();
  }
}
