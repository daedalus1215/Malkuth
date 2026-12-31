// Town flow's theme (spec §2.1, §2.2): what the world wears for a sheet. The sheet hands in its data and its hooks,
// one group for each core feature; the flow puts the theme together from them, with what's the flow's own: putting
// the sheet on (wear, each time it's chosen), its words and states (City's where it doesn't say), its voices played
// by cue name, the cues taken with its Ambience's, the night laid over the map when the sheet's look has it put on
// as one multiply (light.js), a map view (views.js) put on as the night is: told to Field guide each frame and
// round each town's drawing, the town's news in its words (news.js), and, for a sheet that keeps seasons, the
// Options' Season and the season each frame (seasons.js).
import { wear, knowSheet, shownBy } from './index.js';
import { drawNight, setView, setTown } from '../fieldguide/dim.js';
import { lotOutline, tintOver } from '../fieldguide/view.js';
import { FADE, viewNow, stepView, endView, townValue, tintFor, legendOf, valueSays } from './views.js';
import { PLOT } from './power.js';
import { wordsOf, statesOf } from './words.js';
import { voicesOf, takeCues, hushed } from './sound.js';
import { ambience } from './ambience.js';
import { capLand } from './country.js';
import { setSeason, turnSeason, seasonNow } from './seasons.js';
import { newsNow } from './news.js';
import { mapKeyOf, agentSigns } from './key.js';
import { trafficSays } from './traffic.js';

// the core features (spec §2.2: every sheet redraws them, and none is ever dropped), each a group of the sheet's hooks
// flag: a group's mark on each member's building (drawFlag(ctx, e, { vs, t, color }), after its building: chat-list §2.1)
const FEATURES = ['building', 'shows', 'flag', 'area', 'headquarters', 'responders', 'build', 'pulse', 'landmarks', 'time', 'cues', 'ways', 'traffic',
  'river', 'zoning', 'country', 'rim'];

/**
 * The theme for sheet: { id, label, description, favicon, words, labels, states, harness, toolIcon, bands, ...data;
 * voices, ambience; kinds, counterparts, direct, turnColours (counterparts.js), does (does.js: what each piece does);
 * mapKey (key.js: each signal on the map, in its words); features: { [feature]: its hooks, as the world names them } }.
 * Each piece in its Build menu says what it does: the sheet's line for it, the one its card says.
 */
// Detail when zoomed out (Options): light leaves the smallest things out, zoomed out past FAR, where they're a few
// pixels each and the frame's cost is in how many things it draws; full draws everything at every zoom
const SMALL = new Set(['shrub', 'flowers']);
const FAR = 0.45;
let DETAIL = 'light';
let ZOOM = 1; // (the map's zoom, as of this frame's backdropKey: the world asks that first)

// A map view, as the world draws a frame: each town's tint worked out as it starts (the backdrop's key is asked for
// first), Field guide told the fade and, round each town's drawing, its tint; then after the light the view's put
// away, so the bubbles and names over it, and anything drawn between frames (a panel's portrait), are as ever. With
// no view on, each hook is called straight through.
const TINTED = new Map(); // (plot key → its tint this frame: tintFor's)
let IN = null; // (the tint round the drawing now: a town's, or null)
/** This frame's view, as it starts: each town's tint, and the fade told; what it adds to the backdrop's key. */
function viewFrame(w) {
  TINTED.clear();
  const v = viewNow();
  if (!v) { setView(0); return ''; }
  const now = Date.now();
  for (const p of w?.plots?.values?.() || []) { const t = tintFor(v, townValue(v, p.allEnts || p.ents, now)); if (t) TINTED.set(p.key, t); }
  setView(FADE);
  return `|view:${v}`; // (the ground's faded: laid again)
}
/** f() with town key's tint round it (and the tint round it before, after). */
function inTown(key, f) {
  const t = TINTED.get(key) || null;
  if (t === IN) return f();
  const was = IN;
  IN = t;
  setTown(t);
  try { return f(); } finally { IN = was; setTown(was); }
}
/** A hook drawing something of a town (keyOf(...its arguments): which), drawn with the town's tint round it. */
const ofTown = (f, keyOf) => f && function (...a) { return viewNow() ? inTown(keyOf(...a), () => f.apply(this, a)) : f.apply(this, a); };
/** After the light: the view put away till the next frame. */
function viewEnd() {
  setView(0);
  if (IN) { IN = null; setTown(null); }
}

