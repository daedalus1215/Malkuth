// A chat's arcade, drawn (Field guide): the shapes its stalls, its trim and its arch are made of. Not a subject (it
// isn't in drawn/index.js): what stall.js, trim.js and arch.js draw with, as riders.js is what a ride seats its riders
// with.
//
// A bay is drawn in its own terms and turned to face: u across it (-0.5 to 0.5, edge to edge, so bays side by side
// join), v out through its front (0.5 its front edge), z in pixels up. Facing 0 is its front toward +y on the map
// (lower left on the screen), and each next a quarter turn round, as the park's sides go: 1 +x, 2 -y, 3 -x (as the
// Blender strips' r0 to r3 were). A turn is a true one, never a mirror, so what's on a stall's roof (a hammer leant on
// a gear) reads the same from every side. ZU is how many pixels up a tile across is, the Blender models' unit, so a
// part sits at the height its model had it.
import { iso, faceCols, shade } from '../../../../draw.js';
import { dim } from '../../../../fieldguide/dim.js';
import { box, inkPoly, stroke } from '../../../../fieldguide/ink.js';

const ZU = 40; // (pixels up to a tile across: the Blender stall's unit)
// a bay's awning: its back edge's height, its front edge's (it slopes down to the front), how far out its front edge
// is, and its thickness (stall.js draws it; trim.js strings its bunting and lights along its eaves)
const ROOF = { back: 40, front: 34, v1: 0.53, k: 1.8 };
/** The awning's height (its top) at v out across a bay. */
const roofZ = (v) => ROOF.back + ((v + 0.5) / (ROOF.v1 + 0.5)) * (ROOF.front - ROOF.back);

// the arcade's own colours (the Blender models' materials, as they were)
const C = {
  cream: '#f4efe4', white: '#f8f4ec', wood: '#b07d4a', darkwood: '#6e4a2e', gold: '#e2a93a', red: '#d8423a',
  steel: '#9aa3ad', black: '#2c3038', crate: '#c89a5a', flower: '#f08cb0', orange: '#ee8a2a', stone: '#b9b2a4',
  paving: '#cfc4ab', inside: '#3a2f2a',
};

/** Where (u, v) of a bay facing f is on the map, from its middle: [x, y]. */
function at(f, u, v) {
  switch (((f % 4) + 4) % 4) {
    case 1: return [v, -u];
    case 2: return [-u, -v];
    case 3: return [-v, u];
    default: return [u, v];
  }
}
/** (u, v, z) of a bay facing f, on the screen. */
const pt = (f, u, v, z = 0) => iso(...at(f, u, v), z);

/** A box in a bay's terms (u0 to u0 + w across, v0 to v0 + d out), h high from z, turned to face f: ink.js's box. */
function part(ctx, f, u0, v0, w, d, h, c, z = 0) {
  const [a, b] = [at(f, u0, v0), at(f, u0 + w, v0 + d)];
  const [x, y] = [Math.min(a[0], b[0]), Math.min(a[1], b[1])];
  box(ctx, x, y, Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), h, c, z);
}
/** Where a part (a bay's box) stands on the map, for painter(): its footprint, and its foot. */
function spot(f, u0, v0, w, d, z = 0) {
  const [a, b] = [at(f, u0, v0), at(f, u0 + w, v0 + d)];
  return { x0: Math.min(a[0], b[0]), x1: Math.max(a[0], b[0]), y0: Math.min(a[1], b[1]), y1: Math.max(a[1], b[1]), z };
}
/**
 * Draws parts ({ x0, x1, y0, y1, z, draw }: spot()'s, and what draws it) back to front: one before another when it's
 * wholly behind it along x or y (the way the screen's depth goes), else the lower first.
 */
function painter(ctx, parts) {
  const E = 1e-6;
  const behind = (a, b) => a.x1 <= b.x0 + E || a.y1 <= b.y0 + E;
  const left = [...parts];
  while (left.length) {
    // (the first that nothing left must go before: wholly behind it, or under it where neither's behind)
    let i = left.findIndex((a) => !left.some((b) => b !== a && (behind(b, a) || (!behind(a, b) && b.z < a.z))));
    if (i < 0) i = 0;
    left.splice(i, 1)[0].draw(ctx);
  }
}

