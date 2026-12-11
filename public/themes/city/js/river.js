// The river: it runs down one column of the grid's cells, the second out west of the park (ci −2), edge to edge
// across the land: in at its back edge and off its front one, where it spills over in a waterfall into the cloud
// below. Its course is fixed (it doesn't move as the suburbs grow out over it, through the country and then the
// suburbs): straight over each street that crosses it and a square either side, so its bridges are square on, and
// bending between, west and east by turns, inside every other cell. It's two squares across where it runs straight, a
// third or fourth where it bends: the channel, grassy banks sloping down to the water, teal, a little below the
// ground, with ripples drifting down it. No project's block goes up on its cells (skyline.js), nothing you build
// stands on it (build.js), and its cells are never zoned industrial (country.js). Where a street or lane crosses it, a
// steel truss bridge carries it, and the railway you lay over it goes on a bridge of its own (bridges.js); boats ply
// it (boats.js). The cutaway at the island's rim shows it in section (island.js asks drawMouth): its water over a bed
// of silt and gravel, and the falls.
//
// Where it runs is Town flow's (townflow/river.js); this is its water, on the ground and at the rim; with the bridges and boats drawn over it each
// frame, below everything that stands (the world's drawLow).
import { iso, hash2, clamp } from '../../../draw.js';
import { DARK } from './light.js';
import { dim } from '../../../fieldguide/dim.js';
import { CELL, RIVER, X0, HALF, setRiver, riverOn, riverIn, levelOf, centreAt, slopeAt, channelAt, wetAt, waterAt, riverCell, bridgeAt,
  crossingsIn, mouthOf } from '../../../townflow/river.js';

const WET = 0.7;             // (the water's)
const DIP = 3;               // (how far below the ground its water lies: pixels)
const BED = 11;              // (how deep it is in the middle, under that)
const FLOW = 0.35;           // (how fast its ripples drift down it: squares a second)
const STEP = 0.25;           // (how finely its banks are drawn along it)

// ---------- its water, on the ground ----------

const C = {
  far: '#6c983a',    // (the far bank's slope, down to the water: in its own shade)
  mud: '#7d6c48',    // (the far waterline's earth)
  near: '#93c95c',   // (the near bank's lip, catching the light)
  water: '#3e9fa8',
  deep: '#34909b',   // (down its middle)
  edge: '#c2e7e2',   // (the near waterline: the light off it)
  ripple: '#c6ebe6',
  buoy: '#f0703a',
};
let PAINT = null; // (its shapes on the ground, as they were last worked out: kept till the map's edges change)
/**
 * Its shapes on the ground, for map b: a path for each bank's slope, the water and its deep middle, the lines along
 * its waterlines; and the buoys across it short of the falls, where the boats turn. In the map's own coordinates.
 */
function paintOf(b) {
  const key = `${b.minY},${b.maxY}`;
  if (PAINT?.key === key) return PAINT;
  // (where along it to draw its edges through: finely round its bends, and only the ends of a straight stretch)
  const ys = [b.minY];
  for (let cj = Math.floor((b.minY + 6) / CELL); cj * CELL - 6 <= b.maxY + 1; cj++) {
    const bend = levelOf(cj - 1) !== levelOf(cj);
    for (let y = cj * CELL - 3; bend && y <= cj * CELL + 5; y += STEP) if (y > b.minY && y < b.maxY + 1) ys.push(y);
  }
  ys.push(b.maxY + 1);
  const run = (off, z) => ys.map((y) => iso(centreAt(y) + off, y, z));
  const band = (a, za, c, zc) => {
    const p = new Path2D();
    const [A, B] = [run(a, za), run(c, zc).reverse()];
    [...A, ...B].forEach(([x, y], i) => p[i ? 'lineTo' : 'moveTo'](x, y));
    p.closePath();
    return p;
  };
  const line = (off, z) => { const p = new Path2D(); run(off, z).forEach(([x, y], i) => p[i ? 'lineTo' : 'moveTo'](x, y)); return p; };
  const buoys = [];
  const yb = b.maxY - 1.5;
  for (let i = 0; i < 4; i++) buoys.push(iso(centreAt(yb) - WET + 0.2 + (i * (2 * WET - 0.4)) / 3, yb, -DIP + 1));
  return (PAINT = { key, far: band(-HALF, 0, -WET, -DIP), near: band(WET, -DIP, HALF, 0), water: band(-WET, -DIP, WET, -DIP),
    deep: band(-0.26, -DIP, 0.26, -DIP), mud: line(-WET + 0.03, -DIP), edge: line(WET - 0.02, -DIP), buoys, yb });
}

