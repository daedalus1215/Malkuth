// One day of agent work, read back from each harness's own session logs, and kept.
//
// The Day tab, the digest the notes are drafted from, and agent time all come from here. While malkuth runs it
// saves each day under $XDG_STATE_HOME/malkuth/days/ (YYYY-MM-DD.json, plus .md for the digest), and a day read
// again is merged with what was saved, so a session stays in its day after the harness deletes its transcript.
import fs from 'node:fs';
import path from 'node:path';
import { HOME, tildify, trunc } from './util.js';
import { Feed } from './feed.js';
import * as claude from './claude.js';
import * as pi from './pi.js';
import * as hermes from './hermes.js';
import * as opencode from './opencode.js';
import * as grok from './grok.js';
import { jsonlFilesUnder, recordFromSummary } from './sessions.js';

export const DAYS_DIR = path.join(process.env.XDG_STATE_HOME || path.join(HOME, '.local/state'), 'malkuth', 'days');
// A pause longer than this inside a turn (a permission prompt nobody answered, say) isn't counted as working.
export const IDLE_GAP_MS = 5 * 60e3;
const BIG = 64 * 1024 * 1024; // read whole transcripts, not just the tail
const HERMES_ROWS = 20000;
// What a stored turn keeps of a prompt: the feed's own cut, so the prompt history shows what you typed. The digest
// the notes are drafted from still prints 600, and a reply stays at 800.
export const PROMPT_CHARS = 4000;
const DIGEST_PROMPT_CHARS = 600;

// ---------- dates (local time) ----------

const pad = (n) => String(n).padStart(2, '0');
export const dateKey = (ms = Date.now()) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

/** [start, end) of a local calendar day, in ms. Safe across DST changes. */
export function bounds(date) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(date || ''));
  const start = m ? new Date(+m[1], +m[2] - 1, +m[3]).getTime() : NaN;
  if (!m || dateKey(start) !== date) throw new Error('Use a date like 2026-11-08');
  return [start, new Date(+m[1], +m[2] - 1, +m[3] + 1).getTime()];
}

/** The next Monday-to-Friday after `date`: the huddle that reports on it. */
export function nextWorkday(date) {
  const d = new Date(bounds(date)[0]);
  do d.setDate(d.getDate() + 1); while (d.getDay() === 0 || d.getDay() === 6);
  return dateKey(d.getTime());
}

export const longDate = (date) => new Date(bounds(date)[0])
  .toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
