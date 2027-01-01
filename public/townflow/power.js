// Town flow's supply network (spec §2.3): what's built on it strung into lines (the shortest spans joining each run,
// a union-find), and which blocks those lines power, from which sources, now. A sheet that keeps one (keeps.supply)
// hands in only its nouns and its drawing: which kinds join, how near each reaches, which agent's building is a
// power station, and what its cards say. One that doesn't: nothing's powered, and what's built of it is kept.
// Moved from City's infra.js and power.js, unchanged (the stringing: grid.js).
import { zoneOf } from './stores.js';
import { gapOf, strung } from './grid.js';
import { onWear } from './wear.js';

const REACHED = Object.freeze({ pylon: 4, substation: 8 }); // (how near a block's edge each powers it from, unless a sheet says: City's)
let REACHES = REACHED;
let KEPT = true;
/**
 * The sheet's supply network: keeps.supply (true unless false), and how near each kind powers a block from. The flow
 * sets it on every wear (index.js), from the sheet's keeps; a sheet with other reaches sets them again in its own wear.
 */
function keepSupply(on, reach = REACHED) { KEPT = on !== false; REACHES = reach; KEY = null; }
const supplyKept = () => KEPT;

const PLOT = 10; // (a block's squares a side, from its corner: the world's)
const OFF = Object.freeze({ on: false, live: false, feeds: [], via: [] });

/**
 * Which blocks the grid powers. net: infra.js's grid ({ nodes, links }); plots: the blocks ([{ key, name, ox, oy }]);
 * stations: the blocks zoned industrial with a power station on them (key -> { live: its agent's at work }); busy:
 * how many agents are at work (the turbines turn while any are); reach: how near a block's edge each kind on a line
 * powers it from (kind -> squares). Returns { lots: key -> { on (a source reaches it),
 * live (one's feeding it now), feeds ([{ id, kind, live, name? }]: its sources), via ([id]: the pylons and substations
 * it's on the grid through) }, sources: id -> [block keys it feeds], lines: node id -> { live, feeds, lots, linked } }.
 */
function powerOf({ net, plots = [], stations = new Map(), busy = 0, reach = REACHES }) {
  const { nodes, links } = net;
  const up = nodes.map((_, i) => i);
  const root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (const [i, j] of links) up[root(i)] = root(j);
  const linked = new Set(links.flat());
  const feedsOf = new Map(); // (each line, by its root: the sources on it)
  const add = (r, s) => { const L = feedsOf.get(r) || []; if (!L.some((x) => x.id === s.id)) L.push(s); feedsOf.set(r, L); };
  nodes.forEach((N, i) => {
    if (N.kind === 'nuclear') add(root(i), { id: N.id, kind: 'nuclear', live: true });
    if (N.kind === 'turbine') add(root(i), { id: N.id, kind: 'turbine', live: busy > 0 }); // (one not strung to a pylon: a line of its own, that reaches nothing)
  });
  // which lines each block's on, and through what
  const on = new Map();
  for (const p of plots) {
    const box = [p.ox, p.oy, p.ox + PLOT, p.oy + PLOT];
    const roots = new Set();
    const via = [];
    nodes.forEach((N, i) => {
      const r = reach[N.kind] ?? -1;
      if (r < 0 || gapOf({ box }, N) > r) return;
      roots.add(root(i));
      via.push(N.id);
    });
    on.set(p.key, { roots, via });
  }
  // a power station's block feeds every line it's on
  const own = new Map();
  for (const p of plots) {
    const st = stations.get(p.key);
    if (!st) continue;
    const s = { id: p.key, kind: 'station', live: !!st.live, name: p.name || '' };
    own.set(p.key, s);
    for (const r of on.get(p.key).roots) add(r, s);
  }
  const lots = new Map();
  const sources = new Map();
  for (const p of plots) {
    const { roots, via } = on.get(p.key);
    const feeds = own.has(p.key) ? [own.get(p.key)] : [];
    for (const r of roots) for (const s of feedsOf.get(r) || []) if (!feeds.some((x) => x.id === s.id)) feeds.push(s);
    if (!feeds.length) continue;
    lots.set(p.key, { on: true, live: feeds.some((s) => s.live), feeds, via });
    for (const s of feeds) sources.set(s.id, [...(sources.get(s.id) || []), p.key]);
  }
  const lines = new Map();
  const lotsOn = new Map(); // (each line's blocks)
  for (const [key, { roots }] of on) for (const r of roots) if (lots.has(key)) lotsOn.set(r, [...(lotsOn.get(r) || []), key]);
  nodes.forEach((N, i) => {
    const r = root(i);
    const feeds = feedsOf.get(r) || [];
    lines.set(N.id, { live: feeds.some((s) => s.live), feeds, lots: lotsOn.get(r) || [], linked: linked.has(i) });
  });
  return { lots, sources, lines };
}

const EMPTY = { nodes: [], links: [] };
let STATE = powerOf({ net: EMPTY });
let KEY = null;
let NET = null;
let RUNS = 0; // (how many times it's been worked out: for the tests)

/**
 * What the world has each frame: the blocks, who's at work, and which blocks have a power station working on them
 * (isStation(e): whether agent e's building is one, the sheet's; busy: the states at work). The grid (net: the sheet's, strung by strung) is
 * worked out again only if any of that, or the net, has changed. Where the sheet keeps no supply network, nothing's
 * powered (what's built of it is kept). Returns whether it was worked out again.
 */
function hearPower(w, net, isStation, BUSY) {
  if (!KEPT) net = EMPTY;
  const plots = KEPT ? [...(w?.plots?.values?.() || [])] : [];
  let busy = 0;
  const stations = new Map();
  for (const e of w?.ents?.values?.() || []) {
    if (e.gone != null || !e.a || e.station == null) continue; // (the agents' buildings: not their vans)
    const at = BUSY.has(e.a.vs || e.a.state);
    if (at) busy++;
    const key = e.plotKey ?? e.plot?.key;
    if (!KEPT || e.a.rested || zoneOf(key) !== 'industry' || !isStation?.(e)) continue; // (one done with is cold for good)
    stations.set(key, { live: !!stations.get(key)?.live || at });
  }
  const key = `${busy > 0}|${plots.map((p) => `${p.key}@${p.ox},${p.oy}`).join(';')}|${[...stations].map(([k, s]) => `${k}=${s.live}`).join(';')}`;
  if (key === KEY && net === NET) return false;
  [KEY, NET] = [key, net];
  STATE = powerOf({ net, plots, stations, busy, reach: REACHES });
  RUNS++;
  return true;
}
/** Forgets it all (the tests). */
function resetPower() { STATE = powerOf({ net: EMPTY }); KEY = NET = null; RUNS = 0; }
const powerRuns = () => RUNS;

/** Block key's power: { on, live, feeds, via } (OFF: not on the grid). */
const lotPower = (key) => STATE.lots.get(key) || OFF;
/** Whether block key's lit by the grid now. */
const powered = (key) => !!STATE.lots.get(key)?.live;
/** The grid as last worked out: { lots, sources, lines } (powerOf's). */
const powerState = () => STATE;

export { PLOT, gapOf, strung, powerOf, keepSupply, supplyKept, hearPower, resetPower, powerRuns, lotPower, powered, powerState };

onWear(() => { STATE = powerOf({ net: EMPTY }); KEY = NET = null; }); // (worn again: worked out afresh)
