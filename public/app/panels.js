// Panels: one per open chat; the one you're looking at sits rightmost, the pinned chats stay on screen.
// (Moved out of app.js as it was: see its head for the whole app.)
import { STATE, getTheme } from '../world.js';
import { Panel } from '../panel.js';
import { store, world, panel } from '../app.js';
import { $, save } from './util.js';
import { lookup } from './boxes.js';
import { showRenamed, canUnread, markUnread, stopEscalations } from './needs.js';
import { showConsole, revealInList, PIN_MIN, READ_MAX, STACK_MIN, openPanels, updateInsets } from './chrome.js';
import { select, closePanel, focusTerminal } from './selection.js';
import { chime } from './notify.js';
import { openLaunch } from './launch.js';
import { resumeHere, resumeOne, dismiss, demolish } from './sleepers.js';
import { openFeedMenu } from './feedmenu.js';
import { terminalHere, filesHere } from './lots.js';
import { flipLook } from './options.js';
import { columns, flatten, remove, zoneAt, zoneRect, place } from './dock.js';
import { trackDrag } from '../drag.js';
import { openPrompts, chainOf, saveFromBox } from './promptpop.js';

// ---------- panels: one per open chat. The one you're looking at sits rightmost; the pinned chats stay on screen
// beside it, live and usable, until you let them go. ----------
const MAX_PINS = 8; // how many chats may stay on screen beside the one you're looking at (past what fits, the oldest wait for room)
const pins = []; // Panel instances of the pinned chats, the one pinned first (leftmost) first
let active = null; // the chat the keys go to: the last one clicked into (or picked, or pinned)

const makePanelRoot = () => {
  const el = $('#panel-tpl').content.cloneNode(true).querySelector('.panel');
  document.body.appendChild(el);
  return el;
};

/**
 * A pinned chat's panel, live from the first frame, at the end of the run (right of the others). Null when it can't be
 * (already pinned, or the lot's full). quiet: bringing them back on a reload, so the others' kept places aren't saved
 * over before they're open.
 */
function openPin(a, view = store.pinMeta[a?.id]?.view, { quiet = false } = {}) {
  if (!a || pins.some((p) => p.id === a.id) || pins.length >= MAX_PINS) return null;
  const root = makePanelRoot();
  const p = new Panel(root, panelHooks, true);
  root.classList.add('open'); // before the first paint, so it stands up instead of sliding in
  p.open(a);
  if (view && view !== 'off') p.setReading(view);
  const meta = store.pinMeta[a.id] || {};
  p.userW = meta.w || null; // a width you dragged it to
  p.stack = !!meta.stack; // stacked under the chat before it, in one column
  p.h = meta.h || 1; // its share of the column's height
  dragToDock(p);
  gripToResize(p);
  gripToSplit(p);
  pins.push(p);
  if (!quiet) savePins();
  return p;
}

// ---------- docking: the chats stand in columns (see dock.js); the panel you're looking at has a place among the
// pinned ones too, store.foreAt (how many pinned chats come before it; null: after them all). ----------

/** Every chat's place, left to right and top to bottom: the pinned ones, and the panel (open or not) where it stands. */
function seqOf() {
  const s = [...pins];
  s.splice(store.foreAt == null ? s.length : Math.min(store.foreAt, s.length), 0, panel);
  return s;
}

/** Takes up a new run of places (from dock.js): the pinned ones' order, and the panel's place among them. */
function setSeq(seq) {
  pins.splice(0, pins.length, ...seq.filter((p) => p !== panel));
  const i = seq.indexOf(panel);
  store.foreAt = i < 0 || i === seq.length - 1 ? null : i;
  savePins();
}

/** The columns of chats on screen-to-be (open), left to right, each top to bottom. */
const dockColumns = () => columns(seqOf()).map((c) => c.filter((p) => p.isOpen)).filter((c) => c.length);

