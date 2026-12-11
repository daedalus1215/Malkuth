// The park's own scenery and rides (PARK.md: Your park): where they can go, and the tickets they cost.
import test from 'node:test';
import assert from 'node:assert/strict';
import park from '../public/themes/park.js';
import { stepCrowd } from '../public/themes/park/js/carry.js';
import { CROWDS, itemGoal } from '../public/themes/park/js/crowd.js';
import { celebrate, SHOWS } from '../public/themes/park/js/fireworks.js';
import { ITEMS, placeItem, removeItem, tickets, setTickets, adoptItems, syncItems, itemInfo } from '../public/themes/park/js/items.js';
import { stationAt, placeSite, syncRides, siteAt } from '../public/themes/park/js/placement.js';
import { snapStation, railway, railFor, railPoint, trainAt, onLine, sideOfSpot, trainCars } from '../public/themes/park/js/railway.js';
import { ENTS } from '../public/themes/park/js/rides.js';
import { S } from '../public/themes/park/js/sprites.js';
import { tick } from '../public/themes/park/js/tick.js';
import { TRAVEL, stepTravel, visitRoute } from '../public/themes/park/js/visitors.js';
import { setClock, setWall, setBounds } from './park-setup.js';
import { staircase } from '../public/draw.js';

const HOUR = 3600e3;

// a park of grass with a path down x = 0 and one area (its kiosk at 1..4 x 1..5, a chat's ride with its middle at 20, 20)
function setup({ earned = 0 } = {}) {
  S.meta = { carousel: { kind: 'ride', fps: 8, run: 2, frames: ['idle'], index: { idle: 0 } } };
  S.state = 'ready';
  adoptItems({ opened: '2026-11-21', items: {} });
  setWall(1e12); // (the time of day stands still: nothing built takes anything in unless a test moves it on)
  setTickets({ prompts: 0, tools: earned }); // (a ticket a tool call: earned is tickets)
  const sent = [];
  syncItems((patch) => sent.push(patch));
  const ride = { gx: 20 - 0.5, gy: 20 + 1.1, station: 0 };
  const plots = new Map([['/a', { ox: 0, oy: 0, ents: [ride] }]]);
  const ground = (x, y) => (x < -40 || x > 40 || y < -40 || y > 40 ? null : x === 0 ? 'path' : 'grass');
  return { ctx: { plots, ground }, sent };
}
const at = (ctx, item, x, y) => siteAt(null, [x, y], { ...ctx, item });

