// Town flow's map key: one panel listing each signal on the map and what it means, opened by Shift+K. Which
// signals there are, their order and the sections they're in are the flow's; what each one is called and what it
// says is the showing sheet's (spec §3.4: words are sheet data), so City's beacon is Edo's lantern, Sengoku's jewel
// and Human's state signs. A sheet hands in its table (mapKey: { signal: { sign, says } }), built over City's where
// its signal is the same (a sheet on City's hooks spreads City's table); a signal it hasn't got is null, and isn't
// listed. The agents' states are a row each, in the state's own colour and label (the sheet's), with what its sign
// does then: mapKey.states: { state: what the sign does }, a state left out not listed.
// An agent's card (its hover) says the same of its own building: what its state sign shows now (mapKey.state.card:
// what the sign is, "Its beacon"), and how far up its ladder it is and whether it's going up (mapKey.growing: unit,
// "storey", and card: what shows it going up, "a crane on its roof"). The sheet says which ladder an agent's building
// climbs, and whether it wears the sign (a pagoda wears none in Japan's eras; a City works climbs no crane).
import { stepOf } from './ladder.js';

const BUSY = new Set(['thinking', 'tool', 'responding']);

/** The key's sections, in order: [id, title]. */
const SECTIONS = [['agents', 'Your agents'], ['ways', 'On the ways'], ['town', 'The town']];
/** Each signal on the map, in order: [id, its section]. 'states' is a row for each state, under its sign. */
const SIGNALS = [
  ['state', 'agents'], ['states', 'agents'], ['bubbles', 'agents'], ['rings', 'agents'], ['flag', 'agents'], ['area', 'agents'], ['growing', 'agents'], ['subagents', 'agents'], ['works', 'agents'],
  ['traffic', 'ways'], ['fire', 'ways'], ['police', 'ways'], ['walkers', 'ways'], ['carpark', 'ways'], ['trains', 'ways'], ['boats', 'ways'],
  ['lit', 'town'], ['celebration', 'town'], ['cheer', 'town'], ['suburbs', 'town'],
];
/** The states a key lists, in its order: at work first, then what wants you, then quiet. */
const STATE_ORDER = ['thinking', 'tool', 'responding', 'blocked', 'done', 'error', 'idle', 'asleep', 'rested'];

/**
 * The key for a sheet: its table (mapKey), and its states (state -> { color, label }: the theme's). [{ id, title,
 * rows: [{ sign, says, swatch? }] }], each section with something in it.
 */
function mapKeyOf(table = {}, states = {}) {
  const rows = (id) => {
    if (id !== 'states') { const r = table[id]; return r?.sign ? [{ sign: r.sign, says: r.says || '' }] : []; }
    const said = table.states || {};
    return STATE_ORDER.filter((s) => said[s] && states[s]).map((s) => ({ swatch: states[s].color, sign: states[s].label, says: said[s] }));
  };
  return SECTIONS.map(([id, title]) => ({ id, title, rows: SIGNALS.filter(([, s]) => s === id).flatMap(([k]) => rows(k)) }))
    .filter((s) => s.rows.length);
}

/** A ladder's top step: its steps' count, or a curve's own top (City's: 24 storeys). */
const topOf = (ladder) => (ladder?.steps ? ladder.steps.length : ladder?.top ?? null);
const capital = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * An agent's card's lines about its building: ent e (the world's: { a: the agent }), the sheet's table, and growth:
 * { ladder (what its building climbs; null: none), sign (whether it wears the state sign) }. [] for an agent with no
 * building to say of.
 */
function agentSigns(e, table = {}, { ladder = null, sign = true } = {}) {
  const a = e?.a;
  if (!a) return [];
  const vs = a.vs || a.state || 'idle';
  const out = [];
  const said = table.states?.[vs];
  if (sign && table.state?.card && said) out.push(`${table.state.card}: ${said}`);
  const top = topOf(ladder);
  const g = table.growing;
  if (top && g?.unit) {
    const { n, next } = stepOf(ladder, a.tokensUsed);
    const at = `${capital(g.unit)} ${n} of ${top}`;
    if (next <= 0 && n >= top) out.push(`${at}: full height, nothing more to grow`);
    else if (BUSY.has(vs)) out.push(`${at}, going up: ${g.card}`);
    else out.push(`${at}: ${g.card} while its agent works`);
  }
  return out;
}

export { SECTIONS, SIGNALS, STATE_ORDER, mapKeyOf, agentSigns };
