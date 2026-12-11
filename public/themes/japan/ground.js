// Japan's ground (docs/specs/japan-theme.md §5.1), the same for both eras in their own palette's colours: earth streets
// with two cart ruts and no kerbs; the keep on a raked-gravel plaza; yards under the agents and lawns between; the
// streets out into the country as earth lanes; and the country itself, Edo's paddies with their bunds, or Sengoku's
// dry field strips and a beacon on a hill (smoke by day, fire by night). Where each square is what, it's Town flow's
// (City's ground, as its hooks lay it out); what it looks like is this.
import { iso, hash2, ellipse, glow, alpha } from '../../draw.js';
import { dim, darkness } from '../../fieldguide/dim.js';
import { groundOf, CELL } from '../city/js/streets.js';
import { fieldAt } from '../city/js/country.js';
import { drawRiver } from '../city/js/river.js';
import { drawBanks } from './banks.js';

const pick = (list, x, y) => list[Math.floor(hash2(x, y) * list.length) % list.length];
const across = (v) => { const m = ((v % CELL) + CELL) % CELL; return m === 6 || m === 7; };
/** A square's slab, as a path. */
function slab(p, x0, y0, x1, y1) {
  const q = [iso(x0, y0), iso(x1, y0), iso(x1, y1), iso(x0, y1)];
  p.moveTo(...q[0]); for (const v of q.slice(1)) p.lineTo(...v); p.closePath();
}
/** A line on the ground from (ax, ay) to (bx, by), into path p. */
const line = (p, ax, ay, bx, by) => { p.moveTo(...iso(ax, ay)); p.lineTo(...iso(bx, by)); };

let PAINT = null; // (the shapes, as last worked out: kept till the ground's laid again or the palette changes)
/**
 * The shapes of the ground for era ('edo', 'sengoku') in palette pal, tiles as the world laid them: a path for each
 * colour, the ruts, the plaza's raking, the paddies' rows and bunds, the fields' furrows.
 */
function paintOf(tiles, era, pal) {
  if (PAINT?.tiles === tiles && PAINT.pal === pal) return PAINT;
  const G = pal.ground;
  const fills = new Map();
  const bag = (c) => { let p = fills.get(c); if (!p) fills.set(c, (p = new Path2D())); return p; };
  const P = { tiles, pal, fills, ruts: new Path2D(), raking: new Path2D(), rows: new Path2D(), bunds: new Path2D(), beacon: null };
  let far = null; // (the country's nearest field to the town: Sengoku's beacon hill, in sight from it)
  for (const t of tiles) {
    const [kind] = groundOf(t);
    const { x, y } = t;
    if (kind === 'street' || kind === 'lane' || kind === 'bridge') {
      slab(bag(pick(G.street, x, y)), x, y, x + 1, y + 1);
      if (kind === 'bridge') continue;
      // two cart ruts along it, one in each of its two squares' lanes
      if (across(x) && !across(y)) line(P.ruts, x + 0.5, y, x + 0.5, y + 1);
      else if (across(y) && !across(x)) line(P.ruts, x, y + 0.5, x + 1, y + 0.5);
      continue;
    }
    if (kind === 'water') { slab(bag(pick(G.lawn, x, y)), x, y, x + 1, y + 1); continue; }
    if (kind === 'plaza' || kind === 'footpath') { // (raked gravel, in lines across it)
      slab(bag(pick(G.plaza, x, y)), x, y, x + 1, y + 1);
      for (const k of [0.25, 0.5, 0.75]) line(P.raking, x, y + k, x + 1, y + k);
      continue;
    }
    if (kind === 'yard' || kind === 'deck' || kind === 'estate' || kind === 'farmyard') { slab(bag(pick(G.yard, x, y)), x, y, x + 1, y + 1); continue; }
    if (kind === 'field') {
      const f = fieldAt(x, y);
      if (era === 'edo') { // (paddies: water and young rice in rows, a bund round each)
        slab(bag(pick(G.paddy, x, y)), x, y, x + 1, y + 1);
        const along = f?.along === 'x';
        for (const k of [0.2, 0.4, 0.6, 0.8]) along ? line(P.rows, x, y + k, x + 1, y + k) : line(P.rows, x + k, y, x + k, y + 1);
        if ((((along ? x : y) % 3) + 3) % 3 === 0) along ? line(P.bunds, x, y, x, y + 1) : line(P.bunds, x, y, x + 1, y);
      } else { // (dry strips, each its own crop, furrowed along)
        const strips = G.field;
        const s = strips[(((f?.strip ?? 0) % strips.length) + strips.length) % strips.length];
        slab(bag(s[(f?.tone ?? 0) % s.length]), x, y, x + 1, y + 1);
        const along = f?.along === 'x';
        for (const k of [0.33, 0.66]) along ? line(P.rows, x, y + k, x + 1, y + k) : line(P.rows, x + k, y, x + k, y + 1);
        if (!far || Math.hypot(x, y) < Math.hypot(...far)) far = [x, y];
      }
      continue;
    }
    slab(bag(pick(G.lawn, x, y)), x, y, x + 1, y + 1); // (lawn, and whatever else)
  }
  if (era === 'sengoku' && far) P.beacon = [far[0] + 1.5, far[1] + 1.5];
  return (PAINT = P);
}

