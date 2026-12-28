// PROTOTYPE — malkuth#138 (wayfinder map #131): "How do you watch many chats at once?"
// Throwaway: branch prototype/watch-many-chats, never merged. Three variants of the chat dock, switchable
// with ?variant= (or the floating bar below, ← / →):
//
//   row    today's dock, untouched — the baseline: pins in one row of columns, cap 8, the 9th waits for room.
//   grid   tiled pins: every live chat a compact tile — state, last feed line, needs-you — in an adaptive grid
//          filling the dock's real estate; click a tile and the real chat panel docks beside it (the grid makes
//          room, staying watchable), Esc puts it back. No cap: the grid takes as many chats as fit, the rest
//          scroll. (The dock-beside promotion is the owner's call on #138, 2026-12-26.)
//   bleed  full-bleed: one chat covers the screen — the map stays behind it, the page's identity, never replaced
//          — and a filmstrip of tiles along the bottom switches chats. The strip's flags are all you get of the
//          others: that's what full-bleed trades away.
//
// Run: node tools/golden/stub.mjs → http://127.0.0.1:<port>/?theme=city&variant=grid
// The stub's fixture (tools/golden/fixture.mjs, feeds()) gives every chat a transcript, so tiles and panels
// both have real last lines. Nothing here touches the live server (4747) or anyone's state.
// The switcher only appears on localhost: a stray merge can't ship it anywhere else.

import { store, panel } from '../app.js';
import { STATE, HARNESS } from '../world.js';
import { select } from './selection.js';
import { pins, unpin } from './panels.js';
import { $ } from './util.js';
import { esc } from '../panel.js';
import { attentionKind } from './needs.js';

const VARIANTS = [
  ['row', 'row — today’s dock'],
  ['grid', 'grid — tiled pins'],
  ['bleed', 'bleed — full-screen'],
];

const STATE_LABEL = {
  thinking: 'thinking', tool: 'busy', responding: 'answering', idle: 'idle',
  blocked: 'needs you', done: 'finished', error: 'error', asleep: 'asleep', rested: 'rested',
};

let variant = 'row';
try {
  const v = new URLSearchParams(location.search).get('variant');
  if (VARIANTS.some(([k]) => k === v)) variant = v;
} catch { /* no location */ }

let switchEl = null;
let gridEl = null;
let stripEl = null;
const lastLines = new Map(); // agent id -> { line, t }
let renderTimer = null;
let feedTimer = null;
let bleedAutoPicked = false;

// ---------- the look: the app's own glass, on tiles of its own ----------

