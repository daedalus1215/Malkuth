// Roster list, agent detail panel and the live transcript feed.
import { STATE, BUSY, HARNESS, TOOL_ICON, drawSprite, modelColor } from './world.js';
import { ansiToHtml } from './ansi.js';
import { PromptHistory } from './history.js';
import { SlashMenu } from './slash.js';
import { trackDrag } from './drag.js';
import { ECHO_GRACE_MS, echoMatchKey, echoMatchesEvent, unwrapPasted } from './app/feed-echo.js';
import { menuFallback, uploadPictures, sendToMany } from './app/answer.js';
import { finishedMarkerText, changesEmptyText } from './app/verify.js';
import { jumpTargetSeq, jumpSettled, jumpNeedsPaging } from './app/feedjump.js';

const READING_VIEWS = ['off', 'tall', 'wide']; // the panel's views, in the order E steps through them
const FEED_MAX_ROWS = 1000; // windowed Feed (§3): the DOM keeps at most this many rows; the rest stays re-fetchable
const FONT_MIN = 0.7; // feed text scale, A− / A+
const FONT_MAX = 1.8;

// A chat's ⋯ menu: its buttons fold away so the chat is left for the title, tabs, feed and message box. One menu is open at a time.
let panelMenu = null; // { el, owner, btn, onDoc }

function closePanelMenu(refocus = false) {
  const e = panelMenu;
  if (!e) return;
  panelMenu = null;
  document.removeEventListener('pointerdown', e.onDoc, true);
  e.el.remove();
  e.btn.setAttribute('aria-expanded', 'false');
  if (refocus && e.btn.isConnected) e.btn.focus();
}

function openPanelMenu(owner) {
  closePanelMenu();
  const btn = owner.overflowBtn;
  const m = document.createElement('div');
  m.id = 'panel-menu';
  m.setAttribute('role', 'menu');
  m.setAttribute('aria-label', 'Chat controls');
  m.tabIndex = -1;
  m.innerHTML = owner.overflowHtml();
  document.body.appendChild(m);
  const r = btn.getBoundingClientRect();
  const box = m.getBoundingClientRect();
  m.style.left = `${Math.max(8, Math.min(r.right - box.width, innerWidth - box.width - 8))}px`;
  const below = r.bottom + 4;
  m.style.top = `${below + box.height <= innerHeight - 8 ? below : Math.max(8, r.top - box.height - 4)}px`;
  btn.setAttribute('aria-expanded', 'true');
  const onDoc = (e) => { if (!m.contains(e.target) && !btn.contains(e.target)) closePanelMenu(); };
  const entry = { el: m, owner, btn, onDoc };
  panelMenu = entry;
  document.addEventListener('pointerdown', onDoc, true);
  m.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    const { act, key } = b.dataset;
    closePanelMenu();
    if (key != null) owner.key(key);
    else if (act) owner.overflowAct(act);
  });
  m.addEventListener('keydown', (e) => {
    e.stopPropagation(); // the menu is modal to the keys: the app's shortcuts wait until it closes
    const all = [...m.querySelectorAll('button:not(:disabled)')];
    const i = all.indexOf(document.activeElement);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!all.length) return;
      all[e.key === 'ArrowDown' ? (i + 1) % all.length : i <= 0 ? all.length - 1 : i - 1].focus();
    } else if (e.key === 'Home') { e.preventDefault(); all[0]?.focus(); }
    else if (e.key === 'End') { e.preventDefault(); all.at(-1)?.focus(); }
    else if (e.key === 'Escape') { e.preventDefault(); closePanelMenu(true); }
    else if (e.key === 'Tab') { e.preventDefault(); closePanelMenu(true); }
  });
  m.querySelector('button:not(:disabled)')?.focus();
}

/** The page not in view (another tab, a minimised window): its polls wait longer, as there's no one to show. */
const hidden = () => typeof document !== 'undefined' && document.hidden;
// back in view: poll at once rather than finish a long wait
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (!document.hidden) window.malkuth?.wake?.(); });

export const postJson = async (url, body) => {
  const r = await fetch(url, { method: 'POST', headers: { 'x-malkuth': '1', 'content-type': 'application/json' }, body: JSON.stringify(body) });
  let j = {};
  try { j = await r.json(); } catch { /* empty */ }
  return { ok: r.ok && j.ok !== false, ...j };
};

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function shortModel(m) {
  if (!m) return 'unknown model';
  return m.split('/').pop().replace(/^claude-/, '').replace(/-GGUF.*$/i, '').replace(/:.*$/, '').replace(/-\d{8}$/, '');
}

export function ago(ms) {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 48) return `${h}h ${m % 60}m`;
  return `${Math.floor(h / 24)}d`;
}

const fmtTok = (n) => (n == null ? '—' : n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${Math.round(n / 1e3)}k` : String(n));
export const fmtCost = (n) => (n == null ? '—' : n > 0 && n < 0.01 ? '<$0.01' : `$${(Number(n) || 0).toFixed(2)}`);
/** A session's cost in the panel: ≈ when estimated from tokens at list prices, plain when opencode recorded it. */
function costHtml(a) {
  const est = a.costEstimated && a.cost > 0;
  const title = a.costEstimated
    ? a.cost > 0
      ? 'Estimated from this session\'s tokens at model list prices — on a flat-rate plan (such as OpenCode Go) this is what the usage counts against your allowance'
      : 'Estimated from this session\'s tokens: its models are free'
    : 'Recorded by opencode for this session';
  return `<span title="${esc(title)}">${est ? '≈ ' : ''}${esc(fmtCost(a.cost))}</span>`;
}
const tildify = (p) => String(p ?? '').replace(/^([^/:]+:)?\/home\/[^/]+/, '$1~'); // an outpost's folders are `box:/home/…`
const clock = (t) => (t ? new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '');
const harnessLabel = (h) => HARNESS[h]?.label || h;

const TERM_HISTORY = 2000; // scrollback lines the terminal tab shows above the screen
const PRIORITY = { blocked: 0, done: 1, error: 2, tool: 3, thinking: 3, responding: 3, idle: 4, asleep: 6 };
export function rosterOrder(agents) {
  return [...agents].sort((a, b) => (PRIORITY[a.vs] ?? 5) - (PRIORITY[b.vs] ?? 5) || (b.stateSince || 0) - (a.stateSince || 0));
}

// Each row's group bits (app/groups.js): { cls, attrs, style, chip }, or null. `chips`: wear its group's chip rather
// than sit under a group header; `drag`: it can be dragged onto a group.
let rowHook = () => null;
export function setRowHook(fn) { rowHook = fn; }

// A row's last-prompt line, expanded to the chat's last three (§10.5): session key -> [{ t, text }] while expanded.
const lastThree = new Map();
export function setLastThree(key, list) {
  if (list?.length) lastThree.set(key, list);
  else lastThree.delete(key);
}
const hm = (t) => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
function lastPromptLine(a) {
  if (!a.lastPrompt || !a.key) return '';
  const three = lastThree.get(a.key);
  const one = esc(String(a.lastPrompt).replace(/\s+/g, ' ').trim());
  if (!three) return `<div class="r-lp" data-lp="${esc(a.key)}" title="Its last prompts"><span class="lp-one">${one}</span></div>`;
  return `<div class="r-lp open" data-lp="${esc(a.key)}">${three.map((p) => `<div class="lp-row"><span class="lp-when">${hm(p.t)}</span><span class="lp-txt">${esc(String(p.text).replace(/\s+/g, ' ').trim())}</span></div>`).join('')}</div>`;
}

export function rowHtml(a, { selected, now, kbd = null, extra = '', noHost = false, chips = false, drag = true }) {
  const hk = rowHook(a, { chips, drag }) || {};
  const H = HARNESS[a.harness] || HARNESS.claude;
  const st = STATE[a.vs] || STATE.idle;
  const sub = [harnessLabel(a.harness), shortModel(a.model), a.project].filter(Boolean).map(esc).join(' · ');
  const minions = (a.subagents?.length ? ` <span class="minions" title="active subagents">+${a.subagents.length}</span>` : '')
    + (a.host && !noHost ? ` <span class="host${a.lost ? ' lost' : ''}" style="--bh:${boxHue(a.host)}" title="${a.lost ? `Lost contact with ${esc(a.host)}` : `On ${esc(a.host)}`}">${esc(a.host)}</span>` : '')
    + (a.control ? ' <span class="ctl" title="In tmux: you can message it from here">⌨</span>' : '')
    + (a.stuck ? ` <span class="warn" title="Looks stuck: ${esc(a.stuck.text)}">⚠</span>` : '')
    + (a.conflicts?.some((c) => c.kind === 'file') ? ` <span class="warn" title="Editing the same files as another agent">⚡</span>` : '')
    + (a.orders?.length ? ` <span class="minions" title="${a.orders.length} queued order${a.orders.length === 1 ? '' : 's'}">☰${a.orders.length}</span>` : '')
    + extra;
  const act = a.vs === 'done' && !a.question ? `Finished: ${a.activity}` : a.activity;
  return `<li class="agent-row${a.id === selected ? ' sel' : ''}${hk.cls || ''}"${hk.attrs || ''} data-id="${esc(a.id)}" data-vs="${a.vs}" style="--st:${st.color};--hb:${H.body}${hk.style || ''}">
      <span class="badge" title="${esc(H.label)}">${H.glyph}</span>
      <div class="meta">
        <div class="r1"><span class="nm">${esc(a.title || a.name)}</span>${minions}<span class="since">${kbd ? `<kbd>${kbd}</kbd>` : ''}${ago(now - (a.stateSince || now))}</span></div>
        <div class="r2"><span class="dot"></span><span class="act">${esc(act)}</span></div>
        ${lastPromptLine(a)}
        <div class="r3">${hk.chip || ''}${sub}</div>
      </div>
    </li>`;
}

/** A box's own colour (a hue), the same everywhere it shows: its chip, its section, its button on the rail. */
export function boxHue(name) {
  if (!name) return 210; // this box
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return (h % 300) + 30; // clear of this box's blue at either end
}

/** "3 · 1 needs you": what a box's agents are up to, for its section and its rail button. */
export function boxCounts(agents) {
  const c = summarize(agents);
  return { ...c, total: agents.length };
}

/**
 * One section header for either list: the fold caret, the worst-state dot (the Agents list's), the name and the
 * count. `extra` is what the axis adds (+ on a box or a project, ⧉ and × on a group); `hue` is the colour a box's
 * or a group's header keeps. A folded section's caret points right.
 */
export function headHtml(s, folded, { name = esc(s.name), worst = null, color = '', extra = '', title = '', hue = null } = {}) {
  const style = [hue != null ? `--sh:${hue}` : '', color ? `--sw:${color}` : ''].filter(Boolean).join(';');
  return `<li class="s-head${hue != null ? ' hued' : ''}${folded ? ' shut' : ''}" data-key="${esc(s.id ?? '')}"${s.drop != null ? ` data-drop="${esc(s.drop)}"` : ''}`
    + `${s.group != null ? ` data-group="${esc(s.group)}"` : ''}${worst ? ` data-worst="${worst}"` : ''}${style ? ` style="${style}"` : ''} title="${esc(title)}">`
    + `<span class="s-caret">${folded ? '▸' : '▾'}</span>${worst ? '<span class="s-worst"></span>' : ''}<span class="s-name">${name}</span>`
    + `<span class="s-count">${s.rows.length}</span>${extra}</li>`;
}

/**
 * Draws a list cut into sections: `plan` is what app/sections.js laid out. head(section, folded) and row(row, kbd,
 * section) give the HTML; note(section) is a line under a header with nothing to show; empty is the whole list's.
 */
export function renderSections(el, plan, { head, row, note = () => '', empty = '' }) {
  let html = '';
  for (const s of plan.sections) {
    if (s.section.head !== false) html += head(s.section, s.folded);
    for (const r of s.rows) html += row(r.row, r.kbd, s.section);
    if (!s.rows.length && !s.folded && s.section.head !== false) html += note(s.section);
  }
  el.innerHTML = html || empty;
}

const OUTCOME = {
  'mid-task': ['stopped mid-task', '#ff8a3d'], asked: ['asked you', '#ffd34d'], blocked: ['was waiting on you', '#ff8a3d'],
  finished: ['finished', '#7ee2a0'], interrupted: ['interrupted', '#8a93a6'], error: ['error', '#ff5f6d'],
};

/** A History row: as a row of either list, with how the session ended (or that it's running) at its end. */
export function historyRow(r, { selected, now, chips = false, drag = false }) {
  const [label, color] = OUTCOME[r.outcome] || ['', '#8a93a6'];
  const tag = r.liveId ? '<span class="live-tag">running</span>' : `<span class="oc" style="--oc:${color}">${label}</span>`;
  return rowHtml({ ...r, vs: r.liveId ? 'idle' : 'asleep', id: r.liveId || r.id, stateSince: r.lastActivityAt }, { selected, now, extra: ` ${tag}`, chips, drag });
}

/** What a list's filter keeps: rows with the words in any of the fields a row shows. */
export function filterRows(list, filter) {
  const q = String(filter || '').trim().toLowerCase();
  if (!q) return list;
  return list.filter((r) => [r.title, r.name, r.project, r.cwd, r.model, r.harness, r.lastPrompt, r.activity]
    .some((v) => v && String(v).toLowerCase().includes(q)));
}

const pad2 = (n) => String(n).padStart(2, '0');
const hhmm = (ms) => { const d = new Date(ms); return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`; };
export function duration(ms) {
  const m = Math.round((ms || 0) / 60e3);
  return m < 60 ? `${m}m` : `${Math.floor(m / 60)}h ${pad2(m % 60)}m`;
}

/** A session from the Day view, in the shape the panel shows for a past session. */
export function dayRecord(s) {
  const last = s.turns?.[s.turns.length - 1];
  return {
    id: `sleep:${s.key}`, key: s.key, asleep: true, state: 'asleep', vs: 'asleep', reason: 'history', outcome: 'finished',
    harness: s.harness, sessionId: s.sessionId, transcript: s.transcript, cwd: s.cwd, project: s.project,
    name: s.name, title: s.title, ownTitle: s.ownTitle, renamed: s.renamed, model: s.model, branch: s.branch,
    lastPrompt: [...(s.turns || [])].reverse().find((t) => t.prompt)?.prompt || null,
    ...(s.tokensUsed != null ? { tokensUsed: s.tokensUsed } : {}),
    ...(s.cost != null ? { cost: s.cost, costEstimated: !!s.costEstimated } : {}),
    outcome: s.outcome || 'finished', question: s.question || null, // (§11)
    activity: s.outcome === 'asked' && s.question ? `Asked: ${s.question}` : last?.reply ? `Finished: ${firstLine(last.reply)}` : '',
    lastActivityAt: s.last, stateSince: s.last, subagents: [], control: null, window: null,
  };
}

/** Wall time of a bucket of day sessions: their working spans merged (overlap counted once) — a session with no spans adds nothing, as the server's per-project wall does. */
function wallOf(list) {
  const spans = list.flatMap((s) => s.spans || []);
  const merged = [];
  for (const [a, b] of [...spans].sort((x, y) => x[0] - y[0])) {
    const last = merged[merged.length - 1];
    if (last && a <= last[1]) last[1] = Math.max(last[1], b);
    else merged.push([a, b]);
  }
  return merged.reduce((n, [a, b]) => n + (b - a), 0);
}

/**
 * A day cut by Group instead of project: its sessions under their chat's group — the groups the page holds now,
 * else the group the day read stamped on the session — busiest first, the ungrouped in their own bucket.
 * [{ group, hue, agentMs, wallMs, sessions }]
 */
export function dayGroups(day, groups = []) {
  const by = new Map();
  for (const s of day.sessions || []) {
    const g = s.key ? groups.find((x) => x.members?.includes(s.key)) : null;
    const name = g?.name || s.group || '';
    const hue = g ? (g.hue ?? null) : (s.groupHue ?? null); // (a live group with no hue does not borrow the stamp's: it may be its previous group's)
    const b = by.get(name) || { group: name, hue, agentMs: 0, wallMs: 0, sessions: [] };
    b.agentMs += s.activeMs || 0;
    b.sessions.push(s);
    if (b.hue == null && hue != null) b.hue = hue;
    by.set(name, b);
  }
  for (const b of by.values()) b.wallMs = wallOf(b.sessions);
  return [...by.values()].sort((a, b) => b.agentMs - a.agentMs || (a.sessions[0]?.first || 0) - (b.sessions[0]?.first || 0));
}

const groupDot = (hue) => (hue != null ? `<span class="cm-hue" style="--gh:${hue}"></span>` : '');

