// Rendering the chrome: the top bar, the roster, the counts, the console.
// (Moved out of app.js as it was: see its head for the whole app.)
import { STATE, HARNESS, BUSY } from '../world.js';
import { renderSections, headHtml, rowHtml, historyRow, filterRows, boxHue, renderDay, renderWeek, rosterOrder, summarize, esc } from '../panel.js';
import { store, world, gameConsole, panel } from '../app.js';
import { $, save } from './util.js';
import { shortLabel } from './words.js';
import { boxNames, boxLabel, boxState, pickedBox, inList, renderRail, lookup, pickBox } from './boxes.js';
import { agentSections, historySections, layout, isFolded, toggleFold as flipFold, axisOptions, AGENT_AXES, HISTORY_AXES } from './sections.js';
import { pins, markPinnedRows, markActiveRow, markActive, togglePin, dockColumns } from './panels.js';
import { heights } from './dock.js';
import { select } from './selection.js';
import { unlockAudio, chime, answer } from './notify.js';
import { renderBanner } from './sleepers.js';
import { pickOutLot, lotCard, setPickedLots } from './buildings.js';
import { openLaunch, openLaunchOn } from './launch.js';
import { renderGroupBar, frozen, anyGroups, groupNameHtml, groupButtonsHtml, frameGroup } from './groups.js';
import { renderLayoutMode } from './layouts.js';
import { renderDrawer, bindDrawer } from './drawer.js';
import { attentionList } from './needs.js';

const NEEDS = new Set(['blocked', 'done']); // the rows a folded Agents section still shows
const WORST = { blocked: 'needs you', error: 'error', tool: 'busy', idle: 'idle' };
const worstOf = (c) => (c.needs ? 'blocked' : c.error ? 'error' : c.working ? 'tool' : 'idle');
const harnessLabel = (h) => HARNESS[h]?.label || h;
const lotKeyOf = (a) => a.lot || a.cwd || '?';
/** A lot's name, as its hall is named on the map (a lot the map doesn't show: its folder's name). */
const lotNameOf = (key) => world.plots.get(key)?.name || store.lots.find((l) => l.cwd === key)?.project
  || key.replace(/^[^/:]+:(?=\/)/, '').split('/').filter(Boolean).pop() || key;

const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

function applyRosterWidth(px) {
  const w = clamp(Math.round(px), 240, 480);
  document.documentElement.style.setProperty('--roster-w', `${w}px`);
  return w;
}

/** A section header of the Agents list: the one shape, with what its axis adds. */
function agentHead(s, folded) {
  const c = summarize(s.rows);
  const w = worstOf(c);
  const fold = `click to ${folded ? 'open' : 'fold'}`;
  const tally = `${s.rows.length} agent${s.rows.length === 1 ? '' : 's'}${c.needs ? ` · ${c.needs} need${c.needs === 1 ? 's' : ''} you` : ''}${c.working ? ` · ${c.working} working` : ''}`;
  const opts = { worst: w, color: STATE[w].color };
  if (s.box != null) { // a box: its colour, what's there in the tooltip, and a new agent on it
    const down = s.state && s.state.state !== 'up';
    const why = down ? `${s.state.state}${s.state.error ? `: ${s.state.error}` : ''}` : s.box ? 'Reached over ssh' : 'This machine';
    const tag = down ? `<span class="s-tag">${esc(s.state.state === 'down' ? 'unreachable' : s.state.state)}</span>` : '';
    const plus = `<button type="button" class="s-new" data-new-box="${esc(s.box)}" title="New agent on ${esc(s.name)}" aria-label="New agent on ${esc(s.name)}">+</button>`;
    return headHtml(s, folded, { ...opts, hue: boxHue(s.box), title: `${s.name} · ${tally} · ${why} · ${fold}`, extra: tag + plus });
  }
  if (s.group != null) { // a group: its colour, its name to rename, ⧉ and ×
    const g = store.groups.find((x) => x.id === s.group);
    return headHtml(s, folded, { ...opts, hue: s.hue, name: groupNameHtml(g), extra: groupButtonsHtml(g), title: `${s.name}: ${WORST[w]} · click: the map round to its chats · its ${folded ? '▸ opens' : '▾ folds'} it · drop a chat here to add it` });
  }
  if (s.lot != null) { // a project: a new agent in the lot's own folder, as the lot's menu has it
    const plus = `<button type="button" class="s-new" data-new-cwd="${esc(s.lot)}" title="New agent in ${esc(s.name)}" aria-label="New agent in ${esc(s.name)}">+</button>`;
    return headHtml(s, folded, { ...opts, title: `${s.name} · ${tally} · ${fold}`, extra: plus });
  }
  if (s.tail) return headHtml(s, folded, { ...opts, title: `${s.name} · ${fold} · drop a chat here to take it out of its group` });
  return headHtml(s, folded, { ...opts, title: `${s.name}: ${WORST[w]} · ${fold}` });
}

