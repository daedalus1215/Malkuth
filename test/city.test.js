import test from 'node:test';
import assert from 'node:assert/strict';
import { storeysFor, sections, kindOf, KINDS, LOW, TALL, PEAK, HQ } from '../public/themes/city/js/tower.js';
import { FOOT, SLOTS, CROWNS, LOOK_KINDS, slotOf, stationAt, stationDepth, blockLook, lookOf, changeLook } from '../public/themes/city/js/skyline.js';
import { chosenLook, adoptLooks, syncLooks, chooseLook } from '../public/themes/city/js/looks.js';
import { darkAt, mix } from '../public/themes/city/js/light.js';
import { decorAt } from '../public/themes/city/js/scenery.js';
import { CELL, isStreet, inPark, isFootpath, byStreet, groundOf } from '../public/themes/city/js/streets.js';
import { plotScenery, towersOf } from '../public/themes/city/js/block.js';
import city from '../public/themes/city.js';

// (the city's modules, tested where they are: no test bag)

test("city: an agent's tower rises with the tokens it's used, quickest at first, at its tallest by two million", () => {
  assert.equal(PEAK, 2e6);
  assert.deepEqual(storeysFor(0), { n: LOW, next: 0 });
  assert.deepEqual(storeysFor(null), { n: LOW, next: 0 }, '(none counted yet: an old server, or a new agent)');
  assert.deepEqual(storeysFor(PEAK), { n: TALL, next: 0 });
  assert.deepEqual(storeysFor(5 * PEAK), { n: TALL, next: 0 }, 'never past the top');
  const at = (t) => { const { n, next } = storeysFor(t); return n + next; };
  assert.ok(at(100e3) - LOW > (TALL - LOW) * 0.2, 'its first hundred thousand tokens show');
  assert.ok(Math.abs(at(PEAK / 4) - (LOW + (TALL - LOW) / 2)) < 1e-9, 'half way up by a quarter of the way');
  let last = 0;
  for (let t = 0; t <= PEAK; t += 50e3) { assert.ok(at(t) >= last); last = at(t); }
});

test('city: a stone or deco tower is set back toward its top; the others go straight up', () => {
  assert.deepEqual(sections(KINDS.glass, 12), [[1, 11, KINDS.glass.inset]]);
  const [low, high] = sections(KINDS.stone, 20);
  assert.deepEqual(low, [1, 12, KINDS.stone.inset]);
  assert.deepEqual([high[0], high[1]], [13, 19]);
  assert.ok(high[2] > low[2], 'the top part is set further in');
  assert.equal(sections(KINDS.deco, 20).length, 2);
  assert.equal(sections(KINDS.stone, 5).length, 1, 'too short to set back');
});

test('city: neighbours never look alike: kinds and crowns by station on a block; by the agent where that isn\'t known', () => {
  for (const block of ['/home/me/Projects/malkuth', '/tmp/a', 'box:/srv/x']) {
    const looks = Array.from({ length: 8 }, (_, station) => lookOf(`claude:${station}`, station, block));
    assert.equal(new Set(looks.slice(0, 5).map((l) => l.kind)).size, 5, `five towers on ${block}: five kinds`);
    assert.equal(new Set(looks.map((l) => l.crown)).size, 8, `eight towers on ${block}: eight crowns`);
  }
  assert.deepEqual(lookOf('claude:1234', 2, '/tmp/a'), lookOf('claude:1234', 2, '/tmp/a'), 'the same every time');
  const loose = Array.from({ length: 200 }, (_, i) => lookOf(`claude:${1000 + i}`));
  assert.deepEqual([...new Set(loose.map((l) => l.kind))].sort(), Object.keys(KINDS).sort());
  assert.deepEqual([...new Set(loose.map((l) => l.crown))].sort(), [...CROWNS].sort());
  assert.equal(typeof kindOf('/home/me/Projects/malkuth'), 'string');
});

