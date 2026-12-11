// Human's seasons in the air (§17.3): pink and white petals drifting in spring, leaves in autumn in
// Warcraft Town's own four colours (LEAVES: #c4622a, #d98a2c, #e2b244, #a8452a), and snow falling in winter
// unless the Options' In winter says it only lies (Town flow's snowFalls). Drawn over the town in the screen's pixels,
// before the night's multiply (the world's drawAir), so it darkens with everything else; nothing in summer. Each
// speck's place is worked out from the time alone, so there's nothing to keep.
import { hash2 } from '../../../draw.js';

export const LEAVES = Object.freeze(['#c4622a', '#d98a2c', '#e2b244', '#a8452a']);
export const PETALS = Object.freeze(['#f6c6d6', '#fbe3ea', '#ffffff']);
/** How many specks over a screen 1600 × 1000 (more or fewer with its size), and how fast each falls (px a second) and sways. */
export const KINDS = Object.freeze({
  spring: { n: 46, fall: 34, sway: 26, size: [2.2, 3.4], colours: PETALS },
  autumn: { n: 54, fall: 46, sway: 30, size: [2.6, 4.2], colours: LEAVES },
  winter: { n: 190, fall: 58, sway: 14, size: [1.2, 2.6], colours: ['#ffffff'] },
});

/** Whether the reader's asked for less motion (then nothing drifts: the snow still lies). */
const still = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * The specks of season at time t (seconds) on a screen w × h (device pixels, scale k: its density): [{ x, y, r, c, a }]
 * each, a its turn (a leaf's or petal's tumble). falls: whether winter's snow is falling. None in summer, nor while still.
 */
export function specksOf(season, t, w, h, { falls = true, k = 1, calm = still() } = {}) {
  const K = KINDS[season];
  if (!K || calm || (season === 'winter' && !falls)) return [];
  const n = Math.round(K.n * (w * h) / (1600 * 1000 * k * k)), out = [];
  for (let i = 0; i < n; i++) {
    const a = hash2(i, 3), b = hash2(i, 7), c = hash2(i, 11), sp = 0.7 + 0.6 * hash2(i, 13);
    const y = ((b * (h + 40) + t * K.fall * sp * k) % (h + 40)) - 20;
    const x = ((a * (w + 60) + Math.sin(t * 0.8 * sp + c * 6.28) * K.sway * k + t * K.sway * 0.4 * k) % (w + 60) + w + 60) % (w + 60) - 30;
    out.push({ x, y, r: (K.size[0] + (K.size[1] - K.size[0]) * c) * k, c: K.colours[i % K.colours.length], a: t * (1.5 + c) + i });
  }
  return out;
}

/** Draws season's specks over ctx's whole canvas (the world's drawAir: before the night's multiply). Returns how many. */
export function drawWeather(ctx, season, t, { falls = true } = {}) {
  const c = ctx.canvas, w = c?.width || 0, h = c?.height || 0;
  const k = typeof devicePixelRatio === 'number' ? devicePixelRatio : 1;
  const specks = specksOf(season, t, w, h, { falls, k });
  if (!specks.length) return 0;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  for (const s of specks) {
    ctx.fillStyle = s.c;
    ctx.globalAlpha = season === 'winter' ? 0.9 : 0.95;
    ctx.beginPath();
    if (season === 'winter') ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    else ctx.ellipse(s.x, s.y, s.r, s.r * (0.35 + 0.35 * Math.abs(Math.sin(s.a))), s.a, 0, Math.PI * 2); // (a leaf or petal tumbling)
    ctx.fill();
  }
  ctx.restore();
  return specks.length;
}
