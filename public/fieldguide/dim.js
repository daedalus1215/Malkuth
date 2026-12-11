// Field guide's night: a colour as it looks under the sky now, as it is by day, darker and bluer at night, warmer at
// dusk; the parts that light up after dark (lit), and the glow round each (light). How dark it is, how warm, and the
// night's tints are module state: each theme works them out from its own clock and palette and sets them every frame
// (City's light.js update(), Park's night.js frameNight()), or before each bake. Nothing here knows the hour.
//
// A map view (Town flow's: views.js) reaches a colour the same way: how far everything fades toward grey, and the
// tint of the town being drawn, are module state too, set by the flow each frame and round each town's drawing, and
// dim() puts them on before the night (with the night as one multiply too, since that's laid on after). What's baked
// by day takes them as it's laid (viewState: solid/bake.js). Off (the normal map), it costs one check.
import { rgb, clamp, glow } from '../draw.js';

let DARK = 0; // how dark it is this frame, 0 (day) to 1 (night): set by the theme
let WARM = 0; // and how far toward the dusk's tint (0 none): set with it
/** Sets how dark it is now (0–1), and how warm (0–1: how far toward the dusk tint), for every dim() until the next. */
function setDarkness(d, warm = 0) {
  DARK = clamp(Number(d) || 0, 0, 1);
  WARM = clamp(Number(warm) || 0, 0, 1);
}
/** How dark it is, as last set. */
const darkness = () => DARK;
/** How warm it is (toward the dusk tint), as last set. */
const warmth = () => WARM;

const hex = (r, g, b) => '#' + [r, g, b].map((c) => Math.round(clamp(c, 0, 255)).toString(16).padStart(2, '0')).join('');

// what the night does to a colour at its darkest (each channel's share kept: down, and toward blue), and the dusk's
// at its warmest (or none). City's own till a theme sets its own.
let NIGHT = [0.34, 0.4, 0.6];
let DUSK = null;
// and how the night is put on, set with them: 'colour', each colour dimmed as it's drawn (dim(), City's way); or
// 'multiply', every colour drawn as by day and the night laid over the whole picture afterwards as one multiply
// (drawNight), so it reaches what was baked by day too (Warcraft Town's models), with the lights on top (overNight)
let BY = 'colour';
const DIMS = new Map(); // ('#rrggbb', how dark and how warm → its colour then)
/**
 * The theme's tints, each frame (or before a bake): night, what the night does to a colour at its darkest, and dusk
 * (optional), what the dusk does at its warmest, each [r, g, b] a share of each channel kept (0–1). tintOf makes one
 * from a colour. by: how the night's put on, 'colour' (the default) or 'multiply'.
 */
function setTint(night, dusk = null, by = 'colour') {
  BY = by === 'multiply' ? 'multiply' : 'colour';
  const same = (a, b) => a === b || (!!a && !!b && a.every((v, i) => v === b[i]));
  if (same(night || NIGHT, NIGHT) && same(dusk, DUSK)) return;
  NIGHT = night ? [...night] : NIGHT;
  DUSK = dusk ? [...dusk] : null;
  DIMS.clear();
}
/** How the night's put on, as last set (setTint): 'colour' or 'multiply'. */
const nightBy = () => BY;
/** The tints set now: [night, dusk] (as setTint takes them: a bake made elsewhere is given them). */
const tints = () => [NIGHT, DUSK];
/** A tint from a colour ('#rrggbb' or [r, g, b] 0–255): what white looks like under it. */
const tintOf = (c) => (typeof c === 'string' ? rgb(c) : c).map((v) => v / 255);

// ---------- a map view: the fade toward grey, and a town's tint ----------

