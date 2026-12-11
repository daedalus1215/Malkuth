// The City's infrastructure to build: pylons that string themselves together with cables, a wind turbine whose
// blades turn while agents work, a construction site whose crane and digger work while they do, a substation the
// lines come in to, and a nuclear plant whose towers steam the harder the more agents work. What they look like is
// checked in a real browser; these check how they behave, and that each draws.
import test from 'node:test';
import assert from 'node:assert/strict';
import '../public/themes/city.js'; // (City's sheet known, as in the app: what each piece does, on its card)
import { ITEMS, catalog, adoptItems, syncItems, siteAt, placeItem, turnItem, removeItem, itemInfo, drawItem, drawGhost, builtItems,
  hear, sizeOf, setWall as setCityWall } from '../public/themes/city/js/build.js';
import { INFRA, REACH, spinFor, rotorAt, SPIN, SPIN_S, TURN, stirring, workAt, WORK, LIFT_S, liftAt, digAt, steamFor, steamAt, STEAM,
  grid, netOf, linksOf, armOf, ghostGrid, sagOf, PILE, FRAME, PIT, DIGGER, diggerArm, slewAt, HIGH, PILE_Z, DROP_Z, hearWork } from '../public/themes/city/js/infra.js';
import { iso } from '../public/draw.js';
import { update } from '../public/themes/city/js/light.js';
import { landOf, noLand } from '../public/themes/city/js/country.js';
import { chooseZone } from '../public/themes/city/js/zones.js';
import { setTickets } from '../public/tickets.js';
import { adoptItems as adoptPark, setWall as setParkWall } from '../public/themes/park/js/items.js';
import { mergeTowns, emptyTowns } from '../lib/towns.js';

// (a map of lawn from -60 to 60, the civic square paved, as the city build tests have it; the clocks stopped)
const ground = (x, y) => (Math.abs(x) > 60 || Math.abs(y) > 60 ? null : x >= -1 && x <= 2 && y >= -1 && y <= 2 ? 'plaza' : 'grass');
const block = { key: '/p/one', name: 'one', ox: 8, oy: -4 };
const ctx = (item) => ({ plots: new Map([[block.key, block]]), ground, item });
const T0 = Date.parse('2026-11-27T12:00:00');
function fresh() {
  setCityWall(() => T0);
  setParkWall(() => T0);
  adoptItems({}, { park: { opened: '2026-11-20' } });
  adoptPark({ opened: '2026-11-20', items: {} });
  setTickets({ prompts: 0, tools: 20000 });
  syncItems(() => {});
  hearWork(0);
  SPIN.clear();
  WORK.clear();
  STEAM.clear();
}
const world = (states, t) => ({ t, wake(ms) { this.woken = (this.woken || 0) + 1; }, ents: new Map(Object.entries(states).map(([id, vs], i) => [id, { id, station: i, a: { vs, title: id } }])) });
// (a lawn cell of the map, clear of streets: the squares 20 to 29 each way; and one more, the next cell over)
const put = (kind, x, y) => placeItem({ kind }, [x, y]);
const near = (id) => linksOf(id).map((l) => l.id).sort();

