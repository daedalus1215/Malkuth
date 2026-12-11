// The themes the map can wear. Each one supplies the canvas drawing, the chrome palette (a data-theme value
// that style.css knows), its labels and its sounds; the world and the panels only ever talk to the current one.
import park from './park.js';
import city from './city.js';
import japan from './japan.js';
import wc3town from './wc3town.js';

export const THEMES = { park, city, japan, wc3town };
export const DEFAULT_THEME = 'city';

export function themeById(id) {
  return THEMES[id] || THEMES[DEFAULT_THEME];
}