/** The line under a header with nothing to show: why a box is empty, or how to fill a group. */
function agentNote(s) {
  if (s.group != null) return `<li class="s-note" data-drop="${esc(s.group)}">None of its chats are running. Drop one here to add it.</li>`;
  if (s.box != null) {
    const down = s.state && s.state.state !== 'up';
    return `<li class="s-note">${down ? `Can't reach ${esc(s.name)}${s.state.error ? `: ${esc(s.state.error)}` : ''}` : 'No agents here'}</li>`;
  }
  return '';
}

/** The History list, cut by its own axis: the filter narrows within the sections and hides one left empty. */
function renderHistoryList(now) {
  const axis = store.historySections;
  const q = $('#h-filter').value;
  const sections = historySections(filterRows(store.history, q), axis, {
    groups: store.groups, now, projectName: (r) => r.project || r.cwd || '?', harnessLabel,
  });
  const plan = layout(sections, { folded: (s) => isFolded(store.folds, 'history', axis, s.id), hideEmpty: !!q.trim() });
  const chips = axis !== 'group' && anyGroups();
  if (frozen()) return; // a row being dragged or a name typed: the list holds still
  renderSections($('#history-list'), plan, {
    head: (s, folded) => headHtml(s, folded, { title: s.group != null
      ? `${s.name} · click: the map round to its chats · its ${folded ? '▸ opens' : '▾ folds'} it`
      : `${s.name} · click to ${folded ? 'open' : 'fold'}` }),
    row: (r) => historyRow(r, { selected: store.selected, now, chips, drag: axis === 'group' && anyGroups() }),
    empty: `<li class="empty">${store.history.length ? 'Nothing matches.' : 'No sessions in the last 7 days.'}</li>`,
  });
}

/** Folds or opens a section of either list: kept per axis, in this browser. */
function toggleFold(list, axis, key) {
  flipFold(store.folds, list, axis, key);
  save('malkuth.folds', store.folds);
  render();
}

/** The control over a list and the one in Options say the same thing. */
function syncSectionControls() {
  for (const [sel, value] of [['#r-sections', store.sections], ['#h-sections', store.historySections]]) { const el = $(sel); if (el) el.value = value; }
  const f = $('#options-form');
  if (f?.sections) f.sections.value = store.sections;
  if (f?.historySections) f.historySections.value = store.historySections;
}

function setAgentAxis(axis) {
  if (!AGENT_AXES.some((a) => a.id === axis)) return;
  store.sections = axis;
  save('malkuth.sections', axis);
  syncSectionControls();
  render();
}

function setHistoryAxis(axis) {
  if (!HISTORY_AXES.some((a) => a.id === axis)) return;
  store.historySections = axis;
  save('malkuth.historySections', axis);
  syncSectionControls();
  render();
}

