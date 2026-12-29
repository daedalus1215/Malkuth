// Western's ground (City · Western): packed-dirt streets with wheel ruts, plank boardwalks along the street edges and
// plank crossings where townsfolk cross; packed-dirt yards; dusty lawns and ranch fields with farmyards out in the
// country; timber quays in town and earth banks along the river. Laid from the world's tiles as City, Roman and Japan
// lay theirs (streets.js's groundOf says what each square is); colours from the palette.
import { iso, hash2, alpha } from '../../../draw.js';
import { dim } from '../../../fieldguide/dim.js';
import { groundOf, CELL } from '../js/streets.js';
import { fieldAt, CROPS } from '../js/country.js';
import { drawRiver, HALF, WET, DIP, centreAt, riverIn } from '../js/river.js';
import { builtAt } from '../../../townflow/country.js';
import { mat } from '../../../fieldguide/japan.js';

const pick = (list, x, y) => list[Math.floor(hash2(x, y) * list.length) % list.length];
const mod = (v) => ((v % CELL) + CELL) % CELL;
const across = (v) => { const m = mod(v); return m === 6 || m === 7; };
function slab(p, x0, y0, x1, y1) { const q = [iso(x0, y0), iso(x1, y0), iso(x1, y1), iso(x0, y1)]; p.moveTo(...q[0]); for (const v of q.slice(1)) p.lineTo(...v); p.closePath(); }
const line = (p, ax, ay, bx, by) => { p.moveTo(...iso(ax, ay)); p.lineTo(...iso(bx, by)); };

// G.field's five [shadeA, shadeB] pairs by crop (palette C's are CROPS' grounds in this order: wheat, barley, meadow,
// plough, pasture; rape takes wheat's golden pair). fieldAt returns crop null and yard true on a farmyard.
const FIELD_INDEX = { wheat: 0, barley: 1, rape: 0, meadow: 2, plough: 3, pasture: 4 };
function fieldColour(f, G, x, y) {
  if (!f || f.yard || f.crop == null) return pick(G.yard, x, y);
  const pair = G.field[FIELD_INDEX[f.crop] ?? 0] || G.field[0];
  return pair[f.tone === 1 ? 1 : 0] ?? pair[0];
}

// a country lane's square of dirt, narrower than a street so grass verges show either side (streets.js's laneSlab)
const lo = (v) => (mod(v) === 6 ? 0.3 : 0);
const hi = (v) => (mod(v) === 7 ? 0.7 : 1);
function laneSlab(p, x, y) {
  const [x0, x1] = across(x) ? [x + lo(x), x + hi(x)] : [x, x + 1];
  const [y0, y1] = across(y) ? [y + lo(y), y + hi(y)] : [y, y + 1];
  slab(p, x0, y0, x1, y1);
}

function drawBanks(g, bounds, pal) {
  if (!riverIn(bounds)) return;
  const G = pal.ground;
  const quay = { far: dim(mat('boardwalk'), 0.9), near: dim(mat('boardwalk')) };
  const earth = { far: dim(G.bund[1]), near: dim(G.bund[0]) };
  const joints = new Path2D();
  const STEP = 0.25;
  for (let y = bounds.minY; y < bounds.maxY; y += STEP) {
    const cx = centreAt(y);
    const x0 = centreAt(y + STEP) - cx;
    const urban = builtAt(Math.floor(cx) - CELL, y) != null || builtAt(Math.floor(cx) + CELL, y) != null;
    const C = urban ? quay : earth;
    for (const [a, b] of [[-HALF, -WET], [WET, HALF]]) {
      const q = [iso(cx + a, y, 0), iso(cx + b, y, -DIP), iso(cx + b + x0, y + STEP, -DIP), iso(cx + a + x0, y + STEP, 0)];
      g.beginPath();
      g.moveTo(...q[0]);
      for (const v of q.slice(1)) g.lineTo(...v);
      g.closePath();
      g.fillStyle = a < 0 ? C.far : C.near;
      g.fill();
    }
    if (urban && Math.round(y * 4) % 2 === 0) { // plank seams across the timber quays
      for (const side of [-1, 1]) line(joints, cx + side * WET, y, cx + side * HALF, y);
    }
  }
  g.strokeStyle = alpha(dim(mat('darkwood')), 0.5);
  g.lineWidth = 0.6;
  g.stroke(joints);
}

