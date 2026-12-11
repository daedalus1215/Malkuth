// The emergency vehicles: a fire engine at an agent in error, a police car at one waiting on you (blocked). Each comes
// in from the edge of the map, its siren going, along the near lane of the street nearest the agent's tower (or its
// works), and pulls in to the kerb there, in front of it; it waits, its lights flashing and a glow on the street round
// it (brighter after dark, and big enough to see zoomed right out), for as long as the agent's state lasts. When that
// clears it turns its lights off and drives on, off the map. Several on one street park nose to tail along its kerb,
// clear of the stops, the level crossings and the zebras by the junctions; with both kerbs by the block full, across
// the street, at the far kerb. A click on one picks out its agent.
// This is where each parks and what each looks like; traffic.js drives them with the rest.
import { iso, clamp, ellipse, glow, faceCols, quadOnX, quadOnY, softShadow } from '../../../draw.js';
import { box } from '../../../fieldguide/ink.js';
import { DARK } from './light.js';
import { dim } from '../../../fieldguide/dim.js';
import { CELL } from './streets.js';
import { towerBox } from './sites.js';
import { ROOM, CLEAR, stretchOf, kerbsOf as flowKerbs, spotFor } from '../../../townflow/kerbs.js';

/** What's sent for each state of an agent's: a fire engine for an error, a police car for one waiting on you. */
const KIND = { error: 'fire', blocked: 'police' };
/** Half each one's length, in squares. */
const HALF = { fire: 0.52, police: 0.33 };
/**
 * Where a vehicle could park for the agent at (gx, gy) (its point: its tower's door), by its tower's box (Town flow's
 * kerbs: the near lanes of the two streets in front of it, then the far ones).
 */
const kerbsOf = (gx, gy) => flowKerbs(towerBox({ gx, gy }));

// ---------- what they look like ----------

const LAMP = { red: '#ff3b30', blue: '#3d7bff' };
const HALO = { red: [255, 64, 48], blue: [70, 120, 255] };
/** Which half of its light bar is lit at time t (0 or 1: they take turns), seed setting it apart from the next. */
const flashOf = (t, seed = 0) => Math.floor(t * 2.6 + (seed % 10) * 0.137) % 2;
/** The colour its lights throw at time t: a fire engine's red, a police car's blue and red in turn. */
const haloOf = (kind, t, seed) => (kind === 'police' && flashOf(t, seed) === 0 ? 'blue' : 'red');

/**
 * Its lights' glow, while they're on: over the street round it, flattened, and a halo round its light bar at height
 * z (at (gx, gy)). Brighter after dark; never less than about a dozen pixels across on the screen, however far out
 * (zoom: the camera's), so it's seen zoomed out. A fire engine's pulses, a police car's turns blue and red.
 */
function drawFlash(ctx, c, gx, gy, z, t, zoom = 1) {
  const col = haloOf(c.kind, t, c.seed);
  const [r, g, b] = HALO[col];
  const pulse = c.kind === 'fire' ? (flashOf(t, c.seed) ? 1 : 0.7) : 1;
  const a = (0.52 + 0.33 * DARK) * pulse;
  const R = Math.max(44, 18 / Math.max(zoom, 0.05));
  glow(ctx, ...iso(gx, gy, 0), R, `rgba(${r},${g},${b},${a})`, 0.55);
  glow(ctx, ...iso(gx, gy, z), Math.max(16, 6 / Math.max(zoom, 0.05)), `rgba(${r},${g},${b},${Math.min(1, a + 0.25)})`);
}

/**
 * A light bar across a roof (footprint [x, x+w] × [y, y+d] at height z), in two halves across it: the one at the
 * start of across (near: false) and the one toward you, each lit in its colour when its turn comes, dark when off.
 */
function lightBar(ctx, along, x, y, w, d, z, cols, lit) {
  const halves = along ? [[x, y, w, d / 2], [x, y + d / 2, w, d / 2]] : [[x, y, w / 2, d], [x + w / 2, y, w / 2, d]];
  halves.forEach(([hx, hy, hw, hd], i) => {
    const on = lit === i;
    box(ctx, hx, hy, hw, hd, 1.5, faceCols(on ? LAMP[cols[i]] : dim(cols[i] === 'blue' ? '#1f3d7a' : '#7a1d1a')), z);
  });
}

