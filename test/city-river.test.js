// The City's river: its fixed course down a column of cells, edge to edge; its water on the ground, kept clear of
// what's built; the truss bridges where the streets cross it, the rail bridges where track does, a footbridge over
// it; the boats on it; and where it runs off the rim. What it looks like is checked in a real browser; these check
// where it is and how it behaves.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.XDG_STATE_HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-river-'));
globalThis.Path2D ??= class { moveTo() {} lineTo() {} closePath() {} rect() {} ellipse() {} };
const R = await import('../public/themes/city/js/river.js');
const { landOf, noLand, builtAt, worksAt, fieldAt, farmOf, cellKey, laneAt } = await import('../public/themes/city/js/country.js');
const { CELL, isStreet, groundOf } = await import('../public/themes/city/js/streets.js');
const { decorAt } = await import('../public/themes/city/js/scenery.js');
const { ITEMS, adoptItems, syncItems, siteAt, placeItem, layItems, cellInfo, zoneCell, hear, showItems, setWall } = await import('../public/themes/city/js/build.js');
const { blockClear } = await import('../public/themes/city/js/skyline.js');
const { spanOf, OVER } = await import('../public/themes/city/js/rail.js');
const { grid } = await import('../public/themes/city/js/infra.js');
const { chooseZone } = await import('../public/themes/city/js/zones.js');
const { BOATS, boatsFor, stepBoats, placeOf, boatAt, SHORT, LANE, MOST, resetBoats } = await import('../public/themes/city/js/boats.js');
const { seeBridges, bridgesIn, railSpans, drawLow, bridgeItems, OVER: REACH } = await import('../public/themes/city/js/bridges.js');
const { setTickets } = await import('../public/tickets.js');
const { iso } = await import('../public/draw.js');
const { adoptItems: adoptPark, setWall: setParkWall } = await import('../public/themes/park/js/items.js');

const { X0, HALF, WET, centreAt, channelAt, wetAt, waterAt, crossingsIn, mouthOf, levelOf } = R;
const H = 3.6e6;
const T0 = Date.parse('2026-11-28T12:00:00');
const SLOTS = Array.from({ length: 81 }, (_, i) => [(i % 9) - 4, Math.floor(i / 9) - 4]).sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
const block = { key: '/p/one', name: 'one', ox: 8, oy: -4 };
const plots = new Map([[block.key, block]]);
/** The land with the one block, after this many hours of work: { sig, bounds }. */
const land = (hours = 0) => landOf({ plots, slots: SLOTS, allTime: { all: hours * H } });
const ground = (x, y) => (Math.abs(x) > 60 || Math.abs(y) > 60 ? null : 'grass');
const ctx = (item, more = {}) => ({ plots, ground, item, decor: [], ...more });
const MAP = { minX: -40, maxX: 41, minY: -28, maxY: 41 };
/** The rows of the river from y0 to y1, each its channel's [first, last] square. */
const rows = (y0 = MAP.minY, y1 = MAP.maxY) => Array.from({ length: y1 - y0 + 1 }, (_, i) => [y0 + i, channelAt(y0 + i)]);
const streetRow = (y) => isStreet(1000, y); // (a street along x crosses there: x 1000 is no street along y)
function fresh() {
  setWall(() => T0);
  setParkWall(() => T0);
  adoptItems({}, { park: { opened: '2026-11-20' } });
  adoptPark({ opened: '2026-11-20', items: {} });
  setTickets({ prompts: 0, tools: 40000 });
  syncItems(() => {});
  showItems(true);
  land(60);
}

// ---------- where it runs ----------

test('river: its course is fixed, down the column of cells two west of the park, whatever the land', () => {
  noLand();
  const before = rows().map(([, c]) => c.join(','));
  land(0);
  assert.deepEqual(rows().map(([, c]) => c.join(',')), before, 'the same with a new city');
  land(400);
  assert.deepEqual(rows().map(([, c]) => c.join(',')), before, 'and one grown out over it');
  assert.equal(R.RIVER, -2);
  assert.equal(X0, R.RIVER * CELL - 4);
  for (const [y, [a, b]] of rows(-200, 200)) {
    assert.ok(a >= X0 + 1 && b <= X0 + 8, `${y}: in its cells' lawns, a dry square either side (${a}..${b})`);
    for (let x = a; x <= b; x++) assert.ok(!isStreet(x, 0), `${x}: never on a street along it`);
  }
});

