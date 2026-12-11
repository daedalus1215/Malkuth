import test from 'node:test';
import assert from 'node:assert/strict';
import { seat, regulars, clearSeats, WALK_MS, FRESH_MS, FILL } from '../public/themes/city/js/cafe.js';
import { post, rowsOf, listed, drawBoard, ROWS, READ_ZOOM } from '../public/themes/city/js/board.js';
import { ITEMS, adoptItems, syncItems, placeItem, removeItem, hear, setWall, drawItem } from '../public/themes/city/js/build.js';
import { setTickets } from '../public/tickets.js';
import { HARNESS, STATE } from '../public/themes/city/js/palette.js';

// (the cafés' regulars and the stations' departures boards, tested where they are)
const T0 = Date.parse('2026-11-27T12:00:00');
const busy = (id, harness = 'claude') => ({ id, busy: true, harness });
const idle = (id, harness = 'claude') => ({ id, busy: false, harness });
const at = (cafe, now) => regulars(cafe, now).map((r) => `${r.agent}@${r.seat}`);
const OLD = { id: 'c1', built: T0 - 864e5 }; // (a café built yesterday)

test('city café: an agent at work has a seat, up to six a café: one at each table, their second chairs, then the window', () => {
  clearSeats();
  const agents = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((id) => busy(id));
  seat(agents, [OLD], T0);
  assert.deepEqual(FILL, [0, 2, 1, 3, 4, 5]);
  assert.deepEqual(at('c1', T0), ['a@0', 'c@1', 'b@2', 'd@3', 'e@4', 'f@5']);
  assert.ok(regulars('c1', T0).every((r) => r.k === 1 && !r.leaving), 'at work when the page opened: sat there already');
  assert.equal(at('c1', T0).length, 6, 'the seventh waits');
});

test('city café: one starting work walks in and sits down; one stopping gets up and goes, and its seat is the next one\'s', () => {
  clearSeats();
  seat([idle('a'), idle('b')], [OLD], T0);
  assert.deepEqual(at('c1', T0), [], 'no one at work: no one there');
  seat([busy('a'), idle('b')], [OLD], T0 + 100);
  assert.deepEqual(regulars('c1', T0 + 100).map((r) => [r.agent, r.k]), [['a', 0]], 'just started: at the kerb');
  assert.equal(regulars('c1', T0 + 100 + WALK_MS / 2)[0].k, 0.5, 'on the way in');
  assert.equal(regulars('c1', T0 + 100 + WALK_MS)[0].k, 1, 'sat down');
  seat([idle('a'), idle('b')], [OLD], T0 + 5000);
  const going = regulars('c1', T0 + 5000 + WALK_MS / 4)[0];
  assert.ok(going.leaving && going.k === 0.75, 'stopped: up and on the way out');
  seat([idle('a'), busy('b')], [OLD], T0 + 5000 + WALK_MS / 4);
  assert.deepEqual(at('c1', T0 + 5000 + WALK_MS / 4), ['a@0', 'b@2'], 'the next takes the next seat while it goes');
  seat([idle('a'), busy('b')], [OLD], T0 + 5000 + WALK_MS);
  assert.deepEqual(at('c1', T0 + 5000 + WALK_MS), ['b@2'], 'gone');
});

test('city café: back at work on its way out, it sits back down from where it got to; its colour is its harness\'s', () => {
  clearSeats();
  seat([idle('a', 'omp')], [OLD], T0);
  seat([busy('a', 'omp')], [OLD], T0);
  seat([idle('a', 'omp')], [OLD], T0 + 3000);
  const t = T0 + 3000 + WALK_MS * 0.3;
  assert.equal(regulars('c1', t)[0].k, 0.7);
  seat([busy('a', 'omp')], [OLD], t);
  const r = regulars('c1', t)[0];
  assert.ok(!r.leaving && Math.abs(r.k - 0.7) < 1e-9, 'turned round where it was');
  assert.equal(regulars('c1', t + WALK_MS * 0.3).at(0).k, 1);
  assert.equal(r.harness, 'omp');
});

test('city café: two cafés share them out, most seats free first; one taken down, its regulars go to the other', () => {
  clearSeats();
  const cafes = [{ id: 'c1', built: OLD.built }, { id: 'c2', built: OLD.built }];
  seat(['a', 'b', 'c'].map((id) => busy(id)), cafes, T0);
  assert.deepEqual([at('c1', T0), at('c2', T0)], [['a@0', 'c@2'], ['b@0']]);
  seat(['a', 'b', 'c'].map((id) => busy(id)), [cafes[1]], T0 + 50);
  assert.deepEqual(at('c2', T0 + 50), ['b@0', 'c@1', 'a@2']);
  assert.equal(regulars('c2', T0 + 50).find((r) => r.agent === 'a').k, 0, 'and walk there');
});

