// Town flow's news: the day's events in a town, kept so a look away doesn't miss them. It hears the town pulse
// each frame (pulse.js): an agent finished, and how long it worked; an agent's building up a step of its ladder (a
// step table's every step; a curve's, City's storeys, every fifth and its top); an agent needing you; a landmark
// earned; a new agent setting up. It keeps the last few, never the same news twice, a burst on one town summed up as
// one ("3 agents finished on malkuth"), and says which one is on now: the newest as it comes (each new one up a few
// seconds at least), then, with nothing new, the next of those kept every six seconds or so. How a headline reads is
// the sheet's words (words.js news, City's the defaults); the strip it's shown in is the app's (app/ticker.js).
import { stepOf } from './ladder.js';
import { onPulse } from './pulse.js';
import { worn } from './index.js';
import { wordsOf } from './words.js';

const KEEP = 8; // (the most kept)
const EVERY_MS = 6e3; // (with nothing new: the next kept, this often)
const LEAST_MS = 3e3; // (a new one is up this long at least before the next new one takes its place)
const BURST_MS = 10e3; // (the same news on one town within this of the last: summed up with it)
const AGAIN_MS = 5 * 60e3; // (an agent finished, or needing you, isn't news again from it for this long)
const MAX_AGE_MS = 12 * 3600e3; // (the day's news: older than this, let go)
const FRESH_MS = 5 * 60e3; // (an agent new to the pulse is setting up if it started this lately, not one woken or come into view)
const CURVE_EVERY = 5; // (a curve's steps, City's storeys: news every fifth)

/**
 * Whether a building going from step was to step now (each stepOf's { n, next }) on ladder is news: a step table's
 * every step up; a curve's every fifth, and its top. The step to tell, or null.
 */
function newsStep(ladder, was, now) {
  if (!ladder || !was || now.n <= was.n) return null;
  if (!ladder.curve) return now.n;
  const top = now.next === 0 && was.next !== 0;
  return top || Math.floor(now.n / CURVE_EVERY) > Math.floor(was.n / CURVE_EVERY) ? now.n : null;
}