test("city: a tower's look can be chosen, its kind and its crown each; stepping round to its block's lets it go back", () => {
  const sent = [];
  syncLooks((b) => sent.push(b), {});
  const e = { id: 'claude:111', station: 3, plotKey: '/tmp/a', a: { key: 'claude:s-1' } };
  const own = blockLook(e.id, 3, '/tmp/a');
  assert.deepEqual(lookOf(e.id, 3, '/tmp/a', e.a.key), own, "nothing chosen: its block's");
  const after = (n, names) => names[(names.indexOf(n) + 1) % names.length];
  const r = changeLook(e, 'kind');
  assert.equal(r.name, after(own.kind, LOOK_KINDS), '(the towers, then the works)');
  assert.equal(r.chosen, true);
  assert.equal(typeof r.title, 'string');
  assert.deepEqual(lookOf(e.id, 3, '/tmp/a', e.a.key), { ...own, kind: r.name }, 'its kind as chosen; its crown, still the block\'s');
  assert.deepEqual(sent.pop(), { looks: { 'claude:s-1': { kind: r.name } } }, 'and every page told');
  changeLook(e, 'crown', -1);
  assert.equal(lookOf(e.id, 3, '/tmp/a', e.a.key).crown, CROWNS[(CROWNS.indexOf(own.crown) + CROWNS.length - 1) % CROWNS.length], 'Shift: the one before');
  assert.deepEqual(sent.pop(), { looks: { 'claude:s-1': { kind: r.name, crown: lookOf(e.id, 3, '/tmp/a', e.a.key).crown } } });
  // its agent restarted, or resumed: another id, the same session, the same tower; even at another station
  assert.deepEqual(lookOf('claude:999', 3, '/tmp/a', 'claude:s-1').kind, r.name);
  assert.equal(lookOf('claude:999', 0, '/tmp/b', 'claude:s-1').kind, r.name);
  assert.deepEqual(lookOf(e.id, 3, '/tmp/a', 'claude:s-other'), own, "another chat's: its block's");
  // round the kinds to the block's own: that part goes back to the block's
  for (let i = 1; i < LOOK_KINDS.length; i++) changeLook(e, 'kind');
  assert.equal(lookOf(e.id, 3, '/tmp/a', e.a.key).kind, own.kind);
  assert.deepEqual(chosenLook(e.a.key), { crown: lookOf(e.id, 3, '/tmp/a', e.a.key).crown }, 'its kind no longer chosen');
  changeLook(e, 'crown');
  assert.equal(chosenLook(e.a.key), null, 'nothing chosen');
  assert.deepEqual(sent.pop(), { looks: { 'claude:s-1': null } }, 'and every page told: its block\'s again');
  // no session key yet (a fresh launch, before its first prompt): nothing to keep it by
  assert.equal(changeLook({ id: 'claude:5', station: 0, plotKey: '/tmp/a', a: {} }, 'kind'), null);
  assert.equal(changeLook(e, 'colour'), null);
  // a name not known here (a newer page's, say): the block's
  chooseLook('claude:s-2', { kind: 'castle', crown: 'dome' });
  assert.deepEqual(lookOf(e.id, 3, '/tmp/a', 'claude:s-2'), { ...own, crown: 'dome' });
});

test("city: the looks chosen are every page's: the server's taken in place of a page's own, bad ones left out", () => {
  chooseLook('claude:s-3', { kind: 'brick' });
  adoptLooks({ 'claude:s-4': { kind: 'stone', crown: 'tank' }, 'claude:s-5': { kind: 'Brick!' }, 'claude:s-6': 'glass' });
  assert.equal(chosenLook('claude:s-3'), null, "once it's heard the server, the server's word is every page's");
  assert.deepEqual(chosenLook('claude:s-4'), { kind: 'stone', crown: 'tank' });
  assert.equal(chosenLook('claude:s-5'), null);
  assert.equal(chosenLook('claude:s-6'), null);
  assert.equal(adoptLooks({ 'claude:s-4': { kind: 'stone', crown: 'tank' } }), false, '(nothing new)');
  assert.equal(chosenLook(null), null);
});

