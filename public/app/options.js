// Options: the menu, and what each option sets.
// (Moved out of app.js as it was: see its head for the whole app.)
import { getTheme } from '../world.js';
import { THEMES } from '../themes/index.js';
import { store, themeSelect, world } from '../app.js';
import { $, save } from './util.js';
import { multiBox, boxNames, onRail, pickBox } from './boxes.js';
import { AGENT_AXES, HISTORY_AXES, axisOptions } from './sections.js';
import { seasonPrefs, applyTheme } from './themes.js';
import { dressLook, flipped } from './look.js';
import { updateInsets, render, setAgentAxis, setHistoryAxis } from './chrome.js';
import { unlockAudio, chime } from './notify.js';
import { loadCondense, setCondense } from './library.js';
import { hasMusic, playMusic } from './music.js';
import { showNews } from './ticker.js';
import { esc } from '../panel.js';
import { setPromptDays, setSavedOrder } from './promptpop.js';

const ERA_ARIA = "Era: which of the theme's times the town is drawn in";
const AMBIENCE_HINT = 'now and then a sound of the town: a bell, a peddler, the night watch'; // (Japan's, the first)
/**
 * A theme with a sheet for each of its times (Japan's eras): its row under Theme (Era, or what the theme calls it:
 * sheetChoice), the sheet's own section, and Ambience in Sound; else none. A choice of one says nothing, so the row
 * shows only with two or more; the section only when the sheet has settings of its own.
 */
function eraChoice() {
  const t = getTheme();
  const f = $('#options-form');
  const eras = t.eras?.() || null;
  const { legend, list } = eras ? t.eraSettings() : { legend: '', list: [] };
  $('#o-era-wrap').hidden = !eras || eras.length < 2;
  $('#o-era-sec').hidden = !eras || !list.length;
  $('#o-ambience-wrap').hidden = !t.setAmbience;
  if (t.setAmbience) f.ambience.checked = t.ambience();
  $('#o-musicorder-wrap').hidden = !t.setMusicOrder; // (Japan's Tunes: which plays when)
  if (t.setMusicOrder) f.musicOrder.value = t.musicOrder();
  $('#o-ambience-hint').textContent = `· ${t.ambienceHint || AMBIENCE_HINT}`;
  if (!eras) return;
  $('#o-era-name').textContent = t.sheetChoice?.label || 'Era';
  f.era.setAttribute('aria-label', t.sheetChoice?.aria || ERA_ARIA);
  f.era.innerHTML = eras.map((e) => `<option value="${esc(e.id)}">${esc(e.label)} · ${esc(e.hint ?? e.dates)}</option>`).join('');
  f.era.value = t.era();
  $('#o-era-legend').textContent = legend;
  const option = (s) => ([v, label]) => `<option value="${esc(v)}"${v === s.value ? ' selected' : ''}>${esc(label)}</option>`;
  const choice = (s) => (c) => (Array.isArray(c) ? option(s)(c) : `<optgroup label="${esc(c.group)}">${c.choices.map(option(s)).join('')}</optgroup>`); // (a group: { group, choices })
  $('#o-era-settings').innerHTML = list.map((s) => (s.range // (a scale: a slider, read live; double-click it for its default)
    ? `<label class="o-range" title="${esc(s.hint || s.label)} · double-click for the default">${esc(s.label)} <input type="range" data-era-setting="${esc(s.key)}" data-default="${s.default}" min="${s.range[0]}" max="${s.range[1]}" step="${s.range[2] ?? 0.1}" value="${s.value}" aria-label="${esc(s.label)}"></label>`
    : `<label class="o-range">${esc(s.label)} <select data-era-setting="${esc(s.key)}" aria-label="${esc(s.label)}">${
      s.choices.map(choice(s)).join('')}</select></label>`)).join('');
}

/** Wears era id, live (the whole sheet: the theme put on again, the world rethemed, the Options' row as it now is). */
function wearEra(era) {
  if (!getTheme().setEra?.(era)) return false;
  applyTheme(store.theme);
  world.retheme?.();
  eraChoice();
  return true;
}

/**
 * The wheel pushed past the closest zoom (dir 'in') or the farthest ('out'), at (sx, sy) on screen: for a theme whose
 * eras are a magnification (Matter's scales: zoomEras), the next era finer or coarser, if there is one, and the camera
 * eased back from the limit: in, to an everyday zoom about the point you pushed into; out, to the whole town.
 */
