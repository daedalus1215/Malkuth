// City's people on foot: its roster's walker puts them out on the pavements and the park, drawn among the traffic;
// a roster with none has nobody walking; and cars stop at a zebra someone's crossing. Japan's eras walk the same paths
// by the 'gap' rule (their streets are unmarked earth: nobody's held), the street's own traffic thinned to half.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.XDG_STATE_HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-walkers-'));
globalThis.Path2D ??= class { moveTo() {} lineTo() {} closePath() {} rect() {} };
await import('../public/world.js');
const { ROSTER, TRAFFIC, WALKERS, MOST_WALKERS, QUIET, see, trafficItems } = await import('../public/themes/city/js/traffic.js');
const { useRoster } = await import('../public/townflow/traffic.js');
const { eraRoster } = await import('../public/themes/japan/traffic.js');
const { walkerAt } = await import('../public/townflow/walks.js');

const B = { minX: -18, maxX: 29, minY: -18, maxY: 29 };
const PLOTS = new Map([['a', { key: 'a', ox: 8, oy: -4 }], ['b', { key: 'b', ox: 8, oy: 8 }]]);
const fresh = () => { WALKERS.walkers = []; WALKERS.started = false; WALKERS.paths = null; WALKERS.crossing = []; };

test('City\'s roster has a walker: the cars\' numbers, at most forty', () => {
  assert.equal(ROSTER.walker.quiet, QUIET);
  assert.equal(ROSTER.walker.most, MOST_WALKERS);
  assert.equal(MOST_WALKERS, 40);
  assert.equal(ROSTER.walker.ways, 'paths');
});

test('under City, people walk the paths and are drawn at their depth; a roster with none, nobody', () => {
  useRoster(ROSTER);
  fresh();
  see({ bounds: B, ents: new Map(), plots: PLOTS, cam: { z: 1 } });
  trafficItems(0);
  const out = trafficItems(0.016);
  assert.ok(WALKERS.walkers.length >= QUIET, `some out walking (${WALKERS.walkers.length})`);
  for (const w of WALKERS.walkers) {
    const [x, y] = walkerAt(w, WALKERS.paths);
    const inPark = x >= -4 && x < 6 && y >= -4 && y < 6;
    const onBlock = [...PLOTS.values()].some((p) => x >= p.ox && x <= p.ox + 10 && y >= p.oy && y <= p.oy + 10);
    const onZebra = y >= 5.8 && y <= 8.2 && (Math.abs(x - 8.2) < 1e-9 || Math.abs(x - 17.8) < 1e-9); // (from one block to the one below)
    assert.ok(inPark || onBlock || onZebra, `on a path (${x.toFixed(2)}, ${y.toFixed(2)})`);
  }
  assert.ok(out.length >= WALKERS.walkers.length + TRAFFIC.cars.length, 'each drawn among the traffic, with no screen known');
  useRoster({ ...ROSTER, walker: undefined });
  trafficItems(0.032);
  assert.equal(WALKERS.walkers.length, 0, 'none on its roster: nobody walking');
  useRoster(ROSTER);
});

test('Japan\'s eras: townspeople on the paths, crossing in a gap (no zebra holds the traffic), the street\'s traffic half City\'s cars', () => {
  for (const era of ['edo', 'sengoku']) {
    const R = eraRoster(era, ROSTER);
    assert.equal(R.walker.crossing, 'gap');
    assert.equal(R.walker.ways, 'paths');
    assert.equal(R.car.quiet, ROSTER.car.quiet / 2);
    assert.equal(R.car.most, ROSTER.car.most / 2);
    useRoster(R);
    fresh();
    see({ bounds: B, ents: new Map(), plots: PLOTS, cam: { z: 1 } });
    trafficItems(0);
    for (let i = 1; i <= 600; i++) {
      trafficItems(i * 0.1);
      assert.deepEqual(WALKERS.crossing, [], 'nobody gives way to them');
    }
    assert.ok(WALKERS.walkers.length >= R.walker.quiet, `${era}: some out walking (${WALKERS.walkers.length})`);
    assert.ok(TRAFFIC.cars.length <= Math.ceil(R.car.quiet), `${era}: the street's own, fewer`);
  }
  assert.ok(eraRoster('sengoku', ROSTER).walker.most < eraRoster('edo', ROSTER).walker.most, 'fewer about in a garrison town');
  useRoster(ROSTER);
});
