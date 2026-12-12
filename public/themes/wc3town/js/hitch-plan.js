// Human's hitching rail (docs/specs/warcraft-town.md §12.1): what stands before a castle in place of City's car park.
// Where City marks out its bays, a wooden rail stands, and a saddled horse is tied at it for each car City would park
// there: one for each agent on the town (not those put to rest), three at most, in the slots City fills its bays in.
// On a town zoned industrial there's none, as City's lorry yard gives way to the castle's wagon yard (§16.5). The Car
// park setting (labelled Hitching rail) can leave it out, as Japan's eras do.
// Everything about the rail and its horses but their solids, so they can be worked out, tested and drawn as a stand-in
// without three.js; their solids are hitch.js's, baked through the shared bake cache. A first representation.
import { hash, castShadow, faceCols } from '../../../draw.js';
import { box } from '../../../fieldguide/ink.js';
import { dim, darkness } from '../../../fieldguide/dim.js';
import { materialsOf } from './palettes.js';

/**
 * Where the rail stands on its block: its middle (squares from the block's corner), along x. In City's bays (block.js
 * BAYS: 0.9–4.5 across, 6.3–7.9 deep), toward their back, so the landmarks before them (the statue, the arch: §15)
 * don't stand over it.
 */
export const RAIL = Object.freeze({ x: 2.7, y: 6.9, half: 0.68 });
/** Where each horse is tied (its middle, squares from the rail's middle): three slots along it, standing behind it. */
export const SLOTS = Object.freeze([[-0.4, -0.25], [0, -0.25], [0.4, -0.25]]);
/** How high each piece stands (pixels). */
export const APEX = Object.freeze({ rail: 9, horse: 17 });
/** A piece's square, for the bake: ±B map pixels round a point cy above its middle. */
export const SQUARE = Object.freeze({ rail: { B: 26, cy: -4 }, horse: { B: 18, cy: -8 } });

/** The horses' coats (the coat, the mane and tail), one picked for each slot by its town. */
export const COATS = Object.freeze([
  { id: 'bay', coat: '#8b5433', mane: '#2a2220' },
  { id: 'chestnut', coat: '#a8622f', mane: '#6e3a1b' },
  { id: 'grey', coat: '#cdc9c1', mane: '#85827d' },
  { id: 'black', coat: '#3a3230', mane: '#1f1a19' },
  { id: 'dun', coat: '#c9a56b', mane: '#4a3a2c' },
]);
/** The coat of slot i before town key's castle: the same every day. */
export const coatOf = (key, i) => COATS[hash(`hitch|${key || ''}|${i}`) % COATS.length];

/**
 * What stands before town p's castle (p: its block, { key, ox, oy }), given City's car park there (city: City's block
 * scenery for it, block.js plotScenery): the rail where City marks out its bays, and a horse for each car City parks,
 * in the slot City would fill (City's own order, by its key); none where City has no car park (a tower stands over a
 * bay) or on a block zoned industrial (works). [{ kind: 'rail' | 'horse', gx, gy, coat?, slot? }], back to front.
 */
export function piecesOf(p, city, works = false) {
  if (works || !city.some((x) => x.kind === 'bays')) return [];
  const n = Math.min(SLOTS.length, city.filter((x) => x.kind === 'car').length);
  const h = hash(p.key || ''), gx = p.ox + RAIL.x, gy = p.oy + RAIL.y;
  const horses = Array.from({ length: n }, (_, i) => (i + h) % SLOTS.length).sort((a, b) => a - b)
    .map((slot) => ({ kind: 'horse', slot, gx: gx + SLOTS[slot][0], gy: gy + SLOTS[slot][1], coat: coatOf(p.key, slot) }));
  return [...horses, { kind: 'rail', gx, gy }];
}
/** A piece's depth on its block: the rail's at its front end, so it's drawn over the horses tied behind it. */
export const depthOf = (pc) => pc.gx + pc.gy + (pc.kind === 'rail' ? RAIL.half : 0);

/** A piece's stage name, for the bake key's parts (hitch.js: { subject: 'hitch', band: '', stage, phase }). */
export const lookName = (pc, p = 'A') => `${p}.${pc.kind}${pc.coat ? '.' + pc.coat.id : ''}`;

/** The rail's own colours (palette A's): a palette remaps the timber (palettes.js, §11). */
const OWN = Object.freeze({ timber: '#b07a45' });
const FIXED = Object.freeze({ oak: '#7a5233', iron: '#575b63', hoof: '#3b3a3a', tack: '#5e3620', cloth: '#d9cba8', muzzle: '#2b2522' });
const COLS = new Map();
/** Every colour the rail's and a horse's solids are in, palette p's, coat c's (a COATS entry). */
export function coloursOf(p = 'A', c = COATS[0]) {
  const k = `${p}|${c.id}`;
  let out = COLS.get(k);
  if (!out) { const r = materialsOf(p); out = Object.freeze({ ...FIXED, timber: r.timber || OWN.timber, coat: c.coat, mane: c.mane }); COLS.set(k, out); }
  return out;
}

/** Its massing (squares round its middle, pixels up): the silhouette, and the stand-in with no WebGL. */
export function massOf(pc) {
  const b = (x, y, w, d, z, h, material) => ({ x, y, w, d, z, h, material });
  if (pc.kind === 'rail') return [b(-0.64, -0.02, 0.04, 0.04, 0, 8, 'timber'), b(0.6, -0.02, 0.04, 0.04, 0, 8, 'timber'), b(-0.68, -0.015, 1.36, 0.03, 6.5, 1.5, 'timber')];
  return [b(-0.04, -0.14, 0.08, 0.26, 0, 11, 'coat'), b(-0.03, 0.1, 0.06, 0.12, 9, 7, 'coat'), b(-0.045, -0.06, 0.09, 0.1, 11, 1.2, 'tack')];
}
/** The stand-in with no WebGL: its massing, flat, inked, at (gx, gy) on the map. */
export function drawMass(ctx, gx, gy, mass, colours) {
  for (const m of mass) box(ctx, gx + m.x, gy + m.y, m.w, m.d, m.h, faceCols(dim(colours[m.material])), m.z);
}
/** Its shadow on the square, long by day and faint at night. */
export function drawShadow(ctx, pc) {
  if (pc.kind === 'rail') castShadow(ctx, pc.gx - RAIL.half, pc.gy - 0.03, RAIL.half * 2, 0.06, APEX.rail * 0.6, 0.18 * (1 - darkness() * 0.75));
  else castShadow(ctx, pc.gx - 0.05, pc.gy - 0.15, 0.1, 0.3, APEX.horse * 0.6, 0.22 * (1 - darkness() * 0.75));
}

/**
 * Draws piece pc (piecesOf's) where it stands: its shadow, then its bake (m: hitch.js once it's loaded; till then, and
 * with no WebGL, its massing).
 */
export function drawCarpark(ctx, pc, palette = 'A', m = null) {
  drawShadow(ctx, pc);
  if (!m || m.drawPiece(ctx, pc, { palette }) === false) drawMass(ctx, pc.gx, pc.gy, massOf(pc), coloursOf(palette, pc.coat));
}
