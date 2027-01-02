// Selection and actions: picking agents out, groups, what a click does.
// (Moved out of app.js as it was: see its head for the whole app.)
import { postJson } from '../panel.js';
import { store, world, panel } from '../app.js';
import { lookup } from './boxes.js';
import { pins, setActivePanel, unpin, savePins } from './panels.js';
import { visualState, ack, attentionKind } from './needs.js';
import { render, setGroup, updateInsets, revealInList } from './chrome.js';
import { pickOutLot, setPickedLots } from './buildings.js';

/**
 * Picks out one agent (or none). A group (several picked out at once, by their lot or a box) ends, unless keepGroup:
 * picking one of its own from the console's grid keeps it. Re-picking the already-selected chat reopens its panel if
 * it was shut, and leaves the map pick-out (the group, lots) alone.
 */
function select(id, { keepGroup = false, hall = null } = {}) {
  if (id && store.layout === 'map') {
    store.layout = 'row';
    document.body.classList.remove('map-focus');
    try { localStorage.setItem('malkuth.layout', 'row'); } catch { /* ignore */ }
  }
  // already picked: reopen its chat if you closed it; the map pick-out stays (a group, lots)
  if (id && id === store.selected) {
    if (!panel.isOpen) {
      const a = lookup(id);
      if (a) reopenPanel(a);
    }
    return;
  }
  if (!keepGroup || !id || !store.group?.includes(id)) setGroup(null);
  if (store.lot) pickOutLot();
  if (store.pickedLots.length) setPickedLots([]);
  store.hall = hall; // picked out by its lot's hall: the console shows the hall
  store.selected = id;
  world.selected = id;
  if (!id) {
    panel.close();
    updateInsets('smooth');
    render();
    return;
  }
  const a = lookup(id);
  if (!a) return;
  if (id) {
    // a pinned chat comes to the fore: its pinned copy goes, and whatever you were looking at stays put
    // (pinned, if it was)
    if (pins.some((p) => p.id === id)) unpin(id);
    setActivePanel(panel);
    // a pinned chat expanded alone would hide whoever you picked: it shrinks back beside them
    if (store.pinExpand === 'solo') for (const p of pins) if (p.reading === 'wide') { p.setReading('off'); savePins(); }
  }
  if (a.asleep) a.vs = a.rested ? 'rested' : 'asleep'; // (done with: its building stands as it was, not greyed)
  else {
    ack(id);
    a.vs = visualState(a);
  }
  panel.open(a);
  updateInsets();
  world.focusOn(id);
  render();
  revealInList(id); // (the Agents list follows the chat you've picked, wherever you picked it)
}

/**
 * Shuts the panel you're looking at. The map's pick-out stays: its rings, its lots, the console.
 * Returns whether it was open.
 */
function closePanel() {
  if (!panel.isOpen) return false;
  panel.close();
  updateInsets('smooth');
  render();
  return true;
}

/** Reopens the selected chat's panel and takes the keys, without letting the map pick-out go. */
function reopenPanel(a) {
  panel.open(a);
  setActivePanel(panel);
  if (!a.asleep) {
    ack(a.id);
    a.vs = visualState(a);
  }
  updateInsets();
  world.focusOn(a.id);
  render();
  revealInList(a.id);
}

/** A roster row's click: the selected chat, open, toggles off; otherwise pick it (reopens if it was shut). */
const rowTarget = (id) => id === store.selected && panel.isOpen ? null : id;

async function focusTerminal(id, from = panel) {
  const t = from || panel;
  // a session that's ended: the terminal it left open, if it did
  if (String(id).startsWith('sleep:')) {
    const r = await postJson('/api/sessions/terminal', { id, action: 'focus' }).catch(() => ({ ok: false, error: 'Server unreachable' }));
    if (r.ok) t.toast(r.opened ? 'Opened a terminal on its tmux session' : `Focused its terminal${r.workspace ? ` · workspace ${r.workspace}` : ''}`);
    else t.toast(r.error || 'Its terminal has been closed', true);
    return;
  }
  try {
    const r = await fetch(`/api/agents/${encodeURIComponent(id)}/focus`, { method: 'POST', headers: { 'x-malkuth': '1' } });
    const j = await r.json();
    if (j.ok && j.attached) t.toast(`Attached to its tmux session on ${j.attached}, over ssh`);
    else if (j.ok && j.opened) t.toast('Opened a terminal on its tmux session');
    else if (j.ok) t.toast(`Focused${j.workspace ? ` · workspace ${j.workspace}` : ''}${j.tmux ? ` · tmux pane ${j.tmux}` : ''}`);
    else t.toast(j.error || 'Could not focus the terminal', true);
  } catch {
    t.toast('Server unreachable', true);
  }
}

function cycle(dir) {
  if (!store.order.length) return;
  const i = store.order.findIndex((a) => a.id === store.selected);
  const next = store.order[(i + dir + store.order.length) % store.order.length];
  select(next.id);
}

function nextNeeding() {
  const needs = store.order.filter((a) => attentionKind(a));
  if (!needs.length) return;
  const i = needs.findIndex((a) => a.id === store.selected);
  select(needs[(i + 1) % needs.length].id);
}

export { select, closePanel, rowTarget, focusTerminal, cycle, nextNeeding };
