// Warcraft Town's settings as kept (docs/specs/warcraft-town.md §9.3): where each is stored, and its default. One
// place, so each slice that gives a setting its behaviour reads it the same way. The Race is page-wide; Palette,
// Castle colour, Hall and Celebration are kept per race; Tier sound and Ambience are one for all of Warcraft Town.
// Music, Unit responses, Season and In winter are the app's own keys (malkuth.music, …), shared with every theme.

const RACE = 'malkuth.wc3town.race';

/** A race's own settings: kept as malkuth.wc3town.<race>.<key>. */
const PER_RACE = {
  palette: { default: 'A', values: ['A', 'B', 'C'] }, // (§11: A Field guide Lordaeron, B the game's Lordaeron, C Silverpine)
  castleColour: { default: 'project', values: ['project', 'red', 'blue', 'teal', 'purple', 'yellow', 'orange', 'green', 'pink', 'hue'] }, // (§11.2)
  hall: { default: 'whole', values: ['whole', 'rings'] }, // (§12: the castle Whole, seeded; or Ring by ring)
  celebration: { default: 'light', values: ['light', 'fireworks'] }, // (§15.5: Level-up light, or Fireworks)
};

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
  const s = (race ? PER_RACE : SHARED)[key];
  if (!s) throw new Error(`no Warcraft Town setting ${key}`);
  const v = load(keyOf(race, key));
  return s.values.includes(v) ? v : s.default;
}
/** Keeps a setting (one not among its values: not kept). */
function keep(race, key, value) {
  const s = (race ? PER_RACE : SHARED)[key];
  if (!s?.values.includes(value)) return false;
  save(keyOf(race, key), value);
  return true;
}

export { RACE, PER_RACE, SHARED, keyOf, setting, keep, load, save };