test('park items: only on the grass, clear of the kiosk, a chat\'s ride, and each other', () => {
  const { ctx } = setup({ earned: 1000 });
  assert.equal(at(ctx, { kind: 'bench' }, 10.5, 10.5).ok, true);
  assert.match(at(ctx, { kind: 'bench' }, 0.5, 10.5).why, /grass/);
  assert.match(at(ctx, { kind: 'bench' }, 2.5, 2.5).why, /kiosk/);
  assert.match(at(ctx, { kind: 'bench' }, 20.5, 20.5).why, /chat's ride/);
  assert.match(at(ctx, { kind: 'bench' }, 99, 99).why, /edge/);
  placeItem({ kind: 'bench' }, [10, 10]);
  assert.match(at(ctx, { kind: 'bench' }, 10.5, 10.5).why, /bench/);
  // a ride of yours takes its hedge's ring as well
  placeItem({ kind: 'carousel' }, [30, 10]);
  assert.match(at(ctx, { kind: 'bench' }, 29.5, 9.5).why, /carousel/);
});

test('park items: a chat\'s ride, put down, keeps clear of what you\'ve built', () => {
  const { ctx } = setup();
  placeItem({ kind: 'fountain' }, [10, 10]);
  const r = siteAt({ a: { key: 'x' } }, [11.5, 11.5], ctx);
  assert.equal(r.ok, false);
  assert.match(r.why, /fountain/);
});

test('park items: tickets are the start and what\'s earned, less what stands; taking one down gives them back', () => {
  const { ctx, sent } = setup({ earned: 50 });
  assert.equal(tickets().have, 150);
  const id = placeItem({ kind: 'fountain' }, [10, 10]);
  assert.equal(tickets().have, 90);
  assert.equal(placeItem({ kind: 'carousel' }, [20, 30]), null, "a ride's 300: not enough");
  assert.match(at(ctx, { kind: 'carousel' }, 25, 30).why, /costs 300/);
  assert.equal(placeItem({ kind: 'nonsense' }, [5, 5]), null, 'only what the park has');
  assert.ok(removeItem(id));
  assert.equal(tickets().have, 150);
  assert.deepEqual(sent.at(-1), { park: { items: { [id]: null } } }, 'taking it down goes to the server');
  assert.equal(ITEMS.size, 0);
});

test('park items: moving one costs nothing and keeps its id', () => {
  const { ctx } = setup();
  const id = placeItem({ kind: 'bench' }, [10, 10]);
  const have = tickets().have;
  assert.equal(at(ctx, { id }, 12.5, 12.5).ok, true);
  assert.equal(placeItem({ id }, [12, 12]), id);
  assert.deepEqual(ITEMS.get(id).at, [12, 12]);
  assert.equal(tickets().have, have);
  assert.equal(at(ctx, { id }, 12.5, 12.5).ok, true, 'its own spot is free to it');
});

test('park items: guests come to sit on your bench and look at your fountain', () => {
  setup();
  S.meta = { carousel: { kind: 'ride', fps: 8, run: 2, capacity: 4, entrance: [-0.6, 1.75], exit: [0.7, 1.75], board_secs: 2, frames: ['idle'], index: { idle: 0 } },
    stall: { kind: 'stall', stages: 4, kinds: ['icecream'], frames: [], index: {} } };
  CROWDS.clear();
  ENTS.clear();
  const p = { key: '/tmp/park-items-crowd', ox: 4, oy: 4, ents: [] };
  const e = { id: 'a', gx: 11, gy: 7.6, seed: 0, a: { key: 'a', startedAt: 1, vs: 'idle' }, prompts: [] };
  p.ents.push(e);
  e.plot = p;
  ENTS.set('a', e);
  adoptItems({ opened: '2026-11-21', items: { 'item:b': { kind: 'bench', at: [6, 13] }, 'item:f': { kind: 'fountain', at: [10, 13] } } });
  const near = (g, x, y, r) => Math.hypot(g.x - x, g.y - y) < r;
  let sat = 0;
  let looked = 0;
  for (let t = 0; t < 400; t += 0.05) {
    setClock(t);
    for (const g of stepCrowd(p).guests) {
      if (!g.moving && near(g, 6.5, 14.15, 0.5)) sat++;
      if (!g.moving && near(g, 11, 14, 1.8) && !near(g, 11, 14, 0.85)) looked++;
      assert.ok(!(g.x > 10.2 && g.x < 11.8 && g.y > 13.2 && g.y < 14.8), 'nobody walks through the fountain');
    }
  }
  assert.ok(sat > 0, 'someone sat on the bench');
  assert.ok(looked > 0, 'someone stood round the fountain');
});

test('park items: a chat\'s ride that nobody put anywhere takes the next slot that nothing you built stands on', () => {
  setup();
  const p = { ox: 0, oy: 0 };
  const e = { a: { key: 'nowhere' } };
  const [first, second] = [stationAt(0, e, p).at, stationAt(1, e, p).at];
  // (a station is 1 right and 2.6 down from its ride's top corner: a bench on that ride's ground)
  adoptItems({ opened: '2026-11-21', items: { 'item:b': { kind: 'bench', at: [first[0], first[1] - 2] } } });
  assert.deepEqual(stationAt(0, e, p).at, second, 'the first slot has a bench on it: the ride goes to the next');
});

test('park items: a long turn finished near a fireworks stand sends rockets up; a short one, a stop for you, or no stand, none', () => {
  setup();
  S.meta = { carousel: { kind: 'ride', fps: 8, run: 2, frames: ['idle'], index: { idle: 0 }, ay: 80 }, stall: { kind: 'stall', stages: 4, kinds: ['icecream'], frames: [], index: {} } };
  const ride = () => ({ id: `r${Math.random()}`, gx: 10, gy: 12, a: { key: 'k', startedAt: 1, vs: 'idle' }, prompts: [] });
  const turn = (e, mins, end) => {
    e.prompts = [Date.now() - mins * 60e3];
    tick(e, 0.05, { t: 1, vs: 'thinking' });
    tick(e, 0.05, { t: 2, vs: end });
  };
  SHOWS.length = 0;
  assert.equal(celebrate(ride()), false, 'no stand: no show');
  adoptItems({ opened: '2026-11-21', items: { 'item:fw': { kind: 'fireworks', at: [14, 14] } } });
  turn(ride(), 2, 'done');
  assert.equal(SHOWS.length, 0, 'a two-minute turn: none');
  turn(ride(), 6, 'blocked');
  assert.equal(SHOWS.length, 0, 'stopped to ask you: none');
  turn(ride(), 6, 'done');
  assert.equal(SHOWS.length, 5, 'a six-minute turn, done: five rockets');
  SHOWS.length = 0;
  adoptItems({ opened: '2026-11-21', items: { 'item:fw': { kind: 'fireworks', at: [40, 40] } } });
  turn(ride(), 6, 'done');
  assert.equal(SHOWS.length, 0, 'a stand too far off: none');
});

test('the world\'s paths: the same staircase as they were walked, and one to no square (a fraction, NaN) still ends', () => {
  // the way they were laid before (world.js buildGround, park.js pathTo): walked till it got there (capped here)
  const walked = (gx, gy) => {
    const out = [[0, 0]];
    let [x, y] = [0, 0];
    for (let n = 0; (x !== gx || y !== gy) && n < 1e4; n++) {
      if (Math.abs(gx - x) >= Math.abs(gy - y)) x += Math.sign(gx - x);
      else y += Math.sign(gy - y);
      out.push([x, y]);
    }
    return x === gx && y === gy ? out : null;
  };
  for (let gx = -14; gx <= 14; gx++) for (let gy = -14; gy <= 14; gy++) assert.deepEqual(staircase(gx, gy), walked(gx, gy), `to ${gx},${gy}`);
  // walked, these never got there, and the page never came back
  assert.equal(walked(2.5, 3), null);
  assert.equal(walked(NaN, 3), null);
  assert.deepEqual(staircase(2.5, 3), walked(2, 3), 'a fraction: the square it is in');
  for (const [gx, gy] of [[NaN, 3], [3, NaN], [Infinity, 0], [0, -Infinity], [undefined, 2]]) assert.deepEqual(staircase(gx, gy), [[0, 0]], `to ${gx},${gy}: just the start`);
  // a visitor sent from or to a door that's no place: no way (as with no door), and back at once
  assert.deepEqual(visitRoute([NaN, NaN], [4.5, 4.5], () => 0.5), []);
  assert.deepEqual(visitRoute([4.5, 4.5], [NaN, 2], () => 0.5), []);
  assert.ok(visitRoute([-10.5, 4.5], [4.5, 4.5], () => 0.5).length > 5, 'between two real doors, a way');
});

test('park crowd: guests now and then go to see another area, along the paths, by the fountain, in at its door', () => {
  setup();
  S.meta = { carousel: { kind: 'ride', fps: 8, run: 2, capacity: 4, entrance: [-0.6, 1.75], exit: [0.7, 1.75], board_secs: 2, frames: ['idle'], index: { idle: 0 } },
    stall: { kind: 'stall', stages: 4, kinds: ['icecream'], frames: [], index: {} } };
  CROWDS.clear();
  ENTS.clear();
  TRAVEL.length = 0;
  adoptItems({});
  const area = (key, ox, oy) => {
    const p = { key, ox, oy, ents: [] };
    const e = { id: key, gx: ox + 7, gy: oy + 3.6, seed: 0, a: { key, startedAt: 1, vs: 'idle' }, prompts: [] };
    p.ents.push(e);
    e.plot = p;
    ENTS.set(key, e);
    return p;
  };
  const a = area('/a', 4, 4);
  const b = area('/b', -20, 4);
  // the world's paths (world.js buildGround: a staircase from the square's middle to each area's nearest corner), the
  // square, and each area's door: where a visitor may be
  const path = new Set();
  for (const [gx, gy] of [[4, 4], [-11, 4]]) {
    let [x, y] = [0, 0];
    while (x !== gx || y !== gy) {
      path.add(`${x},${y}`);
      if (Math.abs(gx - x) >= Math.abs(gy - y)) x += Math.sign(gx - x);
      else y += Math.sign(gy - y);
    }
    path.add(`${gx},${gy}`);
  }
  const onWay = (v) => path.has(`${Math.floor(v.x)},${Math.floor(v.y)}`) || (v.x > -2.2 && v.x < 3.2 && v.y > -2.2 && v.y < 3.2)
    || [...path].some((k) => { const [x, y] = k.split(',').map(Number); return Math.hypot(v.x - x - 0.5, v.y - y - 0.5) < 0.95; });
  let travelled = 0;
  let arrived = 0;
  let looked = 0;
  for (let t = 0; t < 900; t += 0.05) {
    setClock(t);
    stepCrowd(a);
    const cb = stepCrowd(b);
    stepTravel();
    travelled = Math.max(travelled, TRAVEL.length);
    arrived = Math.max(arrived, cb.guests.filter((g) => g.visitor).length);
    for (const v of TRAVEL) {
      const far = Math.hypot(v.x - 4.5, v.y - 4.5) > 1.2 && Math.hypot(v.x + 10.5, v.y - 4.5) > 1.2; // (off its doorstep)
      if (far) assert.ok(onWay(v), `a visitor on the paths, not over the grass (${v.x.toFixed(2)}, ${v.y.toFixed(2)})`);
      if (t < v.until && Math.abs(Math.hypot(v.x - 0.5, v.y - 0.5) - 1.45) < 0.35) looked++;
    }
  }
  assert.ok(travelled > 0, 'someone was on the way between the areas');
  assert.ok(arrived > 0, 'and came in at the other');
  assert.ok(looked > 0, 'stopping at the fountain on the way');
});

test('park slots: past an area\'s eight, rides go round its outside, away from the square, clear of the next area', () => {
  setup();
  // an area east of the square (as the world's first slot puts it: 25 tiles a cell, less 4), and ten chats in it
  const p = { key: '/busy', ox: 15, oy: -4, ents: [] };
  const plots = new Map([[p.key, p]]);
  const e = { a: { key: 'nowhere' } };
  const corner = (i, ps = plots) => { const [x, y] = stationAt(i, e, p, ps).at; return [x - 1, y - 2.6]; }; // (a ride's top corner)
  const box = ([x, y]) => [x - 2, y - 2, x + 5, y + 5]; // (and the ground it, its arcade and the grass round it take)
  const overlap = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
  const all = Array.from({ length: 10 }, (_, i) => corner(i));
  for (const [x, y] of all.slice(0, 8)) assert.ok(x >= 0 && x + 3 <= 25 && y >= 0 && y + 3 <= 25, 'the first eight in the area');
  for (const [x, y] of all.slice(8)) {
    assert.ok(x >= 25 || y >= 25, `the ninth and tenth outside it (${x}, ${y})`);
    assert.ok(x >= 0 && y >= 0, 'on its sides away from the square (east and south of it)');
  }
  for (let i = 0; i < all.length; i++) {
    for (let j = i + 1; j < all.length; j++) assert.ok(!overlap(box(all[i]), box(all[j])), `rides ${i} and ${j} apart`);
  }
  // and with another area on its east side, they keep out of that one too
  const next = { key: '/next', ox: 46, oy: -4, ents: [] };
  const two = new Map([[p.key, p], [next.key, next]]);
  for (const i of [8, 9, 10]) {
    const [x, y] = corner(i, two);
    assert.ok(!overlap(box([p.ox + x, p.oy + y]), [next.ox - 1, next.oy - 1, next.ox + 25, next.oy + 25]), `ride ${i} clear of the next area`);
  }
});

test('park slots: building on an empty slot ahead of a chat\'s ride pins the ride where it stands, so it stays', () => {
  setup({ earned: 1000 });
  ENTS.clear();
  const p = { key: '/a', ox: 0, oy: 0, ents: [] };
  // the second chat's ride, in the second slot (the first chat's ended: its slot's empty)
  const e = { id: 'b', a: { key: 'b-pins' }, station: 1 };
  [e.gx, e.gy] = stationAt(1, e, p).at;
  p.ents.push(e);
  ENTS.set(e.id, e);
  const before = stationAt(1, e, p).at;
  const [fx, fy] = stationAt(0, { a: { key: 'nobody' } }, p).at; // (the empty first slot's station)
  assert.ok(placeItem({ kind: 'bench' }, [fx, fy - 2]), 'a bench on the empty first slot');
  assert.deepEqual(stationAt(1, e, p).at, before, 'its ride stays where it was, not on to the next slot');
  ENTS.clear();
});

test('park placing: a chat just launched, with no session yet, has its ride put down, kept under its key once it has one', () => {
  setup();
  const sent = [];
  syncRides((body) => sent.push(body), {}, {});
  sent.length = 0; // (what the tests before pinned, sent as only this page's)
  const p = { key: '/a', ox: 0, oy: 0, ents: [] };
  // (Claude Code has no session till its first prompt: malkuth knows the agent by its harness and pid till then)
  const e = { id: 'claude:4242', a: { key: null }, station: 0 };
  const other = { id: 'claude:4343', a: { key: null }, station: 1 };
  const slot = stationAt(0, e, p).at;
  assert.equal(placeSite(e, [30, 30]), true, 'it can be put down (it was "Can\'t build there")');
  assert.deepEqual(stationAt(0, e, p).at, [31, 32.6], 'its ride stands where it was put');
  assert.notDeepEqual(stationAt(0, e, p).at, slot);
  assert.deepEqual(stationAt(1, other, p).at, stationAt(1, { a: { key: 'nobody' } }, p).at, 'another new chat\'s ride is in its own slot');
  assert.deepEqual(sent, [], 'nothing for the server yet: it keeps rides by session key');
  e.a.key = 'claude:sess-4242'; // (its first prompt: the session's there)
  assert.deepEqual(stationAt(0, e, p).at, [31, 32.6], 'it stays put');
  assert.deepEqual(sent, [{ rides: { 'claude:sess-4242': [30, 30] } }], 'and its spot goes to the server under its key');
  stationAt(0, e, p);
  assert.equal(sent.length, 1, 'once');
});

test('park tickets: what stands costing more than you\'ve had shows none, not less than none, and what\'s owed', () => {
  setup({ earned: 10 });
  // (a bandstand from before, when the day files counted more: 120 standing on 100 + 10)
  adoptItems({ opened: '2026-11-21', items: { 'item:old': { kind: 'bandstand', at: [30, 30] } } });
  const t = tickets();
  assert.equal(t.have, 0);
  assert.equal(t.owed, 10);
  assert.equal(placeItem({ kind: 'bench' }, [12, 12]), null, 'nothing new till it\'s paid off');
  setTickets({ prompts: 0, tools: 40 });
  assert.deepEqual([tickets().have, tickets().owed], [20, 0], 'new work pays it off, then counts');
});

test('park tickets: a prompt earns 5 and each tool call made in answer 1, so a ride is a good day\'s work, not weeks', () => {
  setup();
  setTickets({ prompts: 30, tools: 200 });
  const t = tickets();
  assert.equal(t.earned, 30 * 5 + 200);
  assert.equal(t.have, 100 + 350);
  assert.deepEqual([t.prompts, t.tools, t.perPrompt, t.perTool], [30, 200, 5, 1], 'what it\'s from, for the Build button');
  assert.ok(placeItem({ kind: 'carousel' }, [30, 10]), 'enough for a ride');
  assert.equal(tickets().have, 150);
});

test('park tickets: what you\'ve built takes 1% of its price an hour when new, slowing: its price back in about a week', () => {
  setup({ earned: 300 });
  const t0 = 1e12;
  assert.ok(placeItem({ kind: 'carousel' }, [30, 10])); // (300, on 100 + 300 earned)
  assert.equal(tickets().have, 100);
  assert.equal(tickets().rate, 3, '3 an hour, new');
  setWall(t0 + 10 * HOUR);
  assert.equal(tickets().takings, Math.floor(300 * Math.log1p(0.1)), 'ten hours in: 28');
  assert.equal(tickets().have, 100 + 28);
  setWall(t0 + 7.2 * 24 * HOUR);
  assert.ok(Math.abs(tickets().takings - 300) <= 1, `a week or so: its price back (${tickets().takings})`);
  assert.ok(tickets().rate < 3 / 2.5, 'and taking less an hour');
  setWall(t0 + 27 * 24 * HOUR);
  assert.ok(tickets().takings >= 600 && tickets().takings < 610, `four weeks: twice (${tickets().takings})`);
});

test('park tickets: moving one keeps what it\'s taken in; taking it down keeps it too, and tells the server once', () => {
  const { sent } = setup({ earned: 300 });
  const t0 = 1e12;
  const id = placeItem({ kind: 'carousel' }, [30, 10]);
  assert.equal(ITEMS.get(id).built, t0);
  setWall(t0 + 24 * HOUR);
  placeItem({ id }, [30, 20]);
  assert.equal(ITEMS.get(id).built, t0, 'moved, not new');
  const taken = Math.floor(300 * Math.log1p(0.24));
  assert.equal(itemInfo(id).takings, taken);
  assert.equal(tickets().have, 100 + taken);
  assert.ok(removeItem(id));
  assert.deepEqual(sent.at(-1), { park: { items: { [id]: null }, takings: { [id]: taken } } });
  assert.equal(tickets().have, 100 + 300 + taken, 'its price back, and what it took in kept');
  setWall(t0 + 48 * HOUR);
  assert.equal(tickets().have, 100 + 300 + taken, 'and no more: it\'s gone');
  assert.equal(tickets().rate, 0);
  // the server's word on it: what's been taken down comes back with the park
  adoptItems({ opened: '2026-11-21', items: {}, takings: { [id]: taken, 'item:old': 12 } });
  assert.equal(tickets().takings, taken + 12);
});

test('park tickets: one kept from before build times counts from its last move; one with no time at all, nothing', () => {
  setup();
  adoptItems({ opened: '2026-11-21', items: { 'item:a': { kind: 'fountain', at: [10, 10], rev: 1e12 - 10 * HOUR }, 'item:b': { kind: 'bench', at: [5, 5] } } });
  assert.equal(tickets().takings, Math.floor(60 * Math.log1p(0.1)));
  assert.equal(itemInfo('item:b').takings, 0);
});

test('park tickets: a bare number from the server is prompts alone, and nonsense counts nothing', () => {
  setup();
  setTickets(20);
  assert.deepEqual([tickets().earned, tickets().tools], [100, 0], 'a server from before tool calls counted');
  setTickets({ prompts: -3, tools: Number.NaN });
  assert.equal(tickets().earned, 0);
  setTickets(undefined);
  assert.equal(tickets().earned, 0);
});

test('park items: guests visit the new builds: at the restrooms\' doors, the food court\'s carts, the lake\'s shore, the maze\'s way in', () => {
  setup();
  S.meta = { carousel: { kind: 'ride', fps: 8, run: 2, capacity: 4, entrance: [-0.6, 1.75], exit: [0.7, 1.75], board_secs: 2, frames: ['idle'], index: { idle: 0 } },
    stall: { kind: 'stall', stages: 4, kinds: ['icecream'], frames: [], index: {} } };
  CROWDS.clear();
  ENTS.clear();
  const p = { key: '/tmp/park-items-new', ox: 4, oy: 4, ents: [] };
  const e = { id: 'a', gx: 11, gy: 7.6, seed: 0, a: { key: 'a', startedAt: 1, vs: 'idle' }, prompts: [] };
  p.ents.push(e);
  e.plot = p;
  ENTS.set('a', e);
  adoptItems({ opened: '2026-11-21', items: {
    'item:r': { kind: 'restrooms', at: [5, 13] }, 'item:c': { kind: 'foodcourt', at: [7, 13] },
    'item:l': { kind: 'lake', at: [11, 12] }, 'item:m': { kind: 'maze', at: [15, 12] },
  } });
  const near = (g, x, y, r) => Math.hypot(g.x - x, g.y - y) < r;
  const seen = { restrooms: 0, foodcourt: 0, lake: 0, maze: 0 };
  for (let t = 0; t < 900; t += 0.05) {
    setClock(t);
    for (const g of stepCrowd(p).guests) {
      if (!g.moving && near(g, 5.5, 14.2, 0.45)) seen.restrooms++;
      if (!g.moving && g.x > 7 && g.x < 9 && g.y > 13.5 && g.y < 14.1) seen.foodcourt++;
      if (!g.moving && g.x > 11 && g.x < 14 && g.y > 14.9 && g.y < 15.5) seen.lake++;
      if (!g.moving && near(g, 16.5, 15.15, 0.5)) seen.maze++;
      assert.ok(!(g.x > 11.2 && g.x < 13.8 && g.y > 12.2 && g.y < 14.8), 'nobody walks through the lake');
      assert.ok(!(g.x > 15.2 && g.x < 17.8 && g.y > 12.2 && g.y < 14.8), 'nor through the maze\'s hedges');
    }
  }
  for (const [kind, n] of Object.entries(seen)) assert.ok(n > 0, `someone visited the ${kind}`);
});

test('park items: where the next three send a guest: before the photo stand\'s backdrop, a free blanket, the swan boats\' jetty', () => {
  let seed = 1;
  const c = { rand: () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; } };
  const blankets = new Set();
  for (let i = 0; i < 200; i++) {
    const [[px, py], pl] = itemGoal(c, { kind: 'photobooth', at: [5, 13] });
    assert.ok(px > 5.45 && px < 5.75 && py === 13.45 && pl >= 4 && pl <= 8, `posing: ${px}, ${py}`);
    const [[nx, ny], nl] = itemGoal(c, { kind: 'picnic', at: [7, 13] });
    const on = [[8.42, 14.42], [7.52, 14.36]].findIndex(([bx, by]) => Math.abs(nx - bx) <= 0.1 && Math.abs(ny - by) <= 0.1);
    assert.ok(on >= 0 && nl >= 15 && nl <= 35, `a blanket: ${nx}, ${ny}`);
    blankets.add(on);
    const [[sx, sy]] = itemGoal(c, { kind: 'swanboats', at: [11, 12] });
    assert.ok(sx > 12.3 && sx < 12.7 && sy >= 15.1 && sy <= 15.25, `the jetty: ${sx}, ${sy}`);
  }
  assert.equal(blankets.size, 2, 'both free blankets');
});

