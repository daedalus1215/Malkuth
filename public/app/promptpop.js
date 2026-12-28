// The prompt history popover (docs/specs/chat-list.md §10.4): over a chat's message box, opened by the ⌃ caret at the
// box's left or Ctrl+↑ in it. What you've said, newest first under a header for each day, searched as you type, in
// two views, This chat and All chats; a pick replaces the box's text and leaves what it replaced as the draft ↓
// brings back. What it lists comes from prompthistory.js over the days' range route, read once a minute at most.
// A third tab, Saved, is the Library (#70, app/library.js): your saved prompts, picked the same way, each with a menu.
// From an issue… (#72) turns Saved into a search of the chat's repo's issues; Enter reads one into a new prompt.
import { store, panel as mainPanel } from '../app.js';
import { esc, setLastThree } from '../panel.js';
import { chatsOf, chatFor, searchRows, daySections, chainPrompts, lastPrompts } from '../prompthistory.js';
import { load, save } from './util.js';
import { savedParts, fromFile, issueButton, issueRow } from '../saved.js';
import { library, readLibrary, onLibraryChange, projectOf, usePrompt, askSave, openEditor, openRowMenu, closeRowMenu, renameInPlace, savePrompt, issueCheck, issueSearch, issueFetch } from './library.js';
import { toast } from './panels.js';

const DAYS = 60; // the most /api/days gives at once
const FRESH_MS = 60e3;

// ---------- the store: the days' prompts, joined into chats ----------

let cache = null; // { at, chats }
let loading = null;

/** The chats with what was said in them, from the days (cached for a minute; `fresh` reads again). */
export function promptChats(fresh = false) {
  if (!fresh && cache && Date.now() - cache.at < FRESH_MS) return Promise.resolve(cache.chats);
  if (loading) return loading;
  loading = fetch(`/api/days?days=${DAYS}`)
    .then((r) => r.json())
    .then((j) => {
      if (j.ok === false) throw new Error(j.error || 'Could not read the days');
      cache = { at: Date.now(), chats: chatsOf(j, store.groups) };
      return cache.chats;
    })
    .finally(() => { loading = null; });
  return loading;
}

/** A chat's newest 200 prompts, oldest first, for its box's ↑ (§10.3). */
export const chainOf = (key) => promptChats().then((c) => chainPrompts(chatFor(c, key))).catch(() => []);
/** A chat's last three prompts, newest first, for its row's last-prompt line (§10.5). */
export const lastThreeOf = (key) => promptChats().then((c) => lastPrompts(chatFor(c, key))).catch(() => []);

// ---------- the popover ----------

let els = null;
let panel = null; // the Panel whose box it's over
let scope = 'chat'; // 'chat' | 'all' | 'saved'
let contentFilter = ['you', 'agents', 'both'].includes(load('malkuth.promptFilter', 'both')) ? load('malkuth.promptFilter', 'both') : 'both'; // §9
let chats = [];
let rows = [];
let cur = 0;
let issues = null; // From an issue…: { dir, repo, seq, busy, error } while Saved is searching issues
const checked = new Map(); // folder → what gh said of it, once known (the button's state)
let searchTimer = 0;

const clock = (t) => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

