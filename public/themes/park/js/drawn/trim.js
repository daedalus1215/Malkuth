// The arcade's trim, drawn (Field guide): what a long chat's arcade earns as it grows (PARK.md: The arcade's
// milestones), from its Blender model, as it was. Its parts are its frames' (as art.js frameArgs reads them: kind,
// phase, facing):
//   flags (r0–r3)          bunting along a bay's eave, pennants in the model's colour, gold and white, and a pennant
//                          on a pole at the bay's back, over its goods
//   lights<0|1> (r0–r3)    a string of bulbs along the eave, every other one lit, the two phases the others (chase: 2)
//   tower                  a turret at the arcade's outer back corner: a cream drum ringed in the model's colour, a
//                          window, a cone roof in the model's colour, a gold pennant on its spike
// A bay's trim turns with it (arcade.js), drawn over it: strung along the eave that faces you (its front's, with its
// front toward you, facing 0 and 1; its back's, the high one, with its back to you), so every bay round the ride shows
// what it's earned. Each colour through dim().
//
// The bulbs are lit while the arcade's awake (lit(), each its glow recorded with light(), after dark): every other
// one, in turn, twice a second (the caller's phase); asleep (the caller's SLEEP_GREY), all off.
import { iso, alpha } from '../../../../draw.js';
import { dim, lit, light } from '../../../../fieldguide/dim.js';
import { beam, line, inkPoly } from '../../../../fieldguide/ink.js';
import { PALETTE } from '../palette.js';
import { SLEEP_GREY } from '../buildings.js';
import { ZU, ROOF, C, pt, ball, drum, cone } from './arcade.js';

const META = {
  kind: 'decor', facings: 4, chase: 2,
  height: 2.6, // (tiles over its footprint's back corner: the tower's pennant)
};
const WHITE = '#f2ead8'; // (the park's white, for trim drawn with no band)
const BULB = '#ffd98a'; // (a bulb lit: a warm amber, as the ferris wheel's)
const BULB_OFF = '#5a4024';
const H = 0.5;

/** The eave a bay's trim is strung along, facing f: [v, its height], the one toward you. */
const eave = (f) => (f === 0 || f === 1 ? [ROOF.v1 + 0.02, ROOF.front - 0.6] : [-H - 0.02, ROOF.back - 0.6]);
/** The cord's height at u along the eave (z its ends'), sagging between the bay's posts. */
const sag = (u, z) => z - 2.2 * Math.sin(Math.PI * (u + H));

function flags(ctx, f, band) {
  const [v, z] = eave(f);
  const n = 6;
  line(ctx, Array.from({ length: 13 }, (_, i) => pt(f, -H + i / 12, v, sag(-H + i / 12, z))), 0.5, dim(C.black));
  for (let k = 0; k < n; k++) {
    const [u0, u1] = [-H + (k + 0.15) / n, -H + (k + 0.85) / n];
    const um = (u0 + u1) / 2;
    inkPoly(ctx, [pt(f, u0, v, sag(u0, z)), pt(f, u1, v, sag(u1, z)), pt(f, um, v, sag(um, z) - 4.4)], dim([band, C.gold, C.white][k % 3]));
  }
  // the pole at its back, clear of its goods, and its pennant
  const [u, w] = [0.36, -0.42];
  beam(ctx, pt(f, u, w, ROOF.back - 1), pt(f, u, w, 57), 1, dim(C.steel));
  inkPoly(ctx, [pt(f, u, w, 57), pt(f, u + 0.22, w, 55), pt(f, u, w, 52)], dim(band));
}

function lights(ctx, f, band, phase) {
  const [v, z] = eave(f);
  const on = band !== SLEEP_GREY;
  line(ctx, [pt(f, -H, v, z), pt(f, H, v, z)], 0.5, dim(C.black));
  const n = 7;
  for (let k = 0; k < n; k++) {
    const p = pt(f, -H + (k + 0.5) / n, v, z - 1.4);
    const shines = on && (k + phase) % 2 === 0;
    ball(ctx, p, shines ? 1.3 : 1.05, shines ? lit(BULB) : BULB_OFF, shines);
    if (shines) light(p, 6, alpha(PALETTE.lights, 0.45));
  }
}

function tower(ctx, band) {
  const r = 0.2;
  drum(ctx, 0, 0, 0.13, 0, 1.6, dim(C.stone)); // (its foot, flush with the ground)
  drum(ctx, 0, 0, r, 0, 1.5 * ZU, dim(C.cream), { top: false });
  for (const [z, h] of [[0.37 * ZU, 2], [1.08 * ZU, 3.2]]) drum(ctx, 0, 0, r + 0.01, z, z + h, dim(band), { top: false, model: true });
  // a window, on its front
  const w = [pt(0, -0.04, r + 0.01, 0.88 * ZU), pt(0, 0.04, r + 0.01, 0.88 * ZU), pt(0, 0.04, r + 0.01, 1.02 * ZU), pt(0, -0.04, r + 0.01, 1.02 * ZU)];
  inkPoly(ctx, w, dim(C.inside));
  cone(ctx, 0, 0, 0.27, 1.5 * ZU, 2.0 * ZU, dim(band), true);
  beam(ctx, iso(0, 0, 2.0 * ZU), iso(0, 0, 2.3 * ZU), 0.9, dim(C.steel));
  inkPoly(ctx, [iso(0, 0, 2.3 * ZU), iso(0.18, 0, 2.24 * ZU), iso(0, 0, 2.18 * ZU)], dim(C.gold));
}

/**
 * Draws a part of the trim, its bay's (or for the tower, its corner's) middle at the origin, in zoom-1 pixels: kind
 * ('flags', 'lights', 'tower'), phase (the lights' step: 0 or 1), facing (0–3: its bay's), band (the model's colour;
 * SLEEP_GREY asleep).
 */
function draw(ctx, { kind = 'flags', phase = 0, facing = 0, band } = {}) {
  const colour = band || WHITE;
  const f = ((Number(facing) || 0) % 4 + 4) % 4;
  if (kind === 'tower') return tower(ctx, colour);
  if (kind === 'lights') return lights(ctx, f, colour, (Number(phase) || 0) % META.chase);
  return flags(ctx, f, colour);
}

export { META, draw };
