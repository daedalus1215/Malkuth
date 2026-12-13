// Human's ways and river (docs/specs/warcraft-town.md §14.1, §14.3): everything about them but their solids, so
// they can be worked out, tested and drawn as stand-ins without three.js. Their solids are ways.js's, baked through the
// shared bake cache and laid on the map; what moves or shines is drawn here, live, over the bake (the lights through
// overNight, over the night's multiply). A first representation, to be tweaked.
//
//   Roads: City's streets as cobbled roads of grey setts, the same two squares wide, a low stone edge for the kerb, no
//     centre line and no zebras; out in the country, dirt tracks with two cart ruts; flagstones on the lots' paths, the
//     yards and the middle.
//   Braziers at the junctions (old Warcraft Human's own lamp, the prototype's): an iron bowl on a stone foot, its fire
//     always burning, its light over the night.
//   The middle: a market square, its market cross, a stone well under a little thatched roof, and oaks.
//   Bridges: stone arch bridges where a road crosses the river, parapets along both sides and an iron lantern at each
//     end, lit after dark with its light in the water.
//   Banks: a stone quay along the stretch in town; grassy (City's own, in the palette) out in the country.
//   Barges: poled, or under a single plain square sail (never team-coloured: §11.2), with barrels, grain sacks or
//     timber; a lantern at the stern after dark. Two moored in a harbour block's basin (basin-plan.js, §16.8).
//   A harbour basin's mouth: its lock, two timber gates closed across it, their balance beams out over the quay; and
//     its harbour light on the pierhead, a stone post with a lantern on it, lit after dark, its light over the night.
//
// Where each thing is (which squares are street, lane or bridge; the river's course; the boats' comings and goings) is
// Town flow's and City's: wc3town.js hands those facts in, as Warcraft Town's art reads no theme.
import { iso, hash2, glow, ellipse, poly, softShadow, faceCols } from '../../../draw.js';
import { box, stroke } from '../../../fieldguide/ink.js';
import { dim, darkness, overNight } from '../../../fieldguide/dim.js';
import { remapped, lightOf } from './palettes.js';

/** The models' colours (palette A's; the named materials remapped by palette: palettes.js remapped). */
export const COLOURS = Object.freeze({
  stone: '#e7e4dd', plinth: '#bdb8ad', darkstone: '#9b968c', beam: '#8b5a36', timber: '#b58450', thatch: '#d6b25e',
  shingle: '#a8a294', iron: '#4a4e57', gold: '#e6b53e', bark: '#6e4a2c', leaf: '#5f9f3c', leafl: '#79b84a',
  water: '#3e9fa8', charcoal: '#3a3533', glass: '#f3d9a0', plank: '#c08a52', barrel: '#9a6a3c', sack: '#d8c79a',
  log: '#8a5a32', cut: '#e3bd84', sail: '#efe8d6', rope: '#cdb68a', hull: '#7a5232',
});
export const coloursIn = (palette = 'A') => remapped(COLOURS, palette);

/**
 * The ways' own colours on the ground, by palette: the setts and their joints, the low stone edge (its face and its
 * top), the flagstones' joints, a track's dirt and its ruts, the quay's dressed stone and its joints. Team colours are
 * never among them (§11.2).
 */
export const WAYS = Object.freeze({
  A: Object.freeze({ setts: ['#a19e96', '#9e9b93', '#a4a199'], joint: '#7d7a73', edge: '#d6d1c4', edgeFace: '#9e998d', flag: 'rgba(70,64,56,0.22)', dirt: '#b39466', rut: '#8a6f4a', quay: '#cfc9bb', quayFace: '#b3ad9f', quayJoint: '#8d877b' }),
  B: Object.freeze({ setts: ['#8b8479', '#888176', '#8e877c'], joint: '#665f55', edge: '#b9b09f', edgeFace: '#857c6d', flag: 'rgba(50,40,30,0.26)', dirt: '#8f7148', rut: '#664f33', quay: '#b4aa98', quayFace: '#958b79', quayJoint: '#6f6656' }),
  C: Object.freeze({ setts: ['#7b848b', '#788188', '#7e878e'], joint: '#596168', edge: '#aab3ba', edgeFace: '#7d868d', flag: 'rgba(30,40,48,0.26)', dirt: '#7d7462', rut: '#5c5446', quay: '#9ca6ae', quayFace: '#838d95', quayJoint: '#626c74' }),
});
export const waysOf = (palette = 'A') => WAYS[palette] || WAYS.A;

