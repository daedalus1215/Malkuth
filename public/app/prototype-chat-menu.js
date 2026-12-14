// PROTOTYPE, throwaway: the chat menu (wayfinder map #42, ticket #49), three variants of the one menu on the real
// page, switchable with ?variant=A|B|C and the bar at the foot. Right-click a row in the Agents or History list, a
// group's header, or a building on the map; Shift+F10 or the Menu key opens it on the selected chat. Every action is
// a stub: it says in a toast what it would do. Nothing here is production code.
//
// Plan: three variants of the chat menu, switchable via ?variant=, mounted on the existing page.
//   A  Flat: one column, separators between its parts, the key on the right. Submenus for the groups.
//   B  Headed: a title block (name, state, folder, its last prompt), then named parts with small headings.
//   C  Verbs first: the main verbs as buttons in a row (as the lot's menu does), the rest in a short list below.
import { getTheme } from '../world.js';
import { esc } from '../panel.js';
import { store } from '../app.js';
import { $ } from './util.js';
import { toast } from './panels.js';
import { canUnread } from './needs.js';
import { hallWord } from './words.js';

const VARIANTS = { A: 'Flat', B: 'Headed', C: 'Verbs first' };
const variant = () => (new URLSearchParams(location.search).get('variant') || 'A').toUpperCase();
const groups = () => store.groups || [];
const groupOf = (key) => (key ? groups().find((g) => g.members.includes(key)) || null : null);
const pinned = () => { try { return JSON.parse(localStorage.getItem('malkuth.pinned') || '[]'); } catch { return []; } };

/** What the showing sheet calls an agent's building ("tower", "machiya"), a lot and its hall. */
const words = () => {
  const c = getTheme()?.copy || {};
  const agent = (c.agent || 'building').split(' · ')[0];
  return { agent, lot: c.lot || 'lot', hall: hallWord(), park: getTheme()?.id === 'park' };
};

// ---------- what the menu is about ----------

/** The chat under a row or a building: a live agent, a sleeper (asleep) or a History-only row (log). */
function subjectOf(id) {
  const live = store.byId.get(id);
  if (live) return { kind: 'live', a: live, id, key: live.key };
  const sleeper = store.sleepers.find((s) => s.id === id);
  if (sleeper) return { kind: 'asleep', a: sleeper, id, key: sleeper.key, term: !!sleeper.term };
  const hist = (store.history || []).find((r) => r.id === id || r.liveId === id);
  if (hist) {
    if (hist.liveId && store.byId.get(hist.liveId)) return subjectOf(hist.liveId);
    return { kind: 'log', a: hist, id, key: hist.key, term: false };
  }
  // a subagent's copy on the map counts as its chat's
  const parent = store.agents.find((a) => a.subagents?.some((s) => s.id === id || s === id));
  return parent ? subjectOf(parent.id) : null;
}

const nameOf = (a) => a.title || a.name || a.key || '?';

/**
 * The items, by what the menu is on. Each: { id, label, key?, part, hidden?, grey?: reason, sub?: [...] }.
 * part names the separator groups: do / keep / group / copy / folder / building / end.
 */
