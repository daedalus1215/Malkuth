// Restrooms, drawn (Field guide): restrooms of your own, a square (its frame restrooms), from its Blender model, as it
// was. A little cream block on a paved square under a red gabled roof, its ridge along x, its gable end to the right;
// two doors on its face toward you (+y) with their signs over them (a blue one, a pink one), a lantern on a post by
// them and a potted bush. Outlined, every colour through dim(). Its lantern isn't lit (its Blender strip has none that
// is). Snow on its roof and its paving in winter.
import { iso } from '../../../../draw.js';
import { dim } from '../../../../fieldguide/dim.js';
import { beam, inkPoly } from '../../../../fieldguide/ink.js';
import { snowy } from '../../../../fieldguide/snow.js';
import { SEASON } from '../seasons.js';
import { ZU, C } from './arcade.js';
import { tub, pane, bead, flat, slab } from './shapes.js';

const META = { kind: 'scenery', height: 1, frames: ['restrooms'] };
const ROOF = '#c8473a';
const SIGNS = [[-0.17, '#3a5a9a'], [0.17, '#e0567a']]; // (its doors, along it, and their signs' colours)
const [X0, X1, Y0, Y1] = [-0.35, 0.35, -0.3, 0.2]; // (its walls)
const [FLOOR, EAVES, RIDGE] = [1.6, 0.47 * ZU, 0.72 * ZU]; // (heights, in pixels)
const RIDGE_Y = (Y0 + Y1) / 2;
const E = 0.04; // (how far its roof hangs over its walls)

function draw(ctx) {
  slab(ctx, -0.42, -0.42, 0.42, 0.42, FLOOR, C.paving);
  // its walls, under the roof (no top: the roof's over it), and its gable end
  slab(ctx, X0, Y0, X1, Y1, EAVES - FLOOR, { ...flat(C.cream), top: null }, FLOOR);
  inkPoly(ctx, [iso(X1, Y0, EAVES), iso(X1, Y1, EAVES), iso(X1, RIDGE_Y, RIDGE)], flat(C.cream).right, flat(C.cream).left);
  for (const [u, c] of SIGNS) { // the doors, their handles and their signs
    pane(ctx, 'y', Y1, u, 0.16, FLOOR, 0.32 * ZU, dim(C.darkwood));
    bead(ctx, iso(u + 0.05, Y1, 7), 0.7, dim(C.gold));
    bead(ctx, iso(u, Y1, 0.38 * ZU), 1.8, dim(c));
  }
  slab(ctx, X0 - E, Y0 - E, X1 + E, Y1 + E, 1.2, { ...flat(C.darkwood), top: null }, EAVES - 1.2); // (its eaves)
  // the roof: its slope toward you (+y), red, from its eaves up to its ridge; snow on it in winter
  const roof = [iso(X0 - E, Y1 + E, EAVES), iso(X1 + E, Y1 + E, EAVES), iso(X1 + E, RIDGE_Y, RIDGE), iso(X0 - E, RIDGE_Y, RIDGE)];
  inkPoly(ctx, roof, dim(ROOF));
  inkPoly(ctx, [iso(X1 + E, Y0 - E, EAVES), iso(X1 + E, Y1 + E, EAVES), iso(X1 + E, RIDGE_Y, RIDGE)], dim(ROOF), dim(ROOF), 0.6); // (its verge)
  snowy(ctx, roof, { fill: dim(ROOF) });
  // a lantern on a post, and a potted bush, by its doors
  beam(ctx, iso(0.39, 0.3, 0), iso(0.39, 0.3, 19), 1, dim(C.black));
  bead(ctx, iso(0.39, 0.3, 20.8), 1.7, dim(C.cream));
  tub(ctx, -0.34, 0.3, 0.07, 4.6, C.crate, { season: SEASON, seed: 2 });
}

export { META, draw };
