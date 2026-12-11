// The park's gate (PARK.md: The gate): by the middle of the map's front-left edge, on its rim, in the wall; an avenue in
// from it (over the railway at a crossing) to the square round what's in the way; nothing built on either; guests in
// through it to the areas, some out through it home, waiting at the crossing while the train goes over.
import test from 'node:test';
import assert from 'node:assert/strict';
import park from '../public/themes/park.js';
import { stepCrowd } from '../public/themes/park/js/carry.js';
import { CROWDS } from '../public/themes/park/js/crowd.js';
import { layGate, gateway, onGate, crossingShut, gateRoute, gateHome, GATE_IN, SHUT_AHEAD } from '../public/themes/park/js/gate.js';
import { adoptItems, setTickets, itemSiteAt } from '../public/themes/park/js/items.js';
import { snapStation, railway, railPoint, trainAt } from '../public/themes/park/js/railway.js';
import { ENTS } from '../public/themes/park/js/rides.js';
import { S } from '../public/themes/park/js/sprites.js';
import { TRAVEL } from '../public/themes/park/js/visitors.js';
import { setClock, setGround, setWall, setBounds, resetGate as reset } from './park-setup.js';


/** The world's squares for map B: the plaza in the middle, each plot's yard ([ox, oy]: 10 x 10), grass the rest. */
function ground(B, plots = []) {
  const m = new Map();
  for (let x = B.minX; x <= B.maxX; x++) for (let y = B.minY; y <= B.maxY; y++) m.set(`${x},${y}`, 'grass');
  for (let x = -2; x <= 2; x++) for (let y = -2; y <= 2; y++) m.set(`${x},${y}`, 'plaza');
  for (const [ox, oy] of plots) for (let x = ox; x < ox + 10; x++) for (let y = oy; y < oy + 10; y++) m.set(`${x},${y}`, 'yard');
  return m;
}
const at = (m) => (x, y) => m.get(`${x},${y}`);
/** How many times a run of squares changes the way it's going. */
function turns(squares) {
  let n = 0;
  for (let i = 2; i < squares.length; i++) {
    const [a, b, c] = [squares[i - 2], squares[i - 1], squares[i]];
    if (Math.sign(b[0] - a[0]) !== Math.sign(c[0] - b[0]) || Math.sign(b[1] - a[1]) !== Math.sign(c[1] - b[1])) n++;
  }
  return n;
}
/** Checks G's run: from the gate, on the rim, a square at a time, into the plaza at its end and not before. */
function checkRun(G, g) {
  const { squares } = G;
  assert.equal(G.at[1], G.edge, 'the gate on the rim');
  assert.deepEqual(squares[0], [G.at[0], G.at[1] - 1], 'it starts just in from the gate');
  for (let i = 1; i < squares.length; i++) {
    const [[x0, y0], [x1, y1]] = [squares[i - 1], squares[i]];
    assert.equal(Math.abs(x1 - x0) + Math.abs(y1 - y0), 1, `a square at a time: ${squares[i - 1]} -> ${squares[i]}`);
  }
  const last = squares[squares.length - 1];
  assert.equal(g(...last), 'plaza', 'it ends on the square');
  assert.ok(squares.slice(0, -1).every(([x, y]) => g(x, y) !== 'plaza'), 'and goes no further onto it');
}

test('gate: by the middle of the front-left edge, on its rim (in the wall); an avenue in from it to the square', () => {
  const B = { minX: -11, maxX: 21, minY: -11, maxY: 21 };
  const m = ground(B);
  const G = layGate(B, at(m), null, () => false);
  assert.deepEqual(G.at, [5, 21], 'the middle of the edge, on the rim');
  assert.equal(G.edge, 21);
  assert.equal(G.cross, null, 'no line: no crossing');
  checkRun(G, at(m));
  for (let k = 1; k <= GATE_IN; k++) assert.deepEqual(G.squares[k - 1], [5, G.at[1] - k], 'straight in from the gate a way');
  assert.equal(turns(G.squares), 1, 'then the fewest turns to the square: one, here');
  assert.ok(G.lamps.length >= 2, 'lamps along it');
  for (const [lx, ly] of G.lamps) {
    assert.ok(!G.squares.some(([x, y]) => x === Math.floor(lx) && y === Math.floor(ly)), 'beside it, not on it');
    assert.ok(Math.abs(Math.floor(ly) - G.at[1]) > 1, 'and not by the gate');
  }
});