function render() {
  renderLayoutMode();
  const now = Date.now();
  const live = store.agents.filter(inList);
  const asleep = store.sleepers.filter(inList);
  const axis = store.sections;
  const chips = axis !== 'groups' && anyGroups();
  renderGroupBar(chips, store.rtab === 'agents' && chips); // (first: with no group headers, the groups show as chips on the rows; the strip of them is the Agents list's alone)
  const b = pickedBox();
  const down = b != null && boxState(b).state !== 'up' ? boxState(b) : null;
  const none = b == null ? null : down ? `Can't reach ${esc(boxLabel(b))}${down.error ? `: ${esc(down.error)}` : ` (${esc(down.state)})`}.` : `No agents on ${esc(boxLabel(b))}.`;
  const sections = agentSections([...live, ...asleep], axis, {
    groups: store.groups, sort: rosterOrder,
    boxNames: b == null ? boxNames() : [b], boxLabel, boxState, // (with a box picked on the rail, the list is that box's)
    lotKey: lotKeyOf, lotName: lotNameOf, harnessLabel,
  });
  // 1–9, Tab and N go in the order you see them: section by section, skipping a folded section's hidden rows
  const plan = layout(sections, {
    folded: (s) => isFolded(store.folds, 'agents', axis, s.id),
    showThrough: (a) => NEEDS.has(a.vs),
    number: (a) => !a.asleep,
  });
  store.order = plan.order;
  if (!frozen()) {
    renderSections($('#roster-list'), plan, {
      head: agentHead,
      row: (a, kbd) => rowHtml(a, { selected: store.selected, now, kbd, noHost: b != null, chips }),
      note: agentNote,
      empty: `<li class="empty">${none || `No agents running${live.length + asleep.length ? '' : ' yet'}.<br>Click <b>+ New agent</b>, or start <code>claude</code>, <code>omp</code>, <code>pi</code>, <code>hermes</code>, <code>opencode</code> or a Grok chat in Cursor.`}</li>`,
    });
  }
  markPinnedRows();
  renderRail();
  if (store.rtab === 'history') renderHistoryList(now);
  if (store.rtab === 'day') {
    if (store.dayMode === 'week') renderWeek($('#day-list'), $('#d-sum'), store.week, { by: store.dayBy });
    else renderDay($('#day-list'), $('#d-sum'), store.day, store.selected, Date.now(), { by: store.dayBy, groups: store.groups });
  }
  markActiveRow(); // (last: every list has been drawn, and the chat the keys go to may have changed)
  renderBanner();
  const c = summarize(store.agents);
  const attn = attentionList(store.agents);
  renderDrawer();
  $('#counts').innerHTML = [
    `<button class="count" data-filter="working" style="--c:${STATE.tool.color}"><b>${c.working}</b> ${shortLabel('working')}</button>`,
    `<button class="count${c.needs ? ' hot' : ''}" data-filter="needs" style="--c:${STATE.blocked.color}" title="Jump to the next agent that needs you (N)"><b>${c.needs}</b> ${shortLabel('needs')}</button>`,
    `<button class="count" data-filter="idle" style="--c:${STATE.idle.color}"><b>${c.idle}</b> ${shortLabel('idle')}</button>`,
    c.error ? `<button class="count" data-filter="error" style="--c:${STATE.error.color}"><b>${c.error}</b> ${shortLabel('error')}</button>` : '',
  ].join('');
  document.title = attn.length ? `(${attn.length}) Malkuth` : 'Malkuth';
  $('#empty').hidden = store.agents.length > 0 || store.sleepers.length > 0;
  $('#btn-sound').textContent = store.sound ? '🔔' : '🔕';
  $('#btn-sound').setAttribute('aria-pressed', String(store.sound));
  showConsole();
}

/**
 * Brings an agent's row into view in the Agents list, so the list follows the chat you pick (on the map, by the keys,
 * from the console, a pinned chat, History). The least the list moves to show it. Nothing to do when the list isn't
 * showing that row: another tab, a folded section, the rail on another box, the list folded away.
 */
function revealInList(id) {
  if (!id || store.rtab !== 'agents') return;
  $(`#roster-list .agent-row[data-id="${CSS.escape(id)}"]`)?.scrollIntoView({ block: 'nearest' });
}

/** Several agents picked out at once (ids, in the roster's order), or none. */
function setGroup(ids) {
  store.group = ids && ids.length > 1 ? ids : null;
  world.group = store.group ? new Set(store.group) : null;
  showConsole();
}

/** Who's picked out now: the group, or the one selected, or no one. */
const picked = () => store.group ? [...store.group] : store.selected ? [store.selected] : [];

/**
 * Picks out these agents together (one, several, or none), in the roster's order. fore: the one to keep to the fore if
 * it's among them; otherwise the one that needs you most. Returns the one to the fore.
 */