/** The Day tab: per project (or per group, `by: 'group'`), agent time and the sessions that worked there. */
export function renderDay(el, sumEl, day, selected, now, { by = 'project', groups = [] } = {}) {
  if (!day) { el.innerHTML = '<li class="empty">Reading your session logs…</li>'; sumEl.innerHTML = ''; return; }
  if (day.error) { el.innerHTML = `<li class="empty">${esc(day.error)}</li>`; sumEl.innerHTML = ''; return; }
  const t = day.totals;
  const grouped = by === 'group';
  const sections = grouped ? dayGroups(day, groups) : day.projects;
  const count = grouped ? sections.filter((x) => x.group).length : t.projects; // (named groups only: the ungrouped bucket is not a group)
  sumEl.innerHTML = t.sessions
    ? `<b>${duration(t.agentMs)}</b> agent time <span title="At least one agent working">· ${duration(t.wallMs)} wall</span> · ${t.sessions} session${t.sessions === 1 ? '' : 's'} · ${count} ${grouped ? 'group' : 'project'}${count === 1 ? '' : 's'}`
    : '';
  if (!t.sessions) { el.innerHTML = '<li class="empty">No agent sessions that day.</li>'; return; }
  const byKey = new Map(day.sessions.map((s) => [s.key, s]));
  el.innerHTML = sections.map((p) => {
    const head = grouped
      ? `<li class="section" title="${esc(p.group ? `Group: ${p.group}` : 'Not in a group')}"><span>${groupDot(p.hue)}${esc(p.group || 'Not in a group')}</span><span class="d-t" title="Agent time (wall ${duration(p.wallMs)})">${duration(p.agentMs)}</span></li>`
      : `<li class="section" title="${esc(p.cwd)}"><span>${esc(p.project)}</span><span class="d-t" title="Agent time (wall ${duration(p.wallMs)})">${duration(p.agentMs)}</span></li>`;
    return head + (grouped ? p.sessions : p.sessions.map((k) => byKey.get(k)).filter(Boolean)).map((s) => {
      const prompts = s.turns.filter((x) => x.prompt).length;
      const a = {
        ...dayRecord(s), id: s.liveId || `sleep:${s.key}`, vs: s.liveId ? 'idle' : 'asleep',
        activity: `${hhmm(s.first)}–${hhmm(s.last)} · ${duration(s.activeMs)} working · ${prompts} prompt${prompts === 1 ? '' : 's'}`,
      };
      // (§11: how it ended, History's tag; a running session says running, a kept day its log is gone)
      const [olabel, ocolor] = (!s.liveId && OUTCOME[s.outcome]) || ['', ''];
      const tag = s.liveId ? '<span class="live-tag">running</span>'
        : olabel ? `<span class="oc" style="--oc:${ocolor}"${s.question ? ` title="${esc(s.question)}"` : ''}>${olabel}</span>`
          : s.kept ? ' <span class="oc" title="Its log is gone; kept by malkuth">kept</span>' : '';
      return rowHtml(a, { selected, now, extra: ` ${tag}` });
    }).join('');
  }).join('');
}

const DOW = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
export const shortDay = (date) => new Date(`${date}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });

/** The Day tab's Week view: agent time per project (or per group, `by: 'group'`), a bar per day (click one to open that day). */
export function renderWeek(el, sumEl, week, { by = 'project' } = {}) {
  if (!week) { el.innerHTML = '<li class="empty">Reading your session logs…</li>'; sumEl.innerHTML = ''; return; }
  if (week.error) { el.innerHTML = `<li class="empty">${esc(week.error)}</li>`; sumEl.innerHTML = ''; return; }
  const t = week.totals;
  const grouped = by === 'group';
  const rows = grouped ? (week.groups || []) : week.projects;
  const count = grouped ? rows.filter((p) => p.group).length : t.projects; // (named groups only, as in the Day list)
  sumEl.innerHTML = `${esc(shortDay(week.start))} – ${esc(shortDay(week.end))}<br>`
    + `<b>${duration(t.agentMs)}</b> agent time <span title="At least one agent working">· ${duration(t.wallMs)} wall</span> · ${t.sessions} session${t.sessions === 1 ? '' : 's'} · ${count} ${grouped ? 'group' : 'project'}${count === 1 ? '' : 's'}`;
  if (!t.sessions) { el.innerHTML = '<li class="empty">No agent sessions that week.</li>'; return; }
  const bars = (days, max) => `<div class="w-bars">${week.dates.map((d, i) => {
    const ms = days[d] || 0;
    const later = d > week.today;
    const cls = `w-bar${later ? ' later' : ''}${d === week.today ? ' today' : ''}`;
    return `<button class="${cls}" data-date="${d}" title="${esc(shortDay(d))}: ${duration(ms)}"${later ? ' disabled' : ''}>`
      + `<span class="w-col"><i style="height:${max ? Math.round((100 * ms) / max) : 0}%"></i></span><span class="w-dow">${DOW[i]}</span></button>`;
  }).join('')}</div>`;
  const allMax = Math.max(1, ...Object.values(t.days));
  const projMax = Math.max(1, ...rows.flatMap((p) => Object.values(p.days)));
  el.innerHTML = `<li class="w-proj w-all"><div class="w-head"><span>${grouped ? 'All groups' : 'All projects'}</span><span class="d-t">${duration(t.agentMs)}</span></div>${bars(t.days, allMax)}</li>`
    + rows.map((p) => {
      const label = grouped ? (p.group || 'Not in a group') : p.project;
      const title = grouped ? label : p.cwd;
      return `<li class="w-proj" title="${esc(title)}"><div class="w-head"><span class="w-name">${grouped ? groupDot(p.hue) : ''}${esc(label)}</span>`
        + `<span class="d-t" title="Wall ${duration(p.wallMs)} · ${p.sessions} session${p.sessions === 1 ? '' : 's'}">${duration(p.agentMs)}</span></div>${bars(p.days, projMax)}</li>`;
    }).join('');
}

// Minimal, safe markdown: escape first, then code fences, > quotes, tables, inline code, bold, links and headings.
// Code blocks and quotes (where a drafted message usually lands) carry a Copy button.
// Line breaks outside code become <br>: a selection pasted into Outlook or Teams keeps them, where a bare
// newline only shows as one through our white-space: pre-wrap, which the paste drops.
// A code span opens with a run of N backticks and closes at the next run of exactly N on the same line, as in
// CommonMark, so ``a `b` c`` and ``x|y`` are one span each. close is -1 when a run has no match.
function codeSpan(s, i) {
  let open = 0;
  while (s[i + open] === '`') open++;
  for (let j = i + open; j < s.length && s[j] !== '\n';) {
    if (s[j] !== '`') { j++; continue; }
    let run = 0;
    while (s[j + run] === '`') run++;
    if (run === open) return { open, close: j, end: j + run };
    j += run;
  }
  return { open, close: -1, end: i + open };
}
// Code spans are parked as placeholders while the rest is replaced, so markdown inside `code` stays literal.
function inlineCode(p, codes) {
  let out = '';
  for (let i = 0; i < p.length;) {
    if (p[i] !== '`') { out += p[i++]; continue; }
    const span = codeSpan(p, i);
    if (span.close < 0) { out += p.slice(i, span.end); i = span.end; continue; }
    let code = p.slice(i + span.open, span.close);
    if (code.length >= 2 && code.startsWith(' ') && code.endsWith(' ') && code.trim()) code = code.slice(1, -1);
    out += `\u0000${codes.push(code) - 1}\u0000`;
    i = span.end;
  }
  return out;
}
/** Markdown links to http(s), with balanced parens in the URL (Wikipedia-style Foo_(bar)). */
function linksMd(s) {
  let out = '';
  let i = 0;
  while (i < s.length) {
    const open = s.indexOf('[', i);
    if (open < 0) return out + s.slice(i);
    const close = s.indexOf(']', open + 1);
    const newline = s.indexOf('\n', open + 1);
    if (close < 0 || close === open + 1 || s[close + 1] !== '(' || (newline >= 0 && newline < close)) {
      out += s.slice(i, open + 1);
      i = open + 1;
      continue;
    }
    let depth = 1;
    let j = close + 2;
    for (; j < s.length && s[j] !== '\n'; j++) {
      if (s[j] === '\\') { j++; continue; }
      if (s[j] === '(') depth++;
      else if (s[j] === ')' && --depth === 0) break;
    }
    const label = s.slice(open + 1, close);
    const url = s.slice(close + 2, j);
    // links only to http(s), and the whole string is already escaped, so no markup gets through
    if (depth === 0 && s[j] === ')' && /^https?:\/\/[^\s]+$/.test(url)) {
      out += s.slice(i, open) + `<a href="${url}" target="_blank" rel="noopener noreferrer">${label}</a>`;
      i = j + 1;
    } else {
      out += s.slice(i, open + 1);
      i = open + 1;
    }
  }
  return out;
}
function inlineMd(p) {
  const codes = [];
  let s = inlineCode(p, codes);
  s = linksMd(s)
    .replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>')
    .replace(/^#{1,6} (.+)$/gm, '<b class="h">$1</b>')
    .replace(/\n/g, '<br>');
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${codes[Number(i)]}</code>`);
}
const copyable = (html) => `<div class="cpy">${html}<button type="button" class="cpy-btn" title="Copy">Copy</button></div>`;

// A markdown table row, split on its unescaped pipes (a literal pipe is \|, and pipes inside code spans don't split).
function tableCells(line) {
  const s = line.trim();
  const cells = [];
  let cur = '';
  let lastDelim = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === '\\' && s[i + 1] === '|') { cur += '|'; i++; lastDelim = false; continue; }
    if (ch === '`') {
      const span = codeSpan(s, i);
      cur += s.slice(i, span.end);
      i = span.end - 1;
      lastDelim = false;
      continue;
    }
    if (ch === '|') { cells.push(cur.trim()); cur = ''; lastDelim = true; continue; }
    cur += ch;
    lastDelim = false;
  }
  cells.push(cur.trim());
  if (s.startsWith('|')) cells.shift(); // drop the outer pipe's empty ends
  if (lastDelim) cells.pop();
  return cells;
}
const isTableSep = (line) => {
  if (!line.includes('|')) return false;
  const cells = tableCells(line);
  return cells.length > 0 && cells.every((c) => /^:?-+:?$/.test(c));
};
const tableAlign = (c) => (c.startsWith(':') && c.endsWith(':') ? 'center' : c.endsWith(':') ? 'right' : c.startsWith(':') ? 'left' : '');
/** A table starts where a row with pipes is followed by its |---|---| separator of the same width. */
function tableAt(lines, i) {
  const head = lines[i];
  const sep = lines[i + 1];
  if (head == null || sep == null || !head.includes('|') || !isTableSep(sep)) return null;
  const header = tableCells(head);
  const aligns = tableCells(sep).map(tableAlign);
  if (!header.length || header.length !== aligns.length) return null;
  const rows = [];
  let j = i + 2;
  while (j < lines.length && lines[j].trim() && lines[j].includes('|')) rows.push(tableCells(lines[j++]));
  return { header, aligns, rows, next: j };
}
function tableHtml({ header, aligns, rows }) {
  const cell = (tag, text, i) => `<${tag}${aligns[i] ? ` class="ta-${aligns[i]}"` : ''}>${inlineMd(text)}</${tag}>`;
  const head = `<thead><tr>${header.map((c, i) => cell('th', c, i)).join('')}</tr></thead>`;
  // GFM: rows keep the header's columns: short rows are padded, extra cells dropped
  const body = `<tbody>${rows.map((r) => `<tr>${header.map((_, i) => cell('td', r[i] ?? '', i)).join('')}</tr>`).join('')}</tbody>`;
  return `<div class="md-table-wrap"><table>${head}${body}</table></div>`;
}
/** Text and tables in order: table rows become a real table, the rest goes through inlineMd. */
function blocks(p) {
  const lines = p.split('\n');
  const out = [];
  let text = [];
  let afterTable = false;
  const flush = (trimEnd) => {
    if (trimEnd) while (text.length && text[text.length - 1] === '') text.pop();
    if (text.length) out.push(inlineMd(text.join('\n')));
    text = [];
  };
  for (let i = 0; i < lines.length; i++) {
    if (afterTable && lines[i] === '') continue; // the table's own margin is the gap, not an extra <br>
    afterTable = false;
    const t = tableAt(lines, i);
    if (t) {
      flush(true);
      out.push(tableHtml(t));
      i = t.next - 1;
      afterTable = true;
      continue;
    }
    text.push(lines[i]);
  }
  flush();
  return out.join('');
}
/** Runs of "> " lines become quote blocks; the rest stays text (escaped already, so ">" is "&gt;"). */
function quotes(p) {
  const out = [];
  let run = null;
  let text = [];
  const flush = () => {
    if (run) out.push(copyable(`<blockquote>${blocks(run.join('\n'))}</blockquote>`));
    else if (text.length) out.push(blocks(text.join('\n')));
    run = null;
    text = [];
  };
  let after = false; // just closed a quote: drop the newline that would sit under the block as a blank line
  for (const line of p.split('\n')) {
    const m = /^ {0,3}&gt; ?(.*)$/.exec(line);
    if (m) {
      if (!run) { flush(); run = []; }
      run.push(m[1]);
      continue;
    }
    if (run) { flush(); after = true; }
    if (after && line === '' && !text.length) { after = false; continue; }
    after = false;
    text.push(line);
  }
  flush();
  return out.join('');
}
export function md(src) {
  const parts = esc(src).split(/```[^\n]*\n?([\s\S]*?)```/g);
  return parts.map((p, i) => (i % 2 ? copyable(`<pre><code>${p.replace(/\n$/, '')}</code></pre>`) : quotes(p))).join('');
}

/** Copy a block's text (what's in its quote or code, without the markdown) to the clipboard. */
async function copyBlock(btn) {
  const src = btn.closest('.cpy')?.querySelector('blockquote, pre');
  if (!src) return;
  const text = src.innerText; // not textContent: that skips the <br>s
  try {
    await navigator.clipboard.writeText(text);
  } catch { // no clipboard (not a secure context): select it, for Ctrl+C
    const r = document.createRange();
    r.selectNodeContents(src);
    getSelection().removeAllRanges();
    getSelection().addRange(r);
    btn.textContent = 'Selected';
    setTimeout(() => { btn.textContent = 'Copy'; }, 1500);
    return;
  }
  btn.textContent = 'Copied ✓';
  btn.classList.add('done');
  setTimeout(() => { btn.textContent = 'Copy'; btn.classList.remove('done'); }, 1500);
}

const firstLine = (s, n = 110) => {
  const l = String(s || '').split('\n').map((x) => x.trim()).find(Boolean) || '';
  return l.length > n ? l.slice(0, n - 1) + '…' : l;
};

const MAX_DIFF_LINES = 8000;

/** A unified diff as one collapsible block per file, its lines coloured. */
function diffHtml(text) {
  if (!text) return '';
  let budget = MAX_DIFF_LINES;
  return text.split(/^(?=diff --git )/m).filter((x) => x.trim()).map((chunk) => {
    const lines = chunk.replace(/\n$/, '').split('\n');
    const m = /^diff --git a\/(.*?) b\/(.*)$/.exec(lines[0]) || [];
    const name = m[2] && m[2] !== 'dev/null' ? m[2] : m[1] || lines[0];
    const shown = lines.slice(0, Math.max(0, budget));
    budget -= shown.length;
    const body = shown.map((l) => {
      const cls = l.startsWith('@@') ? 'h' : /^(diff |index |--- |\+\+\+ |new file|deleted file|similarity|rename |old mode|new mode|\\ No newline)/.test(l) ? 'm'
        : l[0] === '+' ? 'a' : l[0] === '-' ? 'd' : '';
      return `<span${cls ? ` class="${cls}"` : ''}>${esc(l) || ' '}</span>`;
    }).join('');
    const cut = shown.length < lines.length ? `<span class="m">… ${lines.length - shown.length} more lines</span>` : '';
    return `<details class="ch-file" data-path="${esc(name)}" open><summary>${esc(name)}</summary><pre class="ch-diff">${body}${cut}</pre></details>`;
  }).join('');
}