const CSS = `
#proto-switch { position: fixed; left: 50%; bottom: 14px; transform: translateX(-50%); z-index: 10000;
  display: flex; align-items: center; gap: 2px; background: #000; color: #fff; border: 1px solid rgba(255,255,255,0.35);
  border-radius: 999px; padding: 4px 6px; font: 600 12px/1 var(--sans); box-shadow: 0 6px 24px rgba(0,0,0,0.5); }
#proto-switch button { all: unset; cursor: pointer; padding: 4px 10px; border-radius: 999px; color: #fff; font: inherit; }
#proto-switch button:hover { background: rgba(255,255,255,0.18); }
#proto-switch-label { padding: 0 8px; white-space: nowrap; }

.proto-box { position: fixed; z-index: 3; display: flex; flex-direction: column; gap: 8px; }
.proto-head { display: flex; align-items: baseline; gap: 10px; padding: 2px 4px; color: var(--muted); font-size: 12px; }
.proto-head b { color: var(--text); font-size: 13px; }
.proto-head .proto-hint { color: var(--dim); }

#proto-grid { overflow: hidden; }
#proto-grid-body { flex: 1; overflow-y: auto; display: grid; grid-template-columns: repeat(auto-fill, minmax(216px, 1fr));
  gap: 8px; align-content: start; padding: 2px; }

.proto-tile { position: relative; display: flex; flex-direction: column; gap: 5px; min-height: 118px; padding: 10px 12px;
  background: var(--glass-strong); border: 1px solid var(--line); border-left: 3px solid var(--st, var(--dim));
  border-radius: var(--r-lg); backdrop-filter: blur(12px); cursor: pointer; overflow: hidden;
  transition: border-color 0.15s ease, transform 0.15s ease; }
.proto-tile:hover { border-color: var(--line-strong); transform: translateY(-1px); }
.proto-tile.fore { outline: 2px solid var(--accent); outline-offset: -1px; }
.proto-tile.need { animation: proto-pulse 1.6s ease-in-out infinite; }
@keyframes proto-pulse { 0%, 100% { box-shadow: 0 0 0 0 color-mix(in srgb, var(--st) 0%, transparent); }
  50% { box-shadow: 0 0 0 3px color-mix(in srgb, var(--st) 45%, transparent); } }
.pt-top { display: flex; align-items: center; gap: 7px; min-width: 0; }
.pt-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--st, var(--dim)); flex: none; }
.pt-name { font-weight: 700; font-size: 13px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pt-harn { margin-left: auto; flex: none; color: var(--dim); font-size: 10px; text-transform: uppercase; letter-spacing: 0.04em; }
.pt-state { color: var(--muted); font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pt-last { color: var(--text); font-size: 12px; line-height: 1.35; display: -webkit-box; -webkit-line-clamp: 2;
  -webkit-box-orient: vertical; overflow: hidden; overflow-wrap: anywhere; }
.pt-badges { margin-top: auto; display: flex; gap: 5px; flex-wrap: wrap; }
.pt-flag { border: 1px solid color-mix(in srgb, var(--st) 55%, transparent); background: color-mix(in srgb, var(--st) 16%, transparent);
  color: var(--st); border-radius: var(--r-pill); padding: 1px 8px; font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; }
.pt-sub { border: 1px solid var(--line); border-radius: var(--r-pill); padding: 1px 8px; font-size: 10px; color: var(--dim); }

#proto-strip { position: fixed; z-index: 3; flex-direction: row; align-items: stretch; gap: 6px; height: 96px; padding: 8px; overflow-x: auto;
  background: var(--glass); border: 1px solid var(--line); border-radius: var(--r-lg); backdrop-filter: blur(12px); }
#proto-strip .proto-tile { min-height: 0; min-width: 168px; width: 168px; flex: none; }
#proto-strip .pt-last { -webkit-line-clamp: 1; }

body.proto-bleed .panel { left: calc(var(--map-left, 320px) + 8px) !important; right: 12px !important; top: 64px !important;
  bottom: var(--proto-bleed-bottom, 118px) !important; width: auto !important; }
body.proto-grid .panel { box-shadow: 0 18px 60px rgba(0,0,0,0.55); }
`;

// ---------- geometry: the dock's real estate, as the app itself measures it ----------

function dockRect() {
  const roster = $('#roster');
  const left = roster.getClientRects().length ? roster.getBoundingClientRect().right + 8 : 12;
  const cons = $('#console');
  const bottom = cons && !cons.hidden ? cons.getBoundingClientRect().height + 8 : 8;
  return { left, right: 12, top: 64, bottom };
}

function placeBox(el) {
  const r = dockRect();
  Object.assign(el.style, { left: `${r.left}px`, right: `${r.right}px`, top: `${r.top}px`, bottom: `${r.bottom}px` });
}

// ---------- tiles: one component, two layouts (the grid and the strip) ----------

const trunc = (s, n) => (s || '').replace(/\s+/g, ' ').trim().slice(0, n);