/** Its lights on the end toward you: its headlights (heading S or E) or its tail lights, lit after dark. */
function endLamps(ctx, c, along, near, v0, z0, z1, gap) {
  const front = c.dir === 'S' || c.dir === 'E';
  const lit = DARK > 0.35;
  const lamp = front ? (lit ? '#fff4c8' : dim('#f1f1ea')) : (lit ? '#ff4a3a' : dim('#b8302a'));
  for (const u of [0.04, gap]) {
    if (along) quadOnX(ctx, near, v0 + u, v0 + u + 0.06, z0, z1, lamp);
    else quadOnY(ctx, near, v0 + u, v0 + u + 0.06, z0, z1, lamp);
  }
  if (!lit) return;
  const [hx, hy] = { E: [1, 0], W: [-1, 0], S: [0, 1], N: [0, -1] }[c.dir];
  if (front) glow(ctx, ...iso(c.x + hx * 0.85, c.y + hy * 0.85, 2), 30, `rgba(255,236,180,${0.5 * DARK})`, 0.55);
  else glow(ctx, ...iso(c.x - hx * 0.5, c.y - hy * 0.5, 4), 11, `rgba(255,60,40,${0.65 * DARK})`);
}

/** Where on the screen c (centred at (c.x, c.y), long by long, wide by wide, h high) is, for a click on it. */
function hitOf(c, along, long, wide, h) {
  const [w, d] = along ? [long, wide] : [wide, long];
  const pts = [[0, 0], [w, 0], [0, d], [w, d]].flatMap(([u, v]) => [iso(c.x - w / 2 + u, c.y - d / 2 + v, 0), iso(c.x - w / 2 + u, c.y - d / 2 + v, h)]);
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  return { id: c.id, x0: Math.min(...xs) - 3, y0: Math.min(...ys) - 3, x1: Math.max(...xs) + 3, y1: Math.max(...ys) + 3 };
}

/**
 * A fire engine heading c.dir at (c.x, c.y): its locker body behind in red, a white band down it and a ladder racked
 * on its roof; its cab in front, lower, glazed; its light bar on the cab, flashing while it's on a call (c.on). Returns
 * where it's to be clicked.
 */
function drawEngine(ctx, c, t, zoom) {
  const along = c.dir === 'E' || c.dir === 'W';
  const s = c.dir === 'E' || c.dir === 'S' ? 1 : -1;
  const [L, W] = [1.04, 0.38];
  const [cx, cy] = iso(c.x, c.y);
  softShadow(ctx, cx + 3, cy + 3, 29, 11, 0.32 * (1 - DARK * 0.5));
  const a0 = (along ? c.x : c.y) - L / 2;
  const v0 = (along ? c.y : c.x) - W / 2;
  const at = (u0, u1, w0 = v0, w1 = v0 + W) => (along ? [u0, w0, u1 - u0, w1 - w0] : [w0, u0, w1 - w0, u1 - u0]);
  const back = (f) => (s > 0 ? a0 + f : a0 + L - f); // (f squares from its back)
  for (const f of [0.17, 0.37, L - 0.16]) ellipse(ctx, ...iso(...(along ? [back(f), v0 + W] : [v0 + W, back(f)]), 2.3), 2.8, 2.5, dim('#1d1f24'));
  const red = dim('#c8322b', 0.7);
  const [cab0, cab1] = s > 0 ? [a0 + L - 0.3, a0 + L] : [a0, a0 + 0.3];
  const [body0, body1] = s > 0 ? [a0, a0 + L - 0.31] : [a0 + 0.31, a0 + L];
  const lit = c.on ? flashOf(t, c.seed) : -1;
  const parts = [
    { u: body0, draw: () => {
      const [x0, y0, w, d] = at(body0, body1);
      box(ctx, x0, y0, w, d, 10, faceCols(red), 2);
      // its band, and its lockers' doors down the side toward you
      if (along) {
        quadOnY(ctx, y0 + d, x0 + 0.02, x0 + w - 0.02, 5, 6.3, dim('#f4f1ea', 0.7));
        for (const k of [1 / 3, 2 / 3]) quadOnY(ctx, y0 + d, x0 + w * k - 0.006, x0 + w * k + 0.006, 2.6, 11.4, dim('#8e1f1a', 0.7));
      } else {
        quadOnX(ctx, x0 + w, y0 + 0.02, y0 + d - 0.02, 5, 6.3, dim('#f4f1ea', 0.7));
        for (const k of [1 / 3, 2 / 3]) quadOnX(ctx, x0 + w, y0 + d * k - 0.006, y0 + d * k + 0.006, 2.6, 11.4, dim('#8e1f1a', 0.7));
      }
      // the ladder on its roof: its two rails, and its rungs between
      const [lx, ly, lw, ld] = at(body0 + 0.04, body1 - 0.04, v0 + 0.09, v0 + W - 0.09);
      const steel = dim('#c9cdd3', 0.7);
      for (const [rx, ry, rw, rd] of along ? [[lx, ly, lw, 0.035], [lx, ly + ld - 0.035, lw, 0.035]] : [[lx, ly, 0.035, ld], [lx + lw - 0.035, ly, 0.035, ld]]) box(ctx, rx, ry, rw, rd, 1.4, faceCols(steel), 12);
      ctx.beginPath();
      for (let u = 0.08; u < (along ? lw : ld) - 0.04; u += 0.09) {
        const [p, q] = along ? [iso(lx + u, ly, 13.2), iso(lx + u, ly + ld, 13.2)] : [iso(lx, ly + u, 13.2), iso(lx + lw, ly + u, 13.2)];
        ctx.moveTo(...p);
        ctx.lineTo(...q);
      }
      ctx.strokeStyle = steel;
      ctx.lineWidth = 0.8;
      ctx.stroke();
    } },
    { u: cab0, draw: () => {
      const [x0, y0, w, d] = at(cab0, cab1);
      box(ctx, x0, y0, w, d, 8.5, faceCols(red), 2);
      const glass = DARK > 0.5 ? dim('#2b3a4c') : dim('#7fa6c2');
      if (along) quadOnY(ctx, y0 + d, x0 + 0.04, x0 + w - 0.04, 6.5, 9.6, glass);
      else quadOnX(ctx, x0 + w, y0 + 0.04, y0 + d - 0.04, 6.5, 9.6, glass);
      if (along) quadOnY(ctx, y0 + d, x0 + 0.02, x0 + w - 0.02, 5, 6.3, dim('#f4f1ea', 0.7));
      else quadOnX(ctx, x0 + w, y0 + 0.02, y0 + d - 0.02, 5, 6.3, dim('#f4f1ea', 0.7));
      const [bx, by, bw, bd] = at(cab0 + 0.08, cab1 - 0.08, v0 + 0.05, v0 + W - 0.05);
      lightBar(ctx, along, bx, by, bw, bd, 10.5, ['red', 'red'], lit);
    } },
  ].sort((p, q) => p.u - q.u);
  for (const p of parts) p.draw();
  endLamps(ctx, c, along, a0 + L, v0, 3, 5, 0.26); // (on its end toward you: the face at +x or +y)
  const cabMid = (cab0 + cab1) / 2;
  if (c.on) drawFlash(ctx, c, ...(along ? [cabMid, c.y] : [c.x, cabMid]), 12.5, t, zoom);
  return hitOf(c, along, L, W, 14);
}

