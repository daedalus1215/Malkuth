// Wiring: live data from the server, "who needs me" bookkeeping, keyboard, sound and notifications.
//
// The code is in app/, a module per part of the app (each says what it is at its head). This file keeps what
// runs as the page loads, in its order (the store, the world, the panels, each part's listeners as they're added:
// bindKeys(), bindOptions()…, the first render and the connection), and the state the modules share; a variable one
// of them sets has a setter at the foot of the module that has it, since what's imported can't be assigned to.
// malkuth-bridge:begin
import './app/util.js'; // (first, before any module reads a setting: it copies grigori's, once)
// malkuth-bridge:end
import { World, getTheme } from './world.js';
import { THEMES, DEFAULT_THEME, themeId } from './themes/index.js';
import { Console } from './console.js';
import { Panel, setRowHook, rosterOrder } from './panel.js';
import { rowHook, bindGroups, dropOnto, recordAreaSites, onAreaMoved, onAreaRearranged } from './app/groups.js';
import { $, load, save } from './app/util.js';
import { loadAgentSections, loadHistoryAxis, loadFolds } from './app/sections.js';
import { lookup } from './app/boxes.js';
import { applyTheme, bindThemes } from './app/themes.js';
import { dressLook } from './app/look.js';
import { pins, makePanelRoot, gripToResize, gripToSplit, dragToDock, flagChat, panelHooks, toast } from './app/panels.js';
import { bindNeeds } from './app/needs.js';
import { render, setGroup, picked, pickOut, updateInsets, bindChrome } from './app/chrome.js';
import { select, closePanel } from './app/selection.js';
import { hover } from './app/tooltip.js';
import { unlockAudio, chime, answer } from './app/notify.js';
import { bindMusic } from './app/music.js';
import { bindOptions, applyLayoutMode, zoomScale } from './app/options.js';
import { loadPromptDays, loadSavedOrder, bindLastPrompts } from './app/promptpop.js';
import { readAlerts } from './app/alertlog.js';
import { bindTicker } from './app/ticker.js';
import { bindLaunch } from './app/launch.js';
import { bindFolders } from './app/folders.js';
import { bindSleepers } from './app/sleepers.js';
import { bindChatMenu, onMapMenu, openForGroup, buildingWord } from './app/chatmenu.js';
import { bindKeys } from './app/keyboard.js';
import { postTowns, startBuild } from './app/town.js';
import { ticketsShown, renderTickets, toggleParkBuild, showItem } from './app/parkitems.js';
import { ticketIcon } from './app/words.js';
import { renderBuildPick, selectLot, lotCommand, bindBuildPick, setPickedLots, togglePickedLot } from './app/buildings.js';
import { showLot, bindLots, showLotsMenu } from './app/lots.js';
import { connect } from './app/live.js';