function tileHtml(a) {
  const st = STATE[a.vs] || {};
  const color = st.color || 'var(--dim)';
  const kind = attentionKind(a);
  const need = !!kind;
  const fore = store.selected === a.id;
  const flag = kind === 'blocked' ? (a.question ? 'Has a question' : 'Needs you')
    : kind === 'stuck' ? 'Stuck' : kind === 'error' ? 'Error' : kind === 'done' ? 'Finished' : '';
  const state = kind === 'stuck' ? 'stuck' : (STATE_LABEL[a.vs] || a.vs || '?');
  const activity = a.activity && a.activity !== a.vs ? a.activity : '';
  const line = lastLines.get(a.id)?.line || '';
  return `<div class="proto-tile${need ? ' need' : ''}${fore ? ' fore' : ''}" data-id="${esc(a.id)}" style="--st:${color}"
    title="${esc(a.title || a.name)} — click to ${fore ? 'put it back' : 'bring it up'}, Esc puts it back">
    <div class="pt-top"><span class="pt-dot"></span><span class="pt-name">${esc(a.title || a.name)}</span>
      <span class="pt-harn">${esc(HARNESS[a.harness]?.label || a.harness || '')}</span></div>
    <div class="pt-state">${esc(state)}${activity ? ` · ${esc(trunc(activity, 64))}` : ''}</div>
    <div class="pt-last">${line ? esc(trunc(line, 120)) : '<i>no feed yet</i>'}</div>
    <div class="pt-badges">${flag ? `<span class="pt-flag">${esc(flag)}</span>` : ''}
      ${a.subagents?.length ? `<span class="pt-sub">${a.subagents.length} sub${a.subagents.length > 1 ? 's' : ''}</span>` : ''}</div>
  </div>`;
}

const liveAgents = () => (store.agents || []).filter((a) => !a.asleep);

// ---------- variant B: the tiled grid ----------

function renderGrid() {
  if (!gridEl) {
    gridEl = document.createElement('div');
    gridEl.id = 'proto-grid';
    gridEl.className = 'proto-box';
    gridEl.innerHTML = '<div class="proto-head"></div><div id="proto-grid-body"></div>';
    document.body.appendChild(gridEl);
    gridEl.addEventListener('click', (e) => {
      const t = e.target.closest('.proto-tile');
      if (t) promote(t.dataset.id);
    });
  }
  // a promoted chat docks beside the grid: the grid makes room and stays watchable (the map's expand-and-share)
  const r = dockRect();
  let right = r.right;
  if (store.selected) {
    const pr = panel.root.getBoundingClientRect();
    const want = pr.width ? innerWidth - pr.left + 8 : r.right; // the grid's right edge, just right of the panel
    right = Math.max(r.right, Math.min(want, innerWidth - r.left - 232)); // …but keep ≥232px of grid if it can
  }
  Object.assign(gridEl.style, { left: `${r.left}px`, right: `${right}px`, top: `${r.top}px`, bottom: `${r.bottom}px` });
  gridEl.hidden = false;
  const agents = liveAgents();
  const needs = agents.filter((a) => attentionKind(a)).length; // same set as the Drawer (§6.1): blocked + stuck + error + done
  gridEl.querySelector('.proto-head').innerHTML =
    `<b>${agents.length} chat${agents.length === 1 ? '' : 's'}</b>${needs ? ` · ${needs} need${needs === 1 ? 's' : ''} you` : ''}` +
    '<span class="proto-hint">click a tile to bring its chat up · Esc puts it back · no cap: as many as fit, the rest scroll</span>';
  gridEl.querySelector('#proto-grid-body').innerHTML = agents.map(tileHtml).join('')
    || '<div class="proto-head">waiting for the stream…</div>';
}

/** A tile's chat comes to the fore (the real panel, over the grid); the fore one's tile puts it back. */
function promote(id) {
  if (store.selected === id) select(null);
  else select(id);
}

// ---------- variant C: full-bleed with the filmstrip ----------

function renderStrip() {
  if (!stripEl) {
    stripEl = document.createElement('div');
    stripEl.id = 'proto-strip';
    document.body.appendChild(stripEl);
    stripEl.addEventListener('click', (e) => {
      const t = e.target.closest('.proto-tile');
      if (t) promote(t.dataset.id);
    });
  }
  const r = dockRect();
  const cons = $('#console');
  const stripBottom = cons && !cons.hidden ? cons.getBoundingClientRect().height + 12 : 12;
  Object.assign(stripEl.style, { left: `${r.left}px`, right: `${r.right}px`, bottom: `${stripBottom}px` });
  document.documentElement.style.setProperty('--proto-bleed-bottom', `${stripBottom + 96 + 10}px`);
  stripEl.hidden = false;
  stripEl.innerHTML = liveAgents().map(tileHtml).join('') || '<div class="proto-head">waiting for the stream…</div>';
}