test("city: a look chosen before the page has heard the server is kept, and sent once it has", async () => {
  // (a page of its own: nothing heard yet. City's looks are City's sheet in Town flow's stores, public/townflow/stores.js)
  const S = await import('../public/townflow/stores.js?before-the-server');
  S.chooseLook(S.CITY, 'claude:mine', { crown: 'garden' });
  S.adoptLooks(S.CITY, { 'claude:theirs': { kind: 'deco' } });
  assert.deepEqual(S.chosenLook(S.CITY, 'claude:mine'), { crown: 'garden' }, 'only this page has it: kept');
  assert.deepEqual(S.chosenLook(S.CITY, 'claude:theirs'), { kind: 'deco' });
  const sent = [];
  S.syncLooks(S.CITY, (b) => sent.push(b), { 'claude:theirs': { kind: 'deco' } });
  assert.deepEqual(sent, [{ looks: { 'claude:mine': { crown: 'garden' } } }], "and sent, the server's left as it is");
});

test("city: agents' towers stand clear of the headquarters, of each other and of the block's edge, back ones first", () => {
  const boxes = SLOTS.map(([x, y]) => [x, y, x + FOOT, y + FOOT]);
  const hq = [HQ[0], HQ[1], HQ[0] + HQ[2], HQ[1] + HQ[3]];
  const apart = (a, b, m) => a[2] + m <= b[0] || b[2] + m <= a[0] || a[3] + m <= b[1] || b[3] + m <= a[1];
  for (const [i, b] of boxes.entries()) {
    assert.ok(apart(b, hq, 0.5), `slot ${i} clear of the headquarters`);
    assert.ok(b[0] >= 0.5 && b[1] >= 0.5 && b[2] <= 10 && b[3] <= 10, `slot ${i} on the block`);
    for (const [j, c] of boxes.entries()) if (j > i) assert.ok(apart(b, c, 0.4), `slots ${i} and ${j} apart`);
  }
  assert.ok(SLOTS[0][0] + SLOTS[0][1] < SLOTS[7][0] + SLOTS[7][1], 'the back of the block fills first');
  // past the block's ten: on out beyond its right edge, still apart
  assert.ok(slotOf(10)[0] > 10 && slotOf(14)[0] > slotOf(13)[0]);
  // the agent's point is at its tower's door, and its depth is its tower's middle
  const s = stationAt(3);
  const e = { gx: 100 + s.at[0], gy: 200 + s.at[1] };
  assert.ok(Math.abs(stationDepth(e) - (100 + SLOTS[3][0] + FOOT / 2 + 200 + SLOTS[3][1] + FOOT / 2)) < 1e-9);
  const [x0, y0, x1, y1] = s.deck;
  assert.ok(x0 <= SLOTS[3][0] && y0 <= SLOTS[3][1] && x1 >= SLOTS[3][0] + FOOT && y1 >= SLOTS[3][1] + FOOT, 'a plaza under it');
});

test('city: day, dusk and night by the hour', () => {
  assert.equal(darkAt(12), 0);
  assert.equal(darkAt(23), 1);
  assert.equal(darkAt(3), 1);
  assert.ok(darkAt(19) > 0 && darkAt(19) < 1, 'dusk');
  assert.ok(darkAt(6) > 0 && darkAt(6) < 1, 'dawn');
  assert.ok(darkAt(20) > darkAt(19), 'darker as the evening goes on');
  assert.equal(mix('#000000', '#ffffff', 0.5), '#808080');
});

