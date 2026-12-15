// PROTOTYPE, throwaway: the prompt history popover (wayfinder map #42, ticket #50). On with ?prompts=A|B|C and the
// bar at the foot. A caret button on the message box and a key open it; it lists what you've said newest first,
// filters as you type, switches between this chat and all chats, and puts a picked prompt back in the box. Real
// data: the days, read through /api/day. Chains across sessions: a grouped chat's members (the one cross-session
// join the days have today); a /clear chain comes from the succession record ticket #53 settles.
//
// Variants, switched with ?prompts=:
//   A  Popover: anchored over the message box, as wide as it, day headers.
//   B  Sheet: a dialog in the middle of the screen, roomy, a chat column in the all-chats view.
//   C  Drawer: up over the feed from the box, full panel width, dense rows.
// The switches at the foot change what the ticket asks: the key, replace or append, and the day headers.
import { store, panel } from '../app.js';
import { pins } from './panels.js';
import { $ } from './util.js';

const VARIANTS = { A: 'Popover', B: 'Sheet', C: 'Drawer' };
const param = (k, d) => new URLSearchParams(location.search).get(k) ?? d;
const variant = () => (param('prompts', 'A') || 'A').toUpperCase();

/** The key that opens it: name -> [what it matches on a keydown]. */
const KEYS = {
  ctrlup: { label: 'Ctrl+↑', test: (e) => e.ctrlKey && !e.shiftKey && e.key === 'ArrowUp' },
  ctrlshifth: { label: 'Ctrl+Shift+H', test: (e) => e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'h' },
  altup: { label: 'Alt+↑', test: (e) => e.altKey && e.key === 'ArrowUp' },
};
// the switches, kept in localStorage so a reload keeps them (this is a prototype; the real ones would be settings)
const prefs = {
  key: param('key', localStorage.getItem('proto.prompts.key') || 'ctrlup'),
  pick: param('pick', localStorage.getItem('proto.prompts.pick') || 'replace'),
  headers: param('headers', localStorage.getItem('proto.prompts.headers') || 'on'),
  days: Number(param('days', localStorage.getItem('proto.prompts.days') || 7)),
};
const setPref = (k, v) => {
  prefs[k] = v;
  try { localStorage.setItem(`proto.prompts.${k}`, String(v)); } catch { /* ignore */ }
};

const MAX_ROWS = 200; // the newest 200 (ticket #53); the search looks through all of them
let els = null; // the popover's DOM, made once
let open = false;
let scope = 'chat'; // 'chat' | 'all'
let chatKey = null; // the chat the box belongs to
let boxRoot = null; // the panel whose message box opened it
let prompts = null; // { at, sessions: Map<key, chat>, chats: [chat] } once read
let loading = null;
let rows = []; // what's on screen, newest first: { t, text, chat }
let cur = 0; // the highlighted row

// ---------- the store: the days, and the chains across sessions ----------