function itemsFor(s) {
  const w = words();
  const a = s.a;
  const g = groupOf(s.key);
  const isPinned = pinned().includes(s.id);
  const groupSub = () => [
    ...groups().filter((x) => x !== g).map((x) => ({ id: `group:${x.id}`, label: x.name, hue: x.hue })),
    { id: 'group:new', label: 'A new group…' },
  ];
  const groupItems = [
    g ? { id: 'ungroup', label: `Take it out of ${g.name}`, part: 'group' } : null,
    { id: 'group', label: g ? 'Move it to a group' : 'Put it in a group', part: 'group', sub: groupSub() },
  ];
  const copyItems = [
    { id: 'copyPrompt', label: 'Copy its last prompt', part: 'copy', grey: a.lastPrompt ? null : 'It has no prompt yet' },
    { id: 'copyId', label: 'Copy its session id', part: 'copy' },
  ];
  const folderGone = a.cwdGone || false; // (the prototype can't tell: the real one would)
  const folderItems = [
    { id: 'termHere', label: 'A terminal in its folder', key: 'O', part: 'folder', grey: folderGone ? 'Its folder is gone' : null },
    { id: 'files', label: 'Open its folder', key: 'L', part: 'folder', grey: folderGone ? 'Its folder is gone' : null },
    { id: 'newHere', label: 'New agent in its folder', part: 'folder', grey: folderGone ? 'Its folder is gone' : null },
  ];
  if (s.kind === 'live') {
    return [
      { id: 'write', label: 'Write to it', key: '/', part: 'do' },
      { id: 'terminal', label: 'Its terminal', key: 'T', part: 'do' },
      { id: 'focus', label: 'Focus its terminal', key: 'F', part: 'do', grey: a.control || a.tty ? null : 'No terminal of its own' },
      { id: 'pin', label: isPinned ? 'Unpin it' : 'Pin it', key: 'Shift+P', part: 'keep' },
      { id: 'unread', label: 'Mark it unread', key: 'U', part: 'keep', hidden: !canUnread(a) },
      { id: 'rename', label: 'Rename it', key: 'F2', part: 'keep' },
      ...groupItems,
      ...copyItems,
      ...folderItems,
      { id: 'move', label: `Move its ${w.agent}`, part: 'building' },
      { id: 'look', label: `Its look…`, part: 'building', hidden: w.park },
      { id: 'stop', label: 'Stop it', part: 'end', danger: true },
    ];
  }
  // a past session: asleep (a sleeper, with a building) or log-only (a History row and nothing else)
  const resumeHere = s.term ? null : 'Its terminal is closed';
  return [
    { id: 'resume', label: 'Resume it', part: 'do', primary: true },
    { id: 'resumeHere', label: 'Resume it here, in its terminal', part: 'do', grey: resumeHere },
    { id: 'pin', label: isPinned ? 'Unpin it' : 'Pin it', key: 'Shift+P', part: 'keep' },
    { id: 'rename', label: 'Rename it', key: 'F2', part: 'keep' },
    ...groupItems,
    ...copyItems,
    { id: 'focus', label: 'Focus its terminal', key: 'F', part: 'folder', grey: s.term ? null : 'Its terminal is closed' },
    ...folderItems,
    { id: 'move', label: `Move its ${w.agent}`, part: 'building', hidden: s.kind !== 'asleep' },
    { id: 'rest', label: 'Put it to rest', part: 'end', hidden: s.kind !== 'asleep' || a.rested, about: `Its ${w.agent} stays standing` },
    { id: 'demolish', label: w.park ? 'Take the ride down' : `Demolish its ${w.agent}`, part: 'end', hidden: s.kind !== 'asleep' || !a.rested, danger: true },
  ];
}

/** The items on a group's header. */
function groupHeaderItems(g) {
  const live = store.agents.filter((a) => g.members.includes(a.key));
  return [
    { id: 'gOpen', label: 'Open the group: its chats side by side', key: '⧉', part: 'do' },
    { id: 'gOpenStacked', label: 'Open it stacked, two high', key: 'Shift+⧉', part: 'do' },
    { id: 'gFrame', label: 'The map round to them', part: 'do', grey: live.length ? null : 'None of its chats are running' },
    { id: 'gPin', label: `Pin its chats (${live.length})`, part: 'keep', grey: live.length ? null : 'None of its chats are running' },
    { id: 'gRename', label: 'Rename it', key: 'F2', part: 'keep' },
    { id: 'gStop', label: 'Stop its chats', part: 'end', grey: live.length ? null : 'None of its chats are running', danger: true },
    { id: 'gBreak', label: 'Break it up (its chats stay)', key: '×', part: 'end', danger: true },
  ];
}