test('park items: guests visit the next three: posing at the photo stand, on the picnic\'s free blankets, at the swan boats\' jetty', () => {
  setup();
  S.meta = { carousel: { kind: 'ride', fps: 8, run: 2, capacity: 4, entrance: [-0.6, 1.75], exit: [0.7, 1.75], board_secs: 2, frames: ['idle'], index: { idle: 0 } },
    stall: { kind: 'stall', stages: 4, kinds: ['icecream'], frames: [], index: {} } };
  CROWDS.clear();
  ENTS.clear();
  const p = { key: '/tmp/park-items-next', ox: 4, oy: 4, ents: [] };
  const e = { id: 'a', gx: 11, gy: 7.6, seed: 0, a: { key: 'a', startedAt: 1, vs: 'idle' }, prompts: [] };
  p.ents.push(e);
  e.plot = p;
  ENTS.set('a', e);
  adoptItems({ opened: '2026-11-21', items: {
    'item:p': { kind: 'photobooth', at: [5, 13] }, 'item:n': { kind: 'picnic', at: [7, 13] }, 'item:s': { kind: 'swanboats', at: [11, 12] },
  } });
  const near = (g, x, y, r) => Math.hypot(g.x - x, g.y - y) < r;
  const seen = { photobooth: 0, picnic: 0, swanboats: 0 };
  for (let t = 0; t < 900; t += 0.05) {
    setClock(t);
    for (const g of stepCrowd(p).guests) {
      if (!g.moving && near(g, 5.6, 13.45, 0.3)) seen.photobooth++;
      if (!g.moving && (near(g, 8.42, 14.42, 0.3) || near(g, 7.52, 14.36, 0.3))) seen.picnic++;
      if (!g.moving && g.x > 12.2 && g.x < 12.8 && g.y > 15 && g.y < 15.4) seen.swanboats++;
      assert.ok(!(g.x > 11.2 && g.x < 13.8 && g.y > 12.2 && g.y < 14.8), 'nobody walks through the swan boats\' pool');
    }
  }
  for (const [kind, n] of Object.entries(seen)) assert.ok(n > 0, `someone visited the ${kind}`);
});