const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** The days' sessions, merged per session key and joined into chats by the group's rule. */
async function read() {
  const dates = Array.from({ length: prefs.days }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - i);
    return dayKey(d);
  });
  const bodies = await Promise.all(dates.map((date) => fetch(`/api/day?date=${date}`)
    .then((r) => r.json()).catch(() => null)));
  const sessions = new Map();
  for (const b of bodies) {
    for (const s of b?.sessions || []) {
      const e = sessions.get(s.key) || {
        key: s.key, name: s.name || s.title || s.key, project: s.project, harness: s.harness, cwd: s.cwd, prompts: [],
      };
      e.name = e.name || s.name || s.title;
      for (const t of s.turns || []) {
        if (!t.prompt) continue;
        if (/^\s*!/.test(t.prompt)) continue; // a shell line is not a prompt (ticket #53)
        e.prompts.push({ t: t.t, text: t.prompt });
      }
      e.prompts.sort((a, b) => a.t - b.t);
      sessions.set(s.key, e);
    }
  }
  // a chat: a grouped chat's members are one chat (the group's rule, lib/groups.js); anything else is its own session
  const chats = [];
  const claimed = new Set();
  for (const g of store.groups || []) {
    const members = (g.members || []).map((m) => sessions.get(typeof m === 'string' ? m : m.key)).filter(Boolean);
    if (!members.length) continue;
    members.sort((a, b) => (a.prompts[0]?.t || 0) - (b.prompts[0]?.t || 0));
    for (const m of members) claimed.add(m.key);
    // its current name: the live session's, else the newest one's
    const live = members.find((m) => store.agents.some((a) => a.key === m.key)) || members.at(-1);
    chats.push({
      key: g.id, name: live?.name || g.name, hue: g.hue, project: live?.project,
      sessions: members, prompts: members.flatMap((m) => m.prompts).sort((a, b) => a.t - b.t), joined: 'its group',
    });
  }
  for (const s of sessions.values()) {
    if (claimed.has(s.key) || !s.prompts.length) continue;
    chats.push({ key: s.key, name: s.name, project: s.project, sessions: [s], prompts: s.prompts, joined: null });
  }
  chats.sort((a, b) => (b.prompts.at(-1)?.t || 0) - (a.prompts.at(-1)?.t || 0));
  return { at: Date.now(), sessions, chats };
}

function ensureRead() {
  if (prompts && Date.now() - prompts.at < 60_000) return Promise.resolve(prompts);
  if (loading) return loading;
  els.status.textContent = `Reading the last ${prefs.days} days…`;
  loading = read()
    .then((r) => { prompts = r; loading = null; return r; })
    .catch((e) => { loading = null; throw e; });
  return loading;
}

const chatFor = (key) => (prompts?.chats || []).find((c) => c.key === key || c.sessions.some((s) => s.key === key)) || null;

/** What's shown: one chat's prompts, or every chat's, newest first. */
function build() {
  const q = (els.q.value || '').trim().toLowerCase();
  const pick = (p, chat) => ({ t: p.t, text: p.text, chat, key: chat.key });
  let out;
  if (scope === 'chat') {
    const chat = chatFor(chatKey);
    out = chat ? chat.prompts.map((p) => pick(p, chat)) : [];
    if (q) out = out.filter((r) => r.text.toLowerCase().includes(q));
  } else {
    out = (prompts?.chats || []).flatMap((c) => c.prompts.map((p) => pick(p, c)));
    if (q) out = out.filter((r) => r.text.toLowerCase().includes(q) || String(r.chat.name || '').toLowerCase().includes(q));
  }
  out.sort((a, b) => b.t - a.t);
  return out;
}

// ---------- time and words ----------

const dayOf = (t) => dayKey(new Date(t));
const isToday = (t) => dayOf(t) === dayKey(new Date());
const isYesterday = (t) => {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return dayOf(t) === dayKey(d);
};
function dayLabel(t) {
  if (isToday(t)) return 'Today';
  if (isYesterday(t)) return 'Yesterday';
  return new Date(t).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' });
}
const clock = (t) => new Date(t).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** The chat in the this-chat view, with what joins its sessions named, or null. */
function chatHeading() {
  const c = chatFor(chatKey);
  if (!c) return '';
  const n = c.sessions.length;
  const how = n > 1 ? `${n} sessions, joined by ${c.joined}` : 'one session';
  return `${esc(c.name)}${c.project ? ` · ${esc(c.project)}` : ''} · ${how}`;
}

// ---------- the DOM ----------

