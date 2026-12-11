// Rain (PARK.md: Rain): some days, by the date, in showers that come and go.
// (Moved out of themes/park.js as it was: see its head for the whole park.)
import { iso, hash, hash2, clamp } from '../../../draw.js';
import { dim } from '../../../fieldguide/dim.js';
import { wall } from './items.js';
import { keyTile, pavedSet } from './walkways.js';
import { SEASON } from './seasons.js';

// ---------- rain (PARK.md: Rain) ----------
//
// Some days it rains: which, by the date (RAIN_DAYS of the season's days), so every page has the same weather. On a
// rainy day the showers come and go, in SPELL-minute spells, each wet or dry by the day and its number, easing in and
// out over a minute and a half (and running on from one wet spell into the next). Winter has its snow instead. Options
// → Weather: by the day, never, or always raining; ?weather=rain (or dry) in the address for a look. While it rains,
// the park goes grey under the cloud (overcast), rain streaks down over everything and splashes, the paths have
// puddles (laid with the ground: backdropKey), and most guests have their umbrellas up.
const RAIN_DAYS = { spring: 0.35, summer: 0.2, autumn: 0.35, winter: 0 };
const SPELL = 20;       // minutes a shower (or a dry spell between) lasts
const WET_SPELLS = 0.5; // of a rainy day's spells, how many are wet
const EASE = 1.5;       // minutes a shower takes to set in, and to stop
const FORCED_WEATHER = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('weather') : null;
let WEATHER = 'day';    // Options → Weather: 'day' (by the day), 'dry' (never), 'rain' (always)
let RAIN = 0;           // how hard it's raining now, 0 to 1: the frame's (backdropKey)
/** How hard it's raining at time t (ms), in season: 0 to 1. */
function rainAt(t, season = SEASON, weather = ['rain', 'dry'].includes(FORCED_WEATHER) ? FORCED_WEATHER : WEATHER) {
  if (season === 'winter' || weather === 'dry') return 0;
  if (weather === 'rain') return 1;
  const d = new Date(t);
  const day = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  if ((hash(`rain:${day}`) % 1000) / 1000 >= (RAIN_DAYS[season] ?? 0)) return 0;
  const mins = d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60;
  const n = Math.floor(mins / SPELL);
  const wet = (k) => k >= 0 && k < (24 * 60) / SPELL && (hash(`rain:${day}:${k}`) % 1000) / 1000 < WET_SPELLS;
  if (!wet(n)) return 0;
  const into = mins - n * SPELL;
  const rise = wet(n - 1) ? 1 : into / EASE; // (a shower setting in, unless it's been raining since the spell before)
  const fall = wet(n + 1) ? 1 : (SPELL - into) / EASE; // (and stopping, unless the next is wet too)
  return clamp(Math.min(rise, fall), 0, 1);
}

const PUDDLES = 0.3; // how hard it must rain for the paths to have puddles
/** The park grey under the rain's cloud, as hard as it's raining (multiplied over everything, before the night). */
function overcast(ctx) {
  if (RAIN <= 0.01 || typeof document === 'undefined') return;
  const c = [168, 176, 190].map((v) => Math.round(255 + (v - 255) * RAIN));
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = `rgb(${c.join(',')})`;
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.restore();
}
/**
 * Rain over everything, a tile of it repeated as the snow is (moving with the map): streaks slanting down, as many as
 * it's raining hard, and splashes where they land, each a ring that opens and fades.
 */
