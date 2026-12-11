// The swan boats, drawn (Field guide): the swan boats you build, three squares across (PARK.md: Your park). Their pool
// is water, laid with the ground (ground.js, in the ground pass: round, in a stone coping; water.js's swanboats); this
// puts on it what floats and turns there. A carousel on the water: a stone drum on a little island in the middle, a
// striped column and a gold pole up to a striped canopy with its scalloped valance and a gold finial; six gold arms out
// from the column, a swan boat on each, a rider in each. A jetty out over the coping at the front (+y on the map, where
// guests wait at its gate: crowd.js itemGoal), boarded over, a rail each side.
//
// Its frames are its Blender strip's, swanboats0 to swanboats23, at 4 a second: one loop turns the carousel half round,
// three swans on, so the loop's last frame runs on into its first. Its riders (the shared Figure, sat: riders.js) are
// numbered by their swan's place in three, as the strip's shirts were, and each swan bobs twice a loop, a third of a
// bob behind the one before it, so the seam doesn't show.
//
// The swans are white, their necks curved forward to a head with an orange beak, their wings raised round the seat and
// their tails swept up, each outlined in a darker shade of its own colour; everything through dim(). Nothing on the
// water is ever snowed on (the boats, the carousel: water, to snow.js), only the jetty's boards and the coping (the
// ground's). Nothing on it lights: its Blender strip had no -lit strip.
import { iso, faceCols, ellipse } from '../../../../draw.js';
import { dim } from '../../../../fieldguide/dim.js';
import { box, beam, line, inkPoly, stroke } from '../../../../fieldguide/ink.js';
import { rider } from './riders.js';

const RUN = 24; // (frames a loop: half a turn)
const META = { kind: 'scenery', size: 3, height: 0.9, frames: Array.from({ length: RUN }, (_, i) => `swanboats${i}`) };
const TAU = Math.PI * 2;
const SWANS = 6;
const SWAN_R = 0.86; // (how far out the swans ride, squares from its middle)
const Z = 39; // (pixels up to a square across: the Blender model's units, as its strip had them)
const RX = 45.25; // (a circle a square round, across the screen: its half width, in pixels)
const ARM_Z = 0.34 * Z;
const GUN = 4.5; // (a swan boat's gunwale, pixels over the water)
// the carousel's heights, in pixels: the drum's top, the column's, the canopy's rim and tip, the finial
const [DRUM, COLUMN, RIM, TIP, FINIAL] = [0.2 * Z, 0.44 * Z, 1.15 * Z, 1.45 * Z, 1.52 * Z];
const SWAN = '#f5f2ea';
const WING = '#ebe6da';
const BEAK = '#e8862f';
const EYE = '#2b2b30';
const GOLD = '#d9a634';
const RED = '#c8463c';
const CREAM = '#f4efe4';
const STONE = '#bdb2a0';
const WOOD = '#a8784a';
const DARKWOOD = '#6e4f33';

/** Where in its loop frame is ('swanboats7', or a number): 0 to 1. */
const phaseOf = (frame) => (Number(/(\d+)$/.exec(String(frame ?? 0))?.[1]) || 0) / RUN;

/** The screen's angle round an upright circle (its ellipse) of a point at map angle a round it. */
const screenAngle = (a) => a + Math.PI / 4;

// ---------- the carousel ----------

/**
 * An upright drum r squares round, from z0 to z1 pixels: its side, in stripes of colours (as many as there are, round
 * it, turned by turn) or one, and its top (unless top is false); outlined.
 */
function drum(ctx, r, z0, z1, colours, turn = 0, top = true) {
  const [rx, ry] = [r * RX, (r * RX) / 2];
  const n = colours.length;
  const side = (p0, p1) => { // (the side between screen angles p0 and p1, both on its near half: 0 to pi)
    ctx.beginPath();
    ctx.ellipse(0, -z1, rx, ry, 0, p0, p1, false);
    ctx.ellipse(0, -z0, rx, ry, 0, p1, p0, true);
    ctx.closePath();
  };
  if (n === 1) {
    side(0, Math.PI);
    ctx.fillStyle = faceCols(dim(colours[0])).left;
    ctx.fill();
  } else {
    for (let k = 0; k < n; k++) { // (each stripe, where it's on the near half)
      const a0 = (((screenAngle(turn + (k / n) * Math.PI * 2)) % TAU) + TAU) % TAU;
      for (const off of [-TAU, 0]) {
        const [p0, p1] = [Math.max(0, a0 + off), Math.min(Math.PI, a0 + off + TAU / n)];
        if (p1 <= p0) continue;
        side(p0, p1);
        ctx.fillStyle = faceCols(dim(colours[k])).left;
        ctx.fill();
      }
    }
  }
  side(0, Math.PI);
  stroke(ctx, dim(colours[0]));
  if (!top) return;
  ellipse(ctx, 0, -z1, rx, ry, dim(colours[0]));
  stroke(ctx, dim(colours[0]));
}

