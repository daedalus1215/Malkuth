// "Needs you" bookkeeping: which chats want you, and for how long.
// (Moved out of app.js as it was: see its head for the whole app.)
import { BUSY, getTheme } from '../world.js';
import { dayRecord } from '../panel.js';
import { store, world, panel } from '../app.js';
import { save, DONE_WINDOW_MS } from './util.js';
import { lookup } from './boxes.js';
import { pushWorld } from './themes.js';
import { pins, openPin, unpin, savePins, flagChat, unflagStale, toast, exitedRecord, noteFinished } from './panels.js';
import { render, updateInsets } from './chrome.js';
import { select } from './selection.js';
import { chime } from './notify.js';
import { alertFor } from './music.js';
import { startBuild } from './town.js';
import { attentionKind as attentionKindOf, attentionList as attentionListOf, attentionWhy as attentionWhyOf } from './attention.js';
import { isFinishedUnacked } from './verify.js';
import { escalationSteps, dueEscalations } from './escalate.js';

function finishedAt(a) {
  if (store.finished.has(a.id)) return store.finished.get(a.id);
  return a.lastPrompt ? a.lastActivityAt || a.stateSince || 0 : 0;
}

function visualState(a) {
  if (a.state !== 'idle') return a.state;
  const f = finishedAt(a);
  // A finished agent stops shouting after a while; one that asked you something waits until you look.
  const fresh = a.question || Date.now() - f < DONE_WINDOW_MS;
  return f > 0 && fresh && f > (store.acked[a.id] || 0) ? 'done' : 'idle';
}


/** A done row's life (§8): finished (this page saw it go idle) and not opened since — no fresh-window expiry. */
function finishedUnacked(a) {
  return isFinishedUnacked(a, store.finished.get(a?.id) || 0, a ? store.acked[a.id] || 0 : 0);
}

// The attention set with §8's done lifetime (§6.1 set, §8 row life).
function attentionKind(a) { return attentionKindOf(a, finishedUnacked(a)); }
function attentionList(agents) { return attentionListOf(agents, finishedUnacked); }
function attentionWhy(a) { return attentionWhyOf(a, finishedUnacked(a)); }

/** When this agent entered its attention state (ms timestamp), for the drawer's age label. */
function attentionAgeMs(a) {
  const kind = attentionKind(a);
  if (kind === 'stuck') return a.stuck?.since || a.stateSince || 0;
  if (kind === 'done') return finishedAt(a) || a.stateSince || 0;
  return a.stateSince || a.lastActivityAt || 0;
}

// Escalation episodes (§10): session-only — a reload forgets them, and the drawer is the visual return.
const escalations = new Map(); // `${id}:${kind}` -> { id, kind, at, fired, pair?, other? }

function startEscalation(a, kind, extra = {}) {
  if (!escalationSteps(kind).length) return; // done/error never escalate
  escalations.set(`${a.id}:${kind}`, { id: a.id, kind, at: Date.now(), fired: 0, ...extra });
}

/** Stops a Chat's escalations: on ack/open, and on its Feed's epoch reset (via panels' hook). */
function stopEscalations(id) {
  if (!id) return;
  for (const key of escalations.keys()) if (key.startsWith(`${id}:`)) escalations.delete(key);
}

const escalationApplies = (a, ep) => {
  if (ep.kind === 'blocked') return a.vs === 'blocked';
  if (ep.kind === 'stuck') return !!a.stuck;
  if (ep.kind === 'conflict') return (a.conflicts || []).some((c) => [a.id, c.id].sort().join('|') === ep.pair);
  return false;
};

/** Fires each due repeat (§10) through alertFor — same toggles, same unfocused-only notification. */
function tickEscalations(now = Date.now()) {
  for (const [key, ep] of [...escalations]) {
    const a = lookup(ep.id);
    if (!a || !escalationApplies(a, ep)) { escalations.delete(key); continue; } // state change stops it
    const due = dueEscalations(ep, now);
    while (ep.fired < due) { ep.fired++; alertFor(a, ep.kind, ep.other || null); }
    if (ep.fired >= escalationSteps(ep.kind).length) escalations.delete(key); // then quiet forever
  }
}

