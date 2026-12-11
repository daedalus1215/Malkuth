// A chat's buildings: its ride and stalls, what each sells, how fast they go up, where they stand round it, what stage
// each is at, and what its arcade's earned.
// (Moved out of themes/park.js as it was: see its head for the whole park.)
import { hash } from '../../../draw.js';
import { S } from './sprites.js';
import { KINDS } from './placement.js';

const BUSY = new Set(['thinking', 'tool', 'responding']);
const IN_TURN = new Set([...BUSY, 'blocked']); // working on a prompt (a permission prompt is the middle of a turn)
const BASE = 'themes/park/';
// The rides, stalls and the rest come from the sprites (each model's META, in sprites.json: see PARK.md): a ride
// added there is one here, with nothing to change in this file.
const RIDES = () => Object.entries(S.meta || {}).filter(([, m]) => m.kind === 'ride').map(([kind, m]) => ({ kind, fps: m.fps || 8, run: m.run || 16 }));
// A stall shows what its turn mostly did: the stall model's META maps a tool category to a kind (by_tool); a turn
// that used no tools, or none it maps, gets one of the food stalls, picked by a hash so it's the same every time.
const FOOD = () => S.meta?.stall?.food || ['icecream', 'hotdog', 'drinks'];
const BY_TOOL = () => S.meta?.stall?.by_tool || {};
const TOOL_ORDER = ['edit', 'shell', 'read', 'search', 'web', 'agent', 'plan', 'ask', 'other']; // (as lib/day.js)
const mainTool = (cats) => TOOL_ORDER.reduce((best, c) => (cats?.[c] && (!best || cats[c] > cats[best]) ? c : best), null);
function stallKind(tool, h) {
  const k = tool && BY_TOOL()[tool];
  if (k && S.meta?.stall?.kinds?.includes(k)) return k;
  const food = FOOD();
  return food[h % food.length];
}
// How long into the turn a building for the prompt being worked on reaches each stage, by how many stages it has
// (PARK.md's eight; the first rides have four). It opens when the turn ends, whatever stage it's at.
const STAGE_TIMES = {
  8: [0, 8e3, 20e3, 40e3, 70e3, 120e3, 180e3, 300e3],
  4: [0, 20e3, 60e3, 150e3],
  3: [0, 8e3, 25e3], // a stall's (PARK.md's four, the last open)
  2: [0, 15e3], // the first stalls' (three, the last open)
};
const stagesOf = (kind) => (S.meta?.[kind]?.frames || []).filter((f) => /^stage\d+$/.test(f)).length || 4;
const timesFor = (n) => STAGE_TIMES[n] || Array.from({ length: n }, (_, i) => (i * 300e3) / n);
// the rides on an area, as the tile (x, y) of the top corner of their 3 x 3 from the area's corner: round the kiosk's
// quarter (1..4, 1..4) first, then out past the area's edge
const SLOTS = [[9, 1], [9, 9], [1, 9], [17, 1], [17, 9], [9, 17], [1, 17], [17, 17]]; // (8 apart: two tiles of grass between neighbours' stalls, to walk)
// The stalls round a ride, from its middle, each a bay of one arcade: up its left side, along the back, down its right
// side (the front, where the gate is, stays clear for the guests), each facing out from the ride (as the stall strips
// are rendered: 1 toward +gx, 2 toward -gy, 3 toward -gx). The newest takes the place of the oldest past eleven.
const RING = [[-2, 1, 3], [-2, 0, 3], [-2, -1, 3], [-2, -2, 3], [-1, -2, 2], [0, -2, 2], [1, -2, 2], [2, -2, 2], [2, -1, 1], [2, 0, 1], [2, 1, 1]];

// ---------- a chat's buildings ----------

// (of the rides whose sprites are there: a sprite set from before a ride was added still draws every chat's)
// (its own pick, Change ride, if you've made one and its sprites are there; else one by its key)
const rideOf = (e) => {
  const have = RIDES();
  const pick = e.a?.key && KINDS.get(e.a.key);
  return have.find((r) => r.kind === pick) || have[hash(String(e.a?.key || e.id)) % have.length];
};
// the ride's middle, from its station (the tile in front of its gate, where its bubbles and name go)
// (a ride of yours: its own middle)
// (the train: its station's front door, where its riders get on and off)
const rideAt = (e) => (e.train ? e.door : e.own ? [e.at[0] + 1.5, e.at[1] + 1.5] : [e.gx + 0.5, e.gy - 1.1]);
const startOfToday = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };

const OPEN = 'open';
const stallOpen = () => (S.meta?.stall?.stages || 3) - 1; // (a stall's last stage is open)
const stageBy = (ms, stages) => stages.reduce((n, at, i) => (ms >= at ? i : n), 0);

/**
 * What a chat has standing: its ride's stage (a number going up, OPEN once it's built) and its stalls, each
 * { n (which prompt after the first), kind, at: [dx, dy] from the ride's middle, stage (a number going up, or OPEN) }.
 */
function buildings(e, vs) {
  // each prompt with what its turn mostly did: the server's, or for the newest, what it's seen it use
  const said = (e.prompts || []).map((at, i) => [at, e.tools?.[i] || null]);
  const turns = [...said, ...(e.extra || []).map((at) => [at, null])].sort((a, b) => a[0] - b[0]);
  if (turns.length && !turns[turns.length - 1][1]) turns[turns.length - 1][1] = mainTool(e.live);
  const prompts = turns.map(([at]) => at);
  const since = startOfToday();
  const older = (e.a?.startedAt && e.a.startedAt < since) || e.a?.asleep; // its first prompt was before today
  const working = IN_TURN.has(vs) && prompts.length > 0;
  const going = working ? Date.now() - prompts[prompts.length - 1] : null; // how long the newest's been going up
  let ride = OPEN;
  let stallTimes = prompts;
  if (!older) {
    if (!prompts.length) ride = 0; // started, no prompt yet: the plot staked out
    else if (prompts.length === 1 && working) ride = stageBy(going, timesFor(stagesOf(rideOf(e)?.kind)));
    stallTimes = prompts.slice(1);
  }
  const toolOf = turns.slice(turns.length - stallTimes.length).map(([, tool]) => tool);
  const stallStages = (S.meta?.stall?.stages || 3) - 1; // (its last is open)
  const stalls = [];
  const from = Math.max(0, stallTimes.length - RING.length);
  for (let n = from; n < stallTimes.length; n++) {
    const newest = n === stallTimes.length - 1;
    const h = hash(`${e.a?.key || e.id}:${n}`);
    stalls.push({
      n, kind: stallKind(toolOf[n], h), at: RING[n % RING.length],
      stage: newest && working && ride === OPEN ? stageBy(going, timesFor(stallStages)) : stallStages,
    });
  }
  return { ride, stalls, built: stallTimes.length };
}

// What a long chat's arcade earns, by how many stalls it's built today (the ring holds eleven; past that the newest
// takes the oldest's place, so these show it kept going): bunting, then a chase of lights, then turrets at its back
// corners, then an arch over the ride's front.
const MILESTONES = { flags: 6, lights: 11, towers: 20, arch: 30 };
const earned = (built) => Object.fromEntries(Object.entries(MILESTONES).map(([k, n]) => [k, built >= n]));

const SLEEP_GREY = '#8a8f9a'; // (a chat asleep: its ride and stalls in grey, not its band)

export { BUSY, IN_TURN, BASE, RIDES, mainTool, stallKind, stagesOf, timesFor, SLOTS, RING, rideOf, rideAt,
  startOfToday, OPEN, stallOpen, buildings, earned, SLEEP_GREY };