/** The items on several chats picked out at once (Ctrl+click rows, or a box on the map). */
function multiItems(subs) {
  const n = subs.length;
  const keys = subs.map((s) => s.key);
  const same = groups().find((g) => keys.every((k) => g.members.includes(k)));
  const anyGrouped = keys.some((k) => groupOf(k));
  const live = subs.filter((s) => s.kind === 'live');
  const past = subs.filter((s) => s.kind !== 'live');
  return [
    { id: 'mWrite', label: `Write to all ${n}`, key: '/', part: 'do', grey: live.length === n ? null : `${past.length} of them aren't running` },
    { id: 'mResume', label: `Resume the ${past.length} that aren't running`, part: 'do', hidden: !past.length },
    { id: 'mOpen', label: `Open them side by side`, key: '⧉', part: 'do' },
    same ? { id: 'mUngroup', label: `Take them out of ${same.name}`, part: 'group' } : { id: 'mGroup', label: anyGrouped ? 'Move them to a group' : 'Group them', part: 'group', sub: [...groups().map((x) => ({ id: `group:${x.id}`, label: x.name, hue: x.hue })), { id: 'group:new', label: 'A new group…' }] },
    { id: 'mPin', label: `Pin all ${n}`, part: 'keep' },
    { id: 'mCopy', label: 'Copy their last prompts', part: 'copy' },
    { id: 'mStop', label: `Stop the ${live.length} running`, part: 'end', hidden: !live.length, danger: true },
  ];
}

// ---------- the menu ----------

const PART_HEAD = { do: 'Now', keep: 'Keep', group: 'Group', copy: 'Copy', folder: 'Folder', building: '', end: '' };
let menu = null;
let onAct = null;

const STYLE = `
#proto-menu { position: fixed; z-index: 8; min-width: 220px; max-width: min(380px, calc(100vw - 24px));
  background: var(--glass-strong); border: 1px solid var(--line-strong); border-radius: var(--r-md);
  box-shadow: 0 8px 24px rgba(0,0,0,.45); padding: 6px; font-size: 12.5px; color: var(--text); }
#proto-menu[hidden] { display: none; }
#proto-menu .pm-title { padding: 6px 10px 8px; border-bottom: 1px solid var(--line); margin-bottom: 4px; }
#proto-menu .pm-title .nm { font-weight: 700; }
#proto-menu .pm-title .st { display: inline-block; width: 8px; height: 8px; border-radius: 50%; background: var(--st, #8a93a6); margin-right: 6px; }
#proto-menu .pm-title .sub { color: var(--muted); font-size: 11px; margin-top: 2px; }
#proto-menu .pm-title .lp { color: var(--muted); font-size: 11px; margin-top: 4px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-style: italic; }
#proto-menu .pm-head { font-size: 10px; font-weight: 700; letter-spacing: .04em; text-transform: uppercase; color: var(--dim); padding: 6px 10px 2px; }
#proto-menu .pm-sep { height: 1px; background: var(--line); margin: 4px 6px; }
#proto-menu .pm-item { display: flex; align-items: center; gap: 10px; width: 100%; box-sizing: border-box; text-align: left; font: inherit; color: inherit; user-select: none;
  background: none; border: 0; border-radius: var(--r-sm); padding: 5px 10px; cursor: pointer; position: relative; outline: none; }
#proto-menu .pm-item:hover, #proto-menu .pm-item.cur { background: var(--hi-strong); }
#proto-menu .pm-item .lb { flex: 1; }
#proto-menu .pm-item kbd { font-size: 10px; color: var(--muted); border: 1px solid var(--line-strong); border-radius: 4px; padding: 0 5px; }
#proto-menu .pm-item .more { color: var(--muted); }
#proto-menu .pm-item.grey { opacity: .45; cursor: default; }
#proto-menu .pm-item.danger { color: var(--error, #ff5f6d); }
#proto-menu .pm-item.primary .lb { font-weight: 700; }
#proto-menu .pm-item small { color: var(--dim); font-size: 10.5px; }
#proto-menu .pm-sub { position: absolute; left: 100%; top: -6px; margin-left: 4px; min-width: 160px; background: var(--glass-strong); border: 1px solid var(--line-strong);
  border-radius: var(--r-md); padding: 6px; box-shadow: 0 8px 24px rgba(0,0,0,.45); display: none; }
#proto-menu .pm-item.open > .pm-sub, #proto-menu .pm-item:hover > .pm-sub { display: block; }
#proto-menu .pm-sub .pm-item { white-space: nowrap; }
#proto-menu .pm-sub .hue { display: inline-block; width: 9px; height: 9px; border-radius: 50%; background: hsl(var(--gh) 70% 55%); margin-right: 2px; }
#proto-menu .pm-verbs { display: flex; flex-wrap: wrap; gap: 6px; padding: 4px 6px 6px; }
#proto-menu .pm-verbs button { font: inherit; font-size: 12px; color: var(--text); border: 1px solid var(--line-strong); background: var(--hi);
  border-radius: var(--r-sm); padding: 4px 10px; cursor: pointer; white-space: nowrap; }
#proto-menu .pm-verbs button.primary { background: color-mix(in srgb, var(--accent) 20%, transparent); border-color: color-mix(in srgb, var(--accent) 55%, transparent); }
#proto-menu .pm-verbs button.grey { opacity: .45; }
#proto-menu .pm-cols { display: grid; grid-template-columns: 1fr 1fr; gap: 0 6px; }
#proto-menu .pm-cols .pm-item { padding: 4px 8px; font-size: 12px; }
#proto-bar { position: fixed; left: 50%; bottom: 14px; transform: translateX(-50%); z-index: 9; display: flex; align-items: center; gap: 10px;
  background: #ffd34d; color: #1a1a1a; border-radius: 999px; padding: 6px 12px; font: 600 12px/1 system-ui, sans-serif; box-shadow: 0 6px 18px rgba(0,0,0,.4); }
#proto-bar button { font: inherit; background: #1a1a1a; color: #ffd34d; border: 0; border-radius: 999px; width: 24px; height: 24px; cursor: pointer; }
#proto-bar small { font-weight: 400; opacity: .8; }
`;

