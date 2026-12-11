// Groups of chats, as the roster shows them: a folding header per group in the Agents tab, its chats under it
// on its colour and the ones in no group below. A folded group still shows its chats that need you. Where the roster
// keeps a section per box instead (several boxes, Sections), each grouped row carries its group's chip, and a strip of
// the groups' chips over the list stands in for the headers.
// The groups themselves are the server's (lib/groups.js), so every page and box sees the same ones; only which are
// folded is this browser's.
import { STATE } from '../world.js';
import { rowHtml, rosterOrder, summarize, esc, postJson } from '../panel.js';
import { store, panel } from '../app.js';
import { $, load, save } from './util.js';
import { pins, openPin, unpin, setSeq, toast } from './panels.js';
import { flatten } from './dock.js';
import { render, pickOut, picked, updateInsets } from './chrome.js';

const NEEDS = new Set(['blocked', 'done']);
const WORST = { blocked: 'needs you', error: 'error', tool: 'busy', idle: 'idle' };

const ui = {
  folded: load('malkuth.groupFold', {}), // group id -> folded, in this browser
  editing: null, // the group being renamed
  dragging: null, // the chat being dragged
};

/** The groups, from the server: [{ id, name, hue, members: [session key] }]. */
const groups = () => store.groups || [];
const groupOf = (a) => (a?.key ? groups().find((g) => g.members.includes(a.key)) || null : null);
const any = () => groups().length > 0;