// ---------- the ground ----------

const CELL = 12; // (a street's two squares in every twelve: City's grid, streets.js)
const across = (v) => { const m = ((v % CELL) + CELL) % CELL; return m === 6 || m === 7; };
const lo = (v) => (((v % CELL) + CELL) % CELL === 6 ? 0.3 : 0); // (a lane's edge, in from the street's: City's laneSlab)
const hi = (v) => (((v % CELL) + CELL) % CELL === 7 ? 0.7 : 1);
/** A quad on the ground, [x0, y0] to [x1, y1], into path p. */
function slab(p, x0, y0, x1, y1) {
  const q = [iso(x0, y0), iso(x1, y0), iso(x1, y1), iso(x0, y1)];
  p.moveTo(...q[0]); for (const v of q.slice(1)) p.lineTo(...v); p.closePath();
}
const line = (p, ax, ay, bx, by) => { p.moveTo(...iso(ax, ay)); p.lineTo(...iso(bx, by)); };
const pick = (list, x, y) => list[Math.floor(hash2(x * 3 + 1, y * 5 + 2) * list.length) % list.length];

const SETT = 0.2; // (a sett's length across the road, in squares; its courses run along it)
const FLAGGED = new Set(['path', 'plaza', 'footpath', 'yard', 'deck']); // (paved in flagstones)
const ROAD = new Set(['street', 'lane', 'bridge']);
const SIDES = [[-1, 0, 0, 3], [1, 0, 1, 2], [0, -1, 0, 1], [0, 1, 3, 2]];

/** The setts on street square (x, y): its courses along the road, the joints across each course staggered. */
function setts(p, x, y) {
  const ax = across(x), ay = across(y);
  const alongY = ax && !ay; // (a road along y: its courses run along y, side by side in x)
  for (let k = 0; k < 5; k++) {
    const u = k * SETT;
    if (alongY) line(p, x + u, y, x + u, y + 1); else line(p, x, y + u, x + 1, y + u);
    for (let j = (k % 2) * 0.125; j < 1; j += 0.25) { // (the joints across the course)
      if (alongY) line(p, x + u, y + j, x + u + SETT, y + j); else line(p, x + j, y + u, x + j, y + u + SETT);
    }
  }
}
/** A track's rut on lane square (x, y), along it: one in each of its two squares, so two a cart's width apart. */
function ruts(p, x, y) {
  if (across(x) && !across(y)) { const m = x + (lo(x) + hi(x)) / 2; line(p, m, y, m, y + 1); }
  else if (across(y) && !across(x)) { const m = y + (lo(y) + hi(y)) / 2; line(p, x, m, x + 1, m); }
}
/** Flagstones on square (x, y): three courses, their joints staggered. */
function flags(p, x, y) {
  const off = hash2(x, y) * 0.3;
  for (const k of [1 / 3, 2 / 3]) line(p, x, y + k, x + 1, y + k);
  for (let r = 0; r < 3; r++) for (const j of [0.35, 0.8]) { const u = (j + off + (r % 2) * 0.22) % 1; line(p, x + u, y + r / 3, x + u, y + (r + 1) / 3); }
}

let PAINT = null;
/**
 * The ways' shapes on the ground (tiles: the world's squares, as it laid them; kindOf(t): City's kind of ground there,
 * streets.js groundOf's first): each street's setts, the low stone edge where a road meets anything else, the tracks'
 * dirt and ruts, the flagstones' joints. Kept till the ground's laid again.
 */
export function paintOf(tiles, kindOf) {
  if (PAINT?.tiles === tiles) return PAINT;
  const kinds = new Map(tiles.map((t) => [`${t.x},${t.y}`, kindOf(t)]));
  const P = { tiles, setts: new Map(), joints: new Path2D(), edges: new Path2D(), dirt: new Path2D(), ruts: new Path2D(), flags: new Path2D(), n: { street: 0, lane: 0, flag: 0, edge: 0 } };
  for (const t of tiles) {
    const kind = kinds.get(`${t.x},${t.y}`), { x, y } = t;
    if (kind === 'street') {
      const c = pick([0, 1, 2], x, y);
      if (!P.setts.has(c)) P.setts.set(c, new Path2D());
      slab(P.setts.get(c), x, y, x + 1, y + 1);
      setts(P.joints, x, y);
      P.n.street++;
      const corners = [iso(x, y), iso(x + 1, y), iso(x + 1, y + 1), iso(x, y + 1)];
      for (const [dx, dy, a, b] of SIDES) { // (a low stone edge where it meets anything but road)
        const n = kinds.get(`${x + dx},${y + dy}`);
        if (!n || ROAD.has(n)) continue;
        P.edges.moveTo(...corners[a]); P.edges.lineTo(...corners[b]); P.n.edge++;
      }
    } else if (kind === 'lane') {
      const [x0, x1] = across(x) ? [x + lo(x), x + hi(x)] : [x, x + 1];
      const [y0, y1] = across(y) ? [y + lo(y), y + hi(y)] : [y, y + 1];
      slab(P.dirt, x0, y0, x1, y1);
      ruts(P.ruts, x, y);
      P.n.lane++;
    } else if (FLAGGED.has(kind)) { flags(P.flags, x, y); P.n.flag++; }
  }
  return (PAINT = P);
}

