// Boxes: this one and its outposts, and which box each agent is on.
// (Moved out of app.js as it was: see its head for the whole app.)
import { boxHue, boxCounts, esc } from '../panel.js';
import { store, world } from '../app.js';
import { $, save } from './util.js';
import { pushWorld } from './themes.js';
import { render, updateInsets } from './chrome.js';
import { select } from './selection.js';

const boxOf = (a) => a?.host || '';
const multiBox = () => store.outposts.length > 0;
/** This box first, then each outpost as configured, then any box an agent came from that's since left the config. */
function boxNames() {
  const names = ['', ...store.outposts.map((o) => o.name)];
  for (const a of store.agents) if (!names.includes(boxOf(a))) names.push(boxOf(a));
  return names;
}
const boxLabel = (b) => b || store.here || 'this box';
const boxState = (b) => (b ? store.outposts.find((o) => o.name === b) || { state: 'down', error: 'not in MALKUTH_OUTPOSTS any more' } : { state: 'up' });
/** The rail of boxes beside the list: its own setting now (malkuth.rail), off unless there are outposts to step through. */
const onRail = () => multiBox() && store.rail === true;
/** The box the rail has picked, or null for all of them (or no rail). */
function pickedBox() {
  if (!onRail() || store.box === 'all') return null;
  return boxNames().includes(store.box) ? store.box : null;
}
/** In the list: everything, or on the rail only the picked box's. */
const inList = (a) => pickedBox() == null || boxOf(a) === pickedBox();
/** On the map: the same, if the map follows the rail. */
const inMap = (a) => store.boxMap !== 'picked' || inList(a);
const lotBox = (l) => l.host || '';

/** The lots the map shows: every box's, or only the picked box's when the map follows the rail. */
const mapLots = () => store.lots.filter((l) => store.boxMap !== 'picked' || pickedBox() == null || lotBox(l) === pickedBox());

function pickBox(b) {
  store.box = b;
  save('malkuth.box', b);
  if (store.selected && !inList(lookup(store.selected))) select(null);
  pushWorld(true);
  world.setLots(mapLots());
  render();
  updateInsets();
  if (!world.userMoved) world.fit(true);
}

/** The rail: a button per box, with what needs you and what's working there. Only in the rail layout. */
function renderRail() {
  const rail = $('#box-rail');
  const on = onRail();
  rail.hidden = !on;
  document.body.classList.toggle('has-rail', on);
  if (!on) return;
  const btn = (b, label, glyph, agents, st) => {
    const c = boxCounts(agents);
    const down = st && st.state !== 'up';
    const tip = `${label} · ${c.total} agent${c.total === 1 ? '' : 's'}${c.needs ? ` · ${c.needs} need you` : ''}${c.working ? ` · ${c.working} working` : ''}${down ? ` · ${st.state}${st.error ? `: ${st.error}` : ''}` : ''}`;
    return `<button class="rail-box${store.box === b ? ' on' : ''}${down ? ' down' : ''}" data-box="${esc(b)}" style="--bh:${b === 'all' ? 0 : boxHue(b)}" title="${esc(tip)}" aria-label="${esc(tip)}">
        <span class="rb-glyph">${esc(glyph)}</span><span class="rb-name">${esc(label)}</span>
        ${c.needs ? `<span class="rb-needs">${c.needs}</span>` : c.working ? '<span class="rb-work"></span>' : ''}
      </button>`;
  };
  const glyph = (name) => name.replace(/[^A-Za-z0-9]/g, '').slice(0, 2).replace(/^./, (x) => x.toUpperCase()) || '?';
  rail.innerHTML = btn('all', 'All', '∗', store.agents, null)
    + boxNames().map((b) => btn(b, boxLabel(b), glyph(boxLabel(b)), store.agents.filter((a) => boxOf(a) === b), boxState(b))).join('');
}

const lookup = (id) => store.byId.get(id) || store.records.get(id) || null;

export { boxOf, multiBox, boxNames, boxLabel, boxState, onRail, pickedBox, inList, inMap, mapLots, pickBox,
  renderRail, lookup };