const weekday = (date) => new Date(bounds(date)[0]).toLocaleDateString('en-US', { weekday: 'long' });
const clock = (ms) => {
  const d = new Date(ms);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
export function duration(ms) {
  const m = Math.round((ms || 0) / 60e3);
  if (m < 60) return `${m}m`;
  return `${Math.floor(m / 60)}h ${pad(m % 60)}m`;
}

// ---------- one session's day ----------

/** A feed that keeps every event inside [start, end) and nothing else. */
class DayFeed extends Feed {
  constructor(start, end) {
    super(Infinity);
    this.start = start;
    this.end = end;
  }

  push(ev) {
    if (ev.t != null && ev.t >= this.start && ev.t < this.end) this.events.push(ev);
    return ev;
  }
}

export function mergeSpans(spans) {
  const out = [];
  for (const [a, b] of [...spans].sort((x, y) => x[0] - y[0])) {
    const last = out[out.length - 1];
    if (last && a <= last[1]) last[1] = Math.max(last[1], b);
    else out.push([a, b]);
  }
  return out;
}
export const spanMs = (spans) => spans.reduce((s, [a, b]) => s + (b - a), 0);

const GIT = /\b(git\s+(commit|push|merge|tag|rebase|revert)|gh\s+(pr|issue|release)\s+(create|merge|close|reopen|edit|comment|review))\b/;
const LINK = /https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/(?:pull|issues)\/\d+/g;
const oneLine = (s, n) => trunc(String(s || '').replace(/\s+/g, ' ').trim(), n);

/** The category a turn used most; ties go to the one that changes more (edit before shell before read…). */
export function mainTool(cats) {
  let best = null;
  for (const c of TOOL_ORDER) if (cats[c] && (!best || cats[c] > cats[best])) best = c;
  return best;
}

/**
 * What one session did, from its feed events of the day: each prompt with the reply that ended its turn, tool
 * counts, git/GitHub commands, GitHub links, and working time. Working time adds up the gaps between the agent's
 * own events. A gap that ends at your next prompt is time it waited on you, and a gap longer than IDLE_GAP_MS
 * is time it sat waiting (a permission prompt, say), so neither counts.
 */
export function digestSession(events) {
  const ev = events.filter((e) => e.t != null).sort((a, b) => a.t - b.t);
  if (!ev.some((e) => e.kind === 'user' || e.kind === 'assistant')) return null;
  const turns = [];
  const tools = {};
  const actions = [];
  const links = new Set();
  const spans = [];
  let turn = null;
  ev.forEach((e, i) => {
    const gap = i ? e.t - ev[i - 1].t : 0;
    if (i && e.kind !== 'user' && gap > 0 && gap <= IDLE_GAP_MS) spans.push([ev[i - 1].t, e.t]);
    if (e.kind === 'user') turns.push(turn = { t: e.t, prompt: oneLine(e.text, PROMPT_CHARS), reply: null });
    else if (e.kind === 'assistant') {
      if (!turn) turns.push(turn = { t: e.t, prompt: null, reply: null }); // the turn began the day before
      turn.reply = e.text;
    } else if (e.kind === 'tool') {
      const cat = e.cat || 'other';
      tools[cat] = (tools[cat] || 0) + 1;
      if (turn) (turn.cats ||= {})[cat] = (turn.cats[cat] || 0) + 1;
      if (cat === 'shell' && GIT.test(e.summary || '')) actions.push({ t: e.t, text: oneLine(e.summary, 200) });
    }
    if ((e.kind === 'result' || e.kind === 'assistant') && e.text) for (const m of e.text.matchAll(LINK)) links.add(m[0]);
  });
  for (const t of turns) {
    t.reply = t.reply ? oneLine(t.reply, 800) : null;
    if (t.cats) t.tool = mainTool(t.cats); // what the turn mostly did (the park's stall for it)
    delete t.cats;
  }
  const merged = mergeSpans(spans);
  return { first: ev[0].t, last: ev[ev.length - 1].t, activeMs: spanMs(merged), spans: merged, turns, tools, actions, links: [...links] };
}

/** One record per day the session has events on, from a feed covering several days: { date: record }. */
function sessionRecords(tr, feed, source) {
  const byDate = new Map();
  for (const ev of feed.events) {
    const d = dateKey(ev.t);
    if (!byDate.has(d)) byDate.set(d, []);
    byDate.get(d).push(ev);
  }
  const out = {};
  let r = null;
  for (const [d, events] of byDate) {
    const work = digestSession(events);
    if (!work) continue;
    r ||= recordFromSummary(tr.summary());
    out[d] = sessionRecord(r, work, source);
  }
  return out;
}

function sessionRecord(r, work, source) {
  return {
    key: r.key || source,
    harness: r.harness,
    sessionId: r.sessionId,
    cwd: r.cwd,
    project: r.project,
    title: r.title,
    name: r.name,
    model: r.model,
    branch: r.branch,
    transcript: r.transcript || null,
    // how it ended (§11, History's logic via recordFromSummary: asked when a finished reply trails a question)
    outcome: r.outcome || null,
    question: r.question || null,
    ...(r.tokensUsed != null ? { tokensUsed: r.tokensUsed } : {}),
    ...(r.cost != null ? { cost: r.cost, costEstimated: !!r.costEstimated } : {}),
    ...work,
  };
}

// ---------- a whole day ----------

const cache = new Map(); // `${source}|${date}` -> { sig, rec }
function cached(id, sig, read) {
  const hit = cache.get(id);
  if (hit && hit.sig === sig) return hit.rec;
  let rec = null;
  try { rec = read(); } catch { /* unreadable */ }
  cache.set(id, { sig, rec });
  return rec;
}

/**
 * Sessions with something on each of `dates` (consecutive days), read from the harnesses' logs. Each log is read
 * once for the whole range and its events split by day, so a week costs one pass, not seven.
 */
function readRange(dates) {
  const start = bounds(dates[0])[0];
  const end = bounds(dates[dates.length - 1])[1];
  const range = `${dates[0]}..${dates[dates.length - 1]}`;
  const out = new Map(dates.map((d) => [d, []]));
  const add = (recs) => { for (const [d, rec] of Object.entries(recs || {})) out.get(d)?.push(rec); };
  const files = [
    ...jsonlFilesUnder([path.join(HOME, '.claude/projects')], start).map((f) => ({ ...f, kind: 'claude' })),
    ...jsonlFilesUnder(pi.sessionRoots(), start).map((f) => ({ ...f, kind: 'pi' })),
  ];
  for (const f of files) {
    add(cached(`${f.path}|${range}`, `${f.mtime}:${f.size}`, () => {
      const feed = new DayFeed(start, end);
      const open = f.kind === 'claude' ? claude.openTranscript : pi.openTranscript;
      return sessionRecords(open(f.path, { maxInitial: BIG, feed }), feed, f.path);
    }));
  }
  for (const h of hermes.recentSessions(start, 500)) {
    add(cached(`hermes:${h.sid}|${range}`, String(h.at), () => {
      const feed = new DayFeed(start, end);
      const tr = hermes.openSession(h.sid, h.dbFile, { feed, firstRows: HERMES_ROWS });
      return tr ? sessionRecords(tr, feed, `hermes:${h.sid}`) : null;
    }));
  }
  for (const o of opencode.recentSessions(start, 500)) {
    add(cached(`opencode:${o.sid}|${range}`, String(o.at), () => {
      const feed = new DayFeed(start, end);
      const tr = opencode.openSession(o.sid, { feed, firstRows: HERMES_ROWS });
      return tr ? sessionRecords(tr, feed, `opencode:${o.sid}`) : null;
    }));
  }
  for (const f of grok.recentSessions(start, 500)) {
    add(cached(`${f.path}|${range}`, `${f.mtime}:${f.size}`, () => {
      const feed = new DayFeed(start, end);
      return sessionRecords(grok.openTranscript(f.path, { maxInitial: BIG, feed }), feed, f.path);
    }));
  }
  return out;
}

/** A day's sessions from the logs, plus any saved earlier whose log has since gone. */
function withSaved(date, fresh) {
  const byKey = new Map((loadSaved(date)?.sessions || []).map((s) => [s.key, { ...s, kept: true }]));
  for (const s of fresh) byKey.set(s.key, s);
  return [...byKey.values()];
}

// Which lot a session's folder is on (lib/lots.js: its repo's, then any lot it's been joined onto), set by the server.
let lotOf = (cwd) => cwd;
/** Sets how a folder finds its lot, and forgets the days added up by the old one. */
export function setLotOf(fn) {
  lotOf = fn || ((cwd) => cwd);
  pastCache = null;
}

// Which group a session belongs to (lib/groups.js), set by the server: a Group is the work a chat was part of.
let groupOf = () => null;
/** Sets how a session key finds its group ({ name, hue } or null). */
export function setGroupOf(fn) {
  groupOf = fn || (() => null);
}

/** Adds the session's current group (name and hue), keeping one already on it when the lookup has none. */
function withGroup(s) {
  if (!s || !s.key) return s;
  const g = groupOf(s.key);
  if (!g) return s;
  const name = typeof g === 'string' ? g : g.name;
  const hue = typeof g === 'object' ? g.hue : undefined;
  if (!name || (s.group === name && (hue == null || s.groupHue === hue))) return s;
  return { ...s, group: name, ...(hue != null ? { groupHue: hue } : {}) };
}

/** Group sessions by lot (their project's), with agent time (summed) and wall time (any agent working). */
export function summarizeDay(date, sessions) {
  sessions = sessions.map(withGroup);
  const groups = new Map();
  for (const s of sessions) {
    // (one from an outpost comes with the lot that box put it on: lib/outposts.js rewriteDay)
    const k = (s.lot && lotOf(s.lot)) || (s.cwd && lotOf(s.cwd)) || s.cwd || s.project || '?';
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(s);
  }
  const projects = [...groups].map(([cwd, list]) => {
    list.sort((a, b) => a.first - b.first);
    return {
      cwd,
      // (a lot's own name: a session in a subfolder or a worktree goes under its repo's)
      project: list.find((s) => s.cwd === cwd)?.project || path.basename(cwd) || list[0].project,
      sessions: list.map((s) => s.key),
      agentMs: list.reduce((n, s) => n + (s.activeMs || 0), 0),
      wallMs: spanMs(mergeSpans(list.flatMap((s) => s.spans || []))),
      prompts: list.reduce((n, s) => n + s.turns.filter((t) => t.prompt).length, 0),
      first: list[0].first,
      last: Math.max(...list.map((s) => s.last)),
    };
  }).sort((a, b) => b.agentMs - a.agentMs || a.first - b.first);
  const all = sessions.flatMap((s) => s.spans || []);
  return {
    date,
    idleGapMs: IDLE_GAP_MS,
    totals: {
      sessions: sessions.length,
      projects: projects.length,
      agentMs: projects.reduce((n, p) => n + p.agentMs, 0),
      wallMs: spanMs(mergeSpans(all)),
    },
    projects,
    sessions: [...sessions].sort((a, b) => a.first - b.first),
  };
}

const fileFor = (date, ext) => path.join(DAYS_DIR, `${date}.${ext}`);

export function loadSaved(date) {
  try { return JSON.parse(fs.readFileSync(fileFor(date, 'json'), 'utf8')); } catch { return null; }
}

/**
 * A day as the logs show it now, plus any session saved earlier whose log has since gone, plus `extra` (other boxes'
 * sessions that day, already namespaced).
 */
export function readDay(date, extra = []) {
  bounds(date); // validate
  return summarizeDay(date, [...withSaved(date, readRange([date]).get(date)), ...extra]);
}

let pastCache = null; // { sig, sums, prompts, tools }: the saved days before today, added up (they don't change once over)

/** The tool calls of a day's sessions, all kinds together. */
const toolCalls = (sessions) => (sessions || []).reduce((n, s) => n + Object.values(s?.tools || {}).reduce((m, k) => m + (k || 0), 0), 0);

/**
 * The saved days before today, read once: agent time per project ({ cwd: ms }), and prompts and tool calls per day
 * ({ date: n }).
 */
function past(today) {
  let files = [];
  try { files = fs.readdirSync(DAYS_DIR).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f) && f.slice(0, 10) < today.date).sort(); } catch { /* none yet */ }
  const sig = `${today.date}|${files.join(',')}`;
  if (pastCache?.sig !== sig) {
    const sums = {};
    const prompts = {};
    const tools = {};
    for (const f of files) {
      const d = loadSaved(f.slice(0, 10));
      // (a day saved before its folders were put together, or before a join, counts on the lot they're on now)
      for (const p of d?.projects || []) sums[lotOf(p.cwd) || p.cwd] = (sums[lotOf(p.cwd) || p.cwd] || 0) + (p.agentMs || 0);
      prompts[f.slice(0, 10)] = (d?.projects || []).reduce((n, p) => n + (p.prompts || 0), 0);
      tools[f.slice(0, 10)] = toolCalls(d?.sessions);
    }
    pastCache = { sig, sums, prompts, tools };
  }
  return pastCache;
}

