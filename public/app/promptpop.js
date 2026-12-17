// The prompt history popover (docs/specs/chat-list.md §10.4): over a chat's message box, opened by the ⌃ caret at the
// box's left or Ctrl+↑ in it. What you've said, newest first under a header for each day, searched as you type, in
// two views, This chat and All chats; a pick replaces the box's text and leaves what it replaced as the draft ↓
// brings back. What it lists comes from prompthistory.js over the days' range route, read once a minute at most.
import { store } from '../app.js';
import { esc, setLastThree } from '../panel.js';
import { chatsOf, chatFor, promptRows, daySections, chainPrompts, lastPrompts } from '../prompthistory.js';
import { load, save } from './util.js';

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
let scope = 'chat'; // 'chat' | 'all'
let chats = [];
let rows = [];
let cur = 0;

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
      </div>
      <input class="pp-q" type="search" placeholder="Search what you've said…" autocomplete="off" spellcheck="false" aria-label="Search prompts">
      <button type="button" class="pp-x" aria-label="Close" title="Close (Esc)">×</button>
    </div>
    <div class="pp-sub"></div>
    <div class="pp-list" role="listbox" aria-label="Prompts"></div>
    <div class="pp-foot"><span>↑↓ move · Enter puts it in the box · Esc close</span><span class="pp-count"></span></div>`;
  document.body.appendChild(el);
  els = { el, q: el.querySelector('.pp-q'), sub: el.querySelector('.pp-sub'), list: el.querySelector('.pp-list'), count: el.querySelector('.pp-count') };
  el.querySelector('.pp-scopes').addEventListener('click', (e) => {
    const b = e.target.closest('[data-scope]');
    if (b) { setScope(b.dataset.scope); els.q.focus(); }
  });
  el.querySelector('.pp-x').addEventListener('click', () => closePrompts(true));
  els.q.addEventListener('input', () => { cur = 0; draw(); });
  els.q.addEventListener('keydown', keydown);
  els.list.addEventListener('pointerdown', (e) => e.preventDefault()); // (the search keeps the focus)
  els.list.addEventListener('click', (e) => {
    const r = e.target.closest('[data-i]');
    if (r) pick(Number(r.dataset.i));
  });
  document.addEventListener('pointerdown', (e) => {
    if (el.hidden || el.contains(e.target) || e.target.closest?.('#c-hist')) return;
    closePrompts(false);
  }, true);
  window.addEventListener('resize', () => { if (!el.hidden) place(); });
  return els;
}

function keydown(e) {
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closePrompts(true); return; }
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    if (!rows.length) return;
    cur = Math.max(0, Math.min(rows.length - 1, cur + (e.key === 'ArrowDown' ? 1 : -1)));
    mark();
    return;
  }
  if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); pick(cur); return; }
  if (e.key === 'Tab' && !e.altKey && !e.ctrlKey) { e.preventDefault(); setScope(scope === 'chat' ? 'all' : 'chat'); }
}

function setScope(s) {
  scope = s;
  cur = 0;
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
  if (scope === 'all') return `Every chat's prompts, interleaved by time · the last ${DAYS} days`;
  const c = chatFor(chats, panel?.agent?.key);
  if (!c) return 'Nothing said in this chat yet';
  const n = c.keys.length;
  const how = c.joined === 'group' ? `${n} session${n === 1 ? '' : 's'} of its group ${c.groupName}` : c.joined === 'clear' ? `${n} sessions, joined across /clear` : 'one session';
  return [c.name, c.project, how].filter(Boolean).map(esc).join(' · ');
}

function draw() {
  for (const b of els.el.querySelectorAll('[data-scope]')) b.setAttribute('aria-selected', String(b.dataset.scope === scope));
  const got = promptRows(chats, { scope, key: panel?.agent?.key, q: els.q.value });
  rows = got.rows;
  els.sub.innerHTML = heading();
  els.count.textContent = got.total > rows.length ? `newest ${rows.length} of ${got.total}` : `${got.total} prompt${got.total === 1 ? '' : 's'}`;
  if (!rows.length) {
    els.list.innerHTML = `<div class="pp-empty">${els.q.value.trim() ? 'Nothing you said matches that.' : 'Nothing said here yet.'}</div>`;
    return;
  }
  const row = (r, i) => `<div class="pp-row" role="option" data-i="${i}">`
    + (scope === 'all' ? `<span class="pp-chip"${r.chat.hue != null ? ` style="--h:${r.chat.hue}"` : ''}>${r.chat.hue != null ? '<i class="hue"></i>' : ''}${esc(r.chat.name)}</span>` : '')
    + `<span class="pp-txt">${esc(r.text)}</span><span class="pp-when">${clock(r.t)}</span></div>`;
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

/** The prompt replaces the box's text; what it replaced is the draft ↓ past it brings back. */
function pick(i) {
  const r = rows[i];
  if (!r || !panel) return;
  const p = panel;
  p.history.picked(r.text, p.text.value);
  p.text.value = r.text;
  p.growText();
  closePrompts(false);
  p.text.focus();
  p.text.setSelectionRange(r.text.length, r.text.length);
}

export const promptsOpen = () => !!els && !els.el.hidden;

/** Opens the popover over this panel's message box (again: closes it). */
export function openPrompts(p) {
  dom();
  if (promptsOpen() && panel === p) { closePrompts(true); return; }
  panel = p;
  scope = 'chat';
  cur = 0;
  els.q.value = '';
  els.el.hidden = false;
  p.root.querySelector('#c-hist')?.setAttribute('aria-expanded', 'true');
  place();
  els.q.focus();
  els.list.innerHTML = '<div class="pp-empty">Reading what you\'ve said…</div>';
  promptChats(true).then((c) => {
    if (panel !== p || !promptsOpen()) return;
    chats = c;
    draw();
  }).catch((e) => {
    if (panel === p) els.list.innerHTML = `<div class="pp-empty">${esc(e.message || 'Could not read your prompts')}</div>`;
  });
}

export function closePrompts(refocus) {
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
