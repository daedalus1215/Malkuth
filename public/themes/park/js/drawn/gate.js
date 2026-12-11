// The park's gate, drawn (Field guide; PARK.md: The gate), from its Blender model, as it was: 3 squares across (along
// x), 1 deep, its origin the middle of its span on the wall's line, its front out toward +y (the way in). Two round
// cream towers, each with a ticket window in its foot under a striped awning and a cone roof in red and white stripes
// with a pennant; an arch between them over three turnstiles, carrying the park's sign (MALKUTH, edged in bulbs that
// chase round) and a flag; two lamps and two tubs of flowers out front, on a paved apron. The railings either side
// (drawn/boundary.js) run up into its towers.
//
// Its frames are its Blender strip's, gate0 to gate11: its flags rippling and its bulbs chasing, a step a frame (the
// park steps it at the strip's fps). Lit after dark as its -lit strip was: the sign's bulbs, the ticket windows and the
// lamps' glass (lit()), each glow recorded (light()); the park's pool of light at its foot is the park's own, as
// before (gate.js). Its tubs' leaves in the season's swap (palette.js greenery), flowers in them in spring and
// summer, cut back in winter. Snow on its apron, the awnings, the sign's top and the tubs in winter. Flat faces,
// outlined; every colour through dim().
import { iso, faceCols, shade, alpha } from '../../../../draw.js';
import { dim, lit, light } from '../../../../fieldguide/dim.js';
import { box, beam, line, inkPoly, stroke } from '../../../../fieldguide/ink.js';
import { snowy } from '../../../../fieldguide/snow.js';
import { SEASON } from '../seasons.js';
import { PALETTE } from '../palette.js';
import { ball, drum } from './arcade.js';
import { greensOf } from './tree.js';

const RUN = 12; // (its strip's frames: the loop its flags and bulbs go round)
const META = { kind: 'scenery', size: 3, height: 1.8, frames: Array.from({ length: RUN }, (_, i) => `gate${i}`) };

const CREAM = '#efe4cc';
const BAND = '#d9cdb4'; // (the band round a tower's head)
const RED = '#d8423a';
const WHITE = '#f8f4ec';
const STONE = '#cfc6b2';
const IRON = '#2c3038';
const GOLD = '#e2a93a';
const POT = '#b8653c';
const GLASS = '#fff0c2'; // (a lamp's glass, and a ticket window, lit: a warm cream)
const BULB = '#ffe9a8';
const BULB_OFF = '#8a8270';
const FLOWERS = ['#f24d73', '#ffd23f', '#f6f0e2'];

// the towers: their middles along x, how wide (tiles across), and heights (pixels): the drum's top, the roof's eave
// overhang and its tip
const TOWER = { x: 1, r: 0.3, top: 50, eave: 0.36, tip: 80 };
// the arch: its span between the towers, the sign's foot and head, and the bar the turnstiles' arms are under
const SIGN = { x: 0.66, z0: 38, z1: 52, crown: 4 };

/** The sign's top at x along it: it rises a little to a crown in the middle. */
const signTop = (x) => SIGN.z1 + SIGN.crown * Math.cos((Math.PI * x) / (2 * SIGN.x));

/** A polygon filled c (its own line), from points on the screen; no line when bare. */
function fill(ctx, pts, c, bare = false) {
  ctx.beginPath();
  ctx.moveTo(...pts[0]);
  for (const p of pts.slice(1)) ctx.lineTo(...p);
  ctx.closePath();
  ctx.fillStyle = c;
  ctx.fill();
  if (!bare) stroke(ctx, c);
}

/**
 * A cone roof over a tower at (x, 0), its foot r across at z0 and its tip at z1, in red and white stripes (n of them
 * round): the stripes on the side toward you, the rest hidden behind them.
 */
function stripedCone(ctx, x, r, z0, z1) {
  const n = 12;
  const tip = iso(x, 0, z1);
  const foot = (a) => iso(x + r * Math.cos(a), r * Math.sin(a), z0);
  // (round its near side, from the left of the screen round the front to its right: π·3/4 down to -π/4)
  const [a0, a1] = [Math.PI * 0.75, -Math.PI * 0.25];
  for (let i = 0; i < n; i++) {
    const [u, v] = [a0 + ((a1 - a0) * i) / n, a0 + ((a1 - a0) * (i + 1)) / n];
    const right = (u + v) / 2 < Math.PI * 0.25; // (the side away from the light)
    const c = i % 2 ? WHITE : RED;
    fill(ctx, [foot(u), foot(v), tip], dim(right ? shade(c, 0.78) : c), true);
  }
  ctx.beginPath(); // (its line round it)
  ctx.moveTo(...foot(a0));
  for (let i = 1; i <= n; i++) ctx.lineTo(...foot(a0 + ((a1 - a0) * i) / n));
  ctx.lineTo(...tip);
  ctx.closePath();
  stroke(ctx, dim(RED));
}

