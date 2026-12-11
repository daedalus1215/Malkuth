// Town flow's people on foot (public/townflow/walks.js) and the traffic stopping for them at a zebra (traffic.js
// crossingHolds): the paths are the flow's (the blocks' pavements, the zebras between them, the park's footpaths and
// square), how many walk is the cars' rule over the walker's own numbers, and a crossing in use holds the traffic.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pathsFor, stretchesOf, spawnWalker, walkersFor, stepWalkers, walkerAt, onStripes, nearCrossing, crowdOut, PARK_PATHS, IN, HANDFUL, GAP, PATIENCE, CROWD_LIFE, CROWD_QUIET } from '../public/townflow/walks.js';
import { useRoster, carsFor, laneOf, crossingHolds, ZEBRA_SHORT } from '../public/townflow/traffic.js';

const box = ({ gx, gy }) => [gx - 1, gy - 1, gx + 1, gy + 1];
const ROSTER = {
  car: { speed: 0.6, paints: ['#a33'], quiet: 2, perBusy: 1, most: 6, perCells: 16, half: 0.3, ways: 'streets', lit: true },
  lorry: { most: 3, half: 0.4, bed: 0.1, ways: 'streets', lit: false },
  bus: { wait: 6, gap: 20, most: 2, slow: 1.2, pull: 0.2, half: 0.5, ways: 'streets', lit: true },
  call: { rush: 1.5, moved: 0.01, half: { fire: 0.4, police: 0.3 }, box, ways: 'streets', lit: true },
  walker: { speed: 0.5, quiet: 4, perBusy: 2, most: 10, perCells: 16, ways: 'paths', lit: false },
};
const B = { minX: -16, maxX: 27, minY: -16, maxY: 27 };
// three blocks round the park: two side by side (a street between them), one below the first; and one on its own
const PLOTS = [{ ox: 8, oy: -4 }, { ox: 20, oy: -4 }, { ox: 8, oy: 8 }, { ox: -16, oy: -16 }];
const crossings = (P) => [...new Set([...P.nodes.values()].flatMap((n) => n.out).filter((e) => e.cross).map((e) => e.cross))];

test('the paths: a pavement round each block, just in from its edge, and the park\'s footpaths and square', () => {
  const P = pathsFor(PLOTS);
  for (const { ox, oy } of PLOTS) {
    for (const [x, y] of [[ox + IN, oy + IN], [ox + 10 - IN, oy + IN], [ox + 10 - IN, oy + 10 - IN], [ox + IN, oy + 10 - IN]]) {
      assert.ok(P.nodes.has(`${x.toFixed(2)},${y.toFixed(2)}`), `a corner of the block at ${ox},${oy}`);
    }
  }
  for (const [a, b] of PARK_PATHS) {
    for (const [x, y] of [a, b]) assert.ok(x >= -4 && x < 6 && y >= -4 && y < 6, 'in the park');
    assert.ok(a[0] === b[0] || a[1] === b[1], 'along x or y');
    // (clear of the clock tower's plinth, -0.1 to 1.1 each way)
    const [x0, x1, y0, y1] = [Math.min(a[0], b[0]), Math.max(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[1], b[1])];
    assert.ok(x1 < -0.1 || x0 > 1.1 || y1 < -0.1 || y0 > 1.1, 'not through the clock tower');
  }
  for (const n of P.nodes.values()) for (const e of n.out) {
    const to = P.nodes.get(e.to);
    assert.ok(to.out.some((f) => f.to === n.key), 'both ways');
  }
});

test('zebras only between blocks side by side, on the stripes by the junction, none to a block on its own', () => {
  const P = pathsFor(PLOTS);
  const xs = crossings(P);
  assert.equal(xs.length, 4, 'two across the street between the pair, two across the one below the first');
  for (const x of xs) {
    // the stripes are painted in the street square next to the junction: 0.05 to 0.55 in from the block's side
    const m = (((x.at % 12) + 12) % 12);
    assert.ok((m > 8.05 && m < 8.55) || (m > 5.45 && m < 5.95), `on the stripes (${x.at})`);
    assert.ok([0, 1].includes(x.k));
  }
  const alone = [...P.nodes.values()].filter((n) => n.at[0] < -4 && n.at[1] < -4);
  assert.equal(alone.length, 4);
  for (const n of alone) assert.ok(n.out.every((e) => !e.cross), 'nobody crosses from a block with none beside it');
});