// a canvas that draws nothing, and counts what it was asked to fill and stroke, and what with
const recorder = () => {
  const o = { globalAlpha: 1, fills: [], strokes: 0 };
  return new Proxy(o, {
    get: (t, k) => {
      if (k in t) return t[k];
      if (k === 'fill') return () => t.fills.push(t.fillStyle);
      if (k === 'stroke') return () => t.strokes++;
      if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
    set: (t, k, v) => ((t[k] = v), true),
  });
};
/** Runs f with the clock at hour h (light.js reads the hour off the clock: its darkness, for everything drawn). */
function atHour(h, f) {
  const Real = Date;
  globalThis.Date = class extends Real { constructor(...a) { super(...(a.length ? a : [Real.parse(`2026-11-27T${String(h).padStart(2, '0')}:00:00`)])); } };
  try { update(); } finally { globalThis.Date = Real; }
  try { f(); } finally { update(); }
}

// (heavy pieces go on industrial land; these put them on a cell zoned industrial, the land all built up round it)
const estate = (ci, cj, on = true) => {
  if (on) landOf({ plots: ctx({}).plots, slots: Array.from({ length: 289 }, (_, i) => [(i % 17) - 8, Math.floor(i / 17) - 8]), allTime: { all: 1e12 } });
  chooseZone(`cell:${ci},${cj}`, on ? 'industry' : 'downtown');
  if (!on) noLand();
};

test('city infra: five pieces in a row of their own, cheapest first; on the lawns like the rest, and none turns', () => {
  fresh();
  const row = catalog().filter((c) => c.group === 'Infrastructure');
  assert.deepEqual(row.map((c) => [c.kind, c.price]), [['pylon', 15], ['turbine', 70], ['site', 140], ['substation', 180], ['nuclear', 450]]);
  assert.deepEqual(Object.keys(INFRA).map(sizeOf), [1, 1, 2, 2, 3], 'a pylon and a turbine a square, a site and a substation two, a plant three');
  estate(2, 2); // (a plant, a turbine and a substation on industrial land: zoning.js)
  for (const kind of Object.keys(INFRA)) {
    const n = sizeOf(kind);
    assert.equal(siteAt(null, [22 + n / 2, 22 + n / 2], ctx({ kind })).ok, true, `${kind}: on a lawn`);
    assert.match(siteAt(null, [18.5, 22.5], ctx({ kind })).why, /street/, `${kind}: not in the street`);
    assert.match(siteAt(null, [12, 0], ctx({ kind })).why, /block/, `${kind}: not on a block`);
    const id = put(kind, 22, 22);
    assert.ok(id, `${kind}: put up`);
    assert.equal(turnItem(id), false, `${kind}: doesn't turn`);
    assert.equal(itemInfo(id).turns, undefined);
    removeItem(id);
  }
  estate(2, 2, false);
});

test("city infra: a turbine's blades turn while agents work, faster the more there are, and slow to a stop when none do", () => {
  fresh();
  assert.equal(spinFor(0), 0, 'none at work: still');
  for (let n = 1; n < 12; n++) assert.ok(spinFor(n + 1) > spinFor(n) && spinFor(n) > 0.8, 'faster with each more at work');
  assert.ok(spinFor(100) < 3, 'never a blur');
  let t = 0;
  const first = rotorAt('w', t, 0);
  assert.deepEqual([first.v, first.a >= 0 && first.a < TURN], [0, true], 'a new one, with nobody at work: still, at a turn of its own');
  for (; t < 1; t += 0.05) rotorAt('w', t, 3);
  const early = rotorAt('w', t, 3).v;
  assert.ok(early > 0.1 && early < spinFor(3) * 0.4, `getting going: ${early}`);
  for (; t < 20; t += 0.05) rotorAt('w', t, 3);
  assert.ok(Math.abs(rotorAt('w', t, 3).v - spinFor(3)) < 0.01, 'up to speed');
  const a0 = rotorAt('w', t, 3).a;
  t += 0.05;
  const now = rotorAt('w', t, 3);
  assert.ok(Math.abs(((now.a - a0 + TURN) % TURN) - now.v * 0.05) < 1e-9, 'turning at it');
  hearWork(0);
  t += 0.05;
  rotorAt('w', t);
  assert.ok(SPIN.get('w').v > 1 && stirring(t), 'they stop: it slows, not all at once, and the map keeps smooth for it');
  for (const end = t + SPIN_S * 6; t < end; t += 0.05) rotorAt('w', t);
  const still = rotorAt('w', t);
  assert.equal(still.v, 0, 'and stops');
  assert.equal(stirring(t), false, 'still: the map can rest');
  const a = still.a;
  t += 5;
  assert.equal(rotorAt('w', t).a, a, 'where it stopped');
  SPIN.set('gone', { v: 2, a: 0, t: 0 });
  assert.equal(stirring(t), false, 'one taken down (not drawn lately) keeps nothing awake');
  hearWork(2);
  assert.equal(stirring(t), false, 'nor while agents work (the map is smooth for them anyway)');
});

test('city infra: hearing the agents sets the turbines turning, and keeps the map smooth while one slows after they stop', () => {
  fresh();
  const id = put('turbine', 22, 22);
  hear(world({ a: 'tool', b: 'thinking', c: 'idle' }, 0));
  for (let t = 0; t < 10; t += 0.1) drawItem(recorder(), 'turbine', [22, 22], t, { id });
  assert.ok(SPIN.get(id).v > spinFor(2) * 0.9, 'two at work: turning');
  const w = world({ a: 'idle', b: 'done', c: 'idle' }, 10);
  hear(w);
  assert.ok(w.woken > 0, 'they stop: the map wakes for it');
  for (let t = 10; t < 40; t += 0.1) drawItem(recorder(), 'turbine', [22, 22], t, { id });
  const w2 = world({ a: 'idle' }, 40);
  hear(w2);
  assert.equal(SPIN.get(id).v, 0);
  assert.equal(w2.woken, undefined, 'stopped: no more');
});

test('city infra: pylons string themselves together: each to its nearest within four squares, every run one line, never a loop', () => {
  fresh();
  // a line spaced 2, 3, 2: each one's nearest alone would leave it in two pieces; strung, it's one line
  const [a, b, c, d] = [[20, 22], [22, 22], [25, 22], [27, 22]].map(([x, y]) => put('pylon', x, y));
  assert.deepEqual(near(a), [b]);
  assert.deepEqual(near(b), [a, c].sort());
  assert.deepEqual(near(c), [b, d].sort());
  assert.equal(grid().links.length, 3, 'four in a line: three spans');
  const far = put('pylon', 32, 22);
  assert.deepEqual(near(far), [], 'five squares on: too far');
  const diag = put('pylon', 31, 26);
  assert.ok(near(diag).includes(far), 'its nearest, four squares up');
  assert.ok(near(diag).includes(d), 'and four on diagonally from the line: within reach, so the two runs are joined in one');
  fresh();
  // a block of nine a square apart: a tree, eight spans, every one joined, and none round in a loop
  const ids = [];
  for (let x = 0; x < 3; x++) for (let y = 0; y < 3; y++) ids.push(put('pylon', 40 + x, 40 + y));
  const net = grid();
  assert.equal(net.links.length, 8, 'nine: eight spans, so no loop');
  const seen = new Set([0]);
  for (let grew = true; grew;) { grew = false; for (const [i, j] of net.links) { if (seen.has(i) !== seen.has(j)) { seen.add(i); seen.add(j); grew = true; } } }
  assert.equal(seen.size, 9, 'all of them one network');
  // each one's nearest is among what it's strung to
  for (const N of net.nodes) {
    const others = net.nodes.filter((o) => o !== N).map((o) => Math.hypot(o.c[0] - N.c[0], o.c[1] - N.c[1]));
    const nearest = Math.min(...others);
    assert.ok(linksOf(N.id).some((l) => { const o = net.nodes[net.byId.get(l.id)]; return Math.abs(Math.hypot(o.c[0] - N.c[0], o.c[1] - N.c[1]) - nearest) < 1e-9; }), 'its nearest among them');
  }
});

test('city infra: pylons wire into a substation or a nuclear plant within four squares, but never one straight to another', () => {
  fresh();
  const sub = put('substation', 20, 20);
  const p = put('pylon', 25, 20);
  assert.deepEqual(near(p), [sub], 'four squares from its side: wired in');
  assert.match(itemInfo(sub).says, /1 line in/);
  removeItem(p);
  const p2 = put('pylon', 26, 20);
  assert.deepEqual(near(p2), [], 'five: not');
  assert.match(itemInfo(sub).says, /no line in/);
  removeItem(p2);
  const plant = put('nuclear', 23, 20);
  assert.deepEqual(near(sub), [], 'a substation by a plant: no cable between them without a pylon');
  const q = put('pylon', 22, 23);
  assert.deepEqual(near(q), [plant, sub].sort(), 'a pylon by both: wired into each');
  assert.match(itemInfo(plant).says, /steam.*1 line out/);
});

test('city infra: each pylon faces along its line, its arms square across it; a corner faces halfway round', () => {
  fresh();
  const along = (a) => ((a % Math.PI) + Math.PI) % Math.PI; // (the way it points, either end)
  const [a, b, c] = [[20, 20], [23, 20], [26, 20]].map(([x, y]) => put('pylon', x, y));
  for (const id of [a, b, c]) assert.ok(Math.abs(along(armOf(id)) - Math.PI / 2) < 1e-9, 'a line along x: its arms along y');
  const d = put('pylon', 26, 23); // (and on round the corner, along y)
  assert.ok(Math.abs(along(armOf(c)) - (3 * Math.PI) / 4) < 1e-9, `the corner: halfway between (${armOf(c)})`);
  assert.ok(Math.abs(along(armOf(d))) < 1e-9 || Math.abs(along(armOf(d)) - Math.PI) < 1e-9, 'the next: its arms along x');
  const lone = put('pylon', 40, 40);
  assert.ok(Number.isFinite(armOf(lone)), 'one on its own: some way');
});

test('city infra: the cables: five wires a span, each from the same arm it ends at, left to left, sagging between, in pieces at their depths', () => {
  fresh();
  const ids = [[20, 20], [23, 20], [26, 21]].map(([x, y]) => put('pylon', x, y));
  const net = grid();
  assert.equal(net.spans.length, 2);
  for (const s of net.spans) {
    assert.equal(s.wires.length, 5, 'four conductors and the earth wire');
    for (const [w, pts] of s.wires.entries()) {
      const [p, q] = [s.ends[0][w], s.ends[1][w]];
      const i = Math.floor(pts.length / 2);
      const k = i / (pts.length - 1);
      const straight = iso(p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, p[2] + (q[2] - p[2]) * k);
      assert.ok(pts[i][1] - straight[1] > 7, `sagging in the middle, a span of three squares or so: ${pts[i][1] - straight[1]}`);
      assert.ok(Math.abs(pts[i][1] - straight[1] - sagOf(s.len) * 4 * k * (1 - k)) < 1e-9);
      assert.deepEqual(pts[0], iso(...p));
      assert.deepEqual(pts.at(-1), iso(...q));
    }
    const [da, db] = [s.a, s.b].map((id) => { const N = net.nodes[net.byId.get(id)]; return N.c[0] + N.c[1]; });
    assert.ok(s.depth.every((d, j) => d > Math.min(da, db) && d < Math.max(da, db) && (!j || d > s.depth[j - 1] === db > da)), 'each piece at its depth along it');
  }
  // at the middle pylon, each of the two spans' wires hang from the same place: they never cross over it
  const mid = ids[1];
  const at = (s) => (s.a === mid ? s.ends[0] : s.ends[1]);
  const [s0, s1] = net.spans;
  for (let w = 0; w < 5; w++) assert.ok(Math.hypot(at(s0)[w][0] - at(s1)[w][0], at(s0)[w][1] - at(s1)[w][1]) < 0.12, `wire ${w}: on the same arm both sides`);
  // drawn with what's built, in pieces, each nothing to click
  const pieces = builtItems().filter((it) => it.draw(recorder(), 0) === null);
  assert.ok(pieces.length >= net.spans.reduce((n, s) => n + s.depth.length, 0));
});

test("city infra: a line into a gantry keeps each wire to its own side, whichever way the gantry's beam runs", () => {
  fresh();
  // a pylon north of a substation, a little west of its gantry's middle: its beam along x, the pylon's arms along x
  // too, but pointing the other way round (they're turned half round from its line, and its line leans the other way)
  const sub = put('substation', 20, 24);
  const p = put('pylon', 20, 20);
  assert.ok(Math.cos(armOf(p)) < -0.9, `its arms pointing west: ${armOf(p)}`);
  const [s] = grid().spans;
  const N = (id) => grid().nodes[grid().byId.get(id)];
  const [atSub, atP] = s.a === sub ? s.ends : [s.ends[1], s.ends[0]];
  for (let w = 0; w < 4; w++) {
    const [a, b] = [atSub[w][0] - N(sub).c[0], atP[w][0] - N(p).c[0]];
    assert.ok(Math.sign(a) === Math.sign(b), `wire ${w}: on the same side at both ends (${a.toFixed(2)}, ${b.toFixed(2)})`);
  }
});

test('city infra: taking a pylon down, or moving one, strings the rest again; while putting one up, its ghost shows how', () => {
  fresh();
  const [a, b, c] = [[20, 20], [23, 20], [26, 20]].map(([x, y]) => put('pylon', x, y));
  removeItem(b);
  assert.deepEqual(near(a), [], 'its middle gone: six apart, not strung');
  const b2 = put('pylon', 23, 21);
  assert.deepEqual(near(a), [b2]);
  placeItem({ id: b2 }, [23, 30]);
  assert.deepEqual(near(a), [], 'moved off: unstrung');
  const ghost = ghostGrid('pylon', [23, 20]);
  const g = ghost.nodes[ghost.byId.get('ghost')];
  assert.deepEqual(ghost.near[ghost.byId.get('ghost')].map((j) => ghost.nodes[j].id).sort(), [a, c].sort(), 'its ghost between them: strung to both');
  assert.ok(Math.abs(Math.cos(g.arm)) < 1e-9, 'facing along them');
  const tg = ghostGrid('turbine', [22, 21]); // (a turbine joins the grid, by its own cable to the nearest pylon)
  assert.deepEqual(tg.near[tg.byId.get('ghost')].map((j) => tg.nodes[j].id), [a], 'a turbine: its cable to the one pylon nearest');
  assert.equal(ghostGrid('site', [23, 20]), null, 'a site: not on the grid');
  const r = recorder();
  drawGhost(r, null, [23, 20], true, { item: { kind: 'pylon' } });
  assert.ok(r.strokes > 3, 'its ghost drawn, and its cables');
  assert.equal(grid().links.length, 0, "and nothing's strung till it's put up");
});

test('city infra: the construction site works while agents do, and stops where it is when they stop', () => {
  fresh();
  // its crane through a load: down on the pile, up with it, over to the frame, down, up empty, and back
  const at = (k) => liftAt(k);
  assert.deepEqual([at(0).s, at(0).z, at(0).load], [0, HIGH, false]);
  assert.deepEqual([at(0.11).s, at(0.13).load], [0, true], 'over the pile: hooked on');
  assert.ok(Math.abs(at(0.12).z - PILE_Z) < 0.5, 'down on it');
  assert.ok(at(0.4).s > 0 && at(0.4).s < 1 && at(0.4).load, 'slewing over with it');
  assert.ok(at(0.56).load && at(0.56).s === 1 && at(0.56).z < HIGH && at(0.56).z > DROP_Z, 'let down onto the frame, still on its hook');
  assert.ok(Math.abs(at(0.62).z - DROP_Z) < 0.5 && at(0.6).s === 1, 'set down on the frame');
  assert.equal(at(0.65).load, false, 'and let go');
  assert.ok(at(0.8).s < 1 && at(0.8).s > 0 && !at(0.8).load, 'back, empty');
  for (let k = 0; k < 1; k += 0.01) assert.ok(at(k).z >= PILE_Z - 1e-9 && at(k).z <= HIGH + 1e-9);
  // where its trolley is: over the pile's next load, and over the frame's middle; a load sits on each
  const [p, f] = [slewAt(0).under, slewAt(1).under];
  assert.ok(Math.hypot(p[0] - PILE[0] - 0.1, p[1] - PILE[1] - 0.04) < 1e-9, 'over the pile');
  assert.ok(Math.hypot(f[0] - (FRAME[0] + FRAME[2]) / 2, f[1] - (FRAME[1] + FRAME[3]) / 2) < 1e-9, 'over the frame');
  assert.equal(PILE_Z - 8, 2, "a load's foot on the pile's pallet");
  assert.equal(DROP_Z - 8, 42, "and on the frame's top slab");
  // its jib swings across the view, not end on to you: from the left of its mast on the screen to the right
  const [sp, sf] = [slewAt(0), slewAt(1)].map(({ a }) => iso(Math.cos(a), Math.sin(a)));
  assert.ok(sp[0] < -25 && sf[0] > 25 && Math.abs(sp[1]) < 12 && Math.abs(sf[1]) < 12, `across: ${sp} ${sf}`);
  // its digger's bucket goes down into its pit
  let low = null;
  for (let q = 0; q < 1; q += 0.01) { const tip = diggerArm(...DIGGER, digAt(q))[2]; if (!low || tip[2] < low[2]) low = tip; }
  assert.ok(low[2] < 2, `down to the pit's floor: ${low[2]}`);
  assert.ok(low[0] > PIT[0] && low[0] < PIT[2] && low[1] > PIT[1] && low[1] < PIT[3], `in the pit: ${low}`);
  // at work while agents are; still where it stopped when they aren't
  let t = 0;
  workAt('s', t, 0);
  const p0 = WORK.get('s').p;
  for (; t < 10; t += 0.1) workAt('s', t, 0);
  assert.equal(WORK.get('s').p, p0, 'nobody at work: still');
  for (; t < 10 + LIFT_S; t += 0.1) workAt('s', t, 4);
  const p1 = WORK.get('s').p;
  assert.ok(p1 - p0 > 0.85 && p1 - p0 < 1, `a load a ${LIFT_S} s, once going: ${p1 - p0}`);
  for (; t < 40; t += 0.1) workAt('s', t, 0);
  const p2 = WORK.get('s').p;
  for (; t < 60; t += 0.1) workAt('s', t, 0);
  assert.equal(WORK.get('s').p, p2, 'they stop: so does it, where it is');
  assert.ok(p2 - p1 < 0.15, 'not long after');
});

test('city infra: a nuclear plant steams the harder the more agents work, slowly, and never goes cold', () => {
  fresh();
  assert.ok(steamFor(0) > 0.2, 'some, with nobody at work: it runs day and night');
  for (let n = 0; n < 10; n++) assert.ok(steamFor(n + 1) > steamFor(n));
  assert.ok(steamFor(100) <= 1);
  let t = 0;
  assert.equal(steamAt('n', t, 0), steamFor(0));
  for (; t < 3; t += 0.1) steamAt('n', t, 6);
  const v = steamAt('n', t, 6);
  assert.ok(v > steamFor(0) && v < steamFor(6) * 0.8, `rising, slowly: ${v}`);
});

test('city infra: each draws by day and at night, in colours, with its ground, anywhere on the map, and as a ghost', () => {
  fresh();
  hearWork(3);
  const [sub] = [put('substation', 30, 30), put('pylon', 33, 30), put('pylon', 36, 31), put('nuclear', 38, 30)];
  assert.ok(sub && grid().links.length === 3);
  for (const hour of [13, 22]) {
    atHour(hour, () => {
      for (const kind of Object.keys(INFRA)) {
        for (const at of [[22, 22], [-40, -40], [44, -20]]) {
          const r = recorder();
          const hit = drawItem(r, kind, at, 12.3, { id: `${kind}:${at}` });
          assert.ok(r.fills.length > 4, `${kind} at ${hour}:00: drawn`);
          assert.ok(r.fills.every((f) => typeof f === 'string' || (f && typeof f === 'object')), `${kind} at ${hour}:00: every fill a colour`);
          assert.ok(hit.y1 > hit.y0 + 30 && hit.x1 > hit.x0, `${kind}: a hit box`);
        }
        const g = recorder();
        drawGhost(g, null, [22, 22], true, { item: { kind } });
        assert.ok(g.fills.length > 4, `${kind}: its ghost`);
      }
      for (const it of builtItems()) it.draw(recorder(), 3);
    });
  }
});

test("city infra: its card says what it does: the agents at work, and what it's strung to", () => {
  fresh();
  const ids = Object.fromEntries(['turbine', 'site', 'pylon'].map((k, i) => [k, put(k, 20 + i * 6, 20)]));
  ids.nuclear = put('nuclear', 40, 20);
  hear(world({ a: 'idle' }, 0));
  assert.match(itemInfo(ids.turbine).says, /still/);
  assert.match(itemInfo(ids.site).says, /quiet/);
  assert.match(itemInfo(ids.pylon).says, /nothing to string to/);
  assert.match(itemInfo(ids.nuclear).says, /no agents at work/);
  hear(world({ a: 'tool', b: 'thinking' }, 1));
  assert.match(itemInfo(ids.turbine).says, /2 agents at work/);
  assert.match(itemInfo(ids.site).says, /at work/);
  const p2 = put('pylon', 34, 21);
  assert.match(itemInfo(ids.pylon).says, /strung to one neighbour/);
  assert.match(itemInfo(p2).says, /strung to/);
});

test('city infra: kept on the server with the town, as the rest are', () => {
  const items = { 'item:aaaaaaaaaa': { kind: 'nuclear', at: [3, 4], built: 1, rev: 1 }, 'item:bbbbbbbbbb': { kind: 'pylon', at: [8, 4], built: 1, rev: 1 } };
  const t = mergeTowns(emptyTowns(), { city: { items } }).towns;
  assert.deepEqual(Object.values(t.city.items).map((it) => it.kind).sort(), ['nuclear', 'pylon']);
  const net = netOf(Object.entries(t.city.items).map(([id, it]) => ({ id, ...it })));
  assert.equal(net.links.length, 1, 'and strung the same on every page that has it');
});