/** A box's colours in the model's colour (band), kept bare of snow. */
const model = (band) => ({ ...faceCols(dim(band)), model: true });
/** A box's colours, in c (its own: through dim()). */
const plain = (c) => faceCols(dim(c));

/** A ball at screen point p, r across, coloured c: outlined, with a glint up its left. */
function ball(ctx, p, r, c, lit = false) {
  const fill = lit ? c : dim(c);
  ctx.beginPath();
  ctx.arc(p[0], p[1], r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  stroke(ctx, fill);
  if (r < 1.6) return;
  ctx.beginPath();
  ctx.arc(p[0] - r * 0.35, p[1] - r * 0.35, r * 0.32, 0, Math.PI * 2);
  ctx.fillStyle = dim(shade(c, 1.25));
  ctx.fill();
}
/**
 * A disc standing up in a bay facing f, across it (its face out through the bay's front, as a sign or a target): at
 * (u, v), its middle z up, r tiles across (round on the screen as a ride's rim is), coloured c, outlined.
 */
function disc(ctx, f, u, v, z, r, c) {
  const pts = Array.from({ length: 20 }, (_, i) => {
    const a = (i / 20) * Math.PI * 2;
    return pt(f, u + r * Math.cos(a), v, z + r * ZU * Math.sin(a));
  });
  inkPoly(ctx, pts, dim(c));
}
/**
 * A round drum standing upright at (x, y) on the map (a turret, a pillar), r tiles across, from z0 to z1 pixels up:
 * its side lit down its left and shaded down its right, as a box's faces are, and its top; outlined.
 */
function drum(ctx, x, y, r, z0, z1, c, { top = true, model: m = false } = {}) {
  const col = m ? { ...faceCols(c), model: true } : faceCols(c);
  const ring = (z, a0, a1, n = 12) => Array.from({ length: n + 1 }, (_, i) => {
    const a = a0 + ((a1 - a0) * i) / n;
    return iso(x + r * Math.cos(a), y + r * Math.sin(a), z);
  });
  // its near half round (from the left of the screen, round the front, to the right): the split at its front middle
  const L = Math.PI * 0.75, F = Math.PI * 0.25, R = -Math.PI * 0.25;
  const half = (a0, a1) => [...ring(z0, a0, a1, 6), ...ring(z1, a1, a0, 6)];
  inkPoly(ctx, half(L, F), col.left, col.left, 0.001);
  inkPoly(ctx, half(F, R), col.right, col.right, 0.001);
  ctx.beginPath(); // (its silhouette's line)
  const outline = [...ring(z0, L, R, 12), ...ring(z1, R, L, 12)];
  ctx.moveTo(...outline[0]);
  for (const p of outline.slice(1)) ctx.lineTo(...p);
  ctx.closePath();
  stroke(ctx, col.left);
  if (top) inkPoly(ctx, ring(z1, 0, Math.PI * 2, 16).slice(0, 16), col.top, col.left);
}
/** A cone on a drum's top (a turret's roof): r tiles across at its foot, z0 up, its tip at z1, coloured c. */
function cone(ctx, x, y, r, z0, z1, c, m = false) {
  const col = m ? { ...faceCols(c), model: true } : faceCols(c);
  const tip = iso(x, y, z1);
  const foot = (a0, a1) => Array.from({ length: 7 }, (_, i) => {
    const a = a0 + ((a1 - a0) * i) / 6;
    return iso(x + r * Math.cos(a), y + r * Math.sin(a), z0);
  });
  inkPoly(ctx, [...foot(Math.PI * 0.75, Math.PI * 0.25), tip], col.left);
  inkPoly(ctx, [...foot(Math.PI * 0.25, -Math.PI * 0.25), tip], col.right, col.left);
}

export { ZU, ROOF, roofZ, C, at, pt, part, spot, painter, model, plain, ball, disc, drum, cone };
