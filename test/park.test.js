import test from 'node:test';
import assert from 'node:assert/strict';
import park from '../public/themes/park.js';
import { buildings, earned } from '../public/themes/park/js/buildings.js';
import { stepCrowd } from '../public/themes/park/js/carry.js';
import { CROWDS, areaOf } from '../public/themes/park/js/crowd.js';
import { ENTS, rideLoad, rideFrame, stallsOf, seeThrough, PEEK } from '../public/themes/park/js/rides.js';
import { S } from '../public/themes/park/js/sprites.js';
import { tick } from '../public/themes/park/js/tick.js';
import { setClock } from './park-setup.js';
import { setArt } from '../public/themes/park/js/art.js';


// a park with one ride (a made-up carousel of four seats) on an area at the map's corner
function setup() {
  const frames = ['stage0', 'stage1', 'stage2', 'stage3', 'idle', 'loaded', 'run0', 'run1'];
  S.meta = {
    carousel: { kind: 'ride', fps: 8, run: 2, capacity: 4, entrance: [-0.6, 1.75], exit: [0.7, 1.75], board_secs: 2, frames, index: Object.fromEntries(frames.map((f, i) => [f, i])) },
    stall: { kind: 'stall', stages: 4, kinds: ['icecream'], frames: [], index: {} },
  };
  S.state = 'ready';
  CROWDS.clear();
  ENTS.clear();
  const p = { key: '/tmp/park-test', ox: 4, oy: 4, ents: [] };
  // (started before today: its ride's built)
  const e = { id: 'a', gx: 4 + 7, gy: 4 + 3.6, seed: 0, a: { key: 'a', startedAt: 1, vs: 'idle' }, prompts: [] };
  p.ents.push(e);
  e.plot = p;
  ENTS.set(e.id, e);
  return { p, e };
}

let clock = 0;
function run(p, e, vs, secs, each = () => {}) {
  e.a.vs = vs;
  for (let s = 0; s < secs; s += 0.05) {
    clock += 0.05;
    setClock(clock);
    rideLoad(e, vs);
    const c = stepCrowd(p);
    each(c);
  }
  return CROWDS.get(p.key);
}

test('park crowd: a prompt calls guests to queue and board, and the ride runs once it is full', () => {
  const { p, e } = setup();
  run(p, e, 'idle', 5);
  assert.equal(e.load.riders, 0);
  assert.equal(rideFrame(e, 'idle', clock).frame, 'idle');
  const before = CROWDS.get(p.key).guests.length;
  let queued = 0;
  run(p, e, 'tool', 1, (c) => { queued = Math.max(queued, c.rides.get('a')?.q.length || 0); });
  assert.ok(queued > 0, 'guests called to its queue');
  assert.equal(rideFrame(e, 'tool', clock).frame.startsWith('run'), false, 'still boarding');
  run(p, e, 'tool', 60);
  assert.equal(e.load.riders, 4);
  assert.match(rideFrame(e, 'tool', clock).frame, /^run/);
  assert.ok(CROWDS.get(p.key).guests.length <= before + 4);
});

test('park crowd: a drawn ride with a spin-up (the swing ride) spins up from when its run began, then runs from its phase 0', () => {
  const { p, e } = setup();
  const frames = [...S.meta.carousel.frames, ...Array.from({ length: 14 }, (_, i) => `run${i + 2}`)];
  S.meta = { swing: { ...S.meta.carousel, run: 16, frames, index: Object.fromEntries(frames.map((f, i) => [f, i])) }, stall: S.meta.stall };
  run(p, e, 'tool', 60);
  assert.equal(e.load.riders, 4);
  assert.match(rideFrame(e, 'tool', clock).frame, /^run/, 'nothing says when its run began: its run');
  setArt('fieldguide');
  try {
    e.spunAt = clock;
    assert.equal(rideFrame(e, 'tool', clock).frame, 'spin0');
    assert.equal(rideFrame(e, 'tool', clock + 1).frame, 'spin8');
    assert.equal(rideFrame(e, 'tool', clock + 1.5).frame, 'run0', 'its spin-up done, its run from phase 0');
    assert.equal(rideFrame(e, 'idle', clock + 1).frame.startsWith('spin'), false, 'stopped: no spin-up');
  } finally {
    setArt('blender');
  }
  assert.match(rideFrame(e, 'tool', clock + 1).frame, /^run/, 'under Blender renders, its strip has no spin-up');
  e.spunAt = null;
});

