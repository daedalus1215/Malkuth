// Warcraft Town's flame (docs/specs/warcraft-town.md §5.2: one flame shared by every race), everything but its solids:
// the error's flames drawn flat (with no WebGL, and while the 3D flame bakes), the smoke off the top, and the puffs
// they're made of. Its solids are flame.js's, baked through the shared bake cache. A race says where the flames sit
// on its buildings; drawError draws them.
import { iso } from '../../../draw.js';
import { stroke } from '../../../fieldguide/ink.js';
import { dim, overNight } from '../../../fieldguide/dim.js';

/** The flame's colours: its outer tongues, their hearts, and its line drawn flat. */
export const FLAME = Object.freeze({ 'flame.o': '#ff8a2a', 'flame.y': '#ffd35a', 'flame.r': '#e0461e' });
export const SMOKE = '#8d8a86';

/** A puff (dust, smoke) at (x, y), radius r, opacity a. */
export function puff(ctx, x, y, r, col, a) {
  const was = ctx.globalAlpha;
  ctx.globalAlpha = was * a; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = col; ctx.fill(); stroke(ctx, col, 0.6);
  ctx.globalAlpha = was;
}
/** Flames (with no WebGL), at (x, y) on the screen. */
export function flameFlat(ctx, x, y, s, t, ph) {
  const fl = Math.sin(t * 13 + ph) * 2 + Math.sin(t * 7.3 + ph * 2) * 1.5;
  const path = (k) => { ctx.beginPath(); ctx.moveTo(x - s * 4 * k, y); ctx.quadraticCurveTo(x - s * 5.5 * k, y - s * 8 * k, x + fl * 0.4, y - s * 15 * k - fl); ctx.quadraticCurveTo(x + s * 5.5 * k, y - s * 8 * k, x + s * 4 * k, y); ctx.closePath(); };
  path(1); ctx.fillStyle = FLAME['flame.o']; ctx.fill(); stroke(ctx, FLAME['flame.r'], 0.9);
  path(0.55); ctx.fillStyle = FLAME['flame.y']; ctx.fill();
}
/** The error's smoke, rising off the top (y: its top on the screen). */
export function errorSmoke(ctx, x, y, t) {
  for (let i = 0; i < 3; i++) { const ph = (t * 0.6 + i / 3) % 1; puff(ctx, x + Math.sin(ph * 6 + i) * 6, y - ph * 40, 4 + ph * 8, dim(SMOKE), 0.55 * (1 - ph)); }
}
/**
 * A building's error (§5.2): its flames at spots ([wx, wy, z, size]... on the map), each alight over the night, then
 * its smoke rising from smoke ([x, y] on the screen). m: the building's 3D module once it's loaded (its drawFlame is
 * flame.js's); till then, and with no WebGL, the flat flame stands in.
 */
export function drawError(ctx, spots, smoke, t, m = null) {
  spots.forEach(([x, y, z, s], i) => {
    overNight(ctx, (c) => { if (!m || m.drawFlame(c, x, y, z, t, i * 3) === false) flameFlat(c, ...iso(x, y, z), s, t, i * 2); });
  });
  errorSmoke(ctx, ...smoke, t);
}