test('river: two squares across where it runs straight (over every street and a square either side), more in a bend, and all one water', () => {
  let bends = 0;
  let last = null;
  for (const [y, [a, b]] of rows(-200, 200)) {
    if (streetRow(y) || streetRow(y - 1) || streetRow(y + 1)) assert.equal(b - a, 1, `${y}: straight by a street`);
    assert.ok(b - a >= 1 && b - a <= 3, `${y}: ${b - a + 1} squares`);
    for (let k = 0; k <= 8; k++) { // (its squares take all of its banks, all along the row: none on a dry square)
      const c = centreAt(y + k / 8);
      assert.ok(c - HALF >= a - 1e-9 && c + HALF <= b + 1 + 1e-9, `${y + k / 8}: ${c} in ${a}..${b + 1}`);
    }
    if (last) assert.ok(Math.max(a, last[0]) <= Math.min(b, last[1]), `${y}: joined to the row before`);
    last = [a, b];
  }
  for (let k = -16; k < 16; k++) if (levelOf(k) !== levelOf(k + 1)) bends++;
  assert.ok(bends >= 12 && bends <= 20, `a bend in about every other cell (${bends} of 32)`);
  for (let cj = -8; cj < 8; cj++) { // (straight through a cell, or one bend: never back again)
    const cs = Array.from({ length: 13 }, (_, i) => centreAt(cj * CELL - 6 + i));
    const steps = cs.slice(1).map((c, i) => Math.sign(Math.round((c - cs[i]) * 1e6))).filter(Boolean);
    assert.ok(new Set(steps).size <= 1, `${cj}: one way`);
  }
  for (const y of [-30, 0, 6.5, 13.25, 40]) assert.ok(Math.abs(centreAt(y) - centreAt(y + 0.01)) < 0.01, 'smooth');
});

test('river: only where there\'s land; the land always reaches it, a new city and all', () => {
  noLand();
  assert.equal(waterAt(...[channelAt(0)[0], 0]), false, 'no land known: none');
  assert.equal(R.riverOn(), false);
  const { bounds } = land(0);
  assert.ok(bounds.minX <= X0 && bounds.maxX >= X0 + 9, 'the land takes in its cells');
  assert.equal(R.riverOn(), true);
  const [a, b] = channelAt(3);
  assert.equal(waterAt(a, 3), true);
  assert.equal(waterAt(b, 3), true);
  assert.equal(waterAt(a - 1, 3), false);
  assert.equal(waterAt(b + 1, 3), false);
  assert.equal(R.riverCell(-2), true);
  assert.equal(R.riverCell(-1), false);
  assert.deepEqual(mouthOf(MAP), { c: centreAt(MAP.maxY + 1), y: MAP.maxY + 1 }, 'it runs off the front edge');
  assert.equal(mouthOf({ ...MAP, minX: -10 }), null, 'a map not out to it: none');
});

// ---------- the ground ----------

test('river: its squares are water, a street over it a bridge; no field, house, tree or farmyard on it', () => {
  land(0);
  const g = (x, y) => groundOf({ x, y, type: 'grass', color: '#86c34b' })[0];
  let wet = 0;
  for (const [y, [a, b]] of rows()) {
    for (let x = a; x <= b; x++) {
      wet++;
      assert.equal(g(x, y), streetRow(y) ? 'bridge' : 'water', `${x},${y}`);
      assert.equal(decorAt(x, y, true), null, `nothing stands on ${x},${y}`);
      assert.equal(fieldAt(x, y), null);
    }
    assert.notEqual(g(a - 1, y), 'water');
  }
  assert.ok(wet > 140);
  for (let cj = -3; cj <= 4; cj++) {
    const farm = farmOf(R.RIVER, cj);
    if (!farm) continue;
    for (let u = 0; u < 4; u++) for (let v = 0; v < 4; v++) assert.equal(wetAt(X0 + farm.u0 + u, cj * CELL - 4 + farm.v0 + v), false, 'a farmyard clear of it');
  }
  // the suburbs grown out over it: houses on its banks, none in it
  land(400);
  assert.notEqual(builtAt(X0 + 1, 0), null, 'a suburb now');
  for (const [y, [a, b]] of rows(-20, 30)) for (let x = a; x <= b; x++) assert.equal(decorAt(x, y, true), null);
});

