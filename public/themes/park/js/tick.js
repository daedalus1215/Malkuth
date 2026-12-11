// A chat's tick: its prompts, its ride's load, fireworks at the end of a long turn; and the world's clock (NOW).
// (Moved out of themes/park.js as it was: see its head for the whole park.)
import { clamp } from '../../../draw.js';
import { BUSY } from './buildings.js';
import { S } from './sprites.js';
import { LONG_TURN, celebrate } from './fireworks.js';
import { rideLoad, PEEK_RATE } from './rides.js';

let NOW = 0; // the world's clock, as tick last saw it

function tick(e, dt, { t, prompts, tools, vs, looked }) {
  if (t != null) NOW = t;
  if (prompts) e.prompts = prompts;
  if (tools) e.tools = tools;
  if (S.meta) rideLoad(e, vs);
  // looked at (hovered, picked out): what stands in front of its ride fades back, so you see the ride (seeThrough)
  const to = looked ? 1 : 0;
  e.peek = (e.peek || 0) + clamp(to - (e.peek || 0), -dt * PEEK_RATE, dt * PEEK_RATE);
  // a long turn come to an end (finished, not stopped for you or failed): fireworks, if there's a stand near its ride
  const busy = BUSY.has(vs);
  if (e.wasBusy && !busy && (vs === 'done' || vs === 'idle')) {
    const starts = [...(e.prompts || []), ...(e.extra || [])];
    const began = starts.length ? Math.max(...starts) : 0;
    if (began && Date.now() - began >= LONG_TURN) celebrate(e);
  }
  e.wasBusy = busy;
  // a prompt the server hasn't read yet (it reads the day once a minute): the chat's last prompt changing
  const lp = e.a?.lastPrompt || null;
  if (e.lp === undefined) e.lp = lp;
  else if (lp !== e.lp) {
    e.lp = lp;
    if (lp) (e.extra ||= []).push(Date.now());
    e.live = {};
  }
  // the tools the newest turn has used so far, for its stall until the server's read the turn
  const tool = e.a?.tool;
  if (tool && `${tool.name}:${tool.since}` !== e.liveTool) {
    e.liveTool = `${tool.name}:${tool.since}`;
    (e.live ||= {})[tool.cat || 'other'] = (e.live[tool.cat || 'other'] || 0) + 1;
  }
  // and once the server has it (one of its prompts near it, or after it), it's the server's
  if (e.extra?.length) {
    const theirs = e.prompts || [];
    const last = theirs.length ? theirs[theirs.length - 1] : 0;
    e.extra = e.extra.filter((x) => x > last && !theirs.some((p) => Math.abs(p - x) < 90e3));
  }
}

// (set from the other modules: what's imported can't be assigned to)
const setNow = (v) => (NOW = v);

export { NOW, tick, setNow };
