// The seasons (PARK.md: Seasons): the park's grass, greenery, sky and air through the year.
// (Moved out of themes/park.js as it was: see its head for the whole park.)
import { hash2 } from '../../../draw.js';
import { BASE } from './buildings.js';
import { S } from './sprites.js';
import { wall } from './items.js';
import { RAIN, drawRain, setWeather } from './rain.js';
import { setDaylight } from './night.js';
import { THEME_GROUND } from './console.js';
import { PALETTE } from './palette.js';

// ---------- the seasons (PARK.md: Seasons): the park's grass, greenery, sky and air through the year ----------
//
// Spring (March to May), summer, autumn (September to November) and winter (December to February), by the calendar,
// or one season always (Options: Season; ?season= in the address). Nothing's rendered for it: the ground, the map's
// rim and the sky take the season's colours (the palette's swap: palette.js), the trees, bushes, hedges and lawns are
// recoloured from their summer strips (seasonal; what's drawn paints the swap's colours instead), and snow, leaves or
// petals drift down over it all (drawWeather). In winter, snow lies on the rides, the halls, the stalls and the rest
// (their snow strips, drawn over them: snowOf; what's drawn wears Field guide's caps), and from December to Twelfth
// Night a Christmas tree stands in the square's fountain (yuleOn).

const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
let SEASON_PREF = 'calendar'; // (Options: Season)
let SNOW_FALLS = true; // (Options: In winter)
let SEASON = 'summer'; // the season now, as the frame being drawn has it (backdropKey)
let SERVED = null; // the season the world was last given the ground's colours in (the ground getter)
let LAID = { gen: -1, season: null }; // and the one its ground's laid in now, by its laying (groundGen)
const FORCED_SEASON = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('season') : null;

/** The season on date now: the one chosen, or the calendar's (the northern year's: winter from December through February). */
function seasonOn(now = new Date(), pref = SEASON_PREF) {
  const pick = SEASONS.includes(FORCED_SEASON) ? FORCED_SEASON : pref;
  if (SEASONS.includes(pick)) return pick;
  return SEASONS[Math.floor(((now.getMonth() + 10) % 12) / 3)];
}
/** The Options' Season and In winter: { season: 'calendar' or one of SEASONS, snow: 'falling' or 'still' }. */
function setSeason(o = {}) {
  if (['day', 'dry', 'rain'].includes(o.weather)) setWeather(o.weather);
  if (['clock', 'day'].includes(o.daylight)) setDaylight(o.daylight);
  if (o.season === 'calendar' || SEASONS.includes(o.season)) SEASON_PREF = o.season;
  if (o.snow === 'falling' || o.snow === 'still') SNOW_FALLS = o.snow === 'falling';
  SEASON = seasonOn();
}
/**
 * Whether the square's fountain has its Christmas tree on date now: in winter, from the first of December to Twelfth
 * Night (the sixth of January) by the calendar, or all winter when winter's chosen (Options, ?season=), for a look.
 */
function yuleOn(now = new Date()) {
  if (seasonOn(now) !== 'winter') return false;
  if (SEASONS.includes(FORCED_SEASON) || SEASONS.includes(SEASON_PREF)) return true;
  return now.getMonth() === 11 || (now.getMonth() === 0 && now.getDate() <= 6);
}
/**
 * Subject s's snow strip (where snow lies on it: the Blender render's snow pass), or null while it's coming or if it
 * has none. Asked for the first time it's wanted, so a park that never sees winter never loads them.
 */
function snowOf(s) {
  if (!S.meta?.[s]?.snow) return null;
  let img = S.snow.get(s);
  if (img === undefined) {
    img = new Image();
    img.onerror = () => S.snow.set(s, null);
    img.src = `${BASE}${s}-snow.png`;
    S.snow.set(s, img);
  }
  return img && img.complete && img.naturalWidth ? img : null;
}

