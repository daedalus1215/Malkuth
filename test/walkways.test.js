// The park's walkways (PARK.md: Walkways): laid a run at a time on the grass, a square an item, and walked faster on.
import test from 'node:test';
import assert from 'node:assert/strict';
import park from '../public/themes/park.js';
import { stepCrowd } from '../public/themes/park/js/carry.js';
import { CROWDS, areaOf, walkable, WALK_REACH } from '../public/themes/park/js/crowd.js';
import { ITEMS, placeItem, removeItem, tickets, setTickets, adoptItems, syncItems, catalog, itemInfo } from '../public/themes/park/js/items.js';
import { siteAt, stationAt } from '../public/themes/park/js/placement.js';
import { ENTS } from '../public/themes/park/js/rides.js';
import { S } from '../public/themes/park/js/sprites.js';
import { linkTo, TRAVEL } from '../public/themes/park/js/visitors.js';
import { paved, PAVED_PACE, removeItems, layItems, walkwayOf, groundItem } from '../public/themes/park/js/walkways.js';
import { findWay } from '../public/themes/park/js/ways.js';
import { setClock, setGround, setWall, setBounds } from './park-setup.js';
import { mergeTowns, emptyTowns } from '../lib/towns.js';

const HOUR = 3600e3;

// a park of grass with a path down x = 0 and one area (its kiosk at 1..4 x 1..5, a chat's ride with its middle at 20, 20)
function setup({ earned = 1000 } = {}) {
  S.meta = { carousel: { kind: 'ride', fps: 8, run: 2, frames: ['idle'], index: { idle: 0 } } };
  S.state = 'ready';
  adoptItems({ opened: '2026-11-21', items: {} });
  park.showItems(true);
  setWall(1e12);
  setTickets({ prompts: 0, tools: earned });
  setGround(null);
  const sent = [];
  syncItems((patch) => sent.push(patch));
  const ride = { gx: 20 - 0.5, gy: 20 + 1.1, station: 0 };
  const plots = new Map([['/a', { ox: 0, oy: 0, ents: [ride] }]]);
  const ground = (x, y) => (x < -40 || x > 40 || y < -40 || y > 40 ? null : x === 0 ? 'path' : 'grass');
  return { ctx: { plots, ground }, sent };
}
const WALK = { kind: 'walkway' };
const lay = (ctx, stroke) => siteAt(null, [stroke.at(-1)[0] + 0.5, stroke.at(-1)[1] + 0.5], { ...ctx, item: WALK, stroke });
const row = (y, x0, x1) => Array.from({ length: x1 - x0 + 1 }, (_, i) => [x0 + i, y]);

test('walkways: in the build menu first, the cheapest, laid rather than put', () => {
  setup();
  const c = catalog();
  assert.equal(c[0].kind, 'walkway');
  assert.equal(c[0].laid, true);
  assert.equal(c[0].price, 2);
  assert.equal(c.find((x) => x.kind === 'flowers').laid, false);
  assert.equal(park.laysItem(WALK), true);
  assert.equal(park.laysItem({ kind: 'bench' }), false);
});

test('walkways: a run laid along a drag, each square that can take one; the path it joins is paving already', () => {
  const { ctx, sent } = setup({ earned: 100 }); // (200 tickets)
  // from the path at x = 0, out along y = 10 to x = 5
  const r = lay(ctx, row(10, 0, 5));
  assert.equal(r.ok, true);
  assert.equal(r.n, 5);
  assert.equal(r.cost, 10);
  assert.deepEqual(r.tiles[0], { at: [0, 10], paved: true }, 'the path: joined, not paved over');
  const ids = layItems(WALK, r.tiles);
  assert.equal(ids.length, 5);
  assert.equal(tickets().have, 190);
  assert.equal(sent.length, 1, 'one word to the server for the whole run');
  assert.equal(Object.keys(sent[0].park.items).length, 5);
  assert.ok(Object.values(sent[0].park.items).every((it) => it.kind === 'walkway' && it.built === 1e12));
  // over it again: it's there, so nothing more to lay
  const again = lay(ctx, row(10, 1, 5));
  assert.equal(again.ok, false);
  assert.ok(again.tiles.every((t) => t.paved));
  assert.deepEqual(layItems(WALK, again.tiles), []);
  // the run's squares don't block each other, and a run that doubles back counts each square once
  const back = lay(ctx, [[1, 11], [2, 11], [1, 11]]);
  assert.equal(back.n, 2);
});