/**
 * Agent time per project since malkuth started keeping days: every saved day before today's, plus today as it is
 * now. { cwd: ms }
 */
export function allTime(today) {
  const out = { ...past(today).sums };
  for (const p of today.projects) out[p.cwd] = (out[p.cwd] || 0) + p.agentMs;
  return out;
}

/**
 * The prompts sent and the tool calls made since date (a 'YYYY-MM-DD', that day's included), up to today as it is
 * now: what the park's tickets are earned from. { prompts, tools }
 */
export function workSince(date, today) {
  const { prompts, tools } = past(today);
  const out = { prompts: 0, tools: 0 };
  for (const [d, k] of Object.entries(prompts)) if (d >= date) out.prompts += k;
  for (const [d, k] of Object.entries(tools)) if (d >= date) out.tools += k;
  if (today.date >= date) {
    out.prompts += today.projects.reduce((m, p) => m + (p.prompts || 0), 0);
    out.tools += toolCalls(today.sessions);
  }
  return out;
}

/** Monday to Sunday of the week `date` falls in. */
export function weekDates(date) {
  const d = new Date(bounds(date)[0]);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => dateKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() + i).getTime()));
}

/**
 * Each of `dates` (consecutive) as readDay has it, the logs read once for them all; days after today are left empty.
 * `extra` is other boxes' sessions, { date: [session] }.
 */
