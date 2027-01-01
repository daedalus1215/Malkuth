// The chat menu (docs/specs/chat-list.md §5): one menu on a row of either list, a group's header, a building on the
// map, and several chats picked out. A title block, then its items in named parts (chatmenu.js says which, and which
// are hidden or greyed); it opens on a right-click, or Shift+F10 / the Menu key on the selected chat. ↑↓ move, → opens
// a submenu and ← closes it, Enter runs, Esc closes, a typed letter jumps. It gathers the gestures that exist; each
// item does what its key or button does.
import { STATE, getTheme } from '../world.js';
import { esc, rosterOrder, postJson, ago } from '../panel.js';
import { PARTS, subjectOf, nameOf, chatItems, groupItems, pickItems, shown, jumpTo } from '../chatmenu.js';
import { store, panel, world } from '../app.js';
import { $, tildify } from './util.js';
import { lookup } from './boxes.js';
import { pins, openPin, togglePin, panelHooks, toast, closeChat } from './panels.js';
import { canUnread, markUnread } from './needs.js';
import { select, focusTerminal } from './selection.js';
import { picked } from './chrome.js';
import { resumeOne, resumeHere, forkOne, dismiss, demolish } from './sleepers.js';
import { terminalHere, filesHere } from './lots.js';
import { openLaunch } from './launch.js';
import { saveLastPrompt } from './promptpop.js';
import { makeGroup, moveTo, moveAll, breakUp, openGroup, openSideBySide, startRename, groups, frameGroup,
  giveArea, giveUpArea, moveAreaByClick } from './groups.js';

const menu = () => $('#chat-menu');
const HEAD = Object.fromEntries(PARTS);
const isPinned = (id) => pins.some((p) => p.id === id);
const src = () => ({ byId: store.byId, sleepers: store.sleepers, rested: store.rested, history: store.history });

/** What the showing sheet calls an agent's building: tower, machiya, yagura; a ride in the park. */
/** A chat's building, in the showing sheet's word (§13): a ride, a tower, a machiya or yagura; a works on an industrial lot. */
const buildingWord = (id = null) => (getTheme()?.id === 'park' ? 'ride'
  : getTheme()?.buildingWord?.(id != null ? world.ents.get(id) : null) || String(getTheme()?.copy?.agent || 'building').split(' · ')[0]);

// ---------- drawing ----------

let act = null; // what the open menu does with an item picked: (id) => …

const itemHtml = (it) => {
  const sub = it.sub ? `<span class="cm-more">▸</span><div class="cm-sub" role="menu">${it.sub.map((x) => `<div role="menuitem" tabindex="-1" class="cm-item" data-id="${esc(x.id)}"${x.hue != null ? ` style="--gh:${x.hue}"` : ''}>${x.hue != null ? '<span class="cm-hue"></span>' : ''}<span class="cm-lb">${esc(x.label)}</span></div>`).join('')}</div>` : '';
  return `<div role="menuitem" tabindex="-1" class="cm-item${it.grey ? ' grey' : ''}${it.danger ? ' danger' : ''}${it.primary ? ' primary' : ''}" data-id="${esc(it.id)}"${it.sub ? ' data-sub="1" aria-haspopup="menu"' : ''}${it.grey ? ` title="${esc(it.grey)}" aria-disabled="true"` : ''}>
      <span class="cm-lb">${esc(it.label)}${it.about ? ` <small>· ${esc(it.about)}</small>` : ''}</span>${it.key ? `<kbd>${esc(it.key)}</kbd>` : ''}${sub}</div>`;
};

/** The title block, then the parts: a small heading over each that has one, a line before each that doesn't. */
function menuHtml(items, title) {
  let html = `<div class="cm-title"><span class="cm-dot" style="--st:${title.color}"></span><span class="cm-nm">${esc(title.name)}</span>${title.sub ? `<div class="cm-sub-line">${esc(title.sub)}</div>` : ''}${title.worked ? `<div class="cm-sub-line">Worked ${esc(title.worked)}</div>` : ''}${title.prompt ? `<div class="cm-prompt" title="${esc(title.prompt)}">“${esc(title.prompt)}”</div>` : ''}</div>`;
  let last = null;
  for (const it of shown(items)) {
    if (it.part !== last) html += HEAD[it.part] ? `<div class="cm-head">${HEAD[it.part]}</div>` : last ? '<div class="cm-sep"></div>' : '';
    html += itemHtml(it);
    last = it.part;
  }
  return html;
}