function pickOut(ids, fore = null) {
  const live = rosterOrder(ids.map(lookup).filter(Boolean));
  if (!live.length) {
    select(null);
    return null;
  }
  if (store.pickedLots?.length) setPickedLots([]); // (picking chats out lets the lots' pick-out go, even when select() is skipped below)
  const lead = live.find((a) => a.id === fore) || live[0];
  if (lead.id !== store.selected) select(lead.id);
  setGroup(live.length > 1 ? live.map((a) => a.id) : null);
  return lead.id;
}

/** The theme's console, for the selected agent: after the panel's had its turn, since it shows what the panel allows. */
let consoleQueued = false;
function showConsole() {
  if (consoleQueued) return;
  consoleQueued = true;
  queueMicrotask(() => {
    consoleQueued = false;
    // a group: those of it still about (one that's gone drops out of it)
    if (store.group) {
      store.group = store.group.filter((id) => lookup(id));
      if (store.group.length < 2) setGroup(null);
    }
    // a lot picked out by its hall that's since gone (cleared, or joined onto another): let it go
    if (store.lot && !store.selected && !world.plots.has(store.lot)) pickOutLot();
    const lot = store.lot && !store.selected ? lotCard(world.plots.get(store.lot)) : null;
    gameConsole.update(store.selected ? lookup(store.selected) : null, Date.now(), store.group?.map(lookup), lot);
  });
}

const PIN_W = 380; // a pinned chat's natural width (as --pin-w in style.css)
const PIN_MIN = 240; // the narrowest a chat goes beside others before the oldest wait for room
const READ_MAX = 1100; // an expanded chat's widest
const EXPAND_MIN = 640; // an expanded chat's narrowest, beside others
const STACK_MIN = 300; // the shortest a chat goes, stacked with others in a column (its feed and message box still showing)

/** A panel's natural width at the fore (rightmost): its own view's (dense step 2 folds 'wide' to 'tall'). */
const foreWidth = (p) => denseLevel >= 2 ? 540
  : p.reading === 'wide' ? Math.min(READ_MAX, innerWidth - 24)
  : p.root.classList.contains('wide') && !p.pinned ? Math.min(1040, innerWidth - 340)
  : 460;

/** The open chats in screen order, right to left: the one you're looking at, then the pinned ones, newest first. */
const openPanels = () => [...(panel.isOpen ? [panel] : []), ...[...pins].reverse()];

/** A column's width: one you dragged it to (the widest any of its chats keeps), or null for its own. */
const colWidth = (col) => Math.max(0, ...col.map((p) => p.userW || 0)) || null;

/**
 * Places the open panels and says how much of the screen's right they cover, and whether they cover the map
 * (an expanded chat) so the map needn't squeeze beside them. The chats stand in columns (dragged there by their
 * headers: see dock.js), the chats in a column sharing its height. An expanded chat: with the 'split' choice it takes
 * a column of its own and the room, the other columns staying beside it at a pinned chat's width; with 'solo' it shows
 * alone. Otherwise the panel's column (or, the panel shut, the rightmost) keeps its width and the others share what's
 * left, shrinking to PIN_MIN; past that the leftmost columns wait for room.
 */
