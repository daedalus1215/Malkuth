// Human's industrial estate (docs/specs/warcraft-town.md §16.6): a cell zoned industrial is a wagon yard, mapped
// from City's estate one for one, in the places City's estate puts its pieces (city/js/country.js estateDecor):
//   a lorry in its bay       → a supply wagon in that bay, and now and then its oxen unhitched at a trough beside it
//   a stack of containers    → a stack of crates, barrels, cut stone blocks or seasoned timber down the middle
//   a floodlight on its mast → a low brazier on the ground at that corner (never on a post, so it's never taken for
//                              the Signal beacon), lit after dark, its light over the night (§11.1)
// Everything about the pieces but their solids, so they can be worked out, tested and drawn as a stand-in without
// three.js; their solids are estate.js's, baked through the shared bake cache. A first representation.
import { iso, hash2, glow, castShadow, faceCols } from '../../../draw.js';
import { stroke, box } from '../../../fieldguide/ink.js';
import { dim, darkness, overNight } from '../../../fieldguide/dim.js';
import { materialsOf, lightOf } from './palettes.js';
import { CINDER } from './castle-plan.js';

/** What each of City's estate pieces becomes. */
export const FROM_CITY = Object.freeze({ lorry: 'wagon', boxes: 'goods', flood: 'brazier' });
/** The goods stacked down an estate's middle, by the stack's paint. */
export const GOODS = Object.freeze(['crates', 'barrels', 'stone', 'timber']);
/** How high each piece stands (pixels): the brazier is low, on the ground (§16.6). */
export const APEX = Object.freeze({ wagon: 18, ox: 12, goods: 30, brazier: 7 });
export const BRAZIER_TOP = APEX.brazier;

/**
 * City's estate decor d (its type: lorry, boxes or flood; its along, back, n, paint) as Human's piece: { kind, turn
 * (a quarter turn: 0–3, the way it faces), ox (a wagon's oxen at their trough beside it), goods, n }; or null.
 */
export function pieceOf(d) {
  const kind = FROM_CITY[d?.type];
  if (!kind) return null;
  if (kind === 'wagon') return { kind, turn: (d.along === 'x' ? 0 : 1) + (d.back ? 0 : 2), ox: hash2(d.gx * 3 + 1, d.gy * 7 + 2) < 0.45 };
  if (kind === 'goods') return { kind, goods: GOODS[(d.paint || 0) % GOODS.length], n: Math.max(1, Math.min(3, d.n || 1)), turn: d.along === 'x' ? 0 : 1 };
  return { kind, turn: 0 };
}
/** A piece's stage name, for the bake key's parts (estate.js: { subject: 'estate', band: '', stage, phase }). */
export const lookName = (pc, p = 'A') => `${p}.${pc.kind}${pc.goods ? '.' + pc.goods + pc.n : ''}${pc.ox ? '.ox' : ''}.t${pc.turn}`;
/** A piece's square, for the bake: ±B map pixels round a point cy above its middle. */
export const SQUARE = Object.freeze({ wagon: { B: 44, cy: -10 }, goods: { B: 40, cy: -16 }, brazier: { B: 20, cy: -4 } });

/** The estate's own colours (palette A's): a palette remaps stone, timber, plinth (palettes.js, §11). */
const OWN = Object.freeze({ stone: '#e7e4dd', plinth: '#bdb8ad', timber: '#b07a45', darkstone: '#8e9096' });
const FIXED = Object.freeze({ plank: '#c08a52', oak: '#7a5233', canvas: '#e6dcc4', iron: '#575b63', barrel: '#9a6a3c', crate: '#b98f5a', log: '#8a5a32', ox: '#7d5a3c', horn: '#e8e0cc', water: '#5f93a3', ember: '#d8582a' });
const COLS = new Map();
/** Every colour the estate's solids are in, palette p's. */
export function coloursOf(p = 'A') {
  let c = COLS.get(p);
  if (!c) { const r = materialsOf(p); c = Object.freeze({ ...FIXED, ...Object.fromEntries(Object.entries(OWN).map(([k, v]) => [k, r[k] || v])) }); COLS.set(p, c); }
  return c;
}

