// Groups of chats, as the lists show them: a group's section header in the Agents list when it's sectioned by group
// (its chats under it on its colour, the ones in no group below), and under any other axis each grouped row wearing
// its group's chip, with a strip of the groups' chips over the list. A folded group still shows its chats that need
// you. A row dragged onto a group (its header, its chip, one of its rows) goes in; onto "Not in a group", out. On the
// map (world/groups.js) each member's building flies the group's flag; pointing at a group's header lights them, and
// clicking it takes the map round to them, its caret folding it.
// The groups themselves are the server's (lib/groups.js), so every page and box sees the same ones; only which are
// folded is this browser's (app/sections.js, malkuth.folds).
import { STATE } from '../world.js';
import { rosterOrder, summarize, esc, postJson } from '../panel.js';
import { store, panel, world } from '../app.js';
import { $, save } from './util.js';
import { pins, openPin, unpin, setSeq, toast } from './panels.js';
import { flatten } from './dock.js';
import { render, pickOut, picked, updateInsets } from './chrome.js';
import { pruneFolds } from './sections.js';

const WORST = { blocked: 'needs you', error: 'error', tool: 'busy', idle: 'idle' };

const ui = {
  editing: null, // the group being renamed
  dragging: null, // the chat being dragged
};

/** The groups, from the server: [{ id, name, hue, members: [session key] }]. */
const groups = () => store.groups || [];
/** The group a chat (a live agent, a sleeper or a History row, by its session key) is in, or null. */
const groupOf = (a) => (a?.key ? groups().find((g) => g.members.includes(a.key)) || null : null);
const any = () => groups().length > 0;

function onGroups(list) {
  store.groups = Array.isArray(list) ? list : [];
  world.setGroups(store.groups); // (each member's building flies its group's flag)
  // a group that's gone takes its folds with it (both lists' group axes); "not in a group" stays
  const keep = ['', ...groups().map((g) => g.id)];
  const goneAgents = pruneFolds(store.folds, 'agents', 'groups', keep);
  const goneHistory = pruneFolds(store.folds, 'history', 'group', keep);
  if (goneAgents || goneHistory) save('malkuth.folds', store.folds);
  render();
}

async function send(body) {
  const r = await postJson('/api/groups', body).catch(() => ({ ok: false, error: 'Server unreachable' }));
  if (!r.ok) { toast(r.error || 'That didn\'t work', true); return null; }
  onGroups(r.groups);
  return r;
}

// ---------- the moves ----------

/** A group of the chats picked out, named straight away (its name box opens on it). */
async function makeGroup(ids) {
  const r = await send({ action: 'create', ids });
  if (!r) return;
  ui.editing = r.group;
  render();
}

/** A chat into a group, or (group '') out of its own. Any row of either list: a running agent, a sleeper, a past session. */
async function moveTo(id, group) {
  const a = lookupAny(id);
  const from = groupOf(a);
  if (!a || (from?.id || '') === group) return;
  const r = await send(group ? { action: 'add', group, ids: [id] } : { action: 'take', ids: [id] });
  if (!r) return;
  const to = groups().find((g) => g.id === group);
  toast(to ? `${a.title || a.name} → ${to.name}` : `${a.title || a.name} taken out of ${from.name}`);
}

const rename = (group, name) => { ui.editing = null; send({ action: 'rename', group, name }); };

async function breakUp(group) {
  const g = groups().find((x) => x.id === group);
  if (g && await send({ action: 'break', group })) toast(`${g.name} broken up: its chats stay`);
}

/** Several chats into a group (or, group '', out of theirs), as the chat menu's picked-out items do. */
async function moveAll(ids, group) {
  const r = await send(group ? { action: 'add', group, ids } : { action: 'take', ids });
  if (!r) return;
  const to = groups().find((g) => g.id === group);
  toast(to ? `${ids.length} chats → ${to.name}` : `${ids.length} chats taken out of their group`);
}

/**
 * Chats dropped on another chat's building on the map (docs/specs/chat-list.md §8): they end up wherever it is, in its
 * group (leaving theirs), or a new group of them and it, auto-named, its header straight into rename. Never a merge;
 * their buildings stay where they stand. A toast says what happened, with an Undo that puts each back as it was.
 */