function ensureDom() {
  if (menu) return;
  const style = document.createElement('style');
  style.textContent = STYLE;
  document.head.appendChild(style);
  menu = document.createElement('div');
  menu.id = 'proto-menu';
  menu.hidden = true;
  menu.setAttribute('role', 'menu');
  document.body.appendChild(menu);
  const bar = document.createElement('div');
  bar.id = 'proto-bar';
  const v = variant();
  bar.innerHTML = `<button id="pb-prev" title="previous variant (←)">‹</button><span id="pb-label">${v} (${VARIANTS[v] || '?'})</span><small>?variant= · right-click a row, a header or a building · Shift+F10 on the selected</small><button id="pb-next" title="next variant (→)">›</button>`;
  document.body.appendChild(bar);
  const keys = Object.keys(VARIANTS);
  const go = (d) => { const i = (keys.indexOf(variant()) + d + keys.length) % keys.length; const u = new URL(location.href); u.searchParams.set('variant', keys[i]); location.href = u; };
  bar.querySelector('#pb-prev').onclick = () => go(-1);
  bar.querySelector('#pb-next').onclick = () => go(1);
  document.addEventListener('keydown', (e) => {
    if (e.target.closest('input, textarea, select, [contenteditable]')) return;
    if (!menu.hidden) return;
    if (e.key === 'ArrowLeft' && e.altKey) { e.preventDefault(); go(-1); }
    if (e.key === 'ArrowRight' && e.altKey) { e.preventDefault(); go(1); }
  });
  document.addEventListener('pointerdown', (e) => { if (!menu.hidden && !menu.contains(e.target)) close(); }, true);
  window.addEventListener('blur', close);
  menu.addEventListener('click', (e) => {
    const b = e.target.closest('.pm-item, .pm-verbs button');
    if (!b || b.classList.contains('grey')) return;
    if (b.dataset.sub && !e.target.closest('.pm-sub')) { b.classList.toggle('open'); return; }
    const id = b.dataset.id;
    close();
    onAct?.(id);
  });
  menu.addEventListener('keydown', (e) => {
    const items = [...menu.querySelectorAll('.pm-item:not(.grey), .pm-verbs button:not(.grey)')].filter((x) => x.offsetParent !== null);
    let i = items.findIndex((x) => x.classList.contains('cur'));
    if (e.key === 'Escape') { e.preventDefault(); close(); return; }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      i = (i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
      items.forEach((x, j) => x.classList.toggle('cur', j === i));
      items[i]?.focus();
    } else if (e.key === 'ArrowRight' && items[i]?.dataset.sub) { items[i].classList.add('open'); }
    else if (e.key === 'ArrowLeft') { menu.querySelectorAll('.pm-item.open').forEach((x) => x.classList.remove('open')); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); items[i]?.click(); }
    else if (/^[a-z]$/i.test(e.key)) {
      // type a letter: the next item starting with it
      const from = i + 1;
      const j = items.findIndex((x, k) => k >= from && x.textContent.trim().toLowerCase().startsWith(e.key.toLowerCase()))
        ?? -1;
      const k = j >= 0 ? j : items.findIndex((x) => x.textContent.trim().toLowerCase().startsWith(e.key.toLowerCase()));
      if (k >= 0) { items.forEach((x, m) => x.classList.toggle('cur', m === k)); items[k].focus(); }
    }
    e.stopPropagation();
  });
}