test('park crowd: a turn that ends lets its riders off at the exit, and with news for you a new load waits aboard', () => {
  const { p, e } = setup();
  run(p, e, 'tool', 30);
  assert.equal(e.load.riders, 4);
  const n = CROWDS.get(p.key).guests.length;
  // finished, and you've seen it: everyone off, out into the crowd
  run(p, e, 'idle', 0.2);
  assert.equal(rideFrame(e, 'idle', clock).frame, 'loaded', 'stopped, letting them off');
  run(p, e, 'idle', 5);
  assert.equal(e.load.riders, 0);
  assert.equal(CROWDS.get(p.key).guests.length, n + 4);
  assert.equal(rideFrame(e, 'idle', clock).frame, 'idle');
  // news for you: riders aboard, waiting on you
  run(p, e, 'done', 60);
  assert.equal(e.load.riders, 4);
  assert.equal(rideFrame(e, 'done', clock).frame, 'loaded');
});

test('park crowd: a turn that ends with news keeps its riders aboard till it\'s read, then lets them off', () => {
  const { p, e } = setup();
  run(p, e, 'tool', 30);
  assert.equal(e.load.riders, 4);
  const n = CROWDS.get(p.key).guests.length;
  run(p, e, 'done', 30);
  assert.equal(e.load.riders, 4, 'still aboard');
  assert.equal(e.load.out, 0);
  assert.equal(CROWDS.get(p.key).guests.length, n, 'nobody off, nobody more on');
  assert.equal(rideFrame(e, 'done', clock).frame, 'loaded');
  run(p, e, 'idle', 5); // read
  assert.equal(e.load.riders, 0);
  assert.equal(CROWDS.get(p.key).guests.length, n + 4);
});

test('park crowd: an asleep ride takes no riders, and guests never stand on a ride, its arcade or the kiosk', () => {
  const { p, e } = setup();
  run(p, e, 'asleep', 10);
  assert.equal(e.load.riders, 0);
  assert.equal(e.load.calling, false);
  const A = areaOf(p);
  let bad = 0;
  run(p, e, 'tool', 20, (c) => {
    for (const g of c.guests) if (A.blocks.some((b) => g.x > b[0] + 0.01 && g.x < b[2] - 0.01 && g.y > b[1] + 0.01 && g.y < b[3] - 0.01)) bad++;
  });
  run(p, e, 'idle', 60);
  assert.equal(bad, 0);
  assert.ok(CROWDS.get(p.key).guests.length <= 60);
});

test('park stalls: each shows what its turn mostly did, food when it used no tools, the newest from what it is using', () => {
  const { e } = setup();
  S.meta.stall = {
    kind: 'stall', stages: 4, frames: [], index: {},
    kinds: ['icecream', 'hotdog', 'drinks', 'workshop', 'games', 'books'],
    by_tool: { edit: 'workshop', shell: 'games', read: 'books', web: 'balloons' }, food: ['icecream', 'hotdog', 'drinks'],
  };
  const now = Date.now();
  // (its ride's from before today, so each of today's four prompts is a stall) a read, an edit, a turn that only
  // talked, and one whose kind isn't drawn
  tick(e, 0, { prompts: [now - 4e5, now - 3e5, now - 2e5, now - 1e5], tools: ['read', 'edit', null, 'web'], vs: 'idle' });
  const kinds = buildings(e, 'idle').stalls.map((x) => x.kind);
  assert.deepEqual(kinds.slice(0, 2), ['books', 'workshop']);
  assert.ok(['icecream', 'hotdog', 'drinks'].includes(kinds[2]), 'no tools: food');
  assert.ok(['icecream', 'hotdog', 'drinks'].includes(kinds[3]), 'balloons not drawn: food');
  // the same every time
  assert.deepEqual(buildings(e, 'idle').stalls.map((x) => x.kind), kinds);
  // a new prompt the server hasn't read yet: its stall goes by the tools the chat is using now
  e.a.lastPrompt = 'run the tests';
  e.a.tool = { name: 'Bash', cat: 'shell', since: 1 };
  tick(e, 0, { vs: 'tool' });
  e.a.tool = { name: 'Bash', cat: 'shell', since: 2 };
  tick(e, 0, { vs: 'tool' });
  const after = buildings(e, 'idle').stalls;
  assert.equal(after[after.length - 1].kind, 'games');
});

test('park arcade: a long chat earns bunting, then lights, then turrets, then an arch, though the ring holds eleven', () => {
  const { e } = setup();
  const now = Date.now();
  const at = (n) => Array.from({ length: n }, (_, k) => now - (n - k) * 60e3);
  tick(e, 0, { prompts: at(5), tools: [], vs: 'idle' });
  assert.deepEqual(earned(buildings(e, 'idle').built), { flags: false, lights: false, towers: false, arch: false });
  tick(e, 0, { prompts: at(30), tools: [], vs: 'idle' });
  const b = buildings(e, 'idle');
  assert.equal(b.stalls.length, 11);
  assert.equal(b.built, 30);
  assert.deepEqual(earned(b.built), { flags: true, lights: true, towers: true, arch: true });
  assert.deepEqual(earned(11), { flags: true, lights: true, towers: false, arch: false });
});