/** A pennant on a pole from p up h pixels, rippling by phase (0 to RUN): its pole, and a little flag out along x. */
function pennant(ctx, x, y, z, h, phase, c = RED, len = 0.22) {
  beam(ctx, iso(x, y, z), iso(x, y, z + h), 0.8, dim(IRON));
  const w = (k) => 1.4 * Math.sin((Math.PI * 2 * phase) / RUN + k * 3);
  const top = z + h;
  const pts = [iso(x, y, top), iso(x + len * 0.5, y, top + w(0.5) - 0.8), iso(x + len, y, top + w(1) - 2.2),
    iso(x + len * 0.5, y, top + w(0.5) - 4.2), iso(x, y, top - 5)];
  inkPoly(ctx, pts, dim(c));
}

/** A tower at x: its drum, its ticket window under a striped awning out front, its cone roof and pennant. */
function tower(ctx, x, phase) {
  const { r, top, eave, tip } = TOWER;
  drum(ctx, x, 0, r, 0, top, dim(CREAM), { top: false });
  // a band round its head, under the roof
  drum(ctx, x, 0, r + 0.02, top - 4, top, dim(BAND), { top: false });
  // its ticket window, out the front (toward +y), lit after dark
  const wx = x + (x < 0 ? 0.08 : -0.08); // (a little toward the way in)
  const win = [iso(wx - 0.11, r * 0.94, 7), iso(wx + 0.11, r * 0.94, 7), iso(wx + 0.11, r * 0.94, 17), iso(wx - 0.11, r * 0.94, 17)];
  fill(ctx, win, lit(GLASS), true);
  ctx.beginPath();
  ctx.moveTo(...win[0]);
  for (const p of win.slice(1)) ctx.lineTo(...p);
  ctx.closePath();
  stroke(ctx, dim(CREAM));
  light(iso(wx, r, 12), 12, alpha(PALETTE.lights, 0.45));
  box(ctx, wx - 0.13, r * 0.9, 0.26, 0.05, 1.4, faceCols(dim(STONE)), 6.2); // (its counter)
  // its awning: a striped slope out over the window
  const n = 4;
  for (let i = 0; i < n; i++) {
    const [u0, u1] = [wx - 0.15 + (0.3 * i) / n, wx - 0.15 + (0.3 * (i + 1)) / n];
    const pts = [iso(u0, r * 0.9, 21), iso(u1, r * 0.9, 21), iso(u1, r + 0.17, 17.5), iso(u0, r + 0.17, 17.5)];
    fill(ctx, pts, dim(i % 2 ? WHITE : RED), true);
  }
  const aw = [iso(wx - 0.15, r * 0.9, 21), iso(wx + 0.15, r * 0.9, 21), iso(wx + 0.15, r + 0.17, 17.5), iso(wx - 0.15, r + 0.17, 17.5)];
  ctx.beginPath();
  ctx.moveTo(...aw[0]);
  for (const p of aw.slice(1)) ctx.lineTo(...p);
  ctx.closePath();
  stroke(ctx, dim(RED), 0.8);
  snowy(ctx, aw);
  // its roof: the cone's eave over the drum, and its pennant
  stripedCone(ctx, x, eave, top, tip);
  pennant(ctx, x, 0, tip - 1, 7, phase + (x < 0 ? 0 : 3));
}

/** The turnstiles: three under the arch, between the towers, their arms across the way in. */
function turnstiles(ctx) {
  const steel = dim('#9aa3ad');
  for (const x of [-0.42, 0, 0.42]) {
    box(ctx, x - 0.05, -0.05, 0.1, 0.1, 8, faceCols(steel));
    for (const dx of [-0.13, 0.13]) beam(ctx, iso(x, 0, 7), iso(x + dx, 0.06, 6.5), 0.8, steel);
  }
  // the rails between them, the lanes' sides
  for (const x of [-0.62, -0.21, 0.21, 0.62]) beam(ctx, iso(x, -0.18, 8), iso(x, 0.18, 8), 0.8, steel);
}

/**
 * The arch over the turnstiles: the sign between the towers (cream, edged red, the park's name on it), the bulbs
 * round its edge, chasing by phase, and the flag on its crown.
 */