function dom() {
  if (els) return els;
  const el = document.createElement('div');
  el.id = 'prompt-pop';
  el.hidden = true;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', 'Prompt history');
  el.innerHTML = `
    <div class="pp-top">
      <div class="pp-scopes" role="tablist" aria-label="Which prompts">
        <button type="button" role="tab" data-scope="chat">This chat</button>
        <button type="button" role="tab" data-scope="all">All chats</button>
        <button type="button" role="tab" data-scope="saved">Saved</button>
      </div>
      <input class="pp-q" type="search" placeholder="Search prompts and replies…" autocomplete="off" spellcheck="false" aria-label="Search prompts and replies">
      <button type="button" class="pp-x" aria-label="Close" title="Close (Esc)">×</button>
    </div>
    <div class="pp-filter" role="group" aria-label="Whose words to search">
      <span>Show</span>
      <button type="button" data-filter="you" aria-pressed="false">You</button>
      <button type="button" data-filter="agents" aria-pressed="false">Agents</button>
      <button type="button" data-filter="both" aria-pressed="true">Both</button>
    </div>
    <div class="pp-sub"></div>
    <div class="pp-list" role="listbox" aria-label="Prompts"></div>
    <div class="pp-foot"><span class="pp-hint"></span><span class="pp-count"></span></div>`;
  document.body.appendChild(el);
  els = { el, hint: el.querySelector('.pp-hint'), q: el.querySelector('.pp-q'), sub: el.querySelector('.pp-sub'), list: el.querySelector('.pp-list'), count: el.querySelector('.pp-count'), filter: el.querySelector('.pp-filter') };
  els.filter.addEventListener('click', (e) => {
    const b = e.target.closest('[data-filter]');
    if (!b) return;
    contentFilter = b.dataset.filter;
    save('malkuth.promptFilter', contentFilter);
    cur = 0;
    draw();
    els.q.focus();
  });
  el.querySelector('.pp-scopes').addEventListener('click', (e) => {
    const b = e.target.closest('[data-scope]');
    if (b) { setScope(b.dataset.scope); els.q.focus(); }
  });
  el.querySelector('.pp-x').addEventListener('click', () => closePrompts(true));
  els.q.addEventListener('input', () => {
    cur = 0;
    if (issues) { clearTimeout(searchTimer); searchTimer = setTimeout(findIssues, 300); return; }
    draw();
  });
  els.q.addEventListener('keydown', keydown);
  els.list.addEventListener('pointerdown', (e) => e.preventDefault()); // (the search keeps the focus)
  els.list.addEventListener('click', (e) => {
    const r = e.target.closest('[data-i]');
    if (!r) return;
    const i = Number(r.dataset.i);
    if (e.target.closest('.pp-more')) { cur = i; mark(); rowMenu(i, e.target.closest('.pp-more')); return; }
    if (e.target.closest('.pp-save')) { saveRow(i); return; }
    pick(i);
  });
  els.list.addEventListener('contextmenu', (e) => {
    const r = e.target.closest('[data-i]');
    if (!r || scope !== 'saved') return;
    e.preventDefault();
    cur = Number(r.dataset.i);
    mark();
    rowMenu(cur, null, e.clientX, e.clientY);
  });
  els.sub.addEventListener('click', (e) => {
    if (e.target.closest('.pp-new')) { const p = panel; closePrompts(false); openEditor(null, projectOf(p?.agent)); }
    if (e.target.closest('.pp-issue:not(:disabled)')) openIssues();
    if (e.target.closest('.pp-back')) leaveIssues();
  });
  // a .md or .txt dropped on it: a saved prompt each (no other files)
  el.addEventListener('dragover', (e) => {
    if (![...(e.dataTransfer?.types || [])].includes('Files')) return;
    e.preventDefault();
    el.classList.add('drop');
  });
  el.addEventListener('dragleave', (e) => { if (!el.contains(e.relatedTarget)) el.classList.remove('drop'); });
  el.addEventListener('drop', (e) => {
    e.preventDefault();
    el.classList.remove('drop');
    dropFiles([...(e.dataTransfer?.files || [])]);
  });
  onLibraryChange(() => { if (promptsOpen() && scope === 'saved') draw(); });
  document.addEventListener('pointerdown', (e) => {
    if (el.hidden || el.contains(e.target) || e.target.closest?.('#c-hist, #pp-menu, #pp-edit, #toast')) return;
    closePrompts(false);
  }, true);
  window.addEventListener('resize', () => { if (!el.hidden) place(); });
  return els;
}

function keydown(e) {
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (issues) leaveIssues(); else closePrompts(true); return; }
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    if (!rows.length) return;
    cur = Math.max(0, Math.min(rows.length - 1, cur + (e.key === 'ArrowDown' ? 1 : -1)));
    mark();
    return;
  }
  if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); pick(cur); return; }
  if ((e.key === 'F10' && e.shiftKey) || e.key === 'ContextMenu') {
    if (scope !== 'saved' || !rows[cur]) return;
    e.preventDefault();
    rowMenu(cur, els.list.querySelector('.pp-row.cur .pp-more'), 0, 0, true);
    return;
  }
  if (e.key === 'Tab' && !e.altKey && !e.ctrlKey) {
    e.preventDefault();
    const order = ['chat', 'all', 'saved'];
    setScope(order[(order.indexOf(scope) + (e.shiftKey ? 2 : 1)) % 3]);
  }
}

function setScope(s) {
  scope = s;
  issues = null;
  cur = 0;
  save('malkuth.promptTab', s === 'saved' ? 'saved' : 'chat'); // it opens on Saved again if that's where you were
  draw();
}