const store = {
  agents: [],
  clashes: new Set(), // pairs of agents already told about editing the same files
  byId: new Map(),
  order: [],
  selected: null,
  pickedLots: [], // lots/blocks picked out by drag box / shift-click, for bulk actions
  first: true,
  acked: load('malkuth.acked', {}), // id -> when you last looked at it
  finished: new Map(), // id -> when we saw it go from busy to idle
  prev: new Map(), // id -> previous raw state
  sound: load('malkuth.sound', true),
  music: load('malkuth.music', false),
  // the Options menu's: unit responses (a worker answering when you pick it out or give it orders), the two volumes,
  // and desktop notifications (on their own now, not only with sound)
  responses: load('malkuth.responses', true),
  items: load('malkuth.items', true), // (the park's: what you've built, shown)
  parkBuild: false, // (the park's: its build menu open)
  soundVol: load('malkuth.soundVol', 0.9),
  musicVol: load('malkuth.musicVol', 0.25),
  notify: load('malkuth.notify', true),
  daylight: load('malkuth.daylight', 'clock'), // the time of day on the map: your clock's, or always day
  look: load('malkuth.look', 'dark'), // the panels' colours, apart from the map's time of day: 'dark', 'light', or 'system' (the desktop's)
  ctrlGroups: load('malkuth.ctrlGroups', {}), // '1'..'9' -> agent ids, as the game's control groups (Ctrl+number)
  alerts: readAlerts(load('malkuth.alerts', [])), // (§10: last 8 pinged, kind + time, persisted) Space goes back through them
  drag: load('malkuth.drag', 'select'), // a left drag on the map: a box to pick agents out, or moving the map
  promptDays: loadPromptDays(),
  dayBy: load('malkuth.dayBy', 'project') === 'group' ? 'group' : 'project', // the Day tab's cut: project | group
  savedOrder: loadSavedOrder(), // the Saved tab's order: used | name | newest // the prompt history popover's day headers: on | off
  groupsOnMap: load('malkuth.groupsOnMap', 'always') === 'selected' ? 'selected' : 'always', // groups' flags on the map: always, or only the selected chat's group's
  season: load('malkuth.season', 'calendar'), // by the calendar (winter from December through February: snow on the ground, trees and rocks; the park has spring and autumn too), or one season always
  snow: load('malkuth.snow', 'falling'), // in winter: snow falling over the map, or only lying
  weather: load('malkuth.weather', 'day'), // the park's rain: some days, never, or always
  artStyle: load('malkuth.artStyle', 'fieldguide'), // (a theme that offers it, the park's) drawn in the Field guide art style, or its Blender renders
  rim: load('malkuth.rim', 'island'), // (a theme that offers it, the park's, under Field guide) its rim cut away as an island's, or plain
  detail: load('malkuth.detail', 'light'), // (a town's, City's and Japan's: zoomed out, the smallest things left out, or all of it)
  land: load('malkuth.land', 'grows'), // (a town's: its suburbs grow with the work, or stop at so many)
  news: load('malkuth.news', true), // (a town's: the news ticker along the bottom of the map, or none)
  theme: themeId(new URLSearchParams(location.search).get('theme') || load('malkuth.theme', DEFAULT_THEME)), // (an old id, japan: the theme it became, asia)
  sleepers: [], // sessions that were running when malkuth last stopped
  rested: [], // sessions done with, whose buildings stand in a theme that keeps them (the city, the park): lib/state.js rested
  records: new Map(), // id -> sleeper / history / exited record (not running)
  terminals: {}, // session key -> the terminal it ran in, still open after it ended (the server's: lib/terminals.js)
  history: [],
  groups: [], // groups of chats, the server's (lib/groups.js): [{ id, name, hue, members: [session key] }]
  lots: [],
  rtab: 'agents',
  // other boxes (outposts): the rail of them beside the list, which one it has picked, and whether the map follows it
  here: '', // this machine's name
  outposts: [], // [{ name, state, error, … }]
  box: load('malkuth.box', 'all'), // on the rail: 'all', '' (this box) or an outpost's name
  boxMap: load('malkuth.boxMap', 'picked'), // on the rail: the map shows every box, or only the picked one
};

// ---------- the two lists: one axis at a time each, folds per axis (app/sections.js), with the old keys migrated ----------

const storage = (() => { try { return localStorage; } catch { return null; } })();
const listSettings = loadAgentSections(storage);
if (listSettings.migrated) { // the old one setting (a section per box / a rail / all together) becomes the axis and the rail
  save('malkuth.sections', listSettings.axis);
  save('malkuth.rail', listSettings.rail);
}
const historySettings = loadHistoryAxis(storage);
if (historySettings.migrated) save('malkuth.historySections', historySettings.axis);
const foldSettings = loadFolds(storage); // malkuth.groupFold and malkuth.boxClosed come in as the groups and box axes
if (foldSettings.migrated) save('malkuth.folds', foldSettings.folds);
// (moved onto the new keys above: the old ones go, so nothing reads them again)
for (const k of ['malkuth.boxLayout', 'malkuth.groupFold', 'malkuth.boxClosed']) try { storage?.removeItem(k); } catch { /* private mode */ }
Object.assign(store, {
  sections: listSettings.axis, // the Agents list: groups | project | box | harness | state | none
  historySections: historySettings.axis, // History: day | project | harness | outcome | group | none
  rail: listSettings.rail, // the rail of boxes beside the list: only decides which box's chats are in it
  folds: foldSettings.folds, // { agents: { axis: { section: true } }, history: { axis: { section: true } } }
});