test('how many: the cars\' rule over the walker\'s numbers, a third after dark, a handful in the small hours', () => {
  useRoster(ROSTER);
  const n = (busy, dark, h) => walkersFor(carsFor(busy, B, ROSTER.walker), dark, h);
  assert.equal(n(0, 0, 12), 4);
  assert.equal(n(2, 0, 12), 8);
  assert.equal(n(50, 0, 12), 10, 'at most');
  assert.equal(n(50, 1, 23), 3, 'a third after dark');
  assert.equal(n(50, 0.5, 19), 7, 'between, at dusk');
  assert.equal(n(50, 1, 3), HANDFUL, 'a handful at three in the morning');
  assert.equal(n(0, 1, 2), HANDFUL);
});

test('walkers keep to the paths, at about their pace, and the same seed walks the same way', () => {
  const run = () => {
    const s = {};
    const seen = [];
    for (let i = 0; i < 600; i++) { stepWalkers(s, 0.1, PLOTS, 8, 0.5); seen.push(s.walkers.map((w) => walkerAt(w, s.paths))); }
    return { s, seen };
  };
  const { s, seen } = run();
  assert.equal(s.walkers.length, 8);
  for (const w of s.walkers) assert.ok(w.pace >= 0.4 && w.pace <= 0.6);
  for (let i = 1; i < seen.length; i++) {
    for (let j = 0; j < seen[i].length; j++) {
      const [a, b] = [seen[i - 1][j], seen[i][j]];
      assert.ok(Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) <= 0.6 * 0.1 + 1e-9, 'no faster than its pace');
    }
  }
  assert.deepEqual(run().seen.at(-1), seen.at(-1), 'the same, run again');
});

test('fewer wanted: the extra fade out where they are; more: they fade in on a path; the first ones are there already', () => {
  const s = {};
  stepWalkers(s, 0, PLOTS, 6, 0.5);
  assert.ok(s.walkers.every((w) => w.k === 1), 'there already, on a fresh page');
  stepWalkers(s, 0.1, PLOTS, 3, 0.5);
  assert.equal(s.walkers.filter((w) => w.going).length, 3);
  for (let i = 0; i < 30; i++) stepWalkers(s, 0.1, PLOTS, 3, 0.5);
  assert.equal(s.walkers.length, 3, 'gone once faded');
  stepWalkers(s, 0.1, PLOTS, 5, 0.5);
  assert.equal(s.walkers.length, 5);
  assert.ok(s.walkers.slice(3).every((w) => w.k === 0), 'not seen yet');
  stepWalkers(s, 0.1, PLOTS, 5, 0.5);
  assert.ok(s.walkers.slice(3).every((w) => w.k > 0 && w.k < 1), 'coming in');
});

test('a walker waits at the kerb while a car\'s on the stripes, and the zebra\'s in use meanwhile', () => {
  const P = pathsFor(PLOTS);
  const x = crossings(P).find((c) => c.along === 'y'); // (across the street between the pair, along y)
  const from = [...P.nodes.values()].find((n) => n.out.some((e) => e.cross === x));
  const edge = from.out.find((e) => e.cross === x);
  const back = from.out.find((e) => !e.cross);
  const s = { paths: P, started: true, n: 1, walkers: [{ seed: 0, from: back.to, edge: { to: from.key, len: back.len }, u: back.len - 0.01, pace: 0.5, n: 0, k: 1, going: false, wait: false, dir: 'E' }] };
  // (make sure it takes the zebra at the corner: there's nothing else on, from it, but back the way it came)
  const keep = from.out;
  from.out = [edge, keep.find((e) => e.to === back.to)];
  const car = { dir: 'S', x: laneOf('S', x.k), y: x.at };
  stepWalkers(s, 0.1, PLOTS, 1, 0.5, [[car, 0.3]], laneOf);
  const w = s.walkers[0];
  assert.equal(w.edge, edge);
  assert.equal(w.u, 0);
  assert.equal(w.wait, true, 'waiting at the kerb');
  assert.deepEqual(s.crossing, [x]);
  car.y = x.at + 2; // (it's gone by)
  stepWalkers(s, 0.1, PLOTS, 1, 0.5, [[car, 0.3]], laneOf);
  assert.equal(w.wait, false);
  assert.ok(w.u > 0, 'on its way over');
  assert.deepEqual(s.crossing, [x]);
  from.out = keep;
});