/** Sits over the box's row of controls, as wide as it, its foot on the box's top. */
function place() {
  const row = panel?.root.querySelector('.compose-row');
  if (!row) return;
  const r = row.getBoundingClientRect();
  Object.assign(els.el.style, { left: `${r.left}px`, width: `${r.width}px`, bottom: `${window.innerHeight - r.top + 6}px` });
}

function heading() {
  if (scope === 'saved' && issues) {
    return `<span>Issues of ${esc(issues.repo)} · open first · Enter reads one into a new prompt</span><button type="button" class="pp-back" title="Back to your saved prompts (Esc)">← Saved</button>`;
  }
  if (scope === 'saved') {
    const n = library().length;
    const dir = projectOf(panel?.agent);
    const b = issueButton(dir, dir ? checked.get(dir) : null);
    return `<span>Your Library · ${n} saved · drop a .md or .txt here to save it</span>`
      + `<button type="button" class="pp-issue" title="${esc(b.title)}"${b.disabled ? ' disabled' : ''}>From an issue…</button>`
      + `<button type="button" class="pp-new">New prompt…</button>`;
  }
  if (scope === 'all') return `Every chat's prompts, interleaved by time · the last ${DAYS} days`;
  const c = chatFor(chats, panel?.agent?.key);
  if (!c) return 'Nothing said in this chat yet';
  const n = c.keys.length;
  const how = c.joined === 'group' ? `${n} session${n === 1 ? '' : 's'} of its group ${c.groupName}` : c.joined === 'clear' ? `${n} sessions, joined across /clear` : 'one session';
  return [c.name, c.project, how].filter(Boolean).map(esc).join(' · ');
}

const ORIGIN = { typed: ['✎', 'typed'], history: ['↺', 'from your prompt history'], file: ['▤', 'from a file'], granola: ['◎', 'from Granola'], issue: ['#', 'from an issue'] };

function drawSaved() {
  const parts = savedParts(library(), { project: projectOf(panel?.agent), q: els.q.value, order: store.savedOrder });
  rows = parts.flatMap((x) => x.rows).map((p) => ({ saved: p, text: p.text }));
  const n = rows.length;
  els.count.textContent = `${n} saved prompt${n === 1 ? '' : 's'}`;
  els.hint.textContent = '↑↓ move · Enter puts it in the box · Shift+F10 its menu · Esc close';
  if (!n) {
    els.list.innerHTML = `<div class="pp-empty">${els.q.value.trim() ? 'No saved prompt matches that.' : 'Nothing saved yet: Save by the box (Ctrl+S), Save on a prompt you said, or New prompt….'}</div>`;
    return;
  }
  let i = 0;
  const row = (p) => {
    const [sign, about] = ORIGIN[p.origin] || ORIGIN.typed;
    const line = p.text.split('\n').find((l) => l.trim()) || '';
    return `<div class="pp-row pp-saved" role="option" data-i="${i++}"><span class="pp-name">${esc(p.name)}</span><span class="pp-line">${esc(line)}</span>`
      + `<span class="pp-origin" title="${esc(about)}">${sign}</span><button type="button" class="pp-more" aria-label="Its menu" title="Its menu (Shift+F10)">⋯</button></div>`;
  };
  els.list.innerHTML = parts.map((x) => `<div class="pp-day">${esc(x.label)}</div>${x.rows.map(row).join('')}`).join('');
  mark();
}