test('river: its cells are never an industrial estate, and their card says so', () => {
  fresh();
  hear({ ents: new Map(), plots, land: { sig: 'x' }, tiles: { get: (k) => ground(...k.split(',').map(Number)) }, decor: [], t: 0, date: null, lots: [], lotInfo: () => ({ allTimeMs: 0 }), wake() {} });
  const at = [X0 + 0.5, 0.5];
  chooseZone(cellKey(R.RIVER, 0), 'industry'); // (as if it had been, before)
  assert.equal(worksAt(...at), false);
  chooseZone(cellKey(R.RIVER, 0), 'downtown');
  const card = cellInfo(at);
  assert.match(card.says, /the river runs through it/);
  assert.deepEqual(card.zones.map((z) => z.id), ['downtown']);
  assert.equal(zoneCell(cellKey(R.RIVER, 0), 'industry'), null, 'zoning it industrial does nothing');
  assert.deepEqual(cellInfo([X0 + 12.5, 0.5]).zones.map((z) => z.id), ['downtown', 'industry'], 'the cell east of it can be');
});

test('river: no project\'s block goes up on its cells', () => {
  fresh();
  for (let cj = -3; cj <= 3; cj++) assert.equal(blockClear(R.RIVER * CELL - 4, cj * CELL - 4, '/p/two', plots), 'The river runs there');
  assert.equal(blockClear(-16, 8, '/p/two', plots), true, 'next door\'s fine');
});

// ---------- building by it ----------

test('river: nothing you build stands on it; a pylon either side, and their cables span it', () => {
  fresh();
  const y = 12;
  const [a, b] = channelAt(y);
  for (const kind of ['cafe', 'pylon', 'mast', 'turbine', 'watertower']) {
    assert.equal(siteAt(null, [a + 0.5, y + 0.5], ctx({ kind })).why, "That's the river: nothing stands on the water", kind);
  }
  const p1 = placeItem({ kind: 'pylon' }, siteAt(null, [a - 0.5, y + 0.5], ctx({ kind: 'pylon' })).spot);
  const p2 = placeItem({ kind: 'pylon' }, siteAt(null, [b + 1.5, y + 0.5], ctx({ kind: 'pylon' })).spot);
  assert.ok(p1 && p2, 'on its banks');
  assert.ok(grid().links.some(([i, j]) => [grid().nodes[i].id, grid().nodes[j].id].sort().join() === [p1, p2].sort().join()), 'strung across it');
});