export function readDays(dates, today = dateKey(), extra = {}) {
  const past = dates.filter((d) => d <= today);
  const fresh = past.length ? readRange(past) : new Map();
  return dates.map((d) => summarizeDay(d, d <= today ? [...withSaved(d, fresh.get(d) || []), ...(extra[d] || [])] : []));
}

/** Agent time per project (and per group) for each day of a week (days after today are left empty). */
export function readWeek(date, today = dateKey(), extra = {}) {
  const dates = weekDates(date);
  return summarizeWeek(dates, readDays(dates, today, extra));
}

/**
 * A session cut down to what a week's totals are added up from, for a hub asking this box for its week: no replies,
 * prompts, tool calls or links, only when each prompt came.
 */
export const slimSession = ({ key, harness, cwd, project, title, name, model, first, last, activeMs, spans, turns, group, groupHue }) => ({
  key, harness, cwd, project, title, name, model, first, last, activeMs, spans,
  ...(group ? { group } : {}), ...(groupHue != null ? { groupHue } : {}),
  turns: (turns || []).filter((t) => t.prompt).map((t) => ({ t: t.t, prompt: true })),
});

export function summarizeWeek(dates, days) {
  const projects = new Map();
  const groups = new Map(); // by group name ('' for no group): the same week's time, cut by group instead of project
  for (const day of days) {
    for (const p of day.projects) {
      const w = projects.get(p.cwd) || { cwd: p.cwd, project: p.project, agentMs: 0, wallMs: 0, sessions: 0, days: {} };
      w.agentMs += p.agentMs;
      w.wallMs += p.wallMs; // days don't overlap, so the week's wall time is the sum
      w.sessions += p.sessions.length;
      w.days[day.date] = p.agentMs;
      projects.set(p.cwd, w);
    }
    const perDay = new Map();
    for (const s of day.sessions || []) {
      const name = s.group || '';
      const g = perDay.get(name) || { group: name, hue: s.groupHue ?? null, agentMs: 0, wallMs: 0, sessions: 0, days: {}, spans: [] };
      g.agentMs += s.activeMs || 0;
      g.sessions++;
      if (g.hue == null && s.groupHue != null) g.hue = s.groupHue;
      g.spans.push(...(s.spans || []));
      perDay.set(name, g);
    }
    for (const g of perDay.values()) {
      const w = groups.get(g.group) || { group: g.group, hue: g.hue, agentMs: 0, wallMs: 0, sessions: 0, days: {} };
      w.agentMs += g.agentMs;
      w.wallMs += spanMs(mergeSpans(g.spans)); // (this day's wall; days don't overlap, so the week's is the sum)
      w.sessions += g.sessions;
      w.days[day.date] = g.agentMs;
      if (w.hue == null && g.hue != null) w.hue = g.hue;
      groups.set(g.group, w);
    }
  }
  return {
    dates,
    start: dates[0],
    end: dates[dates.length - 1],
    totals: {
      agentMs: days.reduce((n, d) => n + d.totals.agentMs, 0),
      wallMs: days.reduce((n, d) => n + d.totals.wallMs, 0),
      sessions: days.reduce((n, d) => n + d.totals.sessions, 0),
      projects: projects.size,
      groups: [...groups.keys()].filter(Boolean).length, // (named groups only: '' is the ungrouped bucket)
      days: Object.fromEntries(days.map((d) => [d.date, d.totals.agentMs])),
    },
    projects: [...projects.values()].sort((a, b) => b.agentMs - a.agentMs),
    groups: [...groups.values()].sort((a, b) => b.agentMs - a.agentMs),
  };
}