// ---------- switching ----------

function setVariant(v) {
  variant = v;
  try {
    const url = new URL(location.href);
    url.searchParams.set('variant', v);
    history.replaceState(null, '', url);
  } catch { /* no history */ }
  applyVariant();
}

function step(dir) {
  const i = VARIANTS.findIndex(([k]) => k === variant);
  setVariant(VARIANTS[(i + dir + VARIANTS.length) % VARIANTS.length][0]);
}

function applyVariant() {
  document.body.classList.toggle('proto-grid', variant === 'grid');
  document.body.classList.toggle('proto-bleed', variant === 'bleed');
  if (gridEl) gridEl.hidden = variant !== 'grid';
  if (stripEl) stripEl.hidden = variant !== 'bleed';
  if (switchEl) switchEl.querySelector('#proto-switch-label').textContent =
    `${'ABC'[VARIANTS.findIndex(([k]) => k === variant)]} · ${VARIANTS.find(([k]) => k === variant)[1]}`;
  // the variants own the screen: pinned chats give way to tiles (the grid replaces pins; bleed shows one at a time)
  if (variant !== 'row') for (const p of [...pins]) unpin(p.id);
  bleedAutoPicked = variant !== 'bleed'; // (the pick retries in the tick until the stream's agents land; once per arrival)
  if (variant !== 'row') { renderTick(); startTimers(); } else { stopTimers(); }
}

function renderTick() {
  if (variant === 'bleed' && !bleedAutoPicked && !store.selected && liveAgents().length) {
    bleedAutoPicked = true;
    const needs = liveAgents().find((a) => a.vs === 'blocked' || a.question);
    select((needs || liveAgents()[0]).id); // (a chat that needs you first, else the first: full-bleed opens on news)
  }
  if (variant === 'grid') renderGrid();
  else if (variant === 'bleed') renderStrip();
}

function startTimers() {
  if (!renderTimer) renderTimer = setInterval(renderTick, 700);
  if (!feedTimer) feedTimer = setInterval(refreshLines, 2500);
}

function stopTimers() {
  clearInterval(renderTimer); renderTimer = null;
  clearInterval(feedTimer); feedTimer = null;
}

// ---------- last lines: each chat's newest feed event, so a tile shows what it's doing ----------

function lastLineOf(evs) {
  for (let i = evs.length - 1; i >= 0; i--) {
    const e = evs[i];
    if (e.kind === 'tool') return `▸ ${e.name} · ${e.summary || ''}`;
    const text = (e.text || '').split('\n')[0];
    if (text) return text;
  }
  return '';
}

async function refreshLines() {
  for (const a of liveAgents()) {
    const seen = lastLines.get(a.id);
    if (seen && Date.now() - seen.t < 30e3) continue;
    try {
      const r = await fetch(`/api/agents/${encodeURIComponent(a.id)}/feed?after=0`);
      const j = await r.json();
      lastLines.set(a.id, { line: lastLineOf(j.events || []), t: Date.now() });
    } catch { /* the stub, restarting */ }
  }
}

// ---------- the switcher: a pill, clearly not part of the design ----------

function buildSwitcher() {
  switchEl = document.createElement('div');
  switchEl.id = 'proto-switch';
  switchEl.innerHTML = '<button data-dir="-1" title="Previous variant (←)">◀</button>'
    + '<span id="proto-switch-label"></span>'
    + '<button data-dir="1" title="Next variant (→)">▶</button>';
  switchEl.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-dir]');
    if (b) step(Number(b.dataset.dir));
  });
  document.body.appendChild(switchEl);
  addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.target.closest?.('input, textarea, select, [contenteditable]')) return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
  });
}

// ---------- boot ----------

function boot() {
  if (!/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) return; // a stray merge ships nothing
  const style = document.createElement('style');
  style.id = 'proto-style';
  style.textContent = CSS;
  document.head.appendChild(style);
  buildSwitcher();
  addEventListener('resize', () => { if (variant !== 'row') renderTick(); });
  applyVariant();
}

setTimeout(boot, 0); // (app.js's bindings live by then: modules finish before timers run)