const STYLE = `
#proto-prompts { position: fixed; z-index: 12; display: flex; flex-direction: column; color: var(--text);
  background: var(--glass-strong); border: 1px solid var(--line-strong); border-radius: var(--r-md);
  box-shadow: 0 12px 34px rgba(0,0,0,.5); backdrop-filter: blur(12px); overflow: hidden; }
#proto-prompts[hidden] { display: none; }
#proto-prompts .pp-top { flex: none; display: flex; gap: 8px; align-items: center; padding: 8px 10px; border-bottom: 1px solid var(--line); }
#proto-prompts .pp-scopes { display: flex; flex: none; border: 1px solid var(--line-strong); border-radius: var(--r-sm); overflow: hidden; }
#proto-prompts .pp-scopes button { font: 600 11.5px/1 inherit; color: var(--muted); background: none; border: 0; padding: 6px 10px; cursor: pointer; }
#proto-prompts .pp-scopes button.on { background: color-mix(in srgb, var(--accent) 22%, transparent); color: var(--text); }
#proto-prompts .pp-q { flex: 1; min-width: 0; font: inherit; font-size: 12.5px; color: var(--text); background: var(--field);
  border: 1px solid var(--line-strong); border-radius: var(--r-sm); padding: 6px 9px; outline: none; }
#proto-prompts .pp-q:focus { border-color: color-mix(in srgb, var(--accent) 60%, transparent); }
#proto-prompts .pp-x { flex: none; width: 26px; height: 26px; border: 0; background: none; color: var(--muted); cursor: pointer; font-size: 16px; border-radius: var(--r-sm); }
#proto-prompts .pp-x:hover { background: var(--hi-strong); color: var(--text); }
#proto-prompts .pp-sub { flex: none; padding: 5px 12px; font-size: 11px; color: var(--dim); border-bottom: 1px solid var(--line); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#proto-prompts .pp-list { overflow: auto; padding: 4px; flex: 1; min-height: 0; }
#proto-prompts .pp-day { position: sticky; top: 0; z-index: 1; padding: 6px 8px 3px; font: 700 10px/1.4 inherit; letter-spacing: .05em;
  text-transform: uppercase; color: var(--dim); background: color-mix(in srgb, var(--bg, #14161c) 80%, transparent); backdrop-filter: blur(6px); }
#proto-prompts .pp-row { display: flex; gap: 8px; align-items: baseline; padding: 5px 8px; border-radius: var(--r-sm); cursor: pointer; }
#proto-prompts .pp-row:hover { background: var(--hi); }
#proto-prompts .pp-row.cur { background: var(--hi-strong); box-shadow: inset 2px 0 0 var(--accent); }
#proto-prompts .pp-chip { flex: none; max-width: 156px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 11px;
  color: var(--muted); border: 1px solid var(--line); border-radius: var(--r-pill); padding: 0 7px; }
#proto-prompts .pp-chip .hue { display: inline-block; width: 7px; height: 7px; border-radius: 50%; background: hsl(var(--h) 70% 58%); margin-right: 5px; vertical-align: 1px; }
#proto-prompts .pp-txt { flex: 1; min-width: 0; font-size: 12.5px; line-height: 1.4; overflow: hidden;
  display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
#proto-prompts .pp-when { flex: none; font: 11px/1.4 var(--mono); color: var(--dim); }
#proto-prompts .pp-empty { padding: 22px 14px; text-align: center; color: var(--dim); font-size: 12.5px; }
#proto-prompts .pp-foot { flex: none; display: flex; gap: 10px; align-items: center; padding: 5px 10px; border-top: 1px solid var(--line); font-size: 10.5px; color: var(--dim); }
#proto-prompts .pp-foot .pp-count { margin-left: auto; }

/* A: the popover: the box's width, over it */
#proto-prompts.pp-A { max-height: min(58vh, 520px); }
/* B: the sheet: in the middle, roomy, a chat column always */
#proto-prompts.pp-B { width: min(760px, calc(100vw - 40px)); max-height: min(78vh, 720px); border-radius: var(--r-lg); }
#proto-prompts.pp-B .pp-txt { -webkit-line-clamp: 3; font-size: 13px; }
#proto-prompts.pp-B .pp-chip { max-width: 190px; }
/* C: the drawer: the panel's width, up over the feed, dense */
#proto-prompts.pp-C { border-radius: var(--r-md); }
#proto-prompts.pp-C .pp-row { padding: 3px 8px; }
#proto-prompts.pp-C .pp-txt { -webkit-line-clamp: 1; font-size: 12px; }
#proto-prompts.pp-C .pp-day { padding: 4px 8px 2px; }

#proto-prompts-scrim { position: fixed; inset: 0; z-index: 11; background: rgba(6, 8, 12, .45); }
#proto-prompts-scrim[hidden] { display: none; }

#proto-prompts-bar { position: fixed; left: 14px; bottom: 14px; z-index: 13; display: flex; flex-direction: column; align-items: stretch; gap: 5px;
  background: #ffd34d; color: #1a1a1a; border-radius: 10px; padding: 9px 10px; font: 600 12px/1 system-ui, sans-serif; box-shadow: 0 6px 18px rgba(0,0,0,.4); max-width: 268px; }
#proto-prompts-bar .row { display: flex; align-items: center; gap: 6px; }
#proto-prompts-bar .row .grow { flex: 1; }
#proto-prompts-bar button { font: inherit; background: #1a1a1a; color: #ffd34d; border: 0; border-radius: 999px; min-width: 24px; height: 24px; padding: 0 8px; cursor: pointer; }
#proto-prompts-bar .sw { flex: 1; background: rgba(0,0,0,.12); color: #1a1a1a; border-radius: 999px; padding: 4px 9px; font-weight: 600; }
#proto-prompts-bar .sw:hover { background: rgba(0,0,0,.22); }
#proto-prompts-bar .lbl { flex: none; width: 48px; opacity: .7; font-weight: 400; font-size: 11px; }
#proto-prompts-bar .hint { opacity: .6; font-weight: 400; font-size: 10px; }
#proto-caret { flex: none; width: 36px; height: 36px; border: 1px solid var(--line-strong); background: var(--hi); border-radius: var(--r-md);
  cursor: pointer; font-size: 13px; display: grid; place-items: center; color: var(--muted); }
#proto-caret:hover { background: var(--hi-strong); color: var(--text); }
#proto-caret[aria-expanded="true"] { background: var(--hi-strong); color: var(--text); border-color: color-mix(in srgb, var(--accent) 50%, transparent); }
`;