/** Consecutive dates ending at `end` (that day included), `n` of them. */
export function rangeDates(end, n) {
  const d = new Date(bounds(end)[0]);
  d.setDate(d.getDate() - (n - 1));
  const out = [];
  for (let i = 0; i < n; i++) { out.push(dateKey(d.getTime())); d.setDate(d.getDate() + 1); }
  return out;
}

/** Every date from `start` to `end` (both included); empty if `end` is before `start`. */
export function datesBetween(start, end) {
  const d = new Date(bounds(start)[0]);
  const last = bounds(end)[0];
  const out = [];
  while (d.getTime() <= last) { out.push(dateKey(d.getTime())); d.setDate(d.getDate() + 1); }
  return out;
}

/** What sort of git/GitHub action a captured command was, for the metrics totals. */
export const actionKind = (text) => {
  const t = String(text || '');
  if (/\bgit commit\b/.test(t)) return 'commits';
  if (/\bgit push\b/.test(t)) return 'pushes';
  if (/\bgh\s+(pr|issue|release)\b/.test(t)) return 'github';
  return 'other git';
};

const promptsOf = (s) => (s.turns || []).filter((t) => t.prompt).length;
const toolsOf = (s) => Object.values(s.tools || {}).reduce((n, k) => n + (k || 0), 0);

