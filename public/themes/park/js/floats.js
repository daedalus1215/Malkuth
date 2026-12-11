// A tool call's float (PARK.md: Art style): a glyph floated up off a working chat's ride (particle: $ for a shell
// command, + for an edit, ? for a search ...), in the call's colour. Under the Field guide art style it's set on a
// little token in that colour, as Field guide draws a thing: flat, lit on its left and shaded on its right, outlined in
// a darker shade of its own colour (ink.js), the glyph in that ink. It shines of its own after dark (dim.js lit), as a
// lit sign does, so it reads at night. Under Blender renders the float is the glyph alone, as it always was.
//
// The world draws a float's icon (p.icon, any image) 13px square before its words (world/pieces.js drawParticles):
// the token is that icon, with the glyph on it, and no words beside it.
import { MONO, iso } from '../../../draw.js';
import { lit } from '../../../fieldguide/dim.js';
import { inkOf } from '../../../fieldguide/ink.js';
import { darker } from '../../../fieldguide/figure.js';

const SIZE = 13; // (px a side, on the map: the world's)
const RES = 3; // (its pixels to the map's: sharp to zoom 3)
const TOKENS = new Map(); // (its colour now and its glyph → its picture)

/** Each kind of tool call's colour. */
const CAT_COLOR = {
  shell: '#7ee2a0', edit: '#ffd34d', read: '#8fb4ff', search: '#4fd3ff', web: '#c58bff',
  agent: '#ff9ecf', plan: '#ffb86b', ask: '#ff8a3d', other: '#b0b8c8',
};
/** Each kind of tool call's glyphs: one of them, by chance, on each float. */
const CAT_GLYPHS = {
  shell: ['$', '>_', '&&', '|'], edit: ['+', '−', '{', '}', ';'], read: ['¶', '≡', '…'],
  search: ['?', '*', '~', '/'], web: ['@', '//', '#', '%'], agent: ['◆', '•', '◇'],
  plan: ['☐', '✓', '-'], ask: ['?'], other: ['{ }', '</>', '='],
};

/** A floating glyph for a tool call: what to show, where from, in which colour. */
function particle(e, cat) {
  const glyphs = CAT_GLYPHS[cat] || CAT_GLYPHS.other;
  const [mx, my] = iso(e.gx - 0.55, e.gy + 0.5, 36);
  return { x: mx, y: my, g: glyphs[(Math.random() * glyphs.length) | 0], c: CAT_COLOR[cat] || CAT_COLOR.other, font: `600 10px ${MONO}` };
}

/** Draws a token SIZE square at (0, 0): fill (its colour now, '#rrggbb'), the glyph on it in its ink. */
function drawToken(ctx, glyph, fill) {
  const ink = inkOf(fill);
  const [x, y, w, r] = [1, 1, SIZE - 2, 2.6];
  ctx.beginPath();
  ctx.roundRect(x, y, w, w, r);
  ctx.fillStyle = darker(fill, 0.84); // (its right, shaded)
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = fill; // (its left, lit)
  ctx.fillRect(x, y, w / 2, w);
  ctx.restore();
  ctx.lineWidth = 0.9;
  ctx.strokeStyle = ink;
  ctx.stroke();
  // the glyph, as big as fits
  let px = 7.5;
  ctx.font = `800 ${px}px ${MONO}`;
  const wide = ctx.measureText(glyph).width;
  if (wide > w - 2.4) { px *= (w - 2.4) / wide; ctx.font = `800 ${px}px ${MONO}`; }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = ink;
  ctx.fillText(glyph, SIZE / 2, SIZE / 2 + 0.4);
}

/** The token for glyph in colour (its colour now: lit), made once and kept; null with no canvas to make it on. */
function tokenFor(glyph, colour) {
  const fill = lit(colour);
  const key = `${fill}|${glyph}`;
  let c = TOKENS.get(key);
  if (c !== undefined) return c;
  c = typeof document !== 'undefined' ? document.createElement('canvas') : null;
  if (c) {
    c.width = c.height = SIZE * RES;
    const g = c.getContext('2d');
    g.scale(RES, RES);
    drawToken(g, glyph, fill);
    Object.assign(c, { complete: true, naturalWidth: c.width }); // (as the world asks of an icon: an image, loaded)
  }
  if (TOKENS.size > 400) TOKENS.clear();
  TOKENS.set(key, c);
  return c;
}

/**
 * Float p (particle's: { x, y, g: its glyph, c: its colour, font }) as Field guide draws it: its glyph on
 * a token (its icon), and no words. p as it is where there's no canvas.
 */
function fieldFloat(p) {
  const icon = tokenFor(p.g, p.c);
  return icon ? { ...p, g: '', icon } : p;
}

export { SIZE, CAT_COLOR, CAT_GLYPHS, particle, drawToken, tokenFor, fieldFloat };
