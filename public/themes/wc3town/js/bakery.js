// Warcraft Town's one bake cache (spec §18): the shared renderer's one WebGL context, and the bakery on it every
// Human model is baked through (the castle; the towers, pieces and figures as their slices come). Made the first time a
// model is drawn; null with no WebGL, so the stand-ins are drawn. Each frame's baking runs once, before that frame's
// first look: a frame clock off requestAnimationFrame, stopped when nothing's been drawn for a while (as Japan's
// modelled people do: people3d.js).
import { solids } from '../../../solid/solid.js';
import { bakery as makeBakery, stepFor, STEPS } from '../../../solid/bake.js';
import { bakedSeason } from '../../../solid/bake-math.js';
import { darkness, warmth, tintAt, nightBy, viewState } from '../../../fieldguide/dim.js';
import { snow as snowNow } from '../../../fieldguide/snow.js';
import { seasonWanted, BARE, seasonless, partsIn, keepFor } from './season.js';
import { raceWanted } from './worn.js';

export { BARE }; // (for the dev pages)

let BK = null, S = null, FAILED = false, dirty = true, ticking = false, idle = 0;

// ---------- the season in every look (§17.4) ----------
//
// The one place a season joins a look's parts: every model's keys come from bk.keys(parts) here, so each look's key
// carries the season as the bake cache keeps it (bakedSeason: winter, or none: buildings change only in winter), and a
// look baked in winter is baked with the snow on it (its colours' snow: solid.js snow()). Figures and moving parts
// (the cannon, the crystal, flames) take no snow, so they never carry it. When the season turns, only its images are
// kept (bk.season). The trees' spring and autumn are their own (country.js: a tree-only stage).

let SEASON = '', FULL = 'summer'; // (the season the cache keeps, bakedSeason's, and the season itself, as last turned)
let WORN = null; // (the race whose looks the cache holds: worn.js)
/** The season the models are drawn in (as last turned; the sheet's, season.js, before the first bake): a tree's own, country.js. */
export const seasonOf = () => (BK ? FULL : seasonWanted());

/**
 * A look's keys (the bake cache's keys(), worked out once a season) that follow the season: { p, keys } as of now, so
 * a model's look, kept by its module, needs no telling when winter comes.
 */
function seasonal(keysOf, parts) {
  if (seasonless(parts)) return keysOf(parts);
  const by = {};
  const now = () => by[SEASON] ??= keysOf(partsIn(parts, SEASON));
  return { get p() { return now().p; }, get keys() { return now().keys; } };
}
const SNOWED = new WeakMap(); // (a look's colours with the snow on them, by snow colour)
/** A look's colours as baked now: in winter, with the snow lying on it (Town flow's, in the palette's colour). */
function withSnow(colours, p) {
  const s = p?.season ? snowNow() : null;
  if (!s) return colours;
  let by = SNOWED.get(colours);
  if (!by) SNOWED.set(colours, (by = new Map()));
  let c = by.get(s);
  if (!c) by.set(s, (c = { ...colours, snow: s }));
  return c;
}
/**
 * The season looked at again (each frame's baking): if it's turned, only its images are kept (bk.season: winter's, or
 * the rest's), and of the trees' own (stageSeason), only this season's.
 */
function turn() {
  if (raceWanted() !== WORN) { WORN = raceWanted(); BK.forget(); SHOWN.clear(); } // (another race worn: none of its looks are this one's)
  const f = seasonWanted();
  if (f === FULL) return;
  FULL = f;
  SEASON = bakedSeason(f);
  BK.season(SEASON);
  BK.cache.retain(keepFor(f)); // (and of the trees', only this season's)
}

/** The renderer and its bakery, { S, bk }, made the first time they're asked for; null with no WebGL. */
export function bakery() {
  if (BK) return { S, bk: BK };
  if (FAILED) return null;
  S = solids();
  if (!S) { FAILED = true; return null; }
  S.bare?.(BARE);
  const bk = makeBakery(S, { dpr: typeof devicePixelRatio === 'number' ? devicePixelRatio : 1 });
  const { keys, look } = bk;
  BK = Object.assign(bk, {
    keys: (parts) => seasonal(keys, parts),
    look: (ctx, parts, o) => { const c = parts.keys && parts.p.season ? withSnow(o.colours || {}, parts.p) : null; return look(ctx, parts, c ? { ...o, colours: c } : o); },
  });
  FULL = seasonWanted(); SEASON = bakedSeason(FULL); WORN = raceWanted();
  BK.prepare({ B: 185 }); // (the castle's square is the biggest)
  return { S, bk: BK };
}

