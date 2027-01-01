// Themes: picking one, and what changes with it (the chrome, the music, what each theme builds).
// (Moved out of app.js as it was: see its head for the whole app.)
import { setTheme, getTheme } from '../world.js';
import { THEMES } from '../themes/index.js';
import { esc } from '../panel.js';
import { store, themeSelect, world, panel } from '../app.js';
import { $, save } from './util.js';
import { inMap, lookup } from './boxes.js';
import { render } from './chrome.js';
import { audio, unlockAudio, chime } from './notify.js';
import { musicEl, setTrack, playMusic } from './music.js';
import { renderTickets, toggleParkBuild } from './parkitems.js';
import { pickOutLot } from './buildings.js';
import { renderLegend } from './views.js';
import { fewestRested, olderRested } from './rested.js';

/** The season, for a theme that has them (the Options' Season section), and the time of day. */
const seasonPrefs = () => ({ season: store.season, snow: store.snow, daylight: store.daylight, weather: store.weather });

/** Dress everything in a theme: the world, the chrome palette (data-theme in style.css), the copy and the icon. */
function applyTheme(id, { persist = true } = {}) {
  const theme = setTheme(id);
  theme.setSeason?.(seasonPrefs());
  theme.setArt?.(store.artStyle);
  theme.setRim?.(store.rim);
  theme.setDetail?.(store.detail);
  theme.setLand?.(store.land);
  if (store.lot && !theme.console?.lotCommands) pickOutLot(); // (a hall picked out: only a theme with a card for it keeps it)
  store.theme = theme.id;
  if (persist) save('malkuth.theme', theme.id);
  document.documentElement.dataset.theme = theme.id;
  document.documentElement.dataset.family = theme.family || theme.id; // themes that share a look (Asia wears City's)
  if (theme.sheet) document.documentElement.dataset.sheet = theme.sheet; // (the worn era's sheet: city, japan.edo, asia.meiji)
  else delete document.documentElement.dataset.sheet;
  themeSelect.value = theme.id;
  $('#favicon').href = theme.favicon;
  const c = theme.copy || {};
  $('.brand').textContent = c.brand || 'Malkuth';
  $('#empty .empty-title').textContent = c.emptyTitle || 'The map is quiet';
  $('#empty .empty-body').innerHTML = c.emptyBody || '';
  $('#btn-new').textContent = c.newAgent || '+ New agent';
  if (typeof renderTickets === 'function') { if (store.parkBuild && !theme.catalog) toggleParkBuild(false); renderTickets(); }
  $('#launch h2').textContent = c.launchTitle || 'New agent';
  $('#l-go').textContent = c.launchGo || 'Start agent';
  $('#world').setAttribute('aria-label', c.canvasLabel || 'Isometric map of running agents');
  renderLegend(); // (a map view's legend, in this sheet's words; none off Town flow)
  if (typeof render === 'function' && store.byId) render();
  if (store.selected && lookup(store.selected)) panel.update(lookup(store.selected), Date.now());
  if (audio) theme.prepare?.(audio);
  const keeps = theme.keepsRested ? `kept|${theme.restedPerLot ?? 'all'}` : 'none'; // (all of them, a few a lot, or none)
  if (keptRested != null && keptRested !== keeps) pushWorld(true); // (their buildings come, or go at once)
  keptRested = keeps;
  if (typeof musicEl !== 'undefined') {
    musicEl?.pause();
    setTrack(0);
    playMusic();
  }
}
/**
 * What the map shows: the agents, the sleepers, and in a theme that builds (keepsRested: the city, the park) the
 * sessions done with, whose buildings stand — in one that keeps only a few a lot (restedPerLot: Matter), its latest few.
 * One of each session: a sleeper or one done with gives way to it live.
 */
function mapList() {
  const seen = new Set(store.agents.map((a) => a.key).filter(Boolean));
  const out = [...store.agents];
  const th = getTheme();
  const rested = th.keepsRested ? fewestRested(store.rested, th.restedPerLot, store.selected) : [];
  for (const a of [...store.sleepers, ...rested]) {
    if (a.key && seen.has(a.key)) continue;
    if (a.key) seen.add(a.key);
    out.push(a);
  }
  return out.filter(inMap);
}
const pushWorld = (drop = false) => {
  const th = getTheme();
  world.older = th.keepsRested ? olderRested(store.rested, th.restedPerLot, store.selected) : {}; // (each lot's sessions past the few it shows: lotInfo's older)
  world.setAgents(mapList(), { drop });
};
let keptRested = null; // (which of the sessions done with the theme as last dressed showed: switching, the map is told)

/** The theme picker's choices, and what changing it does; the season looked at again each minute. (Once, as the page loads: app.js.) */
function bindThemes() {
  themeSelect.innerHTML = Object.values(THEMES).filter((t) => !t.hidden || t.id === store.theme).map((t) => `<option value="${t.id}" title="${esc(t.description || '')}">${esc(t.label)}</option>`).join('');
  themeSelect.addEventListener('change', () => {
    applyTheme(themeSelect.value);
    unlockAudio();
    chime('start');
    themeSelect.blur();
  });
  // the buildings' own sounds, noticed as they're drawn (a hall grown a tier, a building come down): played as they come
  setInterval(() => {
    for (const c of getTheme().cues?.() || []) chime(c.kind, null, c.key, c);
  }, 250);
}

export { seasonPrefs, applyTheme, pushWorld, bindThemes };
