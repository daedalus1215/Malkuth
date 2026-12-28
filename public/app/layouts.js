// More-layouts (§5.3): tiled grid and full-bleed. Opt-in, row stays default.
// Based on the prototype on branch prototype/watch-many-chats (never merged there).
import { STATE, HARNESS } from '../world.js';
import { store, panel } from '../app.js';
import { $ } from './util.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
import { select } from './selection.js';

const STATE_LABEL = {
  thinking: 'thinking', tool: 'busy', responding: 'answering', idle: 'idle',
  blocked: 'needs you', done: 'finished', error: 'error', asleep: 'asleep', rested: 'rested',
};
const trunc = (s, n) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n);

let gridEl = null;
let stripEl = null;
const lastLines = new Map(); // agent id -> the Feed's last line (§5.3)
const lineSeen = new Map(); // agent id -> when its last line was fetched (throttle)
let feedTimer = null;

function liveAgents() { return (store.agents || []).filter((a) => !a.asleep); }

function dockRect() {
  const roster = $('#roster');
  const left = roster && roster.getClientRects().length ? roster.getBoundingClientRect().right + 8 : 12;
  const cons = $('#console');
  const bottom = cons && !cons.hidden ? cons.getBoundingClientRect().height + 8 : 8;
  return { left, right: 12, top: 64, bottom };
}

function lineFor(a) {
  return lastLines.get(a.id) || a.activity || a.lastPrompt || '';
}

function tileHtml(a) {
  const st = STATE[a.vs] || {};
  const color = st.color || 'var(--dim)';
  const need = a.vs === 'blocked' || a.vs === 'done' || !!a.question;
  const fore = store.selected === a.id;
  const flag = a.vs === 'blocked' ? (a.question ? 'Has a question' : 'Needs you')
    : a.vs === 'done' ? 'Finished' : a.vs === 'error' ? 'Error' : '';
  const state = STATE_LABEL[a.vs] || a.vs || '?';
  const activity = a.activity && a.activity !== a.vs ? a.activity : '';
  const line = lineFor(a);
  return `<button type="button" class="proto-tile${need ? ' need' : ''}${fore ? ' fore' : ''}" data-id="${esc(a.id)}" style="--st:${color}"
    title="${esc(a.title || a.name)} — click to ${fore ? 'put it back' : 'open'}">
    <div class="pt-top"><span class="pt-dot"></span><span class="pt-name">${esc(a.title || a.name)}</span>
      <span class="pt-harn">${esc(HARNESS[a.harness]?.label || a.harness || '')}</span></div>
    <div class="pt-state">${esc(state)}${activity ? ` · ${esc(trunc(activity, 64))}` : ''}</div>
    <div class="pt-last">${line ? esc(trunc(line, 120)) : '<i>no feed yet</i>'}</div>
    <div class="pt-badges">${flag ? `<span class="pt-flag">${esc(flag)}</span>` : ''}
      ${a.subagents?.length ? `<span class="pt-sub">${a.subagents.length} sub${a.subagents.length > 1 ? 's' : ''}</span>` : ''}</div>
  </button>`;
}

function ensureGrid() {
  if (gridEl) return gridEl;
  gridEl = document.createElement('div');
  gridEl.id = 'proto-grid';
  gridEl.className = 'proto-box';
  gridEl.innerHTML = '<div class="proto-head"></div><div id="proto-grid-body"></div>';
  gridEl.addEventListener('click', (e) => {
    const t = e.target.closest('.proto-tile');
    if (!t) return;
    const id = t.dataset.id;
    if (store.selected === id) select(null);
    else select(id);
  });
  document.body.appendChild(gridEl);
  return gridEl;
}

function ensureStrip() {
  if (stripEl) return stripEl;
  stripEl = document.createElement('div');
  stripEl.id = 'proto-strip';
  stripEl.addEventListener('click', (e) => {
    const t = e.target.closest('.proto-tile');
    if (!t) return;
    select(t.dataset.id);
  });
  document.body.appendChild(stripEl);
  return stripEl;
}