/** A new pinned chat, given its own column just left of the panel's (where pinned chats always came in). */
function placeNewPin(p) {
  const cols = columns(remove(seqOf(), p));
  const ci = cols.findIndex((c) => c.includes(panel));
  p.h = 1;
  cols.splice(ci < 0 ? cols.length : ci, 0, [p]);
  setSeq(flatten(cols));
}

/** Pins the chat you're looking at: it stays on screen while you look at the others. */
function pinCurrent(id) {
  const a = lookup(id);
  if (!a) return toast('Only an agent\'s chat can be pinned', true);
  if (pins.length >= MAX_PINS) return toast(`Only ${MAX_PINS} pinned chats at a time`, true);
  const p = openPin(a, panel.reading); // it keeps the view it had
  // it takes the panel's place (its column, its height there), and the panel goes on to stand just right of it
  const seq = seqOf().filter((q) => q !== p);
  p.stack = panel.stack;
  p.h = panel.h;
  seq.splice(seq.indexOf(panel), 0, p);
  panel.stack = false;
  panel.h = 1;
  setSeq(seq);
  select(null); // the pinned chat takes over the place; the panel goes on to whoever you pick next
  active = p;
  updateInsets('none');
  toast(`Pinned ${a.title || a.name}`);
}

/** Lets a pinned chat go: its panel closes, and it can still be picked like any other. */
function unpin(id) {
  const i = pins.findIndex((p) => p.id === id);
  if (i < 0) return;
  const p = pins[i];
  setSeq(remove(seqOf(), p)); // the one under it in its column moves up
  p.close();
  p.root.remove();
  updateInsets('smooth');
}

/** Closes a chat from view after it stops: the panel you're looking at, or its pin. It stays in History and on the map. */
function closeChat(a) {
  if (!a) return;
  const ids = new Set([a.id, a.key && `sleep:${a.key}`].filter(Boolean));
  if (ids.has(panel.id) || ids.has(store.selected)) select(null);
  for (const p of [...pins]) if (ids.has(p.id)) unpin(p.id);
}

function savePins() {
  markPinnedRows();
  save('malkuth.pinned', pins.map((p) => p.id));
  store.pinMeta = Object.fromEntries(pins.map((p) => [p.id, {
    ...(p.reading !== 'off' && { view: p.reading }), ...(p.userW && { w: p.userW }),
    ...(p.stack && { stack: true }), ...(p.h && p.h !== 1 && { h: +p.h.toFixed(4) }),
    ...(p.id.startsWith('sleep:') && { title: p.agent?.title || p.agent?.name }),
  }]));
  save('malkuth.pinMeta', store.pinMeta);
  save('malkuth.fore', { at: store.foreAt, ...(panel.stack && { stack: true }), ...(panel.h !== 1 && { h: +panel.h.toFixed(4) }) });
}

/** A 📌 on the rows of the pinned chats, in the agent list (it's rebuilt every tick, so after each render). */
function markPinnedRows() {
  const ids = new Set(pins.map((p) => p.id));
  for (const row of document.querySelectorAll('#roster-list .agent-row')) {
    const on = ids.has(row.dataset.id);
    row.classList.toggle('pinned', on);
    if (on) row.title = 'Pinned: click to bring it to the fore, Shift+click to let it go';
    else if (row.title.startsWith('Pinned:')) row.removeAttribute('title');
  }
}

/**
 * A bold accent edge on the row of the chat the keys go to (its window wears the ring), in either list: the lists are
 * rebuilt every tick, so after each render, and whenever the keys move to another chat.
 */
function markActiveRow() {
  const id = activePanel()?.id || null;
  for (const row of document.querySelectorAll('#roster .agent-row')) row.classList.toggle('active', !!id && row.dataset.id === id);
}

/** Shift+click on a row: pins that agent's chat without opening it in the panel, or lets a pinned one go. */
function togglePin(id) {
  if (pins.some((p) => p.id === id)) return unpin(id);
  if (id === store.selected && panel.isOpen) return pinCurrent(id);
  const a = lookup(id);
  if (!a) return toast('Only an agent\'s chat can be pinned', true);
  if (pins.length >= MAX_PINS) return toast(`Only ${MAX_PINS} pinned chats at a time: let one go first`, true);
  const p = openPin(a);
  if (p) { placeNewPin(p); active = p; updateInsets('smooth'); toast(`Pinned ${a.title || a.name}`); }
}

