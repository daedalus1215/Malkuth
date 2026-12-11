// Responders: what's sent out to an agent in trouble, and kept there while the trouble lasts. Agent states in, calls
// out: who to send, to whom, when, and when to call them off. Below every flow (spec §2.4): a flow decides where a
// responder parks and how it gets there, and its sheet what each one is (City's fire engine and police car, Edo's fire
// brigade and constable); the rules for when are the same for all of them, and kept here.
//
// A call: an agent whose state its sheet answers (table: state -> the responder's kind, e.g. { error: 'fire',
// blocked: 'police' }), at its point (gx, gy). A responder: { id (the agent's), kind, gx, gy (where it was sent),
// leaving }. One is called off when its agent's call is over: the state's changed, the agent's gone, or it's moved.
// One sent to a call that came on while the town was being watched (looked: the page has had the server's first word)
// is fresh: it comes in from afar and is heard as it arrives. One sent to a call that was already on when the town was
// first looked at (the page just opened) is there already.

/** The kind of responder table sends to an agent in state (null: none). */
export const callFor = (table, state) => table?.[state] ?? null;

const MOVED = 0.01; // (how far an agent's point may shift before its responder's sent again, to where it is now)

/**
 * One step of the calls. state: { fleet: [responder], known, news } (kept from step to step; a fresh {} to start).
 * agents: Map id -> { kind (callFor's, or null), gx, gy }. Calls off each responder whose call is over (its leaving set
 * true) and returns the calls to answer now, in the agents' order: [[id, agent, fresh]]. The flow sends one to each
 * and adds it to state.fleet before the next step.
 */
export function calls(state, agents, { looked = true, moved = MOVED } = {}) {
  state.fleet ??= [];
  state.news ??= new Set(); // (agents whose call came on while the town looked, not answered yet: fresh, each)
  const known = state.known; // (each agent's call as the last step had it; none: the town's yet to look)
  state.known = looked ? new Map([...agents].map(([id, a]) => [id, a.kind])) : null;
  for (const id of state.news) if (!agents.get(id)?.kind) state.news.delete(id);
  if (known) for (const [id, a] of agents) if (a.kind && known.get(id) !== a.kind) state.news.add(id);
  const open = [...agents].filter(([, a]) => a.kind && a.gx != null && a.gy != null);
  const want = new Map(open);
  for (const c of state.fleet) {
    if (c.leaving) continue;
    const a = want.get(c.id);
    if (!a || a.kind !== c.kind || Math.abs(a.gx - c.gx) > moved || Math.abs(a.gy - c.gy) > moved) c.leaving = true;
  }
  const out = [];
  for (const [id, a] of open) {
    if (state.fleet.some((c) => !c.leaving && c.id === id)) continue;
    out.push([id, a, state.news.delete(id)]);
  }
  return out;
}