/** Opens the menu at (x, y), kept on screen. keys: opened from the keyboard, so the first item has the focus. */
function open(items, title, x, y, onAct, keys = false) {
  const m = menu();
  m.innerHTML = menuHtml(items, title);
  m.hidden = false;
  act = onAct;
  const r = m.getBoundingClientRect();
  m.style.left = `${Math.max(8, Math.min(x, innerWidth - r.width - 8))}px`;
  m.style.top = `${Math.max(8, Math.min(y, innerHeight - r.height - 8))}px`;
  m.classList.toggle('flip', x + r.width + 180 > innerWidth); // (its submenus open to the left, near the right edge)
  m.focus();
  if (keys) move(1);
}

function close() {
  const m = menu();
  if (m.hidden) return;
  m.hidden = true;
  m.innerHTML = '';
  act = null;
}

/** The items the keys go through: the open submenu's, else the menu's own; never a greyed one. */
function keyItems() {
  const m = menu();
  const sub = m.querySelector('.cm-item.open > .cm-sub');
  return [...(sub || m).querySelectorAll(':scope > .cm-item:not(.grey)')];
}
function setCur(el) {
  for (const x of menu().querySelectorAll('.cm-item.cur')) if (!x.contains(el)) x.classList.remove('cur');
  el?.classList.add('cur');
  el?.focus();
}
function move(dir) {
  const items = keyItems();
  if (!items.length) return;
  const i = items.findIndex((x) => x.classList.contains('cur'));
  setCur(items[i < 0 ? (dir > 0 ? 0 : items.length - 1) : (i + dir + items.length) % items.length]);
}

function run(el) {
  if (!el || el.classList.contains('grey')) return;
  if (el.dataset.sub) { el.classList.add('open'); setCur(el.querySelector('.cm-sub .cm-item')); return; }
  const id = el.dataset.id;
  const f = act;
  close();
  f?.(id);
}

// ---------- what it's opened on ----------

const STATE_WORD = { asleep: 'asleep', rested: 'done with', log: 'a past session' };

function titleOf(s) {
  const a = s.a;
  const st = STATE[s.kind === 'live' ? a.vs : 'idle'] || {};
  return {
    name: nameOf(a),
    color: s.kind === 'live' ? st.color || '#8a93a6' : '#8a93a6',
    sub: [s.kind === 'live' ? (st.label || a.vs || '').toLowerCase() : STATE_WORD[s.kind], tildify(a.cwd || a.project || '')].filter(Boolean).join(' · '),
    worked: a.workedMs ? ago(a.workedMs) : null,
    prompt: a.lastPrompt ? String(a.lastPrompt).split('\n').find((l) => l.trim()) || '' : '',
  };
}

const copy = async (text, what) => {
  try { await navigator.clipboard.writeText(text); toast(`Copied ${what}`); } catch { toast(`Couldn't copy ${what}`, true); }
};

/** The chat with id, picked (and its panel open) for an item that's the panel's to do. */
const show = (id) => { if (store.selected !== id) select(id); };

async function stopAll(list) {
  if (!list.length) return;
  const one = list.length === 1;
  if (!confirm(`Stop ${one ? nameOf(list[0]) : `these ${list.length} chats`}? ${one ? 'Its chat closes; its conversation stays' : 'Their chats close; their conversations stay'} in History, where you can resume ${one ? 'it' : 'them'}.`)) return;
  let ok = 0;
  for (const a of list) {
    const r = await postJson(`/api/agents/${encodeURIComponent(a.id)}/stop`, { closeTerminal: false }).catch(() => ({ ok: false }));
    if (r.ok) { ok++; closeChat(a); }
  }
  toast(`Stopped ${ok} of ${list.length}`, ok < list.length);
}

async function resumeAll(list) {
  const openTerminal = localStorage.getItem('malkuth.resumeTerminal') !== '0';
  for (const r of list) {
    await resumeOne(r, openTerminal);
    await new Promise((d) => setTimeout(d, 400));
  }
}

function pinAll(list) {
  let n = 0;
  for (const a of list) if (!isPinned(a.id) && openPin(a, 'off', { quiet: true })) n++;
  toast(n ? `Pinned ${n}` : 'They\'re pinned already');
}

