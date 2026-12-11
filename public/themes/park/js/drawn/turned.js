// A spinning ride's turned parts (PARK.md: An attraction's contract), from the rides prototype: a drum of flat
// facets (a platform, a column, a rounding board), a flat disc, a cone of gores (a canopy), a scalloped valance, a
// ring of bulbs and the footing pads, every one turned by an angle so a ride's run loop can turn it. Not a subject (it
// isn't in drawn/index.js): what the carousel is made of, and what the other spinning rides can be.
//
// The loop: a ring of n places turned m places over the loop comes back to how it started, so long as what tells two
// places apart (a stripe, a horse's coat, a rider) repeats every m. A part drawn here repeats every facet (or every
// `every` facets, striped), so turned a whole number of those it's the same drawing: the seam doesn't show.
//
// In tiles across and pixels up, as iso() takes them, round a middle (c: [gx, gy], the ride's own by default). Colours
// come in already dimmed; facets are shaded by the way they face (lit from the upper left, as Field guide's boxes
// are), the silhouette outlined in a darker shade of its own colour.
import { iso, shade, ellipse, alpha } from '../../../../draw.js';
import { lit, light } from '../../../../fieldguide/dim.js';
import { stroke, inkPoly } from '../../../../fieldguide/ink.js';
import { snowy } from '../../../../fieldguide/snow.js';
import { PALETTE } from '../palette.js';

const TAU = Math.PI * 2;
const BULB = '#ffd98a'; // (a bulb lit: a warm amber, the ferris wheel's)
const BULB_OFF = '#5a4024'; // (and off: its dark glass)

/** The screen point r tiles out at angle t round c, z px up. */
const at = (c, r, t, z) => iso(c[0] + r * Math.cos(t), c[1] + r * Math.sin(t), z);
/** Whether angle t round a ring faces you (its near half: toward +gx +gy), past a margin m. */
const near = (t, m = 0) => Math.cos(t) + Math.sin(t) > m;
/** A facet's shade by the way it faces (t, round the ground): toward +gx (lower right) darker, +gy lighter. */
const facing = (t) => 0.75 + 0.09 * (Math.sin(t) - Math.cos(t));

/**
 * A drum of n flat facets, radius r0 at z0 to r1 at z1 (tapered if they differ), turned a: its near facets shaded by
 * the way each faces, its side outlined. top: its top's colour (a flat cap), or none. stripe: every `every`th facet
 * in that colour instead of fill.
 */
function drum(ctx, r0, r1, z0, z1, fill, { n = 24, a = 0, top = null, stripe = null, every = 2, c = [0, 0] } = {}) {
  const seen = (i) => near(a + ((i + 0.5) / n) * TAU, -1e-6);
  let s0 = 0; // (the first facet seen, going round: where the near side starts)
  for (let i = 0; i < n; i++) if (seen(i) && !seen((i - 1 + n) % n)) { s0 = i; break; }
  const shown = [];
  for (let k = 0; k < n && seen((s0 + k) % n); k++) shown.push((s0 + k) % n);
  for (const i of shown) {
    const col = shade(stripe && i % every === 0 ? stripe : fill, facing(a + ((i + 0.5) / n) * TAU));
    const t0 = a + (i / n) * TAU, t1 = a + ((i + 1) / n) * TAU;
    const P = [at(c, r0, t0, z0), at(c, r0, t1, z0), at(c, r1, t1, z1), at(c, r1, t0, z1)];
    ctx.beginPath();
    ctx.moveTo(...P[0]);
    for (const p of P.slice(1)) ctx.lineTo(...p);
    ctx.closePath();
    ctx.fillStyle = col;
    ctx.fill();
    ctx.lineWidth = 0.35; // (over the hairline between two facets)
    ctx.strokeStyle = col;
    ctx.stroke();
  }
  if (shown.length) { // (its side's outline: along the near bottom edge, back along the top)
    ctx.beginPath();
    for (let k = 0; k <= shown.length; k++) {
      const p = at(c, r0, a + ((s0 + k) / n) * TAU, z0);
      if (k) ctx.lineTo(...p);
      else ctx.moveTo(...p);
    }
    for (let k = shown.length; k >= 0; k--) ctx.lineTo(...at(c, r1, a + ((s0 + k) / n) * TAU, z1));
    ctx.closePath();
    stroke(ctx, fill);
  }
  if (top) disc(ctx, r1, z1, top, { n, a, c });
}

/** A flat disc of n facets at z, turned a, outlined. */
function disc(ctx, r, z, fill, { n = 24, a = 0, c = [0, 0] } = {}) {
  inkPoly(ctx, Array.from({ length: n }, (_, i) => at(c, r, a + (i / n) * TAU, z)), fill);
}

/** Polygon pts drawn in toward its middle by k (0 none, 1 a point). */
const inset = (pts, k) => {
  const m = pts.reduce((s, p) => [s[0] + p[0] / pts.length, s[1] + p[1] / pts.length], [0, 0]);
  return pts.map((p) => [p[0] + (m[0] - p[0]) * k, p[1] + (m[1] - p[1]) * k]);
};
const SNOW_IN = 0.25;