test('an unmarked crossing (the \'gap\' rule): a walker waits at the edge for a gap, then goes over without stopping; nobody\'s held', () => {
  const P = pathsFor(PLOTS);
  const x = crossings(P).find((c) => c.along === 'y');
  const from = [...P.nodes.values()].find((n) => n.out.some((e) => e.cross === x));
  const edge = from.out.find((e) => e.cross === x);
  const back = from.out.find((e) => !e.cross);
  const s = { paths: P, started: true, n: 1, walkers: [{ seed: 0, from: back.to, edge: { to: from.key, len: back.len }, u: back.len - 0.01, pace: 0.5, n: 0, k: 1, going: false, wait: false, dir: 'E' }] };
  const keep = from.out;
  from.out = [edge, keep.find((e) => e.to === back.to)];
  const mid = 12 * x.k + 7;
  // (coming up the street toward it, not on it yet: a zebra's walker would go, this one waits)
  const cart = { dir: 'S', x: laneOf('S', x.k), y: x.at - GAP + 0.5 };
  stepWalkers(s, 0.1, PLOTS, 1, 0.5, [[cart, 0.3]], laneOf, 'gap');
  const w = s.walkers[0];
  assert.equal(w.edge, edge);
  assert.equal(w.u, 0);
  assert.equal(w.wait, true, 'waiting for a gap');
  assert.deepEqual(s.crossing, [], 'nobody gives way to it');
  cart.y = x.at - GAP - 0.5; // (further off: a gap)
  stepWalkers(s, 0.1, PLOTS, 1, 0.5, [[cart, 0.3]], laneOf, 'gap');
  assert.equal(w.wait, false);
  assert.ok(w.u > 0, 'on its way over');
  cart.y = x.at; // (one on it now: it doesn't stop in the middle)
  const u = w.u;
  stepWalkers(s, 0.1, PLOTS, 1, 0.5, [[cart, 0.3]], laneOf, 'gap');
  assert.ok(w.u > u, 'on, over the street');
  assert.deepEqual(s.crossing, []);
  from.out = keep;
  // (near: on its street or in the junction by it, within GAP along it, either way; not on a street further across)
  assert.equal(nearCrossing([{ dir: 'N', x: mid + 0.5, y: x.at + 1 }], x), true);
  assert.equal(nearCrossing([{ dir: 'E', x: mid - 1.5, y: x.at - 1.2 }], x), true, 'in the junction, turning in, maybe');
  assert.equal(nearCrossing([{ dir: 'S', x: mid + 3, y: x.at }], x), false, 'not on its street');
  assert.equal(nearCrossing([{ dir: 'S', x: mid - 0.5, y: x.at + GAP + 0.1 }], x), false, 'far enough off');
  assert.equal(nearCrossing([{ dir: 'S', x: mid - 0.5, y: x.at + 1 }, 0.3], x), false, 'gone by');
  assert.equal(nearCrossing([{ dir: 'N', x: mid + 0.5, y: x.at - 1 }, 0.3], x), false, 'gone by, the other way');
});

test('a walker that gets no gap (a responder parked by the crossing) gives up after a while and goes on along its side', () => {
  const P = pathsFor(PLOTS);
  const x = crossings(P).find((c) => c.along === 'y');
  const from = [...P.nodes.values()].find((n) => n.out.some((e) => e.cross === x));
  const edge = from.out.find((e) => e.cross === x);
  const s = { paths: P, started: true, n: 1, walkers: [{ seed: 3, from: from.key, edge, u: 0, pace: 0.5, n: 0, k: 1, going: false, wait: false, dir: 'E' }] };
  const parked = { dir: 'S', x: laneOf('S', x.k), y: x.at - 1, served: true };
  const w = s.walkers[0];
  for (let t = 0; t < PATIENCE - 0.5; t += 0.1) stepWalkers(s, 0.1, PLOTS, 1, 0.5, [[parked, 0.4]], laneOf, 'gap');
  assert.equal(w.edge, edge, 'still waiting');
  assert.equal(w.wait, true);
  for (let t = 0; t < 1; t += 0.1) stepWalkers(s, 0.1, PLOTS, 1, 0.5, [[parked, 0.4]], laneOf, 'gap');
  assert.equal(w.edge.cross, null, 'on along the pavement');
  assert.equal(w.wait, false);
});