/** c ('#rrggbb') times f, each channel. */
const darker = (c, f) => '#' + c.slice(1, 7).match(/../g).map((h) => Math.round(parseInt(h, 16) * f).toString(16).padStart(2, '0')).join('');
const WET = 0.72; // (winter: the setts and tracks dark, trodden and wet)

/**
 * Lays the ways over City's ground, as palette has them (after City's drawGround: its lines, zebras and tarmac go
 * under). snow: winter's ('#rrggbb'; null the rest of the year): the setts and tracks dark and wet, and slush banked
 * along each road's edges (§17.3).
 */
export function drawWays(g, P, palette = 'A', snow = null) {
  const W = waysOf(palette), wet = (c) => (snow ? darker(c, WET) : c);
  for (const [c, p] of P.setts) { g.fillStyle = dim(wet(W.setts[c])); g.fill(p); }
  g.fillStyle = dim(wet(W.dirt)); g.fill(P.dirt);
  if (snow) { g.save(); g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = dim(darker(snow, 0.88)); g.lineWidth = 7; g.stroke(P.edges); g.strokeStyle = dim(snow); g.lineWidth = 4.5; g.stroke(P.edges); g.restore(); } // (the slush)
  g.save();
  g.lineCap = 'round';
  g.strokeStyle = dim(W.joint); g.lineWidth = 0.55; g.stroke(P.joints);
  g.strokeStyle = W.flag; g.lineWidth = 0.6; g.stroke(P.flags);
  g.strokeStyle = dim(W.rut); g.lineWidth = 2.2; g.stroke(P.ruts);
  g.translate(0, 1.2); g.strokeStyle = dim(W.edgeFace); g.lineWidth = 2.6; g.stroke(P.edges); // (the edge's face, a little lower)
  g.translate(0, -1.6); g.strokeStyle = dim(W.edge); g.lineWidth = 2; g.stroke(P.edges); // (and its top)
  g.restore();
}

// ---------- the quay ----------

const STEP = 0.25; // (how finely along a row: round the river's bends)
/**
 * The stone quay over the river's banks in map b (its ground's bounds), along each row where stoneAt(y) (in town): R
 * is City's river ({ HALF, WET, DIP, centreAt, riverIn }). Its courses along, the joints across them staggered, and
 * a coping along its top. Out in the country the banks stay grassy (City's, in the palette).
 */