test('gate: round an area in its way and what you\'ve built, never over a yard, a ride\'s deck or the front of one', () => {
  const B = { minX: -11, maxX: 32, minY: -11, maxY: 32 };
  const m = ground(B, [[5, 10]]); // (right in front of the gate, past its way straight in: x 5..14, y 10..19)
  for (let x = 16; x <= 20; x++) for (let y = 4; y <= 7; y++) m.set(`${x},${y}`, 'deck'); // a chat's ride, its front along y 8
  const built = [[-1, 8, 3, 12]]; // a lake, say, where it might have gone
  const blocked = (x, y) => built.some((b) => x >= b[0] && x < b[2] && y >= b[1] && y < b[3]);
  const G = layGate(B, at(m), null, blocked);
  assert.equal(G.at[0], 10);
  checkRun(G, at(m));
  for (const [x, y] of G.squares) {
    assert.notEqual(m.get(`${x},${y}`), 'yard', `not over the area: ${x},${y}`);
    assert.notEqual(m.get(`${x},${y}`), 'deck', `nor a ride: ${x},${y}`);
    assert.ok(!(m.get(`${x},${y - 1}`) === 'deck'), `nor the front of one, where its queue stands: ${x},${y}`);
    assert.ok(!blocked(x, y), `nor what you've built: ${x},${y}`);
  }
  assert.ok(turns(G.squares) <= 4, `a few turns: ${turns(G.squares)}`);
});

test('gate: along the edge to the nearest place that\'s clear, if something\'s in the middle; none if nowhere is', () => {
  const B = { minX: -11, maxX: 21, minY: -11, maxY: 21 };
  const m = ground(B);
  const G = layGate(B, at(m), null, (x, y) => x >= 4 && x <= 6 && y === 21);
  assert.ok(Math.abs(G.at[0] - 5) <= 3 && Math.abs(G.at[0] - 5) >= 2, `moved along, a little: ${G.at}`);
  checkRun(G, at(m));
  assert.equal(layGate(B, at(m), null, (x, y) => y === 18), null, 'a wall right along the edge: no gate');
});

test('gate: its avenue crosses the line on its straight, square on, the gate outside it; never on it again', () => {
  S.meta = {};
  S.state = 'ready';
  setTickets({ prompts: 0, tools: 1000 });
  park.showItems(true);
  const B = { minX: -11, maxX: 30, minY: -11, maxY: 30 };
  setBounds(B);
  const snap = snapStation([30, 0]); // (on the front-right side: the front-left straight's the line's own)
  assert.equal(snap.ok, true, snap.why);
  adoptItems({ opened: '2026-11-21', items: { 'item:st': { kind: 'station', at: snap.spot, side: snap.side } } });
  const rail = railway();
  const m = ground(B);
  const G = layGate(B, at(m), rail, () => false);
  checkRun(G, at(m));
  assert.deepEqual(G.cross, [G.at[0], Math.floor(rail.y1)], 'the avenue crosses the line\'s front-left straight');
  assert.ok(G.at[1] > G.cross[1], 'the gate outside the line (on the rim)');
  const i = G.squares.findIndex(([x, y]) => x === G.cross[0] && y === G.cross[1]);
  for (let k = 1; k <= GATE_IN; k++) assert.deepEqual(G.squares[i + k], [G.at[0], G.cross[1] - k], 'straight on in past it a way');
  assert.ok(G.cross[0] + 0.5 > rail.x0 + 1.5 && G.cross[0] + 0.5 < rail.x1 - 1.5, 'on the straight, clear of the curves');
  const p = railPoint(rail, G.s);
  assert.ok(Math.abs(p.x - (G.cross[0] + 0.5)) < 1e-9 && Math.abs(p.y - rail.y1) < 1e-9, `its place along the line is the crossing's: ${p.x}, ${p.y}`);
  const onLine = G.squares.filter(([x, y]) => y === G.cross[1] || x === Math.floor(rail.x0) || x === Math.floor(rail.x1) || y === Math.floor(rail.y0));
  assert.deepEqual(onLine, [G.cross], 'on the line only where it crosses');
  adoptItems({ opened: '2026-11-21', items: {} });
});