test('river: a footbridge crosses it where it runs straight, its stairs on the banks; not in a bend, not by a street\'s bridge', () => {
  fresh();
  const y = 14;
  const [a, b] = channelAt(y);
  assert.equal(b - a, 1);
  const item = { kind: 'bridge' };
  const r = siteAt(null, [a + 1, y + 0.5], ctx(item));
  assert.equal(r.ok, true, r.why);
  assert.deepEqual(r.spot, [a - 1, y]);
  assert.equal(item.side, 1, 'across it, along x');
  const id = placeItem(item, r.spot);
  assert.equal(ITEMS.get(id).side, 1);
  const bend = rows(20, 30).find(([, [p, q]]) => q - p > 1);
  assert.ok(bend, 'a bend to try');
  assert.match(siteAt(null, [centreAt(bend[0] + 0.5), bend[0] + 0.5], ctx({ kind: 'bridge' })).why, /where it runs straight/);
  assert.match(siteAt(null, [centreAt(6.5), 6.5], ctx({ kind: 'bridge' })).why, /street's bridge|over a street/);
  // (a street's footbridge by it, with its stairs in the river: no)
  const [s] = channelAt(5);
  assert.match(siteAt(null, [s + 0.5, 7], ctx({ kind: 'bridge' })).why, /stairs would be in the river|where it runs straight/);
});

test('river: track goes over it on a rail bridge, straight across from bank to bank; never along it, never half way', () => {
  fresh();
  const y = 15;
  const [a, b] = channelAt(y);
  const across = Array.from({ length: b - a + 7 }, (_, i) => [a - 3 + i, y]);
  const r = siteAt(null, [0, 0], ctx({ kind: 'track' }, { stroke: across }));
  assert.equal(r.ok, true, r.why);
  assert.equal(r.n, across.length);
  layItems({ kind: 'track' }, r.tiles);
  seeBridges({ bounds: MAP });
  const spans = railSpans();
  assert.equal(spans.length, 1);
  assert.deepEqual([spans[0].y, spans[0].x0, spans[0].x1], [y, a, b], 'its bridge: over the water squares');
  assert.deepEqual(spanOf(a, y), spans[0].squares, 'taken up, a square of it takes it all');
  const up = siteAt(null, [0, 0], ctx({ kind: 'track' }, { stroke: [[a, y]], up: true }));
  assert.equal(up.n, b - a + 1);
  // half way over: the squares on the water can't go
  const y2 = 9;
  const [c] = channelAt(y2);
  const half = siteAt(null, [0, 0], ctx({ kind: 'track' }, { stroke: [[c - 2, y2], [c - 1, y2], [c, y2]] }));
  assert.equal(half.tiles.find((t) => t.at[0] === c).why, OVER);
  assert.equal(half.n, 2, 'the bank\'s go down');
  // along it
  const along = siteAt(null, [0, 0], ctx({ kind: 'track' }, { stroke: [[c, y2 - 1], [c, y2], [c, y2 + 1]] }));
  assert.equal(along.n, 0);
  // a jog in it on the water: no (a bridge is straight)
  const y3 = 11; // (clear of the line at 15: by it, a jog would branch it)
  const [j0, j1] = channelAt(y3);
  assert.deepEqual(channelAt(y3 + 1), [j0, j1]);
  const jog = siteAt(null, [0, 0], ctx({ kind: 'track' }, { stroke: [[j0 - 1, y3], [j0, y3], [j0, y3 + 1], [j1, y3 + 1], [j1 + 1, y3 + 1]] }));
  assert.ok(jog.tiles.filter((t) => wetAt(...t.at)).every((t) => !t.ok), 'none of it on the water');
  // on a street's bridge
  const [s] = channelAt(6);
  assert.match(siteAt(null, [0, 0], ctx({ kind: 'track' }, { stroke: [[s, 6]] })).why, /street's bridge/);
});

// ---------- the bridges ----------

test('river: a truss bridge for each street over it, square on, the traffic between its girders', () => {
  land(0);
  const list = crossingsIn(MAP);
  const streets = rows().filter(([y]) => streetRow(y) && !streetRow(y - 1)).map(([y]) => y);
  assert.deepEqual(list.map((c) => c.y), streets, 'one a street');
  for (const c of list) {
    for (const y of [c.y - 1, c.y, c.y + 1, c.y + 2]) assert.deepEqual(channelAt(y), [c.x, c.x + 1], 'straight under it, and a square either side');
  }
  const B = bridgesIn(MAP);
  assert.deepEqual(B.map((b) => b.lane), list.map((c) => laneAt(c.x, c.y)), 'a lane\'s, in the country');
  seeBridges({ bounds: MAP });
  const items = bridgeItems();
  for (const b of B) {
    const [far, near] = items.filter((it) => it.d === b.xa + b.y0 || it.d === b.xb + b.y1);
    assert.ok(far && near);
    for (let x = b.xa; x <= b.xb; x += 0.1) {
      for (const lane of [b.y0 + 0.5, b.y0 + 1.5]) assert.ok(far.d < x + lane && x + lane < near.d, `a car at ${x.toFixed(1)},${lane}: between its girders`);
    }
  }
  assert.ok(REACH > 0 && REACH < 0.5);
  // only those on the screen (its view, as the world's camera has it, in the map's pixels)
  const mid = (b) => iso((b.xa + b.xb) / 2, b.y0 + 1);
  const cam = ([cx, cy]) => ({ bounds: MAP, W: 400, H: 300, screenToWorld: (sx, sy) => [sx + cx - 200, sy + cy - 150] }); // (a small one)
  seeBridges(cam([1e5, 1e5]));
  assert.deepEqual(bridgeItems(), [], 'the screen elsewhere: none');
  seeBridges(cam(mid(B[2])));
  const seen = B.filter((b) => { const [x, y] = mid(b); const [cx, cy] = mid(B[2]); return Math.abs(x - cx) < 200 + 120 && Math.abs(y - cy) < 150 + 160; });
  assert.ok(seen.length >= 1 && seen.length < B.length);
  const trusses = bridgeItems().filter((it) => B.some((b) => it.d === b.xa + b.y0 || it.d === b.xb + b.y1)); // (not a rail bridge's plates)
  assert.equal(trusses.length, 2 * seen.length, 'the one in the middle of it, and any others it reaches');
  seeBridges({ bounds: MAP });
  assert.deepEqual(crossingsIn({ ...MAP, minX: -10 }), [], 'none, the map not out to it');
});

// ---------- the boats ----------

test('river: a boat, and one more for every two agents at work, up to eight', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 14, 40].map(boatsFor), [1, 1, 2, 2, 3, 3, 4, 8, 8]);
  assert.equal(MOST, 8);
});

