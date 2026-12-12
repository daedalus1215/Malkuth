// Human's people on the roads in 3D (spec §6, §14.2, §18): the walkers, the drivers and the responders, as the
// figures' peasant and footman (figures.js), baked as pose frames through Warcraft Town's bake cache (bakery.js) and
// laid on the map like sprites. Their team colour is drawn on as they're drawn. Loaded the first time one's drawn
// (wc3town.js); with no WebGL, traffic-plan.js draws its flat stand-in.
import { bakery, frameStart, zoomOf, heldZoom } from './bakery.js';
import { figures } from './figures.js';
import { HUMAN } from './human-figures.js';

let F = null;

/** People ([{ kind, pose, wx, wy, facing, dist | t, off, team, z }]) drawn baked; false with no WebGL. */
export function drawFolk(ctx, folk, t = 0) {
  const b = bakery();
  if (!b) return false;
  frameStart();
  F ??= figures(b.S, b.bk, HUMAN);
  const zoom = heldZoom(zoomOf(ctx));
  for (const p of folk) F.draw(ctx, { ...p, t: p.t ?? t }, { zoom });
  return true;
}
