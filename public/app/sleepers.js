// Sleepers, history and resume.
// (Moved out of app.js as it was: see its head for the whole app.)
import { dayRecord, postJson, ago } from '../panel.js';
import { getTheme } from '../world.js';
import { store, panel, launchPrefs } from '../app.js';
import { $, save, load, tildify } from './util.js';
import { lookup } from './boxes.js';
import { pushWorld } from './themes.js';
import { pins, savePins, toast } from './panels.js';
import { render, toggleFold, setHistoryAxis } from './chrome.js';
import { axisOptions, HISTORY_AXES } from './sections.js';
import { select } from './selection.js';
import { openLaunch } from './launch.js';
import { frameGroup } from './groups.js';

function onSleepers(list) {
  const ids = new Set(list.map((r) => r.id));
  for (const [id, r] of store.records) {
    if (r.reason !== 'stopped' || ids.has(id)) continue;
    // no longer asleep on the map (put to rest or resumed): keep it reviewable if it's open
    if (id === store.selected || pins.some((p) => p.id === id)) store.records.set(id, { ...r, reason: 'history' });
    else store.records.delete(id);
  }
  store.sleepers = list.map((r) => ({ ...r, vs: 'asleep' }));
  for (const r of store.sleepers) store.records.set(r.id, r);
  pushWorld();
  if (store.selected && lookup(store.selected)) panel.update(lookup(store.selected), Date.now());
  const sleeping = pins.filter((p) => p.id.startsWith('sleep:') && lookup(p.id));
  for (const p of sleeping) p.update(lookup(p.id), Date.now());
  if (sleeping.length) savePins(); // (its title, now the list has it)
  render();
}

/**
 * The sessions done with (the server's rested: closed, put to rest, or asleep a week), whose buildings stand in a theme
 * that keeps them. Not in the list; a click on one's building opens it, as a sleeper.
 */
function onRested(list) {
  const ids = new Set(list.map((r) => r.id));
  for (const [id, r] of store.records) {
    if (r.reason !== 'rested' || ids.has(id)) continue;
    // its building taken down, or the session resumed: kept reviewable if it's open
    if (id === store.selected || pins.some((p) => p.id === id)) store.records.set(id, { ...r, rested: false, reason: 'history' });
    else store.records.delete(id);
  }
  store.rested = list.map((r) => ({ ...r, vs: 'rested' }));
  for (const r of store.rested) store.records.set(r.id, r);
  pushWorld();
  if (store.selected && lookup(store.selected)) panel.update(lookup(store.selected), Date.now());
  render(); // (a lot's card, and its halls' counts, follow: a building taken down is one less standing)
}

/** Takes the building of a session done with down (the city's tower, the park's ride): it stays in History. */
async function demolish(rec) {
  const r = await postJson('/api/sessions/demolish', { id: rec.id }).catch(() => ({ ok: false }));
  toast(r.ok ? `${rec.title || rec.name || 'Its building'}: taken down (still in History)` : r.error || 'Server unreachable', !r.ok);
}

const bannerSig = () => store.sleepers.filter((r) => r.reason === 'stopped').map((r) => r.key).sort().join('|');

function renderBanner() {
  const el = $('#banner');
  const stopped = store.sleepers.filter((r) => r.reason === 'stopped');
  const show = stopped.length > 0 && localStorage.getItem('malkuth.bannerHidden') !== bannerSig();
  el.hidden = !show;
  document.body.classList.toggle('has-banner', show);
  if (!show) return;
  const mid = stopped.filter((r) => r.outcome === 'mid-task').length;
  const waiting = stopped.filter((r) => r.outcome === 'asked' || r.outcome === 'blocked').length;
  const when = Math.max(...stopped.map((r) => r.sleptAt || 0));
  const parts = [mid && `${mid} mid-task`, waiting && `${waiting} waiting on you`].filter(Boolean).join(', ');
  const html = `<span class="moon">☾</span>
    <span class="b-text"><b>${stopped.length} agent${stopped.length === 1 ? ' was' : 's were'} running</b> when malkuth last stopped${when ? ` (${ago(Date.now() - when)} ago)` : ''}${parts ? ` · ${parts}` : ''}.</span>
    <button data-b="resume" class="primary">Resume all</button>
    <button data-b="review">Review</button>
    <button data-b="rest" title="Stop showing them (they stay in History)">Put to rest</button>
    <button data-b="hide" class="icon" title="Hide this banner" aria-label="Hide">×</button>`;
  if (el.dataset.html !== html) {
    el.innerHTML = html;
    el.dataset.html = html;
  }
}