/** Its massing (squares round its middle, pixels up), along +x before its turn: the silhouette, and the stand-in. */
export function massOf(pc) {
  const b = (x, y, w, d, z, h, material) => ({ x, y, w, d, z, h, material });
  let out;
  if (pc.kind === 'wagon') {
    out = [b(-0.3, -0.15, 0.6, 0.3, 4, 4, 'plank'), b(-0.28, -0.14, 0.56, 0.28, 8, 10, 'canvas')];
    if (pc.ox) out.push(b(-0.25, 0.24, 0.5, 0.12, 0, 5, 'timber'), b(-0.12, 0.36, 0.3, 0.12, 3, 8, 'ox'));
  } else if (pc.kind === 'goods') {
    const m = { crates: 'crate', barrels: 'barrel', stone: 'stone', timber: 'log' }[pc.goods];
    out = [b(-0.36, -0.16, 0.72, 0.32, 0, 9 * pc.n, m)];
  } else out = [b(-0.12, -0.12, 0.24, 0.24, 0, 4, 'plinth'), b(-0.1, -0.1, 0.2, 0.2, 4, 3, 'iron')];
  return out.map((m) => turned(m, pc.turn));
}
/** A box (x, y, w, d) turned a quarter turn q times round the piece's middle. */
function turned(m, q) {
  let { x, y, w, d } = m;
  for (let i = 0; i < (q % 4); i++) [x, y, w, d] = [-(y + d), x, d, w];
  return { ...m, x, y, w, d };
}
/** The stand-in with no WebGL: its massing, flat, inked, at (gx, gy) on the map. */
export function drawMass(ctx, gx, gy, mass, colours) {
  for (const m of mass) box(ctx, gx + m.x, gy + m.y, m.w, m.d, m.h, faceCols(dim(colours[m.material])), m.z);
}
/** Its shadow on the yard. */
export function drawShadow(ctx, gx, gy, pc) {
  const r = pc.kind === 'brazier' ? 0.14 : 0.32;
  castShadow(ctx, gx - r, gy - r, r * 2, r * 2, APEX[pc.kind] * 0.6, 0.22 * (1 - darkness() * 0.75));
}

/**
 * A low brazier's fire at map point (gx, gy), over its bake: embers by day, lit after dark, its light pooling on the
 * yard over the night (§11.1, §16.6). ph: its own flicker.
 */
export function drawFire(ctx, gx, gy, t, ph = 0, palette = 'A') {
  const [x, y] = iso(gx, gy, BRAZIER_TOP), dark = darkness();
  overNight(ctx, (c) => {
    if (dark > 0.05) { glow(c, x, y + 6, 54, lightOf(palette, 0.24 * dark), 0.5); glow(c, x, y - 3, 22, lightOf(palette, 0.5 * dark)); }
    const s = dark > 0.05 ? 0.55 : 0.32, fl = Math.sin(t * 13 + ph) * 1.5 + Math.sin(t * 7.3 + ph * 2);
    const path = (k) => { c.beginPath(); c.moveTo(x - s * 5 * k, y); c.quadraticCurveTo(x - s * 6 * k, y - s * 8 * k, x + fl * 0.4, y - s * 14 * k - fl); c.quadraticCurveTo(x + s * 6 * k, y - s * 8 * k, x + s * 5 * k, y); c.closePath(); };
    path(1); c.fillStyle = '#ff8a2a'; c.fill(); stroke(c, '#e0461e', 0.7);
    path(0.55); c.fillStyle = '#ffd35a'; c.fill();
  });
}

/**
 * An estate's ground (§16.6): its squares (tiles of the world's, kindOf(t) 'estate': City's hardstanding, its bays
 * marked out, its fence) laid over in packed earth and cinders, as an industrial block's yard is (castle-plan.js
 * drawYard), on the ground as it's laid.
 */
export function drawGround(g, tiles, kindOf, palette = 'A') {
  const [earth, cinder] = CINDER[palette] || CINDER.A, yard = new Path2D(), specks = new Path2D();
  let n = 0;
  for (const t of tiles) {
    if (kindOf(t) !== 'estate') continue;
    const q = [iso(t.x, t.y), iso(t.x + 1, t.y), iso(t.x + 1, t.y + 1), iso(t.x, t.y + 1)];
    yard.moveTo(...q[0]); for (const v of q.slice(1)) yard.lineTo(...v); yard.closePath();
    for (let i = 0; i < 6; i++) { const [x, y] = iso(t.x + hash2(t.x * 7 + i, t.y), t.y + hash2(t.x, t.y * 5 + i)); specks.rect(x - 0.8, y - 0.4, 1.6, 0.8); }
    n++;
  }
  if (!n) return 0;
  g.fillStyle = dim(earth); g.fill(yard);
  g.fillStyle = dim(cinder); g.fill(specks);
  return n;
}

/**
 * Draws City's estate decor d (at d.gx, d.gy) as Human's piece: its shadow, its bake (m: estate.js once it's loaded;
 * till then, and with no WebGL, its massing), and a brazier's fire. Returns the piece, or null for decor it isn't.
 */
export function drawEstate(ctx, d, t, palette = 'A', m = null) {
  const pc = pieceOf(d);
  if (!pc) return null;
  drawShadow(ctx, d.gx, d.gy, pc);
  if (!m || m.drawPiece(ctx, pc, d.gx, d.gy, { palette }) === false) drawMass(ctx, d.gx, d.gy, massOf(pc), coloursOf(palette));
  if (pc.kind === 'brazier') drawFire(ctx, d.gx, d.gy, t, (d.gx * 7 + d.gy * 3) % 13, palette);
  return pc;
}
