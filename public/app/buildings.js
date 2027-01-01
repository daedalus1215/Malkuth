// The build menu over the map, and a lot's card on the console.
// (Moved out of app.js as it was: see its head for the whole app.)
import { BUSY, getTheme } from '../world.js';
import { store, world, lotPop, buildPick } from '../app.js';
import { tildify } from './util.js';
import { lookup } from './boxes.js';
import { toast } from './panels.js';
import { pickOut, showConsole } from './chrome.js';
import { select } from './selection.js';
import { chime, answer } from './notify.js';
import { openLaunch } from './launch.js';
import { renderParkPick, pickItem, renderTickets } from './parkitems.js';
import { showLot, clearLot, demolishResting, lotStatus, terminalHere, filesHere } from './lots.js';

/** The build menu over the map (what you build that isn't a chat's: the park's, a town's), while it's open. */
function renderBuildPick() {
  if (store.parkBuild && getTheme().catalog) return renderParkPick();
  buildPick.hidden = true;
}
function placePop(x, y) {
  lotPop.hidden = false;
  const w = lotPop.offsetWidth;
  lotPop.style.left = `${Math.max(12, Math.min(x + 12, innerWidth - w - 12))}px`;
  lotPop.style.top = `${Math.min(y + 12, innerHeight - lotPop.offsetHeight - 12)}px`;
}
/**
 * A lot's hall, clicked (a theme whose console has lotCommands: the park's): the hall picked out, as a chat is, a ring
 * round it, and no chat's panel. The console shows it: how its chats are doing, its time and changes today, and what
 * you can do there (its card's Its chats picks them out, as a click on the hall does in the other themes).
 */
function selectLot(plot) {
  if (store.selected || store.group) select(null);
  setPickedLots([]);
  store.lot = plot.key;
  world.pickOutLot(plot.key);
  if (getTheme().cues) chime('hall', null, plot.key);
  showConsole();
}
/** Lets the lot picked out by its hall go. */
function pickOutLot() {
  store.lot = null;
  world.pickOutLot(null);
  showConsole();
}
/** Lots picked out by drag/shift-click (for bulk actions). */
function setPickedLots(keys) {
  const next = [...new Set((keys || []).filter((k) => world.plots.has(k)))];
  store.pickedLots = next;
  world.pickedLots = new Set(next);
  world.wake?.();
  showConsole();
}
function togglePickedLot(key) {
  const now = store.pickedLots || [];
  const has = now.includes(key);
  setPickedLots(has ? now.filter((k) => k !== key) : [...now, key]);
}
/** A lot picked out by its hall, as its console shows it (console.js's showLot). */
function lotCard(plot) {
  if (!plot) return null;
  // (its agents: not those done with, whose buildings only stand there)
  const s = lotStatus(plot.key);
  const live = s.live;
  const vs = (a) => (a.asleep ? 'asleep' : a.vs || a.state);
  const n = (f) => live.filter((a) => f(vs(a))).length;
  const working = n((x) => BUSY.has(x));
  const needs = n((x) => x === 'blocked' || x === 'done' || x === 'error');
  const asleep = n((x) => x === 'asleep');
  const info = world.lotInfo(plot.key);
  return {
    key: plot.key, name: plot.name, folder: tildify(plot.key), live: live.length,
    standing: s.standing.length, // (done with, their buildings standing — drawn or not)
    working, needs, asleep, idle: live.length - working - needs - asleep,
    todayMs: info.todayMs, changed: info.changed, cost: store.today?.costs?.[plot.key] || 0,
    lastSeen: store.lots.find((l) => l.cwd === plot.key)?.lastSeen || null, rally: !!world.rally[plot.key],
  };
}
/** A command from a lot's card (its hall picked out): its chats picked out, the map round to it, a new agent there, … */
function lotCommand(key, cmd, { at = null } = {}) {
  const plot = world.plots.get(key);
  if (!plot) return;
  const id = cmd.id;
  if (id === 'chats') { // (as a click on its hall is in the other themes: them all, the one that needs you most to the fore)
    const ids = plot.ents.filter((e) => e.gone == null && lookup(e.id)).map((e) => e.id);
    if (!ids.length) return toast('Nobody working here', true);
    const fore = pickOut(ids);
    if (fore) answer(fore);
  } else if (id === 'reveal') world.focusOnLot(key);
  else if (id === 'new') openLaunch(key);
  else if (id === 'movelot') {
    const why = world.startMovingLot(key);
    toast(why || 'Click where the lot should go: its hall, its town and its workers go with it · Esc or right-click to cancel', !!why);
  } else if (id === 'terminal') terminalHere(key);
  else if (id === 'files') filesHere(key);
  else if (id === 'rally') {
    world.startRally(key);
    toast('Click where new agents here should build · Esc or right-click to cancel');
  } else if (id === 'clear') { pickOutLot(); clearLot(key); }
  else if (id === 'demolish') demolishResting([key]); // (its rested rides: taken down, the area stays)
  else if (id === 'more') { const [x, y] = at || [innerWidth / 2, innerHeight / 2]; showLot(plot, x, y); }
  else if (id === 'close') pickOutLot();
}
/** Clicks in the build menu. (Once, as the page loads: app.js.) */
function bindBuildPick() {
  buildPick.addEventListener('click', (e) => {
    const h = e.target.closest('[data-hidden]'); // (one kept but not drawn here: taken down)
    if (h) { getTheme().removeHidden?.(h.dataset.hidden); renderTickets(); world.wake?.(); return; }
    const k = e.target.closest('[data-item]');
    if (k) return pickItem(k.dataset.item);
  });
}

export { renderBuildPick, placePop, selectLot, pickOutLot, setPickedLots, togglePickedLot, lotCard, lotCommand, bindBuildPick };