// ---------- the railway (PARK.md: The railway) ----------
const MAP = { minX: -30, maxX: 30, minY: -30, maxY: 30 }; // (the made-up chat's ride, at 20, 20, well inside)

/** A park with a station on its front-left side (+y), at x 7..9: its id. */
function withStation({ bounds = MAP } = {}) {
  const ctx = setup({ earned: 1000 });
  setBounds(bounds);
  const r = siteAt(null, [8, 29], { ...ctx.ctx, item: { kind: 'station' } });
  assert.equal(r.ok, true, r.why);
  return { ...ctx, id: placeItem({ kind: 'station' }, r.spot), spot: r.spot };
}

test('railway: a station snaps to the line, inside it, on the side nearest the pointer, clear of the corners; one only', () => {
  const { ctx } = setup({ earned: 1000 });
  setBounds(MAP);
  // the line's sides, two tiles in: x and y from -27.5 to 28.5
  assert.deepEqual(snapStation([8, 29]), { spot: [7, 26], side: 0, lines: { x0: -27.5, x1: 28.5, y0: -27.5, y1: 28.5 }, ok: true });
  assert.deepEqual(snapStation([29, -6]).spot, [26, -7], 'the front right');
  assert.deepEqual(snapStation([8, -29]).spot, [7, -27], 'the back right: its outer edge along y -27.5');
  assert.deepEqual(snapStation([-29, 3]).spot, [-27, 2], 'the back left');
  assert.deepEqual(snapStation([40, 29]).spot, [25, 26], 'kept clear of a corner (its curve starts at 27)');
  for (const at of [[8, 29], [29, -6], [8, -29], [-29, 3]]) assert.equal(sideOfSpot(snapStation(at).spot), snapStation(at).side);
  const r = siteAt(null, [8, 29], { ...ctx, item: { kind: 'station' } });
  const id = placeItem({ kind: 'station' }, r.spot);
  assert.equal(ITEMS.get(id).side, 0, 'it keeps its side');
  assert.match(siteAt(null, [8, -29], { ...ctx, item: { kind: 'station' } }).why, /has its station/);
  assert.equal(siteAt(null, [-29, 3], { ...ctx, item: { id } }).ok, true, 'moving it is fine');
});

