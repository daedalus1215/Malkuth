// The time of day: the city by the local hour (?hour=21 in the address tries one), how dark it is and its sky. What
// stands under it is dimmed toward the night's blue by Field guide's dim(), which update() tells how dark it is and
// in what tint (the city's own: no dusk tint, and no snow).
import { rgb, clamp, ellipse } from '../../../draw.js';
import { setDarkness, setTint, dim } from '../../../fieldguide/dim.js';
import { setSnow } from '../../../fieldguide/snow.js';
import { hourNow, darkAt, update as flowUpdate, useLook, lookNow, darkNow, hourOf, mix, skyAt as flowSky } from '../../../townflow/light.js';

// City's night look (Town flow's time of day: townflow/light.js): what the night does to a colour at its darkest (down,
// and toward blue), no dusk tint, no snow; and its sky's top, middle and horizon, by day, at the middle of dusk (or
// dawn), and at night
const NIGHT = [0.34, 0.4, 0.6];
const SKY = {
  day: ['#7dbde6', '#b8def2', '#e8f4f9'], // (pale and airy, a field guide's)
  dusk: ['#233062', '#8a5480', '#f2a160'],
  night: ['#050915', '#0c1430', '#1a2550'],
};
const LOOK = { night: NIGHT, dusk: null, snow: null, sky: SKY };
useLook(LOOK); // (City's, till a sheet's worn: then the worn one's, City's own or another's on City's hooks)
let DARK = 0; // how dark it is this frame (from the hour: everything drawn reads it)
let HOUR = 12;
/** The hour and how dark it is this frame, Field guide's dim() told too (each frame, before the backdrop: backdropKey). */
function update() {
  flowUpdate(lookNow() || LOOK);
  HOUR = hourOf();
  DARK = darkNow();
}
/** The sky's three colours at hour h. */
const skyAt = (h) => flowSky(h, (lookNow() || LOOK).sky);

// the clouds, where they hang (fractions of the screen) and how big: fair-weather ones, flat underneath
const CLOUDS = [[0.08, 0.12, 1.1], [0.33, 0.06, 0.75], [0.6, 0.14, 1.3], [0.86, 0.08, 0.85], [0.2, 0.26, 0.65], [0.74, 0.3, 0.7],
  [0.95, 0.42, 0.9], [0.04, 0.5, 0.8]];
const PUFFS = [[-1.1, 0.12, 0.55], [-0.45, -0.18, 0.8], [0.3, -0.32, 0.95], [1.05, 0.02, 0.62]];

function drawSky(ctx, W, H, t, w) {
  update();
  const [top, mid, low] = skyAt(HOUR);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, top);
  g.addColorStop(0.55, mid);
  g.addColorStop(1, low);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  if (DARK > 0.3) {
    for (const s of w.stars) {
      ctx.globalAlpha = ((DARK - 0.3) / 0.7) * (0.35 + 0.35 * Math.sin(t * 1.3 + s.p));
      ellipse(ctx, s.x * W, s.y * H * 0.75, s.r, s.r, '#dfe6ff');
    }
  }
  if (DARK < 1) {
    // each a heap of puffs on a flattened base, white over a blue-grey copy of itself set a little lower: its
    // shaded underside
    ctx.globalAlpha = 0.95 * (1 - DARK); // (gone by nightfall)
    for (const [cx, cy, s] of CLOUDS) {
      const [x, y, r] = [cx * W, cy * H, 36 * s];
      for (const [fill, dy] of [[dim('#cfe2ee', 0.9), r * 0.14], [dim('#ffffff', 0.9), 0]]) {
        ctx.fillStyle = fill;
        ctx.beginPath();
        for (const [dx, py, k] of PUFFS) {
          ctx.moveTo(x + dx * r + r * k, y + py * r + dy);
          ctx.ellipse(x + dx * r, y + py * r + dy, r * k, r * k * 0.8, 0, 0, Math.PI * 2);
        }
        ctx.moveTo(x + r * 1.45, y + r * 0.28 + dy);
        ctx.ellipse(x, y + r * 0.28 + dy, r * 1.45, r * 0.36, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.globalAlpha = 1;
}

export { DARK, HOUR, NIGHT, SKY, LOOK, hourNow, darkAt, update, mix, skyAt, drawSky };