function renderGrid() {
  const el = ensureGrid();
  const r = dockRect();
  let right = r.right;
  // Promoted chat docks beside the grid (§5.3): grid makes room and stays watchable.
  if (store.selected && panel.isOpen) {
    const pr = panel.root.getBoundingClientRect();
    const want = pr.width ? innerWidth - pr.left + 8 : r.right;
    right = Math.max(r.right, Math.min(want, innerWidth - r.left - 232));
  }
  Object.assign(el.style, { left: `${r.left}px`, right: `${right}px`, top: `${r.top}px`, bottom: `${r.bottom}px` });
  el.hidden = false;
  const agents = liveAgents();
  const needs = agents.filter((a) => a.vs === 'blocked' || a.vs === 'done' || a.question).length;
  el.querySelector('.proto-head').innerHTML =
    `<b>${agents.length} chat${agents.length === 1 ? '' : 's'}</b>${needs ? ` · ${needs} need${needs === 1 ? 's' : ''} you` : ''}` +
    '<span class="proto-hint">click a tile to open · Esc puts it back</span>';
  el.querySelector('#proto-grid-body').innerHTML = agents.map(tileHtml).join('') || '<div class="proto-head">No live chats</div>';
}

function renderStrip() {
  const el = ensureStrip();
  const r = dockRect();
  const cons = $('#console');
  const stripBottom = cons && !cons.hidden ? cons.getBoundingClientRect().height + 12 : 12;
  Object.assign(el.style, { left: `${r.left}px`, right: `${r.right}px`, bottom: `${stripBottom}px` });
  document.documentElement.style.setProperty('--proto-bleed-bottom', `${stripBottom + 96 + 10}px`);
  el.hidden = false;
  const agents = liveAgents();
  el.innerHTML = agents.map(tileHtml).join('') || '<div class="proto-head">No live chats</div>';
}

function lastLineOf(evs) {
  for (let i = evs.length - 1; i >= 0; i--) {
    const e = evs[i];
    if (e.kind === 'tool') return `▸ ${e.name} · ${e.summary || ''}`;
    const text = (e.text || '').split('\n')[0];
    if (text) return text;
  }
  return '';
}

/** Each tile shows its chat's newest Feed line (§5.3): fetch (throttled per chat), not the roster's activity. */
async function refreshLines() {
  for (const a of liveAgents()) {
    const seen = lineSeen.get(a.id);
    if (seen && Date.now() - seen < 30e3) continue;
    lineSeen.set(a.id, Date.now());
    try {
      const r = await fetch(`/api/agents/${encodeURIComponent(a.id)}/feed?after=0`);
      const j = await r.json();
      lastLines.set(a.id, lastLineOf(j.events || []));
    } catch { /* server restarting; the fallback line stands */ }
  }
}

function startFeedTimer() {
  if (feedTimer) return;
  refreshLines();
  feedTimer = setInterval(refreshLines, 2500);
}
function stopFeedTimer() {
  if (feedTimer) { clearInterval(feedTimer); feedTimer = null; }
}

export function renderLayoutMode() {
  const layout = store.layout || 'row';
  const grid = layout === 'grid';
  const bleed = layout === 'bleed';
  document.body.classList.toggle('layout-grid', grid);
  document.body.classList.toggle('layout-bleed', bleed);
  if (gridEl) gridEl.hidden = !grid;
  if (stripEl) stripEl.hidden = !bleed;
  if (grid) { renderGrid(); startFeedTimer(); }
  if (bleed) {
    // Open on whoever needs you first (§5.3).
    if (!store.selected && liveAgents().length) {
      const needs = liveAgents().find((a) => a.vs === 'blocked' || a.vs === 'done' || a.question);
      select((needs || liveAgents()[0]).id);
      return; // select() will re-render
    }
    renderStrip(); startFeedTimer();
  }
  if (!grid && !bleed) stopFeedTimer();
}

export function layoutModeActive() {
  const l = store.layout || 'row';
  return l === 'grid' || l === 'bleed';
}
