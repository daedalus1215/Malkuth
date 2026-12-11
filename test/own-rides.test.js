// A ride of yours (PARK.md: Your park): on its timetable, or Run it now, it calls the guests about it to queue at its
// hedge's gate and board, runs, and lets them off into the crowd again.
import test from 'node:test';
import assert from 'node:assert/strict';
import park from '../public/themes/park.js';
import { stepCrowd } from '../public/themes/park/js/carry.js';
import { CROWDS, queueSpot } from '../public/themes/park/js/crowd.js';
import { adoptItems, itemInfo, setTickets, OWN, ownRideFrame, OWN_PERIOD, OWN_RUN, OWN_WAIT } from '../public/themes/park/js/items.js';
import { ENTS } from '../public/themes/park/js/rides.js';
import { S } from '../public/themes/park/js/sprites.js';
import { setClock, setWall } from './park-setup.js';
import { hash } from '../public/draw.js';


const META = {
  carousel: { kind: 'ride', fps: 8, run: 2, capacity: 4, entrance: [-0.6, 1.75], exit: [0.7, 1.75], board_secs: 2, frames: ['idle'], index: { idle: 0 } },
  swing: { kind: 'ride', fps: 8, run: 16, capacity: 6, board_secs: 3, frames: ['idle'], index: { idle: 0 } },
  stall: { kind: 'stall', stages: 4, kinds: ['icecream'], frames: [], index: {} },
};
// one area with a chat's ride (idle: it takes nobody), and a swing ride of yours beside it, its hedge round 9..14 x 13..18
function setup(wall) {
  S.meta = META;
  S.state = 'ready';
  setTickets({ prompts: 0, tools: 1000 });
  setWall(wall);
  CROWDS.clear();
  ENTS.clear();
  OWN.clear();
  park.showItems(true);
  const p = { key: '/tmp/own-rides', ox: 4, oy: 4, ents: [] };
  const e = { id: 'a', gx: 11, gy: 7.6, seed: 0, a: { key: 'a', startedAt: 1, vs: 'idle' }, prompts: [] };
  p.ents.push(e);
  e.plot = p;
  ENTS.set('a', e);
  adoptItems({ opened: '2026-11-21', items: { 'item:s': { kind: 'swing', at: [10, 14] } } });
  return p;
}
/** A wall clock that puts the swing ride `ph` seconds into its period. */
const wallAt = (ph) => { const off = (OWN_PERIOD - (hash('item:s') % OWN_PERIOD)) % OWN_PERIOD; return (1e9 * OWN_PERIOD + off + ph) * 1000; };

test("your ride: Run it now calls the crowd to its gate's queue, boards them, runs, and lets them off", () => {
  const p = setup(wallAt(100)); // (well clear of its time: waiting)
  let t = 0;
  const step = (secs) => { for (const end = t + secs; t < end; t += 0.05) { setClock(t); stepCrowd(p); } };
  step(1);
  const o = OWN.get('item:s');
  assert.equal(o.load.phase, 'wait');
  assert.equal(itemInfo('item:s').going, 'wait');
  assert.equal(ownRideFrame('item:s', 'swing', t), 'idle', 'empty, waiting for its time');
  const before = CROWDS.get(p.key).guests.filter((g) => !g.gone).length;

  assert.equal(park.runItem('item:s'), true);
  assert.equal(o.load.phase, 'board');
  assert.equal(itemInfo('item:s').going, 'board');
  assert.equal(park.runItem('item:s'), false, 'going already');
  // they come to its queue, outside the hedge by the gap at the middle of its front, and stand there in line
  const [hx, hy] = queueSpot(o, 0);
  assert.ok(Math.abs(hx - 11.25) < 1e-9 && Math.abs(hy - 17.9) < 1e-9, `head of the queue at ${hx}, ${hy}`);
  let queued = 0;
  let inHedge = 0;
  for (let i = 0; i < 400 && o.load.phase === 'board'; i++) {
    step(0.05);
    const c = CROWDS.get(p.key);
    queued = Math.max(queued, c.guests.filter((g) => !g.gone && g.mode === 'queue' && g.ride === 'own:item:s').length);
    inHedge += c.guests.filter((g) => !g.gone && g.x > 9.5 && g.x < 13.5 && g.y > 13.5 && g.y < 17.5).length;
  }
  assert.ok(queued > 0, 'guests queued for it');
  assert.equal(inHedge, 0, 'nobody walks into its hedge');
  assert.equal(o.load.phase, 'run', 'boarded, it runs');
  assert.ok(o.load.riders > 0 && o.load.riders <= 6);
  assert.match(ownRideFrame('item:s', 'swing', t), /^run\d+$/);
  const riders = o.load.riders;
  // round it goes, then off they get at its exit and set off into the crowd
  step(OWN_RUN - 0.5);
  assert.equal(o.load.phase, 'run');
  const c = CROWDS.get(p.key);
  const was = new Set(c.guests);
  const off = [];
  const spot = () => { for (const g of c.guests) if (!was.has(g)) { was.add(g); off.push([g.x, g.y]); } };
  for (let i = 0; i < 20 && o.load.phase === 'run'; i++) { step(0.05); spot(); }
  assert.equal(o.load.phase, 'off');
  assert.equal(ownRideFrame('item:s', 'swing', t), 'loaded', 'stopped, its riders getting off');
  for (let i = 0; i < 200 && o.load.phase === 'off'; i++) { step(0.05); spot(); }
  assert.equal(o.load.phase, 'wait');
  assert.equal(o.load.riders, 0);
  assert.equal(off.length, riders, 'everyone aboard got off');
  assert.ok(off.every(([x, y]) => Math.abs(x - 11.85) < 0.2 && y > 17.6 && y < 18.2), `out of its exit, past the hedge: ${JSON.stringify(off)}`);
  assert.ok(c.guests.filter((g) => !g.gone).length >= before, 'nobody lost: those who walked in to ride stay on');
});

