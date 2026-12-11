// A photo stand, drawn (Field guide): a photo stand of your own, a square, from its Blender model, as it was. A painted
// backdrop at the back of its square, facing you: a big wheel on a blue sky over a strip of grass, in a gold frame with
// bulbs along its top; and before it, a photographer (Field guide's Figure) at a camera on its tripod. Guests pose
// before the backdrop (crowd.js itemGoal). Its frames as its Blender strip's, photobooth0 to photobooth11 (a loop: its
// items play it at 4 a second): the flash goes off on the first, lit (Field guide's lit()) and its glow recorded
// (light()) after dark, as its Blender strip's lit part was; the rest of it isn't lit. Snow on its frame's top in
// winter, never on the painted board.
import { iso, alpha } from '../../../../draw.js';
import { dim, lit, light } from '../../../../fieldguide/dim.js';
import { beam, line, inkPoly } from '../../../../fieldguide/ink.js';
import { figure } from '../../../../fieldguide/figure.js';
import { ZU, C } from './arcade.js';
import { bead, flat, slab } from './shapes.js';

const META = { kind: 'scenery', height: 1.2, frames: Array.from({ length: 12 }, (_, i) => `photobooth${i}`) };
const SKY = '#6aa6e8';
const GRASS = '#5f9a3c'; // (painted: the board's, not the season's)
const FLASH = '#fffbe8';
const BOARD = { y0: -0.325, y1: -0.275, z0: 0.16 * ZU, z1: 0.78 * ZU };
const WHEEL = { x: 0.05, z: 0.5 * ZU, r: 0.22 };
const CAMERA = [-0.08, 0.26];
const SNAPPER = [-0.28, 0.44];

/** A point on the board's face toward you, u along it, z up. */
const onBoard = (u, z) => iso(u, BOARD.y1 + 0.002, z);

/** The board, painted: sky, grass, and the wheel on its legs, its spokes and its cars round it. */
function board(ctx) {
  slab(ctx, -0.42, BOARD.y0, 0.42, BOARD.y1, BOARD.z1 - BOARD.z0, { ...flat(SKY), top: flat(C.gold).top, bare: true }, BOARD.z0);
  inkPoly(ctx, [onBoard(-0.42, BOARD.z0), onBoard(0.42, BOARD.z0), onBoard(0.42, BOARD.z0 + 3.2), onBoard(-0.42, BOARD.z0 + 3.2)], dim(GRASS), dim(GRASS), 0.001);
  const { x, z, r } = WHEEL;
  const rim = (a) => onBoard(x + r * Math.cos(a), z + r * ZU * Math.sin(a));
  const white = dim(C.white);
  for (const s of [-1, 1]) beam(ctx, onBoard(x, z), onBoard(x + s * 0.16, BOARD.z0 + 3), 0.9, dim(C.red));
  ctx.beginPath();
  for (let k = 0; k < 8; k++) { const [p, q] = [onBoard(x, z), rim((k / 8) * Math.PI * 2)]; ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); }
  ctx.strokeStyle = white;
  ctx.lineWidth = 0.5;
  ctx.stroke();
  line(ctx, Array.from({ length: 16 }, (_, k) => rim((k / 16) * Math.PI * 2)), 0.9, white, true);
  for (let k = 0; k < 8; k++) { const [p, q] = rim((k / 8) * Math.PI * 2); ctx.fillStyle = dim(C.red); ctx.fillRect(p - 1, q, 2, 1.6); }
}

/** Its gold frame: a post either side, a bar across its top, and the bulbs along it (unlit, as its strip's were). */
function frame(ctx) {
  for (const u of [-0.44, 0.44]) slab(ctx, u - 0.025, -0.335, u + 0.025, -0.265, 0.82 * ZU, C.gold);
  slab(ctx, -0.465, -0.335, 0.465, -0.265, 0.06 * ZU, C.gold, 0.78 * ZU);
  for (let k = 0; k < 5; k++) bead(ctx, iso(-0.36 + 0.18 * k, -0.3, 0.86 * ZU + 1), 1.3, dim(C.cream));
}

/** The camera on its tripod, its lens to the board; the flash on top, going off when snap. */
function camera(ctx, snap) {
  const [x, y] = CAMERA;
  const black = dim(C.black);
  for (const a of [0.5, 2.6, 4.7]) beam(ctx, iso(x, y, 12.8), iso(x + 0.1 * Math.cos(a), y - 0.1 * Math.sin(a), 0), 0.7, black);
  slab(ctx, x - 0.05, y - 0.04, x + 0.05, y + 0.04, 3.2, C.black, 13.2);
  beam(ctx, iso(x, y - 0.04, 14.8), iso(x, y - 0.1, 14.8), 1.6, dim(C.steel));
  slab(ctx, x - 0.03, y - 0.015, x + 0.03, y + 0.015, 1.2, C.steel, 16.4);
  if (!snap) return;
  const p = iso(x, y - 0.01, 19);
  bead(ctx, p, 3, lit(FLASH));
  light(p, 22, alpha(FLASH, 0.8));
}

function draw(ctx, { frame: f = 'photobooth0' } = {}) {
  const snap = Number(String(f).replace(/\D/g, '') || 0) === 0;
  board(ctx);
  frame(ctx);
  const [x, y] = SNAPPER;
  figure(ctx, ...iso(x, y), { who: 'photographer', kit: { top: C.red }, height: 20, pose: 'stand', facing: Math.atan2(BOARD.y1 - y, CAMERA[0] - x) });
  camera(ctx, snap);
}

export { META, draw };