function close() { if (menu) { menu.hidden = true; menu.innerHTML = ''; } }

const itemHtml = (it) => {
  const cls = `pm-item${it.grey ? ' grey' : ''}${it.danger ? ' danger' : ''}${it.primary ? ' primary' : ''}`;
  const sub = it.sub ? `<span class="more">▸</span><div class="pm-sub" role="menu">${it.sub.map((s) => `<div role="menuitem" tabindex="-1" class="pm-item" data-id="${esc(s.id)}" ${s.hue != null ? `style="--gh:${s.hue}"` : ''}>${s.hue != null ? '<span class="hue"></span>' : ''}<span class="lb">${esc(s.label)}</span></div>`).join('')}</div>` : '';
  return `<div role="menuitem" class="${cls}" data-id="${esc(it.id)}" ${it.sub ? 'data-sub="1" aria-haspopup="menu"' : ''} ${it.grey ? `title="${esc(it.grey)}" aria-disabled="true"` : ''} tabindex="-1">
    <span class="lb">${esc(it.label)}${it.about ? ` <small>· ${esc(it.about)}</small>` : ''}</span>${it.key ? `<kbd>${esc(it.key)}</kbd>` : ''}${sub}</div>`;
};

/** A: flat, with separators. */
function renderA(items) {
  let html = '';
  let last = null;
  for (const it of items) {
    if (last && it.part !== last) html += '<div class="pm-sep"></div>';
    html += itemHtml(it);
    last = it.part;
  }
  return html;
}

/** B: a title block, then named parts. */
function renderB(items, title) {
  let html = title ? `<div class="pm-title"><span class="st" style="--st:${title.color || '#8a93a6'}"></span><span class="nm">${esc(title.name)}</span>
    ${title.sub ? `<div class="sub">${esc(title.sub)}</div>` : ''}${title.prompt ? `<div class="lp" title="${esc(title.prompt)}">“${esc(title.prompt)}”</div>` : ''}</div>` : '';
  let last = null;
  for (const it of items) {
    if (it.part !== last) {
      if (last && !PART_HEAD[it.part]) html += '<div class="pm-sep"></div>';
      if (PART_HEAD[it.part]) html += `<div class="pm-head">${PART_HEAD[it.part]}</div>`;
    }
    html += itemHtml(it);
    last = it.part;
  }
  return html;
}

/** C: the main verbs as buttons, the rest in two columns. */
function renderC(items, title) {
  const verbs = items.filter((it) => it.part === 'do' || it.part === 'end');
  const rest = items.filter((it) => it.part !== 'do' && it.part !== 'end');
  const head = title ? `<div class="pm-title"><span class="st" style="--st:${title.color || '#8a93a6'}"></span><span class="nm">${esc(title.name)}</span></div>` : '';
  return head + `<div class="pm-verbs">${verbs.map((it) => `<button type="button" class="${it.grey ? 'grey' : ''}${it.primary ? ' primary' : ''}${it.danger ? ' danger' : ''}" data-id="${esc(it.id)}" ${it.grey ? `title="${esc(it.grey)}"` : ''}>${esc(it.label)}</button>`).join('')}</div>
    <div class="pm-sep"></div><div class="pm-cols">${rest.map(itemHtml).join('')}</div>`;
}

