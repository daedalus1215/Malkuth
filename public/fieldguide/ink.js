// Field guide's linework, shared by every theme that wears it (City, Park, Japan): every building, vehicle and thing
// built is outlined, thin and crisp, in a darker shade of its own colour (never black), as an inked vector drawing is.
// box() here is draw.js's with that line round it and down its near corner; beam() and line() are struts, rails and
// rims, stroked wide in their colour over their line. Trees and the ground get none. The zoom (so the line's width) is
// module state: the theme sets it with inkZoom() each frame, or before each bake. In winter (a theme's: snow.js) a
// box's top wears a snow cap unless it's kept bare.
import { iso, clamp, faceCols } from '../draw.js';
import { snowy } from './snow.js';

let ZOOM = 1; // (the map's zoom this frame: the line keeps about the same width on the screen at any zoom)
let LW = 0.9;
/** The map's zoom, each frame (the theme's backdropKey): the line's width follows it, within limits. */
function inkZoom(z) {
  ZOOM = z > 0 ? z : 1;
  LW = clamp(0.95 * ZOOM, 0.7, 1.7) / ZOOM;
}
/** The map's zoom, as last set (inkZoom). */
const inkZoomNow = () => ZOOM;
/** The line's width now, in the map's pixels (k: thicker or thinner than the buildings'). */
const lineWidth = (k = 1) => LW * k;

const INKS = new Map();
const SLATE = [30, 38, 52]; // (what the line leans toward as it darkens: a blue charcoal, not black)
/** The line for a fill ('#rrggbb' or 'rgb(r,g,b)'): its colour, about 40% darker and a touch toward slate. */
function inkOf(c) {
  let v = INKS.get(c);
  if (v) return v;
  let rgb;
  if (c[0] === '#') {
    const n = parseInt(c.slice(1, 7), 16);
    rgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  } else {
    const m = c.match(/[\d.]+/g);
    rgb = m ? m.slice(0, 3).map(Number) : [90, 96, 108];
  }
  v = `rgb(${rgb.map((x, i) => Math.round(x * 0.56 + SLATE[i] * 0.16)).join(',')})`;
  if (INKS.size > 6000) INKS.clear();
  INKS.set(c, v);
  return v;
}

/** Strokes the path just made with the line for fill (k: its width, against the buildings'). */
function stroke(ctx, fill, k = 1) {
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.lineWidth = LW * k;
  ctx.strokeStyle = inkOf(fill);
  ctx.stroke();
}

/** A filled polygon (points on the screen), outlined. ink: the colour its line is a shade of (its fill's, by default). */
function inkPoly(ctx, pts, fill, ink = fill, k = 1) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  stroke(ctx, ink, k);
}

/**
 * A box, as draw.js's (footprint [x, x+w] × [y, y+d], h high from z, its faces' colours c: { top, left, right }),
 * outlined: round its silhouette and along its three near edges, in a shade of its left face's colour. (Too small a
 * box to show a line, it's left plain.) With no top (c.top null), a band round what it's wrapped round: its two near
 * faces only, so the roof it's under still shows. Snow lies on its top when it's set (snow.js), unless c says the top
 * is the model's colour, a figure's, water or lit (c.model, c.figure, c.water, c.lit) or bare (c.bare).
 */
