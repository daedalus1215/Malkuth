// Warcraft Town's settings as kept (docs/specs/warcraft-town.md §9.3): where each is stored, and its default. One
// place, so each slice that gives a setting its behaviour reads it the same way. The Race is page-wide; a race's own
// settings (Human's: Palette, Castle colour, Hall and Celebration) are its sheet's, each with its default, and kept per
// race; Tier sound and Ambience are one for all of Warcraft Town. Music, Unit responses, Season and In winter are the
// app's own keys (malkuth.music, …), shared with every theme.

const RACE = 'malkuth.wc3town.race';

/** Each race's own settings, as its sheet has them (race → key → { default, values }): kept as malkuth.wc3town.<race>.<key>. */
const PER_RACE = new Map();
/** A setting's values, from its choices ([value, label], or a group of them). */
const valuesOf = (choices) => choices.flatMap((c) => (Array.isArray(c) ? [c[0]] : valuesOf(c.choices)));
/** Takes race's own settings from its sheet (settings: [{ key, default, choices }], wc3town.js raceTown). */
function raceKeys(race, settings) {
  PER_RACE.set(race, Object.fromEntries(settings.map((s) => [s.key, { default: s.default, values: valuesOf(s.choices) }])));
}
const known = (race, key) => (race ? PER_RACE.get(race)?.[key] : SHARED[key]);

/** Warcraft Town's own, one for every race: kept as malkuth.wc3town.<key>. */
const SHARED = {
  tierSound: { default: true, values: [true, false] }, // (§13: the lists' fanfare)
  ambience: { default: true, values: [true, false] }, // (§13)
};

const keyOf = (race, key) => (race ? `malkuth.wc3town.${race}.${key}` : `malkuth.wc3town.${key}`);

const load = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } };

/** A setting's value as kept: for race (a race's own), or Warcraft Town's (race null). One not kept, or not known: its default. */
function setting(race, key) {
  const s = known(race, key);
  if (!s) throw new Error(`no Warcraft Town setting ${key}`);
  const v = load(keyOf(race, key));
  return s.values.includes(v) ? v : s.default;
}
/** Keeps a setting (one not among its values: not kept). */
function keep(race, key, value) {
  const s = known(race, key);
  if (!s?.values.includes(value)) return false;
  save(keyOf(race, key), value);
  return true;
}

export { RACE, PER_RACE, SHARED, keyOf, raceKeys, setting, keep, load, save };
