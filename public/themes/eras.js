// Era themes (docs/specs/eras.md §2): a Town-flow theme worn one era at a time, each era a whole sheet. The helper keeps
// the ordered eras and the one worn (malkuth.<theme>.era; ?era= for one visit; the default unless it says), each era's
// own settings (malkuth.<theme>.<era>.<key>), the theme Town flow puts together for each era (made again when its
// settings change), and the theme the world wears: the theme's own, and for everything else the worn era's. Town flow
// never knows there are eras: it is handed one sheet at a time (ADR 0001). Adding an era is a new sheet and a line in
// its theme's list.
//
// A theme renamed keeps its old keys readable (legacy: the old id, e.g. Japan's 'japan' for Asia): a key not kept under
// the new id is read under the old one, and if it's there, kept under the new one too (the old left as it was).
import { townTheme } from '../townflow/theme.js';

const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } };
const has = (k) => { try { return localStorage.getItem(k) != null; } catch { return false; } };

/**
 * The theme's own keys (malkuth.<id>.<key>), with the old id's read for one not kept yet and moved over once.
 * @returns {{ load: (key: string, d: any) => any, save: (key: string, v: any) => void }}
 */
function keysOf(id, legacy) {
  return {
    load(key, d) {
      const k = `malkuth.${id}.${key}`;
      if (!legacy || has(k)) return load(k, d);
      const old = `malkuth.${legacy}.${key}`;
      if (!has(old)) return d;
      const v = load(old, d);
      save(k, v); // (moved over once: from now on the new key's read; the old's left for an older page)
      return v;
    },
    save: (key, v) => save(`malkuth.${id}.${key}`, v),
  };
}

/**
 * An era theme.
 * @param {object} o
 * @param {string} o.id the theme's id (picker, data-theme, its keys)
 * @param {string} o.label
 * @param {string} o.description
 * @param {string} [o.family] the light-panel rule (City's: 'city')
 * @param {Array<{ id: string, sheet: object, label?: string, hint?: string, dates?: string, favicon?: string }>} o.eras in
 *   arc order; label and dates default to the sheet's era ({ label, dates }), favicon to the sheet's; each sheet's own
 *   settings: sheet.settings
 * @param {string} o.defaultEra
 * @param {string} [o.legacy] an old theme id whose keys are still read
 * @param {(sheet: object, era: { id: string, setting: (key: string) => any }) => object} [o.dress] the sheet as worn,
 *   its settings in (default: as it is)
 * @param {{ ambienceOn?: () => boolean, seen?: () => any }} [o.town] for Town flow's townTheme
 * @param {(h: object) => object} [o.own] the theme-level extras (its sound toggles, its score), given the helper:
 *   { era(), keys: { load, save } }
 * @param {(era: string) => void} [o.register] once at load for each era, before its theme is put together
 *   (its own kinds, for the build rules)
 */
export function eraTheme({ id, label, description, family, eras, defaultEra, legacy, dress = (s) => s, town = {}, own = () => ({}), register }) {
  const ERAS = eras.map((e) => ({ ...e, label: e.label ?? e.sheet.era?.label ?? e.sheet.label, dates: e.dates ?? e.sheet.era?.dates }));
  const entry = (era) => ERAS.find((e) => e.id === era);
  const known = (era) => !!entry(era);
  const keys = keysOf(id, legacy);
  const query = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
  const named = query?.get('theme');
  const asked = !named || named === id || named === legacy ? query?.get('era') : null; // (?era= is the named theme's: City's Modern is no era of Asia's)
  const saved = keys.load('era', null);
  let ERA = known(asked) ? asked : known(saved) ? saved : defaultEra;

  /** An era's setting (its sheet's settings: key), as kept for that era, or its default. */
  function settingOf(era, key) {
    const s = (entry(era).sheet.settings || []).find((x) => x.key === key);
    if (!s) return undefined;
    const v = keys.load(`${era}.${key}`, null);
    if (s.range) { // (a scale: { range: [min, max, step], default } — a number in its range, else its default)
      const n = Number(v);
      return v != null && Number.isFinite(n) && n >= s.range[0] && n <= s.range[1] ? n : s.default;
    }
    const ok = (c) => (Array.isArray(c) ? c[0] === v : c.choices?.some(([x]) => x === v)); // (a group: { group, choices })
    return s.choices.some(ok) ? v : s.default;
  }
  const THEMES = new Map(); // (each era's theme as Town flow puts it together, made again when its settings change)
  const themeOf = (era) => {
    if (!THEMES.has(era)) THEMES.set(era, townTheme(dress(entry(era).sheet, { id: era, setting: (k) => settingOf(era, k) }), town));
    return THEMES.get(era);
  };

  for (const e of ERAS) register?.(e.id);
  for (const e of ERAS) themeOf(e.id); // (every era known to Town flow from the first: each one's looks come and go with the town)

  const OWN = {
    id,
    label,
    description,
    ...(family ? { family } : {}),
    /** The worn sheet's id (data-sheet; Town flow's). */
    get sheet() { return themeOf(ERA) && entry(ERA).sheet.id; },
    get favicon() { return entry(ERA).favicon ?? themeOf(ERA).favicon; },
    /** The built eras, in arc order: [{ id, label, dates } or { id, label, hint }]. */
    eras: () => ERAS.map((e) => ({ id: e.id, label: e.label, ...(e.dates ? { dates: e.dates } : { hint: e.hint }) })),
    era: () => ERA,
    /** Wears era id (kept; one not known: as it was). The app puts the theme on again: Town flow wears the sheet. */
    setEra(era) {
      if (!known(era)) return false;
      ERA = era;
      keys.save('era', era);
      return true;
    },
    /** The era's own settings, worded by its sheet, as kept: [{ key, label, choices, value }]; legend: its name. */
    eraSettings: () => ({ legend: entry(ERA).label, list: (entry(ERA).sheet.settings || []).map((s) => ({ ...s, value: settingOf(ERA, s.key) })) }),
    setEraSetting(key, value) {
      const s = (entry(ERA).sheet.settings || []).find((x) => x.key === key);
      keys.save(`${ERA}.${key}`, s?.range ? Number(value) : value);
      if (s?.range) return; // (a scale is read live, through its setting(), every frame: nothing to put together again)
      THEMES.delete(ERA); // (its words may have changed: put together again)
    },
  };
  // the theme's own extras: descriptors kept, so a getter that follows the worn era (City's Ambience and Tunes) stays live
  Object.defineProperties(OWN, Object.fromEntries(Object.entries(Object.getOwnPropertyDescriptors(own({ era: () => ERA, keys }))).filter(([k]) => !(k in OWN))));
  // the theme the world wears: the theme's own, and for everything else, the era's (Town flow's, from its sheet)
  return new Proxy(OWN, {
    get: (o, k) => (k in o ? Reflect.get(o, k) : themeOf(ERA)[k]),
    has: (o, k) => k in o || k in themeOf(ERA),
  });
}