let FADE = 0; // (how far toward grey, 0 off: setView)
let TOWN = null; // (the town being drawn's tint: { tint: [r, g, b] 0–255, k, key }, or null: setTown)
let VK = ''; // (what the view adds to a cached colour's key: '' with no view on)
const lumOf = ([r, g, b]) => 0.3 * r + 0.59 * g + 0.11 * b;
/** c ([r, g, b] 0–255) at luminance l, its hue and saturation kept (as the canvas's 'color' and 'saturation' blends do). */
function atLum(c, l) {
  const d = l - lumOf(c);
  const o = c.map((v) => v + d);
  const L = lumOf(o), n = Math.min(...o), x = Math.max(...o);
  if (n < 0) return o.map((v) => L + ((v - L) * L) / (L - n));
  if (x > 255) return o.map((v) => L + ((v - L) * (255 - L)) / (x - L));
  return o;
}
/**
 * A colour ([r, g, b] 0–255) under a map view: fade of the way toward its own grey, then k of the way toward tint
 * ([r, g, b]) at its luminance, so the town's tint never lightens or darkens it. The canvas's 'saturation' blend of a
 * grey at alpha fade, then its 'color' blend of tint at alpha k, do the same to a picture (view.js).
 */
function viewed(c, fade, tint = null, k = 0) {
  const l = lumOf(c);
  let o = fade > 0 ? c.map((v) => v + (l - v) * fade) : c;
  if (tint && k > 0) { const t = atLum(tint, lumOf(o)); o = o.map((v, i) => v + (t[i] - v) * k); }
  return o;
}
const keyOfView = () => (FADE > 0 ? `|v${FADE}${TOWN ? '|' + TOWN.key : ''}` : '');
/** How far every colour dim() gives fades toward grey from now on (0: no view, the normal map). */
function setView(fade) {
  const f = clamp(Number(fade) || 0, 0, 1);
  if (f === FADE) return;
  FADE = f;
  VK = keyOfView();
}
/** The tint of the town being drawn from now on ({ tint: [r, g, b], k, key }), or null between towns. */
function setTown(t) {
  if (t === TOWN) return;
  TOWN = t || null;
  VK = keyOfView();
}
/** What the view adds to the key of anything kept as drawn ('' with none on): a bake or a stamp keyed by how dark it is adds this too. */
const viewKey = () => VK;
/** The view as set now, for what's drawn on at draw time (a baked look: solid/bake.js): { key, fade, tint, k }, or null with none on. */
let VS = null; // (viewState's, made again when the view or the town changes)
const viewState = () => (!VK ? null : VS?.key === VK ? VS : (VS = { key: VK, fade: FADE, tint: TOWN?.tint ?? null, k: TOWN?.k ?? 0 }));

/** What the night does to a colour (each channel's share kept), d dark and w warm, under the tints set now. */
function tintAt(d, w = 0) {
  const f = NIGHT.map((n) => 1 - (1 - n) * d);
  return w > 0 && DUSK ? f.map((v, i) => v + (DUSK[i] - v) * w) : f;
}
/** What the night does to a colour now (tintAt, at the darkness and warmth set). */
const nightTint = () => tintAt(DARK, WARM);

/**
 * A colour as it looks now: as it is by day, darker and bluer at night, warmer at dusk if the theme has a dusk tint
 * (k: how far the night reaches it). '#rrggbb' gives '#rrggbb'; 'rgb()' and 'rgba()' come back as 'rgba()', their
 * alpha kept. With the night put on as one multiply (setTint), the colour as it is (a map view's still put on): the
 * multiply darkens it.
 */
function dim(c, k = 1) {
  const by = BY === 'multiply';
  if (by && !VK) return c;
  const d = by ? 0 : Math.round(DARK * k * 32) / 32;
  const w = by || !DUSK ? 0 : Math.round(WARM * k * 32) / 32;
  if (d === 0 && w === 0 && !VK) return c;
  const key = c + d + '|' + w + VK;
  let v = DIMS.get(key);
  if (!v) {
    if (DIMS.size > 4000) DIMS.clear();
    const f = tintAt(d, w);
    const seen = (x) => (VK ? viewed(x, FADE, TOWN?.tint, TOWN?.k) : x); // (a map view's, before the night)
    if (c[0] === '#') v = hex(...seen(rgb(c)).map((x, i) => x * f[i]));
    else {
      const m = c.match(/[\d.]+/g) || [0, 0, 0];
      const a = m.length > 3 ? Number(m[3]) : 1;
      v = `rgba(${seen(m.slice(0, 3).map(Number)).map((x, i) => Math.round(clamp(x * f[i], 0, 255))).join(',')},${a})`;
    }
    DIMS.set(key, v);
  }
  return v;
}