test('railway: the line is a loop with rounded corners, its stop with the train along the platform', () => {
  const { spot } = withStation();
  const r = railway();
  assert.ok(Math.abs(r.length - (4 * (56 - 3) + 2 * Math.PI * 1.5)) < 1e-9, `once round: ${r.length}`);
  let prev = railPoint(r, 0);
  for (let s = 0.1; s <= r.length + 0.05; s += 0.1) { // (no jumps, and every point on one of its four strips)
    const p = railPoint(r, s);
    assert.ok(Math.hypot(p.x - prev.x, p.y - prev.y) < 0.11, `smooth at ${s}`);
    assert.ok(onLine(p.x, p.y), `on the line at ${s}`);
    prev = p;
  }
  // the train's middle (between its second and third cars) stops by the station's middle, on its side
  const mid = railPoint(r, r.stop - 1.5 * 1.05);
  assert.ok(Math.abs(mid.x - (spot[0] + 1)) < 1e-9 && mid.y === 28.5, `${mid.x}, ${mid.y}`);
  assert.equal(onLine(0, 0), false, 'the park inside is no line');
});

test('railway: the train waits at the station, gets up to speed, goes once round and stops there again', () => {
  withStation();
  const r = railway();
  const run = r.length / 2 + 2;
  const P = run + 8;
  const t0 = 1000 * P;
  assert.deepEqual(trainAt(r, t0 + 3), { s: r.stop, moving: false, trip: 1000, since: null });
  let s = r.stop;
  let gone = 0;
  for (let t = t0 + 8; t < t0 + P; t += 0.05) {
    const a = trainAt(r, t);
    const step = ((a.s - s) % r.length + r.length) % r.length;
    assert.ok(step <= 2 * 0.05 + 1e-9, `never faster than its speed: ${step} at ${t - t0}`);
    gone += step;
    s = a.s;
  }
  assert.ok(Math.abs(gone - r.length) < 0.01, `once round: ${gone}`); // (to the last step before it stops)
  assert.ok(Math.abs(trainAt(r, t0 + P - 1e-6).s - r.stop) < 1e-6, 'back at the stop');
});

