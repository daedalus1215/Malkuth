// Small helpers the app shares: settings kept in the browser (load, save), $, tildify.
// (Moved out of app.js as it was: see its head for the whole app.)

const tildify = (p) => String(p || '').replace(/^([^/:]+:)?\/(?:home|Users)\/[^/]+/, '$1~'); // an outpost's folders are `box:/home/…`

const $ = (s) => document.querySelector(s);
const load = (k, d) => {
  try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; }
};
const save = (k, v) => {
  try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ }
};

const DONE_WINDOW_MS = 45 * 60e3; // a finished agent stops shouting after this long

export { tildify, $, load, save, DONE_WINDOW_MS };
// malkuth-bridge:begin
// The bridge from grigori, Malkuth's old name: temporary, and taken out with every region marked like this one once
// every box has moved. Once per browser, as this module is read (app.js reads it first, before any module reads a
// setting): while there's no malkuth.* key yet, every grigori.* key is copied to malkuth.*, boxVillage as boxMap, but
// for the dead keys. grigori's own are left as they are.

/** The keys only Game flow and Village read (building, soldiers, workers sent and their paths, the game's towns). */
export const DEAD_KEYS = ['buildMode', 'buildModeMoved', 'hqBy', 'buildMins', 'rise', 'busy', 'spacing', 'ruins',
  'place', 'towers', 'train', 'forest', 'drawing', 'planet', 'units', 'roles', 'lotRace', 'troops', 'brally', 'orders',
  'orders-yield', 'wear', 'wear-paths', 'towns'];

/** Copies storage's grigori.* keys to malkuth.*, as above. Returns how many it copied. */
export function bridgeKeys(storage) {
  const keys = Array.from({ length: storage.length }, (_, i) => storage.key(i));
  if (keys.some((k) => k.startsWith('malkuth.'))) return 0;
  let n = 0;
  for (const k of keys) {
    if (!k.startsWith('grigori.')) continue;
    const name = k.slice('grigori.'.length);
    if (DEAD_KEYS.includes(name)) continue;
    storage.setItem(`malkuth.${name === 'boxVillage' ? 'boxMap' : name}`, storage.getItem(k));
    n++;
  }
  return n;
}
if (typeof document !== 'undefined') {
  try { bridgeKeys(localStorage); } catch { /* no storage */ }
}
// malkuth-bridge:end
