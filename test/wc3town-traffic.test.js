// Human's traffic and responders (docs/specs/warcraft-town.md §6, §14.2): its roster over City's, on Town flow's
// traffic. Peasants on foot (a hammer on the shoulder, lumber or a sack of gold), the handcart, supply runs (some still
// ox wagons) and the lumber run; no soldiers on the roads; the repair party from the
// castle gate and the footman from the nearest barracks, arriving and leaving with the agent's state; and the figures
// within Park's limit.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.XDG_STATE_HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-wc3town-traffic-'));
globalThis.Path2D ??= class { moveTo() {} lineTo() {} closePath() {} rect() {} };
const kept = new Map();
globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)), removeItem: (k) => kept.delete(k) };
const { setTheme } = await import('../public/world.js');
const { THEMES } = await import('../public/themes/index.js');
const { ROSTER: HUMAN, setOut } = await import('../public/themes/wc3town.js');
const { ROSTER: CITY } = await import('../public/themes/city/js/traffic.js');
const { ITEMS } = await import('../public/themes/city/js/build.js');
const { roster, useRoster, stepCalls, laneOf, carsFor } = await import('../public/townflow/traffic.js');
const { setDarkness } = await import('../public/fieldguide/dim.js');
const P = await import('../public/themes/wc3town/js/traffic-plan.js');

/** A canvas that draws nothing, and counts nothing. */
const ctx = new Proxy({ canvas: { width: 800, height: 600 }, getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }) }, {
  get: (o, k) => (k in o ? o[k] : typeof k === 'string' ? () => ({ addColorStop() {} }) : undefined), set: () => true,
});
/** The roster drawn with its people written down: each draw's [{ kind, pose, ... }]. */
function drawn() {
  const seen = [];
  const R = P.humanRoster(CITY, { folk: (c, list) => { seen.push(...list); return true; }, from: () => 0 });
  return { R, seen };
}

test('worn, Human\'s roster drives Town flow\'s traffic; City\'s is back after', () => {
  setTheme('wc3town');
  assert.equal(roster(), HUMAN, "Human's walkers, cart, wagons and responders");
  setTheme('city');
  assert.equal(roster(), CITY);
});

test('City\'s roles kept one for one (§14.2): its counts, lengths and stops; Human\'s pace, the responders\' own', () => {
  for (const k of ['most', 'perCells', 'half', 'ways']) assert.deepEqual(HUMAN.car[k], CITY.car[k], `car.${k}`);
  for (const k of ['most', 'half', 'bed']) assert.deepEqual(HUMAN.lorry[k], CITY.lorry[k], `lorry.${k}`);
  for (const k of ['wait', 'gap', 'most', 'slow', 'pull', 'half']) assert.deepEqual(HUMAN.bus[k], CITY.bus[k], `bus.${k}`);
  for (const k of ['moved', 'half', 'box']) assert.deepEqual(HUMAN.call[k], CITY.call[k], `call.${k}`);
  assert.equal(HUMAN.car.speed, P.PACE, 'on foot and by cart, one pace: no overtaking on Town flow\'s lanes');
  assert.ok(HUMAN.car.speed < CITY.car.speed);
  assert.deepEqual(HUMAN.call.rush, { fire: 2.4, police: 1.6 }, 'the party runs, the footman marches (§6)');
  assert.equal(HUMAN.call.from, setOut);
});

test('fewer walkers about after dark; market day (the rush) as City\'s', () => {
  useRoster(HUMAN);
  const B = { minX: -16, maxX: 27, minY: -16, maxY: 27 };
  setDarkness(0);
  const day = [carsFor(0, B), carsFor(4, B)];
  assert.deepEqual(day, [CITY.car.quiet, CITY.car.quiet + 4 * CITY.car.perBusy], 'by day, City\'s counts');
  setDarkness(1);
  const dark = [carsFor(0, B), carsFor(4, B)];
  assert.ok(dark[0] < day[0] && dark[1] < day[1], `fewer at night (${dark} < ${day})`);
  assert.ok(carsFor(99, B) <= CITY.car.most, 'never past City\'s cap');
  setDarkness(0);
});