/** Its water, on the ground (streets.js drawGround: kept as one picture with the rest of it). */
function drawRiver(g, b) {
  if (!riverIn(b)) return;
  const P = paintOf(b);
  g.fillStyle = dim(C.far);
  g.fill(P.far);
  g.fillStyle = dim(C.near);
  g.fill(P.near);
  g.fillStyle = dim(C.water);
  g.fill(P.water);
  g.fillStyle = dim(C.deep);
  g.fill(P.deep);
  g.lineWidth = 1.2;
  g.strokeStyle = dim(C.mud);
  g.stroke(P.mud);
  g.lineWidth = 1;
  g.strokeStyle = dim(C.edge, 0.8);
  g.stroke(P.edge);
  // the buoys across it, short of the falls: a rope between them, each a red float with a white band
  g.strokeStyle = dim('#efe9dc', 0.7);
  g.lineWidth = 0.8;
  g.beginPath();
  P.buoys.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y + 1));
  g.stroke();
  for (const [x, y] of P.buoys) {
    g.fillStyle = dim(C.buoy);
    g.beginPath();
    g.ellipse(x, y, 2.6, 2.1, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = dim('#f6f1e6', 0.7);
    g.fillRect(x - 2.4, y - 0.6, 4.8, 1.2);
  }
}

// ---------- what's on screen of it, each frame ----------

/**
 * The part of the map on screen (in the canvas's own units, as the context's transform has them), with room round
 * it: [x0, y0, x1, y1]; or null if it can't tell.
 */
function viewOf(ctx, pad = 60) {
  const m = ctx.getTransform?.();
  const c = ctx.canvas;
  if (!m || !c || !m.a || !m.d) return null;
  return [(-m.e) / m.a - pad, (-m.f) / m.d - pad, (c.width - m.e) / m.a + pad, (c.height - m.f) / m.d + pad];
}
/** Whether map point (gx, gy, z) is in view v. */
const inView = (v, gx, gy, z = 0) => { if (!v) return true; const [x, y] = iso(gx, gy, z); return x > v[0] && x < v[2] && y > v[1] && y < v[3]; };
/** The rows of it in map b that are on screen in view v (each a whole square along it). */
function rowsIn(b, v) {
  if (!riverIn(b)) return [];
  const out = [];
  for (let y = b.minY; y <= b.maxY; y++) if (inView(v, centreAt(y + 0.5), y + 0.5)) out.push(y);
  return out;
}

/** Its ripples, drifting down it with the current, each frame: two short strokes a square, lighter than the water. */
function drawRipples(ctx, t, rows) {
  if (!rows.length) return;
  const p = new Path2D();
  for (const y of rows) {
    for (let i = 0; i < 2; i++) {
      const h = hash2(y * 3 + i, 71);
      const off = (i ? 0.32 : -0.22) + (h - 0.5) * 0.18;
      const s = y + ((t * FLOW + h) % 1);
      const e = s + 0.3;
      p.moveTo(...iso(centreAt(s) + off, s, -DIP));
      p.lineTo(...iso(centreAt(e) + off, e, -DIP));
    }
  }
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineWidth = 1.1;
  ctx.strokeStyle = dim(C.ripple, 0.75);
  ctx.globalAlpha = 0.55;
  ctx.stroke(p);
  ctx.restore();
}

// ---------- where it runs off the edge ----------

/**
 * The falls' shape: at drop z (pixels below the lip) how far out from the face it's come (squares), and how wide it is.
 */
const fallOut = (z) => 0.62 * Math.sqrt(clamp((z - DIP) / 160, 0, 1));
const fallWide = (z) => WET * (0.95 + 0.3 * clamp((z - DIP) / 160, 0, 1));
const FALL = 168; // (how far it falls before the cloud has it)

/**
 * The river in section where it runs off the rim (island.js: on its face f toward +y, as it draws it, tone its colours
 * shaded for the face), and the falls spilling off it; clouds, where the island puts the cloud round its foot (more
 * of it there: the spray). Kept with the backdrop: the water on the falls moving is drawFalls's, each frame.
 */