export function drawQuay(g, b, R, stoneAt, palette = 'A') {
  if (!R.riverIn(b)) return 0;
  const W = waysOf(palette), { HALF, WET, DIP, centreAt } = R;
  const joints = new Path2D(), coping = new Path2D();
  let rows = 0;
  for (let y = b.minY; y <= b.maxY; y++) {
    if (!stoneAt(y)) continue;
    rows++;
    for (let k = 0; k < 1; k += STEP) {
      const [ya, yb] = [y + k, Math.min(y + k + STEP, b.maxY + 1)];
      if (ya >= yb) break;
      const [ca, cb] = [centreAt(ya), centreAt(yb)];
      const quad = (a, za, c, zc, fill) => { g.beginPath(); for (const [px, py] of [iso(ca + a, ya, za), iso(ca + c, ya, zc), iso(cb + c, yb, zc), iso(cb + a, yb, za)]) g.lineTo(px, py); g.closePath(); g.fillStyle = fill; g.fill(); };
      quad(-HALF, 0, -WET, -DIP, dim(W.quayFace)); // (the far quay wall, down to the water: in shade)
      quad(WET, -DIP, HALF, 0, dim(W.quay)); // (the near one, up from it: in the light)
      for (const [a, za, c, zc] of [[-HALF, 0, -WET, -DIP], [WET, -DIP, HALF, 0]]) {
        for (const f of [1 / 2]) { const o = a + (c - a) * f, z = za + (zc - za) * f; joints.moveTo(...iso(ca + o, ya, z)); joints.lineTo(...iso(cb + o, yb, z)); }
        for (let r = 0; r < 2; r++) {
          if ((Math.round(k / STEP) + r) % 2) continue;
          const [f0, f1] = [r / 2, (r + 1) / 2];
          joints.moveTo(...iso(ca + a + (c - a) * f0, ya, za + (zc - za) * f0)); joints.lineTo(...iso(ca + a + (c - a) * f1, ya, za + (zc - za) * f1));
        }
      }
      for (const s of [-HALF, HALF]) { coping.moveTo(...iso(ca + s, ya)); coping.lineTo(...iso(cb + s, yb)); }
    }
  }
  g.save();
  g.lineCap = 'round';
  g.strokeStyle = dim(W.quayJoint); g.lineWidth = 0.6; g.stroke(joints);
  g.strokeStyle = dim(W.edge); g.lineWidth = 2.2; g.stroke(coping);
  g.restore();
  return rows;
}

// ---------- the pieces: their bakes' squares, their massing (the stand-ins), what moves ----------

/** The bake's square for each (B: its half-size in map pixels; cy: how far up its middle is). */
export const SQUARES = Object.freeze({
  brazier: { B: 24, cy: -12 }, cross: { B: 36, cy: -22 }, well: { B: 36, cy: -16 }, oak: { B: 40, cy: -26 },
  bridgeFar: { B: 64, cy: -6 }, bridgeNear: { B: 64, cy: 0 }, barge: { B: 40, cy: -10 }, lock: { B: 40, cy: -6 },
  harbourlight: { B: 28, cy: -16 },
});
/** How tall each stands, in map pixels. */
export const APEX = Object.freeze({ brazier: 22, cross: 44, well: 28, oak: 48, bridgeFar: 18, bridgeNear: 18, barge: 26, lock: 9, harbourlight: 32 });

/** The market square in the middle (City's park round its civic square, squares -2 to 2): where each piece stands. */
export const MARKET = Object.freeze([
  Object.freeze({ kind: 'oak', at: [-1.4, -1.3] }),
  Object.freeze({ kind: 'oak', at: [2.4, -1.4], seed: 1 }),
  Object.freeze({ kind: 'well', at: [-1.1, 1.9] }),
  Object.freeze({ kind: 'cross', at: [0.5, 0.5] }),
  Object.freeze({ kind: 'oak', at: [2.5, 2.3], seed: 2 }),
]);

/** The bridge's parts' anchors on B ({ xa, xb, y0, y1 }: City's bridgesIn): its far side and its near side, map points. */
export const bridgeAt = (B) => ({ far: [(B.xa + B.xb) / 2, B.y0 + 0.12], near: [(B.xa + B.xb) / 2, B.y1 - 0.12] });
/** Where the bridge's lanterns hang, in squares from a side's anchor, and how high: one at each end. */
export const LANTERNS = Object.freeze([[-1.02, 0, 15], [1.02, 0, 15]]);

/** The barge's kinds, by its number: its cargo (barrels, sacks or timber) and whether it's under sail or poled. */
export function bargeOf(n) {
  const h = hash2(n, 41), cargo = ['barrels', 'sacks', 'timber'][Math.floor(h * 3) % 3];
  return { cargo, sail: hash2(n, 7) < 0.45 };
}
/** A boat's heading ({ ux, uy }) as one of 16 turns, for its bake's facing (0–15). */
export const facingOf = (ux, uy) => ((Math.round((Math.atan2(uy, ux) / (Math.PI * 2)) * 16) % 16) + 16) % 16;
export const psiOfFacing = (k) => (k / 16) * Math.PI * 2;
/** A barge's look's name. */
export const bargeName = (o) => `barge.${o.cargo}.${o.sail ? 'sail' : 'pole'}`;

/**
 * Its massing, as a few boxes (squares from its anchor, pixels up): the bake's flat silhouette while a look bakes, and
 * the stand-in with no WebGL. material: a COLOURS name.
 */
