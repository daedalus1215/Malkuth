// The metrics dashboard: agent/wall time and work counts over a range of days, from /api/metrics
// (lib/day.js summarizeRange). Vanilla DOM, no chart library — bars are stacked divs.
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (n) => (n || 0).toLocaleString();
const duration = (ms) => {
  const m = Math.round((ms || 0) / 60e3);
  if (m < 60) return `${m}m`;
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`;
};
const shortDay = (date) => new Date(`${date}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
const parseDay = (s) => new Date(`${s}T12:00:00`);
const fmtDay = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const shiftDay = (s, n) => { const d = parseDay(s); d.setDate(d.getDate() + n); return fmtDay(d); };

const PALETTE = ['#8fb4ff', '#4fd3ff', '#ffd34d', '#7ee2a0', '#ff8a3d', '#c792ea', '#ff7eb6', '#5ec8a8', '#f2e394', '#9aa3b8'];
const colorOf = (i) => PALETTE[i % PALETTE.length];

const params = new URLSearchParams(location.search);
const daysWanted = [7, 30, 90].includes(Number(params.get('days'))) ? Number(params.get('days')) : 30;
const endWanted = params.get('end') || '';
const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
let dayDate = isDate(params.get('date')) ? params.get('date') : (isDate(endWanted) ? endWanted : '');
let todayDate = '';
for (const b of document.querySelectorAll('.ranges button')) {
  const on = Number(b.dataset.days) === daysWanted;
  b.classList.toggle('on', on);
  b.addEventListener('click', () => {
    const q = new URLSearchParams({ days: b.dataset.days });
    if (endWanted) q.set('end', endWanted);
    if (dayDate) q.set('date', dayDate);
    location.search = q.toString();
  });
}

const hhmm = (ms) => { const d = new Date(ms); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const colorOfName = (name) => {
  let h = 0;
  for (const ch of String(name || '')) h = (h * 33 + ch.codePointAt(0)) >>> 0;
  return PALETTE[h % PALETTE.length];
};
const barRow = (label, ms, max, color, tip) => {
  const pct = Math.round((100 * (ms || 0)) / Math.max(1, max || 0));
  return `<div class="dtotal" title="${esc(tip || `${label}: ${duration(ms)}`)}">`
    + `<span class="name" style="color:${color}">${esc(label)}</span>`
    + `<span class="track"><span class="fill" style="width:${pct}%;background:${color}"></span></span>`
    + `<span class="t">${duration(ms)}</span></div>`;
};

const deltaText = (cur, prev) => {
  if (!prev && !cur) return '';
  if (!prev) return 'no previous period';
  const pct = Math.round(((cur - prev) / prev) * 100);
  if (!pct) return 'same as previous period';
  return `${pct > 0 ? '▲' : '▼'} ${Math.abs(pct)}% vs previous ${daysWanted} days`;
};
const deltaClass = (cur, prev) => (!prev || cur === prev ? '' : cur > prev ? 'up' : 'down');

async function getMetrics(end) {
  const q = new URLSearchParams({ days: String(daysWanted) });
  if (end) q.set('end', end);
  const j = await (await fetch(`/api/metrics?${q}`)).json();
  if (!j.ok) throw new Error(j.error || 'Could not read the metrics');
  return j;
}

function card(label, value, cur, prev, format = duration) {
  return `<div class="card"><div class="label">${esc(label)}</div><div class="value">${esc(format(cur))}</div>`
    + `<div class="delta ${deltaClass(cur, prev)}">${esc(deltaText(cur, prev))}</div></div>`;
}

function renderChart(m) {
  const el = $('#chart');
  const max = Math.max(1, ...m.daily.map((d) => d.agentMs));
  el.innerHTML = m.daily.map((d, i) => {
    const segs = m.projects.map((p, pi) => ({ p, pi, ms: p.days[d.date] || 0 })).filter((s) => s.ms > 0);
    const tip = [`${shortDay(d.date)}: ${duration(d.agentMs)} agent time · ${duration(d.wallMs)} wall`,
      `${d.sessions} sessions · ${num(d.prompts)} prompts · ${num(d.toolCalls)} tool calls`, '',
      ...segs.map((s) => `${s.p.project}: ${duration(s.ms)}`)].join('\n');
    const stack = segs.length
      ? `<div class="stack" style="height:${Math.round((100 * d.agentMs) / max)}%">`
        + segs.map((s) => `<div class="seg" style="height:${Math.round((100 * s.ms) / Math.max(1, d.agentMs))}%;background:${colorOf(s.pi)}"></div>`).join('')
        + '</div>'
      : '<div class="empty-day"></div>';
    const labelEvery = Math.ceil(m.daily.length / 6);
    const tick = (i % labelEvery === 0 || i === m.daily.length - 1) ? shortDay(d.date).replace(/^[A-Z][a-z]+ /, '') : '';
    return `<div class="col" title="${esc(tip)}">${stack}<div class="tick">${esc(tick)}</div></div>`;
  }).join('');
  $('#legend').innerHTML = m.projects.map((p, i) =>
    `<span><i class="sw" style="background:${colorOf(i)}"></i>${esc(p.project)} · ${duration(p.agentMs)}</span>`).join('')
    || '<span>No project time in this range.</span>';
}

const table = (head, rows, empty) => (rows.length
  ? `<table><thead><tr>${head.map((h) => `<th class="${h[1] ? 'num' : ''}">${esc(h[0])}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table>`
  : `<div class="empty">${esc(empty)}</div>`);

function renderProjects(m) {
  const total = m.totals.agentMs || 1;
  $('#projects').innerHTML = table(
    [['Project'], ['Agent time', 1], ['Share', 1], ['Wall', 1], ['Sessions', 1], ['Prompts', 1], ['Tool calls', 1], ['Git', 1], ['Links', 1]],
    m.projects.map((p, i) => {
      const pct = Math.round((100 * p.agentMs) / total);
      return `<tr><td title="${esc(p.cwd)}"><i class="sw" style="display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:6px;background:${colorOf(i)}"></i>${esc(p.project)}</td>`
        + `<td class="num">${duration(p.agentMs)}</td>`
        + `<td class="share"><i class="bar" style="width:${pct}%;background:${colorOf(i)}"></i><span>${pct}%</span></td>`
        + `<td class="num">${duration(p.wallMs)}</td><td class="num">${num(p.sessions)}</td>`
        + `<td class="num">${num(p.prompts)}</td><td class="num">${num(p.tools)}</td>`
        + `<td class="num">${num(p.actions)}</td><td class="num">${num(p.links)}</td></tr>`;
    }),
    'No project time in this range.');
}

function renderBreakdown(el, title, rows) {
  el.innerHTML = table(
    [[title], ['Agent time', 1], ['Sessions', 1], ['Prompts', 1], ['Tools', 1]],
    rows.map((r) => `<tr><td>${esc(r.key)}</td><td class="num">${duration(r.agentMs)}</td><td class="num">${num(r.sessions)}</td><td class="num">${num(r.prompts)}</td><td class="num">${num(r.tools)}</td></tr>`),
    'Nothing recorded.');
}

function renderDaily(m) {
  $('#daily').innerHTML = table(
    [['Day'], ['Agent time', 1], ['Wall', 1], ['Sessions', 1], ['Prompts', 1], ['Tool calls', 1], ['Git', 1], ['Links', 1], ['Under a minute', 1]],
    m.daily.map((d) => `<tr data-date="${d.date}"${d.date === m.today ? ' style="background:rgba(143,180,255,0.07)"' : ''}><td><button type="button" class="day-link" data-date="${d.date}">${esc(shortDay(d.date))}</button>${d.date === m.today ? ' · today' : ''}</td>`
      + `<td class="num">${duration(d.agentMs)}</td><td class="num">${duration(d.wallMs)}</td><td class="num">${num(d.sessions)}</td>`
      + `<td class="num">${num(d.prompts)}</td><td class="num">${num(d.toolCalls)}</td><td class="num">${num(d.actions)}</td>`
      + `<td class="num">${num(d.links)}</td><td class="num">${num(d.underMinute)}</td></tr>`),
    'No days.');
}

/** The selected day, in the style of enoch's day panel: project/group bars, then sessions with times and lengths. */
function renderDayView(day) {
  const err = $('#day-error');
  if (day?.error) {
    err.hidden = false;
    err.textContent = day.error;
    $('#day-sum').textContent = '';
    $('#day-projects').innerHTML = '';
    $('#day-groups').innerHTML = '';
    $('#day-sessions').innerHTML = '';
    return;
  }
  err.hidden = true;
  $('#day-date').value = day.date;
  const today = day.today || todayDate || day.date;
  $('#day-date').max = today;
  $('#day-next').disabled = day.date >= today;
  const t = day.totals || { sessions: 0, projects: 0, agentMs: 0, wallMs: 0 };
  const title = parseDay(day.date).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  $('#day-sum').innerHTML = `${esc(title)}${day.date === today ? ' · today' : ''} · <b>${duration(t.agentMs)}</b> agent time`
    + ` <span title="At least one agent working">· ${duration(t.wallMs)} wall</span>`
    + ` · ${t.sessions} session${t.sessions === 1 ? '' : 's'} · ${t.projects} project${t.projects === 1 ? '' : 's'}`;

  const projects = day.projects || [];
  const pmax = Math.max(1, ...projects.map((p) => p.agentMs || 0));
  $('#day-projects').innerHTML = projects.length
    ? projects.map((p) => barRow(p.project, p.agentMs, pmax, colorOfName(p.project),
      `${p.cwd || p.project} · ${duration(p.agentMs)} agent time · wall ${duration(p.wallMs)} · ${p.sessions?.length || 0} sessions`)).join('')
    : '<div class="empty">No project time.</div>';

  const byGroup = new Map();
  for (const s of day.sessions || []) {
    const key = s.group || 'No group';
    const g = byGroup.get(key) || { label: key, ms: 0, sessions: 0, hue: s.groupHue };
    g.ms += s.activeMs || 0;
    g.sessions++;
    if (g.hue == null && s.groupHue != null) g.hue = s.groupHue;
    byGroup.set(key, g);
  }
  const groups = [...byGroup.values()].sort((a, b) => b.ms - a.ms || a.label.localeCompare(b.label));
  const gmax = Math.max(1, ...groups.map((g) => g.ms));
  $('#day-groups').innerHTML = groups.length
    ? groups.map((g) => barRow(g.label, g.ms, gmax,
      g.hue != null ? `hsl(${g.hue} 65% 65%)` : 'var(--muted)',
      `${g.label} · ${duration(g.ms)} · ${g.sessions} session${g.sessions === 1 ? '' : 's'}`)).join('')
    : '<div class="empty">No sessions that day.</div>';

  const sessions = [...(day.sessions || [])].sort((a, b) => a.first - b.first);
  $('#day-sessions').innerHTML = sessions.length ? sessions.map((s) => {
    const project = s.project || s.cwd || '(no project)';
    const color = colorOfName(project);
    const prompts = (s.turns || []).filter((x) => x.prompt).length;
    const title = s.title || s.name || s.sessionId || project;
    const range = `${hhmm(s.first)}–${hhmm(s.last)}`;
    const meta = [`<span class="ds-proj" style="color:${color}">${esc(project)}</span>`];
    if (s.group) meta.push(Number.isFinite(s.groupHue)
      ? `<span class="gchip" style="--gh:${s.groupHue}">${esc(s.group)}</span>`
      : `<span class="gchip nohue">${esc(s.group)}</span>`);
    const model = [s.harness, s.model].filter(Boolean).join(' · ');
    if (model) meta.push(`<span>${esc(model)}</span>`);
    if (prompts) meta.push(`<span>${prompts} prompt${prompts === 1 ? '' : 's'}</span>`);
    const tip = [title, `${project}${s.cwd ? ` (${s.cwd})` : ''}`, s.group ? `Group: ${s.group}` : '',
      s.branch ? `branch ${s.branch}` : '', `${range} · ${duration(s.activeMs)} working`, s.outcome ? `ended: ${s.outcome}` : '']
      .filter(Boolean).join('\n');
    return `<li class="dsess" title="${esc(tip)}"><span class="ds-time">${range}</span>`
      + `<span class="ds-body"><span class="ds-title" style="color:${color}">${esc(title)}</span>`
      + `<span class="ds-meta">${meta.join('')}</span></span>`
      + `<span class="ds-dur" title="Working time">${duration(s.activeMs)}</span></li>`;
  }).join('') : '<li class="empty">No agent sessions that day.</li>';
}

let dayToken = 0;
async function loadDay(date) {
  const token = ++dayToken;
  const q = new URLSearchParams();
  if (date) q.set('date', date);
  $('#day-sum').textContent = 'Reading that day…';
  try {
    const res = await fetch(`/api/day?${q}`);
    const j = await res.json();
    if (token !== dayToken) return;
    if (!j.ok) throw new Error(j.error || 'Could not read that day');
    dayDate = j.date;
    const url = new URL(location.href);
    url.searchParams.set('date', j.date);
    history.replaceState(null, '', url);
    renderDayView(j);
  } catch (e) {
    if (token !== dayToken) return;
    renderDayView({ error: e.message || 'Could not read that day' });
  }
}

$('#day-prev').addEventListener('click', () => { if (dayDate) loadDay(shiftDay(dayDate, -1)); });
$('#day-next').addEventListener('click', () => {
  if (!dayDate) return;
  const next = shiftDay(dayDate, 1);
  if (!todayDate || next <= todayDate) loadDay(next);
});
$('#day-date').addEventListener('change', (e) => { if (e.target.value) loadDay(e.target.value); });
$('#day-today').addEventListener('click', () => { if (todayDate) loadDay(todayDate); });
$('#daily').addEventListener('click', (e) => {
  const row = e.target.closest('tr[data-date]');
  if (!row) return;
  loadDay(row.dataset.date);
  $('#day-view').scrollIntoView({ behavior: 'smooth', block: 'start' });
});

const TOOL_ORDER = ['edit', 'shell', 'read', 'search', 'web', 'agent', 'plan', 'ask', 'other'];
function renderTools(m) {
  const cats = [...TOOL_ORDER.filter((c) => m.tools[c]), ...Object.keys(m.tools).filter((c) => !TOOL_ORDER.includes(c)).sort()];
  $('#tool-cats').innerHTML = cats.length
    ? cats.map((c) => `<span class="chip">${esc(c)} <b>${num(m.tools[c])}</b></span>`).join('')
    : '<span class="empty">No tool calls recorded.</span>';
}

async function main() {
  try {
    const m = await getMetrics(endWanted);
    $('#range-label').textContent = `${shortDay(m.start)} – ${shortDay(m.end)} · ${m.dates.length} days`
      + ` · ${fmtDay(parseDay(m.today)) === m.end ? '' : `(ending ${shortDay(m.end)}) `}`
      + `· compared with the previous ${daysWanted} days`;
    let prev = null;
    try { prev = await getMetrics(shiftDay(m.start, -1)); } catch { /* comparison is a nicety */ }
    const pt = prev?.totals || {};
    const kinds = prev?.actionKinds || {};
    $('#cards').innerHTML =
      card('Agent time', '', m.totals.agentMs, pt.agentMs)
      + card('Wall time', '', m.totals.wallMs, pt.wallMs)
      + card('Sessions', '', m.totals.sessions, pt.sessions, num)
      + card('Prompts', '', m.prompts, prev?.prompts || 0, num)
      + card('Tool calls', '', m.toolCalls, prev?.toolCalls || 0, num)
      + card('Git / GitHub actions', '', m.actions, prev?.actions || 0, num)
      + `<div class="card"><div class="label">Median session</div><div class="value">${duration(m.sessionStats.medianMs)}</div>`
      + `<div class="delta">${num(m.sessionStats.underMinute)} under a minute · mean ${duration(m.sessionStats.meanMs)}</div></div>`
      + `<div class="card"><div class="label">Git actions by kind</div><div class="value" style="font-size:15px;padding-top:5px">`
      + `${num(m.actionKinds.commits)} commits · ${num(m.actionKinds.pushes)} pushes · ${num(m.actionKinds.github)} GitHub</div>`
      + `<div class="delta">${deltaText(m.actions, prev?.actions || 0)}${prev ? ` (was ${num(kinds.commits)} / ${num(kinds.pushes)} / ${num(kinds.github)})` : ''}</div></div>`;
    todayDate = m.today;
    if (!dayDate || dayDate > todayDate) dayDate = todayDate;
    renderChart(m);
    renderProjects(m);
    renderBreakdown($('#by-group'), 'Group', m.byGroup || []);
    renderBreakdown($('#by-harness'), 'Harness', m.byHarness);
    renderBreakdown($('#by-model'), 'Model', m.byModel);
    renderBreakdown($('#by-box'), 'Box', m.byBox);
    renderTools(m);
    renderDaily(m);
    loadDay(dayDate);
  } catch (e) {
    const el = $('#error');
    el.hidden = false;
    el.textContent = e.message || 'Could not read the metrics';
    $('#range-label').textContent = '';
  }
}
main();