function drawMouth(ctx, f, tone, clouds, mouth) {
  const { c } = mouth;
  const N = 24;
  const us = Array.from({ length: N + 1 }, (_, i) => c - HALF + (2 * HALF * i) / N);
  const wet = (u) => Math.abs(u - c) < WET;
  const bed = (u) => (wet(u) ? DIP + BED * (1 - ((u - c) / WET) ** 2) : DIP * clamp((HALF - Math.abs(u - c)) / (HALF - WET), 0, 1));
  const shape = (top, foot) => {
    const p = new Path2D();
    us.forEach((u, i) => p[i ? 'lineTo' : 'moveTo'](...f.at(u, top(u))));
    for (let i = N; i >= 0; i--) p.lineTo(...f.at(us[i], foot(us[i])));
    p.closePath();
    return p;
  };
  // the cut: gravel under silt under the water, its banks' turf over the soil either side
  ctx.fillStyle = tone('#9c8f7b');
  ctx.fill(shape(() => 0, (u) => bed(u) + 7));
  ctx.fillStyle = tone('#b0a48d');
  ctx.fill(shape(() => 0, (u) => bed(u) + 3));
  const stones = new Path2D();
  for (let i = 0; i < 9; i++) {
    const u = c - WET + 0.08 + (2 * WET - 0.16) * hash2(i, 13);
    const z = bed(u) + 4.6 + hash2(i, 5);
    const [x, y] = f.at(u, z);
    stones.moveTo(x + 1.8, y);
    stones.ellipse(x, y, 1.8, 1.1, 0, 0, Math.PI * 2);
  }
  ctx.fillStyle = tone('#d7ccb6');
  ctx.fill(stones);
  ctx.fillStyle = tone(C.near); // (the banks, sloping in)
  ctx.fill(shape(() => 0, (u) => (wet(u) ? 0 : bed(u))));
  ctx.fillStyle = tone(C.water);
  ctx.fill(shape(() => 0, (u) => (wet(u) ? bed(u) : 0)));
  ctx.fillStyle = tone(C.deep);
  ctx.fill(shape((u) => (wet(u) ? DIP + 2 : 0), (u) => (wet(u) ? Math.max(DIP + 2, bed(u) - 2) : 0)));
  // the falls: off the lip, out and down, widening, into the cloud
  const zs = Array.from({ length: 22 }, (_, i) => DIP + ((FALL - DIP) * i) / 21);
  const edgeOf = (s) => zs.map((z) => f.out(c + s * fallWide(z), z, fallOut(z)));
  const sheet = new Path2D();
  [...edgeOf(-1), ...edgeOf(1).reverse()].forEach(([x, y], i) => sheet[i ? 'lineTo' : 'moveTo'](x, y));
  sheet.closePath();
  ctx.save();
  ctx.globalAlpha = 0.9;
  ctx.fillStyle = tone('#bfe6e6');
  ctx.fill(sheet);
  ctx.globalAlpha = 1;
  ctx.lineCap = 'round';
  for (let i = 0; i < 9; i++) { // (its streaks, down it)
    const s = -0.85 + (1.7 * i) / 8 + (hash2(i, 41) - 0.5) * 0.08;
    const p = new Path2D();
    zs.forEach((z, k) => p[k ? 'lineTo' : 'moveTo'](...f.out(c + s * fallWide(z), z, fallOut(z))));
    ctx.strokeStyle = tone(i % 2 ? '#79c3c6' : '#f2fbfa');
    ctx.lineWidth = i % 2 ? 1.4 : 1;
    ctx.stroke(p);
  }
  const lip = new Path2D(); // (where it goes over: white water)
  for (let i = 0; i <= 8; i++) lip[i ? 'lineTo' : 'moveTo'](...f.out(c - WET + (2 * WET * i) / 8, DIP + 1.5, 0.04));
  ctx.strokeStyle = tone('#ffffff');
  ctx.lineWidth = 2.2;
  ctx.stroke(lip);
  ctx.restore();
  // and the spray it raises in the cloud at its foot
  for (const [du, z, k, r] of [[0, FALL - 8, 1, 40], [-0.7, FALL + 2, 1.15, 30], [0.8, FALL, 1.1, 32]]) clouds.push([...f.out(c + du, z, fallOut(FALL) + k * 0.3), r, du < 0]);
}

/** The falls, each frame: white water streaming down the sheet, fading as it nears the cloud. */
function drawFalls(ctx, t, mouth, v) {
  if (!mouth) return;
  const { c, y } = mouth;
  if (!inView(v, c, y, -FALL / 2) && !inView(v, c, y)) return;
  const at = (s, z) => iso(c + s * fallWide(z), y + fallOut(z), -z);
  const p = [new Path2D(), new Path2D(), new Path2D()];
  for (let i = 0; i < 7; i++) {
    const s = -0.78 + (1.56 * i) / 6;
    const speed = 62 + hash2(i, 3) * 18;
    for (let j = 0; j < 6; j++) {
      const z0 = DIP + ((t * speed + hash2(i, j) * 30 + j * 26) % 156);
      const z1 = z0 + 7 + hash2(j, i) * 5;
      const band = Math.min(2, Math.floor((z0 / 150) * 3));
      p[band].moveTo(...at(s, z0));
      p[band].lineTo(...at(s, z1));
    }
  }
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = dim('#ffffff', 0.6);
  [0.75, 0.45, 0.15].forEach((a, i) => { ctx.globalAlpha = a * (1 - DARK * 0.4); ctx.stroke(p[i]); });
  ctx.restore();
}

export { CELL, RIVER, X0, HALF, WET, DIP, FLOW, setRiver, riverOn, riverIn, levelOf, centreAt, slopeAt, channelAt, wetAt, waterAt, riverCell, bridgeAt,
  crossingsIn, mouthOf, paintOf, drawRiver, viewOf, inView, rowsIn, drawRipples, drawMouth, drawFalls, fallOut, fallWide, FALL };