function zoomScale(dir, sx, sy) {
  const t = getTheme();
  if (!t.zoomEras || !t.eras) return;
  const ids = t.eras().map((e) => e.id);
  const next = ids[ids.indexOf(t.era()) + (dir === 'in' ? 1 : -1)];
  if (!next || !wearEra(next)) return;
  if (dir === 'in') world.zoomAbout(sx, sy, 1);
  else world.fit();
}

/** A town's (City's, Japan's): Detail zoomed out, Land and the News ticker; else none of them. */
function townChoice() {
  const t = getTheme();
  const f = $('#options-form');
  $('#o-detail-wrap').hidden = !t.setDetail;
  $('#o-land-wrap').hidden = !t.setLand;
  $('#o-news-wrap').hidden = !t.news;
  f.detail.value = store.detail;
  f.land.value = store.land;
  f.news.checked = store.news;
}

// The Options menu (F10, as in the game, or the menu button): what's heard, how loud, and what you're told.
function openOptions() {
  const f = $('#options-form');
  f.sound.checked = store.sound;
  f.responses.checked = store.responses;
  f.soundVol.value = store.soundVol;
  f.music.checked = store.music;
  f.musicVol.value = store.musicVol;
  f.notify.checked = store.notify;
  f.drag.value = store.drag;
  f.groupsOnMap.value = store.groupsOnMap;
  f.pinExpand.value = store.pinExpand;
  f.layout.value = store.layout || 'row';
  f.look.value = store.look;
  f.theme.innerHTML = themeSelect.innerHTML;
  f.theme.value = store.theme;
  eraChoice();
  $('#o-art-wrap').hidden = !getTheme().setArt; // a theme with an Art style (the park's)
  f.artStyle.value = store.artStyle;
  $('#o-rim-wrap').hidden = !getTheme().setRim; // a theme with a choice of rim (the park's)
  f.rim.value = store.rim;
  townChoice();
  $('#o-music-wrap').hidden = !hasMusic();
  $('#o-responses-wrap').hidden = !getTheme().prepare; // a theme whose units answer back
  $('#o-items-wrap').hidden = !getTheme().showItems; // a theme you build in
  f.items.checked = store.items;
  $('#o-season-wrap').hidden = !getTheme().setSeason; // a theme with seasons
  f.daylight.value = store.daylight;
  f.season.value = store.season;
  f.snow.value = store.snow;
  f.weather.value = store.weather;
  $('#o-boxes-wrap').hidden = !multiBox();
  f.rail.value = store.rail ? 'on' : 'off';
  f.boxMap.value = store.boxMap;
  f.sections.value = store.sections;
  f.historySections.value = store.historySections;
  f.promptDays.value = store.promptDays;
  f.savedOrder.value = store.savedOrder;
  const c = loadCondense();
  f.condenseHarness.value = c.harness;
  f.condenseModel.value = c.model;
  f.condenseRunsOn.value = c.runsOn;
  $('#options').showModal();
}
/** The panels' colours, kept and worn: from the menu, or flipped (Shift+L, a chat's ☀ / ☾). */
function setLook(v) {
  store.look = v;
  save('malkuth.look', v);
  dressLook(v);
  const f = $('#options-form');
  if (f.look) f.look.value = v; // (the menu, if it's open, says so too)
}
const flipLook = () => setLook(flipped());

/** [ and ]: the rail's previous or next box. */
function stepBox(dir) {
  if (!onRail()) return;
  const all = ['all', ...boxNames()];
  const i = Math.max(0, all.indexOf(store.box));
  pickBox(all[(i + dir + all.length) % all.length]);
}

