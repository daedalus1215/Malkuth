// Roman's ground (City · Roman): basalt-paved streets with ruts, raised kerbs and stepping stones at the crossings;
// paved insulae and forums; lawns, centuriated fields and olive groves out in the country; stone quays in town and
// earth banks in the country along the river. Laid from the world's tiles as City lays its own, in the palette's colours.
import { iso, hash2, ellipse, glow, alpha } from '../../../draw.js';
import { dim, darkness } from '../../../fieldguide/dim.js';
import { groundOf, CELL, backdropKey as cityKey } from '../js/streets.js';
import { fieldAt } from '../js/country.js';
import { drawRiver } from '../js/river.js';
import { HALF, WET, DIP, centreAt, riverIn } from '../js/river.js';
import { landKnown, builtAt, townAt } from '../../../townflow/country.js';
import { mat } from '../../../fieldguide/japan.js';

const pick = (list, x, y) => list[Math.floor(hash2(x, y) * list.length) % list.length];
const across = (v) => { const m = ((v % CELL) + CELL) % CELL; return m === 6 || m === 7; };
function slab(p, x0, y0, x1, y1) {
  const q = [iso(x0, y0), iso(x1, y0), iso(x1, y1), iso(x0, y1)];
  p.moveTo(...q[0]); for (const v of q.slice(1)) p.lineTo(...v); p.closePath();
}
const line = (p, ax, ay, bx, by) => { p.moveTo(...iso(ax, ay)); p.lineTo(...iso(bx, by)); };

let PAINT = null;
function paintOf(tiles, pal) {
  if (PAINT?.tiles === tiles && PAINT.pal === pal) return PAINT;
  const G = pal.ground;
  const fills = new Map();
  const bag = (c) => { let p = fills.get(c); if (!p) fills.set(c, (p = new Path2D())); return p; };
  const P = { tiles, pal, fills, ruts: new Path2D(), seams: new Path2D(), stones: new Path2D(), rows: new Path2D(), edges: new Path2D(), joints: new Path2D(), riverStone: new Path2D() };
  for (const t of tiles) {
    const [kind] = groundOf(t);
    const { x, y } = t;
    if (kind === 'street' || kind === 'lane' || kind === 'bridge') {
      slab(bag(pick(G.street, x, y)), x, y, x + 1, y + 1);
      const ax = across(x), ay = across(y);
      if (!ay) { // (seams across the basalt paving)
        line(P.seams, x, y + 0.5, x + 1, y + 0.5);
        if (!ax) line(P.seams, x + 0.5, y, x + 0.5, y + 0.5);
      }
      if (!ax) {
        line(P.seams, x + 0.5, y, x + 0.5, y + 1);
        if (!ay) line(P.seams, x, y + 0.5, x + 0.5, y + 0.5);
      }
      if (kind === 'bridge') continue;
      if (ax && !ay) {
        line(P.ruts, x + 0.5, y, x + 0.5, y + 1);
        if (across(y + 1) || across(y - 1)) { // (stepping stones at the crossing, in place of zebra stripes)
          const [y0, y1] = across(y + 1) ? [y + 0.42, y + 0.92] : [y + 0.08, y + 0.58];
          for (const u of [0.12, 0.43, 0.74]) slab(P.stones, x + u, y0, x + u + 0.16, y1);
        }
      } else if (!ax && ay) {
        line(P.ruts, x, y + 0.5, x + 1, y + 0.5);
        if (across(x + 1) || across(x - 1)) {
          const [x0, x1] = across(x + 1) ? [x + 0.42, x + 0.92] : [x + 0.08, x + 0.58];
          for (const u of [0.12, 0.43, 0.74]) slab(P.stones, x0, y + u, x1, y + u + 0.16);
        }
      }
      continue;
    }
    if (kind === 'water') { slab(bag(pick(G.lawn, x, y)), x, y, x + 1, y + 1); continue; }
    if (kind === 'plaza' || kind === 'footpath') { // (travertine slabs in a forum)
      slab(bag(pick(G.plaza, x, y)), x, y, x + 1, y + 1);
      line(P.joints, x, y + 0.5, x + 1, y + 0.5);
      if ((x + y) % 2 === 0) line(P.joints, x + 0.5, y, x + 0.5, y + 0.5);
      continue;
    }
    if (kind === 'yard' || kind === 'deck' || kind === 'estate' || kind === 'farmyard') {
      slab(bag(pick(G.yard, x, y)), x, y, x + 1, y + 1);
      line(P.joints, x, y + 0.5, x + 1, y + 0.5);
      continue;
    }
    if (kind === 'field') {
      const f = fieldAt(x, y);
      const s = G.field[(((f?.strip ?? 0) + 3) % G.field.length + G.field.length) % G.field.length];
      slab(bag(s[(f?.tone ?? 0) % s.length]), x, y, x + 1, y + 1);
      const along = f?.along === 'x';
      for (const k of [0.33, 0.66]) along ? line(P.rows, x, y + k, x + 1, y + k) : line(P.rows, x + k, y, x + k, y + 1);
      continue;
    }
    slab(bag(pick(G.lawn, x, y)), x, y, x + 1, y + 1);
    if (hash2(x * 3 + 1, y * 5 + 2) < 0.08 && kind === 'lawn' && !(x >= -4 && x <= 5 && y >= -4 && y <= 5)) { // (a cypress or olive)
      line(P.edges, x + 0.5, y + 0.5, x + 0.5, y + 0.5);
    }
  }
  return (PAINT = P);
}