/**
 * Dragging a chat by its header (a pinned one, or the one you're looking at) docks it elsewhere: it follows the pointer,
 * and over another chat a shaded box shows where it would land. That chat's left or right quarter: a column of its own
 * on that side; its top or bottom half: stacked above or below it, sharing its column's height. Past the leftmost or
 * rightmost column: a column of its own at that end. Let go anywhere else and it goes back.
 */
function dragToDock(p) {
  const head = p.root.querySelector('.p-head');
  head.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || innerWidth <= 900 || e.target.closest('button, a, input, select, summary, [contenteditable]')) return;
    const x0 = e.clientX;
    const y0 = e.clientY;
    const hint = $('#dock-hint');
    let moved = false;
    let drop = null;
    const move = (ev) => {
      const dx = ev.clientX - x0;
      const dy = ev.clientY - y0;
      if (!moved && Math.hypot(dx, dy) < 6) return;
      if (!moved) {
        if (!dockColumns().flat().some((q) => q !== p && onScreen(q))) return; // nowhere else to go
        moved = true;
        p.root.classList.add('dragging');
        document.body.classList.add('docking');
        head.setPointerCapture(e.pointerId);
      }
      p.root.style.transform = `translate(${dx}px, ${dy}px)`;
      drop = dropAt(p, ev.clientX, ev.clientY);
      hint.hidden = !drop;
      if (drop) Object.assign(hint.style, { left: `${drop.box.left}px`, top: `${drop.box.top}px`, width: `${drop.box.width}px`, height: `${drop.box.height}px` });
    };
    const up = () => {
      if (!moved) return;
      p.root.classList.remove('dragging');
      document.body.classList.remove('docking');
      p.root.style.transform = '';
      hint.hidden = true;
      if (!drop) return;
      setSeq(place(seqOf(), p, drop.target, drop.zone));
      active = p;
      updateInsets('none');
    };
    trackDrag(head, e, { move, end: up });
  });
}

/** Where a chat dragged to (x, y) would land: { target, zone, box (the shaded box) }, or null (it goes back). */
function dropAt(p, x, y) {
  const cols = dockColumns().map((c) => c.filter((q) => q !== p && onScreen(q))).filter((c) => c.length);
  if (!cols.length) return null;
  const rectOf = (q) => q.root.getBoundingClientRect();
  // a column's whole box: a new column beside it spans the height, so the shade does too
  const colBox = (c) => {
    const rs = c.map(rectOf);
    const top = Math.min(...rs.map((r) => r.top));
    return { left: rs[0].left, top, width: rs[0].width, height: Math.max(...rs.map((r) => r.bottom)) - top };
  };
  for (const c of cols) {
    for (const q of c) {
      const r = rectOf(q);
      if (x < r.left || x > r.right || y < r.top || y > r.bottom) continue;
      const zone = zoneAt(r, x, y);
      return { target: q, zone, box: zoneRect(zone === 'left' || zone === 'right' ? colBox(c) : r, zone) };
    }
  }
  // past either end of the row of columns (and level with them): a column of its own there
  const first = colBox(cols[0]);
  const last = colBox(cols[cols.length - 1]);
  if (y < first.top || y > first.top + first.height) return null;
  if (x < first.left) return { target: cols[0][0], zone: 'left', box: zoneRect(first, 'left') };
  if (x > last.left + last.width) return { target: cols[cols.length - 1][0], zone: 'right', box: zoneRect(last, 'right') };
  return null;
}

/** The width the chats have, right of the roster. */
function chatRoom() {
  const roster = $('#roster');
  const rosterRight = roster.getClientRects().length ? roster.getBoundingClientRect().right : 0;
  return innerWidth - rosterRight - 8 - 12;
}

/**
 * A chat's left edge is a grip: dragging it sets the chat's width (the ones to its left move along, and shrink if
 * they must, but don't drop off); a double-click lets it go back to its own. The width's kept, over a reload.
 */