test('no soldiers on the roads (§14.2): walkers, the cart and the supply runs are peasants', () => {
  const { R, seen } = drawn();
  for (let seed = 0; seed < 64; seed++) {
    for (const dir of ['E', 'W', 'S', 'N']) {
      R.car.draw(ctx, { seed, dir, x: 6.5, y: 3 }, 0);
      R.lorry.draw(ctx, { seed, dir, x: 6.5, y: 3 }, 0);
      R.lorry.draw(ctx, { seed, dir, x: 6.5, y: 3, flat: true, served: true, pause: 1, dwell: 4 }, 0);
      R.bus.draw(ctx, { seed, dir, x: 6.5, y: 3, served: true, pause: 1 }, 0);
    }
  }
  assert.ok(seen.length >= 64 * 4 * 4);
  assert.ok(seen.every((p) => p.kind === 'peasant'), 'not a footman among them');
  assert.ok(seen.every((p) => !p.z), 'all on foot: no riders, no drivers on a box');
});

test('the workers carry loads (§14.2): a hammer on the shoulder, lumber or a sack of gold; some traffic still carts', () => {
  const { R, seen } = drawn();
  const poses = (draw, c) => { seen.length = 0; draw(ctx, c, 0); return seen.map((p) => p.pose); };
  const walkers = new Set();
  for (let seed = 0; seed < 64; seed++) {
    const [pose] = poses(R.car.draw, { seed, dir: 'E', x: 6.5, y: 3 });
    assert.equal(pose, P.loadOf({ seed }));
    walkers.add(pose);
  }
  assert.deepEqual([...walkers].sort(), ['gold', 'lumber', 'walk'], 'all three loads among the walkers');
  const runs = Array.from({ length: 64 }, (_, seed) => ({ seed, dir: 'E', x: 6.5, y: 3 }));
  const wagons = runs.filter(P.wagon), onFoot = runs.filter((c) => !P.wagon(c));
  assert.ok(wagons.length > 8 && onFoot.length > 24, `some ox wagons (${wagons.length}), most on foot (${onFoot.length})`);
  for (const c of onFoot) assert.ok(['gold', 'lumber'].includes(poses(R.lorry.draw, c)[0]), 'a supply run on foot carries a load');
  for (const c of wagons) assert.equal(poses(R.lorry.draw, c)[0], 'walk', 'its driver walks at the ox\'s head');
  // the lumber run: walks to the mill with its hammer, stands while the logs are bundled, leaves carrying them
  const mill = (o) => poses(R.lorry.draw, { seed: 1, dir: 'E', x: 6.5, y: 3, flat: true, dwell: 4, ...o })[0];
  assert.equal(mill({}), 'walk', 'on its way');
  assert.equal(mill({ served: true, pause: 3.5 }), 'stand', 'waiting at the mill');
  assert.equal(mill({ served: true, pause: 1 }), 'lumber', 'loaded once half its wait\'s gone');
  assert.equal(mill({ served: true, pause: 0 }), 'lumber', 'and away with it');
  assert.ok(runs.every((c) => !P.wagon({ ...c, flat: true })), 'the lumber run is never a wagon');
  // the cart: a peasant pulling it, resting at its stops
  assert.deepEqual(poses(R.bus.draw, { seed: 1, dir: 'E', x: 6.5, y: 3 }), ['pull'], 'pulling empty-handed between the shafts');
  assert.deepEqual(poses(R.bus.draw, { seed: 1, dir: 'E', x: 6.5, y: 3, served: true, pause: 1 }), ['stand']);
});