/**
 * A session cut down to what a range's metrics are added up from, for a hub asking this box for its range:
 * no reply texts, but prompts, tool counts, git actions and links survive. `host`/`lot` are kept so the hub's
 * rewrite and grouping still work (lib/outposts.js).
 */
export const metricsSession = ({ key, harness, cwd, project, lot, host, title, name, model, first, last, activeMs, spans, turns, tools, actions, links, outcome, question, group, groupHue }) => ({
  key, harness, cwd, project, lot, host, title, name, model, first, last, activeMs, spans, outcome: outcome || null, question: question || null,
  ...(group ? { group } : {}), ...(groupHue != null ? { groupHue } : {}),
  turns: (turns || []).filter((t) => t.prompt).map((t) => ({ t: t.t, prompt: true })),
  tools: tools || {},
  actions: actions || [],
  links: links || [],
});

/**
 * A range of days (each as readDay/readDays has it) added up for the metrics dashboard: the week's per-project
 * agent time (summarizeWeek), plus per-day prompts/tool calls/git actions, breakdowns by harness, model and box
 * ("this box" for sessions with no host), and session-length stats. A session under a minute of working time is
 * counted apart — probes and one-line questions would otherwise drag every average.
 */
export function summarizeRange(dates, days) {
  const base = summarizeWeek(dates, days);
  const all = days.flatMap((d) => d.sessions || []);
  const group = (keyOf) => {
    const map = new Map();
    for (const s of all) {
      const key = keyOf(s);
      const g = map.get(key) || { key, sessions: 0, agentMs: 0, prompts: 0, tools: 0 };
      g.sessions++; g.agentMs += s.activeMs || 0; g.prompts += promptsOf(s); g.tools += toolsOf(s);
      map.set(key, g);
    }
    return [...map.values()].sort((a, b) => b.agentMs - a.agentMs || a.key.localeCompare(b.key));
  };
  const byProject = new Map();
  const daily = days.map((d) => {
    const row = {
      date: d.date, agentMs: d.totals.agentMs, wallMs: d.totals.wallMs,
      sessions: d.totals.sessions, projects: d.totals.projects,
      prompts: 0, tools: {}, toolCalls: 0, actions: 0, actionKinds: {}, links: 0, underMinute: 0,
    };
    for (const s of d.sessions || []) {
      row.prompts += promptsOf(s);
      row.toolCalls += toolsOf(s);
      for (const [cat, k] of Object.entries(s.tools || {})) row.tools[cat] = (row.tools[cat] || 0) + (k || 0);
      row.actions += (s.actions || []).length;
      for (const a of s.actions || []) row.actionKinds[actionKind(a.text)] = (row.actionKinds[actionKind(a.text)] || 0) + 1;
      row.links += (s.links || []).length;
      if ((s.activeMs || 0) < 60e3) row.underMinute++;
      const cwd = (s.lot && lotOf(s.lot)) || (s.cwd && lotOf(s.cwd)) || s.cwd || s.project || '?';
      const p = byProject.get(cwd) || { prompts: 0, tools: 0, actions: 0, links: 0 };
      p.prompts += promptsOf(s); p.tools += toolsOf(s); p.actions += (s.actions || []).length; p.links += (s.links || []).length;
      byProject.set(cwd, p);
    }
    return row;
  });
  for (const p of base.projects) Object.assign(p, byProject.get(p.cwd) || { prompts: 0, tools: 0, actions: 0, links: 0 });
  const toolCats = {};
  const actionKinds = {};
  for (const r of daily) {
    for (const [cat, k] of Object.entries(r.tools)) toolCats[cat] = (toolCats[cat] || 0) + k;
    for (const [kind, k] of Object.entries(r.actionKinds)) actionKinds[kind] = (actionKinds[kind] || 0) + k;
  }
  const lengths = all.map((s) => s.activeMs || 0).sort((a, b) => a - b);
  const medianMs = lengths.length ? lengths[Math.floor(lengths.length / 2)] : 0;
  return {
    ...base,
    prompts: daily.reduce((n, r) => n + r.prompts, 0),
    toolCalls: daily.reduce((n, r) => n + r.toolCalls, 0),
    tools: toolCats,
    actions: daily.reduce((n, r) => n + r.actions, 0),
    actionKinds,
    links: daily.reduce((n, r) => n + r.links, 0),
    sessionStats: {
      count: all.length,
      meanMs: all.length ? Math.round(base.totals.agentMs / all.length) : 0,
      medianMs,
      underMinute: lengths.filter((ms) => ms < 60e3).length,
    },
    daily,
    byGroup: group((s) => s.group || '(no group)'),
    byHarness: group((s) => s.harness || '?'),
    byModel: group((s) => s.model || '(its default)'),
    byBox: group((s) => s.host || 'this box'),
  };
}