/** The canopy over it all, turned by turn: a shallow cone in red and white, its scalloped valance round its front. */
function canopy(ctx, turn) {
  const [r, n] = [0.5, 12];
  const at = (k) => { const a = turn + (k / n) * Math.PI * 2; return iso(r * Math.cos(a), r * Math.sin(a), RIM); };
  const A = iso(0, 0, TIP);
  const order = [...Array(n).keys()].sort((p, q) => at(p + 0.5)[1] - at(q + 0.5)[1]); // (the far side first)
  for (const k of order) inkPoly(ctx, [A, at(k), at(k + 1)], dim(k % 2 ? CREAM : RED), dim(RED), 0.8);
  for (let k = 0; k < n; k++) { // (the valance: a tab under each segment, those you see)
    if (Math.sin(screenAngle(turn + ((k + 0.5) / n) * TAU)) <= 0) continue; // (on the far half: behind the cone)
    const [p, q] = [at(k), at(k + 1)];
    const m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 + 4];
    ctx.beginPath();
    ctx.moveTo(p[0], p[1]);
    ctx.lineTo(q[0], q[1]);
    ctx.quadraticCurveTo(m[0], m[1] + 1, p[0], p[1]);
    ctx.closePath();
    ctx.fillStyle = dim(k % 2 ? CREAM : RED);
    ctx.fill();
    stroke(ctx, dim(RED), 0.7);
  }
  ellipse(ctx, 0, -FINIAL, 2, 2, dim(GOLD));
  stroke(ctx, dim(GOLD), 0.7);
}

// ---------- a swan boat ----------

/** The convex hull of screen points pts (for a hull's sides, seen whole). */
function hullOf(pts) {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list) => {
    const out = [];
    for (const q of list) {
      while (out.length >= 2 && cross(out[out.length - 2], out[out.length - 1], q) <= 0) out.pop();
      out.push(q);
    }
    out.pop();
    return out;
  };
  return [...half(p), ...half([...p].reverse())];
}

/**
 * A swan boat at (x, y) on the map, heading h (the way it's going, its angle on the map), floating w pixels up: its
 * hull, its wings round the seat, its rider, its tail and its neck and head, the far of each first. seat: its rider's.
 */
function swan(ctx, x, y, h, w, seat, seed) {
  const [c, s] = [Math.cos(h), Math.sin(h)];
  const P = (u, v, z) => iso(x + u * c - v * s, y + u * s + v * c, w + z); // (u along it, v to its left, z up)
  const deep = (u, v) => (x + u * c - v * s) + (y + u * s + v * c); // (how near you: down the screen)
  const N = 18;
  const ring = (z, k = 1) => Array.from({ length: N }, (_, i) => { const a = (i / N) * Math.PI * 2; return P(0.24 * k * Math.cos(a), 0.15 * k * Math.sin(a), z); });
  const white = faceCols(dim(SWAN), 1, 0.86, 0.72);
  inkPoly(ctx, hullOf([...ring(0, 0.84), ...ring(GUN)]), white.left, white.left, 0.9); // (its sides, rounding under)
  inkPoly(ctx, ring(GUN), white.top, white.left, 0.8); // (its gunwale, round the seat)
  ctx.beginPath(); // (the seat's well inside it)
  for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI * 2; const q = P(-0.04 + 0.13 * Math.cos(a), 0.08 * Math.sin(a), GUN); ctx[i ? 'lineTo' : 'moveTo'](q[0], q[1]); }
  ctx.fillStyle = dim('#b8b2a6');
  ctx.fill();
  const wing = (side) => { // (raised round the seat, swept up toward the back)
    const v = side * 0.13;
    inkPoly(ctx, [P(0.12, v, GUN), P(0.02, v, GUN + 2.5), P(-0.12, v * 1.05, GUN + 4.5), P(-0.22, v * 0.9, GUN + 5.5), P(-0.2, v, GUN)], dim(WING), white.left, 0.8);
  };
  const tail = () => inkPoly(ctx, [P(-0.2, -0.06, GUN), P(-0.31, 0, GUN + 6.5), P(-0.2, 0.06, GUN)], white.top, white.left, 0.8);
  const neck = () => { // (curving up and forward from its breast, to its head; its beak, and an eye)
    const [a, m, b] = [P(0.17, 0, GUN - 1), P(0.31, 0, 11), P(0.22, 0, 17)];
    const pts = Array.from({ length: 7 }, (_, i) => { const t = i / 6; const u = 1 - t; return [u * u * a[0] + 2 * u * t * m[0] + t * t * b[0], u * u * a[1] + 2 * u * t * m[1] + t * t * b[1]]; });
    line(ctx, pts, 3, white.top);
    const head = P(0.23, 0, 17.5);
    inkPoly(ctx, [P(0.26, 0, 18.4), P(0.34, 0, 17), P(0.26, 0, 16.4)], dim(BEAK), dim(BEAK), 0.6);
    ellipse(ctx, head[0], head[1], 2.1, 2, white.top);
    stroke(ctx, white.left, 0.7);
    const eye = P(0.245, 0.035 * (deep(0, 1) > deep(0, -1) ? 1 : -1), 18.2);
    ellipse(ctx, eye[0], eye[1], 0.55, 0.55, dim(EYE));
  };
  const near = deep(1, 0) > deep(0, 0); // (its head toward you)
  const far = deep(0, 1) < deep(0, -1) ? 1 : -1; // (its far side: +v or -v)
  if (!near) neck(); else tail();
  wing(far);
  const [rx, ry] = P(-0.05, 0, GUN - 1.5);
  rider(ctx, rx, ry, 'swanboats', seat, { seed, height: 9, facing: h });
  wing(-far);
  if (near) neck(); else tail();
}