/**
 * A police car heading c.dir at (c.x, c.y): white, a blue band down its side, its cabin glazed, and its light bar on
 * the roof, blue and red, flashing while it's on a call (c.on). Returns where it's to be clicked.
 */
function drawPolice(ctx, c, t, zoom) {
  const along = c.dir === 'E' || c.dir === 'W';
  const [w, d] = along ? [0.66, 0.33] : [0.33, 0.66];
  const [x0, y0] = [c.x - w / 2, c.y - d / 2];
  const [cx, cy] = iso(c.x, c.y);
  softShadow(ctx, cx + 2, cy + 2, 18, 7, 0.32 * (1 - DARK * 0.5));
  const body = dim('#eef0f2', 0.7);
  for (const [wx, wy] of along ? [[x0 + 0.13, y0 + d], [x0 + w - 0.13, y0 + d]] : [[x0 + w, y0 + 0.13], [x0 + w, y0 + d - 0.13]]) ellipse(ctx, ...iso(wx, wy, 2), 2.4, 2.1, dim('#1d1f24'));
  box(ctx, x0, y0, w, d, 5.5, faceCols(body), 1.5);
  const blue = dim('#2650b8', 0.7);
  if (along) quadOnY(ctx, y0 + d, x0 + 0.03, x0 + w - 0.03, 3.4, 5, blue);
  else quadOnX(ctx, x0 + w, y0 + 0.03, y0 + d - 0.03, 3.4, 5, blue);
  const glass = DARK > 0.5 ? dim('#2b3a4c') : dim('#7fa6c2');
  const [cw, cd] = along ? [0.34, d - 0.06] : [w - 0.06, 0.34];
  box(ctx, c.x - cw / 2, c.y - cd / 2, cw, cd, 4, { top: faceCols(body).top, left: glass, right: glass }, 7);
  const [bw, bd] = along ? [0.12, d - 0.08] : [w - 0.08, 0.12];
  lightBar(ctx, along, c.x - bw / 2, c.y - bd / 2, bw, bd, 11, ['blue', 'red'], c.on ? flashOf(t, c.seed) : -1);
  endLamps(ctx, c, along, along ? x0 + w : y0 + d, along ? y0 : x0, 3.5, 6, 0.22);
  if (c.on) drawFlash(ctx, c, c.x, c.y, 12.5, t, zoom);
  return hitOf(c, along, 0.66, 0.33, 13);
}

/**
 * A vehicle on a call (or off one, c.on false: its lights out), drawn at (c.x, c.y), the canvas left as it found it
 * (its lines' widths and joins: what's drawn after it may stroke with them): returns where it's to be clicked.
 */
function drawCall(ctx, c, t, zoom = 1) {
  ctx.save();
  try { return (c.kind === 'fire' ? drawEngine : drawPolice)(ctx, c, t, zoom); } finally { ctx.restore(); }
}

export { KIND, HALF, ROOM, CLEAR, kerbsOf, spotFor, stretchOf, flashOf, haloOf, drawCall };
