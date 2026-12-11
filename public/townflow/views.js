// Town flow's map views: the whole map by one measure, a key away. V steps through them, the normal map, then
// tokens, activity and trouble, and round to the normal map again (Shift+V back, Esc straight to the normal map). In a
// view everything fades toward grey and each town is tinted by its value: the tokens its agents have used (what their
// buildings' heights add up to), the time since any of them last did something, or trouble (an agent in error, or
// one waiting on you). Which view is on, each town's value and the tint it asks for are the flow's, the same under
// every sheet; each sheet only draws them, as it draws the night (Field guide's dim() and view.js), and words the
// legend in its own words. Nothing moves differently in a view, and none is kept: a page opens on the normal map.
import { viewed } from '../fieldguide/dim.js';

/** The views, in V's order after the normal map. */
const VIEWS = ['tokens', 'activity', 'trouble'];
/** How far everything fades toward grey in a view. */
const FADE = 0.8;

let VIEW = null; // (the view on: one of VIEWS, or null for the normal map)
/** The view on: 'tokens', 'activity', 'trouble', or null (the normal map). */
const viewNow = () => VIEW;
/** The next view (dir 1, V) or the one before (-1, Shift+V), round through the normal map; the view now on. */
function stepView(dir = 1) {
  const n = VIEWS.length + 1;
  const i = (((VIEWS.indexOf(VIEW) + 1 + Math.sign(dir || 1)) % n) + n) % n;
  VIEW = i ? VIEWS[i - 1] : null;
  return VIEW;
}
/** Back to the normal map (Esc); whether a view was on. */
function endView() {
  const was = VIEW != null;
  VIEW = null;
  return was;
}

// ---------- each town's value ----------

const MIN = 60e3, HOUR = 3600e3;
/** A town's agents' buildings (ents: its plot's): those that stand, not their vans. */
const standing = (ents) => (ents || []).filter((e) => e.gone == null && e.a && e.station != null);
/**
 * A town's value in view, from its plot's ents (each { a: the agent as the app has it }), as of now (ms):
 *   tokens: all its agents' tokens, the done-with ones' standing buildings too (a number);
 *   activity: how long since any of them last did something (ms; null if none ever has);
 *   trouble: { error, blocked } (how many of its agents are in each; asleep and done-with ones aren't).
 */
function townValue(view, ents, now = Date.now()) {
  const es = standing(ents);
  if (view === 'tokens') return es.reduce((n, e) => n + (Number(e.a.tokensUsed) || 0), 0);
  if (view === 'activity') {
    const last = Math.max(0, ...es.map((e) => Number(e.a.lastActivityAt || e.a.stateSince) || 0));
    return last ? Math.max(0, now - last) : null;
  }
  if (view === 'trouble') {
    const out = { error: 0, blocked: 0 };
    for (const e of es) {
      if (e.a.rested || e.a.asleep) continue;
      const vs = e.a.vs || e.a.state;
      if (vs === 'error') out.error++;
      else if (vs === 'blocked') out.blocked++;
    }
    return out;
  }
  return null;
}

// ---------- the scales: each view's steps, and the tint each asks for ----------

const rgbOf = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
// Each step: where it starts (tokens from, or activity up to so long ago), its tint and how strongly it's laid on.
// The tint's laid at the luminance of what's under it, so only its hue and strength tell steps apart: a sequential
// scale grows stronger as it goes (tokens: cool and faint to violet and strong; activity: hot orange just now, paling
// to nothing as a town goes quiet); trouble has three, red, orange and none.
const SCALES = {
  tokens: [
    { from: 0, tint: '#5fb8d6', k: 0.25, label: '0' },
    { from: 1e4, tint: '#4a8fe0', k: 0.4, label: '10k' },
    { from: 1e5, tint: '#4a62e6', k: 0.55, label: '100k' },
    { from: 5e5, tint: '#6a46e0', k: 0.7, label: '500k' },
    { from: 2e6, tint: '#8a32d6', k: 0.8, label: '2M' },
    { from: 1e7, tint: '#a61fc8', k: 0.9, label: '10M' },
  ],
  activity: [
    { upTo: MIN, tint: '#ff5a1f', k: 0.9, label: 'now' },
    { upTo: 5 * MIN, tint: '#ff7a1f', k: 0.75, label: '5 min' },
    { upTo: 15 * MIN, tint: '#ff9a2a', k: 0.6, label: '15 min' },
    { upTo: HOUR, tint: '#f0b84a', k: 0.45, label: '1 h' },
    { upTo: 4 * HOUR, tint: '#d8c88a', k: 0.3, label: '4 h' },
    { upTo: Infinity, tint: null, k: 0, label: 'quiet' },
  ],
  trouble: [
    { id: 'error', tint: '#e8302a', k: 0.85 },
    { id: 'blocked', tint: '#ff9020', k: 0.85 },
    { id: 'well', tint: null, k: 0 },
  ],
};