function gripToResize(p) {
  const grip = p.root.querySelector('.p-grip');
  grip.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation(); // (not a drag of the pinned chat itself)
    grip.setPointerCapture(e.pointerId);
    const x0 = e.clientX;
    const w0 = p.root.offsetWidth;
    // the width is its column's: every chat stacked in it takes it
    const cols = dockColumns().map((c) => c.filter(onScreen)).filter((c) => c.length);
    const mine = cols.find((c) => c.includes(p)) || [p];
    // as wide as leaves the others on screen: the panel's column at its width, the other columns at their narrowest
    const others = cols.filter((c) => c !== mine)
      .reduce((sum, c) => sum + (c.includes(panel) ? c[0].root.offsetWidth : PIN_MIN) + 8, 0);
    const max = Math.min(READ_MAX, chatRoom() - others);
    document.body.classList.add('resizing');
    const move = (ev) => {
      const w = Math.max(PIN_MIN, Math.min(max, Math.round(w0 + x0 - ev.clientX)));
      for (const q of mine) q.userW = w;
      updateInsets('none');
    };
    const up = () => {
      document.body.classList.remove('resizing');
      for (const q of mine) saveWidth(q);
    };
    trackDrag(grip, e, { move, end: up });
  });
  grip.addEventListener('dblclick', () => {
    for (const q of dockColumns().find((c) => c.includes(p)) || [p]) { q.userW = null; saveWidth(q); }
    updateInsets('smooth');
  });
}

/**
 * A chat stacked under another: the top edge between them is a grip, sharing their column's height out between the
 * two (neither under STACK_MIN); a double-click shares it evenly again. Kept, over a reload.
 */
function gripToSplit(p) {
  const grip = p.root.querySelector('.p-vgrip');
  grip.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const col = dockColumns().find((c) => c.includes(p));
    const above = col?.[col.indexOf(p) - 1];
    if (!above) return;
    e.preventDefault();
    e.stopPropagation();
    grip.setPointerCapture(e.pointerId);
    const y0 = e.clientY;
    const hA = above.root.offsetHeight;
    const both = hA + p.root.offsetHeight;
    const weight = (above.h || 1) + (p.h || 1);
    document.body.classList.add('resizing-stack');
    const move = (ev) => {
      const a = Math.max(STACK_MIN, Math.min(both - STACK_MIN, hA + ev.clientY - y0));
      above.h = weight * a / both;
      p.h = weight - above.h;
      updateInsets('none');
    };
    const up = () => {
      document.body.classList.remove('resizing-stack');
      savePins();
    };
    trackDrag(grip, e, { move, end: up });
  });
  grip.addEventListener('dblclick', () => {
    for (const q of dockColumns().find((c) => c.includes(p)) || []) q.h = 1;
    savePins();
    updateInsets('smooth');
  });
}

function saveWidth(p) {
  if (p === panel) save('malkuth.panelW', p.userW);
  else savePins();
}

/** Whether a panel is on screen (open, and not waiting for room). */
const onScreen = (p) => !!p && p.isOpen && (p === panel || pins.includes(p)) && !p.root.classList.contains('crowded');

/** The panel the keys go to: the last one clicked into, or else the one you're looking at, or the newest pin. */
function activePanel() {
  if (onScreen(active)) return active;
  return openPanels().find(onScreen) || null;
}

/** Rings the chat the keys go to, when there's more than one on screen to choose from. */
function markActive(shown) {
  const ap = shown.includes(active) ? active : shown[0];
  for (const p of [panel, ...pins]) p.root.classList.toggle('active', shown.length > 1 && p === ap);
}

function setActive(p) {
  unflag(p); // you're in it now
  if (active === p) return;
  active = p;
  markActive(openPanels().filter((x) => !x.root.classList.contains('crowded')));
  revealInList(p.id); // (the Agents list follows the chat the keys go to: clicking into a pinned one, or , and .)
  markActiveRow();
}

