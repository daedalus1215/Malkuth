// Round things a spinning ride is made of (Field guide): a drum, a disc and a cone of flat facets, each turnable, so a
// turning floor or a spinning cup visibly turns. Not a subject (it isn't in drawn/index.js): what a ride's drawing
// calls. A facet is shaded by the way it faces (lit from the upper left, as City's boxes are), the silhouette outlined
// in a darker shade of its own colour; a flat top is snowy unless it's the model's colour (or kept bare).
//
// Coordinates are tiles across (gx, gy) and pixels up (z), as iso() takes them; an angle t is on the map (0 along its
// x, π/2 along its y). Colours come in as '#rrggbb', already dim()med: the facets' shades are worked out from them.
import { iso, clamp } from '../../../../draw.js';
import { stroke, inkPoly } from '../../../../fieldguide/ink.js';
import { snowy } from '../../../../fieldguide/snow.js';

const TAU = Math.PI * 2;

/** Screen point on a ring: radius r tiles round (cx, cy), at angle t, z up. */
const at = (cx, cy, r, t, z = 0) => iso(cx + r * Math.cos(t), cy + r * Math.sin(t), z);
/** Whether angle t on a ring faces you (its near half), by more than m (−1 to 1). */
const near = (t, m = 0) => (Math.cos(t) + Math.sin(t)) / Math.SQRT2 > m;
/** c ('#rrggbb') darkened (k < 1) or toward white (k > 1), as '#rrggbb'. */
function tone(c, k) {
  const n = parseInt(c.slice(1, 7), 16);
  return '#' + [(n >> 16) & 255, (n >> 8) & 255, n & 255]
    .map((x) => Math.round(clamp(k > 1 ? x + (255 - x) * (k - 1) : x * k, 0, 255)).toString(16).padStart(2, '0'))
    .join('');
}
/** A side facet's shade by its outward angle t: lightest toward +y (lower left), darkest toward +x (lower right). */
const facing = (t) => 0.75 + 0.09 * (Math.sin(t) - Math.cos(t));
/** A ring's n points (a polygon), radius r round (cx, cy) at z, turned a. */
const ring = (cx, cy, r, z, n, a = 0) => Array.from({ length: n }, (_, i) => at(cx, cy, r, a + (i / n) * TAU, z));

/**
 * A flat disc (a floor, a saucer's top, a cup's inside): n facets round (cx, cy) at z, radius r, turned a, outlined.
 * face: snowy()'s say on it ({ model, bare, ... }); bare of snow if it's the model's.
 */
function disc(ctx, cx, cy, r, z, fill, { n = 24, a = 0, face = {} } = {}) {
  const P = ring(cx, cy, r, z, n, a);
  inkPoly(ctx, P, fill);
  snowy(ctx, P, { fill, ...face });
}
/**
 * A drum (a platform's edge, a cup, a teapot's body): radius r0 at z0 to r1 at z1 (tapered if they differ), n facets,
 * turned a. Only its near facets are drawn, each shaded by its facing; its silhouette's outlined. top: a colour for a
 * disc over it (face: snowy()'s say on that); stripe: every `every`th facet that colour instead.
 */
function drum(ctx, cx, cy, r0, r1, z0, z1, fill, { n = 24, a = 0, top = null, face = {}, stripe = null, every = 2 } = {}) {
  const shows = (i) => near(a + ((i + 0.5) / n) * TAU, -1e-6);
  let s0 = 0; // (the first facet that shows, going round: its near side's left end)
  for (let i = 0; i < n; i++) if (shows(i) && !shows((i - 1 + n) % n)) { s0 = i; break; }
  let m = 0;
  while (m < n && shows((s0 + m) % n)) m++;
  for (let k = 0; k < m; k++) {
    const i = (s0 + k) % n;
    const [t0, t1] = [a + (i / n) * TAU, a + ((i + 1) / n) * TAU];
    const c = tone(stripe && i % every === 0 ? stripe : fill, facing((t0 + t1) / 2));
    ctx.beginPath();
    for (const p of [at(cx, cy, r0, t0, z0), at(cx, cy, r0, t1, z0), at(cx, cy, r1, t1, z1), at(cx, cy, r1, t0, z1)]) ctx.lineTo(...p);
    ctx.closePath();
    ctx.fillStyle = c;
    ctx.fill();
    ctx.lineWidth = 0.35; // (its own colour over its edges, so no seam shows between facets)
    ctx.strokeStyle = c;
    ctx.stroke();
  }
  if (m) { // (the side's outline: along its near bottom edge and back along its top)
    ctx.beginPath();
    for (let k = 0; k <= m; k++) ctx.lineTo(...at(cx, cy, r0, a + ((s0 + k) / n) * TAU, z0));
    for (let k = m; k >= 0; k--) ctx.lineTo(...at(cx, cy, r1, a + ((s0 + k) / n) * TAU, z1));
    ctx.closePath();
    stroke(ctx, fill);
  }
  if (top) disc(ctx, cx, cy, r1, z1, top, { n, a, face });
}
/**
 * A cone (a lid, a roof) of n gores from radius r at z up to a point h over it, turned a: each gore shaded by its
 * facing, the far ones first, its silhouette outlined. No snow (it isn't flat).
 */
function cone(ctx, cx, cy, r, h, z, fill, { n = 12, a = 0 } = {}) {
  const apex = iso(cx, cy, z + h);
  const P = ring(cx, cy, r, z, n, a);
  const mid = (i) => a + ((i + 0.5) / n) * TAU;
  const order = [...P.keys()].sort((p, q) => Math.sin(mid(p) + Math.PI / 4) - Math.sin(mid(q) + Math.PI / 4));
  for (const i of order) {
    const lit = Math.cos(mid(i) - Math.PI * 0.75);
    const c = tone(fill, lit > 0.2 ? 1 : lit > -0.45 ? 0.88 : 0.74);
    ctx.beginPath();
    for (const p of [apex, P[i], P[(i + 1) % n]]) ctx.lineTo(...p);
    ctx.closePath();
    ctx.fillStyle = c;
    ctx.fill();
    ctx.lineWidth = 0.35;
    ctx.strokeStyle = c;
    ctx.stroke();
  }
  // (its outline: from the apex down its two sides and round its near half)
  const near0 = [...P.keys()].filter((i) => near(a + (i / n) * TAU, -0.72)).map((i) => P[i]).sort((p, q) => p[0] - q[0]);
  ctx.beginPath();
  ctx.moveTo(...apex);
  for (const p of near0) ctx.lineTo(...p);
  ctx.closePath();
  stroke(ctx, fill);
}
/** Draws items back to front: each { d: its depth (gx + gy, nearer greater), f: () => its drawing }. */
const painter = (items) => items.sort((p, q) => p.d - q.d).forEach((it) => it.f());

export { TAU, at, near, tone, ring, disc, drum, cone, painter };
