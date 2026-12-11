// Town flow's town pulse (spec §2.2): once a frame, what's happened in the town, neutral: how many agents are at work
// and how many done, each agent as the app has it, who's just finished, and the landmarks just earned. Every reaction
// to it (a cheer, bells, cranes, a board) is the sheet's own: its hear(pulse). Moved from City's build.js; and heard
// by the flow's news too (news.js: onPulse), for which each agent says its lot, its tokens and when it started.

const HEARD = new Set(); // (what hears every pulse besides the sheet: onPulse)
/** Hears every town pulse from now on: fn(pulse, w), once a frame, as the sheet's hear has it (news.js). */
export const onPulse = (fn) => { HEARD.add(fn); };

/**
 * A pulse for one town. opts: busy (the states that count as at work), watch (w -> the landmarks just earned, from
 * the flow's landmark timing). Each call: { busy, done, agents: [{ id, name, vs, busy, harness, lot: { key, name } or
 * null, tokens, started }], finished: [{ id, name }] (gone over to done since the last), landmarks }.
 */
export function townPulse({ busy: BUSY, watch }) {
  const states = new Map();
  return function pulse(w) {
    let busy = 0;
    let done = 0;
    const seen = new Set();
    const agents = [];
    const finished = [];
    for (const e of w.ents?.values?.() || []) {
      if (e.gone != null || !e.a || e.station == null) continue; // (the agents' buildings: not their vans)
      const vs = e.a.vs || e.a.state;
      const name = e.a.title || e.a.name || 'an agent';
      seen.add(e.id);
      if (BUSY.has(vs)) busy++;
      else if (vs === 'done') done++;
      const was = states.get(e.id);
      if (was != null && was !== 'done' && vs === 'done') finished.push({ id: e.id, name });
      states.set(e.id, vs);
      const now = e.a.asleep ? 'asleep' : vs || 'idle'; // (as the app has it: asleep is asleep)
      const lot = e.plot ? { key: e.plot.key, name: e.plot.name } : null;
      agents.push({ id: e.id, name, vs: now, busy: BUSY.has(now), harness: e.a.harness, lot, tokens: e.a.tokensUsed || 0, started: e.a.startedAt || null });
    }
    for (const id of [...states.keys()]) if (!seen.has(id)) states.delete(id);
    const heard = { busy, done, agents, finished, landmarks: watch(w) };
    for (const fn of HEARD) fn(heard, w);
    return heard;
  };
}