test('walkways: not over the kiosk, a chat\'s ride or what you\'ve built; a run skips those squares', () => {
  const { ctx } = setup();
  placeItem({ kind: 'bench' }, [8, 10]);
  const r = lay(ctx, row(10, 6, 10));
  assert.equal(r.n, 4);
  assert.match(r.tiles.find((t) => !t.ok).why, /bench/);
  assert.match(lay(ctx, [[2, 2]]).why, /kiosk/);
  assert.match(lay(ctx, [[20, 20]]).why, /chat's ride/);
  assert.match(lay(ctx, [[99, 99]]).why, /edge/);
  layItems(WALK, r.tiles);
  // and what you build after keeps off it, as does a chat's ride put down
  assert.match(siteAt(null, [6.5, 10.5], { ...ctx, item: { kind: 'bench' } }).why, /walkway/);
  assert.match(siteAt({ a: { key: 'x' } }, [3.5, 13.5], ctx).why, /walkway/); // (its ground reaching the walk, not the bench)
});

test('walkways: not on the railway\'s line (laid round the park with a station)', () => {
  const { ctx } = setup();
  setBounds({ minX: -30, maxX: 30, minY: -30, maxY: 30 });
  const st = siteAt(null, [8, 29], { ...ctx, item: { kind: 'station' } });
  placeItem({ kind: 'station' }, st.spot);
  // (the line runs along y 28.5 there, the station's outer edge; the square in front of its door, inside, is grass)
  assert.match(lay(ctx, [[15, 28]]).why, /railway/);
  assert.equal(lay(ctx, [[15, 26]]).ok, true);
  setBounds(null);
});

test('walkways: a run longer than the tickets lays what they run to, and the rest show why not', () => {
  const { ctx } = setup({ earned: 0 }); // (the start's 100: fifty squares)
  placeItem({ kind: 'fountain' }, [30, 30]); // (60 of it: 40 left, twenty squares)
  const r = lay(ctx, row(5, 6, 35));
  assert.equal(r.n, 20);
  assert.equal(r.cost, 40);
  assert.match(r.tiles.at(-1).why, /Out of tickets/);
  assert.equal(layItems(WALK, r.tiles).length, 20);
  assert.equal(tickets().have, 0);
  assert.equal(lay(ctx, [[6, 6]]).ok, false);
});

test('walkways: a whole walkway is every square joined edge to edge; taken up, its tickets and its takings come back whole', () => {
  const { ctx, sent } = setup();
  const ids = layItems(WALK, lay(ctx, [...row(10, 5, 9), [9, 11], [9, 12]]).tiles);
  layItems(WALK, lay(ctx, row(14, 5, 6)).tiles); // (another, not joined: a row of grass between)
  layItems(WALK, lay(ctx, [[10, 13]]).tiles); // (touching at a corner only: not joined)
  assert.equal(walkwayOf(ids[0]).length, 7);
  assert.deepEqual(new Set(walkwayOf(ids[6])), new Set(ids));
  const info = itemInfo(ids[2]);
  assert.equal(info.laid, true);
  assert.equal(info.run.n, 7);
  assert.equal(info.run.price, 14);
  setWall(1e12 + 168 * HOUR); // (a week on: each square's taken in 2 x ln(1 + 1.68), just under two)
  const before = tickets().have;
  assert.ok(removeItems(walkwayOf(ids[0])));
  const last = sent.at(-1).park;
  assert.equal(Object.keys(last.items).length, 7);
  assert.ok(Object.values(last.items).every((v) => v === null));
  const kept = Object.values(last.takings).reduce((a, b) => a + b, 0);
  assert.equal(kept, Math.floor(7 * 2 * Math.log1p(1.68)), "what they'd taken in, added up before it's made whole: none lost to the squares' fractions");
  assert.ok(Math.abs(tickets().have - (before + 14)) <= 1, 'their price back, and what they took in kept (to the ticket)');
  assert.equal(walkwayOf(ids[0]).length, 0);
  assert.equal([...ITEMS.values()].filter((it) => it.kind === 'walkway').length, 3);
});

test('walkways: a Ctrl-drag takes up the squares of walkway it passes over, and their tickets come back', () => {
  const { ctx, sent } = setup();
  layItems(WALK, lay(ctx, row(10, 5, 12)).tiles);
  const before = tickets().have;
  const up = (stroke) => siteAt(null, [0, 0], { ...ctx, item: WALK, stroke, up: true });
  const r = up([[9, 9], ...row(10, 9, 11), [11, 11]]);
  assert.equal(r.up, true);
  assert.equal(r.n, 3);
  assert.equal(r.cost, -6);
  assert.equal(r.tiles.filter((t) => t.skip).length, 2, 'the grass it passed over: nothing to take up');
  assert.equal(layItems(WALK, r.tiles, { up: true }).length, 3);
  assert.equal(tickets().have, before + 6);
  assert.deepEqual(Object.values(sent.at(-1).park.items), [null, null, null]);
  assert.equal(walkwayOf([...ITEMS.keys()][0]).length, 4, 'what was one walkway is two now: 5..8, and 12');
  assert.equal(up(row(20, 0, 3)).ok, false);
  assert.deepEqual(layItems(WALK, up(row(20, 0, 3)).tiles, { up: true }), []);
});

test('walkways: a click on the ground finds the walkway there (not when what you built is hidden)', () => {
  const { ctx } = setup();
  const [id] = layItems(WALK, lay(ctx, [[12, 12]]).tiles);
  assert.equal(groundItem([12.7, 12.2])?.id, id);
  assert.equal(groundItem([13.1, 12.2]), null);
  park.showItems(false);
  assert.equal(groundItem([12.7, 12.2]), null);
  park.showItems(true);
  assert.ok(removeItem(id));
  assert.equal(groundItem([12.7, 12.2]), null);
});

test('walkways: a chat\'s ride that nobody put anywhere goes past a slot a walkway runs over', () => {
  const { ctx } = setup();
  const p = { ox: 0, oy: 0 };
  const e = { a: { key: 'nowhere' } };
  const [first, second] = [stationAt(0, e, p).at, stationAt(1, e, p).at];
  layItems(WALK, lay(ctx, [[first[0], Math.floor(first[1]) - 2]]).tiles);
  assert.deepEqual(stationAt(0, e, p).at, second);
});

test('walkways: the park\'s paths and the square are paving, and so are your walkways', () => {
  const { ctx } = setup();
  setGround(new Map([['3,3', 'path'], ['4,3', 'plaza'], ['5,3', 'grass'], ['6,3', 'yard']]));
  assert.equal(paved(3.5, 3.2), true);
  assert.equal(paved(4.1, 3.9), true);
  assert.equal(paved(5.5, 3.5), false);
  layItems(WALK, lay(ctx, [[6, 3]]).tiles);
  assert.equal(paved(6.5, 3.5), true);
  park.showItems(false);
  assert.equal(paved(6.5, 3.5), false, 'hidden: not there to walk on');
  park.showItems(true);
});

test('walkways: the quickest way over an area\'s squares goes round what can\'t be walked, and along paving when that\'s quicker', () => {
  // a 10 x 6 grid: a wall down x = 4 (but its top square), paving along y = 5
  const w = 10;
  const h = 6;
  const cost = new Float32Array(w * h).fill(1);
  for (let y = 1; y < h; y++) cost[y * w + 4] = 0;
  const G = { x0: 0, y0: 0, w, h, cost };
  const way = findWay(G, [0, 3], [9, 3]);
  assert.deepEqual(way[0], [0, 3]);
  assert.deepEqual(way.at(-1), [9, 3]);
  assert.ok(way.some(([x, y]) => x === 4 && y === 0), 'over the top of the wall');
  for (let i = 1; i < way.length; i++) {
    const [[ax, ay], [bx, by]] = [way[i - 1], way[i]];
    assert.ok(Math.abs(ax - bx) <= 1 && Math.abs(ay - by) <= 1, 'a square at a time');
    assert.ok(cost[by * w + bx] > 0, 'never through the wall');
    if (ax !== bx && ay !== by) assert.ok(cost[ay * w + bx] > 0 && cost[by * w + ax] > 0, 'never round its corner');
  }
  // no wall, paving two rows off the straight way: the way goes along it
  const open = new Float32Array(w * 5).fill(1);
  for (let x = 0; x < w; x++) open[4 * w + x] = 1 / PAVED_PACE;
  const along = findWay({ x0: 0, y0: 0, w, h: 5, cost: open }, [0, 2], [9, 2]);
  assert.ok(along.filter(([, y]) => y === 4).length >= 4, 'along the paving');
  // paving too far off to be worth it: straight there
  const far = new Float32Array(w * 7).fill(1);
  for (let x = 0; x < w; x++) far[6 * w + x] = 1 / PAVED_PACE;
  assert.ok(findWay({ x0: 0, y0: 0, w, h: 7, cost: far }, [0, 2], [9, 2]).every(([, y]) => y === 2), 'straight');
  assert.equal(findWay(G, [0, 3], [20, 3]), null, 'off the grid: no way');
});

// an area with nothing in it but its kiosk (its ground 4..14 each way), and a guest of our own walking from one side to the other
function area(key) {
  setup();
  CROWDS.clear();
  ENTS.clear();
  const p = { key, ox: 4, oy: 4, ents: [] };
  setClock(0);
  const c = stepCrowd(p);
  c.guests.length = 0;
  return { p, c };
}
function walker(c, from, to) {
  const g = { x: from[0], y: from[1], hx: 1, hy: 0, sp: 0.6, mode: 'roam', goal: to, wp: null, wpT: 0, linger: 1e9, ride: null, qi: 0,
    color: '#fff', born: 0, stay: 1e9, ph: 0, moving: false, stuck: 0, gone: false };
  c.guests.push(g);
  return g;
}
/** Steps the area till its one guest gets where it's going: how long that took, and where it went. */
function walk(p, c, g, secs = 60) {
  const trail = [];
  for (let t = 0.05; t < secs; t += 0.05) {
    setClock(t);
    stepCrowd(p);
    trail.push([g.x, g.y]);
    if (g.mode === 'stay') return { t, trail };
  }
  return { t: Infinity, trail };
}

test('walkways: a guest walks faster along one than over the grass', () => {
  let { p, c } = area('/tmp/walk-speed');
  const grass = walk(p, c, walker(c, [4.6, 12.5], [13.4, 12.5]));
  ({ p, c } = area('/tmp/walk-speed-2'));
  adoptItems({ opened: '2026-11-21', items: Object.fromEntries(row(12, 4, 13).map(([x, y], i) => [`item:w${i}`, { kind: 'walkway', at: [x, y] }])) });
  const paving = walk(p, c, walker(c, [4.6, 12.5], [13.4, 12.5]));
  assert.ok(Number.isFinite(grass.t) && Number.isFinite(paving.t), 'both get there');
  assert.ok(grass.t / paving.t > 1.4, `quicker on the walkway (${grass.t.toFixed(1)} s on grass, ${paving.t.toFixed(1)} s on paving)`);
});

test('walkways: a guest goes out of its way to walk one, when that\'s quicker, and not when it isn\'t', () => {
  const items = (y) => Object.fromEntries(row(y, 4, 13).map(([x, yy], i) => [`item:w${i}`, { kind: 'walkway', at: [x, yy] }]));
  let { p, c } = area('/tmp/walk-route');
  adoptItems({ opened: '2026-11-21', items: items(12) }); // (two rows below its straight way)
  const g = walker(c, [4.6, 10.5], [13.4, 10.5]);
  const near = walk(p, c, g);
  assert.ok(Number.isFinite(near.t), 'it gets there');
  const on = near.trail.filter(([, y]) => y >= 12 && y < 13).length;
  assert.ok(on > near.trail.length * 0.4, `most of the way on the walkway (${on} of ${near.trail.length})`);
  ({ p, c } = area('/tmp/walk-route-2'));
  adoptItems({ opened: '2026-11-21', items: items(13) }); // (three rows below: a longer way round than it saves)
  const far = walk(p, c, walker(c, [4.6, 10.5], [13.4, 10.5]));
  assert.ok(far.trail.every(([, y]) => y < 12), 'straight there');
});

test('walkways: guests in an area stroll along them now and then', () => {
  const { p } = area('/tmp/walk-stroll');
  adoptItems({ opened: '2026-11-21', items: Object.fromEntries(row(12, 4, 13).map(([x, y], i) => [`item:w${i}`, { kind: 'walkway', at: [x, y] }])) });
  CROWDS.clear();
  let stood = 0;
  for (let t = 0; t < 300; t += 0.05) {
    setClock(t);
    for (const g of stepCrowd(p).guests) if (!g.moving && g.mode === 'stay' && g.y >= 12 && g.y < 13) stood++;
  }
  assert.ok(stood > 0, 'someone stopped on the walkway a while');
});

test('walkways: the server keeps them to a cap of their own, apart from the rest\'s', () => {
  const items = Object.fromEntries(Array.from({ length: 500 }, (_, i) => [`item:t${i}`, { kind: 'tree', at: [i, 0] }]));
  let t = mergeTowns(emptyTowns(), { park: { items } }).towns;
  const walks = Object.fromEntries(Array.from({ length: 3010 }, (_, i) => [`item:w${i}`, { kind: 'walkway', at: [i % 100, 1 + Math.floor(i / 100)] }]));
  t = mergeTowns(t, { park: { items: walks } }).towns;
  const kinds = Object.values(t.park.items).map((it) => it.kind);
  assert.equal(kinds.filter((k) => k === 'tree').length, 500);
  assert.equal(kinds.filter((k) => k === 'walkway').length, 3000);
  // one taken up makes room for one more
  t = mergeTowns(t, { park: { items: { 'item:w0': null, 'item:w3005': { kind: 'walkway', at: [5, 90] } } } }).towns;
  assert.equal(Object.values(t.park.items).filter((it) => it.kind === 'walkway').length, 3000);
  assert.ok(t.park.items['item:w3005']);
});

// ---------- out along a walkway, and over to another area by one ----------
const walkway = (squares, more = {}) => adoptItems({ opened: '2026-11-21', items: { ...Object.fromEntries(squares.map(([x, y]) => [`item:w${x}x${y}`, { kind: 'walkway', at: [x, y] }])), ...more } });
const BENCH = { 'item:far': { kind: 'bench', at: [25, 8] } }; // (well past the area's ground: only a walkway takes its guests there)

test('walkways: an area\'s ground reaches out along a walkway joined to it, to what\'s at its end, and no further', () => {
  const { p } = area('/tmp/walk-out');
  assert.equal(areaOf(p).items.length, 0, 'the bench is too far off to visit, with no walkway');
  walkway(row(8, 13, 24), BENCH);
  const A = areaOf(p);
  assert.ok(A.walks.some(([x, y]) => x === 24 && y === 8), 'out to its end');
  assert.deepEqual(A.items.map((it) => it.id), ['item:far'], 'and the bench there is somewhere to go');
  assert.equal(walkable(A, 20.5, 8.5), true, 'on the walkway');
  assert.equal(walkable(A, 20.5, 9.5), false, 'not the grass beside it');
  assert.equal(walkable(A, 25.5, 9.2), true, 'by the bench, where a guest sits');
  // a walkway that isn't joined to it (a square of grass between) isn't its
  walkway([...row(8, 15, 24)], BENCH);
  assert.equal(areaOf(p).walks.length, 0);
  assert.equal(areaOf(p).items.length, 0);
});

test(`walkways: out to ${WALK_REACH} squares past the area's ground, and cut, the far piece isn't its any more`, () => {
  const { p } = area('/tmp/walk-reach');
  walkway(row(8, 13, 13 + WALK_REACH + 5));
  const far = (A) => Math.max(...A.walks.map(([x]) => x));
  assert.equal(far(areaOf(p)), 13 + WALK_REACH, 'as far as the reach');
  walkway([...row(8, 13, 17), ...row(8, 19, 24)], BENCH); // (a square taken up at 18)
  const A = areaOf(p);
  assert.equal(far(A), 17);
  assert.equal(A.items.length, 0, 'nor the bench past the cut');
  assert.equal(walkable(A, 20.5, 8.5), false);
});

test('walkways: guests walk out along one to sit on a bench only it reaches, and keep to it out there', () => {
  const { p } = area('/tmp/walk-bench');
  walkway(row(8, 13, 24), BENCH);
  CROWDS.clear();
  let sat = 0;
  let out = 0;
  for (let t = 0; t < 400; t += 0.05) {
    setClock(t);
    const c = stepCrowd(p);
    for (const g of c.guests) {
      if (!g.moving && Math.hypot(g.x - 25.5, g.y - 9.15) < 0.5) sat++;
      if (g.x > 14.2) {
        out++;
        assert.ok(walkable(c.A, g.x, g.y), `out past its ground, a guest stays on the walkway or by the bench (${g.x.toFixed(2)}, ${g.y.toFixed(2)})`);
      }
    }
  }
  assert.ok(out > 0, 'someone went out along it');
  assert.ok(sat > 0, 'someone sat on the far bench');
});

// two areas side by side (their ground 4..14 and 23..33 across), and a walkway between them along y = 8
function twoAreas(squares) {
  setup();
  CROWDS.clear();
  ENTS.clear();
  walkway(squares);
  const a = { key: '/tmp/walk-a', ox: 4, oy: 4, ents: [] };
  const b = { key: '/tmp/walk-b', ox: 23, oy: 4, ents: [] };
  setClock(0);
  return { a, b, ca: stepCrowd(a), cb: stepCrowd(b) };
}

test('walkways: a visitor walks over to another area along one that joins the two, into it where they meet', () => {
  const { a, b, ca, cb } = twoAreas(row(8, 13, 23));
  const g = walker(ca, [12.5, 8.5], null);
  const at = linkTo(ca, ca.A, g, b.key);
  assert.deepEqual(at, [23.5, 8.5], 'the square of it in the other area');
  Object.assign(g, { mode: 'leave', travel: b.key, goal: at, link: true, color: '#abcdef' });
  const before = cb.guests.length;
  let t = 0;
  for (; t < 60 && !g.gone; t += 0.05) {
    setClock(t);
    stepCrowd(a);
    stepCrowd(b);
    if (!g.gone && g.x > 14.2) assert.ok(walkable(ca.A, g.x, g.y), 'on the walkway');
  }
  assert.ok(g.gone, 'it got there');
  assert.equal(TRAVEL.length, 0, 'not by the square and the fountain');
  const v = cb.guests.find((o) => o.color === '#abcdef');
  assert.ok(v?.visitor, 'one of that area\'s crowd now');
  assert.equal(cb.guests.length, before + 1);
  assert.ok(t < 20, `quicker than the way round (${t.toFixed(1)} s)`);
});

test('walkways: one that stops short of the other area, or is hidden, takes no visitor over', () => {
  let { b, ca } = twoAreas(row(8, 13, 18));
  assert.equal(linkTo(ca, ca.A, walker(ca, [12.5, 8.5], null), b.key), null);
  ({ b, ca } = twoAreas(row(8, 13, 23)));
  park.showItems(false);
  setClock(0.05);
  stepCrowd({ key: '/tmp/walk-b', ox: 23, oy: 4, ents: [] });
  const A = stepCrowd({ key: '/tmp/walk-a', ox: 4, oy: 4, ents: [] }).A;
  assert.equal(linkTo(ca, A, walker(ca, [12.5, 8.5], null), b.key), null);
  park.showItems(true);
});

test('walkways: guests visiting the next area go by a walkway that joins them, and now and then by the fountain still', () => {
  const { a, b, ca, cb } = twoAreas(row(8, 13, 23));
  for (const g of ca.guests) { g.born = -1e4; g.stay = 1e9; } // (been there a while: ready to go and see the other)
  let walked = 0;
  const seen = new Set(cb.guests);
  for (let t = 0.05; t < 600; t += 0.05) {
    setClock(t);
    stepCrowd(a);
    stepCrowd(b);
    for (const g of cb.guests) {
      if (seen.has(g)) continue;
      seen.add(g);
      if (g.visitor && Math.hypot(g.x - 23.5, g.y - 8.5) < 1) walked++;
    }
  }
  assert.ok(walked > 0, 'someone came over by the walkway');
});
