// Town flow's time of day (spec §2.2): the hour by the local clock (?hour=21 in the address tries one), how dark it
// is, and the sky's colours between day, dusk and night. What the night does to a colour, the dusk's tint, the sky and
// the colour of the lights are the sheet's look (or its palette's): each frame Field guide's dim() is told how dark it
// is and in what tint. Moved from City's light.js, unchanged.
//
// How the night is put on is the look's too (nightBy): City's way, each colour dimmed as it's drawn; or, for a sheet
// whose buildings are baked by day (Warcraft Town), one multiply over the whole map after it's drawn (the theme's
// drawLight: Field guide's drawNight), the lights on top (overNight). Under the multiply the sky is drawn so that it
// comes out in its own colours, and a look with a dusk tint is warmed toward it at dusk and dawn.
import { rgb, clamp } from '../draw.js';
import { setDarkness, setTint } from '../fieldguide/dim.js';
import { setSnow } from '../fieldguide/snow.js';
import { snowIn } from './seasons.js';

const FORCED = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('hour') : null;
/** The hour now (0–24, minutes as a fraction), or the one the address asks for. */
function hourNow() {
  if (FORCED != null && FORCED !== '' && Number.isFinite(Number(FORCED))) return Number(FORCED);
  const d = new Date();
  return d.getHours() + d.getMinutes() / 60;
}

/** How dark it is at hour h: 0 by day (7 to 18), 1 at night (20:30 to 5), and between at dawn and dusk. */
function darkAt(h) {
  if (h >= 7 && h < 18) return 0;
  if (h >= 20.5 || h < 5) return 1;
  return h < 7 ? 1 - (h - 5) / 2 : (h - 18) / 2.5;
}

let DARK = 0;
let HOUR = 12;
let LOOK = null; // (the worn sheet's look: its palette's night, sky and lights)
/**
 * The worn sheet's look from now on (wear, or its palette changing): { night, dusk, snow, sky, lights, nightBy }
 * (nightBy: 'colour', City's, the default; or 'multiply').
 */
const useLook = (look) => { LOOK = look; };
/** The look worn now. */
const lookNow = () => LOOK;
/** How far toward the dusk's tint it is at hour h: 1 halfway through dusk (or dawn), 0 by day and by night. */
const duskAt = (h) => 1 - Math.abs(darkAt(h) - 0.5) * 2;
/**
 * The hour and how dark it is this frame, Field guide's dim() told too, in the sheet's look: { night (what the night
 * does to a colour at its darkest), dusk (the dusk's tint, or null), snow (or null), sky, lights, nightBy }.
 */
function update(look = LOOK) {
  HOUR = hourNow();
  DARK = darkAt(HOUR);
  setTint(look.night, look.dusk ?? null, look.nightBy);
  setDarkness(DARK, look.dusk ? duskAt(HOUR) : 0);
  setSnow(snowIn(look)); // (the look's snow, in winter, where the sheet keeps seasons: seasons.js; else none)
}
/** How dark it is this frame, and the hour (update's). */
const darkNow = () => DARK;
const hourOf = () => HOUR;

const hex = (r, g, b) => '#' + [r, g, b].map((c) => Math.round(clamp(c, 0, 255)).toString(16).padStart(2, '0')).join('');
/** a toward b by k (0–1): colours as '#rrggbb'. */
function mix(a, b, k) {
  const [A, B] = [rgb(a), rgb(b)];
  return hex(...A.map((v, i) => v + (B[i] - v) * k));
}
/** What the look's night multiplies a colour by at hour h (each channel's share kept), as Field guide's tintAt has it. */
function nightAt(h, look) {
  const d = Math.round(darkAt(h) * 32) / 32, w = look.dusk ? Math.round(duskAt(h) * 32) / 32 : 0;
  const f = look.night.map((n) => 1 - (1 - n) * d);
  return w > 0 ? f.map((v, i) => v + (look.dusk[i] - v) * w) : f;
}
/**
 * The sky's three colours (top, middle, horizon) at hour h, from the sheet's sky: { day, dusk, night }, three each.
 * Under a look whose night is one multiply, each as it's to be drawn so that, multiplied, it comes out itself (as near
 * as it can: a colour brighter than the multiply lets through comes out as bright as it can).
 */
function skyAt(h, sky) {
  const dark = darkAt(h);
  const dusk = duskAt(h); // (0 by day and by night, 1 halfway between)
  const out = [0, 1, 2].map((i) => mix(mix(sky.day[i], sky.night[i], dark), sky.dusk[i], dusk * 0.85));
  if (LOOK?.nightBy !== 'multiply' || dark === 0) return out;
  const f = nightAt(h, LOOK);
  return out.map((c) => hex(...rgb(c).map((v, i) => v / Math.max(f[i], 1e-3))));
}

export { hourNow, darkAt, duskAt, nightAt, update, useLook, lookNow, darkNow, hourOf, mix, skyAt };