/** Sengoku's beacon on its hill: a mound, a frame of poles with a brazier; smoke drifting off it by day, fire by night. */
function drawBeacon(g, [gx, gy], G) {
  const [cx, cy] = iso(gx, gy);
  ellipse(g, cx, cy, 46, 20, dim(G.lawn[0], 1));
  ellipse(g, cx, cy - 5, 30, 12, dim(G.lawn[1], 1));
  g.strokeStyle = dim('#4a3626');
  g.lineWidth = 1.6;
  g.beginPath();
  for (const dx of [-5, 5]) { g.moveTo(cx + dx, cy - 6); g.lineTo(cx + dx * 0.4, cy - 26); }
  g.stroke();
  const [bx, by] = [cx, cy - 27];
  ellipse(g, bx, by, 5, 2.2, dim('#3a2a20'));
  if (darkness() > 0.3) {
    glow(g, bx, by - 3, 40, alpha('#ff8a3a', 0.65 * darkness()));
    ellipse(g, bx, by - 3, 3, 4.5, '#ffb24a');
    ellipse(g, bx, by - 4, 1.6, 2.6, '#fff0b0');
  } else {
    for (let i = 0; i < 4; i++) ellipse(g, bx + i * 5 + hash2(i, 3) * 3, by - 8 - i * 7, 4 + i * 1.8, 3 + i * 1.2, `rgba(220,220,214,${0.55 - i * 0.11})`);
  }
}

/** The ground, laid by the era in its palette (the world's drawGround): each colour, the river, then the marks on it. */
function drawGround(g, tiles, bounds, era, pal) {
  const P = paintOf(tiles, era, pal);
  const G = pal.ground;
  for (const [c, p] of P.fills) { g.fillStyle = dim(c); g.fill(p); }
  drawRiver(g, bounds);
  drawBanks(g, bounds, era, G); // (stone in town, earth out of it)
  g.save();
  g.lineCap = 'round';
  g.strokeStyle = dim(G.rut);
  g.lineWidth = 1.6;
  g.stroke(P.ruts);
  g.strokeStyle = dim(G.plazaLine);
  g.lineWidth = 0.8;
  g.stroke(P.raking);
  g.strokeStyle = dim(G.rows);
  g.lineWidth = 0.7;
  g.stroke(P.rows);
  g.strokeStyle = dim(G.bund[0]);
  g.lineWidth = 3;
  g.stroke(P.bunds);
  g.restore();
  if (P.beacon) drawBeacon(g, P.beacon, G);
  return true;
}

export { drawGround };