test('city: a grid of streets between the blocks, right out to the edge; the blocks, the square and the park off it', () => {
  assert.equal(CELL, 12, "(the world's: a block every twelve squares, ten across)");
  // every block the world could lay (its cells round the middle), all ten squares of it: never a street
  for (let ci = -3; ci <= 3; ci++) for (let cj = -3; cj <= 3; cj++) {
    if (!ci && !cj) continue;
    const [ox, oy] = [ci * CELL - 4, cj * CELL - 4];
    for (let x = ox; x < ox + 10; x++) for (let y = oy; y < oy + 10; y++) assert.ok(!isStreet(x, y), `block ${ci},${cj} at ${x},${y}`);
    // and the two squares past each of its sides are: a street all round it
    for (const [x, y] of [[ox + 10, oy + 3], [ox + 11, oy + 3], [ox - 1, oy + 3], [ox - 2, oy + 3], [ox + 3, oy + 10], [ox + 3, oy - 2]]) assert.ok(isStreet(x, y), `round block ${ci},${cj} at ${x},${y}`);
  }
  for (let x = -2; x <= 2; x++) for (let y = -2; y <= 2; y++) assert.ok(!isStreet(x, y) && inPark(x, y), 'the square, in the park');
  assert.ok(isStreet(-5, 0) && isStreet(6, 0) && !inPark(6, 0), 'the park has streets round it');
  assert.ok(byStreet(8, 1) && !byStreet(9, 1));
  // what the world laid, as the city has it
  assert.equal(groundOf({ x: 6, y: 1, type: 'grass', color: '#000000' })[0], 'street');
  assert.equal(groundOf({ x: 6, y: 1, type: 'path', color: '#000000' })[0], 'street');
  assert.equal(groundOf({ x: 3, y: 3, type: 'path', color: '#000000' })[0], 'lawn', "the world's zigzags across the park: lawn");
  assert.equal(groundOf({ x: 20, y: 3, type: 'path', color: '#000000' })[0], 'lawn', 'and out past it');
  for (const [x, y] of [[0, 3], [0, 5], [0, -4], [3, 0], [-4, 0]]) assert.equal(groundOf({ x, y, type: 'grass', color: '#000000' })[0], 'footpath', `the park's footpath at ${x},${y}`);
  assert.ok(isStreet(0, 6) && isStreet(6, 0) && isStreet(0, -5), 'each footpath runs on to a street');
  assert.deepEqual(groundOf({ x: 9, y: 9, type: 'yard', color: '#123456' }), ['yard', '#123456']);
});

test('city: nothing stands on a street; houses line them; the park is trees, palms and flowers', () => {
  let houses = 0;
  let byKerb = 0;
  for (let x = -40; x < 40; x++) for (let y = -40; y < 40; y++) {
    const d = decorAt(x, y, true);
    if (isStreet(x, y) || isFootpath(x, y)) assert.equal(d, null, `${x},${y}`);
    if (inPark(x, y)) assert.ok(!d || d.type === 'tree' || d.type === 'palm' || d.type === 'flowers', `the park at ${x},${y}`);
    if (d?.type === 'house') { houses++; if (byStreet(x, y)) byKerb++; }
  }
  assert.ok(houses > 100 && byKerb / houses > 0.8, `houses along the streets (${byKerb} of ${houses})`);
});

test('city: houses and trees only away from the streets; lawn everywhere has some green', () => {
  const near = new Set();
  const far = new Set();
  for (let x = 0; x < 60; x++) for (let y = 0; y < 60; y++) {
    const a = decorAt(x, y, false);
    const b = decorAt(x, y, true);
    if (a) near.add(a.type);
    if (b) far.add(b.type);
  }
  assert.ok(!near.has('house') && !near.has('tree'), 'nothing big by a street');
  for (const t of ['house', 'tree', 'shrub', 'flowers']) assert.ok(far.has(t), t);
});