export function massOf(kind, o = {}) {
  const b = (x, y, w, d, h, material, z = 0) => ({ x, y, w, d, z, h, material });
  switch (kind) {
    case 'brazier': return [b(-0.12, -0.12, 0.24, 0.24, 4, 'plinth'), b(-0.04, -0.04, 0.08, 0.08, 12, 'iron', 4), b(-0.13, -0.13, 0.26, 0.26, 6, 'iron', 16)];
    case 'cross': return [b(-0.4, -0.4, 0.8, 0.8, 4, 'plinth'), b(-0.28, -0.28, 0.56, 0.56, 4, 'stone', 4), b(-0.06, -0.06, 0.12, 0.12, 34, 'stone', 8)];
    case 'well': return [b(-0.22, -0.22, 0.44, 0.44, 9, 'stone'), b(-0.3, -0.3, 0.6, 0.6, 10, 'thatch', 18)];
    case 'oak': return [b(-0.05, -0.05, 0.1, 0.1, 20, 'bark'), b(-0.35, -0.35, 0.7, 0.7, 26, 'leaf', 18)];
    case 'bridgeFar': return [b(-1.12, -0.07, 2.24, 0.14, 7, 'stone')];
    case 'bridgeNear': return [b(-1.12, -0.07, 2.24, 0.14, 7, 'stone'), b(-1.12, 0.02, 2.24, 0.08, 6, 'stone', -14)];
    case 'barge': return [b(-0.45, -0.15, 0.9, 0.3, 4, 'hull', -3), b(-0.25, -0.1, 0.5, 0.2, 4, o.cargo === 'sacks' ? 'sack' : o.cargo === 'timber' ? 'log' : 'barrel', 1)];
    case 'lock': return [b(-0.04, -LOCK_HALF, 0.08, 2 * LOCK_HALF, 7.5, 'timber', -3), ...[-1, 1].map((s) => b(-0.34, s * (LOCK_HALF - 0.06) - 0.025, 0.3, 0.05, 1.6, 'beam', 4))];
    case 'harbourlight': return [b(-0.12, -0.12, 0.24, 0.24, 9, 'stone'), b(-0.03, -0.03, 0.06, 0.06, 13, 'iron', 9), b(-0.06, -0.06, 0.12, 0.12, 6, 'glass', 22)];
    default: return [];
  }
}
/** The stand-in with no WebGL: its massing, flat, inked, at (cx, cy) on the map. */
export function drawMass(ctx, cx, cy, mass, palette = 'A') {
  const C = coloursIn(palette);
  for (const m of mass) box(ctx, cx + m.x, cy + m.y, m.w, m.d, m.h, faceCols(dim(C[m.material])), m.z);
}
/** A piece's shadow, soft, on the ground at (cx, cy), r its reach in pixels; faint at night. */
export function drawShadow(ctx, cx, cy, r) {
  const [x, y] = iso(cx, cy);
  softShadow(ctx, x + r * 0.25, y, r, r * 0.42, 0.3 * (1 - darkness() * 0.7));
}

/** A fire's flame at (x, y) on the screen, s its size, licking (t: seconds; ph: its own phase). */
export function flame(ctx, x, y, s, t, ph = 0) {
  const fl = Math.sin(t * 11 + ph) * 1.6 + Math.sin(t * 6.7 + ph * 2) * 1.2;
  const path = (k) => { ctx.beginPath(); ctx.moveTo(x - s * 4.5 * k, y); ctx.quadraticCurveTo(x - s * 6 * k, y - s * 8 * k, x + fl * 0.4, y - s * 15 * k - fl); ctx.quadraticCurveTo(x + s * 6 * k, y - s * 8 * k, x + s * 4.5 * k, y); ctx.closePath(); };
  path(1); ctx.fillStyle = '#ff8a2a'; ctx.fill(); stroke(ctx, '#e0461e', 0.7);
  path(0.55); ctx.fillStyle = '#ffd35a'; ctx.fill();
}

/**
 * A brazier's fire at map point (gx, gy), live over its bake: always burning (its embers by day), its light pooling
 * round it after dark; both over the night's multiply (overNight). ph: its own phase.
 */
export function drawBrazierFire(ctx, gx, gy, t, ph = 0, palette = 'A') {
  const [x, y] = iso(gx, gy, 22), dark = darkness();
  overNight(ctx, (c) => {
    if (dark > 0.05) { glow(c, x, y + 20, 46, lightOf(palette, 0.22 * dark), 0.5); glow(c, x, y - 4, 26, lightOf(palette, 0.5 * dark)); }
    flame(c, x, y, 0.7, t, ph);
  });
}