function tick() {
  dirty = true;
  if (++idle > 120) { ticking = false; return; }
  requestAnimationFrame(tick);
}
/** Runs this frame's baking, the first time a look's drawn in it. */
export function frameStart() {
  idle = 0;
  if (!ticking && typeof requestAnimationFrame === 'function') { ticking = true; requestAnimationFrame(tick); }
  if (dirty && BK) { dirty = false; turn(); BK.run(); }
}

/** The view's zoom, from the map's context (its transform's scale over the screen's density). */
export const zoomOf = (ctx) => (ctx.getTransform?.().a || 1) / (typeof devicePixelRatio === 'number' ? devicePixelRatio : 1);

/** Whether a look (bakery keys()) is baked at the view's step. */
export const bakedAt = (bk, k, zoom) => bk.cache.has(k.keys[STEPS.indexOf(stepFor(zoom))]);

/**
 * The night as one multiply on a look ('#rrggbb'; null by day): City's light (dim.js tintAt) in dim()'s own steps, so
 * a model baked by day darkens as every drawn colour round it does, and the night never re-bakes it (spec §11.1).
 * Null too when the night's put on as one multiply over the whole map (Town flow's, as Human wears it): that darkens
 * it with everything else.
 */
export function nightShade() {
  if (nightBy() === 'multiply') return null;
  const d = Math.round(darkness() * 32) / 32, w = Math.round(warmth() * 32) / 32;
  if (d === 0 && w === 0) return null;
  return '#' + tintAt(d, w).map((v) => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0')).join('');
}
/** Two multiplies as one ('#rrggbb' each; null: none). */
export function mulShade(a, b) {
  if (!a || !b) return a || b || null;
  const ch = (h, i) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16) / 255;
  return '#' + [0, 1, 2].map((i) => Math.round(ch(a, i) * ch(b, i) * 255).toString(16).padStart(2, '0')).join('');
}

/**
 * The zoom a model's drawn at: the view's, once it's held still a while; while a zoom's under way (however slow), the
 * one before it, so no look bakes at the zoom steps it passes (the step it has stands in, scaled), and each bakes once
 * the view has settled. One for every model: there's one view.
 */
const SETTLE_MS = 400;
let HELD = null, LAST = null, MOVED = 0;
export function heldZoom(zoom) {
  const now = performance.now();
  if (zoom !== LAST) { LAST = zoom; MOVED = now; } // (still moving: the clock starts again)
  if (HELD == null || stepFor(zoom) === stepFor(HELD) || now - MOVED >= SETTLE_MS) HELD = zoom;
  return HELD;
}

const SHOWN = new Map(); // (what each place last showed baked: its look, { keys, put, colours, mass, ... })
let SINK = null; // (a canvas a look waiting its turn is asked for on: what stands in for it is drawn there, not on the map)
const sink = () => (SINK ??= document.createElement('canvas').getContext('2d'));
/**
 * Draws look l ({ keys (bk.keys()), put, colours, frame, period, mass(): its silhouette }) on ctx at at0 (bk.look's
 * options: wx, wy, z, B, cy, zoom, shade; a map view's, if one's on) for place (a key: a block's castle, an agent's
 * tower). While a new look bakes there (a ring landed, a storey went up, its colour changed), the look it last showed
 * baked stays up, so a model seen once never drops back to its silhouette. Returns what bk.look did.
 */
export function showLook(bk, ctx, place, l, at0) {
  const view = at0.view === undefined && viewState(); // (a map view on it, as on every colour round it: Town flow's views.js)
  if (view) at0 = { ...at0, view };
  const p = SHOWN.get(place);
  if (p && p !== l && p.keys !== l.keys && !bakedAt(bk, l.keys, at0.zoom) && bakedAt(bk, p.keys, at0.zoom)) {
    bk.look(sink(), l.keys, { ...at0, put: l.put, colours: l.colours, frame: l.frame, period: l.period, mass: [] }); // (asked for, off the map)
    return bk.look(ctx, p.keys, { ...at0, put: p.put, colours: p.colours, frame: p.frame, period: p.period, mass: p.mass() });
  }
  const r = bk.look(ctx, l.keys, { ...at0, put: l.put, colours: l.colours, frame: l.frame, period: l.period, mass: l.mass() });
  if (r === 'baked') { if (SHOWN.size > 4000) SHOWN.clear(); SHOWN.set(place, l); }
  return r;
}

/** The looks baked, by key (for a dev page: what baked when). */
export const bakedKeys = () => (BK ? [...BK.cache.map.keys()] : []);

/** The bake cache's numbers (for a bench). */
export const bakeStats = () => (BK ? BK.stats() : null);
// (and for the golden images: their harness waits for the queue to empty. Only in a golden page, whose frozen clock
// (tools/golden/freeze.mjs) has set __golden before any of malkuth's code; never in the app)
if (typeof window !== 'undefined' && window.__golden) window.__wc3townBakes = bakeStats;