function ack(id) {
  store.acked[id] = Date.now();
  save('malkuth.acked', store.acked);
  stopEscalations(id); // (§10: ack/open stops escalation)
}

/**
 * A name given in a panel (or given back, name null), shown at once in the copies the page keeps of sessions: the
 * Day list, History, and the record a past session's panel and console read. Those aren't fetched again for minutes,
 * if ever, so without this the Day row keeps the old name and a past session's panel flips back to it.
 */
function showRenamed(a, name) {
  const same = (r) => r.id === a.id || (a.key && r.key === a.key) || (r.liveId && r.liveId === a.id);
  const rename = (r) => {
    const own = r.renamed ? r.ownTitle ?? null : r.title ?? null; // the harness's own title, under any rename
    return name ? { ...r, title: name, ownTitle: own, renamed: true } : { ...r, title: own, ownTitle: own, renamed: false };
  };
  const rec = store.records.get(a.id);
  if (rec) store.records.set(a.id, rename(rec));
  if (store.day?.sessions) store.day = { ...store.day, sessions: store.day.sessions.map((s) => (same(s) ? rename(s) : s)) };
  store.history = store.history.map((r) => (same(r) ? rename(r) : r));
  render();
}

/** Has it something you've already looked at, that marking it unread would flag again? */
function canUnread(a) {
  if (!a || a.asleep || a.state !== 'idle') return false;
  const f = finishedAt(a);
  return f > 0 && (a.question || Date.now() - f < DONE_WINDOW_MS) && f <= (store.acked[a.id] || 0);
}

/** Undo looking at it: its ! or ? comes back. It's let go too, since watching it would clear the flag again. */
function markUnread(id) {
  const a = lookup(id);
  if (!canUnread(a)) { toast('Nothing to mark unread: it has no recent finish or question', true); return; }
  store.acked[id] = finishedAt(a) - 1;
  save('malkuth.acked', store.acked);
  if (store.selected === id) select(null);
  else if (pins.some((p) => p.id === id)) unpin(id); // watching it would ring the bell again
  a.vs = visualState(a);
  render();
  pushWorld();
  toast(`Marked ${a.title || a.name} unread`);
}

const watching = (id) => (store.selected === id || pins.some((p) => p.id === id)) && document.visibilityState === 'visible' && document.hasFocus();