test('the responders as drawn (§6): three peasants, one with a ladder, running in, then hammering; a footman marching, then at attention', () => {
  const { R, seen } = drawn();
  const on = (c) => { seen.length = 0; R.call.draw(ctx, { id: 'a', dir: 'E', x: 5, y: laneOf('E', 0), kerb: 1, ...c }, 1); return seen.map((p) => `${p.kind} ${p.pose}`); };
  assert.deepEqual(on({ kind: 'fire', served: false }), ['peasant walk', 'peasant walk', 'peasant carry'], 'running in, the ladder carried');
  assert.deepEqual(on({ kind: 'fire', served: true }), ['peasant hammer', 'peasant hammer', 'peasant hammer'], 'at the tower: all three hammering');
  assert.deepEqual(on({ kind: 'fire', served: true, leaving: true, way: 'W' }), ['peasant walk', 'peasant walk', 'peasant carry'], 'and home');
  assert.equal(seen[0].facing, P.FACING.W, 'facing the way home');
  assert.deepEqual(on({ kind: 'police', served: false }), ['footman walk']);
  assert.deepEqual(on({ kind: 'police', served: true }), ['footman stand'], 'at attention by the door');
  for (const [dir, kerb] of [['W', -1], ['E', 1], ['S', -1], ['N', 1]]) { // (the tower's before the street, toward -y or -x, from either kerb; here a neighbour's between)
    const lane = laneOf(dir, 0), alongX = dir === 'E' || dir === 'W';
    const [gx, gy] = alongX ? [5, lane - 4.5] : [lane - 4.5, 5];
    const front = HUMAN.call.box({ gx, gy })[alongX ? 3 : 2];
    assert.ok(front < lane - 2, 'its tower well back from the street');
    for (const kind of ['fire', 'police']) {
      on({ kind, dir, x: alongX ? 5 : lane, y: alongX ? lane : 5, lane, kerb, gx, gy, served: true, pull: 0.5 });
      assert.ok(seen.every((p) => p.pose === 'walk' || p.pose === 'carry'), `${kind}: still walking onto the lot`);
      on({ kind, dir, x: alongX ? 5 : lane, y: alongX ? lane : 5, lane, kerb, gx, gy, served: true, pull: 1 });
      for (const p of seen) { const v = alongX ? p.wy : p.wx; assert.ok(v > front && v < front + 0.6, `${kind} heading ${dir}, kerb ${kerb}: at its own tower's front (${v} by ${front})`); }
      if (kind === 'fire') assert.ok(seen.every((p) => p.facing === P.FACING[alongX ? 'N' : 'W']), 'facing the tower');
      else assert.equal(seen[0].facing, P.FACING[alongX ? 'S' : 'E'], 'the footman facing out, his back to the door');
    }
  }
  const hit = R.call.draw(ctx, { id: 'a', kind: 'police', dir: 'E', x: 5, y: 6.5, kerb: 1, served: true }, 1);
  assert.equal(hit.id, 'a', 'a click on it picks out its agent');
});

const seedFor = (pose) => Array.from({ length: 64 }, (_, s) => s).find((s) => P.loadOf({ seed: s }) === pose);
const WAGON = Array.from({ length: 64 }, (_, s) => s).find((s) => P.wagon({ seed: s }));
test('with no WebGL, a flat stand-in: every one draws', () => {
  const R = P.humanRoster(CITY, { folk: () => false });
  setDarkness(1); // (the lanterns too)
  for (const dir of ['E', 'S']) {
    for (const pose of ['walk', 'lumber', 'gold']) R.car.draw(ctx, { seed: seedFor(pose), dir, x: 6.5, y: 3 }, 0);
    R.lorry.draw(ctx, { seed: WAGON, dir, x: 6.5, y: 3 }, 0);
    R.lorry.draw(ctx, { seed: WAGON + 1, dir, x: 6.5, y: 3 }, 0);
    R.lorry.draw(ctx, { seed: 1, dir, x: 6.5, y: 3, flat: true, served: true, pause: 0 }, 0);
    R.bus.draw(ctx, { seed: 1, dir, x: 6.5, y: 3 }, 0);
    for (const kind of ['fire', 'police']) for (const served of [false, true]) R.call.draw(ctx, { id: 'a', kind, dir, x: 6.5, y: 3, kerb: -1, served }, 0);
  }
  setDarkness(0);
});

/** Agent a's call, walked through Town flow's steps with Human's roster: [first stop, how it went]. */
function walkThrough(gx, gy, kind, steps = 400) {
  useRoster(HUMAN);
  const B = { minX: -16, maxX: 27, minY: -16, maxY: 27 };
  const state = { fleet: [] };
  const agents = new Map([['a', { kind: null, gx, gy }]]);
  stepCalls(state, 0, B, agents, null, () => [], true);
  agents.set('a', { kind, gx, gy });
  stepCalls(state, 0, B, agents, null, () => [], true);
  const c = state.fleet[0];
  const start = c.dir === 'E' || c.dir === 'W' ? c.x : c.y;
  for (let i = 0; i < steps && !c.served; i++) stepCalls(state, 0.1, B, agents, null, () => [], true);
  const there = c.served;
  agents.set('a', { kind: null, gx, gy });
  let left = 0;
  for (; left < steps && state.fleet.length; left++) stepCalls(state, 0.1, B, agents, null, () => [], true);
  return { c, start, there, gone: !state.fleet.length };
}