function arch(ctx, phase) {
  const n = 14;
  const xs = Array.from({ length: n + 1 }, (_, i) => -SIGN.x + (2 * SIGN.x * i) / n);
  const face = [...xs.map((x) => iso(x, 0.06, signTop(x))), iso(SIGN.x, 0.06, SIGN.z0), iso(-SIGN.x, 0.06, SIGN.z0)];
  const top = [...xs.map((x) => iso(x, -0.06, signTop(x))), ...[...xs].reverse().map((x) => iso(x, 0.06, signTop(x)))];
  fill(ctx, top, dim(shade(CREAM, 1.04)));
  fill(ctx, face, dim(CREAM));
  line(ctx, xs.map((x) => iso(x, 0.06, signTop(x) - 1)), 1.6, dim(RED));
  line(ctx, [iso(-SIGN.x, 0.06, SIGN.z0 + 1), iso(SIGN.x, 0.06, SIGN.z0 + 1)], 1.6, dim(RED));
  snowy(ctx, top);
  // its name, along its face (toward +y: on the screen, rising to the right)
  const [a, b] = [iso(-0.46, 0.06, 43), iso(0.46, 0.06, 43)];
  ctx.save();
  ctx.translate(...a);
  ctx.transform(1, (b[1] - a[1]) / (b[0] - a[0]), 0, 1, 0, 0);
  ctx.font = 'bold 6.6px ui-sans-serif, system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = dim(RED);
  ctx.textAlign = 'center';
  ctx.fillText('MALKUTH', (b[0] - a[0]) / 2, 0);
  ctx.restore();
  // its bulbs, along its top and its foot: on after dark, chasing round (every third bright, the step moving on)
  const bulbs = [...xs.map((x) => iso(x, 0.08, signTop(x) - 2.4)), ...[...xs].reverse().map((x) => iso(x, 0.08, SIGN.z0 + 2.6))];
  bulbs.forEach((p, i) => {
    const on = (i + phase) % 3 !== 0;
    ctx.beginPath();
    ctx.arc(p[0], p[1], 0.75, 0, Math.PI * 2);
    ctx.fillStyle = on ? lit(BULB) : dim(BULB_OFF);
    ctx.fill();
    if (on && i % 4 === 0) light(p, 9, alpha(PALETTE.lights, 0.4));
  });
  // its flag, on the crown
  pennant(ctx, 0, 0, signTop(0), 10, phase, RED, 0.3);
}

/** A lamp out front at (x, y): an iron post, its lantern lit after dark. */
function lamp(ctx, x, y) {
  const iron = dim(IRON);
  box(ctx, x - 0.04, y - 0.04, 0.08, 0.08, 1.6, faceCols(iron));
  beam(ctx, iso(x, y, 1.5), iso(x, y, 22), 1.4, iron);
  box(ctx, x - 0.06, y - 0.06, 0.12, 0.12, 5, { top: null, left: lit(GLASS), right: lit('#f3d998'), lit: true }, 22);
  box(ctx, x - 0.08, y - 0.08, 0.16, 0.16, 1.6, { ...faceCols(iron), bare: true }, 27);
  light(iso(x, y, 24.5), 14, alpha(PALETTE.lights, 0.5));
}

/** A tub of flowers at (x, y): a terracotta tub, its leaves in the season's greens, flowers in spring and summer. */
function tub(ctx, x, y) {
  box(ctx, x - 0.09, y - 0.09, 0.18, 0.18, 4.5, faceCols(dim(POT)));
  if (SEASON === 'winter') return; // (cut back for the winter, under the snow on its top)
  const cs = greensOf('leaf');
  const [lx, ly] = iso(x, y, 7);
  ctx.beginPath();
  ctx.ellipse(lx, ly, 4.4, 3, 0, 0, Math.PI * 2);
  ctx.fillStyle = dim(cs[0]);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(lx - 0.8, ly - 0.8, 3.2, 2.2, 0, 0, Math.PI * 2);
  ctx.fillStyle = dim(cs[cs.length - 1]);
  ctx.fill();
  if (SEASON === 'spring' || SEASON === 'summer') {
    [[-2, -0.5], [1.5, -1.2], [0, 1], [2.4, 0.6]].forEach(([dx, dy], i) => {
      ctx.beginPath();
      ctx.arc(lx + dx, ly + dy, 0.9, 0, Math.PI * 2);
      ctx.fillStyle = dim(FLOWERS[i % FLOWERS.length]);
      ctx.fill();
    });
  }
}

function draw(ctx, { frame = 'gate0' } = {}) {
  const phase = (Number(/(\d+)$/.exec(frame)?.[1]) || 0) % RUN;
  // its apron: paving under the whole of it, a step up
  box(ctx, -1.45, -0.45, 2.9, 0.9, 1.2, faceCols(dim(STONE), 1.04, 0.84, 0.68));
  // back to front: the left tower (its back to the park's inside), the way in under the arch, the right tower, and
  // what stands out front
  tower(ctx, -TOWER.x, phase);
  turnstiles(ctx);
  arch(ctx, phase);
  tower(ctx, TOWER.x, phase);
  for (const x of [-0.62, 0.62]) tub(ctx, x, 0.36);
  for (const x of [-1.32, 1.32]) lamp(ctx, x, 0.38);
  ball(ctx, iso(0, 0, signTop(0) + 11.5), 1.2, GOLD);
}

export { META, RUN, draw };