test('a zebra in use holds the traffic on both lanes of its street, short of the stripes; one over the line goes on', () => {
  useRoster(ROSTER);
  const x = { along: 'y', k: 0, at: 8.2 };
  const coming = { dir: 'S', x: laneOf('S', 0), y: 5 };
  const behind = { dir: 'S', x: laneOf('S', 0), y: 4.5 };
  const other = { dir: 'N', x: laneOf('N', 0), y: 11 };
  const over = { dir: 'S', x: laneOf('S', 0), y: 8.1 };
  const across = { dir: 'E', x: 4, y: laneOf('E', 0) };
  const v = [[coming, 0.3], [behind, 0.3], [other, 0.3], [over, 0.3], [across, 0.3]];
  const caps = crossingHolds([x], v);
  assert.ok(Math.abs(caps.get(coming) - (x.at - ZEBRA_SHORT - 0.3)) < 1e-9, 'its front short of the stripes');
  assert.ok(caps.get(behind) < caps.get(coming) - 0.6, 'the next behind it');
  assert.ok(Math.abs(caps.get(other) - (x.at + ZEBRA_SHORT + 0.3)) < 1e-9, 'the other way, short of them too');
  assert.equal(caps.has(over), false, 'over the line already: on');
  assert.equal(caps.has(across), false, 'on the street across: on');
  // (and held where it is, it isn't on the stripes: no walker and car each waiting on the other)
  assert.equal(onStripes([{ ...coming, y: caps.get(coming) }, 0.3], x, laneOf), false);
  assert.equal(onStripes([over, 0.3], x, laneOf), true);
});

test('a new walker is as likely on any square of the paths as another: the park\'s short ways no likelier than a block\'s long side', () => {
  const P = pathsFor(PLOTS);
  const S = stretchesOf(P);
  const park = PARK_PATHS.reduce((n, [a, b]) => n + Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]), 0);
  let inPark = 0;
  const N = 4000;
  for (let n = 0; n < N; n++) {
    const w = spawnWalker(n, P, 0.5);
    assert.equal(w.edge.cross, null, 'never on a zebra');
    assert.ok(w.u >= 0 && w.u <= w.edge.len);
    const [x, y] = walkerAt(w, P);
    if (x > -4 && x < 6 && y > -4 && y < 6) inPark++;
  }
  assert.ok(Math.abs(inPark / N - park / S.total) < 0.03, `the park's share by its length (${(inPark / N).toFixed(3)} for ${(park / S.total).toFixed(3)})`);
});

test('a crowd out of a stadium: out of its gates to its block\'s pavement, on along the paths, extra to those wanted, and gone in a while', () => {
  const s = {};
  stepWalkers(s, 0, PLOTS, 4, 0.5);
  const stadium = { id: 'item:s', at: [11, -1], size: 3 }; // (on the block at 8, -4)
  assert.equal(crowdOut(s, PLOTS, stadium, 8, 0.5, 100), 8);
  assert.equal(s.walkers.length, 12);
  const crowd = s.walkers.filter((w) => w.crowd != null);
  for (const w of crowd) {
    const [x, y] = walkerAt(w, s.paths);
    const atGate = (Math.abs(x - 11) < 1e-9 || Math.abs(x - 14) < 1e-9 || Math.abs(y + 1) < 1e-9 || Math.abs(y - 2) < 1e-9);
    assert.ok(atGate, `out of a gate (${x.toFixed(2)}, ${y.toFixed(2)})`);
    assert.ok(w.crowd >= CROWD_LIFE[0] && w.crowd <= CROWD_LIFE[1]);
  }
  assert.equal(crowdOut(s, PLOTS, stadium, 8, 0.5, 100 + CROWD_QUIET - 1), 0, 'not again so soon');
  for (let t = 0; t < 8; t += 0.1) stepWalkers(s, 0.1, PLOTS, 4, 0.5);
  for (const w of s.walkers.filter((x) => x.crowd != null && !x.going)) {
    assert.equal(w.out, null, 'on the pavement by now');
    const [x, y] = walkerAt(w, s.paths);
    const onRing = PLOTS.some(({ ox, oy }) => (Math.abs(x - ox - IN) < 1e-6 || Math.abs(x - ox - 10 + IN) < 1e-6 || Math.abs(y - oy - IN) < 1e-6 || Math.abs(y - oy - 10 + IN) < 1e-6));
    assert.ok(onRing || w.edge.cross, `on the paths (${x.toFixed(2)}, ${y.toFixed(2)})`);
  }
  assert.equal(s.walkers.filter((w) => w.crowd == null && !w.going).length, 4, 'those wanted, as many as before');
  for (let t = 0; t < CROWD_LIFE[1] + 3; t += 0.1) stepWalkers(s, 0.1, PLOTS, 4, 0.5);
  assert.equal(s.walkers.length, 4, 'the crowd thinned away');
  assert.equal(crowdOut(s, PLOTS, { id: 'item:t', at: [-6, -6], size: 3 }, 8, 0.5, 500), 0, 'none from one on no block');
});