// ---------- boxes (this one and its outposts) ----------

// ---------- themes ----------

const themeSelect = $('#theme');
bindThemes();

const world = new World($('#world'), {
  onSelect: (id) => {
    select(id);
    answer(id);
  },
  onPlotMenu: (plot, x, y) => showLot(plot, x, y),
  onLotsMenu: (keys, x, y) => showLotsMenu(keys, x, y),
  onChatMenu: (id, x, y) => onMapMenu(id, x, y), // (a building: its chat's menu; a hall, a landmark, the ground: the lot's)
  onAreaMenu: (id, x, y) => openForGroup(id, x, y), // (an area's sign or centrepiece: its group's menu)
  onSelectPlot: (ids, plot, x, y) => {
    // a theme whose console has a card for a lot (the park's): the hall itself is picked out, and a second click on it
    // is its menu
    if (plot && getTheme().console?.lotCommands) {
      if (store.lot === plot.key && !store.selected) showLot(plot, x, y);
      else selectLot(plot);
      return;
    }
    // the lot's workers, picked out together, the one that needs you most to the fore
    const live = rosterOrder(ids.map(lookup).filter(Boolean));
    const pick = live[0];
    // an empty lot, or one whose worker you already have selected (a second click on its hall): its menu (new agent,
    // terminal, moving it)
    const again = plot && live.some((a) => a.id === store.selected);
    if (!pick || again) {
      if (plot) showLot(plot, x, y);
      return;
    }
    select(pick.id, { hall: plot?.key ?? null });
    if (live.length > 1) setGroup(live.map((a) => a.id));
    // a lot picked out by its hall: the hall answers, as the game's does when you click it (if the theme has one to say)
    if (plot && getTheme().cues) chime('hall', null, plot.key);
    else answer(pick.id);
  },
  onSelectBox: (ids, lots = []) => {
    // a drag: everyone in the box (and any lots it covers, for bulk clear), the one that needs you most to the fore
    const fore = pickOut(ids); // select() clears pickedLots, so set them after
    if (fore) answer(fore);
    setPickedLots(lots);
    if (!fore && lots.length) toast(`${lots.length} lot${lots.length === 1 ? '' : 's'} selected · right-click one for what they can be cleared of`);
  },
  onToggle: (ids) => {
    // shift-click: an agent (or a lot's) added to what's picked out, or taken out of it if they're all in it already
    const now = picked();
    const all = ids.every((id) => now.includes(id));
    const next = all ? now.filter((id) => !ids.includes(id)) : [...now, ...ids.filter((id) => !now.includes(id))];
    if (pickOut(next, store.selected) && !all) answer(ids[0]);
  },
  onTogglePlot: (key) => { togglePickedLot(key); },
  onHover: (id, x, y, plot, item) => hover(id, x, y, plot, item),
  onZoomPast: (dir, x, y) => zoomScale(dir, x, y), // (the wheel past a zoom limit: Matter's next scale, finer or coarser)
  // something you built (the park's): its own menu, never a chat; one put down
  onItem: (item, x, y) => showItem(item, x, y),
  onItemPlaced: () => { renderTickets(); renderBuildPick(); },
  // a run of something laid (a walkway, dragged across the grass): what it cost, and any squares it couldn't go on
  onItemsLaid: (ids, r, item) => {
    renderTickets();
    renderBuildPick();
    const off = (r.tiles || []).filter((t) => !t.ok && !t.paved);
    const c = getTheme().catalog().find((x) => x.kind === item.kind);
    if (r.up) return toast(`Took up ${ids.length} square${ids.length === 1 ? '' : 's'} of ${c?.title.toLowerCase() || item.kind} (+${ids.length * (c?.price || 0)} ${ticketIcon()})`);
    toast(`Laid ${ids.length} square${ids.length === 1 ? '' : 's'} of ${c?.title.toLowerCase() || item.kind} (${ids.length * (c?.price || 0)} ${ticketIcon()})${off.length ? ` · ${off.length} not: ${off[0].why}` : ''}`, ids.length < r.n);
  },
  // P, then a click on the ground: a building site placed (the worker answers), or why it can't go there
  onPlaced: (id) => chime('ack', id),
  onPlacing: () => renderBuildPick(),
  onPlaceFail: (why) => toast(why, true),
  onMoved: () => toast('Moved'),
  // the building drag (docs/specs/chat-list.md §7–§9): dropped on another chat's building, the chats grouped; on
  // any lot's ground or an area's, moved there; either with a toast and Undo
  onDropOn: (ids, target) => dropOnto(ids, target),
  onAreaSites: (group, sites) => recordAreaSites(group, sites),
  onAreaRearranged: (ids, area, was) => onAreaRearranged(ids, area, was),
  onAreaMoved: (area, slot, oldSlot) => onAreaMoved(area, slot, oldSlot),
  onMovedSet: (ids, was) => {
    const a = lookup(ids[0]);
    const said = ids.length > 1 ? `Moved ${ids.length} together` : `Moved ${a?.title || a?.name || 'its'}${a ? "'s" : ''} ${buildingWord(ids[0])}`;
    toast(said, false, () => world.putBack(was));
  },
  onRallyChange: (key, at) => postTowns({ rally: { [key]: at } }),
  onSlotChange: (key, slot) => postTowns({ slots: { [key]: slot } }), // (a lot moved: every page's map, the same)
  // a mote put into another lot or Area (Matter: world/roam.js): kept on the server, every page the same, with an Undo
  onMotes: (changes, undo, said) => {
    postTowns({ motes: changes });
    if (undo) toast(said, false, undo);
  },
  onRally: (key) => toast(`Rally point set: new agents in ${world.plots.get(key)?.name || 'this lot'} build near it`),
});
world.dragMode = store.drag;
world.setGroupsOnMap(store.groupsOnMap);