/** The ground, laid by Western in its palette (the world's drawGround: true, so it lays no fallback tiles over it). */
function drawGround(g, tiles, bounds, pal) {
  const G = pal.ground;
  const fills = new Map();
  const bag = (c) => { let p = fills.get(c); if (!p) fills.set(c, (p = new Path2D())); return p; };
  const ruts = new Path2D(), laneRuts = new Path2D(), rows = new Path2D(), joints = new Path2D(), plankGaps = new Path2D();
  const bw = mat('boardwalk'), plank = mat('plank');

  for (const t of tiles) {
    const [kind] = groundOf(t);
    const { x, y } = t;
    const ax = across(x), ay = across(y);
    if (kind === 'street' || kind === 'bridge') {
      slab(bag(pick(G.street, x, y)), x, y, x + 1, y + 1);
      if (kind === 'bridge') continue; // (its timber deck is drawn each frame over the river)
      if (ax && !ay) slab(bag(bw), mod(x) === 6 ? x : x + 0.78, y, mod(x) === 6 ? x + 0.22 : x + 1, y + 1);
      if (ay && !ax) slab(bag(bw), x, mod(y) === 6 ? y : y + 0.78, x + 1, mod(y) === 6 ? y + 0.22 : y + 1);
      if (ay && !ax) { line(ruts, x, y + 0.38, x + 1, y + 0.38); line(ruts, x, y + 0.66, x + 1, y + 0.66); }
      else if (ax && !ay) { line(ruts, x + 0.38, y, x + 0.38, y + 1); line(ruts, x + 0.66, y, x + 0.66, y + 1); }
      // plank crossings where townsfolk cross at the kerbs ('gap': where City paints half a zebra)
      if (ax && !ay && mod(x) === 6 && (across(y + 1) || across(y - 1))) {
        const y0 = across(y + 1) ? y + 0.4 : y + 0.1;
        slab(bag(plank), x, y0, x + 2, y0 + 0.5);
        for (const k of [0.17, 0.33]) line(plankGaps, x, y0 + k, x + 2, y0 + k);
      } else if (ay && !ax && mod(y) === 6 && (across(x + 1) || across(x - 1))) {
        const x0 = across(x + 1) ? x + 0.4 : x + 0.1;
        slab(bag(plank), x0, y, x0 + 0.5, y + 2);
        for (const k of [0.17, 0.33]) line(plankGaps, x0 + k, y, x0 + k, y + 2);
      }
      continue;
    }
    if (kind === 'lane') {
      slab(bag(pick(G.lawn, x, y)), x, y, x + 1, y + 1); // (the grassy verge under the lane's dirt track)
      laneSlab(bag(pick(G.street, x, y)), x, y);
      if (ax && !ay) { line(laneRuts, x + 0.38, y, x + 0.38, y + 1); line(laneRuts, x + 0.62, y, x + 0.62, y + 1); }
      else if (ay && !ax) { line(laneRuts, x, y + 0.38, x + 1, y + 0.38); line(laneRuts, x, y + 0.62, x + 1, y + 0.62); }
      continue;
    }
    if (kind === 'yard' || kind === 'deck' || kind === 'estate' || kind === 'farmyard') {
      slab(bag(pick(G.yard, x, y)), x, y, x + 1, y + 1);
      continue;
    }
    if (kind === 'plaza' || kind === 'footpath') {
      slab(bag(pick(G.plaza, x, y)), x, y, x + 1, y + 1);
      line(joints, x, y + 1, x + 1, y + 1);
      continue;
    }
    if (kind === 'field') {
      const f = fieldAt(x, y);
      slab(bag(fieldColour(f, G, x, y)), x, y, x + 1, y + 1); // (full squares of one strip's colour merge into one field)
      // furrows along the strip, on sown or ploughed fields only (not pasture, meadow or farmyards)
      if (f && !f.yard && CROPS[f.crop]?.furrow) {
        for (const k of [0.2, 0.4, 0.6, 0.8]) {
          if (f.along === 'x') line(rows, x + 0.12, y + k, x + 0.88, y + k);
          else line(rows, x + k, y + 0.12, x + k, y + 0.88);
        }
      }
      continue;
    }
    slab(bag(pick(G.lawn, x, y)), x, y, x + 1, y + 1); // (lawn, and the ground beneath the river's water)
  }

  for (const [c, p] of fills) { g.fillStyle = dim(c); g.fill(p); }
  drawRiver(g, bounds);
  drawBanks(g, bounds, pal);
  g.save();
  g.lineCap = 'round';
  g.strokeStyle = alpha(dim(G.rut), 0.35);
  g.lineWidth = 1.2;
  g.stroke(ruts);
  g.strokeStyle = alpha(dim(G.rut), 0.25);
  g.lineWidth = 1;
  g.stroke(laneRuts);
  g.strokeStyle = alpha(dim(G.rows), 0.3);
  g.lineWidth = 0.6;
  g.stroke(rows);
  g.strokeStyle = alpha(dim(G.plazaLine), 0.45);
  g.lineWidth = 0.8;
  g.stroke(joints);
  g.strokeStyle = alpha(dim(mat('darkwood')), 0.45);
  g.lineWidth = 0.7;
  g.stroke(plankGaps);
  g.restore();
  return true;
}

export { drawGround };