function open(items, x, y, title, act) {
  ensureDom();
  const shown = items.filter((it) => it && !it.hidden);
  const v = variant();
  menu.innerHTML = v === 'B' ? renderB(shown, title) : v === 'C' ? renderC(shown, title) : renderA(shown);
  menu.hidden = false;
  onAct = act;
  const r = menu.getBoundingClientRect();
  menu.style.left = `${Math.min(x, innerWidth - r.width - 8)}px`;
  menu.style.top = `${Math.min(y, innerHeight - r.height - 8)}px`;
  menu.tabIndex = -1;
  menu.focus();
}

// ---------- what the menu is for ----------

const STATE_COLOR = { blocked: '#ffd34d', error: '#ff5f6d', done: '#7ee2a0', tool: '#7aa2ff', idle: '#8a93a6', asleep: '#8a93a6' };

function titleOf(s) {
  const a = s.a;
  return {
    name: nameOf(a),
    color: STATE_COLOR[a.vs] || '#8a93a6',
    sub: [s.kind === 'live' ? (a.vs === 'blocked' ? 'needs you' : a.vs) : s.kind === 'asleep' ? 'asleep' : 'past session', a.project].filter(Boolean).join(' · '),
    prompt: a.lastPrompt ? String(a.lastPrompt).split('\n')[0].slice(0, 90) : '',
  };
}

const say = (what) => toast(`Prototype: would ${what}`);

function openFor(id, x, y) {
  const s = subjectOf(id);
  if (!s) return false;
  const many = store.group?.length > 1 && store.group.includes(s.id) ? store.group.map(subjectOf).filter(Boolean) : null;
  if (many) {
    open(multiItems(many), x, y, { name: `${many.length} picked out`, color: '#7aa2ff' }, (act) => say(`${act.replace(/^m|^group:/, '')} on ${many.map((m) => nameOf(m.a)).join(', ')}`));
    return true;
  }
  open(itemsFor(s), x, y, titleOf(s), (act) => {
    if (act.startsWith('group:')) {
      const g = groups().find((x) => x.id === act.slice(6));
      say(g ? `put ${nameOf(s.a)} in ${g.name}` : `make a new group of ${nameOf(s.a)} and open its name for typing`);
    } else say(`${act} ${nameOf(s.a)}${s.kind !== 'live' ? ' (a past session)' : ''}`);
  });
  return true;
}

function openForGroup(gid, x, y) {
  const g = groups().find((x) => x.id === gid);
  if (!g) return false;
  open(groupHeaderItems(g), x, y, { name: g.name, color: `hsl(${g.hue} 70% 55%)`, sub: `${g.members.length} chats` }, (act) => say(`${act.slice(1)} on the group ${g.name}`));
  return true;
}

/** Right-click on the map: a chat's building gets the chat menu; anything else falls through to the lot's menu. */
function menuOnMap(world, sx, sy) {
  const h = world.hitAt?.(sx, sy);
  if (!h?.id) return false;
  return openFor(h.id, sx, sy);
}

function bindPrototypeMenu(world) {
  if (!new URLSearchParams(location.search).has('variant')) return () => false;
  ensureDom();
  const onRows = (e) => {
    const row = e.target.closest('.agent-row');
    const head = e.target.closest('.g-head, .g-chip.g-leg');
    if (row && openFor(row.dataset.id, e.clientX, e.clientY)) e.preventDefault();
    else if (head && openForGroup(head.dataset.group, e.clientX, e.clientY)) e.preventDefault();
  };
  $('#roster-list').addEventListener('contextmenu', onRows);
  $('#history-list').addEventListener('contextmenu', onRows);
  $('#g-bar')?.addEventListener('contextmenu', onRows);
  // Shift+F10, or the Menu key: the menu on the selected chat, beside its row (or mid-screen)
  document.addEventListener('keydown', (e) => {
    if (e.target.closest('input, textarea, select, [contenteditable]')) return;
    if (!(e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey))) return;
    if (!store.selected) return;
    e.preventDefault();
    const row = document.querySelector(`.agent-row[data-id="${CSS.escape(store.selected)}"]`);
    const r = row?.getBoundingClientRect();
    openFor(store.selected, r ? r.right - 8 : innerWidth / 2, r ? r.top + 8 : innerHeight / 2);
  });
  return (sx, sy) => menuOnMap(world, sx, sy);
}

export { bindPrototypeMenu };