/** Which of view's steps value is on (an index into SCALES[view]), or -1 if it has none (no view, nothing known). */
function stepIn(view, value) {
  const s = SCALES[view];
  if (!s) return -1;
  if (value == null) return view === 'activity' ? s.length - 1 : -1; // (activity never seen: as quiet as can be)
  if (view === 'tokens') { let i = 0; while (i + 1 < s.length && value >= s[i + 1].from) i++; return i; }
  if (view === 'activity') return s.findIndex((x) => value <= x.upTo);
  if (view === 'trouble') return value.error ? 0 : value.blocked ? 1 : 2;
  return -1;
}
const TINTS = new Map(); // (each step's tint, made once: the same object every frame, so dim()'s town key holds)
/**
 * The tint a town with value asks for in view: { tint: [r, g, b], k, key } (key: which step, for whatever's kept
 * as drawn), or null for none (neutral: just the fade).
 */
function tintFor(view, value) {
  const i = stepIn(view, value);
  const st = SCALES[view]?.[i];
  if (!st?.tint || !(st.k > 0)) return null;
  const key = `${view}${i}`;
  let t = TINTS.get(key);
  if (!t) TINTS.set(key, (t = { tint: rgbOf(st.tint), k: st.k, key }));
  return t;
}

// ---------- in words: the legend, and the number behind a town's tint ----------

const SWATCH_UNDER = [150, 150, 150]; // (what a legend's swatch shows a step over: a mid grey, as a faded town is)
const hex = (c) => '#' + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
/** A step's colour as it looks laid over a faded town, for a legend's swatch ('#rrggbb'). */
const swatchOf = (st) => hex(viewed(SWATCH_UNDER, 0, st.tint ? rgbOf(st.tint) : null, st.k));
/** A token count, short: 840, 12k, 1.2M. */
function tokensShort(n) {
  if (n >= 1e6) return `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace(/\.0$/, '')}M`;
  if (n >= 1e3) return `${Math.round(n / 1e3)}k`;
  return String(Math.round(n));
}
/** A while, short: 40 s, 4 min, 2 h, 3 d. */
function agoShort(ms) {
  if (ms < MIN) return `${Math.max(1, Math.round(ms / 1e3))} s`;
  if (ms < HOUR) return `${Math.round(ms / MIN)} min`;
  if (ms < 48 * HOUR) return `${Math.round(ms / HOUR)} h`;
  return `${Math.round(ms / (24 * HOUR))} d`;
}

/**
 * The legend for view, in the sheet's words (copy: the theme's; states: its states, each { label }): { view, title,
 * steps: [{ swatch, label }] }. Its end steps say the sheet's words for them; trouble's are its states' labels.
 */
function legendOf(view, copy = {}, states = {}) {
  const s = SCALES[view];
  if (!s) return null;
  const title = copy[`view${view[0].toUpperCase()}${view.slice(1)}`] || view;
  const label = (st, i) => {
    if (view === 'trouble') return st.id === 'well' ? copy.viewWell : states[st.id]?.label || st.id;
    if (view === 'activity') return i === 0 ? copy.viewNow || st.label : i === s.length - 1 ? copy.viewQuiet || st.label : st.label;
    return st.label;
  };
  return { view, title, steps: s.map((st, i) => ({ swatch: swatchOf(st), label: label(st, i) })) };
}

/**
 * The number behind a town's tint (value, townValue's) in the sheet's words, for its card and hover: "1.2M",
 * "4 min ago", "1 Error · 2 Needs you". Its step's swatch with it: { says, swatch }.
 */
function valueSays(view, value, copy = {}, states = {}) {
  const st = SCALES[view]?.[stepIn(view, value)];
  const swatch = st ? swatchOf(st) : null;
  if (view === 'tokens') return { says: tokensShort(value || 0), swatch }; // (under its view's name: Tokens 1.2M)
  if (view === 'activity') {
    if (value == null) return { says: copy.viewQuiet || 'quiet', swatch };
    return { says: value < MIN ? copy.viewNow || 'just now' : `${agoShort(value)} ago`, swatch };
  }
  if (view === 'trouble') {
    const parts = [['error', value?.error], ['blocked', value?.blocked]].filter(([, n]) => n).map(([id, n]) => `${n} ${states[id]?.label || id}`);
    return { says: parts.length ? parts.join(' · ') : copy.viewWell || 'all well', swatch };
  }
  return null;
}

export { VIEWS, FADE, SCALES, viewNow, stepView, endView, townValue, stepIn, tintFor, legendOf, valueSays, tokensShort, agoShort };