function layoutPanels(rosterRight) {
  const vw = innerWidth;
  for (const p of [panel, ...pins]) {
    Object.assign(p.root.style, { width: '', right: '', top: '', bottom: '' });
    p.root.classList.remove('stacked', 'in-stack');
  }
  const small = vw <= 900;
  const layout = store.layout || 'row';
  if ((layout === 'grid' || layout === 'bleed') && !small) {
    // §5.3: grid/strip own the dock; only the promoted main panel docks (grid) or full-bleeds (bleed).
    for (const p of pins) p.root.classList.remove('crowded');
    if (layout === 'bleed' || !panel.isOpen) {
      markActive(panel.isOpen ? [panel] : []);
      document.body.classList.remove('dockable');
      return { covered: 0, over: !!(panel.isOpen && layout === 'bleed') };
    }
    const avail = vw - rosterRight - 8 - 12;
    const w = Math.min(colWidth([panel]) || 540, Math.max(320, avail - 232));
    panel.root.style.width = `${w}px`;
    panel.root.style.right = `12px`;
    panel.root.classList.remove('stacked', 'in-stack', 'crowded');
    markActive([panel]);
    document.body.classList.remove('dockable');
    return { covered: w, over: false };
  }
  const cols = dockColumns(); // left to right
  const all = cols.flat();
  // dense step 7 (§5.4): a pin column won't shrink below its natural width — the leftmost
  // (oldest) columns wait for room instead of every column squeezing past PIN_MIN.
  const pinFloor = denseLevel >= 7 ? PIN_W : PIN_MIN;
  // dense step 6 (§5.4): the fore panel itself may shrink toward PIN_MIN (pins shrink first, in the loops below).
  const mainFloor = denseLevel >= 6 ? PIN_MIN : 540;
  const expanded = denseLevel < 2 ? all.find((p) => p.reading === 'wide') : null;
  const avail = vw - rosterRight - 8 - 12; // clear of the roster, and the right margin
  let placed = []; // { col, w }, left to right
  if (small) {
    // the panel spans the screen (as the css has it), pinned chats kept off it, and the map stays put behind
    for (const p of [panel, ...pins]) p.root.classList.remove('crowded');
    markActive(panel.isOpen ? [panel] : []);
    document.body.classList.remove('dockable');
    return { covered: 0, over: false };
  }
  if (expanded && (store.pinExpand === 'solo' || all.length === 1)) {
    placed = [{ col: [expanded], w: foreWidth(expanded) }];
  } else if (expanded) {
    // beside the others: the expanded chat takes the room (its column to itself), the other columns keep a pinned
    // chat's width beside it (shrinking to PIN_MIN so it gets at least EXPAND_MIN); past that the leftmost wait
    let others = cols.filter((c) => !c.includes(expanded));
    for (;;) {
      const n = others.length;
      let side = PIN_W;
      let wide = Math.min(READ_MAX, avail - n * (side + 8));
      if (n && wide < EXPAND_MIN) {
        side = Math.floor((avail - EXPAND_MIN - 8 * n) / n);
        wide = Math.min(READ_MAX, avail - n * (side + 8));
      }
      if (!n || side >= pinFloor) {
        placed = cols.filter((c) => c.includes(expanded) || others.includes(c))
          .map((c) => (c.includes(expanded) ? { col: [expanded], w: wide } : { col: c, w: side }));
        break;
      }
      others = others.slice(1); // the leftmost waits
    }
  } else if (cols.length) {
    // the terminal's (or changes') wider panel only widens as far as leaves the other columns their width
    // a width you dragged a chat to (its grip, on its left edge) is the one its column wants, shrinking with the others to fit
    const main = cols.find((c) => c.includes(panel)) || cols[cols.length - 1];
    const room = avail - (cols.length - 1) * (PIN_W + 8);
    const natural = main.includes(panel) ? Math.max(mainFloor, Math.min(foreWidth(panel), room)) : Math.max(mainFloor, Math.min(540, room));
    const mainW = Math.min(colWidth(main) || natural, avail);
    let others = cols.filter((c) => c !== main);
    for (;;) {
      const n = others.length;
      const want = others.map((c) => colWidth(c) || PIN_W);
      const scale = n ? Math.min(1, (avail - mainW - 8 * n) / want.reduce((x, y) => x + y, 0)) : 1;
      const each = want.map((w) => Math.floor(w * scale));
      if (!n || Math.min(...each) >= pinFloor) {
        placed = cols.filter((c) => c === main || others.includes(c))
          .map((c) => ({ col: c, w: c === main ? mainW : each[others.indexOf(c)] }));
        break;
      }
      others = others.slice(1); // the leftmost waits
    }
  }
  const shown = placed.flatMap((x) => x.col);
  for (const p of [panel, ...pins]) p.root.classList.toggle('crowded', p.isOpen && !shown.includes(p));
  markActive([...shown].sort((a, b) => (b === panel) - (a === panel))); // (the panel first: it has the keys, else)
  document.body.classList.toggle('dockable', shown.length > 1);
  if (!shown.length) return { covered: 0, over: false };
  let right = 12;
  for (const { col, w } of [...placed].reverse()) {
    if (col.length > 1) {
      // stacked: they share the column's height (between the css's top and bottom for .panel: under the banner, if it's up)
      const top = document.body.classList.contains('has-banner') ? 120 : 68;
      const bottom = 12;
      const hs = heights(col, innerHeight - top - bottom, 8, STACK_MIN);
      let y = top;
      col.forEach((p, i) => {
        p.root.style.top = `${y}px`;
        p.root.style.bottom = `${innerHeight - y - hs[i]}px`;
        p.root.classList.toggle('stacked', i > 0);
        p.root.classList.add('in-stack');
        y += hs[i] + 8;
      });
    }
    for (const p of col) {
      p.root.style.width = `${w}px`;
      p.root.style.right = `${right}px`;
    }
    right += w + 8;
  }
  return { covered: right - 8, over: !!expanded };
}

