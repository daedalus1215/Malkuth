// The themes the map can wear. Each one supplies the canvas drawing, the chrome palette (a data-theme value
// that style.css knows), its labels and its sounds; the world and the panels only ever talk to the current one.
import park from './park.js';
import city from './city.js';
import asia from './asia.js';
import matter from './matter.js';

export const THEMES = { park, city, asia, matter };
export const DEFAULT_THEME = 'city';

/** Old theme ids still taken (kept as malkuth.theme, or ?theme=): Japan is Asia now (docs/specs/eras.md §3.1). */
export const ALIASES = { japan: 'asia' };

/** A theme's id as it is now: an old one (japan) for the theme it became; anything else as it is. */
export const themeId = (id) => ALIASES[id] || id;

export function themeById(id) {
  return THEMES[themeId(id)] || THEMES[DEFAULT_THEME];
}