export class Panel {
  constructor(root, hooks, pinned = false) {
    this.root = root;
    this.hooks = hooks;
    this.pinned = pinned; // a pinned chat: stays on screen beside the one you're looking at
    this.feed = root.querySelector('#feed');
    this.newPill = root.querySelector('#new-pill');
    this.id = null;
    this.agent = null;
    this.epoch = '';
    this.seq = 0;
    this.toolEls = new Map();
    this.pendingEchoes = []; // optimistic echoes awaiting reconciliation (§4)
    this.finishedMarkerEl = null; // the Feed completion marker (§8): page-local, one per panel
    this.finishedPending = new Set(); // Chats that finished while another was open here: marker on its open (§8)
    this._markerSeq = 0; // invalidates an in-flight marker count fetch
    this.timer = null;
    this.screenTimer = null;
    this.stick = true;
    this.termStick = true;
    this.tab = 'feed';
    this.menu = null;
    this.form = null; // pending opencode form (question tool) shown as answer buttons, answered via its service
    this.formAnswers = {};
    this.formBusy = false;
    this.permission = null; // pending opencode permission request shown with allow/reject buttons
    this.permissionBusy = false;
    this.permissionReject = false; // the reject reason box is open for that request
    this.card = ''; // what the menu box currently holds: 'form' | 'permission' | '' (or a screen menu)
    this.cardKey = '';
    this.term = root.querySelector('#term');
    this.screenEl = root.querySelector('#screen');
    this.menuEl = root.querySelector('#p-menu');
    this.text = root.querySelector('#c-text');
    this.commandsSeen = new Map(); // agent id -> { t, list }: its skills and commands, for the "/" menu
    this.slash = new SlashMenu(this.text, root.querySelector('#c-slash'), () => this.commands());
    this.drafts = new Map(); // agent id -> unsent composer text, so leaving and coming back keeps it
    this.history = new PromptHistory(); // what you've said to this agent, for ↑ and ↓ (filled from its feed)
    this.pics = []; // pictures waiting to go with the next message: { file, url }
    this.picDrafts = new Map(); // agent id -> those pictures, like drafts
    this.picsEl = root.querySelector('#c-pics');
    const fileIn = root.querySelector('#c-file');
    root.querySelector('#c-attach').addEventListener('click', () => fileIn.click());
    this.chain = []; // its chat's earlier prompts (§10.2), behind what its feed says, for ↑
    root.querySelector('#c-hist').addEventListener('click', () => this.hooks.openPrompts?.(this));
    root.querySelector('#c-save').addEventListener('click', () => this.hooks.savePrompt?.(this));
    fileIn.addEventListener('change', () => { this.addPics(fileIn.files); fileIn.value = ''; });
    this.text.addEventListener('paste', (e) => {
      const files = [...(e.clipboardData?.files || [])].filter((f) => f.type.startsWith('image/'));
      if (files.length) { e.preventDefault(); this.addPics(files); }
    });
    const composer = root.querySelector('#composer');
    this.composer = composer;
    this.textH = Number(localStorage.getItem('malkuth.composerH')) || null; // a height you dragged the message box to
    this.gripToGrow(composer.querySelector('.c-grip'));
    composer.addEventListener('dragover', (e) => {
      if (![...(e.dataTransfer?.types || [])].includes('Files')) return;
      e.preventDefault();
      composer.classList.add('drop');
    });
    composer.addEventListener('dragleave', (e) => { if (!composer.contains(e.relatedTarget)) composer.classList.remove('drop'); });
    composer.addEventListener('drop', (e) => {
      composer.classList.remove('drop');
      if (!e.dataTransfer?.files?.length) return;
      e.preventDefault();
      this.addPics(e.dataTransfer.files);
    });
    this.picsEl.addEventListener('click', (e) => {
      const b = e.target.closest('[data-rm]');
      if (!b) return;
      const [gone] = this.pics.splice(Number(b.dataset.rm), 1);
      if (gone) URL.revokeObjectURL(gone.url);
      this.renderPics();
    });
    root.querySelector('#p-close').addEventListener('click', () => hooks.onClose?.(this));
    root.querySelector('#p-focus').addEventListener('click', () => this.agent && hooks.onFocus(this.agent.id, this));
    // a click anywhere in it: the keys go to this chat (capture, so it's first even for the buttons in it)
    root.addEventListener('pointerdown', () => this.hooks.onActivate?.(this), true);
    root.addEventListener('focusin', () => this.hooks.onActivate?.(this));
    root.querySelector('#p-light').addEventListener('click', () => this.hooks.onLook?.());
    this.pinBtn = root.querySelector('#p-pin');
    this.pinBtn.addEventListener('click', () => this.hooks.onPin?.(this));
    if (pinned) this.pinBtn.setAttribute('aria-pressed', 'true');
    root.querySelector('#p-copy').addEventListener('click', () => this.copySession());
    root.querySelector('#p-new-here').addEventListener('click', () => hooks.onNewAgent(this.agent?.cwd));
    root.querySelector('#p-term-here').addEventListener('click', () => this.agent?.cwd && hooks.onTerminalHere(this.agent.cwd));
    root.querySelector('#p-files-here').addEventListener('click', () => this.agent?.cwd && hooks.onFilesHere(this.agent.cwd));
    root.querySelector('#p-dismiss').addEventListener('click', () => this.agent && hooks.onDismiss(this.agent));
    root.querySelector('#p-demolish').addEventListener('click', () => this.agent && hooks.onDemolish?.(this.agent));
    root.querySelector('#p-stop').addEventListener('click', () => this.askStop());
    root.querySelector('#ps-cancel').addEventListener('click', () => this.hideStop());
    root.querySelector('#p-rename').addEventListener('click', () => this.askRename());
    root.querySelector('#p-unread').addEventListener('click', () => this.agent && hooks.onUnread(this.agent.id));
    // (a theme where you choose an agent's look: its kind, or its crown, stepped on; Shift-click, back one)
    this.crownTitle = root.querySelector('#p-crown').title;
    for (const [sel, part] of [['#p-look', 'kind'], ['#p-crown', 'crown']]) {
      root.querySelector(sel).addEventListener('click', (e) => {
        if (!this.agent) return;
        hooks.changeLook?.(this.agent, part, { shift: e.shiftKey });
        this.drawAvatar(this.agent);
        this.showLooks(this.agent);
      });
    }
    root.querySelector('#p-move').addEventListener('click', () => this.agent && hooks.onMoveBuilding?.(this.agent));
    root.querySelector('#pr-cancel').addEventListener('click', () => this.hideRename());
    root.querySelector('#pr-reset').addEventListener('click', () => this.rename(''));
    root.querySelector('#p-rename-form').addEventListener('submit', (e) => {
      e.preventDefault();
      this.rename(root.querySelector('#pr-name').value);
    });
    root.querySelector('#pr-name').addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation(); // Esc here cancels the rename, not the panel
      this.hideRename();
    });
    root.querySelector('#ps-go').addEventListener('click', () => this.stop());
    const rbTerm = root.querySelector('#rb-term');
    rbTerm.checked = localStorage.getItem('malkuth.resumeTerminal') !== '0';
    rbTerm.addEventListener('change', () => {
      try { localStorage.setItem('malkuth.resumeTerminal', rbTerm.checked ? '1' : '0'); } catch { /* ignore */ }
    });
    root.querySelector('#rb-here').addEventListener('click', async (e) => {
      if (!this.agent?.asleep) return;
      e.target.disabled = true;
      await hooks.onResumeHere?.(this.agent, this);
      e.target.disabled = false;
    });
    root.querySelector('#rb-resume').addEventListener('click', async (e) => {
      if (!this.agent?.asleep) return;
      e.target.disabled = true;
      await hooks.onResume(this.agent, rbTerm.checked);
      e.target.disabled = false;
    });
    const more = root.querySelector('#p-more');
    more.open = localStorage.getItem('malkuth.details') ? localStorage.getItem('malkuth.details') === '1' : innerHeight > 900;
    more.addEventListener('toggle', () => {
      try { localStorage.setItem('malkuth.details', more.open ? '1' : '0'); } catch { /* ignore */ }
    });
    for (const b of root.querySelectorAll('.p-tabs [data-tab]')) b.addEventListener('click', () => this.setTab(b.dataset.tab));
    for (const b of root.querySelectorAll('#composer [data-key]')) b.addEventListener('click', () => this.key(b.dataset.key));
    this.menuEl.addEventListener('click', (e) => {
      const opt = e.target.closest('[data-opt]');
      if (opt) { this.formPick(opt); return; }
      if (e.target.closest('[data-form-submit]')) { this.submitForm(); return; }
      if (e.target.closest('[data-form-cancel]')) { this.cancelForm(); return; }
      if (e.target.closest('[data-term-fallback]')) { this.openTermFallback(); return; }
      const pdec = e.target.closest('[data-permission-decision]');
      if (pdec) { this.decidePermission(pdec.dataset.permissionDecision); return; }
      if (e.target.closest('[data-permission-cancel]')) { this.cancelPermissionReject(); return; }
      const b = e.target.closest('[data-n]');
      if (b) this.choose(Number(b.dataset.n), b.dataset.label);
    });
    this.menuEl.addEventListener('input', (e) => {
      if (e.target.closest('[data-custom]')) this.refreshFormButtons();
    });
    this.menuEl.addEventListener('keydown', (e) => {
      if (!e.target.closest('[data-permission-message]')) return;
      if (e.key === 'Enter') { e.preventDefault(); this.decidePermission('reject'); }
      else if (e.key === 'Escape') { e.preventDefault(); this.cancelPermissionReject(); }
    });
    root.querySelector('#c-send').addEventListener('click', () => this.send());
    root.querySelector('#c-queue').addEventListener('click', () => this.send({ queue: true }));
    this.ordersEl = root.querySelector('#c-orders');
    this.ordersSending = new Set(); // order ids with a "now" request in flight
    this.ordersEl.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-act]');
      if (b) this.order(b.dataset.act, b.dataset.id, Number(b.dataset.by || 0));
    });
    this.alertsEl = root.querySelector('#p-alerts');
    this.alertsEl.addEventListener('click', (e) => {
      const l = e.target.closest('[data-goto]');
      if (l) { e.preventDefault(); hooks.onSelect?.(l.dataset.goto); }
    });
    this.changesEl = root.querySelector('#changes');
    this.changesScope = 'mine';
    this.changesEl.addEventListener('click', (e) => {
      const b = e.target.closest('[data-scope]');
      if (b && !b.disabled) { this.changesScope = b.dataset.scope; this.changesKey = null; this.pollChanges(); return; }
      if (e.target.closest('.ch-refresh')) { this.changesKey = null; this.pollChanges(); return; }
      const f = e.target.closest('[data-file]');
      if (f) {
        const el = [...this.changesEl.querySelectorAll('.ch-file')].find((d) => d.dataset.path === f.dataset.file);
        if (el) { el.open = true; el.scrollIntoView({ block: 'start', behavior: 'smooth' }); }
      }
    });
    this.text.addEventListener('keydown', (e) => {
      if (this.slash.keydown(e)) return;
      if (e.key === 'Enter' && e.altKey && !e.isComposing) { e.preventDefault(); this.send({ queue: true }); }
      else if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); this.send(); }
      else if (e.key === 'Escape') { e.preventDefault(); this.text.blur(); }
      else if (e.key.toLowerCase() === 's' && (e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && !e.isComposing) { e.preventDefault(); this.hooks.savePrompt?.(this); }
      else if (e.key === 'ArrowUp' && e.ctrlKey && !e.shiftKey && !e.altKey && !e.metaKey && !e.isComposing) { e.preventDefault(); this.hooks.openPrompts?.(this); }
      else if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && !e.shiftKey && !e.altKey && !e.ctrlKey && !e.metaKey && !e.isComposing) this.recall(e);
    });
    this.text.addEventListener('input', () => {
      this.history.done(); // typed into: what's in the box is yours now, and the next ↑ starts from the newest
      this.growText();
      this.slash.refresh();
    });
    // the cursor moved into or out of a "/" word at the start
    this.text.addEventListener('click', () => this.slash.refresh());
    this.text.addEventListener('keyup', (e) => { if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) this.slash.refresh(); });
    this.text.addEventListener('blur', () => this.slash.hide());
    new ResizeObserver(() => this.fitScreen()).observe(this.term);
    // A layout reflow (a chat closing, dense stepping, the window moving) reshapes every open feed; the reader's
    // place is kept through it: updateInsets snapshots (savePlace), keepPlace restores once the layout lands and
    // every frame while the width transition animates.
    new ResizeObserver(() => this.keepPlace()).observe(this.feed);
    const thinkToggle = root.querySelector('#p-thinking');
    thinkToggle.checked = localStorage.getItem('malkuth.thinking') !== '0';
    root.classList.toggle('hide-thinking', !thinkToggle.checked);
    thinkToggle.addEventListener('change', () => {
      root.classList.toggle('hide-thinking', !thinkToggle.checked);
      try { localStorage.setItem('malkuth.thinking', thinkToggle.checked ? '1' : '0'); } catch { /* ignore */ }
    });
    this.overflowBtn = root.querySelector('#p-overflow');
    this.overflowBtn.addEventListener('click', () => {
      if (panelMenu?.btn === this.overflowBtn) closePanelMenu();
      else openPanelMenu(this);
    });
    this.readBtn = root.querySelector('#p-read');
    this.readBtn.addEventListener('click', () => this.toggleReading());
    const savedView = localStorage.getItem('malkuth.reading');
    this.setReading(savedView === '1' ? 'wide' : savedView === 'tall' ? 'tall' : 'off');
    if (pinned) {
      this.root.classList.add('pinned');
      this.setReading('off'); // its own view, not the panel's (the app brings back the one it had)
    }
    this.fontDown = root.querySelector('#p-font-down');
    this.fontUp = root.querySelector('#p-font-up');
    this.fontDown.addEventListener('click', () => this.stepFont(-1));
    this.fontUp.addEventListener('click', () => this.stepFont(1));
    this.fontUp.parentElement.addEventListener('dblclick', () => this.setFont(1));
    this.setFont(Number(localStorage.getItem('malkuth.feedScale')) || 1);
    this.feed.addEventListener('click', (e) => {
      const btn = e.target.closest?.('.cpy-btn');
      if (btn) { copyBlock(btn); return; }
      if (e.target.closest?.('.fm-review')) { this.setTab('changes'); return; } // (§8: the same act as G)
      const retry = e.target.closest?.('.echo-retry');
      if (retry) {
        const evEl = retry.closest('.ev.user');
        if (evEl) void this.retryPendingEcho(evEl);
      }
    });
    this.feed.addEventListener('contextmenu', (e) => {
      const ev = e.target.closest?.('.ev');
      if (!ev || !this.hooks.onFeedMenu) return;
      e.preventDefault();
      this.hooks.onFeedMenu(this, ev.dataset.msg || null, e.clientX, e.clientY);
    });
    this.feed.addEventListener('scroll', () => {
      this.stick = this.feed.scrollHeight - this.feed.scrollTop - this.feed.clientHeight < 80;
      if (this.stick) this.newPill.hidden = true;
      // Scroll-up load-older (the one depth path — §3). Near the top => fetch the next older page.
      if (this.feed.scrollTop < 120 && this.hasMoreBefore && !this.loadingBefore) this.loadBefore();
    });
    // (the reader moving themselves ends any place-keeping — a snapshot would snap them back: wheel, touch,
    // scrollbar drag and keys on the feed; deliberately not 'scroll', which keepPlace's own writes fire too)
    for (const ev of ['wheel', 'touchstart', 'pointerdown', 'keydown']) this.feed.addEventListener(ev, () => { this._place = null; }, { passive: true });
    this.term.addEventListener('scroll', () => {
      const was = this.termStick;
      this.termStick = this.term.scrollHeight - this.term.scrollTop - this.term.clientHeight < 40;
      if (this.termStick) this.newPill.hidden = true;
      if (this.termStick && !was) this.pollScreen(); // back at the bottom: catch up now
    });
    // A fullscreen agent (Claude Code's UI, say) has no tmux scrollback: pass the wheel on to it instead.
    this.term.addEventListener('wheel', (e) => {
      if (!this.termWheel || e.ctrlKey) return;
      e.preventDefault();
      this.wheelAcc = (this.wheelAcc || 0) + (e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * 400 : e.deltaY);
      if (!this.wheelTimer) this.wheelTimer = setTimeout(() => this.flushWheel(), 60);
    }, { passive: false });
    this.newPill.addEventListener('click', () => {
      const box = this.tab === 'term' ? this.term : this.feed;
      box.scrollTop = box.scrollHeight;
      this.newPill.hidden = true;
    });
  }

  get isOpen() { return this.id != null; }

  open(a) {
    if (this.id !== a.id) {
      this.stashDraft();
      this.id = a.id;
      this.epoch = '';
      this.seq = 0;
      this.oldestSeq = 0;
      this.hasMoreBefore = false;
      this.loadingBefore = false;
      this._recovering = false;
      this.feed.innerHTML = '';
      this.toolEls.clear();
      this.clearPendingEchoes();
      this.finishedMarkerEl = null; // feed was cleared above; a pending marker (§8) survives the switch
      this._markerSeq++;
      this.stick = true;
      this.newPill.hidden = true;
      this.root.querySelector('#p-toast').textContent = '';
      this.menu = null;
      this.menuKey = null; // (the next renderMenu clears or redraws the box, whatever the previous chat showed)
      this.form = null;
      this.formAnswers = {};
      this.formBusy = false;
      this.permission = null;
      this.permissionBusy = false;
      this.permissionReject = false;
      this.card = '';
      this.cardKey = '';
      this.renderMenu(null);
      this.screenEl.innerHTML = '';
      this.screenHtml = '';
      this.changesKey = null;
      this.changesScope = 'mine';
      this.changesEl.querySelector('.ch-head').innerHTML = '';
      this.changesEl.querySelector('.ch-body').innerHTML = '<div class="ch-empty">Reading git…</div>';
      this.ordersKey = null;
      this.alertsKey = null;
      this.termStick = true;
      this.slash.hide();
      this.text.value = this.drafts.get(a.id) || '';
      this.history.clear(); // its feed fills it again, behind its chain's earlier prompts
      this.chain = [];
      const id = a.id;
      if (a.key) this.hooks.chainOf?.(a.key).then((list) => { if (this.id === id) { this.chain = list; this.history.seed(list); } });
      this.pics = this.picDrafts.get(a.id) || [];
      this.renderPics();
      this.growText();
      // (a panel closed at a non-default size can be stale against the saved one — another chat reset it to the
      // default while this one was closed): come back to the saved size; the tooltip follows dense either way)
      const savedFont = Number(localStorage.getItem('malkuth.feedScale')) || 1;
      if (this.fontScale !== savedFont) this.setFont(savedFont); // (the fan-out converges the other open panels too)
      else this.fontTitle();
    }
    this.root.classList.add('open');
    this.root.classList.remove('gone');
    this.update(a, Date.now());
    if (!a.control && this.tab === 'term') this.setTab('feed');
    this.poll();
    this.pollScreen();
    if (this.tab === 'changes') this.pollChanges();
    if (this.finishedPending.has(a.id)) this.showFinishedMarker(a); // (§8: it finished while another Chat was open here)
  }

  close() {
    if (panelMenu?.owner === this) closePanelMenu();
    this.stashDraft();
    this.slash.hide();
    this.id = null;
    this.agent = null;
    clearTimeout(this.timer);
    clearTimeout(this.screenTimer);
    clearTimeout(this.changesTimer);
    this.screenTimer = null;
    this.root.classList.remove('open', 'wide');
  }

  setTab(tab) {
    if (tab === 'term' && !this.agent?.control) {
      this.toast('Terminal view needs an agent running in tmux', true);
      return;
    }
    this.tab = tab;
    for (const b of this.root.querySelectorAll('.p-tabs [data-tab]')) b.classList.toggle('on', b.dataset.tab === tab);
    this.feed.hidden = tab !== 'feed';
    this.term.hidden = tab !== 'term';
    this.changesEl.hidden = tab !== 'changes';
    this.root.querySelector('#p-thinking-wrap').hidden = tab !== 'feed';
    this.root.querySelector('#p-font').hidden = tab !== 'feed';
    this.newPill.hidden = true;
    this.termStick = true;
    this.root.classList.toggle('wide', tab === 'term' || tab === 'changes');
    this.hooks.onLayout?.(this);
    if (tab === 'term') this.pollScreen();
    clearTimeout(this.changesTimer);
    if (tab === 'changes') { this.changesKey = null; this.pollChanges(); }
  }

  toggleTab() { this.setTab(this.tab === 'term' ? 'feed' : 'term'); }

  toggleChanges() { this.setTab(this.tab === 'changes' ? 'feed' : 'changes'); }

  // The panel's three views: 'off' (the default), 'tall' (the default width with the header details folded away, so the
  // feed has more height) and 'wide' (reading mode: a wide panel with bigger feed text, the details folded away too).
  setReading(view) {
    if (view === true) view = 'wide';
    if (!view || !READING_VIEWS.includes(view)) view = 'off';
    // keep the reader's place: scroll position as a fraction survives the reflow better than pixels
    const frac = this.feed.scrollHeight ? this.feed.scrollTop / this.feed.scrollHeight : 0;
    if (this.reading !== view && panelMenu?.owner === this) closePanelMenu();
    this.reading = view;
    this.root.classList.toggle('tall', view === 'tall');
    this.root.classList.toggle('reading', view === 'wide');
    this.readBtn.classList.toggle('on', view !== 'off');
    this.readBtn.setAttribute('aria-pressed', String(view !== 'off'));
    const [icon, word] = { off: ['⤢', 'Taller'], tall: ['⤢', 'Expand'], wide: ['⤡', 'Shrink'] }[view];
    this.readBtn.innerHTML = `${icon}<span class="rb-word"> ${word}</span> <kbd>E</kbd>`; // (a narrow chat shows just the icon)
    this.readBtn.title = `${word}: ${this.readBtn.dataset.tip || (this.readBtn.dataset.tip = this.readBtn.title)}`;
    if (this.stick) this.feed.scrollTop = this.feed.scrollHeight;
    else this.feed.scrollTop = frac * this.feed.scrollHeight;
    if (!this.pinned) try { localStorage.setItem('malkuth.reading', { off: '0', tall: 'tall', wide: '1' }[view]); } catch { /* ignore */ }
  }

  // Feed text size, as a scale on top of the normal or reading-mode sizes. Yours once you've set it: dense's scale
  // cap (style.css) only stands in while the font is at its default, so A+ / A− always do something.
  setFont(scale) {
    const s = Math.round(Math.min(FONT_MAX, Math.max(FONT_MIN, scale)) * 10) / 10;
    const frac = this.feed.scrollHeight ? this.feed.scrollTop / this.feed.scrollHeight : 0;
    this.feed.style.setProperty('--feed-scale', String(s));
    if (this.stick) this.feed.scrollTop = this.feed.scrollHeight;
    else this.feed.scrollTop = frac * this.feed.scrollHeight;
    this.fontDown.disabled = s <= FONT_MIN;
    this.fontUp.disabled = s >= FONT_MAX;
    this.fontScale = s;
    document.body.classList.toggle('feed-scaled', s !== 1);
    this.fontTitle();
    try {
      // (at the default, the setting goes away with it: dense's cap may stand in again)
      if (s === 1) localStorage.removeItem('malkuth.feedScale');
      else localStorage.setItem('malkuth.feedScale', String(s));
    } catch { /* ignore */ }
    if (this.isOpen) this.hooks.onFont?.(this, s); // (one setting for every open chat, not just this one; a panel
    // being built reads the saved setting itself, and the others may not exist yet)
  }

  fontTitle() {
    // (dense's cap only stands in at the default size, so "capped" here means: the feed renders at the cap however
    // this panel's own scale is set — until A+ makes the size yours and the cap stands down)
    const capped = document.body.classList.contains('dense-pad') && !document.body.classList.contains('feed-scaled');
    this.fontUp.parentElement.title = capped
      ? 'Feed text capped by dense mode · A+ enlarges · double-click to reset' // (no number here: the cap lives in style.css, and one hardcoded in this tooltip could drift from it)
      : `Feed text ${Math.round(this.fontScale * 100)}% · double-click to reset`;
  }

  stepFont(dir) {
    this.setFont((this.fontScale || 1) + dir * 0.1);
  }

  /** Remembers the reader's place (a fraction — pixels don't survive a reflow) for the layout about to change it. */
  savePlace() {
    if (!this.id || !this.feed.clientHeight) return; // closed, or off screen (crowded, another tab): nothing to keep
    this._place = { frac: this.feed.scrollHeight ? this.feed.scrollTop / this.feed.scrollHeight : 0, stick: this.stick };
    clearTimeout(this._placeTimer);
    this._placeTimer = setTimeout(() => { this._place = null; }, 500); // (past the panels' 0.22s width transition)
  }

  /** Puts the reader back where savePlace remembered them — once the reflow has landed, and through its frames. */
  keepPlace() {
    const pl = this._place;
    if (!pl || !this.id || !this.feed.clientHeight) return;
    if (pl.stick) this.feed.scrollTop = this.feed.scrollHeight;
    else this.feed.scrollTop = pl.frac * this.feed.scrollHeight;
  }

  // E steps through the views: default → tall → wide → default
  toggleReading() {
    this.setReading(READING_VIEWS[(READING_VIEWS.indexOf(this.reading) + 1) % READING_VIEWS.length]);
    this.hooks.onLayout?.(this);
  }

  /** What the ⋯ menu offers: the buttons it folded away, the reading controls and the chat's actions. */
  overflowHtml() {
    const q = (s) => this.root.querySelector(s);
    const btn = (id) => { const b = q(`#${id}`); return b && !b.hidden ? b : null; };
    const line = (act, label, { key = '', danger = false, check = null, disabled = false, title = '' } = {}) =>
      `<button type="button" role="${check != null ? 'menuitemcheckbox' : 'menuitem'}"${check != null ? ` aria-checked="${!!check}"` : ''} data-act="${esc(act)}"${danger ? ' class="danger"' : ''}${disabled ? ' disabled aria-disabled="true"' : ''}${title ? ` title="${esc(title)}"` : ''}>`
      + `<span class="pm-lb">${check != null ? `<span class="pm-check" aria-hidden="true">${check ? '✓' : ''}</span>` : ''}${esc(label)}</span>${key ? `<kbd>${esc(key)}</kbd>` : ''}</button>`;
    const section = (title, html) => (html ? `<div class="pm-head" role="presentation">${esc(title)}</div>${html}` : '');
    const viewLabel = { off: 'Taller', tall: 'Expand', wide: 'Shrink' }[this.reading] || 'Taller';
    const view = [
      line('reading', viewLabel, { key: 'E' }),
      line('p-light', 'Light or dark panels', { key: 'Shift+L', title: q('#p-light').title }),
      line('p-pin', this.pinBtn.getAttribute('aria-pressed') === 'true' ? 'Unpin this chat' : 'Pin this chat', { key: 'Shift+P', title: this.pinBtn.title }),
      line('p-close', 'Close', { key: 'Esc', title: q('#p-close').title }),
    ].join('');
    const thinking = q('#p-thinking');
    const read = this.tab === 'feed' ? [
      line('thinking', 'Show thinking', { check: thinking.checked }),
      line('font-down', 'Smaller text', { key: '−', disabled: this.fontDown.disabled, title: this.fontDown.title }),
      line('font-up', 'Larger text', { key: '=', disabled: this.fontUp.disabled, title: this.fontUp.title }),
    ].join('') : '';
    const composeOn = this.composer && !this.composer.hidden;
    const keys = composeOn
      ? [...this.root.querySelectorAll('.keys-row [data-key]')].map((b) => `<button type="button" role="menuitem" data-key="${esc(b.dataset.key)}" title="${esc(b.title)}">${esc(b.textContent)}</button>`).join('')
      : '';
    const compose = composeOn ? [
      line('c-hist', 'Prompt history', { key: 'Ctrl+↑', title: q('#c-hist').title }),
      line('c-save', 'Save prompt', { key: 'Ctrl+S', title: q('#c-save').title }),
      line('c-attach', 'Attach pictures', { title: q('#c-attach').title }),
    ].join('') + (keys ? `<div class="pm-head pm-subhead" role="presentation">Send a key</div><div class="pm-keys" role="group" aria-label="Send a key">${keys}</div>` : '') : '';
    const chatButtons = [
      ['p-focus', 'Focus terminal'], ['p-new-here', 'New agent here'], ['p-term-here', 'Terminal here'],
      ['p-files-here', 'Files here'], ['p-rename', 'Rename', 'F2'], ['p-look', 'Change look'], ['p-crown', 'Change crown'],
      ['p-move', 'Move'], ['p-unread', 'Mark unread'], ['p-copy', 'Copy session id'], ['p-dismiss', 'Put to rest'],
      ['p-demolish', 'Take down'], ['p-stop', 'Stop', '', true],
    ];
    const chat = chatButtons.map(([id, fallback, key, danger]) => {
      const b = btn(id);
      if (!b) return '';
      const label = (b.textContent || '').trim() || fallback;
      return line(id, label, { key: key || '', danger: !!danger, disabled: b.disabled, title: b.title });
    }).join('');
    return section('View', view) + (read ? section('Read', read) : '') + section('Compose', compose) + section('Chat', chat);
  }

  /** Runs an item from the ⋯ menu: the button it folded away, or one of the reading controls. */
  overflowAct(act) {
    const q = (s) => this.root.querySelector(s);
    if (act === 'reading') { this.toggleReading(); return; }
    if (act === 'thinking') { q('#p-thinking').click(); return; }
    if (act === 'font-down') { this.stepFont(-1); return; }
    if (act === 'font-up') { this.stepFont(1); return; }
    const sel = { 'c-hist': '#c-hist', 'c-save': '#c-save', 'c-attach': '#c-attach' }[act] || `#${act}`;
    q(sel)?.click();
  }

  focusComposer() {
    if (!this.agent?.control) return false;
    this.text.focus();
    return true;
  }

  addPics(files) {
    const ok = [...files].filter((f) => /^image\/(png|jpeg|gif|webp)$/.test(f.type));
    if (ok.length < files.length) this.toast('Only PNG, JPEG, GIF and WebP pictures can be attached', true);
    for (const file of ok) {
      if (file.size > 20 * 1024 * 1024) { this.toast(`${file.name} is over 20 MB`, true); continue; }
      this.pics.push({ file, url: URL.createObjectURL(file) });
    }
    this.renderPics();
    this.text.focus();
  }

  renderPics() {
    this.picsEl.hidden = !this.pics.length;
    this.picsEl.innerHTML = this.pics.map((p, i) => `<span class="c-pic" title="${esc(p.file.name || 'pasted picture')}"><img src="${p.url}" alt=""><button data-rm="${i}" title="Remove" aria-label="Remove picture">×</button></span>`).join('');
  }

  stashDraft() {
    if (this.id == null) return;
    if (this.pics.length) this.picDrafts.set(this.id, this.pics);
    else this.picDrafts.delete(this.id);
    if (this.text.value) this.drafts.set(this.id, this.text.value);
    else this.drafts.delete(this.id);
  }

  /**
   * ↑ in the message box brings back what you said before, and again for the one before that; ↓ steps forward, and past
   * the newest gives back what you'd been typing. Only from an empty box, one showing a prompt brought back, or with the
   * cursor at the very start (↓: the very end): otherwise the arrows move the cursor through what you're writing.
   */
  recall(e) {
    const t = this.text;
    const v = t.value;
    if (t.selectionStart !== t.selectionEnd) return;
    const up = e.key === 'ArrowUp';
    const looking = this.history.showing(v);
    if (!(v === '' || looking || (up ? t.selectionStart === 0 : t.selectionEnd === v.length))) return;
    const s = up ? this.history.back(v) : this.history.forward();
    if (s == null) return;
    e.preventDefault();
    t.value = s;
    t.setSelectionRange(s.length, s.length);
    this.growText();
    t.scrollTop = t.scrollHeight;
  }

  growText() {
    this.composer.classList.toggle('sized', !!this.textH);
    if (this.textH) { this.text.style.height = `${Math.min(this.textH, this.maxTextH())}px`; return; }
    this.text.style.height = 'auto';
    this.text.style.height = `${Math.min(this.text.scrollHeight, 160)}px`;
  }

  /** As tall as the message box may get: the feed (or terminal) above keeps a few lines. */
  maxTextH() {
    const above = this.tab === 'term' ? this.term : this.tab === 'changes' ? this.root.querySelector('#changes') : this.feed;
    const room = (above?.offsetHeight || 0) + this.text.offsetHeight - 90;
    return Math.max(36, room);
  }

  /**
   * The message box's top edge is a grip: dragging it up makes the box taller and the feed shorter; the height's kept,
   * over a reload and for every chat. A double-click lets it go back to growing with what you type.
   */
  gripToGrow(grip) {
    grip.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      grip.setPointerCapture(e.pointerId);
      const y0 = e.clientY;
      const h0 = this.text.offsetHeight;
      const max = this.maxTextH();
      document.body.classList.add('resizing-composer');
      const move = (ev) => {
        this.textH = Math.max(36, Math.min(max, Math.round(h0 + y0 - ev.clientY)));
        this.growText();
        if (this.stick) this.feed.scrollTop = this.feed.scrollHeight;
      };
      const up = () => {
        document.body.classList.remove('resizing-composer');
        try { localStorage.setItem('malkuth.composerH', String(this.textH)); } catch { /* ignore */ }
      };
      trackDrag(grip, e, { move, end: up });
    });
    grip.addEventListener('dblclick', () => {
      this.textH = null;
      try { localStorage.removeItem('malkuth.composerH'); } catch { /* ignore */ }
      this.growText();
    });
  }

  // ---------- talking to the agent ----------

  /** Its skills and commands (its harness's), for the "/" menu: asked for once, then again after half a minute. */
  commands() {
    const a = this.agent;
    if (!a?.control) return Promise.resolve([]);
    const seen = this.commandsSeen.get(a.id);
    if (seen && Date.now() - seen.t < 30e3) return seen.list;
    const list = fetch(`/api/agents/${encodeURIComponent(a.id)}/commands`).then((r) => r.json())
      .then((r) => (Array.isArray(r.commands) ? r.commands : [])).catch(() => []);
    this.commandsSeen.set(a.id, { t: Date.now(), list });
    return list;
  }

  async input(body) {
    const a = this.agent;
    if (!a) return { ok: false, error: 'No agent open' };
    if (!a.control && body.action !== 'form' && body.action !== 'form-cancel' && body.action !== 'permission') return { ok: false, error: 'Not in tmux' };
    const r = await postJson(`/api/agents/${encodeURIComponent(a.id)}/input`, body).catch(() => ({ ok: false, error: 'Server unreachable' }));
    if (!r.ok) this.toast(r.error || 'That did not go through', true);
    setTimeout(() => this.pollScreen(), 250);
    setTimeout(() => this.poll(), 600);
    return r;
  }

  /** The others picked out with this agent that can take a message too (tmux, awake), when "to all" is ticked. */
  groupTargets() {
    const box = this.root.querySelector('#c-all');
    if (!box.checked || this.root.querySelector('#c-all-wrap').hidden) return [];
    return (this.hooks.group?.() || []).filter((g) => g && g.id !== this.agent?.id && g.control && !g.asleep);
  }

  async send({ queue = false } = {}) {
    this.slash.hide();
    const text = this.text.value;
    const pics = this.pics;
    if (!text.trim() && !pics.length) return;
    if (this.sending) return;
    this.sending = true;
    const btn = this.root.querySelector('#c-send');
    const qbtn = this.root.querySelector('#c-queue');
    btn.disabled = true;
    qbtn.disabled = true;
    // Optimistic echo (§4): appears at the Feed tail on submit (not for queued Orders).
    const echo = queue ? null : this.addPendingEcho(text.trim() || (pics.length ? '(picture)' : ''), { rawText: text, pics });
    try {
      // Upload first, then send the paths with the text: Claude Code turns each into an attached image.
      // an agent on an outpost reads the picture there, so it's saved on that box.
      // Pictures upload in parallel (§7.4); per-box paths are cached on each pic for a retry.
      const box = this.agent?.host || '';
      const forId = box ? `?for=${encodeURIComponent(this.agent.id)}` : '';
      const up = await uploadPictures(pics, box, (p) => fetch(`/api/uploads${forId}`, { method: 'POST', headers: { 'x-malkuth': '1', 'content-type': p.file.type }, body: p.file })
        .then((x) => x.json()).catch(() => ({ ok: false, error: 'Server unreachable' })));
      if (up.error) {
        if (echo) this.failPendingEcho(echo, up.error);
        else this.toast(up.error, true);
        return;
      }
      const paths = up.paths;
      const msg = [text.trim(), ...paths].filter(Boolean).join(' ');
      if (echo) this.setPendingEchoMessage(echo, msg);
      const r = queue
        ? await this.postOrder(this.agent, { action: 'add', text: msg })
        : await postJson(`/api/agents/${encodeURIComponent(this.agent.id)}/input`, { action: 'send', text: msg }).catch(() => ({ ok: false, error: 'Server unreachable' }));
      if (!queue) { setTimeout(() => this.pollScreen(), 250); setTimeout(() => this.poll(), 600); }
      // the rest of a group get it too: sent or queued the same way, each in its own terminal.
      // Per-chat echoes first (§4), then the sends themselves in parallel (§7.4).
      const others = r.ok ? this.groupTargets() : [];
      let missed = 0;
      const allPanels = [window.malkuth?.panel, ...(window.malkuth?.pins || [])].filter(Boolean);
      const jobs = others.map((g) => {
        const gp = allPanels.find((p) => p.id === g.id) || null;
        const gEcho = queue ? null : gp?.addPendingEcho(text.trim() || (pics.length ? '(picture)' : ''), { rawText: text, pics });
        if (gEcho) this.setPendingEchoMessage(gEcho, msg);
        return { g, gp, gEcho };
      });
      missed = (await sendToMany(jobs, async ({ g, gp, gEcho }) => {
        const x = queue
          ? await this.postOrder(g, { action: 'add', text: msg }, true)
          : await postJson(`/api/agents/${encodeURIComponent(g.id)}/input`, { action: 'send', text: msg }).catch(() => ({ ok: false, error: 'Server unreachable' }));
        if (!x.ok && gEcho && gp) gp.failPendingEcho(gEcho, x.error || 'error');
        return x;
      })).missed;
      if (r.ok) {
        this.history.add(text);
        this.history.done();
        this.text.value = '';
        this.drafts.delete(this.id);
        for (const p of pics) URL.revokeObjectURL(p.url);
        this.pics = [];
        this.picDrafts.delete(this.id);
        this.renderPics();
        this.growText();
        const verb = queue ? 'Queued' : 'Sent';
        const to = others.length ? ` to ${others.length + 1 - missed} agents${missed ? ` (${missed} refused)` : ''}` : '';
        this.toast(`${verb}${to}${pics.length ? ` with ${pics.length} picture${pics.length === 1 ? '' : 's'}` : ''}`, missed > 0);
        this.hooks.onSent?.();
      } else if (echo) {
        this.failPendingEcho(echo, r.error || 'error'); // inline, silent (§4, §10)
      } else if (!queue) {
        this.toast(r.error || 'That did not go through', true);
      }
    } finally {
      this.sending = false;
      btn.disabled = false;
      qbtn.disabled = false;
    }
  }

  // ---------- queued orders ----------

  async postOrder(a, body, quiet = false) {
    const r = await postJson(`/api/agents/${encodeURIComponent(a.id)}/orders`, body).catch(() => ({ ok: false, error: 'Server unreachable' }));
    if (!r.ok && !quiet) this.toast(r.error || 'That did not go through', true);
    return r;
  }

  async order(act, id, by) {
    const a = this.agent;
    if (!a) return;
    if (act === 'clear' && !confirm(`Drop all ${a.orders?.length || ''} queued orders?`)) return;
    if (act === 'send') {
      if (this.ordersSending.has(id)) return; // a second click while the first is on its way
      this.ordersSending.add(id);
      for (const b of this.ordersEl.querySelectorAll(`button[data-act="send"][data-id="${id}"]`)) b.disabled = true;
    }
    let r;
    try {
      r = await this.postOrder(a, { action: act, orderId: id, by });
    } finally {
      if (act === 'send') {
        this.ordersSending.delete(id);
        for (const b of this.ordersEl.querySelectorAll(`button[data-act="send"][data-id="${id}"]`)) b.disabled = false;
      }
    }
    if (r.ok && act === 'send') { this.toast('Sent'); this.hooks.onSent?.(); setTimeout(() => this.poll(), 600); }
    if (r.ok && this.agent?.id === a.id) this.renderOrders({ ...a, orders: r.orders?.length ? r.orders : null });
  }

  renderOrders(a) {
    const q = a.orders || [];
    const nowBlocked = a.ordersNowBlocked || null; // (§7.3: a Form/Menu/permission is up, so "now" would be refused)
    const key = JSON.stringify([q, a.ordersStatus, nowBlocked]);
    if (key === this.ordersKey) return;
    this.ordersKey = key;
    this.ordersEl.hidden = !q.length;
    if (!q.length) { this.ordersEl.innerHTML = ''; return; }
    const line = (s) => firstLine(s, 200);
    this.ordersEl.innerHTML = `<div class="co-head"><b>Queued · ${q.length}</b><span class="co-why">${esc(a.ordersStatus || '')}</span><button data-act="clear" title="Drop them all">Clear</button></div>
      <ol class="co-list">${q.map((o, i) => `<li class="co-item" title="${esc(o.text)}"><span class="co-n">${i + 1}</span><span class="co-t">${esc(line(o.text))}</span>`
        + `<button data-act="move" data-id="${o.id}" data-by="-1" title="Earlier"${i ? '' : ' disabled'}>↑</button>`
        + `<button data-act="move" data-id="${o.id}" data-by="1" title="Later"${i < q.length - 1 ? '' : ' disabled'}>↓</button>`
        + `<button data-act="send" data-id="${o.id}" title="${esc(nowBlocked || 'Send it now, without waiting')}"${this.ordersSending.has(o.id) || nowBlocked ? ' disabled' : ''}>now</button>`
        + `<button data-act="remove" data-id="${o.id}" title="Drop it">✕</button></li>`).join('')}</ol>`;
  }

  // ---------- stuck, and working alongside others ----------

  renderAlerts(a, now) {
    const parts = [];
    if (a.stuck && !a.asleep) {
      parts.push(`<div class="al stuck">⚠ <b>Looks stuck</b> · ${esc(a.stuck.text)}${a.stuck.since ? ` <span class="al-sub">(${ago(now - a.stuck.since)})</span>` : ''}</div>`);
    }
    for (const c of a.conflicts || []) {
      const who = `<a href="#" data-goto="${esc(c.id)}">${esc(c.name)}</a>`;
      if (c.kind === 'file') {
        const files = c.files.slice(0, 4).map((f) => `<code>${esc(f)}</code>`).join(', ') + (c.files.length > 4 ? ` and ${c.files.length - 4} more` : '');
        parts.push(`<div class="al file">⚡ <b>Same files as ${who}</b>: ${files}<div class="al-sub">Both edited them in the last half hour. One may overwrite the other's changes; a git worktree each keeps them apart.</div></div>`);
      } else {
        parts.push(`<div class="al tree">⚡ Shares its work tree with ${who} <span class="al-sub">(both editing in ${esc(tildify(c.root))}: tests, builds and commits see each other's half-done changes)</span></div>`);
      }
    }
    // only the minutes in "stuck for" change every second: don't rebuild for those
    const key = JSON.stringify([a.stuck?.text, a.conflicts, a.asleep, a.stuck ? Math.floor((now - (a.stuck.since || now)) / 60e3) : 0]);
    if (key === this.alertsKey) return;
    this.alertsKey = key;
    this.alertsEl.hidden = !parts.length;
    this.alertsEl.innerHTML = parts.join('');
  }

  // ---------- what it changed ----------

  async pollChanges() {
    clearTimeout(this.changesTimer);
    const id = this.id;
    if (!id || this.tab !== 'changes') return;
    const scope = this.changesScope;
    try {
      const r = await fetch(`/api/agents/${encodeURIComponent(id)}/changes?scope=${scope}`);
      const j = await r.json();
      if (id === this.id && this.tab === 'changes' && scope === this.changesScope) this.renderChanges(j);
    } catch { /* try again shortly */ }
    if (id === this.id && this.tab === 'changes') this.changesTimer = setTimeout(() => this.pollChanges(), 5000);
  }

  renderChanges(j) {
    const key = JSON.stringify(j);
    if (key === this.changesKey) return;
    this.changesKey = key;
    const head = this.changesEl.querySelector('.ch-head');
    const body = this.changesEl.querySelector('.ch-body');
    if (!j.ok) { head.innerHTML = ''; body.innerHTML = `<div class="ch-empty">${esc(j.error || 'Could not read git')}</div>`; return; }
    if (!j.root) { head.innerHTML = ''; body.innerHTML = '<div class="ch-empty">Not in a git repository, so there is nothing to compare against.</div>'; return; }
    const mine = j.files.filter((f) => f.mine);
    const nums = (f) => (f.add == null && f.del == null ? '' : `<span class="n-add">+${f.add ?? '?'}</span> <span class="n-del">−${f.del ?? '?'}</span>`);
    head.innerHTML = `<span><b>${esc(tildify(j.root))}</b>${j.branch ? ` · ${esc(j.branch)}` : ''}</span>`
      + `<span class="ch-scope"><button data-scope="mine" class="${j.scope === 'mine' ? 'on' : ''}"${j.tracked ? '' : ' disabled title="Only known for agents running now"'}>Its edits · ${mine.length}</button>`
      + `<button data-scope="all" class="${j.scope === 'all' ? 'on' : ''}">All uncommitted · ${j.files.length}</button></span>`
      + '<button class="ch-refresh" title="Read git again">↻</button>';
    const shown = j.scope === 'all' ? j.files : mine;
    const STATUS = { '??': 'new', A: 'add', D: 'del', R: 'ren', M: 'mod' };
    let html = '';
    if (!shown.length) {
      html += `<div class="ch-empty">${changesEmptyText(j.scope, j.files.length, j.settled?.length || 0)}</div>`; // (§8: counts only, no unescaped input)
    } else {
      html += `<ul class="ch-files">${shown.map((f) => `<li data-file="${esc(f.path)}" class="${j.scope === 'all' && !f.mine && j.tracked ? 'other' : ''}" title="${esc(f.path)}">`
        + `<span class="st">${esc(STATUS[f.status] || f.status)}</span><span class="pa">${esc(f.path)}</span>${f.mine && j.scope === 'all' ? '<span class="mine">its edit</span>' : ''}${nums(f)}</li>`).join('')}</ul>`;
    }
    if (j.settled?.length && j.scope === 'mine') {
      html += `<p class="ch-note">Also edited, now committed or put back: ${j.settled.slice(0, 12).map((p) => `<code>${esc(p)}</code>`).join(', ')}${j.settled.length > 12 ? ` and ${j.settled.length - 12} more` : ''}</p>`;
    }
    html += diffHtml(j.diff);
    if (j.truncated) html += '<p class="ch-note">The diff is too long to show in full; the rest is cut off.</p>';
    // keep the place and which files are open across refreshes
    const closed = new Set([...body.querySelectorAll('.ch-file:not([open])')].map((d) => d.dataset.path));
    const top = this.changesEl.scrollTop;
    body.innerHTML = html;
    for (const d of body.querySelectorAll('.ch-file')) if (closed.has(d.dataset.path)) d.open = false;
    this.changesEl.scrollTop = top;
  }

  // ---------- renaming ----------

  /** Opens the name box for the agent, filled with what it's called now. */
  askRename() {
    const a = this.agent;
    if (!a) return;
    const $ = (s) => this.root.querySelector(s);
    this.renameFor = a.id;
    const input = $('#pr-name');
    input.value = a.title || a.name || '';
    input.placeholder = a.name || 'Name';
    $('#pr-reset').hidden = !a.renamed && !(a.ownTitle !== undefined && a.ownTitle !== a.title);
    $('#p-rename-form').hidden = false;
    input.focus();
    input.select();
  }

  hideRename() {
    this.renameFor = null;
    this.root.querySelector('#p-rename-form').hidden = true;
  }

  /** Names the agent (an empty name gives it back its harness's own). */
  async rename(name) {
    const a = this.agent;
    if (!a || this.renameFor !== a.id) return;
    const r = await postJson('/api/agents/rename', { id: a.id, name }).catch(() => ({ ok: false, error: 'Server unreachable' }));
    if (!r.ok) { this.toast(r.error || 'Could not rename it', true); return; }
    this.hideRename();
    this.hooks.onRenamed?.(a, r.name);
    this.toast(r.name ? `Renamed to ${r.name}` : 'Name reset');
    if (this.agent?.id === a.id) {
      // show it now; the next update from the server agrees
      this.root.querySelector('#p-title').textContent = r.name || a.ownTitle || a.name;
    }
  }

  // ---------- stopping ----------

  askStop() {
    const a = this.agent;
    if (!a || a.asleep) return;
    const $ = (s) => this.root.querySelector(s);
    const who = `<b>${esc(a.title || a.name)}</b>`;
    let term = null;
    let text = `Stop ${who}? Its chat closes; its conversation stays in History, where you can resume it.`;
    if (a.control?.own) text = `Stop ${who}? Its tmux session closes, and so does any terminal attached to it. Its chat closes too; its conversation stays in History, where you can resume it.`;
    else if (a.harness === 'grok' && a.kind === 'ide') text = `Close ${who} on the map? Cursor keeps the chat. It comes back if that chat writes again. Resume starts it in tmux.`;
    else if (a.control) term = 'also close the tmux pane it ran in (the shell there)';
    else if (a.window?.hasWindow) term = 'also close its terminal window';
    $('#ps-text').innerHTML = text;
    $('#ps-term-wrap').hidden = !term;
    $('#ps-term-label').textContent = term || '';
    $('#ps-term').checked = !!term;
    this.stopFor = a.id;
    $('#p-stop-confirm').hidden = false;
    $('#ps-go').disabled = false;
    $('#ps-go').focus();
  }

  hideStop() {
    this.stopFor = null;
    this.root.querySelector('#p-stop-confirm').hidden = true;
  }

  async stop() {
    const a = this.agent;
    if (!a || this.stopFor !== a.id) return;
    const go = this.root.querySelector('#ps-go');
    go.disabled = true;
    const closeTerminal = !this.root.querySelector('#ps-term-wrap').hidden && this.root.querySelector('#ps-term').checked;
    const r = await postJson(`/api/agents/${encodeURIComponent(a.id)}/stop`, { closeTerminal }).catch(() => ({ ok: false, error: 'Server unreachable' }));
    go.disabled = false;
    if (!r.ok) { this.toast(r.error || 'Could not stop it', true); return; }
    this.hideStop();
    const closed = { tmux: ' and its tmux session', pane: ' and its tmux pane', window: ' and its terminal window', map: ' on the map' }[r.closed] || '';
    const message = r.closed === 'map' ? 'Closed on the map' : `Stopped${closed}${r.forced ? ' (it ignored SIGTERM, so it was killed)' : ''}`;
    if (this.hooks.onStopped) this.hooks.onStopped(this, message, a);
    else this.toast(message);
  }

  /**
   * The key an event presses into the agent's terminal while its Terminal tab is up, or null: the arrows, Enter,
   * Tab (Shift+Tab for ⇧Tab), Escape and Ctrl+C — the ⋯ menu's "Send a key" buttons, by the physical keys, so
   * answering a prompt needs no menu. The message box keeps its own keys while it's being typed in.
   */
  termKey(e) {
    if (this.tab !== 'term' || !this.agent?.control || e.isComposing) return null;
    if (e.metaKey || e.altKey) return null; // ⌘C and the rest stay the browser's
    if (e.ctrlKey) return !e.shiftKey && e.key.toLowerCase() === 'c' ? 'C-c' : null;
    if (e.shiftKey) return e.key === 'Tab' ? 'BTab' : null; // Shift+Enter stays the message box's new line
    return { ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', Enter: 'Enter', Tab: 'Tab', Escape: 'Escape' }[e.key] || null;
  }

  async key(key) {
    if (key === 'C-c' && !confirm('Send Ctrl+C to this agent? Pressing it twice quits most agents.')) return;
    const r = await this.input({ action: 'key', key });
    if (r.ok) this.toast(`Pressed ${key === 'C-c' ? 'Ctrl+C' : key === 'BTab' ? 'Shift+Tab' : key}`);
  }

  async choose(n, label) {
    if (this.choosing) return;
    // The server refuses if the prompt on screen is no longer the one these buttons were drawn for.
    const sig = this.menu?.sig || null;
    const numbered = this.menu?.numbered !== false;
    this.choosing = true;
    for (const b of this.menuEl.querySelectorAll('button')) b.disabled = true;
    try {
      const r = await this.input({ action: 'choose', n, label, sig });
      if (r.ok) this.toast(`Chose ${numbered ? `${n}. ` : ''}${label}`);
    } finally {
      // Redraw from a fresh screen, never from the menu just answered: the next prompt may look the same.
      this.choosing = false;
      this.menuKey = null;
      this.pollScreen();
    }
  }

  // ---------- live terminal mirror ----------

  async pollScreen() {
    clearTimeout(this.screenTimer);
    this.screenTimer = null;
    const gen = (this.screenGen = (this.screenGen || 0) + 1); // only the latest call keeps polling
    const id = this.id;
    if (!id || !this.agent?.control) return;
    try {
      // Scrollback only while the terminal tab follows the bottom. Scrolled up, the view holds
      // still so you can read, and only the visible screen is fetched (for menus).
      const live = this.tab === 'term' && this.termStick;
      const r = await fetch(`/api/agents/${encodeURIComponent(id)}/screen${live ? `?history=${TERM_HISTORY}` : ''}`);
      const j = await r.json();
      if (id !== this.id || gen !== this.screenGen) return;
      if (j.ok) {
        this.cols = j.cols;
        this.termWheel = !!(j.alt && j.wheel);
        this.renderMenu(j.menu);
        if (live && this.termStick) {
          const html = ansiToHtml(j.ansi.replace(/\n+$/, ''));
          if (html !== this.screenHtml) {
            this.screenHtml = html;
            this.screenEl.innerHTML = html;
            this.fitScreen();
          }
          this.term.scrollTop = this.term.scrollHeight;
          this.frozenAnsi = null;
        } else if (this.tab === 'term') {
          if (this.frozenAnsi != null && j.ansi !== this.frozenAnsi) this.newPill.hidden = false;
          this.frozenAnsi = j.ansi;
        }
      }
    } catch { /* try again shortly */ }
    // the terminal tab refreshes fast; otherwise we only look for menus that need an answer
    if (id === this.id && gen === this.screenGen) this.screenTimer = setTimeout(() => this.pollScreen(), hidden() ? 10000 : this.tab === 'term' ? 900 : 2000);
  }

  async flushWheel() {
    this.wheelTimer = null;
    const notches = Math.trunc(this.wheelAcc / 40); // roughly one notch of a mouse wheel
    if (!notches) return;
    this.wheelAcc -= notches * 40;
    await this.input({ action: 'wheel', dir: notches < 0 ? 'up' : 'down', n: Math.abs(notches) });
  }

  fitScreen() {
    if (!this.cols || this.term.hidden) return;
    const w = this.term.clientWidth - 20;
    const size = Math.max(6.5, Math.min(13, w / (this.cols * 0.602)));
    this.screenEl.style.fontSize = `${size.toFixed(2)}px`;
    if (this.termStick) this.term.scrollTop = this.term.scrollHeight;
  }

  // One box under the status, shared by three things: an opencode permission request, an opencode form (its question
  // tool), or a selection menu scraped from the agent's screen. A card owns the box while it is up; a screen menu
  // redraws once it clears.
  renderCard() {
    const p = this.permission;
    if (p) {
      const key = `permission:${p.id}:${this.permissionReject ? 'reject' : 'ask'}`;
      if (this.card === 'permission' && this.cardKey === key && !this.menuEl.hidden) return; // keep typed text across polls
      this.card = 'permission';
      this.cardKey = key;
      this.menu = null;
      this.menuKey = '';
      this.menuEl.hidden = false;
      this.menuEl.innerHTML = this.permissionHtml(p);
      return;
    }
    const f = this.form;
    if (f) {
      const key = `form:${f.id}`;
      if (this.card === 'form' && this.cardKey === key && !this.menuEl.hidden) return; // keep picks and typing across polls
      this.card = 'form';
      this.cardKey = key;
      this.menu = null;
      this.menuKey = '';
      this.menuEl.hidden = false;
      this.menuEl.innerHTML = this.formHtml(f);
      this.refreshFormButtons();
      return;
    }
    if (this.card) {
      this.card = '';
      this.cardKey = '';
      this.menuEl.hidden = true;
      this.menuEl.innerHTML = '';
      this.menuKey = '';
    }
  }

  // An opencode form (its question tool) rendered as one card: every field, its options with their descriptions,
  // a typed-answer box where the form allows one, and one Submit for the whole set. A lone single-choice field
  // submits on the click itself, like a scraped menu pick; anything else waits for Submit.
  renderForm(form) {
    if (!form) {
      if (this.form) { this.form = null; this.formAnswers = {}; this.renderCard(); }
      return;
    }
    const same = this.form?.id === form.id;
    this.form = form;
    if (!same) this.formAnswers = {};
    this.renderCard();
  }

  formHtml(form) {
    return `
      <div class="m-title">${esc(form.title || 'Questions')}</div>
      ${form.fields.map((f) => `
        <div class="m-field" data-field="${esc(f.key)}">
          ${f.title ? `<div class="m-qhead">${esc(f.title)}${f.multiple ? ' · pick any' : ''}</div>` : ''}
          ${f.description ? `<div class="m-q">${esc(f.description)}</div>` : ''}
          <div class="m-opts">${(f.options || []).map((o) => `<button type="button" class="m-opt" data-opt data-field="${esc(f.key)}" data-value="${esc(o.value)}" data-multiple="${f.multiple ? '1' : ''}"><span class="m-opt-label">${esc(o.label)}</span>${o.description ? `<span class="m-opt-desc">${esc(o.description)}</span>` : ''}</button>`).join('')}</div>
          ${f.custom || !(f.options || []).length ? `<input class="m-custom" data-custom="${esc(f.key)}" type="text" placeholder="Type your own answer" autocomplete="off" aria-label="Type your own answer">` : ''}
        </div>`).join('')}
      <div class="m-actions"><button type="button" class="m-submit" data-form-submit disabled>Submit answer${form.fields.length > 1 ? 's' : ''}</button><button type="button" class="m-dismiss" data-form-cancel>Dismiss</button></div>`;
  }

  // An opencode permission request (a tool that wants to run, edit, read or fetch) rendered as one card: what it
  // would do, Allow once, Always allow when the request carries saved patterns, and Reject with an optional reason
  // for the agent (the TUI's reject screen).
  renderPermission(permission) {
    if (!permission) {
      if (this.permission) {
        this.permission = null;
        this.permissionBusy = false;
        this.permissionReject = false;
        this.renderCard();
      }
      return;
    }
    const same = this.permission?.id === permission.id;
    this.permission = permission;
    if (!same) { this.permissionBusy = false; this.permissionReject = false; }
    this.renderCard();
  }

  permissionHtml(p) {
    const summary = p.summary || '';
    const details = (p.details || []).filter((l) => l !== summary && ![
      `$ ${summary}`, `Path: ${summary}`, `File: ${summary}`, `Directory: ${summary}`, `Description: ${summary}`,
      `Command: ${summary}`, `URL: ${summary}`, `Query: ${summary}`, `Pattern: ${summary}`, `Agent: ${summary}`, `- ${summary}`,
    ].includes(l));
    const save = p.save || [];
    const saveText = !save.length ? '' : (save.length === 1 && save[0] === '*'
      ? `Always allow: ${p.action} for this project`
      : `Always allow: ${save.join(', ')}`);
    const head = `<div class="m-title">Permission required <span class="m-perm-act">${esc(p.action)}</span></div>
      ${summary ? `<div class="m-q">${esc(summary)}</div>` : ''}
      ${details.length ? `<pre class="m-ctx">${esc(details.join('\n'))}</pre>` : ''}
      ${p.message ? `<div class="m-q">${esc(p.message)}</div>` : ''}`;
    if (this.permissionReject) {
      return `${head}
        <div class="m-qhead">${esc(p.action)} · reject</div>
        <input class="m-custom" data-permission-message type="text" placeholder="Tell OpenCode what to do differently" autocomplete="off" aria-label="Rejection reason">
        <div class="m-actions"><button type="button" class="m-submit" data-permission-decision="reject">Confirm rejection</button><button type="button" class="m-dismiss" data-permission-cancel>Cancel</button></div>`;
    }
    return `${head}
      ${saveText ? `<div class="m-perm-note">${esc(saveText)}</div>` : ''}
      <div class="m-opts">
        <button type="button" class="m-opt yes" data-permission-decision="once"><span class="m-opt-label">Allow once</span></button>
        ${save.length ? `<button type="button" class="m-opt" data-permission-decision="always"><span class="m-opt-label">Always allow</span></button>` : ''}
        <button type="button" class="m-opt no" data-permission-decision="reject"><span class="m-opt-label">Reject</span></button>
      </div>`;
  }

  async decidePermission(decision) {
    const p = this.permission;
    if (!p || this.permissionBusy) return;
    if (!['once', 'always', 'reject'].includes(decision)) return;
    if (decision === 'always' && !p.save?.length) return;
    if (decision === 'reject' && !this.permissionReject) {
      // Like the TUI: Reject asks what OpenCode should do differently before confirming.
      this.permissionReject = true;
      this.renderCard();
      this.menuEl.querySelector('[data-permission-message]')?.focus();
      return;
    }
    const message = decision === 'reject' ? String(this.menuEl.querySelector('[data-permission-message]')?.value || '').trim() : '';
    this.permissionBusy = true;
    for (const el of this.menuEl.querySelectorAll('button, input')) el.disabled = true;
    try {
      const body = { action: 'permission', requestID: p.id, decision };
      if (message) body.message = message;
      const r = await this.input(body);
      if (r.ok) this.toast(decision === 'reject' ? 'Rejected' : decision === 'always' ? 'Allowed for this project' : 'Allowed once');
    } finally {
      this.permissionBusy = false;
      this.menuKey = null;
      if (this.permission?.id === p.id) for (const el of this.menuEl.querySelectorAll('button, input')) el.disabled = false;
      this.poll();
      this.pollScreen();
    }
  }

  cancelPermissionReject() {
    if (this.permissionBusy) return;
    this.permissionReject = false;
    this.renderCard();
  }

  collectFormAnswers(override = null) {
    const form = this.form;
    if (!form) return {};
    const answers = {};
    for (const [k, v] of Object.entries(this.formAnswers)) answers[k] = Array.isArray(v) ? [...v] : v;
    for (const inp of this.menuEl.querySelectorAll('[data-custom]')) {
      const v = inp.value.trim();
      if (!v) continue;
      const field = form.fields.find((f) => f.key === inp.dataset.custom);
      if (field?.multiple) {
        const cur = Array.isArray(answers[field.key]) ? answers[field.key] : [];
        answers[field.key] = cur.includes(v) ? cur : [...cur, v];
      } else answers[field.key] = v;
    }
    if (override) Object.assign(answers, override);
    return answers;
  }

  refreshFormButtons() {
    const form = this.form;
    if (!form) return;
    const answers = this.collectFormAnswers();
    for (const b of this.menuEl.querySelectorAll('[data-opt]')) {
      const v = answers[b.dataset.field];
      b.classList.toggle('sel', b.dataset.multiple ? (Array.isArray(v) && v.includes(b.dataset.value)) : v === b.dataset.value);
    }
    const submit = this.menuEl.querySelector('[data-form-submit]');
    if (submit) submit.disabled = this.formBusy || !form.fields.every((f) => !f.required || (Array.isArray(answers[f.key]) ? answers[f.key].length : !!answers[f.key]));
  }

  formPick(opt) {
    const form = this.form;
    if (!form || this.formBusy) return;
    const key = opt.dataset.field;
    const value = opt.dataset.value;
    if (opt.dataset.multiple) {
      const cur = Array.isArray(this.formAnswers[key]) ? this.formAnswers[key] : [];
      this.formAnswers[key] = cur.includes(value) ? cur.filter((v) => v !== value) : [...cur, value];
      this.refreshFormButtons();
      return;
    }
    if (form.fields.length === 1) { this.submitForm({ [key]: value }); return; }
    this.formAnswers[key] = value;
    this.refreshFormButtons();
  }

  async submitForm(override = null) {
    const form = this.form;
    if (!form || this.formBusy) return;
    const answers = this.collectFormAnswers(override);
    this.formBusy = true;
    for (const el of this.menuEl.querySelectorAll('button, input')) el.disabled = true;
    try {
      const r = await this.input({ action: 'form', formID: form.id, answers });
      if (r.ok) this.toast('Answered');
    } finally {
      this.formBusy = false;
      this.menuKey = null;
      for (const el of this.menuEl.querySelectorAll('button, input')) el.disabled = false;
      if (this.form) this.refreshFormButtons();
      this.pollScreen();
    }
  }

  async cancelForm() {
    const form = this.form;
    if (!form || this.formBusy) return;
    if (!confirm('Dismiss this question? The agent will be told it was cancelled.')) return;
    this.formBusy = true;
    for (const el of this.menuEl.querySelectorAll('button, input')) el.disabled = true;
    try {
      const r = await this.input({ action: 'form-cancel', formID: form.id });
      if (r.ok) this.toast('Dismissed');
    } finally {
      this.formBusy = false;
      this.menuKey = null;
      for (const el of this.menuEl.querySelectorAll('button, input')) el.disabled = false;
      if (this.form) this.refreshFormButtons();
      this.pollScreen();
    }
  }

  /** The unread-Menu fallback (§7.1): jump to the terminal tab, focused, and type there. */
  openTermFallback() {
    this.setTab('term');
    this.term.focus?.({ preventScroll: true });
  }

  renderMenu(menu) {
    if (this.permission || this.form) return; // a card (permission or question) owns this box while it is up
    if (this.choosing) return; // keep the buttons disabled until the answer has landed
    // A Menu is up but parseMenu read nothing as buttons: offer its terminal instead of a dead end (§7.1).
    const fallback = !menu && menuFallback(this.agent, menu);
    const key = menu ? JSON.stringify(menu) : fallback ? 'term-fallback' : '';
    if (key === this.menuKey) return;
    this.menuKey = key;
    this.menu = menu;
    this.menuEl.hidden = !menu && !fallback;
    if (!menu) {
      this.menuEl.innerHTML = fallback
        ? `<div class="m-title">The agent is waiting for you to choose</div><div class="m-perm-note">Malkuth couldn't read its Menu as buttons.</div><div class="m-actions"><button type="button" class="m-submit" data-term-fallback>type in its terminal</button></div>`
        : '';
      return;
    }
    const tone = (l) => (/^(no|deny|reject|cancel|don't)\b/i.test(l) ? 'no' : /^(yes|allow|approve|proceed|accept|ok)\b/i.test(l) ? 'yes' : '');
    // Show what's being approved (the command, the file): every permission prompt has the same options.
    const ctx = (menu.context || []).slice(-6);
    this.menuEl.innerHTML = `${ctx.length ? `<pre class="m-ctx">${esc(ctx.join('\n'))}</pre>` : ''}
      <div class="m-title">${esc(menu.title || 'The agent is asking you to choose')}</div>
      <div class="m-opts">${menu.options.map((o) => `<button class="m-opt ${tone(o.label)}${o.n === menu.selected ? ' sel' : ''}" data-n="${o.n}" data-label="${esc(o.label)}">${menu.numbered === false ? '' : `<kbd>${o.n}</kbd>`}<span>${esc(o.label)}</span></button>`).join('')}</div>`;
  }

  markGone() {
    this.root.classList.add('gone');
    this.root.querySelector('#p-state-text').textContent = 'This agent has exited.';
  }

  update(a, now) {
    this.agent = a;
    this.renderPermission(a.permission || null);
    this.renderForm(a.form || null);
    if (!this.permission && !this.form) this.renderMenu(this.menu || null); // shows/hides the unread-Menu fallback (§7.1) as state changes
    const $ = (s) => this.root.querySelector(s);
    const H = HARNESS[a.harness] || HARNESS.claude;
    const st = STATE[a.vs] || STATE.idle;
    $('#p-title').textContent = a.title || a.name;
    $('#p-sub').innerHTML = [
      `<span class="chip" style="--c:${H.body}">${esc(H.glyph)} ${esc(H.label)}</span>`,
      `<span class="chip" style="--c:${modelColor(a.model)}" title="${esc(a.provider ? `${a.provider}/${a.model}` : a.model || '')}">${esc(shortModel(a.model))}</span>`,
      a.profile ? `<span class="chip" style="--c:#8a93a6">profile ${esc(a.profile)}</span>` : '',
      a.thinkingLevel ? `<span class="chip" style="--c:#b892ff">think ${esc(a.thinkingLevel)}</span>` : '',
      a.title && a.name && a.title !== a.name ? `<span class="muted">${esc(a.name)}</span>` : '',
      ((line) => (line ? `<span class="muted p-building">${esc(line)}</span>` : ''))(this.hooks.buildingLine?.(a)), // (its building, as the theme names it)
    ].join('');
    const pill = $('#p-pill');
    pill.textContent = a.question && (a.vs === 'done' || a.vs === 'idle') ? 'Asked you' : st.label;
    pill.style.setProperty('--c', st.color);
    $('#p-state-text').textContent = a.activity || '';
    $('#p-state-text').title = a.activity || ''; // (the taller views keep it to one line)
    $('#p-state-since').textContent = a.asleep
      ? (a.lastActivityAt ? `last active ${ago(now - a.lastActivityAt)} ago` : '')
      : `for ${ago(now - (a.stateSince || now))}`;
    const win = a.window
      ? [a.window.workspace ? `workspace ${a.window.workspace}` : null, a.window.tmux ? `tmux ${a.window.tmux}` : a.window.app].filter(Boolean).join(' · ')
      : 'not found';
    const when = (t) => (t ? new Date(t).toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—');
    const rows = a.asleep ? [
      ['Project', `<span title="${esc(a.cwd)}">${esc(tildify(a.cwd))}</span>`],
      a.branch ? ['Branch', esc(a.branch)] : null,
      ['Model', esc(a.provider && a.harness !== 'claude' ? `${a.provider}/${a.model}` : a.model || '—')],
      a.profile ? ['Profile', esc(a.profile)] : null,
      a.tokensUsed ? ['Used', `${fmtTok(a.tokensUsed)} tokens`] : null,
      a.cost != null ? ['Cost', costHtml(a)] : null,
      a.workedMs ? ['Worked', `<span title="Time it was actually busy — thinking, tools, writing back. The idle waits aren't counted.">${esc(ago(a.workedMs))}</span>`] : null,
      ['Last active', esc(when(a.lastActivityAt))],
      a.sleptAt ? ['Stopped', esc(when(a.sleptAt))] : null,
      a.rested && a.restedAt ? ['Done with', esc(when(a.restedAt))] : null,
      ['Session', `<span title="${esc(a.sessionId)}">${esc(String(a.sessionId || '').slice(0, 36))}</span>`],
    ].filter(Boolean) : [
      ['Project', `<span title="${esc(a.cwd)}">${esc(tildify(a.cwd))}</span>`],
      a.branch ? ['Branch', esc(a.branch)] : null,
      ['Model', esc(a.provider && a.harness !== 'claude' ? `${a.provider}/${a.model}` : a.model || '—')],
      a.contextTokens ? ['Context', `${fmtTok(a.contextTokens)} tokens`] : a.tokens ? ['Tokens', `${fmtTok(a.tokens.input)} in · ${fmtTok(a.tokens.output)} out`] : null,
      a.tokensUsed ? ['Used', `<span title="All told this session: new input, cache writes and output (cache reads, the same context read again each turn, left out)">${fmtTok(a.tokensUsed)} tokens</span>`] : null,
      a.cost != null ? ['Cost', costHtml(a)] : null,
      ['Running', a.startedAt ? `${ago(now - a.startedAt)}` : '—'],
      a.workedMs ? ['Worked', `<span title="Time it was actually busy this session — thinking, tools, writing back. The idle waits aren't counted.">${esc(ago(a.workedMs))}</span>`] : null,
      ['Process', `pid ${a.pid}${a.tty ? ` · ${esc(a.tty)}` : ''}`],
      ['Window', esc(win)],
    ].filter(Boolean);
    $('#p-meta').innerHTML = rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
    const lp = $('#p-prompt');
    lp.hidden = !a.lastPrompt;
    if (a.lastPrompt) lp.querySelector('span').textContent = a.lastPrompt;
    // what it's still keeping an eye on: its subagents, and the commands it left running in the background
    const subs = $('#p-subagents');
    const bg = a.background || [];
    subs.hidden = !a.subagents?.length && !bg.length;
    subs.innerHTML = (a.subagents?.length
      ? `<div class="label">Subagents working</div>${a.subagents.map((s) => `<div class="sub">🤖 ${esc(s.description)}${s.type ? ` <span class="muted">${esc(s.type)}</span>` : ''}</div>`).join('')}`
      : '') + (bg.length
      ? `<div class="label">Running in the background</div>${bg.map((j) => `<div class="sub">⚙️ ${esc(j.description)}${j.since ? ` <span class="muted">${esc(duration(Date.now() - j.since))}</span>` : ''}</div>`).join('')}`
      : '');
    $('#p-dismiss').hidden = !(a.asleep && a.reason === 'stopped');
    $('#p-demolish').hidden = !a.rested; // (done with, its building standing)
    $('#p-stop').hidden = !!a.asleep;
    $('#p-unread').hidden = !this.hooks.canUnread?.(a);
    this.showLooks(a);
    if (this.stopFor && this.stopFor !== a.id) this.hideStop();
    if (this.renameFor && this.renameFor !== a.id) this.hideRename();
    if (a.asleep) $('#p-stop-confirm').hidden = true;
    $('#resume-bar').hidden = !a.asleep;
    // ended, but the terminal it ran in is still open (lib/terminals.js): back to it, and resume there
    const kept = a.asleep ? this.hooks.terminalOf?.(a) : null;
    const where = kept ? [kept.workspace ? `workspace ${kept.workspace}` : null, kept.tmux ? `tmux ${kept.tmux}` : kept.app].filter(Boolean).join(' · ') : '';
    $('#p-focus').hidden = !!a.asleep && !kept;
    $('#rb-here').hidden = !kept;
    if (a.asleep) {
      const how = kept?.tmux && kept.shell ? 'types its resume command at the prompt there'
        : kept?.tmux ? 'puts its resume command on your clipboard (something is running in it now), to paste at the prompt when it’s free'
          : 'puts its resume command on your clipboard and takes you there, to paste at the prompt';
      $('#rb-text').innerHTML = (a.reason === 'exited' ? '<b>This agent exited.</b> ' : '<b>Not running.</b> ')
        + (kept ? `Its terminal is still open${where ? ` (${esc(where)})` : ''}: <b>Resume here</b> ${how}. <b>Resume</b> starts a new tmux session.`
          : 'Resume picks the conversation back up in a new tmux session.');
      $('#rb-here').title = kept ? `Pick it back up in the terminal it left open: ${how}` : '';
    }
    const focusBtn = $('#p-focus');
    const headless = a.control && !a.window?.hasWindow;
    if (kept) {
      focusBtn.disabled = false;
      focusBtn.textContent = kept.window ? 'Focus terminal' : 'Open terminal';
      focusBtn.title = kept.window ? `Its terminal is still open${where ? ` (${where})` : ''}: jump to it (F)` : 'Its tmux pane is still open: open a terminal on it (F)';
    } else {
      focusBtn.disabled = !a.window?.focusable;
      focusBtn.textContent = headless ? 'Open terminal' : 'Focus terminal';
      focusBtn.title = headless ? 'Open a terminal window attached to its tmux session (F)'
        : a.window?.focusable ? 'Jump to this terminal (F)' : 'No terminal window found for this agent';
    }
    $('#p-copy').disabled = !a.sessionId;
    $('#p-more-sum').textContent = `Details · ${tildify(a.cwd)}${a.branch ? ` · ${a.branch}` : ''}`;
    $('#composer').hidden = !a.control;
    this.renderAlerts(a, now);
    this.renderOrders(a);
    const others = (this.hooks.group?.() || []).filter((g) => g && g.id !== a.id && g.control && !g.asleep);
    $('#c-all-wrap').hidden = !others.length || !a.control;
    $('#c-all-wrap span').textContent = `also to the ${others.length} other${others.length === 1 ? '' : 's'} picked out (${others.map((g) => g.title || g.name).slice(0, 3).join(', ')}${others.length > 3 ? '…' : ''})`;
    $('#watch-only').hidden = !!a.control || !!a.asleep;
    if (!$('#watch-only').hidden) {
      $('#watch-only').innerHTML = a.harness === 'grok' && a.kind === 'ide'
        ? '<b>Watching only.</b> This Grok chat lives in Cursor. Stop closes it on the map. <b>+ New agent</b> starts a tmux Grok you can message from here.'
        : '<b>Watching only.</b> This agent runs in a plain terminal window. Agents you start with <b>+ New agent</b> (or inside tmux) can be messaged from here.';
    }
    $('.p-tabs [data-tab="term"]').disabled = !a.control;
    if (!a.control && this.tab === 'term') this.setTab('feed');
    if (a.control && !this.screenTimer) this.pollScreen();
    this.drawAvatar(a);
  }

  /** Its Change look and Change crown, in a theme with them: greyed before it has a session, and crown for what has none (a works). */
  showLooks(a) {
    const $ = (s) => this.root.querySelector(s);
    const looks = !!this.hooks.canLook?.(a);
    for (const [b, part] of [[$('#p-look'), 'kind'], [$('#p-crown'), 'crown']]) {
      b.hidden = !looks;
      const has = !looks || this.hooks.canLook?.(a, part);
      b.disabled = !a.key || !has;
      if (part === 'crown') b.title = has ? this.crownTitle : 'A works has no crown: Change look to a tower for one';
    }
    const move = $('#p-move'); // (a theme where an agent's building can be moved about its block)
    move.hidden = !this.hooks.canMove?.(a);
    move.disabled = !a.key;
  }

  drawAvatar(a) {
    const cv = this.root.querySelector('#p-avatar');
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const w = 64;
    const h = 72;
    if (cv.width !== w * dpr) {
      cv.width = w * dpr;
      cv.height = h * dpr;
    }
    const ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    drawSprite(ctx, w / 2, h - 6, { harness: a.harness, vs: a.vs, facing: 'front', t: 0.3, seed: 0, scale: 1, band: modelColor(a.model), agent: a });
  }

  async copySession() {
    const a = this.agent;
    if (!a?.sessionId) return;
    const toast = this.root.querySelector('#p-toast');
    try {
      await navigator.clipboard.writeText(a.sessionId);
      toast.textContent = 'Session id copied';
    } catch {
      toast.textContent = a.sessionId;
    }
  }

  toast(text, bad = false) {
    const t = this.root.querySelector('#p-toast');
    t.textContent = text;
    t.classList.toggle('bad', bad);
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => { t.textContent = ''; }, bad ? 8000 : 3500);
  }

  /** Back in view: catch up now (the feed and, if it's showing, the terminal). */
  wake() {
    if (!this.id) return;
    this.poll();
    this.pollScreen();
  }

  async poll() {
    clearTimeout(this.timer);
    // one fetch at a time: a poll asked for while one's out (wake, or the catch-up after sending) runs when it's back.
    // Two out at once both asked for what's after the same seq, and both appended it: what you'd sent, shown twice
    // (and each went on to start its own round of polls, so it got likelier the longer the panel was up)
    if (this.polling) { this.pollAgain = true; return; }
    const id = this.id;
    if (!id) return;
    this.polling = true;
    const after = this.seq;
    const epoch = this.epoch;
    try {
      const r = await fetch(`/api/agents/${encodeURIComponent(id)}/feed?after=${after}&epoch=${epoch}`);
      // (and only onto the feed it was asked from: not another agent's since, nor one cleared and refilled meanwhile)
      if (r.ok && id === this.id && after === this.seq && epoch === this.epoch) {
        const j = await r.json();
        if (j.gap) { this.showCatchup(); this.recoverFeedGap(); return; }
        if (j.reset) {
          this.feed.innerHTML = '';
          this.toolEls.clear();
          this.clearPendingEchoes();
          this.clearFinishedMarker(); // (§8: epoch reset clears the marker)
          this.hooks.onEpochReset?.(this); // (§10: epoch reset stops escalation)
          this.stick = true;
          this.history.clear();
          this.history.seed(this.chain);
          this.oldestSeq = 0;
          this.dropCatchup();
        }
        this.epoch = j.epoch;
        this.seq = j.seq;
        if (j.reset) this.hasMoreBefore = !!j.hasMoreBefore;
        else if (j.hasMoreBefore) this.hasMoreBefore = true;
        this.append(j.events || []);
        this.syncLoadEarlier();
      }
    } catch { /* server restarting; try again shortly */ } finally {
      this.polling = false;
    }
    if (this.pollAgain || id !== this.id) {
      this.pollAgain = false;
      return this.poll();
    }
    this.timer = setTimeout(() => this.poll(), hidden() ? 10000 : this.agent?.asleep ? 6000 : 1500);
  }

  // A pushed feed delta from /api/stream (Slice 1). The feed log (seq+epoch) is the source of truth;
  // pushes are best-effort delivery and the poll endpoint remains the bootstrap/fallback.
  applyFeedPush(msg) {
    if (!msg || msg.id !== this.id) return;
    if (this._recovering && !msg.reset) return; // let the recovery poll resync; a delta would be misread as reset
    if (msg.reset || (msg.epoch && msg.epoch !== this.epoch)) {
      this.epoch = msg.epoch || this.epoch;
      this.seq = 0;
      this.oldestSeq = 0;
      this.feed.innerHTML = '';
      this.toolEls.clear();
      this.clearPendingEchoes();
      this.clearFinishedMarker(); // (§8: epoch reset clears the marker)
      this.hooks.onEpochReset?.(this); // (§10: epoch reset stops escalation)
      this.stick = true;
      this.history.clear();
      this.history.seed(this.chain);
      this.dropCatchup();
      const events = (msg.events || []).filter((ev) => ev.seq > 0);
      if (events.length) { this.seq = msg.seq ?? events[events.length - 1].seq; this.append(events); this.touchLast(events); }
      else { this.seq = typeof msg.seq === 'number' ? msg.seq : 0; }
      this.hasMoreBefore = !!msg.hasMoreBefore;
      this.syncLoadEarlier();
      return;
    }
    if (!msg.epoch || msg.epoch !== this.epoch) return;
    if (typeof msg.seq === 'number' && msg.seq <= this.seq) return;
    const events = (msg.events || []).filter((ev) => ev.seq > this.seq);
    if (!events.length) {
      // seq moved but nothing to apply (should be rare): resync via the fallback poll.
      if (typeof msg.seq === 'number' && msg.seq > this.seq + 1) { this.showCatchup(); this.recoverFeedGap(); }
      return;
    }
    if (this.seq > 0 && events[0].seq > this.seq + 1) { this.showCatchup(); this.recoverFeedGap(); return; }
    this.seq = msg.seq ?? events[events.length - 1].seq;
    this.append(events);
    this.touchLast(events);
  }

  touchLast(events) {
    const last = [...events].reverse().find((e) => (e.kind === 'assistant' || e.kind === 'system') && e.t) || events[events.length - 1];
    this.lastAt = last ? (last.kind === 'user' ? now() : (last.t || now())) : now();
    this.setAge();
  }

  showCatchup() {
    if (this.catchingUp) return;
    this.catchingUp = true;
    if (!this.feed.querySelector('.catchup')) {
      const el = document.createElement('div');
      el.className = 'ev system catchup';
      el.textContent = 'Catching up…';
      this.feed.appendChild(el);
      if (this.stick) this.feed.scrollTop = this.feed.scrollHeight;
    }
  }

  dropCatchup() {
    this.catchingUp = false;
    this.feed.querySelectorAll('.catchup').forEach((el) => el.remove());
  }

  recoverFeedGap() {
    // §3: recover through the one depth path — refetch the tail, then let scroll-up/load-earlier
    // page backward. "Catching up…" is transient (dropped when the tail lands).
    if (this._recovering) return;
    this._recovering = true;
    clearTimeout(this.timer);
    this.seq = 0;
    this.epoch = '';
    this.clearPendingEchoes(); // epoch reset clears pending echoes (§4)
    this.clearFinishedMarker(); // (§8: epoch reset clears the marker)
    this.hooks.onEpochReset?.(this); // (§10: epoch reset stops escalation)
    this.polling = false; // allow the recovery poll to run
    this.poll().finally(() => { this._recovering = false; this.dropCatchup(); });
  }

  // Backward-paging depth path (§3): load events older than the oldest rendered seq.
  async loadBefore() {
    if (this.loadingBefore || !this.hasMoreBefore || !this.id || !this.oldestSeq) return;
    this.loadingBefore = true;
    const id = this.id;
    const before = this.oldestSeq;
    const epoch = this.epoch;
    const prevH = this.feed.scrollHeight;
    const prevTop = this.feed.scrollTop;
    try {
      const r = await fetch(`/api/agents/${encodeURIComponent(id)}/feed?before=${before}&epoch=${encodeURIComponent(epoch)}&limit=200`);
      if (!r.ok || id !== this.id || epoch !== this.epoch) return;
      const j = await r.json();
      if (j.epoch !== this.epoch) return; // epoch changed under us; normal poll/reset will handle it
      this.hasMoreBefore = !!j.hasMoreBefore;
      this.prepend(j.events || []);
      // preserve the reader's position (content grew above the viewport)
      this.feed.scrollTop = prevTop + (this.feed.scrollHeight - prevH);
      this.syncLoadEarlier();
    } catch { /* transient; next scroll will retry */ } finally {
      this.loadingBefore = false;
      this.syncLoadEarlier(); // (the in-try sync ran while still loading, leaving the button disabled)
    }
  }

  /**
   * Jump the Feed to a moment (§9 search pick): page backward through the one depth
   * path until the moment is rendered, then centre it, flashed. Gives up at the
   * oldest retained event (flashing that) or if this panel moves to another Chat.
   */
  async jumpToTime(t) {
    const id = this.id;
    if (!id || !t) return;
    this.setTab('feed');
    this.stick = false;
    const renderedRows = () => [...this.feed.querySelectorAll('[data-seq]')]
      .map((el) => ({ el, seq: Number(el.dataset.seq), t: Number(el.dataset.t || 0) }));
    const flash = (el) => {
      if (!el) return;
      el.classList.add('jump-flash');
      el.scrollIntoView({ block: 'center' });
      setTimeout(() => el.classList.remove('jump-flash'), 2500);
    };
    // the first feed load (open's poll) has to land before the window means anything
    for (let i = 0; i < 100 && this.id === id && !this.feed.querySelector('[data-seq]'); i++) {
      await new Promise((r) => setTimeout(r, 100));
    }
    let stale = 0;
    for (let guard = 0; guard < 250 && this.id === id; guard++) {
      const rows = renderedRows();
      const seq = jumpTargetSeq(rows, t);
      // a hit only counts once the window actually starts at/before the moment: when it starts
      // after it, jumpTargetSeq returns the window's first row, and we must keep paging back (§3)
      if (seq != null && !jumpNeedsPaging(rows, t, this.hasMoreBefore)) { flash(rows.find((r) => r.seq === seq)?.el); return; }
      if (jumpSettled(rows, t, this.hasMoreBefore)) {
        // the depth path ran out (or the moment is past the tail): flash the nearest rendered row
        const near = rows.length && rows[0].t > t ? rows[0] : (rows.find((r) => r.seq === seq) || rows[rows.length - 1]);
        flash(near?.el);
        return;
      }
      const beforeOldest = this.oldestSeq;
      await this.loadBefore();
      if (this.oldestSeq === beforeOldest) {
        // loadBefore no-op'd (already loading, or an empty page): don't spin the guard away
        if (++stale >= 3) { flash(rows[0]?.el); return; }
        await new Promise((r) => setTimeout(r, 100));
      } else stale = 0;
    }
  }

  prepend(events) {
    if (!events.length) { this.syncLoadEarlier(); return; }
    // drop any that would duplicate what's already rendered
    const fresh = events.filter((ev) => ev.seq > 0 && ev.seq < this.oldestSeq);
    if (!fresh.length) { this.syncLoadEarlier(); return; }
    const frag = document.createDocumentFragment();
    for (const ev of fresh) {
      if (ev.kind === 'user') this.history.add(ev.text);
      const el = this.render(ev);
      if (el) {
        if (ev.seq) el.dataset.seq = String(ev.seq); // (jump/trim read [data-seq]; append does the same)
        frag.appendChild(el);
      }
    }
    const anchor = this.loadEarlierEl || this.feed.firstChild;
    this.feed.insertBefore(frag, anchor);
    this.oldestSeq = fresh[0].seq;
    this.trimFeed();
    if (!this.stick) this.trimFeedBottom(); // reading back up: bound the window from the tail instead
    this.syncLoadEarlier();
  }

  syncLoadEarlier() {
    // Session-start / gap hand-off into the depth path (§3): a small control at the top.
    if (this.hasMoreBefore) {
      if (!this.loadEarlierEl) {
        const el = document.createElement('button');
        el.type = 'button';
        el.className = 'feed-load-earlier';
        el.textContent = 'Load earlier messages';
        el.addEventListener('click', () => this.loadBefore());
        this.loadEarlierEl = el;
      }
      this.loadEarlierEl.disabled = !!this.loadingBefore;
      this.loadEarlierEl.textContent = this.loadingBefore ? 'Loading…' : 'Load earlier messages';
      if (!this.loadEarlierEl.isConnected) this.feed.prepend(this.loadEarlierEl);
    } else if (this.loadEarlierEl?.isConnected) {
      this.loadEarlierEl.remove();
    }
  }

  trimFeed() {
    // Windowed rendering (§3): keep a bounded DOM (~1000 rows) but never discard reachability.
    // Trim only from the top while stuck to bottom; oldest rows remain re-fetchable via the
    // backward depth path. (Reading back upward, prepend trims the tail instead: trimFeedBottom.)
    const MAX = FEED_MAX_ROWS;
    if (!this.stick) return;
    while (this.feed.childElementCount > MAX) {
      const first = this.loadEarlierEl?.isConnected ? this.loadEarlierEl.nextElementSibling : this.feed.firstElementChild;
      if (!first || first === this.loadEarlierEl) break;
      const seq = Number(first.dataset?.seq || 0);
      first.remove();
      if (seq > 0) this.oldestSeq = seq + 1;
      else {
        const next = [...this.feed.children].find((n) => n.dataset?.seq);
        if (next) this.oldestSeq = Number(next.dataset.seq);
      }
      this.hasMoreBefore = true; // trimmed top => older exists by definition
    }
    const firstSeqEl = [...this.feed.children].find((n) => n.dataset?.seq);
    if (firstSeqEl) this.oldestSeq = Number(firstSeqEl.dataset.seq);
  }

  /**
   * The other half of the window (§3): while the reader is back up the Feed (not stuck), prepends
   * would grow the DOM without bound, so excess rows come off the tail instead of never being
   * trimmed. `seq` rolls back to the last retained row, so the next poll simply re-fetches the
   * trimmed tail (append only takes events after `seq`) — nothing is lost, the window just slides.
   */
  trimFeedBottom() {
    let trimmed = false;
    while (this.feed.childElementCount > FEED_MAX_ROWS) {
      let el = null;
      for (let n = this.feed.lastElementChild; n; n = n.previousElementSibling) {
        if (n === this.loadEarlierEl || n === this.finishedMarkerEl) continue;
        el = n;
        break;
      }
      if (!el) break;
      el.remove();
      trimmed = true;
    }
    if (!trimmed) return;
    const rows = this.feed.querySelectorAll('[data-seq]');
    if (rows.length) this.seq = Number(rows[rows.length - 1].dataset.seq);
  }

  clearPendingEchoes() {
    for (const p of this.pendingEchoes) clearTimeout(p.timer);
    this.pendingEchoes = [];
  }

  // ---------- the completion marker (§8) ----------

  /** A Chat just finished (busy → idle, wherever this panel was looking): marker now, or on its open. */
  noteFinished(a) {
    if (!a?.id) return;
    if (this.id === a.id) this.showFinishedMarker(a);
    else this.finishedPending.add(a.id);
  }

  /** Page-local (§8): cleared by reload or an epoch reset, never persisted to the day transcript. */
  clearFinishedMarker() {
    this.finishedMarkerEl?.remove();
    this.finishedMarkerEl = null;
    this.finishedPending.clear();
    this._markerSeq++;
  }

  showFinishedMarker(a) {
    this.finishedPending.delete(a.id);
    const id = a.id;
    let el = this.finishedMarkerEl;
    if (!el || !el.isConnected) {
      el = document.createElement('div');
      el.className = 'ev system finished-marker';
      el.innerHTML = `<span class="fm-text">${esc(finishedMarkerText(null))}</span> <button type="button" class="fm-review">Review changes</button>`;
      this.finishedMarkerEl = el;
    }
    this.feed.appendChild(el); // to the tail (moves the one marker there on a re-finish)
    const textEl = el.querySelector('.fm-text');
    textEl.textContent = finishedMarkerText(null);
    if (this.stick) this.feed.scrollTop = this.feed.scrollHeight;
    const seq = (this._markerSeq = (this._markerSeq || 0) + 1);
    fetch(`/api/agents/${encodeURIComponent(id)}/changes?scope=all`)
      .then((r) => r.json())
      .then((j) => {
        if (seq !== this._markerSeq || !el.isConnected) return;
        textEl.textContent = finishedMarkerText(j?.root ? (j.files?.length || 0) : 0);
      })
      .catch(() => { /* leave the plain "Finished" */ });
  }

  addPendingEcho(displayText, { rawText = '', pics = [] } = {}) {
    const rec = {
      displayText,
      rawText,
      pics,
      matchKey: null, // set when the composed message is known
      el: null,
      timer: null,
      state: 'pending', // pending | grace | failed | resolved
    };
    const el = document.createElement('div');
    el.className = 'ev user pending';
    el.innerHTML = `<div class="who">You <span class="t">${clock(Date.now())}</span> <span class="echo-tag">Sending…</span></div><div class="body">${esc(displayText)}</div>`;
    el.dataset.t = String(Date.now()); // (§9: search jumps by time; reconciled to the event's own t below)
    rec.el = el;
    rec.timer = setTimeout(() => {
      if (rec.state !== 'pending') return;
      rec.state = 'grace'; // drop tag; late matches still absorbed silently (§4)
      el.classList.remove('pending');
      el.querySelector('.echo-tag')?.remove();
    }, ECHO_GRACE_MS);
    this.pendingEchoes.push(rec);
    this.feed.appendChild(el);
    if (this.stick) this.feed.scrollTop = this.feed.scrollHeight;
    else this.newPill.hidden = false;
    return rec;
  }

  setPendingEchoMessage(rec, msg) {
    if (!rec || rec.state === 'resolved' || rec.state === 'failed') return;
    rec.displayText = msg;
    rec.matchKey = echoMatchKey(msg);
    // keep the visible body in sync with what was actually sent (includes uploaded pic paths)
    const body = rec.el?.querySelector('.body');
    if (body) body.textContent = msg;
  }

  failPendingEcho(rec, reason) {
    if (!rec || rec.state === 'resolved') return;
    clearTimeout(rec.timer);
    rec.state = 'failed';
    rec.reason = reason || 'error';
    const el = rec.el;
    if (!el) return;
    el.className = 'ev user send-failed';
    el.innerHTML = `<div class="who">You <span class="t">${clock(Date.now())}</span> <span class="echo-tag fail">Not sent · ${esc(rec.reason)}</span></div><div class="body">${esc(rec.displayText || '')}</div><div class="echo-actions"><button type="button" class="echo-retry">Retry</button></div>`;
  }

  reconcilePendingEcho(ev) {
    if (ev.kind !== 'user') return false;
    // Try the truncated matchKey comparison first (fast path).
    let i = this.pendingEchoes.findIndex((p) => (p.state === 'pending' || p.state === 'grace') && echoMatchesEvent(p.matchKey, ev.text));
    if (i >= 0) {
      // Absorb the matching echo found by key comparison.
      return this.absorbEcho(i, ev, rec => {
        if (rec.state === 'grace') {
          rec.state = 'resolved';
          if (rec.el) {
            if (ev.seq) rec.el.dataset.seq = String(ev.seq);
            if (ev.msg) rec.el.dataset.msg = ev.msg;
            if (ev.t != null) rec.el.dataset.t = String(ev.t);
            rec.el.title = clock(ev.t);
          }
          return true;
        }
        // Upgrade in place (§4).
        rec.state = 'resolved';
        if (rec.el) {
          rec.el.className = 'ev user';
          if (ev.seq) rec.el.dataset.seq = String(ev.seq);
          if (ev.msg) rec.el.dataset.msg = ev.msg;
          if (ev.t != null) rec.el.dataset.t = String(ev.t);
          rec.el.title = clock(ev.t);
          rec.el.innerHTML = `<div class="who">You <span class="t">${clock(ev.t)}</span></div><div class="body">${esc(ev.text)}</div>`;
        }
        return true;
      });
    }
    // Fall back to raw text comparison: if the raw trimmed texts match,
    // the echo should be absorbed even if the truncated keys differ
    // (e.g. when picture paths were added to the sent message but not the feed event).
    // Use trimmed comparison on both sides to handle untrimmed rawText storage.
    const rawMatch = unwrapPasted(ev.text).trim();
    i = this.pendingEchoes.findIndex((p) => (p.state === 'pending' || p.state === 'grace') && (unwrapPasted(p.rawText).trim() === rawMatch));
    if (i >= 0) {
      return this.absorbEcho(i, ev, rec => {
        if (rec.state === 'grace') {
          rec.state = 'resolved';
          if (rec.el) {
            if (ev.seq) rec.el.dataset.seq = String(ev.seq);
            if (ev.msg) rec.el.dataset.msg = ev.msg;
            if (ev.t != null) rec.el.dataset.t = String(ev.t);
            rec.el.title = clock(ev.t);
          }
          return true;
        }
        // Upgrade in place (§4).
        rec.state = 'resolved';
        if (rec.el) {
          rec.el.className = 'ev user';
          if (ev.seq) rec.el.dataset.seq = String(ev.seq);
          if (ev.msg) rec.el.dataset.msg = ev.msg;
          if (ev.t != null) rec.el.dataset.t = String(ev.t);
          rec.el.title = clock(ev.t);
          rec.el.innerHTML = `<div class="who">You <span class="t">${clock(ev.t)}</span></div><div class="body">${esc(ev.text)}</div>`;
        }
        return true;
      });
    }
    // No matching pending echo found.
    return false;
  }

  // Shared helper: absorb or upgrade a pending echo at index i
  absorbEcho(i, ev, handleRec) {
    const [rec] = this.pendingEchoes.splice(i, 1);
    clearTimeout(rec.timer);
    return handleRec(rec);
  }
  async retryPendingEcho(el) {
    const rec = this.pendingEchoes.find((p) => p.el === el && p.state === 'failed');
    if (!rec || this.sending || !this.agent) return;
    // Reuse the original uploads (§4): the pic objects keep their cached paths.
    this.sending = true;
    const btn = this.root.querySelector('#c-send');
    const qbtn = this.root.querySelector('#c-queue');
    btn.disabled = true;
    qbtn.disabled = true;
    try {
      // Put the echo back into pending/sending state.
      rec.state = 'pending';
      rec.reason = null;
      rec.el.className = 'ev user pending';
      rec.el.innerHTML = `<div class="who">You <span class="t">${clock(Date.now())}</span> <span class="echo-tag">Sending…</span></div><div class="body">${esc(rec.displayText || '')}</div>`;
      clearTimeout(rec.timer);
      rec.timer = setTimeout(() => {
        if (rec.state !== 'pending') return;
        rec.state = 'grace';
        rec.el.classList.remove('pending');
        rec.el.querySelector('.echo-tag')?.remove();
      }, ECHO_GRACE_MS);

      const box = this.agent?.host || '';
      const forId = box ? `?for=${encodeURIComponent(this.agent.id)}` : '';
      const up = await uploadPictures(rec.pics || [], box, (p) => fetch(`/api/uploads${forId}`, { method: 'POST', headers: { 'x-malkuth': '1', 'content-type': p.file.type }, body: p.file })
        .then((x) => x.json()).catch(() => ({ ok: false, error: 'Server unreachable' })));
      if (up.error) { this.failPendingEcho(rec, up.error); return; }
      const paths = up.paths;
      const msg = [String(rec.rawText || '').trim(), ...paths].filter(Boolean).join(' ') || rec.displayText;
      this.setPendingEchoMessage(rec, msg);
      const r = await postJson(`/api/agents/${encodeURIComponent(this.agent.id)}/input`, { action: 'send', text: msg }).catch(() => ({ ok: false, error: 'Server unreachable' }));
      setTimeout(() => this.pollScreen(), 250);
      setTimeout(() => this.poll(), 600);
      if (!r.ok) {
        this.failPendingEcho(rec, r.error || 'error');
      } else {
        this.toast('Sent');
        this.hooks.onSent?.();
      }
    } finally {
      this.sending = false;
      btn.disabled = false;
      qbtn.disabled = false;
    }
  }

  append(events) {
    if (!events.length) { this.syncLoadEarlier(); return; }
    const frag = document.createDocumentFragment();
    for (const ev of events) {
      if (ev.kind === 'user') {
        this.history.add(ev.text); // typed here or in its terminal: either comes back on ↑
        if (this.reconcilePendingEcho(ev)) continue; // upgraded/absorbed in place (§4)
      }
      const el = this.render(ev);
      if (el) {
        if (ev.seq) el.dataset.seq = String(ev.seq);
        frag.appendChild(el);
      }
    }
    this.feed.appendChild(frag);
    if (!this.oldestSeq) {
      const first = events.find((ev) => ev.seq > 0);
      if (first) this.oldestSeq = first.seq;
    }
    // Windowed rendering (§3): keep the DOM bounded but re-fetchable (top trimmed => hasMoreBefore).
    this.trimFeed();
    this.syncLoadEarlier();
    if (this.finishedMarkerEl) this.feed.appendChild(this.finishedMarkerEl); // (§8: the completion marker stays at the tail, even if trimmed)
    if (this.stick) this.feed.scrollTop = this.feed.scrollHeight;
    else this.newPill.hidden = false;
  }

  render(ev) {
    const div = (cls, html) => {
      const d = document.createElement('div');
      d.className = cls;
      d.innerHTML = html;
      d.title = clock(ev.t);
      if (ev.t != null) d.dataset.t = String(ev.t); // (§9: search jumps the Feed by time)
      if (ev.msg) d.dataset.msg = ev.msg; // where a fork from before this message would cut
      return d;
    };
    switch (ev.kind) {
      case 'user':
        return div('ev user', `<div class="who">You <span class="t">${clock(ev.t)}</span></div><div class="body">${esc(ev.text)}</div>`);
      case 'assistant':
        return div('ev assistant', `<div class="body md">${md(ev.text)}</div>`);
      case 'thinking': {
        const d = document.createElement('details');
        d.className = 'ev thinking';
        d.innerHTML = `<summary>Thinking · ${esc(firstLine(ev.text, 90))}</summary><div class="body">${esc(ev.text)}</div>`;
        if (ev.t != null) d.dataset.t = String(ev.t);
        if (ev.msg) d.dataset.msg = ev.msg;
        return d;
      }
      case 'tool': {
        const icon = TOOL_ICON[ev.cat] || TOOL_ICON.other;
        const d = div(`ev tool cat-${ev.cat}`, `<div class="tl"><span class="ic">${icon}</span><span class="tn">${esc(ev.name)}</span><span class="ts">${esc(ev.summary || '')}</span></div>${ev.intent && ev.intent !== ev.summary ? `<div class="ti">${esc(ev.intent)}</div>` : ''}<details class="tr pending"><summary>running…</summary></details>`);
        if (ev.id) this.toolEls.set(ev.id, d);
        return d;
      }
      case 'result': {
        const host = ev.ref && this.toolEls.get(ev.ref);
        const text = ev.text || '';
        const summary = text.trim() ? esc(firstLine(text, 100)) : '<i>no output</i>';
        if (host) {
          const tr = host.querySelector('.tr');
          tr.className = `tr${ev.isError ? ' err' : ''}`;
          tr.innerHTML = `<summary>${ev.isError ? '✕ ' : ''}${summary}</summary>${text.includes('\n') || text.length > 100 ? `<pre>${esc(text)}</pre>` : ''}`;
          this.toolEls.delete(ev.ref);
          return null;
        }
        return div(`ev result${ev.isError ? ' err' : ''}`, `<details class="tr"><summary>${summary}</summary><pre>${esc(text)}</pre></details>`);
      }
      case 'system':
        return div(`ev system${ev.isError ? ' err' : ''}`, esc(ev.text));
      default:
        return null;
    }
  }
}

export function summarize(agents) {
  const c = { working: 0, needs: 0, idle: 0, error: 0 };
  for (const a of agents) {
    if (BUSY.has(a.vs)) c.working++;
    else if (a.vs === 'blocked' || a.vs === 'done') c.needs++;
    else if (a.vs === 'error') c.error++;
    else c.idle++;
  }
  return c;
}
