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
for (const b of document.querySelectorAll('.ranges button')) {
  const on = Number(b.dataset.days) === daysWanted;
  b.classList.toggle('on', on);
  b.addEventListener('click', () => {
    const q = new URLSearchParams({ days: b.dataset.days });
    if (endWanted) q.set('end', endWanted);
    location.search = q.toString();
  });
}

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
    m.daily.map((d) => `<tr${d.date === m.today ? ' style="background:rgba(143,180,255,0.07)"' : ''}><td>${esc(shortDay(d.date))}${d.date === m.today ? ' · today' : ''}</td>`
      + `<td class="num">${duration(d.agentMs)}</td><td class="num">${duration(d.wallMs)}</td><td class="num">${num(d.sessions)}</td>`
      + `<td class="num">${num(d.prompts)}</td><td class="num">${num(d.toolCalls)}</td><td class="num">${num(d.actions)}</td>`
      + `<td class="num">${num(d.links)}</td><td class="num">${num(d.underMinute)}</td></tr>`),
    'No days.');
}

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
    renderChart(m);
    renderProjects(m);
    renderBreakdown($('#by-harness'), 'Harness', m.byHarness);
    renderBreakdown($('#by-model'), 'Model', m.byModel);
    renderBreakdown($('#by-box'), 'Box', m.byBox);
    renderTools(m);
    renderDaily(m);
  } catch (e) {
    const el = $('#error');
    el.hidden = false;
    el.textContent = e.message || 'Could not read the metrics';
    $('#range-label').textContent = '';
  }
}
main();
