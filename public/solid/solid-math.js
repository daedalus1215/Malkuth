// The shared 3D renderer (public/solid/), its sums: what solid.js works out without WebGL, so it can be tested on its
// own. The map's projection as a camera (a solid's local units turned psi round its anchor, K map pixels to a unit up
// and K/45 grid squares across), the light and Field guide's three bands it falls into, the colours a solid is filled
// and inked in, how big the drawing's square is, and the matrices that place a solid. Lifted from the prototype
// (prototype/race-agent, prototype-race-inked.html: w3frame, w3seg, w3at, w3proj); spec §4.
import { iso, TW, TH } from '../draw.js';
import { inkOf } from '../fieldguide/ink.js';

/** Local units to a grid square, at K = 1 (a unit up is K map pixels; across, a grid square is UNIT units). */
export const UNIT = 45;
/** The map's one light, in local units (x, y across, z up): from the left and above, as Field guide's boxes are lit. */
export const LIGHT = Object.freeze([-0.55, 0.55, 1.15]);
/**
 * Field guide's three light bands, as a solid's surface turns from the light: lit full where it faces it (the cosine
 * over 0.55), a little dimmer turned aside (over 0.1), dimmest turned away. [threshold, brightness], brightest first.
 */
export const BANDS = Object.freeze([Object.freeze([0.55, 1]), Object.freeze([0.1, 0.9]), Object.freeze([-Infinity, 0.76])]);
/** The band a surface falls in, by the cosine d between its normal and the light: its brightness. */
export const band = (d) => BANDS.find(([t]) => d > t)[1];
/** The outline's width, in map pixels, against Field guide's buildings' line (ink.js lineWidth(k)). */
export const LINE = 1.1;
/** The drawing's square never goes over this many pixels a side. */
export const MAX_PX = 1400;
const DEPTH = 600; // (how deep the camera's box is, in map pixels)

const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** The light in a drawing turned psi: the map's, turned back by psi, unit length. */
export function lightAt(psi = 0) {
  const c = Math.cos(-psi), s = Math.sin(-psi), [x, y, z] = LIGHT;
  return norm([c * x - s * y, s * x + c * y, z]);
}

/** A colour ('#rrggbb' or 'rgb(r,g,b)') as the shader takes it: three channels, 0–1. */
export function channels(c) {
  if (c[0] === '#') { const n = parseInt(c.slice(1, 7), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; }
  const m = c.match(/[\d.]+/g);
  if (!m || m.length < 3) throw new Error(`not a colour: ${c}`);
  return m.slice(0, 3).map((v) => Number(v) / 255);
}
/** A solid's line: its own colour darkened toward slate, as Field guide inks (ink.js inkOf), as the shader takes it. */
export const inkChannels = (c) => channels(inkOf(c));

/** The drawing's square, in pixels a side: 2B map pixels at the zoom, on a screen of dpr (to 2), at most MAX_PX. */
export function squarePx(B, zoom = 1, dpr = 1) {
  const d = Math.min(dpr || 1, 2);
  return Math.min(MAX_PX, Math.ceil(2 * B * zoom * d));
}

/**
 * The camera: the map's projection for a drawing whose solids are in local units, turned psi round their anchor, K map
 * pixels to a unit up; the square covers ±B map pixels round a point cy below the anchor (cy < 0: above). Column-major,
 * 16 numbers, as three.js's Matrix4.elements (fromArray). Mirrored, as the map is: x and y run toward the viewer.
 */
export function projection({ K = 1, B, cy = 0, psi = 0 }) {
  const s = (TW / 2) * (K / UNIT), q = (TH / 2) * (K / UNIT), vl = Math.hypot(1, 1, (TW / 2) / UNIT);
  // (row-major: map x right, map y up, depth, w; then turned psi round z)
  const P = [
    [s / B, -s / B, 0, 0],
    [-q / B, -q / B, K / B, cy / B],
    [-1 / vl / DEPTH, -1 / vl / DEPTH, -((TW / 2) / UNIT) / vl / DEPTH, 0],
    [0, 0, 0, 1],
  ];
  const c = Math.cos(psi), n = Math.sin(psi);
  const R = [[c, -n, 0, 0], [n, c, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]];
  const out = new Array(16);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    let v = 0;
    for (let k = 0; k < 4; k++) v += P[i][k] * R[k][j];
    out[j * 4 + i] = v;
  }
  return out;
}

/** Where a local point lands on the map (map pixels), for a drawing anchored at map point (wx, wy), height z0. */
export function mapPoint({ wx = 0, wy = 0, z0 = 0, psi = 0, K = 1 }, p) {
  const c = Math.cos(psi), n = Math.sin(psi);
  return iso(wx + (K / UNIT) * (c * p[0] - n * p[1]), wy + (K / UNIT) * (n * p[0] + c * p[1]), z0 + K * p[2]);
}

/** Where the drawing's square lies on the map: { x, y, w, h } in map pixels (the sprite's box). */
export function placeOf({ wx = 0, wy = 0, z0 = 0, B, cy = 0 }) {
  const g = iso(wx, wy, z0);
  return { x: g[0] - B, y: g[1] + cy - B, w: 2 * B, h: 2 * B };
}

const basis = (x, y, z, o) => [x[0], x[1], x[2], 0, y[0], y[1], y[2], 0, z[0], z[1], z[2], 0, o[0], o[1], o[2], 1];
/**
 * A solid's matrix putting its y axis from A to B (its length), its x across toward ref (crossed with the way up it
 * runs), scaled sx and sz across. Column-major, 16 numbers. (The prototype's w3seg.)
 */
export function seg(A, B, ref, sx = 1, sz = 1) {
  let y = [B[0] - A[0], B[1] - A[1], B[2] - A[2]];
  const L = Math.hypot(...y) || 1;
  y = y.map((v) => v / L);
  let x = cross(ref, y);
  if (x[0] ** 2 + x[1] ** 2 + x[2] ** 2 < 1e-6) x = cross([1, 0, 0], y);
  x = norm(x);
  const z = cross(x, y);
  return basis(x.map((v) => v * sx), y.map((v) => v * L), z.map((v) => v * sz), A);
}
/** A solid's matrix at c, its axes along the frame ax ([forward, side, up]), scaled s ([3]). (The prototype's w3at.) */
export function at(c, ax, s) {
  const [f, sd, up] = ax;
  return basis(f.map((v) => v * s[0]), sd.map((v) => v * s[1]), up.map((v) => v * s[2]), c);
}