function ensureDom() {
  if (els) return els;
  const style = document.createElement('style');
  style.textContent = STYLE;
  document.head.appendChild(style);

  const scrim = document.createElement('div');
  scrim.id = 'proto-prompts-scrim';
  scrim.hidden = true;
  scrim.addEventListener('pointerdown', () => close());
  document.body.appendChild(scrim);

  const el = document.createElement('div');
  el.id = 'proto-prompts';
  el.hidden = true;
  el.setAttribute('role', 'region');
  el.setAttribute('aria-label', 'Prompt history');
  el.innerHTML = `
    <div class="pp-top">
      <div class="pp-scopes" role="group" aria-label="Which prompts">
        <button type="button" data-scope="chat" class="on">This chat</button>
        <button type="button" data-scope="all">All chats</button>
      </div>
      <input class="pp-q" type="search" placeholder="Search what you've said…" autocomplete="off" spellcheck="false" aria-label="Search prompts">
      <button type="button" class="pp-x" aria-label="Close">×</button>
    </div>
    <div class="pp-sub"></div>
    <div class="pp-list" role="listbox" aria-label="Prompts"></div>
    <div class="pp-foot"><span>↑↓ move · Enter put it in the box · Esc close</span><span class="pp-count"></span></div>`;
  document.body.appendChild(el);

  const bar = document.createElement('div');
  bar.id = 'proto-prompts-bar';
  document.body.appendChild(bar);

  els = {
    el, bar, scrim,
    scopes: el.querySelector('.pp-scopes'),
    q: el.querySelector('.pp-q'),
    x: el.querySelector('.pp-x'),
    sub: el.querySelector('.pp-sub'),
    list: el.querySelector('.pp-list'),
    count: el.querySelector('.pp-count'),
    status: el.querySelector('.pp-sub'),
  };

  el.querySelector('.pp-x').onclick = () => close();
  els.scopes.addEventListener('click', (e) => {
    const b = e.target.closest('[data-scope]');
    if (!b || b.dataset.scope === scope) return;
    scope = b.dataset.scope;
    cur = 0;
    render();
    els.q.focus();
  });
  els.q.addEventListener('input', () => { cur = 0; render(); });
  els.list.addEventListener('click', (e) => {
    const r = e.target.closest('.pp-row');
    if (r) choose(Number(r.dataset.i));
  });
  els.list.addEventListener('mousemove', (e) => {
    const r = e.target.closest('.pp-row');
    if (r && Number(r.dataset.i) !== cur) { cur = Number(r.dataset.i); paintCur(); }
  });
  el.addEventListener('keydown', onKey);
  document.addEventListener('pointerdown', (e) => {
    if (!open) return;
    if (el.contains(e.target) || e.target.closest('#proto-caret')) return;
    close();
  }, true);
  window.addEventListener('blur', () => close());
  window.addEventListener('resize', () => { if (open) place(); });
  drawBar();
  return els;
}