async function dropOnto(ids, target) {
  const t = lookupAny(target);
  const chats = ids.map(lookupAny);
  if (!t || chats.some((a) => !a)) return;
  const was = new Map(ids.map((id, i) => [id, groupOf(chats[i])?.id || '']));
  const to = groupOf(t);
  const name = (a) => a.title || a.name;
  if (to) {
    const moving = ids.filter((id) => was.get(id) !== to.id);
    if (!moving.length || !await send({ action: 'add', group: to.id, ids: moving })) return;
    const said = moving.length === 1 ? `${name(lookupAny(moving[0]))} joined ${to.name}` : `${moving.length} chats joined ${to.name}`;
    return toast(said, false, { undo: () => putBack(moving, was) });
  }
  const r = await send({ action: 'create', ids: [...ids, target] });
  if (!r) return;
  ui.editing = r.group; // (named straight away, as Group them does: its name box opens on its header)
  render();
  const said = ids.length === 1 ? 'A new group of the two' : `A new group of the ${ids.length + 1}`;
  toast(said, false, { undo: async () => { if (await send({ action: 'break', group: r.group })) putBack(ids, was); } });
}

/** A drop undone: each chat back in the group it was in (was: id → group id, '' for none). */
async function putBack(ids, was) {
  const into = new Map();
  for (const id of ids) into.set(was.get(id), [...(into.get(was.get(id)) || []), id]);
  for (const [group, list] of into) await send(group ? { action: 'add', group, ids: list } : { action: 'take', ids: list });
}

/** A group's header clicked (either list): the map round to its chats' buildings, as a control group pressed twice. */
function frameGroup(group) {
  const g = groups().find((x) => x.id === group);
  if (g && !world.frameGroup(group)) toast(`None of ${g.name}'s chats are on the map`, true);
}

/** A group's name box opened on its header, as a double-click on its name does. */
function startRename(group) {
  ui.editing = group;
  render();
}

/**
 * Opens a whole group in one move: its neediest running chat to the fore, the rest pinned beside it (side by side, or
 * stacked two high), and all of them picked out together, so the message box can go to each.
 */
function openGroup(group, stacked) {
  const g = groups().find((x) => x.id === group);
  const list = rosterOrder(store.agents.filter((a) => g?.members.includes(a.key)));
  if (!list.length) { toast(`None of ${g?.name || 'that group'}'s chats are running`, true); return; }
  openSideBySide(list, stacked);
  toast(`Opened ${g.name}: ${list.length} chat${list.length === 1 ? '' : 's'}${stacked ? ', stacked' : ''}`);
}

/** Running chats (neediest first) opened together: the first to the fore, the rest pinned beside it, all picked out. */
function openSideBySide(list, stacked = false) {
  for (const p of [...pins]) unpin(p.id);
  const lead = pickOut(list.map((a) => a.id), list[0].id);
  const ps = list.filter((a) => a.id !== lead).reverse().map((a) => openPin(a, 'off', { quiet: true })).filter(Boolean); // the neediest nearest the fore
  const seq = [...ps, panel];
  const cols = [];
  if (stacked) for (let i = seq.length; i > 0; i -= 2) cols.unshift(seq.slice(Math.max(0, i - 2), i)); // the fore's column rightmost
  else for (const p of seq) cols.push([p]);
  for (const p of seq) p.h = 1;
  setSeq(flatten(cols));
  updateInsets('smooth');
}

// ---------- drawing ----------

const worst = (c) => (c.needs ? 'blocked' : c.error ? 'error' : c.working ? 'tool' : 'idle');

/** A group's name in its header: the name itself, or the box it's being renamed in. */
function groupNameHtml(g) {
  return ui.editing === g.id
    ? `<input class="g-rename" data-group="${esc(g.id)}" value="${esc(g.name)}" maxlength="40" spellcheck="false" aria-label="Group name">`
    : `<span class="g-name" title="Double-click to rename">${esc(g.name)}</span>`;
}