test('gate: the crossing shuts as the train comes up to it, and while it\'s over it; open the rest of the time', () => {
  S.meta = {};
  S.state = 'ready';
  setTickets({ prompts: 0, tools: 1000 });
  const B = { minX: -11, maxX: 30, minY: -11, maxY: 30 };
  setBounds(B);
  const snap = snapStation([30, 0]);
  adoptItems({ opened: '2026-11-21', items: { 'item:st': { kind: 'station', at: snap.spot, side: snap.side } } });
  const rail = railway();
  const G = layGate(B, at(ground(B)), rail, () => false);
  const P = rail.length / 2 + 2 + 8;
  let shut = 0;
  let spells = 0;
  let was = false;
  for (let t = 0; t < P; t += 0.05) {
    const now = crossingShut(G, rail, t);
    if (now) shut += 0.05;
    if (now && !was) spells++;
    was = now;
    const a = trainAt(rail, t);
    const ahead = (((G.s - a.s) % rail.length) + rail.length) % rail.length;
    if (a.moving && ahead > SHUT_AHEAD + 0.5 && ahead < rail.length - 5) assert.equal(now, false, `the train well off it: open (${ahead.toFixed(1)} tiles off)`);
    if (a.moving && ahead > 0.2 && ahead < SHUT_AHEAD - 0.5) assert.equal(now, true, `the train coming up to it: shut (${ahead.toFixed(1)} tiles off)`);
  }
  assert.equal(spells, 1, 'once each time round');
  assert.ok(shut > 2 && shut < 8, `a few seconds: ${shut.toFixed(1)}`);
  assert.equal(crossingShut({ ...G, cross: null }, rail, 0), false, 'no crossing (no line): never');
  adoptItems({ opened: '2026-11-21', items: {} });
});

// a park: one area (its yard 4..14 each way) with a chat's ride, the map's edges round it, the world's squares laid
const META = {
  carousel: { kind: 'ride', fps: 8, run: 2, capacity: 4, entrance: [-0.6, 1.75], exit: [0.7, 1.75], board_secs: 2, frames: ['idle'], index: { idle: 0 } },
  stall: { kind: 'stall', stages: 4, kinds: ['icecream'], frames: [], index: {} },
  gate: { kind: 'scenery', fps: 6, run: 12, frames: ['gate0'], index: { gate0: 0 } },
};
function setup({ station = false } = {}) {
  S.meta = META;
  S.state = 'ready';
  setTickets({ prompts: 0, tools: 1000 });
  CROWDS.clear();
  ENTS.clear();
  reset();
  park.showItems(true);
  adoptItems({ opened: '2026-11-21', items: {} });
  const B = { minX: -11, maxX: 27, minY: -11, maxY: 27 };
  const m = ground(B, [[4, 4]]);
  setBounds(B);
  setGround(m);
  if (station) {
    const snap = snapStation([27, 0]);
    adoptItems({ opened: '2026-11-21', items: { 'item:st': { kind: 'station', at: snap.spot, side: snap.side } } });
  }
  const p = { key: '/tmp/gate', ox: 4, oy: 4, ents: [] };
  const e = { id: 'a', gx: 11, gy: 7.6, seed: 0, a: { key: 'a', startedAt: 1, vs: 'idle' }, prompts: [] };
  p.ents.push(e);
  e.plot = p;
  ENTS.set('a', e);
  return { p, B, m };
}