function stoneAt(y) {
  if (!landKnown()) return true;
  const x = centreAt(y + 0.5);
  for (const side of [-1, 1]) {
    const nx = x + side * CELL;
    if (townAt(nx, y) || builtAt(nx, y) != null) return true;
  }
  return false;
}
const STEP = 0.25;
function drawBanks(g, b, G) {
  if (!riverIn(b)) return;
  const stone = { far: dim(mat('cutStone'), 0.9), near: dim(mat('cutStone')), joint: dim(mat('stoneJoint')) };
  const earth = { far: dim(G.rim), near: dim(G.bund[0]) };
  const joints = new Path2D();
  for (let y = b.minY; y <= b.maxY; y++) {
    const S = stoneAt(y);
    const C = S ? stone : earth;
    for (let k = 0; k < 1; k += STEP) {
      const [ya, yb] = [y + k, Math.min(y + k + STEP, b.maxY + 1)];
      if (ya >= yb) break;
      const [ca, cb] = [centreAt(ya), centreAt(yb)];
      const quad = (a, za, c, zc, fill) => {
        g.beginPath();
        for (const [px, py] of [iso(ca + a, ya, za), iso(ca + c, ya, zc), iso(cb + c, yb, zc), iso(cb + a, yb, za)]) g.lineTo(px, py);
        g.closePath();
        g.fillStyle = fill;
        g.fill();
      };
      quad(-HALF, 0, -WET, -DIP, C.far);
      quad(WET, -DIP, HALF, 0, C.near);
      if (!S) continue;
      for (const [a, za, c, zc] of [[-HALF, 0, -WET, -DIP], [WET, -DIP, HALF, 0]]) {
        for (const f of [1 / 3, 2 / 3]) {
          const [o, z] = [a + (c - a) * f, za + (zc - za) * f];
          joints.moveTo(...iso(ca + o, ya, z));
          joints.lineTo(...iso(cb + o, yb, z));
        }
      }
    }
  }
  g.strokeStyle = stone.joint;
  g.lineWidth = 0.6;
  g.stroke(joints);
}

function drawGround(g, tiles, bounds, pal) {
  const P = paintOf(tiles, pal);
  const G = pal.ground;
  for (const [c, p] of P.fills) { g.fillStyle = dim(c); g.fill(p); }
  drawRiver(g, bounds);
  drawBanks(g, bounds, G);
  g.save();
  g.lineCap = 'round';
  g.strokeStyle = dim(G.rut);
  g.lineWidth = 1.5;
  g.stroke(P.ruts);
  g.strokeStyle = dim(G.plazaLine);
  g.lineWidth = 0.8;
  g.stroke(P.seams);
  g.stroke(P.joints);
  g.strokeStyle = dim(G.rows);
  g.lineWidth = 0.65;
  g.stroke(P.rows);
  g.fillStyle = dim(G.plaza[0]);
  g.fill(P.stones);
  g.strokeStyle = dim(mat('stoneJoint'));
  g.lineWidth = 0.8;
  g.stroke(P.stones);
  g.restore();
  return true;
}

const backdropKey = cityKey;
export { drawGround, backdropKey, CELL, across };