test('park arcade: looking at a chat fades what stands in front of its ride (its right-side bays, its arch), not the rest', () => {
  const { e } = setup();
  const now = Date.now();
  tick(e, 0, { prompts: Array.from({ length: 30 }, (_, k) => now - (30 - k) * 60e3), tools: [], vs: 'idle' });
  e.a.vs = 'idle';
  const [cx, cy] = [e.gx + 0.5, e.gy - 1.1]; // (the ride's middle)
  const depths = buildings(e, 'idle').stalls.map((st) => [st.at, cx + st.at[0] + cy + st.at[1]]);
  const front = depths.filter(([at]) => at[0] === 2 && at[1] > -2); // (down its right side: lower right on screen)
  assert.equal(front.length, 3);
  // not looked at: everything whole
  for (const [, d] of depths) assert.equal(seeThrough(e, d), 1);
  // looked at, for a sixth of a second: the right side's bays and the arch faded right back; the left and back as they were
  for (let s = 0; s < 0.2; s += 0.05) tick(e, 0.05, { vs: 'idle', looked: true });
  assert.equal(e.peek, 1);
  for (const [at, d] of depths) assert.equal(seeThrough(e, d), front.some(([f]) => f === at) ? PEEK : 1, `bay at ${at}`);
  const items = stallsOf(e, '#e0623e');
  assert.ok(items.length > depths.length, 'the arch and turrets are in the list too');
  assert.equal(seeThrough(e, cx + cy + 1.75), PEEK, 'the arch, across its front');
  assert.equal(seeThrough(e, cx + cy - 4.1), 1, 'the turrets, behind its back corners');
  // and looked away: back to whole, as quickly
  for (let s = 0; s < 0.2; s += 0.05) tick(e, 0.05, { vs: 'idle', looked: false });
  assert.equal(e.peek, 0);
});

test('park portrait: drawn 0 wide or 0 high (the console squeezed out by a chat across the window), it returns', () => {
  // a canvas that takes every call and draws nothing, and gives up past what any portrait draws: a loop that never
  // ends fails here rather than hanging the run (and, in the page, the tab)
  let calls = 0;
  const ctx = new Proxy({}, {
    get: (o, k) => (k in o ? o[k] : () => {
      if (++calls > 100000) throw new Error('portrait drew without end');
      return { addColorStop() {} };
    }),
    set: (o, k, v) => ((o[k] = v), true),
  });
  for (const [w, h] of [[0, 0], [0, 120], [300, 0], [1, 1], [298, 244]]) {
    for (const close of [false, true]) {
      calls = 0;
      park.drawPortrait(ctx, w, h, { t: 3, agent: null, close });
      assert.ok(calls < 100000, `${w} x ${h}${close ? ', close' : ''}`);
    }
  }
});

test('park backdrop: its sky and rim drawn the same at any time, kept per laying of the ground (world.js draw)', () => {
  // a canvas that writes down everything drawn on it
  const drawn = () => {
    const log = [];
    const ctx = new Proxy({}, {
      get: (o, k) => (k in o ? o[k] : (...a) => { log.push([k, ...a]); return { addColorStop: (...s) => log.push(['stop', ...s]) }; }),
      set: (o, k, v) => { log.push([`=${String(k)}`, typeof v === 'object' ? '(a gradient)' : v]); o[k] = v; return true; },
    });
    return { ctx, log };
  };
  const right = [{ x: 3, y: -2 }, { x: 4, y: 0 }];
  const left = [{ x: -1, y: 5 }];
  const at = (t) => {
    const { ctx, log } = drawn();
    park.drawSky(ctx, 1709, 2156, t, {});
    park.drawEdges(ctx, right, left, t);
    return log;
  };
  // kept as one picture while the camera's still, so nothing in it may go by the clock: a sky or rim that moves
  // needs backdropKey gone (or to say the time), or it would stand frozen
  assert.ok(at(0).length > 0);
  assert.deepEqual(at(0), at(1234.5));
  // and drawn again when the ground is laid again (a ride put down, an area come or gone): each laying its own key
  assert.ok(park.backdropKey({ groundGen: 1 }));
  assert.notEqual(park.backdropKey({ groundGen: 1 }), park.backdropKey({ groundGen: 2 }));
  assert.equal(park.backdropKey({ groundGen: 2 }), park.backdropKey({ groundGen: 2 }));
});