function onAgents(list) {
  const now = Date.now();
  const prevById = store.byId;
  let arrivals = 0;
  for (const a of list) {
    const prev = store.prev.get(a.id);
    if (!store.first && prev && BUSY.has(prev) && a.state === 'idle') { store.finished.set(a.id, now); noteFinished(a); } // (§8: its panel's Feed gets the completion marker)
    if (watching(a.id)) ack(a.id);
    const before = store.byId.get(a.id)?.vs;
    a.vs = visualState(a);
    if (!store.first && before !== a.vs) {
      if (a.vs === 'blocked') { alertFor(a, 'blocked'); startEscalation(a, 'blocked'); }
      else if (a.vs === 'done') alertFor(a, 'done');
      else if (a.vs === 'error' && before) alertFor(a, 'error'); // (§10: error gains the desktop alert + Space cycle)
    }
    if (!store.first) {
      // an open chat you're not in: it finished, asked, or needs you (a watched one is seen at once, so no alert)
      if (a.vs === 'blocked' && before !== 'blocked') flagChat(a, 'blocked');
      else if (prev && BUSY.has(prev) && a.state === 'idle') flagChat(a, a.question ? 'question' : 'done');
    }
    if (!store.first && !prevById.has(a.id) && !a.id.startsWith('sleep:')) arrivals++;
    // newly stuck, or newly editing the same files as another (told once per pair, not once per side)
    const wasStuck = prevById.get(a.id)?.stuck?.kind;
    if (!store.first && a.stuck && a.stuck.kind !== wasStuck) { alertFor(a, 'stuck'); startEscalation(a, 'stuck'); }
    for (const c of a.conflicts || []) {
      if (c.kind !== 'file') continue;
      const pair = [a.id, c.id].sort().join('|');
      if (!store.clashes.has(pair) && !store.first) { alertFor(a, 'conflict', c); startEscalation(a, 'conflict', { pair, other: c }); }
      store.clashes.add(pair);
    }
    store.prev.set(a.id, a.state);
  }
  const ids = new Set(list.map((a) => a.id));
  for (const id of store.prev.keys()) if (!ids.has(id)) store.prev.delete(id);
  store.agents = list;
  store.byId = new Map(list.map((a) => [a.id, a]));
  store.first = false;
  if (arrivals) chime('start');
  pushWorld();
  // the pinned chats, kept live beside the one you're looking at (the first tick: bring back the ones kept)
  if (!store.pinsRestored) {
    store.pinsRestored = true;
    for (const id of store.pinned) {
      let a = lookup(id);
      // a sleeping session's pin: its record, from what we kept of it, until the sleepers' list has it
      if (!a && id.startsWith('sleep:')) {
        a = { ...dayRecord({ key: id.slice(6), title: store.pinMeta[id]?.title || 'Session' }), reason: 'exited' };
        store.records.set(id, a);
      }
      if (!a || !openPin(a, undefined, { quiet: true })) store.pinned = store.pinned.filter((x) => x !== id); // gone, or the lot's full
    }
    savePins();
    if (pins.length) updateInsets('none'); // place them side by side
  }
  for (const p of [...pins]) {
    const a = store.byId.get(p.id);
    if (a) { p.update(a, now); continue; }
    if (p.id.startsWith('sleep:')) {
      // asleep: it woke (the live agent takes the pin), or it reads on from disk
      const woke = list.find((x) => x.key && `sleep:${x.key}` === p.id);
      if (woke) { p.open(woke); savePins(); } else if (lookup(p.id)) p.update(lookup(p.id), now);
      continue;
    }
    // it exited: the pin stays, reading the session from disk, with a Resume button (or ends, if there's no session)
    const gone = prevById.get(p.id);
    if (gone?.key) { p.open(exitedRecord(gone)); savePins(); } else unpin(p.id);
  }
  unflagStale();
  if (store.selected && !store.selected.startsWith('sleep:')) {
    const a = store.byId.get(store.selected);
    const gone = prevById.get(store.selected);
    if (a) { if (panel.isOpen) panel.update(a, now); }
    else if (gone?.key) {
      // It exited while you were looking: keep the panel, now reading from disk, with a Resume button.
      select(exitedRecord(gone).id);
    } else panel.markGone();
  }
  render();
  // The sleeping/past session you're looking at woke up: switch to the live agent.
  if (store.selected?.startsWith('sleep:')) {
    const woke = list.find((a) => a.key && `sleep:${a.key}` === store.selected);
    if (woke) select(woke.id);
  }
  // An agent we just launched has shown up: open it.
  if (store.pending) {
    const hit = list.find((a) => a.control?.session === store.pending.session);
    if (hit) {
      store.pending = null;
      select(hit.id);
      // a theme where what an agent builds is put down where you want it (the park's ride): that, next
      if (getTheme().placeOnLaunch) setTimeout(() => startBuild(hit.id), 400);
    }
  }
}

/** Once a minute: what still needs you, and what finished long enough ago to stop shouting. (Once, as the page loads: app.js.) */
function bindNeeds() {
  // Re-evaluate time-based things (the 45 min window, "for 3m" labels) once a second.
  setInterval(() => {
    let changed = false;
    for (const a of store.agents) {
      const vs = visualState(a);
      if (vs !== a.vs) { a.vs = vs; changed = true; }
    }
    tickEscalations(); // (§10 repeats: +5/+15/+60 needs-you, +15 stuck/conflict, then quiet)
    if (changed) pushWorld();
    if (store.selected && lookup(store.selected)) panel.update(lookup(store.selected), Date.now());
    for (const p of pins) { const a = lookup(p.id); if (a) p.update(a, Date.now()); } // the pinned chats' "for Xm" labels
    render();
  }, 1000);
}

export { visualState, ack, showRenamed, canUnread, markUnread, onAgents, bindNeeds, attentionKind, attentionList, attentionAgeMs, attentionWhy, finishedAt, stopEscalations };
