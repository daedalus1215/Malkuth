// The grand arch, drawn (Field guide): over a long chat's ride's front, once its arcade has earned it (PARK.md: The
// arcade's milestones), from its Blender model, as it was. Two white pillars on stone feet either side of the ride's
// entrance and exit, ringed in the model's colour, a globe on each; a curved beam between them in the model's colour
// with a gold rail along its top; a cream sign hung on it, edged in the model's colour, with stars on it for the words
// a pixel sign can't hold; two little pennants over it. Its origin is the middle of the span on the ground (the ride's
// front edge, just past it), the span along x. Flat faces, outlined; every colour through dim().
//
// The globes are its lamps: lit while the chat's awake, after dark (lit(), their glow recorded with light()); asleep
// (the caller's SLEEP_GREY), off. Snow on its feet and on the sign's top in winter, never on the model's colour.
import { iso, faceCols, alpha } from '../../../../draw.js';
import { dim, lit, light } from '../../../../fieldguide/dim.js';
import { box, beam, line, inkPoly } from '../../../../fieldguide/ink.js';
import { PALETTE } from '../palette.js';
import { SLEEP_GREY } from '../buildings.js';
import { ZU, C, ball, drum, model } from './arcade.js';

const META = {
  kind: 'decor',
  size: 3, // (its span: the ride's front, 3 tiles across)
  height: 1.6, // (tiles over its box's back corner: its pennants)
};
const WHITE = '#f2ead8'; // (the park's white, for an arch drawn with no band)
const GLOBE = '#fff0c2'; // (a globe lit: a warm cream, as the lamps')
const W = 1.3; // (half its span: the pillars stand just past the ride's gate and exit)
const TOP = 1.55 * ZU; // (the beam's foot, at the pillars' heads)
const RISE = 0.35 * ZU; // (and how far it arches up over the middle)

/** The beam's height at x along the span. */
const beamZ = (x) => TOP + RISE * Math.sin((Math.PI * (x + W)) / (2 * W));

function pillar(ctx, x, band, on) {
  box(ctx, x - 0.13, -0.13, 0.26, 0.26, 4.8, faceCols(dim(C.stone)));
  drum(ctx, x, 0, 0.1, 4.8, TOP + 3, dim(C.white));
  for (const z of [0.45, 0.85, 1.25]) drum(ctx, x, 0, 0.105, z * ZU - 2.4, z * ZU + 2.4, dim(band), { top: false, model: true });
  const p = iso(x, 0, 1.7 * ZU);
  ball(ctx, p, 5.2, on ? lit(GLOBE) : C.gold, on);
  if (on) light(p, 18, alpha(PALETTE.lights, 0.5));
}

/**
 * Draws the arch, the middle of its span at the origin, in zoom-1 pixels, in band (the model's colour; SLEEP_GREY
 * asleep).
 */
function draw(ctx, { band } = {}) {
  const colour = band || WHITE;
  const on = colour !== SLEEP_GREY;
  for (const x of [-W, W]) pillar(ctx, x, colour, on);
  // the beam, its gold rail over it
  const n = 16;
  const along = (dz) => Array.from({ length: n + 1 }, (_, k) => { const x = -W + (2 * W * k) / n; return iso(x, 0, beamZ(x) + dz); });
  line(ctx, along(0), 3.6, dim(colour));
  line(ctx, along(2.8), 1.2, dim(C.gold));
  // the sign, edged in the model's colour, its stars
  const [z0, z1] = [1.43 * ZU, 1.81 * ZU];
  box(ctx, -0.55, -0.06, 1.1, 0.06, z1 - z0, faceCols(dim(C.cream)), z0);
  for (const z of [z0 - 0.8, z1 - 0.8]) box(ctx, -0.58, -0.065, 1.16, 0.07, 1.6, model(colour), z);
  for (let k = 0; k < 5; k++) ball(ctx, iso(-0.4 + k * 0.2, 0.01, 1.62 * ZU), 1.8, k % 2 ? C.red : C.gold);
  // its pennants
  for (const x of [-0.35, 0.35]) {
    beam(ctx, iso(x, 0, beamZ(x) + 3), iso(x, 0, 2.08 * ZU), 0.8, dim(C.steel));
    inkPoly(ctx, [iso(x, 0, 2.08 * ZU), iso(x + 0.16, 0, 2.02 * ZU), iso(x, 0, 1.96 * ZU)], dim(C.red));
  }
}

export { META, draw };