test('city café: a café just built fills as you watch; one the page has just opened on is full already', () => {
  clearSeats();
  seat([busy('a')], [], T0);
  seat([busy('a')], [{ id: 'new', built: T0 + 900 }], T0 + 1000);
  assert.equal(regulars('new', T0 + 1000)[0].k, 0, 'built a moment ago: it walks in');
  clearSeats();
  seat([busy('a')], [], T0);
  seat([busy('a')], [{ id: 'old', built: T0 - FRESH_MS - 1 }], T0 + 1000);
  assert.equal(regulars('old', T0 + 1000)[0].k, 1, 'built a while ago, just loaded: sat there');
});

test('city café: the world\'s agents at work sit at the cafés you\'ve built, and are drawn there in their harness\'s colours', () => {
  clearSeats();
  setWall(() => T0);
  adoptItems({}, { park: { opened: '2026-11-20' } });
  setTickets({ prompts: 0, tools: 1000 });
  syncItems(() => {});
  const world = (states) => ({ cam: { z: 1 }, ents: new Map(Object.entries(states).map(([id, [vs, harness]], i) => [id, { id, station: i, a: { vs, harness, title: id } }])) });
  const cafe = placeItem({ kind: 'cafe' }, [20, 20]);
  setWall(() => T0 + FRESH_MS + 1);
  hear(world({ a: ['tool', 'omp'], b: ['idle', 'pi'], c: ['thinking', 'hermes'] }));
  assert.deepEqual(at(cafe, T0 + FRESH_MS + 1), ['a@0', 'c@2']);
  const fills = new Set();
  const ctx = new Proxy({}, { get: (o, k) => (k in o ? o[k] : () => ({ addColorStop() {} })), set: (o, k, v) => { if (k === 'fillStyle') fills.add(v); o[k] = v; return true; } });
  drawItem(ctx, 'cafe', ITEMS.get(cafe).at, 0, { id: cafe, side: 0 });
  assert.ok(fills.has(HARNESS.omp.body) && fills.has(HARNESS.hermes.body), 'omp\'s and Hermes\'s colours');
  assert.ok(!fills.has(HARNESS.pi.body), 'pi\'s idle: not there');
  removeItem(cafe);
  hear(world({ a: ['tool', 'omp'] }));
  assert.deepEqual(at(cafe, T0 + FRESH_MS + 1), [], 'taken down: gone with it');
  assert.equal(ITEMS.size, 0);
});

// ---------- the departures board ----------

const agent = (id, vs, name = id) => ({ id, name, vs });

test('city station: the board lists those that need you first, then those at work, then the rest; "+N more" past four', () => {
  post([agent('1', 'idle', 'zeta'), agent('2', 'tool', 'beta'), agent('3', 'blocked', 'omega'), agent('4', 'thinking', 'alpha'),
    agent('5', 'done', 'gamma'), agent('6', 'asleep', 'delta'), agent('7', 'error', 'eps')]);
  assert.deepEqual(listed().map((a) => a.name), ['omega', 'alpha', 'beta', 'gamma', 'eps', 'zeta', 'delta']);
  assert.equal(ROWS, 4);
  const { rows, more } = rowsOf();
  assert.deepEqual([rows.map((a) => a.name), more], [['omega', 'alpha', 'beta'], 4]);
  post([agent('1', 'tool'), agent('2', 'tool'), agent('3', 'tool'), agent('4', 'tool')]);
  assert.deepEqual([rowsOf().rows.length, rowsOf().more], [4, 0], 'four fit: no "+N more"');
  post([]);
  assert.deepEqual(rowsOf(), { rows: [], more: 0 });
});

test('city station: each row a bar in its state\'s colour; its name and state drawn only zoomed in enough to read them', () => {
  const draw = (zoom) => {
    const out = { fills: [], texts: [] };
    const ctx = new Proxy({}, {
      get: (o, k) => (k in o ? o[k] : k === 'measureText' ? (s) => ({ width: s.length * 2 }) : k === 'fillText' ? (s) => out.texts.push(s) : () => {}),
      set: (o, k, v) => { if (k === 'fillStyle') out.fills.push(v); o[k] = v; return true; },
    });
    post([agent('1', 'blocked', 'malkuth'), agent('2', 'tool', 'a rather long name for a row'), agent('3', 'idle', 'c'),
      agent('4', 'done', 'd'), agent('5', 'asleep', 'e')], zoom);
    drawBoard(ctx, 0, 0, 48, 17, 0.5);
    return out;
  };
  const far = draw(1);
  assert.deepEqual(far.texts, [], 'too far out to read');
  for (const vs of ['blocked', 'tool', 'done']) assert.ok(far.fills.includes(STATE[vs].color), `${vs}'s bar`);
  assert.ok(!far.fills.includes(STATE.idle.color), "idle's past the fourth row: in the +2");
  const near = draw(READ_ZOOM);
  assert.ok(near.texts.includes('malkuth') && near.texts.includes('Needs you') && near.texts.includes('Working'));
  assert.ok(near.texts.some((s) => s.startsWith('a rather') && s.endsWith('…')), 'a long name cut to fit');
  assert.ok(near.texts.includes('+2 more'));
});