/** A length of time worked, said shortly: under a minute, 42 min, 1 h 5 min. */
function spent(ms) {
  const m = Math.round(ms / 60e3);
  if (m < 1) return 'under a minute';
  if (m < 60) return `${m} min`;
  return m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m / 60} h`;
}

/** A glossed term as a headline says it: its first form, the Japanese name (as the Build menu has it), else as it is. */
const leading = (s) => String(s ?? '').split(' · ')[0];
/** template with each {name} filled from vars. */
const fill = (template, vars) => String(template ?? '').replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? vars[k] : m));

/**
 * How item reads in a sheet's words (copy: words.js wordsOf, its news among them). ctx: { ladder (the sheet's: a
 * building's step is worked out again from its tokens, so a headline follows the sheet worn), landmarks (its four
 * names, in order) }.
 */
function headline(item, copy, { ladder = null, landmarks = [] } = {}) {
  const w = copy.news;
  const many = item.agents.length > 1;
  const n = item.kind === 'step' && ladder && item.tokens != null ? stepOf(ladder, item.tokens).n : item.n;
  let mark = item.kind === 'landmark' ? leading(landmarks[item.n - 1] ?? item.landmark ?? '') : '';
  if (mark && w.lowerLandmark) mark = mark[0].toLowerCase() + mark.slice(1);
  const vars = { town: item.town.name, count: item.agents.length, agent: leading(copy.agent), lot: copy.lot, n, landmark: mark,
    time: item.ms != null ? spent(item.ms) : null };
  switch (item.kind) {
    case 'finished': return fill(many ? w.finishedMany : item.ms != null ? w.finished : w.finishedPlain, vars);
    case 'needs': return fill(many ? w.needsMany : w.needs, vars);
    case 'arrived': return fill(many ? w.arrivedMany : w.arrived, vars);
    case 'step': return fill(many ? w.stepMany : w.steps?.[n] ?? w.step, vars);
    case 'landmark': return fill(w.landmark, vars);
    default: return '';
  }
}

/** What headline needs from a sheet: its ladder, and its landmarks' four names (as its card would have them all). */
function contextOf(sheet) {
  const names = sheet?.features?.landmarks?.landmarksOf?.('', { allTimeMs: Infinity })?.have || [];
  return { ladder: sheet?.ladder || null, landmarks: names };
}
/** How item reads under sheet (a Town-flow sheet, as worn). */
const sheetHeadline = (item, sheet) => headline(item, wordsOf(sheet?.words), contextOf(sheet));

/**
 * A news desk: what's kept, and which is on. opts: keep, every, least, burst, again, maxAge (ms, as above). Its
 * tell(ev, now) takes one piece of news (ev: { kind: 'finished' | 'step' | 'needs' | 'landmark' | 'arrived', town:
 * { key, name }, agent: { id, name } (but a landmark), n (a step's, a landmark's), tokens (a step's), ms (a finish's
 * time worked) }), false if it's been told already; hear(pulse, { now, ladder }) takes a town pulse's; at(now) is the
 * item on now ({ id, kind, town, agents: [{ id, name }], n, tokens, ms, at }) or null; items() all kept, newest first.
 */
function newsDesk({ keep = KEEP, every = EVERY_MS, least = LEAST_MS, burst = BURST_MS, again = AGAIN_MS, maxAge = MAX_AGE_MS } = {}) {
  let items = []; // (newest first)
  let unseen = []; // (new, or newly summed up, not yet shown: in the order they came)
  let cur = null; // (the one on)
  let curAt = -Infinity; // (and since when)
  let ids = 0;
  const told = new Map(); // (each piece of news told: its key -> when)
  let agents = null; // (each agent as last heard: id -> { vs, since (when it went to work: 0 not known), step }; null till the first)
  let ladderSeen = null;

  function tell(ev, now) {
    const key = [ev.kind, ev.town.key, ev.agent?.id ?? '', ev.kind === 'step' || ev.kind === 'landmark' ? ev.n : ''].join('|');
    const when = told.get(key);
    const passes = ev.kind === 'finished' || ev.kind === 'needs';
    if (when != null && (!passes || now - when < again)) return false;
    told.set(key, now);
    const agent = ev.agent ? { id: ev.agent.id, name: ev.agent.name } : null;
    const same = ev.kind !== 'landmark' && agent && items.find((it) => it.kind === ev.kind && it.town.key === ev.town.key && now - it.at < burst);
    let item;
    if (same) { // (a burst: summed up in the one there, which comes up again as news)
      item = same;
      if (!item.agents.some((a) => a.id === agent.id)) item.agents.push(agent);
      item.at = now;
      item.ms = null;
      items = [item, ...items.filter((it) => it !== item)];
    } else {
      item = { id: ++ids, kind: ev.kind, town: { key: ev.town.key, name: ev.town.name }, agents: agent ? [agent] : [], n: ev.n ?? null,
        tokens: ev.tokens ?? null, ms: ev.ms ?? null, landmark: ev.landmark ?? null, at: now };
      items = [item, ...items].slice(0, keep);
    }
    if (item === cur) curAt = now; // (on now: it stays up the longer)
    else if (!unseen.includes(item)) unseen.push(item);
    unseen = unseen.filter((it) => items.includes(it));
    return true;
  }

  function hear(pulse, { now, ladder = null }) {
    const first = agents == null;
    const relad = ladder !== ladderSeen; // (another sheet's ladder: each building's step taken afresh, none of it news)
    ladderSeen = ladder;
    const was = agents || new Map();
    agents = new Map();
    const done = new Set((pulse.finished || []).map((f) => f.id));
    for (const a of pulse.agents || []) {
      const prev = was.get(a.id);
      const step = ladder ? stepOf(ladder, a.tokens) : null;
      let since = prev ? prev.since : first && a.busy ? 0 : null; // (at work when first heard: since when isn't known)
      if (a.busy && since == null) since = now;
      const town = a.lot;
      if (!first && town) {
        const agent = { id: a.id, name: a.name };
        if (done.has(a.id)) tell({ kind: 'finished', town, agent, ms: since ? now - since : null }, now);
        if (prev && prev.vs !== 'blocked' && a.vs === 'blocked') tell({ kind: 'needs', town, agent }, now);
        if (!prev && a.vs !== 'asleep' && a.started && now - a.started < FRESH_MS) tell({ kind: 'arrived', town, agent }, now);
        const n = relad ? null : newsStep(ladder, prev?.step, step);
        if (n != null) tell({ kind: 'step', town, agent, n, tokens: a.tokens }, now);
      }
      if (!a.busy && a.vs !== 'blocked') since = null; // (its turn over)
      agents.set(a.id, { vs: a.vs, since, step });
    }
    if (!first) for (const l of pulse.landmarks || []) tell({ kind: 'landmark', town: { key: l.key, name: l.name }, n: l.n, landmark: l.landmark }, now);
  }

  function at(now) {
    const fresh = items.filter((it) => now - it.at < maxAge);
    if (fresh.length !== items.length) {
      items = fresh;
      unseen = unseen.filter((it) => items.includes(it));
      for (const [k, t] of told) if (now - t >= maxAge) told.delete(k);
    }
    if (!items.length) { cur = null; return null; }
    if (!items.includes(cur)) cur = null;
    if (unseen.length && (!cur || now - curAt >= least)) {
      cur = unseen.shift();
      curAt = now;
    } else if (!cur || (!unseen.length && now - curAt >= every)) {
      cur = cur ? items[(items.indexOf(cur) + 1) % items.length] : items[0]; // (the next older, round to the newest)
      curAt = now;
    }
    return cur;
  }

  return { tell, hear, at, items: () => items };
}

// the town's desk, hearing every pulse with the ladder of the sheet worn
const DESK = newsDesk();
onPulse((pulse) => DESK.hear(pulse, { now: Date.now(), ladder: worn()?.ladder || null }));

/**
 * The headline on now, as sheet words it: { key (which, and how many it sums up: the strip slides a new one in),
 * text, town: { key, name }, agents: [ids], at } or null.
 */
function newsNow(sheet, now = Date.now()) {
  const item = DESK.at(now);
  if (!item) return null;
  return { key: `${item.id}.${item.agents.length}`, text: sheetHeadline(item, sheet), town: item.town, agents: item.agents.map((a) => a.id), at: item.at };
}

export { newsDesk, newsStep, headline, sheetHeadline, contextOf, spent, newsNow };