/**
 * Resume here: a session that's ended, picked back up in the terminal it left open. Typed at its tmux pane's prompt, or
 * the command put on the clipboard and its window focused, to paste at its prompt.
 */
async function resumeHere(rec, from = panel) {
  const r = await postJson('/api/sessions/terminal', { id: rec.id, action: 'resume' }).catch(() => ({ ok: false, error: 'Server unreachable' }));
  if (!r.ok) { from.toast(r.error || 'Could not resume it there', true); return; }
  const name = rec.title || rec.name || 'it';
  if (r.how === 'typed') { toast(`Resuming ${name} in its terminal`); return; }
  if (r.how === 'line') {
    // no clipboard on the server's side: the page's, then the window
    let copied = false;
    try { await navigator.clipboard.writeText(r.line); copied = true; } catch { /* below: the line, to copy by hand */ }
    await postJson('/api/sessions/terminal', { id: rec.id, action: 'focus' }).catch(() => ({}));
    if (!copied) { toast(`Run this at its prompt: ${r.line}`, true); return; }
  }
  toast(`Copied the resume command: paste it at its prompt (${r.line})`);
}

async function resumeOne(rec, openTerminal) {
  const r = await postJson('/api/sessions/resume', { id: rec.id, openTerminal }).catch(() => ({ ok: false, error: 'Server unreachable' }));
  if (!r.ok) {
    panel.toast(r.error || 'Could not resume', true);
    return;
  }
  toast(`Resuming ${rec.title || rec.name} · tmux session “${r.session}”`);
  store.pending = { session: r.session };
  setTimeout(() => {
    if (store.pending?.session !== r.session) return;
    store.pending = null;
    toast(`“${r.session}” hasn't shown up yet. It may still be loading, or it exited right away.`, true);
  }, 30000);
}

/**
 * Forks a session: the whole of it, or (with `before`, a message's locator) the history up to that message. The
 * parent is left alone; the fork opens as a chat of its own.
 */
async function forkOne(rec, openTerminal, before) {
  const r = await postJson('/api/sessions/fork', { id: rec.id, openTerminal, before: before || null }).catch(() => ({ ok: false, error: 'Server unreachable' }));
  if (!r.ok) {
    panel.toast(r.error || 'Could not fork it', true);
    return r;
  }
  const name = rec.title || rec.name || 'it';
  toast(before ? `Forking ${name} from before that message · tmux session “${r.session}”` : `Forking ${name} · tmux session “${r.session}”`);
  store.pending = { session: r.session };
  setTimeout(() => {
    if (store.pending?.session !== r.session) return;
    store.pending = null;
    toast(`“${r.session}” hasn't shown up yet. It may still be loading, or it exited right away.`, true);
  }, 30000);
  return r;
}

/** Roll the same session back before a message. Its id, row, group and pins stay; only its history (and optionally files) move. */
async function rollbackOne(rec, { before, files = false, openTerminal = true } = {}, from = panel) {
  const name = rec.title || rec.name || 'it';
  from.toast(`Rolling back ${name}…`);
  const r = await postJson('/api/sessions/rollback', { id: rec.id, before, files, openTerminal }).catch(() => ({ ok: false, error: 'Server unreachable' }));
  if (!r.ok) {
    from.toast(r.error || 'Could not roll it back', true);
    return r;
  }
  toast(`Rolled back ${name} to before that message${files ? ' · chat and files' : ' · conversation only'}`);
  if (r.resumeError) from.toast(`Rolled back, but bringing ${name} back up failed: ${r.resumeError}`, true);
  else if (r.session) {
    // A chat that was running comes back up under the same id: say where, and watch for it showing up.
    toast(`${name} is back up · tmux session "${r.session}"`);
    store.pending = { session: r.session };
    setTimeout(() => {
      if (store.pending?.session !== r.session) return;
      store.pending = null;
      toast(`"${r.session}" hasn't shown up yet. It may still be loading, or it exited right away.`, true);
    }, 30000);
  }
  if (store.selected === rec.id) panel.wake();
  if (store.rtab === 'history') loadHistory();
  return r;
}