function townTheme(sheet, { ambienceOn = () => true, seen = () => null } = {}) {
  knowSheet(sheet.id, { label: sheet.label, catalog: sheet.kinds || {}, counterparts: sheet.counterparts, direct: sheet.direct, turnColours: sheet.turnColours, does: sheet.does });
  const missing = FEATURES.filter((f) => !sheet.features?.[f]);
  if (missing.length) throw new Error(`sheet ${sheet.id} has no ${missing.join(', ')}`);
  const amb = ambience(sheet.ambience || [], { hushed });
  const { features, words, labels, states, voices, ambience: _a, wear: _w, keeps: _k, roster: _r, kinds: _K, counterparts: _c, direct: _d,
    turnColours: _t, does: _do, mapKey: _mk, settings: _s, ladder: _l, kindsOf: _ko, crownsOf: _co, weights: _we, era: _e, ...data } = sheet;
  const hooks = Object.assign({}, ...FEATURES.map((f) => features[f]));
  const seasonal = sheet.keeps?.seasons === true; // (Town flow's third optional feature: seasons.js)
  const light = hooks.drawLight ?? ((ctx) => drawNight(ctx)); // (the night as one multiply, then its lights; nothing for a look that dims each colour, City's)
  const plotOf = (ctx, p) => p?.key;
  const shadow = hooks.drawPlotShadow;
  return {
    ...data,
    activate: () => wear(sheet), // (chosen: Town flow puts the sheet on, every cache from the last dropped)
    copy: wordsOf(words),
    state: statesOf(states, labels),
    ...hooks,
    ...(hooks.catalog ? { catalog: () => hooks.catalog().map((c) => { const L = shownBy().doesOf({ kind: c.kind }, sheet.id); return L ? { ...c, does: L.does } : c; }) } : {}),
    drawLight(ctx, o) { light.call(this, ctx, o); viewEnd(); }, // (and a map view put away, for what's drawn over it)
    ...(hooks.backdropKey ? {
      backdropKey: (w) => {
        ZOOM = w?.cam?.z ?? 1;
        if (seasonal) turnSeason(); // (a sheet that keeps seasons: the season looked at again each frame, its ground laid again when it turns)
        const v = viewFrame(w);
        const k = seasonal ? `${hooks.backdropKey(w)}|${seasonNow()}` : hooks.backdropKey(w);
        return k == null ? k : v ? k + v : k; // (no key: a backdrop that moves this frame, view or not — Matter's glide)
      },
    } : {}),
    ...(seasonal ? { setSeason } : {}), // (the Options' Season and In winter: shown for a sheet that keeps seasons, and only then)
    // a town's own drawing (its hall, what stands on its lot, its agents' buildings), in its tint in a map view; its
    // ground (laid with the backdrop) tinted under them as its shadows go down
    ...(hooks.drawBuilding ? { drawBuilding: ofTown(hooks.drawBuilding, plotOf) } : {}),
    ...(hooks.drawStation ? { drawStation: ofTown(hooks.drawStation, (ctx, e) => e?.plotKey ?? e?.plot?.key) } : {}),
    ...(hooks.drawFlag ? { drawFlag: ofTown(hooks.drawFlag, (ctx, e) => e?.plotKey ?? e?.plot?.key) } : {}), // (it fades with its town in a map view)
    ...(shadow ? {
      drawPlotShadow: ofTown(function (ctx, p, o) {
        const t = TINTED.get(p?.key);
        if (t) tintOver(ctx, lotOutline(p.ox, p.oy, PLOT), t.tint, t.k);
        return shadow.call(this, ctx, p, o);
      }, plotOf),
    } : {}),
    ...(hooks.plotScenery ? {
      plotScenery(p, lot) {
        const items = hooks.plotScenery.call(this, p, lot);
        if (!viewNow() || !items) return items;
        return items.map((s) => (s?.draw ? { ...s, draw: (ctx, t) => inTown(p.key, () => s.draw(ctx, t)) } : s));
      },
    } : {}),
    /** The map view on (V: views.js): 'tokens', 'activity', 'trouble', or null for the normal map. */
    mapView: viewNow,
    /** The next map view (dir 1) or the one before (-1), round through the normal map: the view now on. */
    stepView,
    /** Back to the normal map: whether a view was on. */
    endView,
    /** The legend for the view on, in the sheet's words ({ view, title, steps: [{ swatch, label }] }), or null. */
    legend() { const v = viewNow(); return v ? legendOf(v, this.copy, this.state) : null; },
    /** The number behind a town's tint in the view on, for its card and hover: { title, says, swatch }, or null. */
    viewOf(plot) {
      const v = viewNow();
      if (!v || !plot) return null;
      return { title: legendOf(v, this.copy, this.state).title, ...valueSays(v, townValue(v, plot.ents), this.copy, this.state) };
    },
    ...(hooks.drawDecor ? { drawDecor: (ctx, d, t) => (DETAIL === 'light' && ZOOM < FAR && SMALL.has(d.type) ? undefined : hooks.drawDecor(ctx, d, t)) } : {}),
    /** Detail when zoomed out (Options): 'light' (the smallest things left out, zoomed out) or 'full'. */
    setDetail: (v) => { DETAIL = v === 'full' ? 'full' : 'light'; },
    /** Land (Options): the most suburbs the land has, or 'grows' (no end: as the work puts them in). */
    setLand: (v) => capLand(v === 'grows' ? Infinity : v),
    /** The map key (Shift+K: key.js): each signal on the map and what it means, in the sheet's words, by section. */
    mapKey() { return mapKeyOf(sheet.mapKey, this.state); },
    /** The showing sheet's name, for the key's title (a theme of several: Japan's Edo). */
    sheetLabel: sheet.label,
    /** An agent's card's lines about its building (ent e): its state sign now, its step on its ladder and the crane (key.js). */
    agentSigns(e) { return agentSigns(e, sheet.mapKey, hooks.growthOf?.(e) ?? { ladder: sheet.ladder, sign: true }); },
    /** The Traffic card (a car, bus or lorry clicked: traffic.js): how many, and why, in the sheet's words; null if it can't say. */
    ...(hooks.trafficNow ? { trafficCard() { return trafficSays(hooks.trafficNow(), this.copy.traffic); } } : {}),
    /** The news ticker's headline on now, in the sheet's words (news.js), or null. */
    news: (now) => newsNow(sheet, now),
    sound: voicesOf(voices),
    cues: () => { const S = seen(); return takeCues(ambienceOn() ? amb : null, S?.w ?? null, S?.ctx ?? null); }, // (what's heard on the map, Ambience placed in the world as last seen: seen(); the app plays them while the sound's on)
  };
}

export { FEATURES, townTheme };