test('your ride: on its timetable it calls by itself, once a period; a page opened mid-run shows it running, full', () => {
  const p = setup(wallAt(OWN_PERIOD - 2));
  let t = 0;
  const step = (secs) => { for (const end = t + secs; t < end; t += 0.05) { setClock(t); stepCrowd(p); } };
  step(1);
  const o = OWN.get('item:s');
  assert.equal(o.load.phase, 'wait');
  setWall(wallAt(OWN_PERIOD + 0.5)); // (its time comes round)
  step(0.1);
  assert.equal(o.load.phase, 'board');
  step(3 + OWN_WAIT + 1);
  assert.equal(o.load.phase, 'run', 'full, or waited long enough on the rest');
  // a fresh page, 10 s into its run: running, full
  OWN.clear();
  CROWDS.clear();
  setWall(wallAt(10));
  step(0.1);
  assert.equal(OWN.get('item:s').load.phase, 'run');
  assert.equal(OWN.get('item:s').load.riders, 6);
  step(OWN_RUN - 10 + 0.2);
  assert.equal(OWN.get('item:s').load.phase, 'off', 'its run ends when its timetable says');
});

test("your ride: with no crowd about it (no chat's area near) it still runs, filling and emptying as it goes", () => {
  setup(wallAt(100));
  CROWDS.clear();
  setClock(0);
  let out = park.parkItems(0);
  assert.ok(out.length > 0);
  const o = OWN.get('item:s');
  assert.equal(o.load.phase, 'wait');
  assert.equal(park.runItem('item:s'), true);
  assert.equal(o.load.phase, 'run', 'nobody to wait for: full, and off');
  assert.equal(o.load.riders, 6);
  park.parkItems(OWN_RUN + 0.5);
  park.parkItems(OWN_RUN + 0.6);
  assert.equal(o.load.phase, 'wait');
  assert.equal(o.load.riders, 0);
  // taken down: forgotten
  adoptItems({ opened: '2026-11-21', items: {} });
  out = park.parkItems(OWN_RUN + 1);
  assert.equal(OWN.has('item:s'), false);
  assert.equal(park.runItem('item:s'), false);
});

test('your ride: on two areas\' ground, only one crowd boards it', () => {
  const p = setup(wallAt(100));
  const q = { key: '/tmp/own-rides-2', ox: 4, oy: 18, ents: [] };
  const e2 = { id: 'b', gx: 11, gy: 21.6, seed: 0, a: { key: 'b', startedAt: 1, vs: 'idle' }, prompts: [] };
  q.ents.push(e2);
  e2.plot = q;
  ENTS.set('b', e2);
  let t = 0;
  for (; t < 1; t += 0.05) { setClock(t); stepCrowd(p); stepCrowd(q); }
  park.runItem('item:s');
  for (; t < 8; t += 0.05) { setClock(t); stepCrowd(p); stepCrowd(q); }
  const callers = [p, q].filter((x) => CROWDS.get(x.key).guests.some((g) => !g.gone && g.ride === 'own:item:s'));
  assert.ok(callers.length <= 1, `queued from ${callers.length} areas`);
  assert.equal(OWN.get('item:s').crowd, p.key, 'the first to have it keeps it');
});