/** The options menu: what each control sets as it changes; its Done and the button that opens it. (Once, as the page loads: app.js.) */
function bindOptions() {
  const form = $('#options-form');
  form.sections.innerHTML = axisOptions(AGENT_AXES, store.sections);
  form.historySections.innerHTML = axisOptions(HISTORY_AXES, store.historySections);
  form.addEventListener('input', (e) => {
    const f = e.currentTarget;
    const set = (k, v) => { store[k] = v; save(`malkuth.${k}`, v); };
    set('sound', f.sound.checked);
    set('responses', f.responses.checked);
    set('items', f.items.checked);
    for (const t of Object.values(THEMES)) t.showItems?.(store.items);
    world.wake?.();
    set('soundVol', Number(f.soundVol.value));
    set('music', f.music.checked);
    set('musicVol', Number(f.musicVol.value));
    set('notify', f.notify.checked);
    set('drag', f.drag.value);
    world.dragMode = store.drag;
    set('groupsOnMap', f.groupsOnMap.value);
    world.setGroupsOnMap(store.groupsOnMap);
    if (f.pinExpand.value !== store.pinExpand) { set('pinExpand', f.pinExpand.value); updateInsets('smooth'); }
    if ((f.layout.value || 'row') !== (store.layout || 'row')) { set('layout', f.layout.value || 'row'); applyLayoutMode(); }
    if (f.look.value !== store.look) setLook(f.look.value);
    set('artStyle', f.artStyle.value);
    getTheme().setArt?.(store.artStyle);
    set('rim', f.rim.value);
    getTheme().setRim?.(store.rim);
    set('detail', f.detail.value);
    getTheme().setDetail?.(store.detail);
    if (f.land.value !== store.land) {
      set('land', f.land.value);
      getTheme().setLand?.(store.land);
      world.layout?.({ refit: false }); // (the land laid again, to its new size)
    }
    if (f.news.checked !== store.news) { set('news', f.news.checked); showNews(); }
    set('daylight', f.daylight.value);
    set('season', f.season.value);
    set('snow', f.snow.value);
    set('weather', f.weather.value);
    if (f.rail.value !== (store.rail ? 'on' : 'off') || f.boxMap.value !== store.boxMap) {
      set('rail', f.rail.value === 'on');
      set('boxMap', f.boxMap.value);
      pickBox(store.box); // the list, the rail and the map, as the new settings have them
    }
    // the lists' own controls say the same as these
    if (f.sections.value !== store.sections) setAgentAxis(f.sections.value);
    if (f.historySections.value !== store.historySections) setHistoryAxis(f.historySections.value);
    setPromptDays(f.promptDays.value);
    setSavedOrder(f.savedOrder.value);
    setCondense({ harness: f.condenseHarness.value, model: f.condenseModel.value, runsOn: f.condenseRunsOn.value });
    getTheme().setSeason?.(seasonPrefs());
    world.wake?.();
    if (e.target === f.notify && store.notify && 'Notification' in window && Notification.permission === 'default') Notification.requestPermission();
    if (e.target === f.era) wearEra(f.era.value); // (another era: the whole sheet worn, live)
    if (e.target.dataset?.eraSetting && e.target.type === 'range') { // (a scale: kept, and read live — no retheme per tick)
      getTheme().setEraSetting(e.target.dataset.eraSetting, e.target.value);
      world.wake?.();
    } else if (e.target.dataset?.eraSetting) { // (one of the era's own: its words, its keep, its celebration)
      getTheme().setEraSetting(e.target.dataset.eraSetting, e.target.value);
      applyTheme(store.theme);
      world.wake?.();
    }
    if (e.target === f.ambience) getTheme().setAmbience?.(f.ambience.checked);
    if (e.target === f.musicOrder) getTheme().setMusicOrder?.(f.musicOrder.value); // (from the next tune on)
    if (e.target === f.theme && f.theme.value !== store.theme) {
      applyTheme(f.theme.value);
      unlockAudio();
      chime('start');
      $('#o-music-wrap').hidden = !hasMusic();
      $('#o-art-wrap').hidden = !getTheme().setArt;
      $('#o-rim-wrap').hidden = !getTheme().setRim;
      townChoice();
      $('#o-responses-wrap').hidden = !getTheme().prepare;
      $('#o-season-wrap').hidden = !getTheme().setSeason;
      eraChoice();
    }
    unlockAudio();
    playMusic();
    render();
  });
  $('#options-form').soundVol.addEventListener('change', () => chime('select')); // let go: so you hear how loud
  $('#o-era-settings').addEventListener('dblclick', (e) => { // (a scale double-clicked: back to its default, as A− / A+ are)
    const r = e.target.closest?.('input[type="range"][data-default]');
    if (!r) return;
    r.value = r.dataset.default;
    r.dispatchEvent(new Event('input', { bubbles: true }));
  });
  $('#o-done').addEventListener('click', () => $('#options').close());
  $('#btn-options').addEventListener('click', () => openOptions());
}

function applyLayoutMode(refit = 'smooth') {
  const layout = store.layout || 'row';
  document.body.classList.toggle('map-focus', layout === 'map');
  document.body.classList.toggle('layout-grid', layout === 'grid');
  document.body.classList.toggle('layout-bleed', layout === 'bleed');
  updateInsets(refit);
}

export { openOptions, stepBox, bindOptions, flipLook, applyLayoutMode, zoomScale, wearEra };