function box(ctx, x, y, w, d, h, c, z = 0) {
  const T = iso(x, y, z + h);
  const R = iso(x + w, y, z + h);
  const B = iso(x + w, y + d, z + h);
  const L = iso(x, y + d, z + h);
  const Rb = iso(x + w, y, z);
  const Bb = iso(x + w, y + d, z);
  const Lb = iso(x, y + d, z);
  ctx.beginPath(); // (the face toward +y, lower left)
  ctx.moveTo(L[0], L[1]); ctx.lineTo(B[0], B[1]); ctx.lineTo(Bb[0], Bb[1]); ctx.lineTo(Lb[0], Lb[1]); ctx.closePath();
  ctx.fillStyle = c.left;
  ctx.fill();
  ctx.beginPath(); // (toward +x, lower right)
  ctx.moveTo(R[0], R[1]); ctx.lineTo(B[0], B[1]); ctx.lineTo(Bb[0], Bb[1]); ctx.lineTo(Rb[0], Rb[1]); ctx.closePath();
  ctx.fillStyle = c.right;
  ctx.fill();
  if (c.top) {
    ctx.beginPath();
    ctx.moveTo(T[0], T[1]); ctx.lineTo(R[0], R[1]); ctx.lineTo(B[0], B[1]); ctx.lineTo(L[0], L[1]); ctx.closePath();
    ctx.fillStyle = c.top;
    ctx.fill();
  }
  if (Math.min(w, d) < 0.06 && h < 2) return;
  ctx.beginPath();
  if (c.top) {
    ctx.moveTo(T[0], T[1]); ctx.lineTo(R[0], R[1]); ctx.lineTo(Rb[0], Rb[1]); ctx.lineTo(Bb[0], Bb[1]); ctx.lineTo(Lb[0], Lb[1]); ctx.lineTo(L[0], L[1]);
    ctx.closePath();
    ctx.moveTo(L[0], L[1]); ctx.lineTo(B[0], B[1]); ctx.lineTo(R[0], R[1]);
  } else {
    ctx.moveTo(L[0], L[1]); ctx.lineTo(B[0], B[1]); ctx.lineTo(R[0], R[1]); ctx.lineTo(Rb[0], Rb[1]); ctx.lineTo(Bb[0], Bb[1]); ctx.lineTo(Lb[0], Lb[1]);
    ctx.closePath();
  }
  ctx.moveTo(B[0], B[1]); ctx.lineTo(Bb[0], Bb[1]);
  stroke(ctx, c.left);
  if (c.top) snowy(ctx, [T, R, B, L], { fill: c.top, model: c.model, figure: c.figure, water: c.water, lit: c.lit, bare: c.bare });
}
/** A band's colours (box's, with no top): fill's faces, shaded. */
const bandCols = (fill) => { const C = faceCols(fill); C.top = null; return C; };

/**
 * Fine lines down a face, every step (ribbed metal, cladding, a sawtooth's sheeting): on the face toward +y (at y,
 * along x from a0 to a1) or toward +x (at x, along y), from z0 to z1, in a shade of fill.
 */
function ribs(ctx, face, at, a0, a1, z0, z1, fill, step = 0.1, k = 0.55) {
  ctx.beginPath();
  for (let u = a0 + step; u < a1 - step * 0.3; u += step) {
    const [p, q] = face === 'y' ? [iso(u, at, z0), iso(u, at, z1)] : [iso(at, u, z0), iso(at, u, z1)];
    ctx.moveTo(p[0], p[1]);
    ctx.lineTo(q[0], q[1]);
  }
  stroke(ctx, fill, k);
}

/** A beam from p to q (points on the screen), w wide, outlined in a shade of its fill. */
function beam(ctx, p, q, w, fill) {
  ctx.beginPath();
  ctx.moveTo(p[0], p[1]);
  ctx.lineTo(q[0], q[1]);
  ctx.lineCap = 'round';
  ctx.lineWidth = w + 2 * LW;
  ctx.strokeStyle = inkOf(fill);
  ctx.stroke();
  ctx.lineWidth = w;
  ctx.strokeStyle = fill;
  ctx.stroke();
}

/** A path through pts (points on the screen), w wide in fill over its line; closed: back round to the first. */
function line(ctx, pts, w, fill, closed = false) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  if (closed) ctx.closePath();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.lineWidth = w + 2 * LW;
  ctx.strokeStyle = inkOf(fill);
  ctx.stroke();
  ctx.lineWidth = w;
  ctx.strokeStyle = fill;
  ctx.stroke();
}

export { inkZoom, inkZoomNow, lineWidth, inkOf, stroke, inkPoly, box, bandCols, ribs, beam, line };
