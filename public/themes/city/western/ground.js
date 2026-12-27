// Western's ground (City · Western): packed-dirt streets with wheel ruts and hoofprints, boardwalk edges and plank
// crossings at gaps; dirt yards; dusty lawns, ranch fields and cottonwood groves out in the country; timber quays in
// town and earth banks in the country along the river. Laid from the world's tiles as City lays its own.
import { iso, hash2, ellipse, glow, alpha } from '../../../draw.js';
import { dim, darkness } from '../../../fieldguide/dim.js';
import { groundOf, CELL, backdropKey as cityKey } from '../js/streets.js';
import { fieldAt } from '../js/country.js';
import { drawRiver } from '../js/river.js';
import { HALF, centreAt, riverIn } from '../js/river.js';
import { landKnown, builtAt, townAt } from '../../../townflow/country.js';
import { mat } from '../../../fieldguide/japan.js';

const pick = (list, x, y) => list[Math.floor(hash2(x, y) * list.length) % list.length];
const across = (v) => { const m = ((v % CELL) + CELL) % CELL; return m === 6 || m === 7; };
function slab(p, x0, y0, x1, y1) { const q = [iso(x0, y0), iso(x1, y0), iso(x1, y1), iso(x0, y1)]; p.moveTo(...q[0]); for (const v of q.slice(1)) p.lineTo(...v); p.closePath(); }
const line = (p, ax, ay, bx, by) => { p.moveTo(...iso(ax, ay)); p.lineTo(...iso(bx, by)); };
function dirtJoints(g, x0, y0, x1, y1, col, a = 0.16) {
  g.strokeStyle = alpha(dim(col), a); g.lineWidth = 0.6; g.beginPath();
  // faint plank-like ruts/marks
  for (let x = x0 + 0.35; x < x1 - 0.05; x += 0.48) line(g, x, y0 + 0.08, x, y1 - 0.08);
  g.stroke();
}
function planks(g, x0, y0, x1, y1) {
  g.fillStyle = alpha(dim(mat('boardwalk')), 0.55);
  const p = new Path2D(); slab(p, x0, y0, x1, y1); g.fill(p);
  g.strokeStyle = alpha(dim(mat('plank')), 0.5); g.lineWidth = 0.5; g.beginPath();
  for (let x = x0 + 0.16; x < x1; x += 0.16) line(g, x, y0, x, y1); g.stroke();
}

function drawTownGround(g, tiles, bounds, pal) {
  const { streets, yards, crossings } = groundOf(tiles);
  const G = pal.ground;
  g.fillStyle = dim(G.street[0]);
  for (const c of streets) { const p = new Path2D(); slab(p, c.gx, c.gy, c.gx + 1, c.gy + 1); g.fill(p); }
  // wheel ruts down the middle
  g.strokeStyle = alpha(dim(G.rut), 0.35); g.lineWidth = 1.2; g.beginPath();
  for (const c of streets) {
    if (across(c.gy)) { line(g, c.gx + 0.1, c.gy + 0.35, c.gx + 0.9, c.gy + 0.35); line(g, c.gx + 0.1, c.gy + 0.65, c.gx + 0.9, c.gy + 0.65); }
    else { line(g, c.gx + 0.35, c.gy + 0.1, c.gx + 0.35, c.gy + 0.9); line(g, c.gx + 0.65, c.gy + 0.1, c.gx + 0.65, c.gy + 0.9); }
  }
  g.stroke();
  // plank crossings at gaps
  for (const c of (crossings || [])) {
    const [x0, y0] = [c.gx, c.gy];
    if (across(y0)) planks(g, x0 + 0.2, y0 + 0.15, x0 + 0.8, y0 + 0.85);
    else planks(g, x0 + 0.15, y0 + 0.2, x0 + 0.85, y0 + 0.8);
  }
  // boardwalk edges hint along street sides
  g.strokeStyle = alpha(dim(mat('boardwalk')), 0.35); g.lineWidth = 1; g.beginPath();
  for (const c of streets) {
    if (across(c.gy)) { line(g, c.gx + 0.05, c.gy + 0.06, c.gx + 0.95, c.gy + 0.06); line(g, c.gx + 0.05, c.gy + 0.94, c.gx + 0.95, c.gy + 0.94); }
  }
  g.stroke();
  // yards (dirt packed lots)
  for (const c of yards) {
    const p = new Path2D(); slab(p, c.gx, c.gy, c.gx + 1, c.gy + 1); g.fillStyle = dim(pick(G.yard, c.gx, c.gy)); g.fill(p);
  }
  g.strokeStyle = alpha(dim(mat('timber')), 0.18); g.lineWidth = 0.6; g.beginPath();
  for (const c of yards) { line(g, c.gx, c.gy + 1, c.gx + 1, c.gy + 1); line(g, c.gx + 1, c.gy, c.gx + 1, c.gy + 1); }
  g.stroke();
}