/** The caret on every message box, and the switch bar. */
function addCarets() {
  const tpl = document.querySelector('#panel-tpl')?.content.querySelector('.compose-row');
  if (tpl && !tpl.querySelector('#proto-caret')) tpl.insertBefore(caret(), tpl.firstElementChild);
  for (const row of document.querySelectorAll('.compose-row')) {
    if (!row.querySelector('#proto-caret')) row.insertBefore(caret(), row.firstElementChild);
  }
}
function caret() {
  const b = document.createElement('button');
  b.type = 'button';
  b.id = 'proto-caret';
  b.title = `What you've said before (${KEYS[prefs.key]?.label || 'Ctrl+↑'})`;
  b.setAttribute('aria-label', 'Prompt history');
  b.setAttribute('aria-expanded', 'false');
  b.innerHTML = '⌃';
  b.addEventListener('click', () => toggleFor(b));
  return b;
}

function drawBar() {
  const v = variant();
  const keys = Object.keys(VARIANTS);
  els.bar.innerHTML = `
    <div class="row"><button id="pb-prev" title="previous variant">‹</button><span id="pb-label" class="grow">${v} (${VARIANTS[v] || '?'})</span><button id="pb-next" title="next variant">›</button></div>
    <div class="row"><span class="lbl">key</span><button class="sw" data-sw="key">${KEYS[prefs.key]?.label || prefs.key} ⇄</button></div>
    <div class="row"><span class="lbl">pick</span><button class="sw" data-sw="pick">${prefs.pick === 'append' ? 'append' : 'replace'} ⇄</button></div>
    <div class="row"><span class="lbl">headers</span><button class="sw" data-sw="headers">${prefs.headers} ⇄</button></div>
    <div class="row"><span class="lbl">days</span><button class="sw" data-sw="days">${prefs.days} ⇄</button></div>
    <div class="hint">?prompts=A|B|C · chains from a chat's group</div>`;
  const go = (d) => {
    const i = (keys.indexOf(variant()) + d + keys.length) % keys.length;
    const u = new URL(location.href);
    u.searchParams.set('prompts', keys[i]);
    location.href = u;
  };
  els.bar.querySelector('#pb-prev').onclick = () => go(-1);
  els.bar.querySelector('#pb-next').onclick = () => go(1);
  els.bar.onclick = (e) => {
    const b = e.target.closest('[data-sw]');
    if (!b) return;
    const k = b.dataset.sw;
    if (k === 'key') {
      const ks = Object.keys(KEYS);
      setPref('key', ks[(ks.indexOf(prefs.key) + 1) % ks.length]);
      for (const c of document.querySelectorAll('#proto-caret')) c.title = `What you've said before (${KEYS[prefs.key].label})`;
    } else if (k === 'pick') setPref('pick', prefs.pick === 'append' ? 'replace' : 'append');
    else if (k === 'headers') setPref('headers', prefs.headers === 'on' ? 'off' : 'on');
    else if (k === 'days') { setPref('days', prefs.days === 7 ? 30 : 7); prompts = null; }
    drawBar();
    if (open) { render(); ensureRead().then(() => render()); }
  };
}