/** What a group's header adds to the one header shape: ⧉ opens it (Shift: stacked), × breaks it up. */
const groupButtonsHtml = (g) => `<button type="button" class="g-open" title="Open the group: its chats side by side (Shift+click: stacked two high)" aria-label="Open ${esc(g.name)}">⧉</button>`
  + `<button type="button" class="g-break" title="Break up the group (its chats stay)" aria-label="Break up ${esc(g.name)}">×</button>`;

/**
 * Each row's group bits (panel.js asks): draggable, where it drops, picked out; under a header it's set in on the
 * group's colour, and where there are no group headers it wears its group's chip instead.
 */
function rowHook(a, { chips = false, drag = true } = {}) {
  if (!a.key) return null;
  const g = groupOf(a);
  const picked = store.group?.includes(a.id) ? ' picked' : '';
  if (!any()) return picked ? { cls: picked } : null;
  return {
    cls: picked + (g && !chips ? ' g-in' : ''),
    attrs: drag ? ` draggable="true" data-drop="${esc(g?.id || '')}"` : '',
    style: g ? `;--gh:${g.hue}` : '',
    chip: g && chips ? `<span class="g-chip" style="--gh:${g.hue}" title="In ${esc(g.name)}">${esc(g.name)}</span>` : '',
  };
}

/** While a name's being typed or a row dragged, the lists hold still: redrawing them would lose either. */
const frozen = () => !!ui.dragging || (!!ui.editing && document.activeElement?.classList.contains('g-rename'));

/**
 * The bar over the Agents list: "Group them" for chats picked out, and (under any axis but groups) the groups' chips;
 * strip: whether they show now (not over History or Day, where they'd count the running chats of another list).
 */
function renderGroupBar(chips, strip = chips) {
  const many = store.group?.length > 1 ? store.group : null;
  $('#g-pick').hidden = !many;
  if (many) {
    const g = groups().find((x) => many.every((id) => x.members.includes(lookupAny(id)?.key)));
    $('#g-pick-n').textContent = `${many.length} picked out${g ? `: all of ${g.name}` : ''}`;
    $('#g-make').hidden = !!g;
  }
  const leg = $('#g-legend');
  leg.hidden = !strip;
  if (!leg.hidden && !frozen()) {
    leg.innerHTML = groups().map((g) => {
      const list = store.agents.filter((a) => g.members.includes(a.key));
      const c = summarize(list);
      const w = worst(c);
      return `<span class="g-chip g-leg" data-group="${esc(g.id)}" data-drop="${esc(g.id)}" style="--gh:${g.hue};--gw:${STATE[w].color}" title="${esc(g.name)}: ${list.length} running, ${WORST[w]} · click to open it (Shift: stacked) · double-click to rename · drop a chat here to add it">
          <span class="g-worst"></span>${groupNameHtml(g)}<b>${list.length}</b>${c.needs ? `<em style="--c:${STATE.blocked.color}" title="${c.needs} need you">●${c.needs}</em>` : ''}${c.error ? `<em style="--c:${STATE.error.color}" title="${c.error} in error">●${c.error}</em>` : ''}<button type="button" class="g-break" title="Break up ${esc(g.name)}" aria-label="Break up ${esc(g.name)}">×</button></span>`;
    }).join('') + '<span class="g-chip g-out" data-drop="" title="Drop a chat here to take it out of its group">no group</span>';
  }
  $('#g-bar').hidden = $('#g-pick').hidden && leg.hidden;
  const input = document.querySelector('#roster .g-rename');
  if (input && document.activeElement !== input) { input.focus(); input.select(); }
}

/** Any chat the lists know by id: a running agent, a sleeper, a session read from disk, a History row. */
const lookupAny = (id) => store.byId.get(id) || store.records.get(id) || store.sleepers.find((s) => s.id === id) || store.history.find((r) => r.id === id || r.liveId === id) || null;

// ---------- events ----------