const gameConsole = new Console($('#console'), {
  panelEl: () => panel.root, // the panel the card's buttons click into (the one you're looking at)
  reveal: (id) => world.focusOn(id),
  hall: () => store.hall, // the lot whose hall was clicked, for its portrait in the arch
  lotCmd: (l, cmd, how) => lotCommand(l.key, cmd, how),
  build: (id) => startBuild(id),
  changeRide: (id, { shift } = {}) => {
    const kind = getTheme().changeRide?.(world.ents.get(id), shift ? -1 : 1);
    if (kind) toast(`Its ride is now the ${kind}`);
  },
  close: () => { if (!closePanel()) select(null); }, // chat first; again lets the map pick-out go
  pick: (id) => {
    select(id, { keepGroup: true });
    answer(id);
  },
  only: (id) => { setGroup(null); select(id); }, // double-clicked in the group: it alone, the group ended
  drop: (id) => pickOut(picked().filter((x) => x !== id), store.selected), // shift-clicked: out of the group
  minimap: (ctx, w, h, id) => world.drawMinimap(ctx, w, h, id),
  ground: (x, y) => world.tiles?.get(`${x},${y}`) || null, // (what each square of the map is: a portrait of a corner of it)
  look: (x, y, w, h, animate) => world.lookAtMinimap(x, y, w, h, animate),
  layout: () => requestAnimationFrame(() => updateInsets('none')),
});
store.pinned = load('malkuth.pinned', []); // agent ids, in pin order
// agent id → what a pinned chat keeps over a reload: its view ('tall' | 'wide'), a width you dragged it to, its title
store.pinMeta = load('malkuth.pinMeta', {});
store.pinExpand = load('malkuth.pinExpand', 'split'); // expanding beside pinned chats: 'split' (it widens, they stay beside it), or 'solo'
store.layout = load('malkuth.layout', 'row'); // more-layouts option (§5): row | map (grid/bleed later)
store.pinsRestored = false;