function draw() {
  for (const b of els.el.querySelectorAll('[data-scope]')) b.setAttribute('aria-selected', String(b.dataset.scope === scope));
  els.filter.hidden = scope === 'saved'; // (§9: the filter lives inside This chat / All chats)
  for (const b of els.filter.querySelectorAll('[data-filter]')) b.setAttribute('aria-pressed', String(b.dataset.filter === contentFilter));
  els.q.placeholder = issues ? 'Search issues, or paste #n or a URL'
    : scope === 'saved' ? 'Search your saved prompts…'
      : contentFilter === 'agents' ? 'Search what agents said…' : contentFilter === 'you' ? 'Search what you\'ve said…' : 'Search prompts and replies…';
  els.sub.innerHTML = heading();
  if (scope === 'saved' && issues) { drawIssues(); return; }
  if (scope === 'saved') { askGh(); drawSaved(); return; }
  els.hint.textContent = '↑↓ move · Enter: a prompt goes in the box, an agent row jumps there · Esc close';
  const got = searchRows(chats, { scope, key: panel?.agent?.key, q: els.q.value, filter: contentFilter });
  rows = got.rows;
  els.sub.innerHTML = heading();
  els.count.textContent = got.total > rows.length ? `newest ${rows.length} of ${got.total}` : `${got.total} result${got.total === 1 ? '' : 's'}`;
  if (!rows.length) {
    els.list.innerHTML = `<div class="pp-empty">${els.q.value.trim() ? 'Nothing matches that.' : 'Nothing said here yet.'}</div>`;
    return;
  }
  const row = (r, i) => `<div class="pp-row${r.kind === 'agent' ? ' pp-agent' : ''}" role="option" data-i="${i}">`
    + (scope === 'all' ? `<span class="pp-chip"${r.chat.hue != null ? ` style="--h:${r.chat.hue}"` : ''}>${r.chat.hue != null ? '<i class="hue"></i>' : ''}${esc(r.chat.name)}</span>` : '')
    + (r.kind === 'agent' ? '<span class="pp-who">Agent</span>' : '')
    + `<span class="pp-txt">${esc(r.text)}</span><span class="pp-when">${clock(r.t)}</span>`
    + (r.kind === 'agent' ? '' : '<button type="button" class="pp-save" title="Save it to the Library">Save</button>') + '</div>';
  let i = 0;
  els.list.innerHTML = store.promptDays === 'off'
    ? rows.map((r) => row(r, i++)).join('')
    : daySections(rows).map((s) => `<div class="pp-day">${esc(s.label)}</div>${s.rows.map((r) => row(r, i++)).join('')}`).join('');
  mark();
}

function mark() {
  for (const r of els.list.querySelectorAll('.pp-row')) {
    const on = Number(r.dataset.i) === cur;
    r.classList.toggle('cur', on);
    r.setAttribute('aria-selected', String(on));
    if (on) r.scrollIntoView({ block: 'nearest' });
  }
}

/** A dormant record for a search hit's session, so it can be opened like a History row (§9). */
function dormantRecord(s) {
  return {
    id: `sleep:${s.key}`, key: s.key, asleep: true, state: 'asleep', vs: 'asleep', reason: 'history', outcome: 'finished',
    harness: s.harness, sessionId: s.sessionId, transcript: s.transcript, cwd: s.cwd, project: s.project,
    name: s.name, title: s.title, model: s.model, branch: s.branch,
    lastPrompt: [...(s.prompts || [])].at(-1)?.text || null,
    activity: '', lastActivityAt: s.last || 0, stateSince: s.last || 0, subagents: [], control: null, window: null,
  };
}

/** An agent row (§9): open its Chat and jump the panel's Feed to the moment — snippets only, never a second viewer. */
function jumpToAgentRow(r) {
  const p = panel;
  if (!r.key || !p) return;
  closePrompts(false);
  const live = (store.agents || []).find((a) => a.key === r.key);
  let id = live?.id;
  if (!id) {
    id = `sleep:${r.key}`;
    if (!store.records.has(id)) {
      const s = r.chat?.sessions?.find((x) => x.key === r.key);
      if (!s) { toast('That chat can no longer be opened', true); return; }
      store.records.set(id, dormantRecord(s));
    }
  }
  p.hooks?.onSelect?.(id);
  if (mainPanel.id === id) mainPanel.jumpToTime?.(r.t);
  else toast('That chat could not be opened', true);
}

/** The prompt replaces the box's text; what it replaced is the draft ↓ past it brings back. */
function pick(i) {
  const r = rows[i];
  if (!r || !panel) return;
  if (r.issue) { readIssue(r.issue); return; }
  if (r.kind === 'agent') { jumpToAgentRow(r); return; }
  const p = panel;
  if (r.saved) usePrompt(r.saved.id);
  p.history.picked(r.text, p.text.value);
  p.text.value = r.text;
  p.growText();
  closePrompts(false);
  p.text.focus();
  p.text.setSelectionRange(r.text.length, r.text.length);
}

/** A history row's Save: the name field over the box, the row's chat's project. */
function saveRow(i) {
  const r = rows[i];
  if (!r || r.saved) return;
  const p = panel;
  closePrompts(false);
  askSave(p?.root.querySelector('.compose-row'), r.text, { project: r.chat?.lot || r.chat?.cwd || null, origin: 'history', done: () => p?.text.focus() });
}