test('gate: nothing\'s built on it or its avenue; a walkway laid across the avenue joins it', () => {
  const { p, m } = setup();
  stepCrowd(p);
  const G = gateway();
  assert.ok(G, 'laid');
  const plots = new Map([[p.key, p]]);
  const g = at(m);
  const [ax, ay] = G.squares[1]; // (straight in from the gate: the avenue runs along y there)
  const bench = itemSiteAt([ax + 0.5, ay + 0.5], { plots, ground: g, item: { kind: 'bench' } });
  assert.equal(bench.ok, false);
  assert.equal(bench.why, 'That\'s the avenue to the gate');
  const onGateSq = itemSiteAt([G.at[0] - 0.5, G.at[1] + 0.5], { plots, ground: g, item: { kind: 'bench' } });
  assert.equal(onGateSq.why, 'That\'s the park\'s gate');
  assert.equal(onGate([G.at[0] + 1, G.at[1], G.at[0] + 2, G.at[1] + 1]), 'gate', 'all three of its squares');
  assert.equal(onGate([G.at[0] + 2, G.at[1], G.at[0] + 3, G.at[1] + 1]), null, 'and not past them');
  const clear = itemSiteAt([ax + 4.5, ay + 0.5], { plots, ground: g, item: { kind: 'bench' } });
  assert.equal(clear.ok, true, `off it, fine: ${clear.why}`);
  // a walkway across it: its square on the avenue is paving already, those either side laid
  const walk = itemSiteAt([ax, ay], { plots, ground: g, item: { kind: 'walkway' }, stroke: [[ax - 1, ay], [ax, ay], [ax + 1, ay]] });
  assert.deepEqual(walk.tiles.map((t) => (t.paved ? 'paved' : t.ok ? 'laid' : t.why)), ['laid', 'paved', 'laid']);
});

test('gate: guests come in from the edge, through the gate, along the avenue and by the square to an area', () => {
  const { p } = setup();
  let t = 0;
  const seen = new Set();
  let thruGate = false;
  for (; t < 90; t += 0.05) {
    setWall(1e12 + t * 1000);
    setClock(t);
    stepCrowd(p);
    park.parkItems(t);
    const G = gateway();
    for (const v of TRAVEL) {
      if (!seen.has(v)) {
        seen.add(v);
        assert.ok(v.y > G.edge && v.y <= G.edge + 0.9, `in from the map's edge: ${v.y}`);
        assert.equal(v.to, p.key);
      }
      if (Math.abs(v.x - (G.at[0] + 0.5)) < 0.3 && Math.abs(v.y - (G.at[1] + 0.5)) < 0.3) thruGate = true;
    }
  }
  assert.ok(seen.size >= 3, `a trickle: ${seen.size} in 90 s`);
  assert.ok(thruGate, 'through the gate');
  const c = CROWDS.get(p.key);
  assert.ok(c.guests.some((g) => g.visitor), 'and on into the area\'s crowd');
});

test('gate: the way in passes the gate and the fountain to the area\'s door; the way home, the fountain and out at the edge', () => {
  setup();
  const G = gateway();
  const door = [4.5, 4.5];
  const r = () => 0.5;
  const into = gateRoute(G, door, r);
  assert.deepEqual(into[0], [G.at[0] + 0.5, G.at[1] + 0.5], 'through the gate, from the edge');
  assert.deepEqual(into[1], [G.at[0] + 0.5, G.at[1] - 0.5], 'and straight on in');
  assert.ok(into.some((q) => q[2] > 0), 'a stop at the fountain');
  assert.deepEqual(into[into.length - 1], door, 'to the door');
  const home = gateHome(G, door, r);
  assert.ok(home.some((q) => q[2] > 0), 'by the fountain, home');
  const end = home[home.length - 1];
  assert.ok(end[1] > G.edge && Math.abs(end[0] - (G.at[0] + 0.5)) < 0.3, `out at the edge: ${end}`);
});