/** A chat's items, done. */
function doChat(s, id) {
  const a = s.a;
  if (id.startsWith('group:')) { if (id === 'group:new') makeGroup([s.id]); else moveTo(s.id, id.slice(6)); return; }
  switch (id) {
    case 'write': show(s.id); panel.focusComposer(); break;
    case 'terminal': show(s.id); panel.setTab('term'); break;
    case 'focus': focusTerminal(s.id); break;
    case 'pin': togglePin(s.id); break;
    case 'unread': markUnread(s.id); break;
    case 'rename': show(s.id); panel.askRename(); break;
    case 'ungroup': moveTo(s.id, ''); break;
    case 'copyPrompt': copy(a.lastPrompt, 'its last prompt'); break;
    case 'savePrompt': saveLastPrompt(a, s.kind === 'live' && store.selected === s.id ? panel : null); break;
    case 'copyId': copy(a.sessionId || s.key, 'its session id'); break;
    case 'termHere': terminalHere(a.cwd); break;
    case 'files': filesHere(a.cwd); break;
    case 'newHere': openLaunch(a.cwd); break;
    case 'move': panelHooks.onMoveBuilding(a); break;
    case 'look': show(s.id); panel.root.querySelector('#p-look:not([hidden])')?.focus(); toast('Its look: the buttons by its picture (Shift+click goes back one)'); break;
    case 'stop': show(s.id); panel.askStop(); break;
    case 'resume': resumeOne(a, localStorage.getItem('malkuth.resumeTerminal') !== '0'); break;
    case 'resumeHere': resumeHere(a); break;
    case 'fork': forkOne(a, localStorage.getItem('malkuth.resumeTerminal') !== '0'); break;
    case 'rest': dismiss(a); break;
    case 'demolish': if (confirm(`Take ${nameOf(a)}'s ${buildingWord(s.id)} down? The session stays in History.`)) demolish(a); break;
  }
}

/**
 * The chat under an id, with anything the Day tab (or a pinned chat) knows about it that the lists don't: a session
 * from an outpost, or one past History's 30 days, has no sleeping or rested record, but its row is there all the same.
 */
const subject = (id) => subjectOf(id, src()) || (() => {
  const a = lookup(id);
  return a ? { kind: 'log', a, id, key: a.key ?? null } : null;
})();

/** The menu on a chat: its own, or (it's among several picked out) theirs. Returns whether it opened. */
function openFor(id, x, y, keys = false) {
  const s = subject(id);
  if (!s) return false;
  const many = picked();
  if (many.length > 1 && (many.includes(id) || many.includes(s.id))) return openForPick(many, x, y, keys);
  const a = s.a;
  const ctx = {
    groups: groups(), pinned: isPinned(s.id), word: buildingWord(s.id), park: getTheme()?.id === 'park',
    canUnread: s.kind === 'live' && canUnread(a), canLook: !!panelHooks.canLook(a), canMove: !!panelHooks.canMoveBuilding(a),
    terminal: a.key ? store.terminals[a.key] || null : null,
  };
  open(chatItems(s, ctx), titleOf(s), x, y, (item) => doChat(s, item), keys);
  return true;
}

function openForPick(ids, x, y, keys = false) {
  const subs = ids.map((id) => subject(id)).filter(Boolean);
  if (subs.length < 2) return false;
  const live = subs.filter((s) => s.kind === 'live').map((s) => s.a);
  const past = subs.filter((s) => s.kind !== 'live').map((s) => s.a);
  const all = subs.map((s) => s.id);
  open(pickItems(subs, groups()), { name: `${subs.length} picked out`, color: 'var(--accent)', sub: subs.map((s) => nameOf(s.a)).join(', ') }, x, y, (id) => {
    if (id.startsWith('group:')) { if (id === 'group:new') makeGroup(all); else moveAll(all, id.slice(6)); return; }
    switch (id) {
      case 'mWrite': if (!all.includes(store.selected)) select(all[0]); panel.focusComposer(); break; // (the message box goes to each picked out)
      case 'mResume': resumeAll(past); break;
      case 'mOpen': openSideBySide(rosterOrder(live)); break;
      case 'mGroupNew': makeGroup(all); break;
      case 'mUngroup': moveAll(all, ''); break;
      case 'mPin': pinAll(subs.map((s) => lookup(s.id) || s.a)); break;
      case 'mCopy': copy(subs.filter((s) => s.a.lastPrompt).map((s) => `${nameOf(s.a)}: ${s.a.lastPrompt}`).join('\n\n'), 'their last prompts'); break;
      case 'mStop': stopAll(live); break;
    }
  }, keys);
  return true;
}