// ---------- opening, placing, closing ----------

/** The panel whose box the caret belongs to. */
function panelOf(node) {
  const root = node.closest('.panel');
  return [panel, ...pins].find((p) => p?.root === root) || null;
}

function toggleFor(node) {
  if (open) return close();
  const composer = node.closest?.('#composer') || node;
  const p = panelOf(composer);
  if (!p || !composer) return;
  chatKey = p.agent?.key || null;
  boxRoot = composer;
  scope = 'chat';
  cur = 0;
  els.q.value = '';
  open = true;
  els.el.hidden = false;
  els.el.className = `pp-${variant()}`;
  els.scrim.hidden = variant() !== 'B';
  const c = composer.querySelector('#proto-caret');
  for (const b of document.querySelectorAll('#proto-caret')) b.setAttribute('aria-expanded', String(b === c));
  els.sub.textContent = '';
  els.list.innerHTML = '<div class="pp-empty">Reading…</div>';
  place();
  els.q.focus();
  ensureRead().then(() => render()).catch((e) => {
    els.list.innerHTML = `<div class="pp-empty">Couldn't read the days: ${esc(e.message || e)}</div>`;
  });
}

function place() {
  if (!open || !boxRoot) return;
  const r = boxRoot.getBoundingClientRect();
  const st = els.el.style;
  const v = variant();
  if (v === 'B') {
    st.left = `${Math.max(8, (innerWidth - Math.min(760, innerWidth - 40)) / 2)}px`;
    st.width = `${Math.min(760, innerWidth - 40)}px`;
    st.top = `${Math.max(16, (innerHeight - Math.min(innerHeight * 0.78, 720)) / 2)}px`;
    st.bottom = 'auto';
    st.maxHeight = `min(78vh, ${innerHeight - 32}px)`;
  } else {
    const w = v === 'C' ? (boxRoot.closest('.panel')?.getBoundingClientRect().width || r.width) : r.width;
    const left = v === 'C' ? (boxRoot.closest('.panel')?.getBoundingClientRect().left ?? r.left) : r.left;
    st.left = `${Math.max(8, left)}px`;
    st.width = `${Math.min(w, innerWidth - 16)}px`;
    st.bottom = `${innerHeight - r.top + 6}px`;
    st.top = 'auto';
    st.maxHeight = v === 'C' ? `min(${Math.max(220, r.top - 72)}px, 72vh)` : `min(${Math.max(200, r.top - 16)}px, 58vh, 520px)`;
  }
}

function close({ keepFocus = false } = {}) {
  if (!open) return;
  open = false;
  els.el.hidden = true;
  els.scrim.hidden = true;
  for (const b of document.querySelectorAll('#proto-caret')) b.setAttribute('aria-expanded', 'false');
  if (!keepFocus) boxRoot?.querySelector('#c-text')?.focus();
}

// ---------- the list ----------