// the ground's grass and yards in each season (and in winter the paths, swept but pale), the sky (top, bottom) and
// the rim's turf: the palette's (palette.js)
const SEASON_GROUND = Object.fromEntries(Object.entries(PALETTE.swap).map(([k, v]) => [k, v.ground]));
const SKIES = PALETTE.sky.day;
const RIMS = Object.fromEntries(Object.entries(PALETTE.swap).map(([k, v]) => [k, v.rim]));
const LEAVES = ['#d9772b', '#e0a32e', '#b8452a', '#c98a2e'];
const PETALS = ['#f6c6d6', '#fbe3ea', '#f3b3c8'];
/** The park's ground in season: THEME_GROUND, with the season's colours over it. */
const groundIn = (season = SEASON) => ({ ...THEME_GROUND, ...SEASON_GROUND[season] });

/** (r, g, b) 0-255 as [hue 0-360, saturation 0-1, value 0-1], and back (whole numbers). */
function hsv(r, g, b) {
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  const h = !d ? 0 : max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(h * 60 + 360) % 360, max ? d / max : 0, max / 255];
}
function rgb(h, s, v) {
  h = ((h % 360) + 360) % 360;
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [r, g, b].map((u) => Math.round((u + v - c) * 255));
}

/**
 * A pixel of greenery in season, or null to leave it (not green, or nothing changes then). mode: 'leaf' (an oak's
 * crown: gold and red in autumn, snow on it in winter, bare twigs under; blossom in spring), 'shrub' (a bush: as a
 * leaf, but green under the snow), 'needle' (a pine, a clipped hedge: snow on top in winter, else as it is), 'grass'
 * (a lawn: yellowing in autumn, snowed over in winter). top: nothing above it (where snow lies); noise: 0-1, the same
 * over a few pixels, so the colours come in clumps.
 */
function seasonPixel(mode, season, r, g, b, top, noise) {
  const [h, s, v] = hsv(r, g, b);
  if (!(h >= 60 && h <= 170 && s > 0.15 && v > 0.08)) return null;
  const snow = (k = 0.8) => rgb(205, 0.07, Math.min(1, k + 0.22 * v));
  if (season === 'winter') {
    if (mode === 'grass') return rgb(205, 0.05, Math.min(1, 0.74 + 0.25 * v));
    if (mode === 'leaf') return v > 0.42 || top ? snow() : rgb(25, 0.22, v * 0.85);
    return v > 0.5 || top ? snow() : null;
  }
  if (season === 'autumn') {
    if (mode === 'leaf' || mode === 'shrub') return rgb([14, 24, 34, 44][Math.floor(noise * 4)], Math.min(1, Math.max(s, 0.55) * 1.1), Math.min(1, v * 1.1));
    if (mode === 'grass') return rgb(h + (62 - h) * 0.6, s * 0.85, v);
    return null;
  }
  if (season === 'spring') {
    if ((mode === 'leaf' || mode === 'shrub') && noise < 0.32) return rgb(338, 0.42, Math.min(1, 0.6 + 0.45 * v)); // blossom
    if (mode !== 'needle') return rgb(h - 8, s, Math.min(1, v * 1.06)); // (fresh)
  }
  return null;
}