function drawRain(ctx) {
  const m = ctx.getTransform();
  const W = ctx.canvas.width;
  const H = ctx.canvas.height;
  const dpr = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
  const P = Math.round(360 * dpr);
  const t = wall() / 1000;
  const ox = ((m.e % P) + P) % P;
  const oy = ((m.f % P) + P) % P;
  const n = Math.round(46 * RAIN);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.strokeStyle = `rgba(206,216,236,${0.35 + 0.25 * RAIN})`;
  ctx.lineWidth = Math.max(1, dpr * 0.9);
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const [r1, r2, r3] = [hash2(i, 41), hash2(i, 43), hash2(i, 47)];
    const len = (9 + r3 * 7) * dpr;
    const fx = (((r1 * P - t * 90 * dpr) % P) + P) % P;
    const fy = (((r2 * P + t * (380 + 120 * r3) * dpr) % P) + P) % P;
    for (let x = fx + ox - P; x < W + 20; x += P) {
      for (let y = fy + oy - P; y < H + 20; y += P) {
        if (x < -20 || y < -20) continue;
        ctx.moveTo(x, y);
        ctx.lineTo(x - len * 0.24, y + len);
      }
    }
  }
  ctx.stroke();
  // the splashes: each at its spot a moment, then somewhere else
  ctx.strokeStyle = `rgba(220,228,244,${0.5 * RAIN})`;
  ctx.lineWidth = Math.max(1, dpr * 0.7);
  ctx.beginPath();
  for (let i = 0; i < Math.round(30 * RAIN); i++) {
    const cyc = t * 2.4 + hash2(i, 53);
    const k = Math.floor(cyc);
    const f = cyc - k; // (how far on: opening, then gone)
    const x = (((hash2(i * 31 + k, 59) * P) + ox) % P);
    const y = (((hash2(i * 37 + k, 61) * P) + oy) % P);
    const r = (1 + f * 3) * dpr;
    for (let X = x - P; X < W + 8; X += P) {
      for (let Y = y - P; Y < H + 8; Y += P) {
        if (X < -8 || Y < -8) continue;
        ctx.moveTo(X + r, Y);
        ctx.ellipse(X, Y, r, r * 0.45, 0, 0, Math.PI * 2);
      }
    }
  }
  ctx.stroke();
  ctx.restore();
}
/** Puddles on the paths (some squares of the paving, by where they are), laid with the ground while it's wet. */
function drawPuddles(ctx, visible) {
  ctx.save();
  for (const k of pavedSet()) {
    const [x, y] = keyTile(k);
    if (hash2(x * 3 + 1, y * 5 + 2) > 0.14) continue;
    const u = hash2(x, y * 7 + 3);
    const [px, py] = iso(x + 0.3 + u * 0.4, y + 0.3 + hash2(y, x * 11) * 0.4);
    if (!visible(px, py)) continue; // (a point on the map's picture, as the world's own ground asks)
    const w = 7 + u * 9;
    ctx.fillStyle = 'rgba(70,86,110,0.45)';
    ctx.beginPath();
    ctx.ellipse(px, py, w, w * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(200,214,236,0.35)'; // (the sky in it)
    ctx.beginPath();
    ctx.ellipse(px - w * 0.2, py - w * 0.08, w * 0.45, w * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
const BROLLIES = ['#d8453a', '#2f5fb0', '#e6b422', '#2a8a6a', '#7a3fa0', '#2b2b2b', '#e07aa0'];
/** A guest's umbrella in the rain (most have one: by who it is), held up over its head. */
function umbrella(ctx, g, x, y, dir, moving, at = null) {
  const who = hash2(Math.round(g.sp * 1e4), Math.round(g.born * 10));
  if (who > 0.8) return; // (no umbrella: it'll get wet)
  const side = at ? at.side : dir === 0 || dir === 1 ? 1 : -1;
  const bob = moving ? Math.sin(g.ph * Math.PI) * 0.6 : 0;
  // (under Field guide, at: the Figure's head and hands on the screen, people.js: held over its head, in its hand on
  // the side it faces; else where the strips have them)
  const held = at && ((at.handR[0] - at.handL[0]) * side >= 0 ? at.handR : at.handL);
  const [cx, cy] = at ? [at.head[0] + side * 1.5, at.head[1] - 2] : [x + side * 1.5, y - 28 + bob];
  const [sx, sy] = held || [x + side * 4, y - 12 + bob];
  ctx.save();
  ctx.strokeStyle = dim('#3a3a3a');
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(sx, sy); // (its stick, down to its hand)
  ctx.stroke();
  ctx.fillStyle = dim(BROLLIES[Math.floor(who * 1.25 * BROLLIES.length) % BROLLIES.length]);
  ctx.beginPath();
  ctx.ellipse(cx, cy, 8, 4.4, 0, Math.PI, 0);
  // (its edge between the ribs, scalloped)
  for (let i = 0; i < 4; i++) ctx.quadraticCurveTo(cx + 8 - (i + 0.5) * 4, cy + 1.6, cx + 8 - (i + 1) * 4, cy);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  for (const r of [-4, 0, 4]) { ctx.moveTo(cx, cy - 4.4); ctx.lineTo(cx + r, cy); }
  ctx.stroke();
  ctx.fillStyle = dim('#3a3a3a');
  ctx.fillRect(cx - 0.4, cy - 5.6, 0.8, 1.3); // (its tip)
  ctx.restore();
}

// (set from the other modules: what's imported can't be assigned to)
const setWeather = (v) => (WEATHER = v);
const setRain = (v) => (RAIN = v);

export { RAIN_DAYS, SPELL, RAIN, rainAt, PUDDLES, overcast, drawRain, drawPuddles, umbrella, setWeather, setRain };