/** A Saved row's menu, by its ⋯ (or at x, y: a right-click). */
function rowMenu(i, btn, x = 0, y = 0, keys = false) {
  const p = rows[i]?.saved;
  if (!p) return;
  if (btn) { const b = btn.getBoundingClientRect(); x = b.right - 4; y = b.bottom + 2; }
  else if (keys) { const row = els.list.querySelector('.pp-row.cur')?.getBoundingClientRect(); x = (row?.right ?? 0) - 200; y = row?.bottom ?? 0; }
  openRowMenu(p, x, y, {
    chat: { a: panel?.agent, panel },
    keys,
    rename: () => {
      const name = els.list.querySelector(`.pp-row[data-i="${i}"] .pp-name`);
      if (name) renameInPlace(p, name, () => { draw(); els.q.focus(); });
    },
    after: () => { if (promptsOpen()) { draw(); els.q.focus(); } },
  });
}

// ---------- From an issue… (#72) ----------

/** Asks (once in 5 minutes per folder) whether gh works in the chat's folder; the Saved tab redraws when it knows. */
function askGh() {
  const dir = projectOf(panel?.agent);
  if (!dir || checked.has(dir)) return;
  issueCheck(dir).then((r) => {
    checked.set(dir, r);
    setTimeout(() => checked.delete(dir), 5 * 60e3);
    if (promptsOpen() && scope === 'saved' && !issues && projectOf(panel?.agent) === dir) els.sub.innerHTML = heading();
  });
}

function openIssues() {
  const dir = projectOf(panel?.agent);
  const c = dir && checked.get(dir);
  if (!c?.ok) return;
  issues = { dir, repo: c.repo, seq: 0, busy: true, error: null };
  rows = [];
  cur = 0;
  els.q.value = '';
  draw();
  els.q.focus();
  findIssues();
}

function leaveIssues() {
  issues = null;
  cur = 0;
  els.q.value = '';
  draw();
  els.q.focus();
}

/** Searches the repo's issues for what's typed; a later search's answer wins. */
async function findIssues() {
  if (!issues) return;
  const at = issues;
  const seq = ++at.seq;
  at.busy = true;
  drawIssues();
  const r = await issueSearch(at.dir, els.q.value).catch(() => ({ ok: false, reason: 'Server unreachable' }));
  if (issues !== at || seq !== at.seq) return;
  at.busy = false;
  at.error = r.ok ? null : r.reason || r.error || 'gh failed';
  rows = r.ok ? r.issues.map((x) => ({ issue: x })) : [];
  cur = 0;
  drawIssues();
}

function drawIssues() {
  els.hint.textContent = '↑↓ move · Enter reads it into a new prompt · Esc back to Saved';
  const n = rows.length;
  els.count.textContent = issues.busy ? 'searching…' : `${n} issue${n === 1 ? '' : 's'}`;
  if (issues.error) { els.list.innerHTML = `<div class="pp-empty">${esc(issues.error)}</div>`; return; }
  if (!n) {
    els.list.innerHTML = `<div class="pp-empty">${issues.busy ? 'Asking GitHub…' : els.q.value.trim() ? 'No issue matches that.' : 'No open issues.'}</div>`;
    return;
  }
  els.list.innerHTML = rows.map((r, i) => {
    const x = issueRow(r.issue);
    return `<div class="pp-row pp-issue-row" role="option" data-i="${i}"><span class="pp-ref">${esc(x.ref)}</span><span class="pp-line">${esc(x.title)}</span>`
      + `<span class="pp-state ${x.state}">${x.state}</span><span class="pp-when">${esc(x.when)}</span></div>`;
  }).join('');
  mark();
}

/** Reads the issue and opens the editor with it (raw), to trim and save. */
async function readIssue(x) {
  const at = issues;
  if (!at) return;
  els.count.textContent = `reading #${x.n}…`;
  const r = await issueFetch(at.dir, { n: x.n, repo: x.repo }).catch(() => ({ ok: false, reason: 'Server unreachable' }));
  if (issues !== at) return;
  if (!r.ok) { toast(r.reason || r.error || 'Could not read that issue', true); els.count.textContent = ''; return; }
  closePrompts(false);
  openEditor(null, at.dir, { name: r.name, text: r.text, origin: 'issue' });
}