/** Tell the world how much of the screen the panels cover; refit: 'none' | 'instant' | 'smooth'. */
const DENSE_MAP_BAND = 260;
const DENSE_DEADBAND = 80;
let denseLevel = 0;
let denseRosterFolded = false;

function manualRosterFolded() {
  try { return localStorage.getItem('malkuth.rosterFolded') === '1'; } catch { return false; }
}
function naturalRosterWForDeficit() {
  // Deficit uses natural widths; dense's own reductions never feed back (§5.4).
  if (manualRosterFolded()) return 0;
  const saved = Number((() => { try { return localStorage.getItem('malkuth.rosterW'); } catch { return ''; } })());
  return clamp(Math.round(saved || 300), 240, 480);
}
function naturalPanelW(p) {
  if (p.userW) return p.userW;
  if (p === panel) return p.reading === 'wide' ? Math.min(READ_MAX, innerWidth - 24) : 540;
  return PIN_W;
}

function applyDenseLevel(level) {
  denseLevel = Math.max(0, Math.min(7, level));
  document.body.classList.toggle('dense-pad', denseLevel >= 1);
  // step 2 (reading view wide->tall): layoutPanels lays 'wide' out at the tall width and
  // style.css reverts the reading feed's type/measure (row-mode only).
  document.body.classList.toggle('dense-reading', denseLevel >= 2);
  document.body.classList.toggle('dense-details', denseLevel >= 3);
  // step 6 (fore panel shrinks toward PIN_MIN) and step 7 (oldest pins wait) act in layoutPanels.
  document.body.classList.toggle('dense-shrink', denseLevel >= 6);
  document.body.classList.toggle('dense-wait', denseLevel >= 7);
  for (const p of [panel, ...pins]) if (p.isOpen) p.fontTitle(); // (the cap's tooltip follows dense on and off)

  // step 5: roster fold (only dense's own fold auto-reverses; never overwrite saved setting)
  if (denseLevel >= 5 && !manualRosterFolded() && !denseRosterFolded) {
    denseRosterFolded = true;
    document.body.classList.add('roster-collapsed');
  } else if (denseLevel < 5 && denseRosterFolded) {
    denseRosterFolded = false;
    if (!manualRosterFolded()) document.body.classList.remove('roster-collapsed');
  }

  // step 4: roster width (never overwrite saved setting)
  if (!manualRosterFolded() && !denseRosterFolded) {
    if (denseLevel >= 4) {
      document.documentElement.style.setProperty('--roster-w', '240px');
    } else {
      const saved = Number((() => { try { return localStorage.getItem('malkuth.rosterW'); } catch { return ''; } })());
      if (saved) applyRosterWidth(saved);
      else document.documentElement.style.removeProperty('--roster-w');
    }
  }
}