async function dismiss(rec) {
  const r = await postJson('/api/sessions/dismiss', { id: rec.id }).catch(() => ({ ok: false }));
  const stays = getTheme().keepsRested && getTheme().copy?.standing;
  if (r.ok) toast(`${rec.title || rec.name} put to rest${stays ? `: ${stays}` : ''} (still in History)`);
}

// roster tabs: live agents vs. history
async function loadHistory() {
  try {
    const j = await (await fetch('/api/history')).json();
    store.history = j.sessions || [];
    for (const r of store.history) if (!r.liveId && !store.records.get(r.id)?.reason?.match(/stopped|exited|rested/)) store.records.set(r.id, { ...r, vs: 'asleep' });
    render();
  } catch { /* try again on next open */ }
}
let historyTimer = null;
function setRosterTab(tab) {
  store.rtab = tab;
  for (const b of document.querySelectorAll('.r-tabs [data-rtab]')) b.classList.toggle('on', b.dataset.rtab === tab);
  $('#roster-list').hidden = tab !== 'agents';
  document.querySelector('#roster .r-bar').hidden = tab !== 'agents'; // (the Agents list's Sections: History has its own)
  $('#history').hidden = tab !== 'history';
  $('#day').hidden = tab !== 'day';
  clearInterval(historyTimer);
  if (tab === 'history') {
    if (!store.history.length) $('#history-list').innerHTML = '<li class="empty">Reading your session logs…</li>';
    loadHistory();
    historyTimer = setInterval(loadHistory, 30000);
    $('#h-filter').focus();
  }
  if (tab === 'day') {
    loadDay();
    historyTimer = setInterval(() => loadDay(), 120000);
  }
  render();
}
async function loadDay() {
  const want = store.dayDate || '';
  const mode = store.dayMode;
  try {
    const j = await (await fetch(`/api/${mode}${want ? `?date=${encodeURIComponent(want)}` : ''}`)).json();
    if (want !== (store.dayDate || '') || mode !== store.dayMode) return; // changed while we were reading
    const result = j.ok ? j : { error: j.error || `Could not read that ${mode}` };
    if (mode === 'week') store.week = result;
    else store.day = result;
    if (j.ok) {
      $('#d-date').value = mode === 'week' ? want || j.today : j.date;
      $('#d-date').max = j.today;
      $('#d-next').disabled = (mode === 'week' ? j.end : j.date) >= j.today;
      for (const s of j.sessions || []) {
        const id = `sleep:${s.key}`;
        if (!s.liveId && !store.records.has(id)) store.records.set(id, dayRecord(s));
      }
    }
  } catch {
    if (mode === 'week') store.week = { error: 'Server unreachable' };
    else store.day = { error: 'Server unreachable' };
  }
  render();
}
function setDay(date) {
  store.dayDate = date;
  store.day = null;
  store.week = null;
  render();
  loadDay();
}
function showDayMode(mode) {
  for (const b of document.querySelectorAll('.d-mode [data-dmode]')) b.classList.toggle('on', b.dataset.dmode === mode);
  $('#d-prev').title = mode === 'week' ? 'Week before' : 'Day before';
  $('#d-next').title = mode === 'week' ? 'Week after' : 'Day after';
}
function setDayMode(mode) {
  store.dayMode = mode;
  save('malkuth.dayMode', mode);
  showDayMode(mode);
  setDay(store.dayDate);
}
const shiftDay = (date, n) => {
  const d = new Date(`${date}T12:00:00`);
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const shownDate = () => $('#d-date').value || store.day?.date || null;
const step = () => (store.dayMode === 'week' ? 7 : 1);

/** The banner's buttons, the history's filter and list, and the day's controls (its mode, the dates, its notes). (Once, as the page loads: app.js.) */
function bindSleepers() {
  $('#banner').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-b]');
    if (!b) return;
    const stopped = store.sleepers.filter((r) => r.reason === 'stopped');
    if (b.dataset.b === 'hide') { localStorage.setItem('malkuth.bannerHidden', bannerSig()); render(); }
    else if (b.dataset.b === 'review') { if (stopped[0]) select(stopped[0].id); }
    else if (b.dataset.b === 'rest') {
      if (confirm(`Put ${stopped.length} sleeping agent${stopped.length === 1 ? '' : 's'} to rest? They stay in History and can still be resumed from there.`)) {
        await postJson('/api/sessions/dismiss', { all: true });
      }
    } else if (b.dataset.b === 'resume') {
      const openTerminal = localStorage.getItem('malkuth.resumeTerminal') !== '0';
      b.disabled = true;
      let ok = 0;
      for (const r of stopped) {
        toast(`Resuming ${ok + 1}/${stopped.length}: ${r.title || r.name}…`);
        const res = await postJson('/api/sessions/resume', { id: r.id, openTerminal }).catch(() => ({ ok: false, error: 'Server unreachable' }));
        if (res.ok) ok++;
        else toast(`${r.title || r.name}: ${res.error}`, true);
        await new Promise((d) => setTimeout(d, 400));
      }
      b.disabled = false;
      if (ok) toast(`Resumed ${ok} of ${stopped.length}. They'll wake up on the map in a moment.`);
    }
  });
  for (const b of document.querySelectorAll('.r-tabs [data-rtab]')) b.addEventListener('click', () => setRosterTab(b.dataset.rtab));
  $('#h-filter').addEventListener('input', render);
  $('#h-filter').addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.target.value = ''; e.target.blur(); render(); } });
  $('#h-sections').innerHTML = axisOptions(HISTORY_AXES, store.historySections);
  $('#h-sections').addEventListener('change', (e) => setHistoryAxis(e.target.value));
  $('#history-list').addEventListener('click', (e) => {
    const head = e.target.closest('.s-head');
    if (head?.dataset.group && !e.target.closest('.s-caret')) { frameGroup(head.dataset.group); return; } // (a group's: the map round to its chats; its caret folds)
    if (head) { toggleFold('history', store.historySections, head.dataset.key); return; } // fold or open the section
    const row = e.target.closest('.agent-row');
    if (row) select(row.dataset.id === store.selected ? null : row.dataset.id);
  });

  // the Day tab: one day's sessions per project or per group (or a week of agent time, cut the same way), and an
  // agent that drafts notes from a day
  store.dayMode = load('malkuth.dayMode', 'day') === 'week' ? 'week' : 'day';
  for (const b of document.querySelectorAll('.d-mode [data-dmode]')) b.addEventListener('click', () => setDayMode(b.dataset.dmode));
  showDayMode(store.dayMode);
  if (store.dayBy !== 'group' && store.dayBy !== 'project') store.dayBy = load('malkuth.dayBy', 'project') === 'group' ? 'group' : 'project';
  $('#d-by').value = store.dayBy;
  $('#d-by').addEventListener('change', (e) => {
    store.dayBy = e.target.value === 'group' ? 'group' : 'project';
    save('malkuth.dayBy', store.dayBy);
    render(); // (the day already read cuts both ways; no need to read it again)
  });
  $('#d-prev').addEventListener('click', () => shownDate() && setDay(shiftDay(shownDate(), -step())));
  $('#d-next').addEventListener('click', () => shownDate() && setDay(shiftDay(shownDate(), step())));
  $('#d-date').addEventListener('change', (e) => e.target.value && setDay(e.target.value));
  $('#day-list').addEventListener('click', (e) => {
    const bar = e.target.closest('.w-bar[data-date]');
    if (bar && !bar.disabled) { store.dayDate = bar.dataset.date; setDayMode('day'); return; }
    const row = e.target.closest('.agent-row');
    if (row) select(row.dataset.id === store.selected ? null : row.dataset.id);
  });
  $('#d-notes').addEventListener('click', async () => {
    const b = $('#d-notes');
    b.disabled = true;
    try {
      const r = await postJson('/api/day/notes', { date: (store.dayMode === 'day' && store.day?.date) || shownDate() || undefined }).catch(() => ({ ok: false, error: 'Server unreachable' }));
      if (!r.ok) { toast(r.error || 'Could not build the digest', true); return; }
      toast(`Saved the day's digest to ${tildify(r.digest)}`);
      await openLaunch(launchPrefs.notesDir || r.notesDir || '', { prompt: r.prompt, name: r.name, notes: true });
    } finally {
      b.disabled = false;
    }
  });
}

export { onSleepers, onRested, renderBanner, resumeHere, resumeOne, forkOne, rollbackOne, dismiss, demolish, setRosterTab, bindSleepers };