function bindGroups() {
  const roster = $('#roster');
  // Ctrl+click (⌘ on a Mac) picks a row out with the others picked out, or lets it go: for "Group them". Either list,
  // one selection: picking in one list lets go of what was picked out in the other
  roster.addEventListener('click', (e) => {
    const row = e.target.closest('#roster-list .agent-row, #history-list .agent-row');
    if (!row || !(e.ctrlKey || e.metaKey)) return;
    e.stopPropagation();
    e.preventDefault();
    const id = row.dataset.id;
    const list = row.closest('ul');
    const cur = picked().filter((x) => list.querySelector(`.agent-row[data-id="${CSS.escape(x)}"]`));
    const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
    pickOut(next, next.includes(store.selected) ? store.selected : next[0]);
    render();
  }, true);

  roster.addEventListener('click', (e) => {
    const t = e.target;
    if (t.closest('#g-make')) { makeGroup(store.group || []); return; }
    if (t.closest('#g-unpick')) { pickOut(store.selected ? [store.selected] : []); render(); return; }
    if (t.closest('.g-rename')) return;
    const brk = t.closest('.g-break');
    if (brk) { breakUp(brk.closest('[data-group]').dataset.group); return; }
    const open = t.closest('.g-open');
    if (open) { openGroup(open.closest('[data-group]').dataset.group, e.shiftKey); return; }
    const leg = t.closest('.g-leg');
    if (leg) { if (e.detail < 2) openGroup(leg.dataset.group, e.shiftKey); }
  });
  // pointing at a group's header (either list) or its chip lights its buildings on the map with the lesser ring
  roster.addEventListener('mouseover', (e) => world.lightGroup(e.target.closest?.('.s-head[data-group], .g-leg')?.dataset.group || null));
  roster.addEventListener('mouseleave', () => world.lightGroup(null));
  roster.addEventListener('dblclick', (e) => {
    const nm = e.target.closest('.g-name');
    if (!nm) return;
    ui.editing = nm.closest('[data-group]').dataset.group;
    render();
  });
  roster.addEventListener('keydown', (e) => {
    const input = e.target.closest('.g-rename');
    if (!input) return;
    e.stopPropagation(); // the map's keys stay out of a name being typed
    if (e.key === 'Enter') rename(input.dataset.group, input.value);
    else if (e.key === 'Escape') { ui.editing = null; render(); }
  });
  roster.addEventListener('focusout', (e) => {
    const input = e.target.closest?.('.g-rename');
    if (input && ui.editing === input.dataset.group) rename(input.dataset.group, input.value);
  });

  // a row dragged onto a group (its header, its chip, one of its rows) goes in; onto "Not in a group", out. Either
  // list: in History the groups' sections are where to drop it.
  for (const list of [$('#roster'), $('#history')]) {
    list.addEventListener('dragstart', (e) => {
      const row = e.target.closest?.('.agent-row[draggable="true"]');
      if (!row) return;
      ui.dragging = row.dataset.id;
      e.dataTransfer.setData('text/plain', row.dataset.id);
      e.dataTransfer.effectAllowed = 'move';
      document.body.classList.add('g-dragging');
    });
    const target = (e) => (ui.dragging ? e.target.closest?.('[data-drop]') : null);
    list.addEventListener('dragover', (e) => {
      const t = target(e);
      for (const x of document.querySelectorAll('.g-over')) if (x !== t) x.classList.remove('g-over');
      if (!t) return;
      e.preventDefault();
      t.classList.add('g-over');
    });
    list.addEventListener('drop', (e) => {
      const t = target(e);
      if (!t) return;
      e.preventDefault();
      const id = ui.dragging;
      ui.dragging = null;
      moveTo(id, t.dataset.drop);
    });
    list.addEventListener('dragend', () => {
      ui.dragging = null;
      document.body.classList.remove('g-dragging');
      for (const x of document.querySelectorAll('.g-over')) x.classList.remove('g-over');
      render();
    });
  }
}

export { onGroups, rowHook, groupOf, groupNameHtml, groupButtonsHtml, renderGroupBar, frozen, any as anyGroups, bindGroups,
  makeGroup, moveTo, moveAll, breakUp, openGroup, openSideBySide, startRename, frameGroup, groups, dropOnto };