function updateDense() {
  const vw = innerWidth;
  const layout = store.layout || 'row';
  if (vw <= 900 || layout === 'grid' || layout === 'bleed' || layout === 'map') { if (denseLevel || denseRosterFolded) applyDenseLevel(0); return; }
  // Natural widths only (§5.4): ignore dense's own reductions.
  const rosterW = naturalRosterWForDeficit();
  const openCols = dockColumns().filter((c) => c.some((p) => p.isOpen));
  if (!openCols.length) { if (denseLevel || denseRosterFolded) applyDenseLevel(0); return; }
  let total = 0;
  for (const col of openCols) total += Math.max(...col.map((p) => naturalPanelW(p)), 0);
  const gaps = Math.max(0, openCols.length - 1) * 8;
  const deficit = (rosterW + (rosterW ? 8 : 0) + total + gaps + DENSE_MAP_BAND) - vw;
  // Hysteresis (§5.4): engage when > 0, release when < -DENSE_DEADBAND.
  if (deficit <= 0 && deficit >= -DENSE_DEADBAND && denseLevel > 0) return; // hold
  if (deficit < -DENSE_DEADBAND) { applyDenseLevel(0); return; }
  // Ladder by deficit magnitude (natural deficit is constant, so no feedback/flap).
  // 1 pad/scale, 2 reading wide->tall, 3 header details, 4 roster narrow, 5 roster fold,
  // 6 pins/panel shrink toward PIN_MIN, 7 oldest pins wait for room (both in layoutPanels).
  let next = 0;
  if (deficit > 0) next = 1;
  if (deficit > 120) next = 2;
  if (deficit > 220) next = 3;
  if (deficit > 320) next = 4;
  const step5 = 320 + Math.max(0, rosterW - 40);
  if (deficit > step5) next = 5;
  if (deficit > step5 + 160) next = 6;
  if (deficit > step5 + 320) next = 7;
  // Never overwrite a saved setting (§5.4 ceiling rule): only dense's own fold reverses.
  if (next === denseLevel) return;
  applyDenseLevel(next);
}

function updateInsets(refit = 'none') {
  // A chat closing or dense stepping reshapes the open feeds (their widths, and dense's feed-scale cap): the
  // readers' places are kept through it — snapshot before, restore once the layout has landed.
  for (const p of [panel, ...pins]) p.savePlace();
  updateDense();
  if (store.layout === 'map') {
    document.documentElement.style.setProperty('--map-left', '12px');
    document.documentElement.style.setProperty('--console-right', '12px');
    document.documentElement.style.setProperty('--console-h', '0px');
    world.setInsets({ left: 12, right: 0, top: document.body.classList.contains('has-banner') ? 118 : 64, bottom: 8 });
    if (refit !== 'none' && !world.userMoved) { if (store.selected) world.focusOn(store.selected); else world.fit(refit === 'smooth'); }
    for (const p of [panel, ...pins]) p.keepPlace();
    return;
  }
  const roster = $('#roster');
  // offsetParent is always null for position:fixed, so ask for layout boxes instead
  const rosterRight = roster.getClientRects().length ? roster.getBoundingClientRect().right : 0;
  const left = rosterRight + 8;
  document.documentElement.style.setProperty('--map-left', `${left}px`); // (the news ticker keeps clear of the roster)
  const { covered, over } = layoutPanels(rosterRight);
  for (const p of [panel, ...pins]) p.keepPlace();
  // the console sits along the bottom, clear of the panels (even an expanded one)
  document.documentElement.style.setProperty('--console-right', `${covered ? covered + 4 : 12}px`);
  const cons = $('#console');
  const bottom = cons.hidden ? 8 : cons.getBoundingClientRect().height + 8;
  document.documentElement.style.setProperty('--console-h', `${cons.hidden ? 0 : bottom}px`);
  // an expanded chat covers the map anyway; don't squeeze it into the sliver beside it
  world.setInsets({ left, right: over ? 0 : covered, top: document.body.classList.contains('has-banner') ? 118 : 64, bottom });
  if (refit === 'none' || world.userMoved) return;
  if (store.selected) world.focusOn(store.selected);
  else world.fit(refit === 'smooth');
}

