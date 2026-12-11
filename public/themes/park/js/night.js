// The time of day (PARK.md: Night): the park after dark.
// (Moved out of themes/park.js as it was: see its head for the whole park.)
import { clamp } from '../../../draw.js';
import { setDarkness, darkness, warmth, setTint, tintOf, nightTint } from '../../../fieldguide/dim.js';
import { setSnow, snow, setModel } from '../../../fieldguide/snow.js';
import { BASE } from './buildings.js';
import { S } from './sprites.js';
import { wall } from './items.js';
import { fieldGuide } from './art.js';
import { PALETTE, snowIn } from './palette.js';

// ---------- the time of day: the park after dark (PARK.md: Night) ----------
//
// The park follows your clock (Options → Time of day: or always day; ?hour=22 in the
// address for a look): night from nine to five, dusk and dawn warm, an hour or two each side. The dark is one deep blue
// over everything (multiplied), and then what shines is lit again over it: the parts of a ride, a hall or a stall that
// glow of their own (their <name>-lit.png: the Blender render's lit pass, the strip's own pixels where it shines), at
// full strength with a soft halo; and pools of light on the ground round the lamps, a chat's ride (floodlit, in its
// colour while its turn runs), an open stall's counter, and a hall. The weather, the steam, the fireworks, and the
// bubbles and names, are drawn after it, so they show as they do by day.
//
// Under the Field guide art style there's no layer: everything darkens itself, by Field guide's dim() in the park's
// own tints (its palette's night blue and warm dusk), as dark as the park's clock says, a step of 16 at a time
// (frameNight, each frame). The Blender strips still drawn are darkened copies, one per step (sprites.js); the ground,
// the sky and the rim are drawn in Field guide and darken themselves (ground.js); what's lit and the pools of light go
// over them as they do over the layer. In winter, Field guide's snow is the palette's.
let DAYLIGHT = 'clock';
let DARK = { night: 0, warm: 0 }; // how dark it is (1 at night) and how warm (dusk, dawn): this frame's
const LITS = []; // what shines, this frame (sprite())
const POOLS = []; // the pools of light on the ground, this frame (pool())
const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const NIGHT_BLUE = hexRgb(PALETTE.night);
const DUSK = hexRgb(PALETTE.dusk);
// Field guide's tints: the layer's, as dim() takes them (what white looks like at the darkest, and at the warmest)
const NIGHT_TINT = tintOf(NIGHT_BLUE).map((v) => 1 - (1 - v) * PALETTE.nightReach);
const DUSK_TINT = tintOf(DUSK);
/** How far toward the dusk's tint, night dark and warm warm: as far as the layer goes (less as the night comes on). */
const warmthOf = (night, warm) => warm * PALETTE.duskReach * (1 - night * 0.6);
/** How dark it is at hour h (0 to 24, as a clock's): { night (1 from nine to five, 0 by day), warm (dusk, dawn) }. */
function nightAt(h) {
  const night = h < 5 || h >= 21 ? 1 : h < 7 ? 1 - (h - 5) / 2 : h >= 18 ? (h - 18) / 3 : 0;
  const warm = clamp(Math.max(1 - Math.abs(h - 6.3) / 1.3, 1 - Math.abs(h - 19.2) / 1.4), 0, 1);
  return { night, warm };
}
/** The hour now, as your clock has it (?hour= in the address for another). */
function hourNow() {
  const forced = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('hour') : null;
  if (forced != null && forced !== '' && Number.isFinite(Number(forced))) return Number(forced);
  const d = new Date(wall());
  return d.getHours() + d.getMinutes() / 60;
}
// the kinds of light on the ground: its colour (rgb), radius (screen pixels at 1x) and strength
const POOL = { lamp: ['255,200,120', 46, 0.5], ride: ['255,226,170', 64, 0.16], stall: ['255,214,150', 22, 0.4], work: ['255,240,200', 40, 0.4], signal: ['255,70,50', 9, 0.9] };
/** A pool of light on the ground at (x, y) after dark: a kind of POOL's, or a colour ('#rrggbb', a chat's), times k. */
function pool(ctx, x, y, kind, k = 1) {
  if (DARK.night <= 0.02 || POOLS.length >= 400 || k <= 0) return;
  POOLS.push({ ctx, m: ctx.getTransform(), x, y, kind, k });
}
/** A pool's glow, made once for each colour: a soft white-hot middle fading out, on a canvas to draw additively. */
const GLOWS = new Map();
function glowOf(rgb) {
  let c = GLOWS.get(rgb);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, `rgba(${rgb},0.85)`);
  grad.addColorStop(0.35, `rgba(${rgb},0.45)`);
  grad.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  GLOWS.set(rgb, c);
  return c;
}
const rgbOf = (hex) => { const n = parseInt(hex.slice(1), 16); return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`; };
/** A sprite's lit strip, and its halo (the same, blurred: made once), or null till it's in. */
function litOf(s) {
  if (typeof Image === 'undefined') return null; // (no page: the tests)
  let l = S.lit.get(s);
  if (l === undefined) {
    const img = new Image();
    l = { img, halo: null };
    img.onerror = () => S.lit.set(s, null);
    img.onload = () => {
      try { // (its halo: blurred once here, so a night's frames only draw it)
        const c = document.createElement('canvas');
        c.width = img.width + 8;
        c.height = img.height + 8;
        const g = c.getContext('2d');
        g.filter = 'blur(2.5px)';
        g.drawImage(img, 4, 4);
        l.halo = c;
      } catch { /* (no halo, then) */ }
    };
    img.src = `${BASE}${s}-lit.png`;
    S.lit.set(s, l);
  }
  return l && l.img.complete && l.img.naturalWidth ? l : null;
}
// ---------- under Field guide: the park darkens itself ----------

const STEPS = 16; // (how many steps the dark comes down in: what's darkened is kept for the step it's in)
let STEP = null; // this frame's step under Field guide ({ n, w }: how dark and how warm, 0 to STEPS - 1), or null
let DAYLIT = false; // (drawing in the day for now: daylit)

/**
 * The time of day for this frame (from backdropKey, before anything's drawn): how dark and warm it is by the park's
 * clock (or always day), and under Field guide, Field guide told so (its darkness, in a step of STEPS, and the park's
 * tints) and given the season's snow (season: the frame's). Under Blender renders, Field guide's dark is day: the
 * layer does the dark. Returns what the backdrop's kept picture is darkened to ('' under Blender renders).
 */
function frameNight(season) {
  DARK = DAYLIGHT === 'day' ? { night: 0, warm: 0 } : nightAt(hourNow());
  setTint(NIGHT_TINT, DUSK_TINT);
  setModel(null);
  if (!fieldGuide()) {
    STEP = null;
    setDarkness(0);
    setSnow(null);
    return '';
  }
  STEP = { n: Math.round(DARK.night * (STEPS - 1)), w: Math.round(DARK.warm * (STEPS - 1)) };
  const night = STEP.n / (STEPS - 1);
  setDarkness(night, warmthOf(night, STEP.w / (STEPS - 1)));
  setSnow(snowIn(season));
  return `${STEP.n}.${STEP.w}`;
}
/** This frame's darkness step under Field guide ('n.w'; '' by day or under Blender renders): what a bake is kept by. */
const nightStep = () => (STEP && !DAYLIT && (STEP.n || STEP.w) ? `${STEP.n}.${STEP.w}` : '');
/** What the dark does to a Blender strip now, to multiply it by ('rgb()'), or null: nothing (sprites.js). */
const darkTint = () => (nightStep() ? `rgb(${nightTint().map((v) => Math.round(clamp(v * 255, 0, 255))).join(',')})` : null);

/**
 * Runs draw in the day, whatever the hour (the console's portrait: a window that's always by day): Field guide's dark
 * and snow off while it draws, as they were after.
 */
function daylit(draw) {
  const was = { d: darkness(), w: warmth(), snow: snow(), daylit: DAYLIT };
  setDarkness(0);
  setSnow(null);
  DAYLIT = true;
  try { return draw(); } finally {
    setDarkness(was.d, was.w);
    setSnow(was.snow);
    DAYLIT = was.daylit;
  }
}

/**
 * The dark over the park (and the dusk and dawn), and what's lit in it; over everything drawn so far (drawAir). Under
 * Field guide, no dark: the park's darkened itself; what's lit and the pools of light, as under the layer.
 */
function drawNight(ctx) {
  const lits = LITS.splice(0);
  const pools = POOLS.splice(0);
  const { night, warm } = DARK; // (this frame's: frameNight)
  if ((night < 0.01 && warm < 0.01) || typeof document === 'undefined') return;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (!fieldGuide()) {
    const mix = (a, b, k) => a + (b - a) * k;
    const c = [0, 1, 2].map((i) => Math.round(mix(mix(255, NIGHT_BLUE[i], night * PALETTE.nightReach), DUSK[i], warmthOf(night, warm))));
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = `rgb(${c.join(',')})`;
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  }
  if (night < 0.05) return ctx.restore();
  // the pools of light on the ground, added to what's there
  ctx.globalCompositeOperation = 'lighter';
  for (const p of pools) {
    if (p.ctx !== ctx) continue; // (one drawn in the console's portrait)
    const [rgb, r, a] = POOL[p.kind] || [rgbOf(p.kind), POOL.ride[1], POOL.ride[2] * 1.6]; // (a chat's colour: a ride running)
    ctx.setTransform(p.m);
    ctx.globalAlpha = clamp(a * p.k * night, 0, 1);
    ctx.drawImage(glowOf(rgb), p.x - r, p.y - r / 2, 2 * r, r); // (flat on the ground: half as tall as wide)
  }
  // what shines of its own, back at full strength, and its halo
  for (const l of lits) {
    if (l.ctx !== ctx) continue;
    ctx.setTransform(l.m);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = l.a * night;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(l.lit.img, l.sx, 0, l.sw, l.sh, l.dx, l.dy, l.w, l.h);
    if (!l.lit.halo) continue;
    const k = l.w / l.sw;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = l.a * night * 0.8;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(l.lit.halo, l.sx, 0, l.sw + 8, l.sh + 8, l.dx - 4 * k, l.dy - 4 * k, l.w + 8 * k, l.h + 8 * k);
  }
  ctx.restore();
}

// (set from the other modules: what's imported can't be assigned to)
const setDaylight = (v) => (DAYLIGHT = v);
const setDark = (v) => (DARK = v);

export { DAYLIGHT, DARK, LITS, POOLS, NIGHT_TINT, DUSK_TINT, warmthOf, nightAt, hourNow, pool, litOf, STEPS, frameNight,
  nightStep, darkTint, daylit, drawNight, setDaylight, setDark };