test("city: a block's trees and car park give way to its towers, and it parks a car for each agent (up to three)", () => {
  const ents = (n) => Array.from({ length: n }, (_, station) => ({ station }));
  const p = { key: '/tmp/a', ox: 10, oy: 20, ents: [...ents(2), { station: 2, gone: 1 }] };
  assert.equal(towersOf(p).length, 2, '(not one that has gone)');
  const items = plotScenery(p);
  for (const s of items) assert.equal(typeof s.draw, 'function');
  const count = (n, kind) => plotScenery({ ...p, ents: ents(n) }).filter((s) => s.kind === kind).length;
  assert.equal(count(0, 'car'), 0);
  assert.equal(count(2, 'car'), 2);
  assert.equal(count(5, 'car'), 3, 'three bays');
  assert.ok(count(8, 'tree') < count(0, 'tree'), 'trees give way to towers');
  assert.equal(count(8, 'bays'), 1);
  assert.equal(count(10, 'bays') + count(10, 'car'), 0, 'ten towers: the car park is built on');
});

test('city: a theme of its own in the menu, where the agents are their towers', () => {
  assert.equal(city.id, 'city');
  assert.equal(city.copy.lot, 'block');
  assert.ok(city.groundMargin > 2, 'lawns round the town to pan out to');
  for (const f of ['plotScenery', 'drawGround', 'backdropKey', 'stationAt', 'stationDepth', 'drawFootprint', 'noCutout']) assert.equal(typeof city[f], 'function', f);
  assert.equal(city.noCutout({}), true);
  assert.equal(city.drawFootprint(), undefined, '(nothing to draw under a figure, but its rings still are)');
});

test('city: traffic keeps to its lane (one each way), turns at junctions as it pleases, and is the same every run', async () => {
  const { step, laneOf, QUIET, PER_BUSY, MOST } = await import('../public/themes/city/js/traffic.js');
  const b = { minX: -30, maxX: 41, minY: -30, maxY: 41 };
  const run = () => {
    const s = { cars: [], n: 0 };
    const turns = new Set();
    const seen = [];
    for (let i = 0; i < 1500; i++) {
      const before = new Map(s.cars.map((c) => [c.seed, c.dir]));
      step(s, 0.1, b, 2);
      for (const c of s.cars) {
        if (before.has(c.seed) && before.get(c.seed) !== c.dir) turns.add(c.seed);
        const across = c.dir === 'E' || c.dir === 'W' ? c.y : c.x;
        const m = ((across % CELL) + CELL) % CELL;
        assert.ok(Math.abs(m - (c.dir === 'S' || c.dir === 'W' ? 6.5 : 7.5)) < 1e-9, `car ${c.seed} heading ${c.dir} in its lane (${across})`);
      }
      if (i % 100 === 0) seen.push(s.cars.map((c) => `${c.seed}:${c.dir}:${c.x.toFixed(3)},${c.y.toFixed(3)}`).join('|'));
    }
    return { s, turns, seen };
  };
  const one = run();
  assert.equal(one.s.cars.length, QUIET + 2 * PER_BUSY, 'as many as two agents at work call for');
  assert.ok(one.turns.size >= 5, `cars turn at junctions (${one.turns.size} did)`);
  assert.deepEqual(run().seen, one.seen, 'the same cars the same ways, run to run');
  assert.equal(laneOf('S', 0), 6.5);
  assert.equal(laneOf('N', -1), -4.5);
  // the work picks up: more cars at once; it stops: they leave as they drive off the map, not all at once
  const s = { cars: [], n: 0 };
  step(s, 0, b, 30);
  assert.equal(s.cars.length, MOST, 'never more than the most');
  step(s, 0.1, b, 0);
  assert.ok(s.cars.length > QUIET, "they don't vanish mid-street");
  for (let i = 0; i < 2000 && s.cars.length > QUIET; i++) step(s, 0.1, b, 0);
  assert.equal(s.cars.length, QUIET, 'and in time it quietens down');
});