/** The top bar's buttons (sound, fit, the roster's fold), and clicks in the roster, the box rail and the counts. (Once, as the page loads: app.js.) */
function bindChrome() {
  $('#btn-sound').addEventListener('click', () => {
    store.sound = !store.sound;
    save('malkuth.sound', store.sound);
    if (store.sound) {
      unlockAudio();
      chime('done');
      if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission();
    }
    render();
  });
  $('#btn-fit').addEventListener('click', () => world.fit(true));
  const rosterFolded = (() => { try { return localStorage.getItem('malkuth.rosterFolded') === '1'; } catch { return false; } })();
  document.body.classList.toggle('roster-collapsed', rosterFolded);
  $('#btn-roster').addEventListener('click', () => {
    const folded = document.body.classList.toggle('roster-collapsed');
    if (!folded) denseRosterFolded = false; // user manually unfolded; don't let dense fight back
    try { localStorage.setItem('malkuth.rosterFolded', folded ? '1' : '0'); } catch { /* ignore */ }
    updateInsets('smooth');
  });

  // Roster width grip (§5.2): draggable 240–480px, remembered, rAF-coalesced.
  const savedRosterW = Number((() => { try { return localStorage.getItem('malkuth.rosterW'); } catch { return ''; } })());
  if (savedRosterW) applyRosterWidth(savedRosterW);
  const rosterGrip = $('#roster-grip');
  rosterGrip?.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    rosterGrip.setPointerCapture(e.pointerId);
    const startX = e.clientX;
    const startW = $('#roster').getBoundingClientRect().width;
    let pending = null;
    let lastW = startW;
    document.body.classList.add('resizing-roster');
    const move = (ev) => {
      lastW = clamp(startW + ev.clientX - startX, 240, 480);
      if (pending != null) return;
      pending = requestAnimationFrame(() => {
        pending = null;
        applyRosterWidth(lastW);
        updateInsets();
      });
    };
    const end = () => {
      rosterGrip.removeEventListener('pointermove', move);
      if (pending != null) { cancelAnimationFrame(pending); pending = null; }
      const w = applyRosterWidth(lastW);
      document.body.classList.remove('resizing-roster');
      try { localStorage.setItem('malkuth.rosterW', String(w)); } catch { /* ignore */ }
      updateInsets('smooth');
    };
    rosterGrip.addEventListener('pointermove', move);
    rosterGrip.addEventListener('pointerup', end, { once: true });
    rosterGrip.addEventListener('pointercancel', end, { once: true });
  });
  rosterGrip?.addEventListener('dblclick', () => {
    document.documentElement.style.removeProperty('--roster-w');
    try { localStorage.removeItem('malkuth.rosterW'); } catch { /* ignore */ }
    updateInsets('smooth');
  });

  // Shift+click pins: keep the browser from stretching a text selection (and scrolling the list) on the way
  $('#roster-list').addEventListener('mousedown', (e) => { if (e.shiftKey && e.target.closest('.agent-row')) e.preventDefault(); });
  $('#r-sections').innerHTML = axisOptions(AGENT_AXES, store.sections);
  $('#r-sections').addEventListener('change', (e) => setAgentAxis(e.target.value));
  $('#roster-list').addEventListener('click', (e) => {
    const plus = e.target.closest('.s-new');
    if (plus) { // a new agent on that box, or in that lot's own folder: not a fold
      if (plus.dataset.newBox != null) openLaunchOn(plus.dataset.newBox);
      else openLaunch(plus.dataset.newCwd);
      return;
    }
    const head = e.target.closest('.s-head');
    if (head) { // fold or open the section (its own buttons and the name being typed are theirs)
      if (e.target.closest('button, input')) return;
      if (head.dataset.group && !e.target.closest('.s-caret')) { frameGroup(head.dataset.group); return; } // (a group's: the map round to its chats; its caret folds)
      toggleFold('agents', store.sections, head.dataset.key);
      return;
    }
    const row = e.target.closest('.agent-row');
    if (!row) return;
    if (e.shiftKey) { togglePin(row.dataset.id); return; } // pin it (or let it go) without opening it
    const id = row.dataset.id === store.selected && panel.isOpen ? null : row.dataset.id;
    select(id);
    answer(id);
  });
  $('#box-rail').addEventListener('click', (e) => {
    const b = e.target.closest('.rail-box');
    if (b) pickBox(b.dataset.box);
  });
  $('#counts').addEventListener('click', (e) => {
    const b = e.target.closest('.count');
    if (!b) return;
    const f = b.dataset.filter;
    const match = (a) => (f === 'working' ? BUSY.has(a.vs) : f === 'needs' ? a.vs === 'blocked' || a.vs === 'done' : a.vs === f);
    const list = store.order.filter(match);
    if (!list.length) return;
    const i = list.findIndex((a) => a.id === store.selected);
    select(list[(i + 1) % list.length].id);
  });
  bindDrawer();
}

export { render, setGroup, picked, pickOut, showConsole, revealInList, PIN_MIN, READ_MAX, STACK_MIN, openPanels, updateInsets, bindChrome,
  toggleFold, setAgentAxis, setHistoryAxis, syncSectionControls };