function render() {
  if (!open) return;
  place();
  els.el.className = `pp-${variant()}`;
  for (const b of els.scopes.querySelectorAll('[data-scope]')) b.classList.toggle('on', b.dataset.scope === scope);
  els.sub.innerHTML = scope === 'chat' ? chatHeading() : `All chats · ${(prompts?.chats || []).length} chats`;
  if (!prompts) { els.list.innerHTML = '<div class="pp-empty">Reading…</div>'; return; }
  rows = build();
  const shown = rows.slice(0, MAX_ROWS);
  els.count.textContent = rows.length > MAX_ROWS ? `newest ${MAX_ROWS} of ${rows.length}` : `${rows.length}`;
  if (!shown.length) {
    els.list.innerHTML = `<div class="pp-empty">${els.q.value.trim() ? 'Nothing said like that.' : `Nothing said in the last ${prefs.days} days${scope === 'chat' ? ' to this chat' : ''}.`}</div>`;
    return;
  }
  if (cur >= shown.length) cur = shown.length - 1;
  if (cur < 0) cur = 0;
  let html = '';
  let day = null;
  shown.forEach((r, i) => {
    const d = dayOf(r.t);
    if (prefs.headers === 'on' && d !== day) {
      html += `<div class="pp-day">${esc(dayLabel(r.t))}</div>`;
      day = d;
    }
    html += `<div class="pp-row${i === cur ? ' cur' : ''}" role="option" aria-selected="${i === cur}" data-i="${i}" title="${esc(r.text)}">
      ${scope === 'all' ? `<span class="pp-chip">${r.chat.hue != null ? '<span class="hue" style="--h:' + r.chat.hue + '"></span>' : ''}${esc(r.chat.name)}</span>` : ''}
      <span class="pp-txt">${esc(r.text)}</span>
      <span class="pp-when">${clock(r.t)}</span></div>`;
  });
  els.list.innerHTML = html;
  els.list.scrollTop = 0;
}

function paintCur() {
  const nodes = [...els.list.querySelectorAll('.pp-row')];
  nodes.forEach((n, i) => n.classList.toggle('cur', i === cur));
  nodes[cur]?.scrollIntoView({ block: 'nearest' });
}

function onKey(e) {
  if (!open) return;
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); return close(); }
  if (e.target === els.q && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
    e.preventDefault();
    if (!rows.length) return;
    const shown = Math.min(rows.length, MAX_ROWS);
    cur = (cur + (e.key === 'ArrowDown' ? 1 : -1) + shown) % shown;
    paintCur();
    return;
  }
  if (e.key === 'Enter') {
    const r = rows[cur];
    if (r) { e.preventDefault(); choose(cur); }
  }
}

/** A prompt picked: into the box (replacing it, or after what's there), and the box gets the cursor. */
function choose(i) {
  const r = rows[i];
  if (!r) return;
  const text = boxRoot?.querySelector('#c-text');
  if (!text) return;
  const had = text.value.trim();
  const replaced = text.value;
  let next = r.text;
  if (prefs.pick === 'append' && had) next = `${text.value.replace(/\s+$/, '')}\n\n${r.text}`;
  text.value = next;
  text.dispatchEvent(new Event('input', { bubbles: true })); // the box grows, its draft is yours now
  close();
  text.focus();
  text.setSelectionRange(text.value.length, text.value.length);
  // replace: what it replaced is the draft ↓ brings back (and ↑ steps back from the picked one)
  if (prefs.pick !== 'append') panelOf(boxRoot)?.history?.picked(r.text, replaced);
}

/** The key from a message box: open or close it. */
function keyFor(e) {
  const key = KEYS[prefs.key];
  return key && key.test(e);
}

function bindPrototypePrompts() {
  if (!new URLSearchParams(location.search).has('prompts')) return;
  ensureDom();
  addCarets();
  // a panel made later gets its caret too
  new MutationObserver(() => addCarets()).observe(document.body, { childList: true });
  document.addEventListener('keydown', (e) => {
    if (!e.target.closest?.('#c-text') || !keyFor(e)) return;
    e.preventDefault();
    e.stopPropagation();
    toggleFor(e.target.closest('#composer'));
  }, true);
}

export { bindPrototypePrompts };
