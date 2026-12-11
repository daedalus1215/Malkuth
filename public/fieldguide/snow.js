// Field guide's snow: a cap on what faces up, in winter (a theme's: Park has seasons; City has none). Held as the
// darkness is (dim.js): the theme sets it before each frame or bake, and it's off unless set. It lies on up-facing
// neutral faces only, a box()'s top on its own (ink.js) and the roofs, ledges and platforms a drawing marks with
// snowy(); never on the model's colour (so a ride still shows whose it is), nor on figures, water or what's lit.
// A cap is the snow's colour (the theme's palette), dimmed at night, outlined in a darker shade of itself as everything
// in Field guide is, with a small lip over its front edges.
import { inkOf, lineWidth } from './ink.js';
import { dim } from './dim.js';

let SNOW = null; // the snow's colour ('#rrggbb') this frame, or null: none lies
let MODEL = null; // the model's colour of what's being drawn (its band), kept bare
let SHADES = []; // (and its faces' shades, as draw.js's faceCols makes them: '#rrggbb')

/** The snow's colour ('#rrggbb') for every cap until the next, or null (the default): none lies. */
function setSnow(colour = null) {
  SNOW = colour || null;
}
/** The snow's colour, as last set (null: none lies). */
const snow = () => SNOW;

// a CSS colour ('#rrggbb', 'rgb()', 'rgba()') as 'r,g,b', to be compared
function key(c) {
  if (typeof c !== 'string') return '';
  if (c[0] === '#') {
    const n = parseInt(c.slice(1, 7), 16);
    return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
  }
  const m = c.match(/[\d.]+/g);
  return m ? m.slice(0, 3).map((v) => Math.round(Number(v))).join(',') : '';
}
/** c ('#rrggbb') shaded by f (its channels times f), as '#rrggbb'. */
const shade = (c, f) => '#' + key(c).split(',').map((v) => Math.round(Math.min(255, Number(v) * f)).toString(16).padStart(2, '0')).join('');

/**
 * The model's colour of what's drawn next ('#rrggbb', a chat's band; null for none), until the next: a face in it,
 * or in one of its shades as draw.js's faceCols makes them, lit or dimmed, gets no snow.
 */
function setModel(colour = null) {
  MODEL = colour && colour[0] === '#' ? colour : null;
  SHADES = MODEL ? [1, 0.84, 0.66].map((f) => shade(MODEL, f)) : [];
}
/** Whether c is the model's colour, or a shade of it, as it is by day or dimmed now. */
function isModel(c) {
  const k = key(c);
  return SHADES.some((s) => key(s) === k || key(dim(s)) === k);
}

/**
 * Whether snow lies on a face: it's snowing (setSnow), the face looks up (up), and it's neutral: not the model's
 * colour (its fill, or model: true), not a figure, water or lit, nor marked bare.
 */
function snowLies({ up = true, fill = null, model = false, figure = false, water = false, lit = false, bare = false } = {}) {
  if (!SNOW || !up || model || figure || water || lit || bare) return false;
  return !(fill && isModel(fill));
}

/**
 * Snow on the up-facing polygon pts (points on the screen, round the face), if it lies there (snowLies, with face's
 * fill and marks); its lip over the edges that face you. Returns whether it lay. A drawing calls it for its roofs,
 * ledges and platforms; box() calls it for its own top.
 */
function snowy(ctx, pts, face = {}) {
  if (!snowLies({ ...face, up: true })) return false;
  cap(ctx, pts);
  return true;
}

/** The edges of polygon pts that face you (down the screen, toward the viewer), each [p, q]. */
function frontEdges(pts) {
  const n = pts.length;
  const cx = pts.reduce((s, p) => s + p[0], 0) / n;
  const cy = pts.reduce((s, p) => s + p[1], 0) / n;
  const out = [];
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % n];
    let [nx, ny] = [q[1] - p[1], p[0] - q[0]]; // (a normal: turned out, away from the middle)
    if (nx * ((p[0] + q[0]) / 2 - cx) + ny * ((p[1] + q[1]) / 2 - cy) < 0) [nx, ny] = [-nx, -ny];
    if (ny > Math.abs(nx) * 0.05 + 1e-9) out.push([p, q]);
  }
  return out;
}

/** A snow cap over polygon pts: the snow's colour, dimmed, outlined; a lip a little down its front edges. */
function cap(ctx, pts) {
  const fill = dim(SNOW);
  const under = dim(shade(SNOW, 0.86));
  const lip = lineWidth(1.6);
  const front = frontEdges(pts);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // the lip, under the cap's front edge: its own shade, the side of the snow
  if (front.length) {
    ctx.beginPath();
    for (const [p, q] of front) {
      ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.lineTo(q[0], q[1] + lip); ctx.lineTo(p[0], p[1] + lip); ctx.closePath();
    }
    ctx.fillStyle = under;
    ctx.fill();
    ctx.beginPath();
    for (const [p, q] of front) { ctx.moveTo(p[0], p[1] + lip); ctx.lineTo(q[0], q[1] + lip); }
    const ends = new Set(front.map(([p]) => p).filter((p) => !front.some(([, q]) => q === p)));
    for (const [, q] of front) if (!front.some(([p]) => p === q)) ends.add(q);
    for (const p of ends) { ctx.moveTo(p[0], p[1]); ctx.lineTo(p[0], p[1] + lip); }
    ctx.lineWidth = lineWidth();
    ctx.strokeStyle = inkOf(under);
    ctx.stroke();
  }
  // the cap
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = lineWidth();
  ctx.strokeStyle = inkOf(fill);
  ctx.stroke();
}

export { setSnow, snow, setModel, snowLies, snowy, frontEdges };