// ---------- what's lit after dark ----------

const LIT_AT = 0.3; // (how dark it must be for what's lit to show it)
/** A part that lights up, coloured c: c itself once it's dark enough and the part's on (a map view's still put on), else dim(c). */
const lit = (c, on = true) => (on && DARK >= LIT_AT ? (VK ? dim(c, 0) : c) : dim(c));

const LIGHTS = []; // the glows recorded since they were last taken (light, takeLights)
/**
 * Records a glow at point ([x, y], where the drawing is drawing), r across, in colour (a CSS colour, its brightest),
 * once it's dark enough, as strong as it's dark. A drawing (or a bake) calls it for each light that's on; whoever drew
 * it takes them (takeLights) and draws them live over what it stamped (drawLights).
 */
function light(point, r, colour) {
  if (DARK < LIT_AT || LIGHTS.length >= 2000) return;
  LIGHTS.push({ x: point[0], y: point[1], r, colour, a: DARK });
}
/** The glows recorded since last taken, taken. */
const takeLights = () => LIGHTS.splice(0);
/** Draws glows as light() recorded them onto ctx, with glow(), moved by (dx, dy) and scaled by k (a stamp's). */
function drawLights(ctx, lights, dx = 0, dy = 0, k = 1) {
  if (!lights?.length) return;
  const a = ctx.globalAlpha;
  for (const l of lights) {
    ctx.globalAlpha = a * l.a;
    glow(ctx, dx + l.x * k, dy + l.y * k, l.r * k, l.colour);
  }
  ctx.globalAlpha = a;
}

// ---------- the night as one multiply ----------

const OVER = []; // (the lights to be drawn over the night, this frame: overNight)
/**
 * Draws a light (draw(ctx): a glow, a flame, a lit window) over the night: with the night put on as one multiply and
 * any dark, kept (with ctx's transform) and drawn after it (drawNight), so the multiply never darkens it; else now.
 */
function overNight(ctx, draw) {
  if (BY !== 'multiply' || DARK === 0 || OVER.length >= 2000) { draw(ctx); return; }
  OVER.push({ m: ctx.getTransform(), draw, alpha: ctx.globalAlpha });
}
/** The colour the night multiplies by now ('#rrggbb'), in dim()'s steps; null by day. */
function nightColour() {
  const d = Math.round(DARK * 32) / 32, w = DUSK ? Math.round(WARM * 32) / 32 : 0;
  if (d === 0 && w === 0) return null;
  return hex(...tintAt(d, w).map((v) => v * 255));
}
/**
 * With the night put on as one multiply: lays it over everything drawn on ctx (the whole canvas) and then the lights
 * kept for it (overNight). Otherwise nothing (each colour was dimmed as it was drawn).
 */
function drawNight(ctx) {
  const lights = OVER.splice(0);
  if (BY !== 'multiply') return;
  const c = nightColour();
  ctx.save();
  if (c) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = c;
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.globalCompositeOperation = 'source-over';
  }
  for (const l of lights) { ctx.setTransform(l.m); ctx.globalAlpha = l.alpha; l.draw(ctx); }
  ctx.restore();
}

export { setDarkness, darkness, warmth, setTint, tints, tintOf, tintAt, nightTint, dim, LIT_AT, lit, light, takeLights,
  drawLights, nightBy, overNight, nightColour, drawNight, viewed, setView, setTown, viewKey, viewState };