const panel = new Panel(makePanelRoot(), panelHooks);
panel.userW = load('malkuth.panelW', null); // a width you dragged the panel to
// where the panel stands among the pinned chats (dragged there by its header): how many come before it (null: all),
// whether it's stacked under the one before it, and its share of that column's height
const forePlace = load('malkuth.fore', {});
store.foreAt = Number.isInteger(forePlace.at) ? forePlace.at : null;
panel.stack = !!forePlace.stack;
panel.h = forePlace.h || 1;
gripToResize(panel);
gripToSplit(panel);
dragToDock(panel);

// ---------- "needs you" bookkeeping ----------

bindNeeds();

// ---------- rendering the chrome ----------
addEventListener('resize', () => updateInsets('instant'));

// ---------- selection & actions ----------

// ---------- tooltip ----------

const tip = $('#tooltip');

// ---------- sound & notifications ----------
addEventListener('pointerdown', unlockAudio, { once: true });
addEventListener('keydown', unlockAudio, { once: true });

// ---------- music ----------
bindMusic();

// ---------- options ----------
bindOptions();
bindTicker();

bindChrome();
bindLastPrompts([$('#roster-list'), $('#history-list')], render);

// ---------- launching new agents ----------

const dlg = $('#launch');
const form = $('#launch-form');
const launchPrefs = load('malkuth.launch', { harness: 'claude', openTerminal: true, models: {} });

// ---------- the folder picker: search the map's lots, running agents' folders and your project folders ----------

const dirList = $('#l-dirs');

bindFolders();

bindLaunch();
$('#btn-build').addEventListener('click', () => toggleParkBuild()); // (the park's: what you build that isn't a chat's)

// ---------- sleepers, history, resume ----------

bindSleepers();
bindGroups();
bindChatMenu();
setRowHook(rowHook);

// ---------- keyboard ----------
bindKeys();

// ---------- empty lots ----------

const lotPop = $('#lot-pop');

// ---------- the town, kept on the server (lib/towns.js), the same in every page ----------
const rideTheme = Object.values(THEMES).find((t) => t.adoptRides); // the park's: where each chat's ride was put
const itemThemes = Object.values(THEMES).filter((t) => t.adoptItems); // the park's: what you've built that isn't a chat's
// (Town flow's part of the town, whichever of its sheets is showing: the looks, the sites, the zones and what's built
// under it go through the flow, townflow/index.js, not through any one theme)
for (const t of Object.values(THEMES)) t.showItems?.(store.items);

// ---------- building where you want (B, or Build on the console's card) ----------

// ---------- your park: building what no chat stands for (the park's scenery and rides, paid for in tickets) ----------
// what you've built takes tickets in as it stands, so the count goes up between the server's word on the day's work
setInterval(() => {
  const t = getTheme();
  if (!t.catalog || t.tickets().have === ticketsShown) return;
  renderTickets();
  if (store.parkBuild) renderBuildPick(); // (what you can afford, too)
}, 20e3);

// ---------- which building goes up (while placing one, B) ----------
const buildPick = $('#build-pick');
bindBuildPick();
bindLots();

// ---------- live connection ----------

window.malkuth = { world, store, panel, pins, applyTheme, flag: (id, kind = 'done') => flagChat(lookup(id), kind), wake: () => [panel, ...pins].forEach((p) => p.wake()) }; // handy from the devtools console

applyTheme(store.theme, { persist: !new URLSearchParams(location.search).has('theme') });
dressLook(store.look);
applyLayoutMode('none');
updateInsets();
render();
connect();

// (what the modules in app/ use of what's here)
export { store, themeSelect, world, gameConsole, panel, tip, dlg, form, launchPrefs, dirList, lotPop, rideTheme,
  itemThemes, buildPick };