test('river: the boats keep to it, down one side and up the other, turning at the buoys; more come in at the back edge as more work', () => {
  land(0);
  resetBoats();
  stepBoats(BOATS, 0, MAP, 10); // (a page opened with ten at work: six about it already, spread along it)
  assert.equal(BOATS.list.length, 6);
  const ys = BOATS.list.map((b) => b.y).sort((a, b) => a - b);
  assert.ok(ys.every((y, i) => !i || y - ys[i - 1] > 3), `spread along it: ${ys.map((y) => y.toFixed(1))}`);
  assert.ok(ys[0] > MAP.minY && ys[5] < MAP.maxY - SHORT);
  resetBoats();
  const turnAt = MAP.maxY - SHORT;
  let most = 0;
  const seen = { down: 0, up: 0, turned: 0, in: 0 };
  const ids = new Set();
  for (let t = 0; t < 1400; t += 0.1) { // (a boat's there and back: about five minutes)
    const busy = t < 300 ? 0 : t < 700 ? 14 : 0;
    stepBoats(BOATS, 0.1, MAP, busy);
    most = Math.max(most, BOATS.list.length);
    for (const b of BOATS.list) {
      if (!ids.has(b.n)) { ids.add(b.n); if (t > 1) { seen.in++; assert.ok(b.y < MAP.minY && b.dir === 1, 'in at the back edge, heading down'); } }
      const P = placeOf(b, turnAt);
      assert.ok(Math.abs(P.cx - centreAt(P.cy)) <= LANE + 0.02, 'on its line');
      assert.ok(LANE + 0.16 < WET, 'its hull in the water');
      assert.ok(P.cy <= turnAt + LANE + 1e-6, 'never past the buoys');
      if (b.turn != null) seen.turned++;
      else if (b.dir > 0) { seen.down++; assert.ok(P.cx < centreAt(P.cy), 'down its west side'); }
      else { seen.up++; assert.ok(P.cx > centreAt(P.cy), 'up its east side'); }
    }
    // (two the same way along it: never on top of each other)
    const lane = BOATS.list.filter((b) => b.turn == null);
    for (let i = 0; i < lane.length; i++) for (let j = i + 1; j < lane.length; j++) if (lane[i].dir === lane[j].dir) assert.ok(Math.abs(lane[i].y - lane[j].y) > 1.2, `t ${t.toFixed(1)}: apart`);
    if (t > 640 && t < 700) assert.ok(BOATS.list.length >= 6, 'with fourteen at work, more');
  }
  assert.equal(most, 8);
  assert.ok(seen.down && seen.up && seen.turned && seen.in > 5);
  assert.ok(BOATS.list.length <= 2, 'and fewer again, once the work stops: each goes off the map, and no other comes in for it');
});

test('river: drawn each frame below what stands, without fault (its ripples, the boats, the decks, the falls)', () => {
  land(0);
  resetBoats();
  seeBridges({ bounds: MAP });
  const calls = { fill: 0, stroke: 0 };
  const g = new Proxy({ canvas: { width: 1600, height: 1000 }, getTransform: () => ({ a: 0.4, d: 0.4, e: 1400, f: 100 }) }, {
    get: (t, k) => {
      if (k in t) return t[k];
      if (k === 'fill' || k === 'stroke') return () => calls[k]++;
      if (k === 'createRadialGradient' || k === 'createLinearGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
    set: (t, k, v) => ((t[k] = v), true),
  });
  for (let i = 0; i < 30; i++) drawLow(g, i / 30, 3);
  assert.ok(calls.fill > 0 && calls.stroke > 0);
  assert.equal(BOATS.list.length, 2, 'the boats stepped on');
  // with the river off the screen, nothing of it's drawn, but its boats go on
  const away = new Proxy({ ...g, getTransform: () => ({ a: 1, d: 1, e: -40000, f: -40000 }) }, { get: (t, k) => (k in t ? t[k] : g[k]) });
  const at = (b) => `${b.y},${b.turn}`; // (one turning round: still at the buoys, coming round)
  const was = BOATS.list.map(at);
  calls.fill = calls.stroke = 0;
  for (let i = 30; i < 90; i++) drawLow(away, i / 30, 3);
  assert.equal(calls.fill + calls.stroke, 0, 'none of it drawn');
  assert.ok(BOATS.list.every((b, i) => at(b) !== was[i]), 'its boats still going');
});