test('gate: guests going home leave by it, some of them, and are gone at the edge', () => {
  const { p } = setup();
  let t = 0;
  const step = (secs) => { for (const end = t + secs; t < end; t += 0.05) { setWall(1e12 + t * 1000); setClock(t); stepCrowd(p); park.parkItems(t); } };
  step(1);
  const c = CROWDS.get(p.key);
  for (const g of c.guests) g.stay = 0; // (all of them, time to go)
  const outs = new Set();
  let gone = 0;
  const G = gateway();
  for (let i = 0; i < 2400; i++) {
    step(0.05);
    for (const v of TRAVEL) if (v.out) outs.add(v);
    for (const v of outs) if (!TRAVEL.includes(v) && !v.counted) { v.counted = true; gone++; assert.ok(v.y > G.edge - 0.5, `gone at the edge: ${v.y}`); }
  }
  assert.ok(outs.size >= 2, `some home by the gate: ${outs.size}`);
  assert.ok(gone >= 1, 'and out of it');
});

test('gate: at the crossing, guests wait, one behind another, while the train goes over; then on they go', () => {
  const { p } = setup({ station: true });
  const rail = railway();
  const G = gateway();
  assert.ok(G.cross, 'a crossing');
  // the next time it shuts, from a while on
  let w = 1000;
  while (crossingShut(G, rail, w) || !crossingShut(G, rail, w + 0.05)) w += 0.05;
  w -= 1.2; // (1.2 s before it shuts)
  let t = 0;
  const step = (secs) => { for (const end = t + secs; t < end; t += 0.05) { setWall((w + t) * 1000); setClock(t); stepCrowd(p); park.parkItems(t); } };
  step(0.05);
  TRAVEL.length = 0;
  const door = CROWDS.get(p.key).A.door;
  // three, just in at the edge, coming to it as it shuts
  for (let k = 0; k < 3; k++) TRAVEL.push({ x: G.at[0] + 0.5, y: G.edge + 0.9 + k * 0.4, to: p.key, color: '#fff', sp: 0.6, ph: 0, hx: 0, hy: -1, route: gateRoute(G, door, () => 0.5), i: 0, until: 0 });
  const ry = G.cross[1] + 0.5;
  const walkers = [...TRAVEL];
  let held = 0;
  for (let i = 0; i < 400; i++) {
    step(0.05);
    const shut = crossingShut(G, rail, w + t);
    for (const v of walkers) {
      if (shut && TRAVEL.includes(v)) assert.ok(v.y > ry + 0.6 || v.y < ry - 0.6 || v.crossed, `kept off the line while it's shut: ${v.y.toFixed(2)}`);
      if (Math.abs(v.y - ry) < 0.6) v.crossed = true;
    }
    if (shut) {
      const waiting = walkers.filter((v) => TRAVEL.includes(v) && v.held);
      held = Math.max(held, waiting.length);
      if (waiting.length === 3) { // (all three standing there: one behind another, not on top of each other)
        const ys = waiting.map((v) => v.y).sort((a, b) => a - b);
        for (let k = 1; k < 3; k++) assert.ok(ys[k] - ys[k - 1] > 0.2, `one behind another: ${ys.map((y) => y.toFixed(2))}`);
      }
    }
  }
  assert.equal(held, 3, 'all three waited');
  assert.ok(walkers.every((v) => v.crossed || !TRAVEL.includes(v)), 'and all went over after');
  assert.ok(walkers.some((v) => v.y < ry - 3 || !TRAVEL.includes(v)), 'on in through the gate');
});