/** Files dropped on the popover: each .md or .txt a saved prompt, named for the file; others refused. */
async function dropFiles(files) {
  if (!files.length) return;
  if (scope !== 'saved') setScope('saved');
  const project = projectOf(panel?.agent);
  let saved = 0;
  for (const f of files) {
    const got = fromFile(f.name, f.size < 512 * 1024 ? await f.text() : '');
    if (!got) { toast(`${f.name}: only .md and .txt files can be saved as prompts`, true); continue; }
    const r = await savePrompt({ ...got, project });
    if (r.ok) saved++;
  }
  if (saved > 1) toast(`Saved ${saved} prompts`);
}

export const promptsOpen = () => !!els && !els.el.hidden;

/** Opens the popover over this panel's message box (again: closes it). */
export function openPrompts(p) {
  dom();
  if (promptsOpen() && panel === p) { closePrompts(true); return; }
  panel = p;
  scope = load('malkuth.promptTab', 'chat') === 'saved' ? 'saved' : 'chat';
  issues = null;
  cur = 0;
  els.q.value = '';
  els.el.hidden = false;
  p.root.querySelector('#c-hist')?.setAttribute('aria-expanded', 'true');
  place();
  els.q.focus();
  els.list.innerHTML = '<div class="pp-empty">Reading what you\'ve said…</div>';
  readLibrary().then(() => { if (panel === p && promptsOpen() && scope === 'saved') draw(); });
  if (scope === 'saved') draw();
  promptChats(true).then((c) => {
    if (panel !== p || !promptsOpen()) return;
    chats = c;
    if (scope !== 'saved') draw();
  }).catch((e) => {
    if (panel === p) els.list.innerHTML = `<div class="pp-empty">${esc(e.message || 'Could not read your prompts')}</div>`;
  });
}

export function closePrompts(refocus) {
  closeRowMenu();
  if (!els || els.el.hidden) return;
  els.el.hidden = true;
  panel?.root.querySelector('#c-hist')?.setAttribute('aria-expanded', 'false');
  if (refocus) panel?.text.focus();
}

/** The Day headers setting (Options, Prompt history): 'on' | 'off'. */
export function setPromptDays(v) {
  store.promptDays = v === 'off' ? 'off' : 'on';
  save('malkuth.promptDays', store.promptDays);
  if (promptsOpen()) draw();
}
/** The Saved order setting (Options, Prompt history): 'used' | 'name' | 'newest'. */
export function setSavedOrder(v) {
  store.savedOrder = ['name', 'newest'].includes(v) ? v : 'used';
  save('malkuth.savedOrder', store.savedOrder);
  if (promptsOpen()) draw();
}
export const loadSavedOrder = () => (['name', 'newest'].includes(load('malkuth.savedOrder', 'used')) ? load('malkuth.savedOrder', 'used') : 'used');

/** The box's Save control and Ctrl+S: its text, asking only a name. */
export function saveFromBox(p) {
  closePrompts(false);
  askSave(p.root.querySelector('.compose-row'), p.text.value, { project: projectOf(p.agent), origin: 'typed', done: () => p.text.focus() });
}

/** The chat menu's Save its last prompt. */
export function saveLastPrompt(a, anchorPanel) {
  askSave(anchorPanel?.root.querySelector('.compose-row'), a.lastPrompt, { project: projectOf(a), origin: 'history' });
}

export const loadPromptDays = () => (load('malkuth.promptDays', 'on') === 'off' ? 'off' : 'on');

// ---------- the rows' last-prompt line (§10.5): pointing at it expands it to the last three; a tap on touch ----------

let shown = null; // the session key whose line is expanded

function expand(key, render) {
  if (key === shown) return;
  if (shown) setLastThree(shown, null);
  shown = key;
  if (!key) { render(); return; }
  lastThreeOf(key).then((list) => {
    if (shown !== key) return;
    setLastThree(key, list.length ? list : null);
    render();
  });
}

/** Wires the two lists' last-prompt lines; `render` redraws the lists. */
export function bindLastPrompts(lists, render) {
  for (const el of lists) {
    el.addEventListener('pointerover', (e) => {
      if (e.pointerType === 'touch') return;
      expand(e.target.closest?.('.r-lp')?.dataset.lp || null, render);
    });
    el.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') expand(null, render); });
    el.addEventListener('click', (e) => {
      const lp = e.target.closest?.('.r-lp');
      if (!lp || e.pointerType !== 'touch') return;
      e.stopPropagation();
      expand(shown === lp.dataset.lp ? null : lp.dataset.lp, render);
    }, true);
  }
}