function onGroups(list) {
  store.groups = Array.isArray(list) ? list : [];
  for (const id of Object.keys(ui.folded)) if (!groups().some((g) => g.id === id)) delete ui.folded[id];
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

/** A chat into a group, or (group '') out of its own. */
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

/**
 * Opens a whole group in one move: its neediest running chat to the fore, the rest pinned beside it (side by side, or
 * stacked two high), and all of them picked out together, so the message box can go to each.
 */
function openGroup(group, stacked) {
  const g = groups().find((x) => x.id === group);
  const list = rosterOrder(store.agents.filter((a) => g?.members.includes(a.key)));
  if (!list.length) { toast(`None of ${g?.name || 'that group'}'s chats are running`, true); return; }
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
  toast(`Opened ${g.name}: ${list.length} chat${list.length === 1 ? '' : 's'}${stacked ? ', stacked' : ''}`);
}

// ---------- drawing ----------

const worst = (c) => (c.needs ? 'blocked' : c.error ? 'error' : c.working ? 'tool' : 'idle');

function tally(c, asleep) {
  return [
    c.needs ? `<span class="g-pill" style="--c:${STATE.blocked.color}">${c.needs} need${c.needs === 1 ? 's' : ''} you</span>` : '',
    c.error ? `<span class="g-pill" style="--c:${STATE.error.color}">${c.error} error</span>` : '',
    c.working ? `<span class="g-pill" style="--c:${STATE.tool.color}">${c.working} busy</span>` : '',
    c.idle ? `<span class="g-pill dim">${c.idle} idle</span>` : '',
    asleep ? `<span class="g-pill dim">${asleep} asleep</span>` : '',
  ].join('');
}

function nameHtml(g) {
  return ui.editing === g.id
    ? `<input class="g-rename" data-group="${esc(g.id)}" value="${esc(g.name)}" maxlength="40" spellcheck="false" aria-label="Group name">`
    : `<span class="g-name" title="Double-click to rename">${esc(g.name)}</span>`;
}

/** A group's header: its colour, name, count, worst state and tally; ⧉ opens it (Shift: stacked), × breaks it up. */
function headHtml(g, list, asleep, folded) {
  const c = summarize(list);
  const w = worst(c);
  return `<li class="g-head${folded ? ' shut' : ''}" data-group="${esc(g.id)}" data-drop="${esc(g.id)}" data-worst="${w}" style="--gh:${g.hue};--gw:${STATE[w].color}" title="${esc(g.name)}: ${WORST[w]} · click to ${folded ? 'open' : 'fold'} · drop a chat here to add it">
      <span class="g-caret">${folded ? '▸' : '▾'}</span><span class="g-worst"></span>${nameHtml(g)}<span class="g-count">${list.length}</span>
      <button type="button" class="g-open" title="Open the group: its chats side by side (Shift+click: stacked two high)" aria-label="Open ${esc(g.name)}">⧉</button><button type="button" class="g-break" title="Break up the group (its chats stay)" aria-label="Break up ${esc(g.name)}">×</button>
      <span class="g-tally">${tally(c, asleep)}</span>
    </li>`;
}

/** Each row's group bits (panel.js asks): draggable, where it drops, picked out; its chip where there are no headers. */
function rowHook(a) {
  if (!a.key) return null;
  const g = groupOf(a);
  const picked = store.group?.includes(a.id) ? ' picked' : '';
  if (!any()) return picked ? { cls: picked } : null;
  return {
    cls: picked + (g && !chipsOnly() ? ' g-in' : ''),
    attrs: ` draggable="true" data-drop="${esc(g?.id || '')}"`,
    style: g ? `;--gh:${g.hue}` : '',
    chip: g && chipsOnly() ? `<span class="g-chip" style="--gh:${g.hue}" title="In ${esc(g.name)}">${esc(g.name)}</span>` : '',
  };
}

let sections = false; // the roster's drawn as a section per box: the groups show as chips (chrome.js sets it)
const chipsOnly = () => sections;

/** While a name's being typed or a row dragged, the list holds still: redrawing it would lose either. */
const frozen = () => !!ui.dragging || (!!ui.editing && document.activeElement?.classList.contains('g-rename'));

/**
 * The Agents tab as a folding header per group, its running chats under it, then the ones in no group, then those
 * asleep. A folded group still shows its chats that need you. Returns the rows' order (1–9, Tab and N go by it).
 */
function renderGrouped(el, agents, asleep, selected, now, empty) {
  sections = false;
  const order = [];
  let n = 0;
  const row = (a) => { order.push(a); return rowHtml(a, { selected, now, kbd: n < 9 ? ++n : (n++, null), noHost: !!empty }); };
  const sleeping = new Set(store.sleepers.map((s) => s.key));
  let html = '';
  for (const g of groups()) {
    const list = rosterOrder(agents.filter((a) => g.members.includes(a.key)));
    const folded = !!ui.folded[g.id];
    html += headHtml(g, list, g.members.filter((k) => sleeping.has(k)).length, folded);
    html += (folded ? list.filter((a) => NEEDS.has(a.vs)) : list).map(row).join('');
    if (!list.length && !folded) html += `<li class="g-empty" data-drop="${esc(g.id)}">None of its chats are running. Drop one here to add it.</li>`;
  }
  const loose = rosterOrder(agents.filter((a) => !groupOf(a)));
  html += `<li class="g-loose" data-drop="" title="Drop a chat here to take it out of its group">Not in a group · ${loose.length}</li>`;
  html += loose.map(row).join('');
  if (asleep.length) {
    html += `<li class="section">Asleep · ${asleep.length}</li>`;
    html += asleep.map((a) => rowHtml(a, { selected, now, noHost: !!empty })).join('');
  }
  if (!frozen()) el.innerHTML = html;
  return order;
}

/** The bar over the list: "Group them" for chats picked out, and (with a section per box) the groups' chips. */
function renderGroupBar(boxSections) {
  sections = boxSections && any();
  const many = store.group?.length > 1 ? store.group : null;
  $('#g-pick').hidden = !many;
  if (many) {
    const g = groups().find((x) => many.every((id) => x.members.includes(lookupAny(id)?.key)));
    $('#g-pick-n').textContent = `${many.length} picked out${g ? `: all of ${g.name}` : ''}`;
    $('#g-make').hidden = !!g;
  }
  const leg = $('#g-legend');
  leg.hidden = !sections;
  if (!leg.hidden && !frozen()) {
    leg.innerHTML = groups().map((g) => {
      const list = store.agents.filter((a) => g.members.includes(a.key));
      const c = summarize(list);
      const w = worst(c);
      return `<span class="g-chip g-leg" data-group="${esc(g.id)}" data-drop="${esc(g.id)}" style="--gh:${g.hue};--gw:${STATE[w].color}" title="${esc(g.name)}: ${list.length} running, ${WORST[w]} · click to open it (Shift: stacked) · double-click to rename · drop a chat here to add it">
          <span class="g-worst"></span>${nameHtml(g)}<b>${list.length}</b>${c.needs ? `<em style="--c:${STATE.blocked.color}" title="${c.needs} need you">●${c.needs}</em>` : ''}${c.error ? `<em style="--c:${STATE.error.color}" title="${c.error} in error">●${c.error}</em>` : ''}<button type="button" class="g-break" title="Break up ${esc(g.name)}" aria-label="Break up ${esc(g.name)}">×</button></span>`;
    }).join('') + '<span class="g-chip g-out" data-drop="" title="Drop a chat here to take it out of its group">no group</span>';
  }
  $('#g-bar').hidden = $('#g-pick').hidden && leg.hidden;
  const input = document.querySelector('#roster .g-rename');
  if (input && document.activeElement !== input) { input.focus(); input.select(); }
}

const lookupAny = (id) => store.byId.get(id) || store.sleepers.find((s) => s.id === id) || null;

// ---------- events ----------

function bindGroups() {
  const roster = $('#roster');
  // Ctrl+click (⌘ on a Mac) picks a row out with the others picked out, or lets it go: for "Group them"
  roster.addEventListener('click', (e) => {
    const row = e.target.closest('#roster-list .agent-row');
    if (!row || !(e.ctrlKey || e.metaKey)) return;
    e.stopPropagation();
    e.preventDefault();
    const id = row.dataset.id;
    const cur = picked();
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
    if (leg) { if (e.detail < 2) openGroup(leg.dataset.group, e.shiftKey); return; }
    const head = t.closest('.g-head');
    if (head) {
      const id = head.dataset.group;
      if (ui.folded[id]) delete ui.folded[id]; else ui.folded[id] = true;
      save('malkuth.groupFold', ui.folded);
      render();
    }
  });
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

  // a row dragged onto a group (its header, its chip, one of its rows) goes in; onto "Not in a group", out
  roster.addEventListener('dragstart', (e) => {
    const row = e.target.closest?.('.agent-row[draggable="true"]');
    if (!row) return;
    ui.dragging = row.dataset.id;
    e.dataTransfer.setData('text/plain', row.dataset.id);
    e.dataTransfer.effectAllowed = 'move';
    document.body.classList.add('g-dragging');
  });
  const target = (e) => (ui.dragging ? e.target.closest?.('[data-drop]') : null);
  roster.addEventListener('dragover', (e) => {
    const t = target(e);
    for (const x of roster.querySelectorAll('.g-over')) if (x !== t) x.classList.remove('g-over');
    if (!t) return;
    e.preventDefault();
    t.classList.add('g-over');
  });
  roster.addEventListener('drop', (e) => {
    const t = target(e);
    if (!t) return;
    e.preventDefault();
    const id = ui.dragging;
    ui.dragging = null;
    moveTo(id, t.dataset.drop);
  });
  roster.addEventListener('dragend', () => {
    ui.dragging = null;
    document.body.classList.remove('g-dragging');
    for (const x of roster.querySelectorAll('.g-over')) x.classList.remove('g-over');
    render();
  });
}

export { onGroups, rowHook, renderGrouped, renderGroupBar, frozen, any as anyGroups, bindGroups };