/**
 * A cone (a canopy) of n gores from radius r at z up to a point h above, turned a: each gore shaded by the way it
 * faces (lit from the upper left, as Field guide's roofs), the near seams and the silhouette outlined. stripe: every
 * `every`th gore in that colour. Snow lies on the stripe's gores in winter (snowy), never the fill's: the canopy's
 * fill is the model's colour.
 */
function cone(ctx, r, h, z, fill, { n = 16, a = 0, stripe = null, every = 2, c = [0, 0] } = {}) {
  const apex = iso(c[0], c[1], z + h);
  const pts = Array.from({ length: n }, (_, i) => at(c, r, a + (i / n) * TAU, z));
  // back to front; a tie (a gore and its mirror) broken across the screen, so the order goes by place, not number
  const key = (i) => [Math.round((pts[i][1] + pts[(i + 1) % n][1]) * 1e3), pts[i][0] + pts[(i + 1) % n][0]];
  const order = [...pts.keys()].sort((p, q) => { const [a0, a1] = key(p), [b0, b1] = key(q); return a0 - b0 || a1 - b1; });
  const striped = (i) => stripe && i % every === 0;
  for (const i of order) {
    const sun = 0.5 + 0.5 * Math.cos(a + ((i + 0.5) / n) * TAU - Math.PI * 0.75);
    // (thresholds clear of the values gores on the loop's steps land on, so a rounding can't flip a gore's shade)
    const col = shade(striped(i) ? stripe : fill, sun > 0.6 ? 1 : sun > 0.28 ? 0.88 : 0.74);
    const P = [apex, pts[i], pts[(i + 1) % n]];
    ctx.beginPath();
    ctx.moveTo(...P[0]);
    ctx.lineTo(...P[1]);
    ctx.lineTo(...P[2]);
    ctx.closePath();
    ctx.fillStyle = col;
    ctx.fill();
    ctx.lineWidth = 0.35;
    ctx.strokeStyle = col;
    ctx.stroke();
    // (by its own colour, unshaded: bare if that's the model's; drawn a little inside the gore, so the cap's lip lies
    // on the gore's own foot, not over the rounding board or the next gore in the model's colour)
    if (striped(i)) snowy(ctx, inset(P, SNOW_IN), { fill: stripe });
  }
  for (const i of order) { // (the seams you can see)
    if (!near(a + (i / n) * TAU, -0.4)) continue;
    ctx.beginPath();
    ctx.moveTo(...apex);
    ctx.lineTo(...pts[i]);
    stroke(ctx, striped(i) ? stripe : fill, 0.5);
  }
  // its outline: from the apex to its leftmost point, round its near rim to its rightmost (a tie to the nearer, so
  // it's the same whichever gore is there)
  const L0 = pts.reduce((m, p) => (p[0] < m[0] - 1e-6 || (Math.abs(p[0] - m[0]) <= 1e-6 && p[1] > m[1]) ? p : m));
  const R0 = pts.reduce((m, p) => (p[0] > m[0] + 1e-6 || (Math.abs(p[0] - m[0]) <= 1e-6 && p[1] > m[1]) ? p : m));
  ctx.beginPath();
  ctx.moveTo(...apex);
  ctx.lineTo(...L0);
  for (const p of pts.filter((p) => p[1] >= Math.min(L0[1], R0[1]) - 0.01).sort((p, q) => p[0] - q[0])) ctx.lineTo(...p);
  ctx.lineTo(...R0);
  ctx.closePath();
  stroke(ctx, fill);
}

/** A scalloped valance hung from a ring of radius r at z: n tabs round its near half, turned a, in c1 and c2 by turns. */
function valance(ctx, r, z, n, a, c1, c2, { drop = 3.2, c = [0, 0] } = {}) {
  for (let i = 0; i < n; i++) {
    const t0 = a + (i / n) * TAU, t1 = a + ((i + 1) / n) * TAU, tm = (t0 + t1) / 2;
    if (!near(tm, 0.05)) continue;
    const p = at(c, r, t0, z), q = at(c, r, t1, z), m = at(c, r, tm, z - drop);
    inkPoly(ctx, [p, q, [(q[0] + m[0]) / 2, m[1] - 0.6], m, [(p[0] + m[0]) / 2, m[1] - 0.6]], i % 2 ? c1 : c2);
  }
}

/**
 * A ring of n bulbs, radius r at z, turned a, round its near side. on: built and awake (each lit, its glow recorded);
 * off, its dark glass. shines(k): whether bulb k is on now (a chase), all of them by default.
 */
function bulbs(ctx, r, z, n, a, on, { shines = () => true, size = 1.2, c = [0, 0] } = {}) {
  for (let k = 0; k < n; k++) {
    const t = a + ((k + 0.5) / n) * TAU;
    if (near(t, 0.1)) bulb(ctx, at(c, r, t, z), on && shines(k), size);
  }
}
/** A bulb at screen point p: on, lit (and its glow recorded); off, its dark glass. */
function bulb(ctx, p, on, size = 1.2) {
  ellipse(ctx, p[0], p[1], size, size, on ? lit(BULB) : lit(BULB_OFF, false));
  if (on) light(p, 6 * size, alpha(PALETTE.lights, 0.5));
}

export { TAU, at, near, drum, disc, cone, valance, bulbs, bulb };