/**
 * An open chat you're not in has news (it finished, asks something, or needs you): it pulses in that state's colour
 * until you click into it, or it gets back to work. Off screen (waiting for room), you're told instead.
 */
function flagChat(a, kind) {
  const p = [panel, ...pins].find((x) => x.isOpen && x.id === a.id);
  if (!p || p === activePanel()) return;
  p.flag = kind;
  p.root.classList.add('flag');
  p.root.style.setProperty('--flag', (kind === 'blocked' ? STATE.blocked : STATE.done).color);
  p.root.querySelector('.p-head').dataset.flagLabel = { blocked: 'Needs you', question: 'Has a question', done: 'Finished' }[kind];
  if (kind !== 'blocked') chime('done', a.id); // (needing you already rang, from alertFor)
  if (p.root.classList.contains('crowded') || document.body.classList.contains('pins-hidden')) {
    const who = a.title || a.name;
    toast(kind === 'blocked' ? `${who} needs you (pinned, off screen)` : kind === 'question' ? `${who} has a question (pinned, off screen)` : `${who} finished (pinned, off screen)`);
  }
}

function unflag(p) {
  if (!p?.flag) return;
  p.flag = null;
  p.root.classList.remove('flag');
}

/** A flag that's no longer news: it got back to work, or what it needed you for was seen to. */
function unflagStale() {
  for (const p of [panel, ...pins]) {
    if (!p.flag) continue;
    const a = p.agent;
    if (!p.isOpen || !a || a.asleep || (p.flag === 'blocked' ? a.vs !== 'blocked' : a.state !== 'idle')) unflag(p);
  }
}

/** The next chat on screen to the left (-1) or right (1) of the active one, for the keys. */
function stepActive(dir) {
  const row = dockColumns().flat().filter(onScreen); // left to right, top to bottom
  if (row.length < 2) return;
  const i = Math.max(0, row.indexOf(activePanel()));
  setActive(row[(i + dir + row.length) % row.length]);
}

/**
 * Moves the active chat a column left (-1) or right (1): alone in its column, past the next column along; stacked
 * with others, out into a column of its own on that side.
 */
function movePin(dir) {
  const p = activePanel();
  if (!p) return;
  const cols = dockColumns();
  const ci = cols.findIndex((c) => c.includes(p));
  if (ci < 0) return;
  const zone = dir < 0 ? 'left' : 'right';
  const target = cols[ci].length > 1 ? cols[ci].find((q) => q !== p) : cols[ci + dir]?.[0];
  if (!target) return;
  setSeq(place(seqOf(), p, target, zone));
  updateInsets('none');
}