// ---------- the jetty ----------

/** The jetty at the front: boards out over the coping to the footprint's edge, a rail each side on its posts. */
function jetty(ctx) {
  const [x0, x1, y0, y1, deck, rail] = [-0.18, 0.18, 0.96, 1.5, 0.1 * Z, 0.25 * Z];
  box(ctx, x0, y0, x1 - x0, y1 - y0, 1.6, faceCols(dim(WOOD), 1.08, 0.86, 0.7), deck - 1.6);
  ctx.beginPath(); // (the boards' joints)
  for (let k = 1; k < 5; k++) { const [p, q] = [iso(x0, y0 + (k * (y1 - y0)) / 5, deck), iso(x1, y0 + (k * (y1 - y0)) / 5, deck)]; ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); }
  stroke(ctx, dim(WOOD), 0.5);
  const dark = dim(DARKWOOD);
  for (const x of [x0 + 0.01, x1 - 0.01]) { // (the far rail, then the near: posts, and the rail along their tops)
    for (const y of [y0 + 0.03, y1 - 0.03]) beam(ctx, iso(x, y, deck), iso(x, y, rail), 1, dark);
    beam(ctx, iso(x, y0 + 0.03, rail), iso(x, y1 - 0.03, rail), 1, dark);
  }
}

// ---------- the whole ----------

function draw(ctx, { frame, seed = 0 } = {}) {
  const f = phaseOf(frame);
  const turn = Math.PI * f; // (half round a loop)
  const swans = Array.from({ length: SWANS }, (_, k) => {
    const a = turn + (k / SWANS) * Math.PI * 2;
    const [x, y] = [SWAN_R * Math.cos(a), SWAN_R * Math.sin(a)];
    const bob = Math.sin(2 * Math.PI * (2 * f + k / 3)); // (two bobs a loop: seamless)
    return { k, a, x, y, bob, deep: x + y };
  }).sort((p, q) => p.deep - q.deep);
  const arm = ({ a }) => beam(ctx, iso(0.16 * Math.cos(a), 0.16 * Math.sin(a), ARM_Z), iso(0.7 * Math.cos(a), 0.7 * Math.sin(a), ARM_Z - 0.06 * Z), 1.6, dim(GOLD));
  const boat = (b) => swan(ctx, b.x, b.y, b.a + Math.PI / 2, 1 + b.bob, b.k % 3, seed); // (facing the way round they go)
  drum(ctx, 0.24, 0, DRUM, [STONE]); // (the little island, on the water)
  for (const b of swans.filter((b) => b.deep < 0)) { boat(b); arm(b); } // (behind the column: the arm over its swan)
  drum(ctx, 0.16, DRUM, COLUMN, Array.from({ length: 12 }, (_, k) => (k % 2 ? CREAM : RED)), turn);
  beam(ctx, iso(0, 0, COLUMN), iso(0, 0, RIM), 2.2, dim(GOLD));
  for (const b of swans.filter((b) => b.deep >= 0)) { arm(b); boat(b); }
  jetty(ctx);
  canopy(ctx, turn);
}

export { META, RUN, phaseOf, draw };