function drawCountryGround(g, bounds, pal) {
  const [x0, x1, y0, y1] = [bounds.minX, bounds.maxX, bounds.minY, bounds.maxY];
  const G = pal.ground;
  // base grass/dust
  for (let gy = y0; gy <= y1; gy++) for (let gx = x0; gx <= x1; gx++) {
    if (townAt(gx, gy)) continue;
    const p = new Path2D(); slab(p, gx, gy, gx + 1, gy + 1); g.fillStyle = dim(pick(G.lawn, gx, gy)); g.fill(p);
  }
  // fields
  for (let gy = y0; gy <= y1; gy++) for (let gx = x0; gx <= x1; gx++) {
    if (townAt(gx, gy)) continue;
    const f = fieldAt(gx, gy); if (!f) continue;
    const p = new Path2D(); slab(p, gx + 0.08, gy + 0.08, gx + 0.92, gy + 0.92); g.fillStyle = dim(pick(G.field[f.fi % G.field.length], gx, gy)); g.fill(p);
    // furrows
    g.strokeStyle = alpha(dim(G.rows), 0.25); g.lineWidth = 0.5; g.beginPath();
    for (let k = 0.2; k < 0.9; k += 0.18) line(g, gx + 0.12, gy + k, gx + 0.88, gy + k);
    g.stroke();
  }
  // lanes
  g.strokeStyle = alpha(dim(G.rut), 0.28); g.lineWidth = 2.2; g.beginPath();
  for (let gy = y0; gy <= y1; gy++) for (let gx = x0; gx <= x1; gx++) {
    if (townAt(gx, gy)) continue;
    const f = fieldAt(gx, gy);
    if (!f) { // a dirt lane patch
      if (((gx * 3 + gy * 5) % 7) === 0) { line(g, gx + 0.2, gy + 0.5, gx + 0.8, gy + 0.5); }
    }
  }
  g.stroke();
}

function drawBanks(g, bounds, pal) {
  if (!riverIn(bounds)) return;
  const G = pal.ground;
  for (let y = bounds.minY; y <= bounds.maxY; y++) {
    if (townAt(Math.floor(centreAt(y)) - 2, y) || townAt(Math.floor(centreAt(y)) + 2, y)) {
      // timber quay in town
      for (const side of [-1, 1]) {
        const x = centreAt(y) + side * (HALF - 0.25);
        const p = new Path2D(); slab(p, x - 0.2, y, x + 0.2, y + 1);
        g.fillStyle = dim(mat('boardwalk')); g.fill(p);
      }
    } else {
      // earth bank
      for (const side of [-1, 1]) {
        const x = centreAt(y) + side * (HALF - 0.2);
        const p = new Path2D(); slab(p, x - 0.18, y, x + 0.18, y + 1);
        g.fillStyle = dim(G.bund[side > 0 ? 0 : 1]); g.fill(p);
      }
    }
  }
}

function drawGround(g, tiles, bounds, pal) {
  drawCountryGround(g, bounds, pal);
  drawTownGround(g, tiles, bounds, pal);
  drawRiver(g, bounds);
  drawBanks(g, bounds, pal);
}

function backdropKey(w) {
  const pal = w?.paletteId || 'A';
  return `${cityKey(w)}|western|${pal}`;
}

export { drawGround, backdropKey };