function openForGroup(gid, x, y, keys = false) {
  const g = groups().find((x) => x.id === gid);
  if (!g) return false;
  const live = rosterOrder(store.agents.filter((a) => g.members.includes(a.key)));
  const areaWord = getTheme()?.copy?.area || 'area';
  open(groupItems(g, live.length, { areaWord }), { name: g.name, color: `hsl(${g.hue} 65% 58%)`, sub: `${g.members.length} chat${g.members.length === 1 ? '' : 's'} · ${live.length} running` }, x, y, (id) => {
    switch (id) {
      case 'gOpen': openGroup(g.id, false); break;
      case 'gStacked': openGroup(g.id, true); break;
      case 'gFrame': frameGroup(g.id); break; // (as a click on its header)
      case 'gPin': pinAll(live); break;
      case 'gRename': startRename(g.id); break;
      case 'gGiveArea': giveArea(g.id); break;
      case 'gMoveArea': moveAreaByClick(g.id); break;
      case 'gGiveUpArea': giveUpArea(g.id); break;
      case 'gStop': stopAll(live); break;
      case 'gBreak': breakUp(g.id); break;
    }
  }, keys);
  return true;
}

/** Shift+F10 or the Menu key: the menu on the selected chat (or the pick-out), beside its row, else mid-screen. */
function openOnSelected() {
  if (!store.selected) { toast('Pick a chat first: Shift+F10 opens its menu', true); return; }
  // (its row, in whichever list has it: the Agents list, History, or the Day tab)
  const row = [...document.querySelectorAll(`.agent-row[data-id="${CSS.escape(store.selected)}"]`)].find((r) => r.offsetParent);
  const r = row?.getBoundingClientRect();
  openFor(store.selected, r ? r.right - 12 : innerWidth / 2, r ? r.top + 8 : innerHeight / 3, true);
}

/** A right-click on the map: a chat's building (a subagent's copy too: its hit is its chat's) gets the chat menu. */
const onMapMenu = (id, x, y) => openFor(id, x, y);

// ---------- events ----------

function bindChatMenu() {
  const m = menu();
  const onList = (e) => {
    const row = e.target.closest('.agent-row');
    const head = e.target.closest('[data-group]');
    if (row ? openFor(row.dataset.id, e.clientX, e.clientY) : head && openForGroup(head.dataset.group, e.clientX, e.clientY)) e.preventDefault();
  };
  // (the Agents list, History's rows, and the Day tab's: a past session's menu, so one whose building still stands can be
  // taken down from the list it shows in, not only from its building on the map)
  for (const sel of ['#roster', '#history-list', '#day-list']) $(sel)?.addEventListener('contextmenu', onList);
  document.addEventListener('pointerdown', (e) => { if (!m.hidden && !m.contains(e.target)) close(); }, true);
  addEventListener('blur', close);
  addEventListener('resize', close);
  m.addEventListener('contextmenu', (e) => e.preventDefault());
  m.addEventListener('click', (e) => {
    const el = e.target.closest('.cm-item');
    if (el?.dataset.sub && e.target.closest('.cm-sub')) return; // (a click inside its submenu is the submenu item's)
    run(el);
  });
  m.addEventListener('pointerover', (e) => {
    const el = e.target.closest('.cm-item');
    if (!el || el.classList.contains('grey')) return;
    for (const x of m.querySelectorAll('.cm-item.open')) if (!x.contains(el)) x.classList.remove('open');
    if (el.dataset.sub) el.classList.add('open');
    setCur(el);
  });
  m.addEventListener('keydown', (e) => {
    e.stopPropagation(); // (the map's keys stay out of it while it's open)
    const cur = m.querySelector('.cm-item.cur:not(:has(.cm-item.cur))') || null;
    if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); close(); }
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); move(e.key === 'ArrowDown' ? 1 : -1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); if (cur?.dataset.sub) run(cur); }
    else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      const parent = m.querySelector('.cm-item.open');
      if (parent) { parent.classList.remove('open'); setCur(parent); }
    } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); run(cur); }
    else if (/^[a-z]$/i.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const items = keyItems();
      const j = jumpTo(items.map((x) => x.querySelector('.cm-lb').textContent), e.key, items.indexOf(cur) + 1);
      if (j >= 0) setCur(items[j]);
    }
  });
}

export { bindChatMenu, openOnSelected, onMapMenu, openForGroup, close as closeChatMenu, buildingWord };