test('railway: its side stays by the station as the map grows; the rest follow the edges', () => {
  const { spot } = withStation();
  setBounds({ ...MAP, maxX: 36, maxY: 34 });
  const r = railway();
  assert.equal(r.y1, 28.5, 'past the station still');
  assert.equal(r.x1, 34.5, 'the other sides out to the new edge');
  assert.equal(r.stop, railFor(r, 0, spot).stop, 'and its stop by it');
});

test('railway: nothing of yours goes on the line, nor a chat\'s ride; a station whose line something\'s in the way of can\'t go', () => {
  const { ctx } = withStation();
  assert.match(siteAt(null, [-5.5, 28.5], { ...ctx, item: { kind: 'bench' } }).why, /railway/);
  assert.equal(siteAt(null, [-5.5, 27.5], { ...ctx, item: { kind: 'bench' } }).ok, true, 'beside it is fine');
  assert.match(siteAt({ a: { key: 'x' } }, [-10, 28], ctx).why, /railway/);
  // a bench on where another side's line would go stops the station going there
  const { ctx: c2 } = setup({ earned: 1000 });
  setBounds(MAP);
  placeItem({ kind: 'bench' }, [-6, -28]);
  assert.match(siteAt(null, [8, -29], { ...c2, item: { kind: 'station' } }).why, /bench is in the way of the line/);
});

test('railway: the train is four cars, the engine first, each facing the way the line runs; it whistles only as it leaves', () => {
  withStation();
  S.meta = { ...S.meta, train: { kind: 'scenery', frames: [], index: {} } };
  const r = railway();
  const P = r.length / 2 + 2 + 8;
  park.cues();
  setWall(1000 * P * 1000 + 3000); // (waiting at the station, on the front left: running -x)
  const cars = trainCars();
  assert.equal(cars.length, 4);
  assert.equal(park.cues().length, 0, 'no whistle waiting');
  setWall((1000 * P + 8.5) * 1000);
  trainCars();
  assert.deepEqual(park.cues().map((c) => c.kind), ['train-whistle'], 'a whistle as it goes');
  trainCars();
  assert.equal(park.cues().length, 0, 'once');
  setWall((1000 * P + 30) * 1000);
  trainCars();
  assert.equal(park.cues().length, 0, 'not mid-trip');
});