// what's greenery in each subject's strip (by its frame, where they differ), and how it takes the seasons
const FOLIAGE = { tree: { oak: 'leaf', pine: 'needle' }, bush: 'shrub', hedge: 'needle', maze: 'needle', garden: 'grass', picnic: 'grass' };
/** Subject s's strip in the season (its greenery recoloured: seasonPixel), made once and kept; null: as it is. */
function seasonal(s) {
  if (SEASON === 'summer' || !FOLIAGE[s]) return null;
  const key = `${s}|${SEASON}`;
  if (S.seasonal.has(key)) return S.seasonal.get(key);
  let out = null;
  try {
    const img = S.base[s];
    const m = S.meta[s];
    out = document.createElement('canvas');
    out.width = img.width;
    out.height = img.height;
    const g = out.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0);
    const data = g.getImageData(0, 0, out.width, out.height);
    const px = data.data;
    const row = out.width * 4;
    m.frames.forEach((name, f) => {
      const mode = typeof FOLIAGE[s] === 'string' ? FOLIAGE[s] : FOLIAGE[s][name];
      if (!mode) return;
      for (let y = 0; y < m.h; y++) {
        for (let x = f * m.w; x < (f + 1) * m.w; x++) {
          const i = y * row + x * 4;
          if (px[i + 3] < 8) continue;
          const top = y === 0 || px[i + 3 - row] < 8;
          const c = seasonPixel(mode, SEASON, px[i], px[i + 1], px[i + 2], top, hash2(Math.floor((x - f * m.w) / 3) + f * 97, Math.floor(y / 3)));
          if (c) [px[i], px[i + 1], px[i + 2]] = c;
        }
      }
    });
    g.putImageData(data, 0, 0);
  } catch { out = null; } // (no canvas to read back: as it is)
  S.seasonal.set(key, out);
  return out;
}

/**
 * The season's weather, over the park: snow falling in winter (unless Options say it lies, none falls), leaves
 * drifting down in autumn, petals in spring. On the screen, a tile of them repeated across it, moving with the map.
 */
function drawWeather(ctx) {
  if (RAIN > 0.01) return drawRain(ctx); // (no leaves nor petals drifting in the rain)
  const kind = SEASON === 'winter' ? (SNOW_FALLS ? 'snow' : null) : SEASON === 'autumn' ? 'leaves' : SEASON === 'spring' ? 'petals' : null;
  if (!kind) return;
  const m = ctx.getTransform();
  const W = ctx.canvas.width;
  const H = ctx.canvas.height;
  const dpr = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
  const P = Math.round(520 * dpr);
  const t = wall() / 1000;
  const [n, fall, sway] = { snow: [26, 38, 14], leaves: [3, 24, 30], petals: [4, 16, 24] }[kind];
  const ox = ((m.e % P) + P) % P;
  const oy = ((m.f % P) + P) % P;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const [r1, r2, r3] = [hash2(i, 7), hash2(i, 13), hash2(i, 29)];
    const fx = ((((r1 * P + Math.sin(t * (0.5 + r2) + i) * sway * dpr + t * 6 * dpr) % P) + P) % P);
    const fy = (((r2 * P + t * fall * dpr * (0.7 + 0.6 * r3)) % P) + P) % P;
    const flutter = Math.abs(Math.sin(t * 2.2 + i * 1.7)); // (a leaf or a petal turning as it falls)
    const [w, h] = kind === 'snow' ? [(1.4 + r3 * 1.4) * dpr, (1.4 + r3 * 1.4) * dpr] : [(1 + 3 * flutter) * dpr, 2.2 * dpr];
    if (kind !== 'snow') ctx.fillStyle = (kind === 'leaves' ? LEAVES : PETALS)[i % (kind === 'leaves' ? LEAVES.length : PETALS.length)];
    for (let x = fx + ox - P; x < W + 8; x += P) {
      for (let y = fy + oy - P; y < H + 8; y += P) {
        if (x < -8 || y < -8) continue;
        if (kind === 'snow') ctx.rect(x, y, w, h);
        else ctx.fillRect(x, y, w, h);
      }
    }
  }
  if (kind === 'snow') { ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fill(); }
  ctx.restore();
}

// (set from the other modules: what's imported can't be assigned to)
const setSeasonNow = (v) => (SEASON = v);
const setServed = (v) => (SERVED = v);
const setLaid = (v) => (LAID = v);

export { SEASONS, SEASON, SERVED, LAID, seasonOn, setSeason, yuleOn, snowOf, SKIES, RIMS, LEAVES, groundIn, hsv, rgb,
  seasonPixel, seasonal, drawWeather, setSeasonNow, setServed, setLaid };