function writeAtomic(file, text) {
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, text);
  fs.renameSync(tmp, file);
}

/** Save a day (JSON and the markdown digest). Returns the paths. */
export function saveDay(day) {
  fs.mkdirSync(DAYS_DIR, { recursive: true });
  const sessions = day.sessions.map(({ kept, ...s }) => s);
  writeAtomic(fileFor(day.date, 'json'), JSON.stringify({ version: 1, savedAt: Date.now(), ...day, sessions }));
  writeAtomic(fileFor(day.date, 'md'), digestMarkdown(day));
  return { json: fileFor(day.date, 'json'), md: fileFor(day.date, 'md') };
}

/** Keep today (and yesterday, once more after midnight) saved while malkuth runs. */
export function keepDays({ everyMs = 15 * 60e3, firstAfterMs = 60e3 } = {}) {
  let last = dateKey(Date.now() - 86400e3); // first run: finish yesterday off too
  const tick = () => {
    const today = dateKey();
    for (const d of new Set([last, today].filter(Boolean))) {
      try {
        const day = readDay(d);
        if (day.sessions.length) saveDay(day);
      } catch { /* read-only home? try again next time */ }
    }
    last = today;
  };
  setTimeout(tick, firstAfterMs).unref?.();
  setInterval(tick, everyMs).unref?.();
}