test('the repair party sets out from the castle gate of the agent\'s town, arrives, and leaves with the state', () => {
  ITEMS.clear();
  const { c, start, there, gone } = walkThrough(1, 6, 'fire');
  const gate = -1.5; // (block 0's castle: squares -3 to 0 each way, its middle -1.5)
  assert.equal(start, gate, 'from the gate, abreast of it on its lane');
  assert.equal(c.from, start);
  assert.ok(there, 'it gets there');
  assert.ok(gone, 'and goes home once the error clears');
});

test('the footman comes from the nearest barracks on that town or a neighbour\'s, else the castle gate', () => {
  ITEMS.clear();
  const a = { kind: 'police', gx: 1, gy: 6 };
  const stop = { dir: 'E', at: 1, lane: laneOf('E', 0), kerb: -1 };
  const B = { minX: -16, maxX: 40, minY: -16, maxY: 40 };
  assert.equal(setOut(a, stop, B), -1.5, 'no barracks: the gate');
  ITEMS.set('far', { kind: 'station', art: 'wc3town.human:barracks', at: [30, 30], side: 0 });
  assert.equal(setOut(a, stop, B), -1.5, 'one two towns off: still the gate');
  ITEMS.set('near', { kind: 'station', art: 'wc3town.human:barracks', at: [9, 2], side: 0 });
  assert.equal(setOut(a, stop, B), 10, "a neighbour's: from there (its middle, abreast on the lane)");
  assert.equal(setOut({ ...a, kind: 'fire' }, stop, B), -1.5, 'the repair party always from the gate');
  assert.equal(setOut(a, { ...stop, dir: 'S', lane: laneOf('S', 0) }, B), 3, 'along y, its y');
  ITEMS.clear();
  assert.equal(setOut({ ...a, gx: 200 }, stop, B), 42, 'kept to the map');
  const { there, gone } = walkThrough(1, 6, 'police');
  assert.ok(there && gone, 'it arrives, stands by, and marches back when the wait ends');
});

test('figures within Park\'s limit (§14.2, §18: 600)', () => {
  const most = CITY.car.most * 3 * P.FIGURES.car + CITY.bus.most * P.FIGURES.bus + CITY.lorry.most * 2 * P.FIGURES.lorry; // (walkers on the biggest map, every cart, roaming and lumber wagons)
  const agents = 100; // (a busy day's worth, every one of them in trouble at once)
  assert.ok(most + agents * P.FIGURES.fire <= 600, `${most} + ${agents * P.FIGURES.fire}`);
  const { R, seen } = drawn();
  const per = (draw, c) => { seen.length = 0; draw(ctx, c, 0); return seen.length; };
  for (let seed = 0; seed < 32; seed++) assert.equal(per(R.car.draw, { seed, dir: 'E', x: 6.5, y: 3 }), P.FIGURES.car);
  assert.equal(per(R.bus.draw, { seed: 1, dir: 'E', x: 6.5, y: 3 }), P.FIGURES.bus);
  for (let seed = 0; seed < 32; seed++) assert.equal(per(R.lorry.draw, { seed, dir: 'E', x: 6.5, y: 3 }), P.FIGURES.lorry, 'a worker, or a wagon\'s driver');
  assert.equal(per(R.lorry.draw, { seed: 1, dir: 'E', x: 6.5, y: 3, flat: true }), P.FIGURES.lorry);
  assert.equal(per(R.call.draw, { id: 'a', kind: 'fire', dir: 'E', x: 6.5, y: 3, kerb: 1 }), P.FIGURES.fire);
  assert.equal(per(R.call.draw, { id: 'a', kind: 'police', dir: 'E', x: 6.5, y: 3, kerb: 1 }), P.FIGURES.police);
});