/** A bridge's lanterns on one side (its anchor, map point [ax, ay]), lit after dark, their light on the deck and in the water. */
export function drawLanterns(ctx, [ax, ay], t, palette = 'A', water = true) {
  const dark = darkness();
  if (dark < 0.05) return;
  for (const [dx, dy, z] of LANTERNS) {
    const [x, y] = iso(ax + dx, ay + dy, z), fl = 0.92 + 0.08 * Math.sin(t * 3 + ax + dx);
    overNight(ctx, (c) => {
      glow(c, x, y, 20, lightOf(palette, 0.6 * dark * fl));
      ellipse(c, x, y, 1.6, 2.2, '#fff1c4');
      if (water) { const [wx, wy] = iso(ax + dx, ay + dy + (dy >= 0 ? 0.5 : -0.5), -3); glow(c, wx, wy, 16, lightOf(palette, 0.3 * dark * fl), 0.35); } // (its light in the water)
    });
  }
}

/** A bridge's deck between its parapets (City's deck: B), in setts, as the road over it. */
export function drawDeck(ctx, B, palette = 'A') {
  const W = waysOf(palette), { xa, xb, y0, y1 } = B;
  poly(ctx, [iso(xa, y1, 0), iso(xb, y1, 0), iso(xb, y1, -4), iso(xa, y1, -4)], dim(W.quayFace)); // (its edge over the water)
  poly(ctx, [iso(xa, y0), iso(xb, y0), iso(xb, y1), iso(xa, y1)], dim(B.lane ? W.dirt : W.setts[0]));
  const p = new Path2D();
  if (B.lane) { for (const d of [-0.16, 0.16]) line(p, xa, (y0 + y1) / 2 + d, xb, (y0 + y1) / 2 + d); }
  else for (let u = xa + 0.06; u < xb; u += SETT) line(p, u, y0, u, y1); // (its setts' courses, across the bridge)
  ctx.save(); ctx.strokeStyle = dim(B.lane ? W.rut : W.joint); ctx.lineWidth = B.lane ? 1.4 : 0.55; ctx.stroke(p); ctx.restore();
}

/** How far a basin's lock reaches either side of its middle, across the mouth (squares): basin-plan.js MOUTH's half. */
export const LOCK_HALF = 0.8;
/** A harbour light's lantern at map point (gx, gy), lit after dark: its light over the night, and in the water below. */
export function drawHarbourLight(ctx, gx, gy, t, palette = 'A') {
  const dark = darkness();
  if (dark < 0.05) return;
  const [x, y] = iso(gx, gy, 25), fl = 0.94 + 0.06 * Math.sin(t * 2.3 + gx);
  overNight(ctx, (c) => { glow(c, x, y, 30, lightOf(palette, 0.6 * dark * fl)); ellipse(c, x, y, 2, 2.6, '#fff1c4'); glow(c, x, y + 18, 40, lightOf(palette, 0.2 * dark * fl), 0.4); });
}

/** A barge's lantern at its stern after dark, map point P ({ cx, cy, ux, uy }); over the night. */
export function drawStern(ctx, P, t, palette = 'A') {
  const dark = darkness();
  if (dark < 0.05) return;
  const [x, y] = iso(P.cx - P.ux * 0.42, P.cy - P.uy * 0.42, 10);
  overNight(ctx, (c) => { glow(c, x, y, 16, lightOf(palette, 0.55 * dark)); ellipse(c, x, y, 1.3, 1.8, '#fff1c4'); const [wx, wy] = iso(P.cx - P.ux * 0.5, P.cy - P.uy * 0.5, -3); glow(c, wx, wy, 12, lightOf(palette, 0.25 * dark), 0.35); });
}
/** A poled barge's bargeman's pole, swinging at its stern (live: it's what moves). */
export function drawPole(ctx, P, t, n) {
  const k = Math.sin(t * 0.9 + n) * 0.15, [vx, vy] = [-P.uy, P.ux];
  const [ax, ay] = iso(P.cx - P.ux * 0.32 + vx * 0.08, P.cy - P.uy * 0.32 + vy * 0.08, 16), [bx, by] = iso(P.cx - P.ux * (0.6 + k) + vx * 0.16, P.cy - P.uy * (0.6 + k) + vy * 0.16, -4);
  ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); stroke(ctx, dim('#6e4a2c'), 1.1);
}