const panelHooks = {
  onClose: (self) => (self === panel ? closePanel() : unpin(self.id)),
  onStopped: (self, message, stopped) => { closeChat(stopped); toast(message); },
  onPin: (self) => (pins.some((p) => p.id === self.id) ? unpin(self.id) : pinCurrent(self.id)),
  onFocus: (id, self) => focusTerminal(id, self),
  onNewAgent: (cwd) => openLaunch(cwd),
  onTerminalHere: (cwd) => terminalHere(cwd),
  onFilesHere: (cwd) => filesHere(cwd),
  onLook: () => flipLook(), // its ☀ / ☾: the panels light or dark
  onActivate: (self) => setActive(self),
  onLayout: (self) => {
    if (self?.pinned) savePins(); // its view, for a reload
    if (self) { active = self; unflag(self); markActiveRow(); }
    updateInsets('smooth');
    showConsole(); // the command card follows what the panel shows
  },
  onFont: (self, s) => { for (const p of [panel, ...pins]) if (p !== self && p.isOpen && p.fontScale !== s) p.setFont(s); },
  onResume: (rec, openTerminal) => resumeOne(rec, openTerminal),
  onResumeHere: (rec, self) => resumeHere(rec, self),
  onFeedMenu: (self, msg, x, y) => openFeedMenu(self, msg, x, y),
  terminalOf: (a) => (a?.asleep && a.key ? store.terminals[a.key] || null : null),
  onDismiss: (rec) => dismiss(rec),
  onDemolish: (rec) => demolish(rec),
  onUnread: (id) => markUnread(id),
  onRenamed: (a, name) => showRenamed(a, name),
  canUnread: (a) => canUnread(a),
  // (a theme where you choose an agent's look: the city's towers; and part, whether its look has that to choose)
  canLook: (a, part) => !!getTheme().changeLook && (!part || getTheme().lookHas?.(world.ents.get(a.id) || { id: a.id, a }, part) !== false),
  changeLook: (a, part, { shift } = {}) => {
    const r = getTheme().changeLook?.(world.ents.get(a.id) || { id: a.id, a }, part, shift ? -1 : 1);
    if (!r) return toast('Its look can be chosen once it has a session (after its first prompt)', true);
    const what = part === 'kind' ? (r.works ? 'It' : 'Its tower') : 'Its crown';
    toast(r.chosen ? `${what} is now ${r.title}` : `${what} is ${r.title} again, as its block gives it`);
  },
  // (a theme whose card names an agent's building by its tier)
  buildingLine: (a) => getTheme().buildingLine?.({ ...(world.ents.get(a.id) || { id: a.id }), a }) || null,
  // (a theme where an agent's building can be moved about its block: Town flow's; the park's ride is moved by its
  // card's Build, so its panel has no Move)
  canMove: (a) => canMoveBuilding(a) && !getTheme().placeHint,
  // (the chat menu's Move its building: every sheet's, the park's ride too)
  canMoveBuilding: (a) => canMoveBuilding(a),
  onMoveBuilding: (a) => {
    const why = world.startMovingAgent(a.id);
    toast(why || getTheme().placeHint || 'Click a free place on its block or the lawns round it · Esc or right-click to leave it', !!why);
  },
  onSent: () => chime('ack', store.selected),
  openPrompts: (self) => openPrompts(self),
  savePrompt: (self) => saveFromBox(self),
  chainOf: (key) => chainOf(key),
  onSelect: (id) => { if (lookup(id)) select(id); },
  onEpochReset: (self) => stopEscalations(self?.agent?.id || self?.id), // (§10/§2)
  group: () => (store.group || []).map(lookup).filter(Boolean),
};

/** Whether a chat's building can be moved (its theme moves them, and it's standing on the map). */
const canMoveBuilding = (a) => !!getTheme().moveAgent && world.ents.get(a.id)?.station != null;

let toastTimer = null;
/** A word at the foot of the screen; `undo`, a function: an Undo button beside it that runs it. */
function toast(text, bad = false, undo = null) {
  const t = $('#toast');
  t.textContent = text;
  if (undo) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'toast-undo';
    b.textContent = 'Undo';
    b.addEventListener('click', () => { t.hidden = true; undo(); }, { once: true });
    t.append(' ', b);
  }
  t.classList.toggle('bad', bad);
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, bad || undo ? 9000 : 4500);
}

/** An agent that exited while its chat was open: the chat reads on from disk, with a Resume button. */
function exitedRecord(gone) {
  const rec = { ...gone, id: `sleep:${gone.key}`, asleep: true, state: 'asleep', vs: 'asleep', reason: 'exited',
    activity: 'Exited', control: null, window: null, subagents: [] };
  store.records.set(rec.id, rec);
  return rec;
}

/** A Chat just finished (needs.js saw it go busy → idle): its panel's Feed gets the completion marker (§8). */
function noteFinished(a) {
  if (!a) return;
  panel.noteFinished?.(a);
  for (const p of pins) p.noteFinished?.(a);
}

// (set from the other modules: what's imported can't be assigned to)
const setActivePanel = (v) => (active = v);

export { setSeq, pins, makePanelRoot, openPin, pinCurrent, unpin, savePins, markPinnedRows, markActiveRow, togglePin, gripToResize, gripToSplit,
  dragToDock, dockColumns, closeChat, noteFinished,
  activePanel, markActive, flagChat, unflagStale, stepActive, movePin, panelHooks, toast, exitedRecord,
  setActivePanel };