// ---------- the digest the notes are drafted from ----------

const TOOL_ORDER = ['edit', 'shell', 'read', 'search', 'web', 'agent', 'plan', 'ask', 'other'];
const MAX_TURNS = 60;

export function digestMarkdown(day) {
  const { totals } = day;
  const out = [
    `# What the agents did on ${longDate(day.date)}`,
    '',
    `${totals.sessions} session${totals.sessions === 1 ? '' : 's'} in ${totals.projects} project${totals.projects === 1 ? '' : 's'}. `
      + `Agent time ${duration(totals.agentMs)} (all agents added up), wall time ${duration(totals.wallMs)} (at least one agent working).`,
    '',
    `Read by malkuth from the agents' own session logs. Each turn is a prompt, then (→) the reply it ended with. `
      + `Working time leaves out time spent waiting on the user and pauses over ${duration(day.idleGapMs)}.`,
  ];
  const byKey = new Map(day.sessions.map((s) => [s.key, s]));
  for (const p of day.projects) {
    out.push('', `## ${p.project} (${tildify(p.cwd)})`, '',
      `Agent time ${duration(p.agentMs)}, wall time ${duration(p.wallMs)}, ${p.sessions.length} session${p.sessions.length === 1 ? '' : 's'}, ${clock(p.first)}–${clock(p.last)}.`);
    for (const key of p.sessions) {
      const s = byKey.get(key);
      if (!s) continue;
      const head = [s.harness, s.model, s.branch && `branch ${s.branch}`, `${clock(s.first)}–${clock(s.last)}`, `${duration(s.activeMs)} working`]
        .filter(Boolean).join(' · ');
      out.push('', `### ${s.title || s.name || s.sessionId}`, '', head);
      if (s.transcript) out.push(`Transcript: ${tildify(s.transcript)}`);
      const tools = TOOL_ORDER.filter((c) => s.tools?.[c]).map((c) => `${s.tools[c]} ${c}`).join(', ');
      if (tools) out.push(`Tool calls: ${tools}`);
      if (s.links?.length) out.push(`Links: ${s.links.join(' ')}`);
      if (s.actions?.length) {
        out.push('', 'Git and GitHub:');
        for (const a of s.actions) out.push(`- ${clock(a.t)} \`${a.text.replace(/`/g, "'")}\``);
      }
      const turns = s.turns.slice(-MAX_TURNS);
      if (turns.length) out.push('', 'Turns:');
      if (s.turns.length > turns.length) out.push(`- (${s.turns.length - turns.length} earlier turns left out)`);
      for (const t of turns) {
        out.push(`- ${clock(t.t)} ${t.prompt ? `"${trunc(t.prompt, DIGEST_PROMPT_CHARS)}"` : '(continuing from the day before)'}`);
        if (t.reply) out.push(`  → ${t.reply}`);
      }
    }
  }
  return `${out.join('\n')}\n`;
}

/** The first prompt for the agent that drafts the notes. Editable in the launch dialog before it starts. */
export function notesPrompt(date, digestFile) {
  const next = nextWorkday(date);
  return [
    `Help me write my end-of-day notes for ${longDate(date)}.`,
    `${tildify(digestFile)} is a digest of what my coding agents did that day: per project, each session's prompts and how each ended, git and GitHub actions, and agent time. Read it first.`,
    'This folder has my earlier notes. Look at the most recent huddle and brag files, and follow their folder layout, file names, structure and voice.',
    `Draft two things:\n1. The brag doc for ${longDate(date)}: what got delivered and why it matters.\n2. The huddle for ${longDate(next)}: what I did ${weekday(date)}, what's next, and blockers.`,
    "Only use what the digest supports. If an entry is unclear, open that session's transcript (the paths are in the digest). The agents are only part of my day, so leave room for the rest, and mark anything you're unsure of with (?). If a file for that date already exists, add to it rather than replacing it. When you're done, tell me what you assumed.",
  ].join('\n\n');
}
