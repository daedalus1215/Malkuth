// Power from the grid: the nuclear plant, the wind turbines strung to a pylon (while agents work) and an
// industrial block's power station (while its agent works) feed the blocks along their lines; a block's on a line
// with a pylon within four squares of its edge or a substation within eight. A block that's powered is lit up after
// dark; one that isn't looks as it always did. What it looks like is checked in a real browser; these check the rules,
// that it's worked out only when something changes, what the cards say, and what's drawn.
import test from 'node:test';
globalThis.Path2D = class { n = 0; moveTo() { this.n++; } lineTo() {} closePath() {} rect() { this.n++; } }; // (counting its shapes: a tower's windows)
import assert from 'node:assert/strict';
import '../public/themes/city.js'; // (City's sheet known, as in the app: what each piece does, on its card)
import { netOf, adoptGrid, grid, cablePieces, tapOf, TAP_Z } from '../public/themes/city/js/infra.js';
import { powerOf, hearPower, resetPower, powerRuns, lotPower, powered, powerSays, PYLON_REACH, SUB_REACH } from '../public/themes/city/js/power.js';
import { plotScenery } from '../public/themes/city/js/block.js';
import { drawTower, floodlight } from '../public/themes/city/js/tower.js';
import { drawStation } from '../public/themes/city/js/skyline.js';
import { update } from '../public/themes/city/js/light.js';
import { chooseZone } from '../public/themes/city/js/zones.js';
import { adoptItems, itemInfo, setWall } from '../public/themes/city/js/build.js';

// (a block in the cell east of the square: its squares 8 to 17 across, -4 to 5 down; and one more, the cell south)
const A = { key: '/p/one', name: 'one', ox: 8, oy: -4 };
const B = { key: '/p/two', name: 'two', ox: -4, oy: 8 };
const C = { key: '/p/three', name: 'three', ox: 20, oy: 8 };
let N = 0;
const at = (kind, x, y) => ({ id: `${kind}:${++N}`, kind, at: [x, y] });
const run = (items, { plots = [A], stations, busy = 0 } = {}) => powerOf({ net: netOf(items), plots, stations, busy });
const keys = (P) => [...P.lots.keys()].sort();

test('city power: the nuclear plant powers a block through a pylon within four squares of its edge, never five', () => {
  const nuke = at('nuclear', 24, -2);
  for (const [x, on] of [[20, true], [21, true], [22, false]]) {
    const pylon = at('pylon', x, 0);
    const P = run([nuke, pylon]);
    const gap = x - (A.ox + 10) + 1;
    assert.equal(P.lots.has(A.key), on, `a pylon ${gap} squares off: ${on ? 'powered' : 'not'}`);
    if (on) {
      assert.deepEqual(P.lots.get(A.key).feeds.map((s) => s.kind), ['nuclear']);
      assert.equal(P.lots.get(A.key).live, true, 'and lit: the plant is always on');
      assert.deepEqual(P.lots.get(A.key).via, [pylon.id]);
    }
  }
  assert.equal(PYLON_REACH, 4);
  assert.equal(run([at('nuclear', 20, -2)]).lots.size, 0, 'the plant alone, across the street: it goes through a pylon or a substation');
});

test('city power: a substation powers a block within eight squares of its edge, on a line to a source', () => {
  for (const [x, on] of [[25, true], [26, false]]) {
    const sub = at('substation', x, 0);
    const items = [sub, at('pylon', x + 3, 0), at('nuclear', x + 6, -2)];
    assert.equal(run(items).lots.has(A.key), on, `a substation ${x - 18 + 1} squares off`);
    assert.equal(run([sub]).lots.size, 0, 'and on no line to a source: nothing');
  }
  assert.equal(SUB_REACH, 8);
});

test('city power: a turbine strung to a pylon powers the line while agents work; one with no pylon near, nothing', () => {
  const pylon = at('pylon', 20, 0);
  const turbine = at('turbine', 23, 1);
  const off = run([pylon, turbine]);
  assert.equal(off.lots.get(A.key).on, true, 'on the grid');
  assert.equal(off.lots.get(A.key).live, false, 'but dark: no agents at work, its blades still');
  assert.equal(run([pylon, turbine], { busy: 2 }).lots.get(A.key).live, true, 'lit while agents work');
  assert.equal(run([pylon, at('turbine', 25, 1)], { busy: 2 }).lots.size, 0, 'a turbine five squares from the pylon: not on it');
  const sub = at('substation', 22, 2);
  assert.equal(netOf([sub, at('turbine', 24, 2)]).links.length, 0, "a turbine's cable goes to a pylon, never straight to a substation");
  assert.equal(run([sub, at('turbine', 24, 2)], { busy: 2 }).lots.size, 0);
  // its short cable: one wire, from the junction box on its tower to the pylon's nearer lower conductor
  const net = netOf([pylon, turbine]);
  const span = net.spans.find((s) => s.tap);
  assert.equal(span.wires.length, 1, 'the one cable');
  assert.equal(span.ends[span.a === turbine.id ? 0 : 1][0][2], TAP_Z, 'from its junction box');
  assert.ok(span.sag < 2.5 + 2.2 * span.len, 'sagging less than a span between pylons');
});

test("city power: a turbine is a tap off the line: it never carries it on, and doesn't turn a pylon's arms", () => {
  const [p, q] = [at('pylon', 20, 0), at('pylon', 28, 0)];
  const t = at('turbine', 24, 0); // (four from each, and they eight apart: a pylon there would string them; a turbine doesn't)
  const net = netOf([p, q, t]);
  assert.equal(net.links.length, 1, 'to one pylon only');
  assert.notEqual(net.nodes[net.byId.get(p.id)].arm, undefined);
  const line = netOf([p, at('pylon', 20, 3)]);
  const tapped = netOf([p, at('pylon', 20, 3), at('turbine', 23, 0)]);
  assert.equal(tapped.nodes[0].arm, line.nodes[0].arm, "a pylon's arms go by its line, not the turbine's cable");
});

test("city power: an industrial block's power station powers it while its agent works, and the lines it's on", () => {
  const items = [at('pylon', 20, 0), at('pylon', 20, 4), at('pylon', 20, 7)]; // (from A's edge to C's)
  const plots = [A, C];
  const working = run(items, { plots, stations: new Map([[A.key, { live: true }]]) });
  assert.deepEqual(keys(working), [A.key, C.key].sort(), 'its own block and the one along the line');
  assert.deepEqual(working.lots.get(C.key).feeds.map((s) => [s.kind, s.id]), [['station', A.key]]);
  assert.deepEqual(working.sources.get(A.key).sort(), [A.key, C.key].sort());
  const idle = run(items, { plots, stations: new Map([[A.key, { live: false }]]) });
  assert.deepEqual([idle.lots.get(A.key).live, idle.lots.get(C.key).live], [false, false], 'its agent not at work: on the grid, dark');
  const alone = run([], { plots, stations: new Map([[A.key, { live: true }]]) });
  assert.deepEqual(keys(alone), [A.key], 'with no line: just itself');
});

test('city power: no limit to how many blocks a source feeds; a line with no source feeds none', () => {
  const plots = [A, B, C, { key: '/p/four', name: 'four', ox: 20, oy: -4 }];
  const items = [at('pylon', 6, 6), at('nuclear', 2, 9)]; // (between A, B and the square: within four of A and B)
  const P = run(items, { plots });
  assert.deepEqual(keys(P), [A.key, B.key].sort());
  assert.equal(P.sources.get(items[1].id).length, 2);
  assert.equal(run([at('pylon', 6, 6)], { plots }).lots.size, 0, 'pylons alone carry nothing');
});

// (a world with blocks and agents, for hearPower: ents' states; kinds, what each agent's look is)
const world = (plots, ents = []) => ({ plots: new Map(plots.map((p) => [p.key, p])),
  ents: new Map(ents.map((e, i) => [`e${i}`, { id: `e${i}`, station: i, plotKey: e.key, a: { vs: e.vs, rested: !!e.rested } }])) });
const asGrid = (items) => adoptGrid(items.map((it) => [it.id, { kind: it.kind, at: it.at }]));

test("city power: it's worked out again only when something changes, not every frame", () => {
  resetPower();
  asGrid([at('pylon', 20, 0), at('turbine', 23, 1)]);
  const w = world([A], [{ key: A.key, vs: 'idle' }]);
  assert.equal(hearPower(w), true);
  for (let i = 0; i < 50; i++) hearPower(w);
  assert.equal(powerRuns(), 1, 'fifty frames, nothing changed: once');
  assert.equal(powered(A.key), false, "the turbine's still");
  w.ents.get('e0').a.vs = 'tool';
  assert.equal(hearPower(w), true, 'an agent at work');
  assert.equal(powered(A.key), true, 'the blades turn: lit');
  w.ents.get('e0').a.vs = 'thinking';
  assert.equal(hearPower(w), false, 'still at work, another way: nothing to do');
  asGrid([at('pylon', 22, 0), at('turbine', 25, 1)]);
  assert.equal(hearPower(w), true, 'something built, moved or taken down');
  assert.equal(lotPower(A.key).on, false, 'five squares off now');
  w.plots.set(A.key, { ...A, ox: 9 });
  assert.equal(hearPower(w), true, 'a block moved');
  assert.equal(lotPower(A.key).on, true, 'four off again');
  assert.equal(powerRuns(), 4);
  resetPower();
});

test("city power: a power station is an agent's works on a block zoned industrial; one done with is cold for good", () => {
  resetPower();
  asGrid([]);
  const kinds = { e0: 'power', e1: 'factory' };
  const kindOf = (e) => kinds[e.id];
  const w = world([A], [{ key: A.key, vs: 'tool' }, { key: A.key, vs: 'tool' }]);
  hearPower(w, kindOf);
  assert.equal(powered(A.key), false, 'downtown: a tower, whatever its look');
  chooseZone(A.key, 'industry');
  hearPower(w, kindOf);
  assert.equal(powered(A.key), true, 'zoned industrial, its power station at work');
  assert.equal(powerSays(A.key).says, 'Lit by its own power station', 'and no line to it: just that');
  w.ents.get('e0').a.vs = 'idle';
  hearPower(w, kindOf);
  assert.deepEqual([lotPower(A.key).on, powered(A.key)], [true, false], 'idle: dark');
  assert.equal(powerSays(A.key).says, 'Dark now: its own power station runs while its agent works');
  w.ents.get('e0').a.rested = true;
  hearPower(w, kindOf);
  assert.equal(lotPower(A.key).on, false, 'put to rest: no source');
  chooseZone(A.key, 'downtown');
  resetPower();
});

test("city power: a block's card says whether it's on the grid and what feeds it; a source's, how many it powers", () => {
  resetPower();
  setWall(() => Date.now());
  const [nuke, p1, p2, t, lone] = [at('nuclear', 24, -2), at('pylon', 21, 0), at('pylon', 21, 4), at('turbine', 23, 6), at('turbine', -30, -30)];
  adoptItems({ items: Object.fromEntries([nuke, p1, p2, t, lone].map((it) => [it.id, { kind: it.kind, at: it.at, built: Date.now() }])) }, { park: { opened: '2026-11-20' } });
  const w = world([A, B]);
  hearPower(w);
  assert.equal(powerSays(A.key).says, 'On the grid: fed by the nuclear plant and a wind turbine');
  assert.match(powerSays(B.key).says, /^Off the grid: a pylon within 4 squares of its edge, or a substation within 8/);
  assert.match(itemInfo(nuke.id).says, / · powers one block$/);
  assert.match(itemInfo(t.id).says, / · on the grid: powers one block while its blades turn$/);
  assert.match(itemInfo(lone.id).says, / · off the grid/);
  assert.match(itemInfo(p1.id).says, / · live, from the nuclear plant and a wind turbine: its line powers one block/);
  hearPower(world([B]));
  assert.match(itemInfo(p1.id).says, / · live, from the nuclear plant and a wind turbine: a pylon on it within 4 squares of a block's edge powers that block$/, 'a line that reaches no block: how to');
  hearPower(w);
  assert.match(itemInfo(nuke.id).says, /steam.*· powers one block/, 'on the card, after what it says of itself');
  assert.match(itemInfo(t.id).says, /still.*· on the grid/);
  adoptItems({ items: { [t.id]: { kind: 'turbine', at: t.at, built: Date.now() }, [p2.id]: { kind: 'pylon', at: [21, 4], built: Date.now() } } }, { park: { opened: '2026-11-20' } });
  hearPower(w);
  assert.equal(powerSays(A.key).says, 'On the grid, but dark now: fed by a wind turbine (its turbines turn while agents work)');
  adoptItems({}, { park: { opened: '2026-11-20' } });
  resetPower();
});

// a canvas that draws nothing, and counts what it was asked to fill, and its glows (radial gradients)
const recorder = () => {
  const o = { globalAlpha: 1, fills: [], glows: 0, rects: 0, lit: 0 };
  return new Proxy(o, {
    get: (t, k) => {
      if (k in t) return t[k];
      if (k === 'fill') return (path) => { t.fills.push(t.fillStyle); if (LIT.has(t.fillStyle)) t.lit += path?.n ?? 1; };
      if (k === 'fillRect') return () => t.rects++;
      if (k === 'createRadialGradient') return () => { t.glows++; return { addColorStop() {} }; };
      if (k === 'createLinearGradient') return () => ({ addColorStop() {} });
      if (k === 'getTransform') return () => ({});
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
const LIT = new Set(['#ffd98a', '#d9ecff']);

test('city power: a powered block after dark has more windows lit, its lobby, floodlit crowns; by day, the same', () => {
  const tower = (power, vs = 'idle') => {
    const r = recorder();
    const e = { id: 'e0', gx: 12, gy: 0, station: 0, plotKey: A.key, a: { vs, tokensUsed: 6e5, key: 'k0' } };
    drawStation(r, e, { vs, t: 0, band: '#f6c343' });
    return r;
  };
  const on = (f) => { resetPower(); asGrid([at('pylon', 20, 0), at('nuclear', 24, -2)]); hearPower(world([A])); try { return f(); } finally { resetPower(); } };
  atHour(23, () => {
    const dark = tower(false);
    const lit = on(() => tower(true));
    const n = (r) => r.lit;
    assert.ok(n(lit) > n(dark) * 1.3, `more windows lit (${n(dark)} -> ${n(lit)})`);
    assert.ok(lit.fills.includes('#ffe9b8'), 'its lobby glazed and lit');
    assert.ok(lit.glows > dark.glows + 1, 'floodlights up its crown, and its lobby light on the pavement');
    assert.ok(lit.fills.includes('#fff6dc'), 'the lamps on its parapet');
    const asleep = on(() => tower(true, 'asleep'));
    assert.deepEqual(asleep.fills, tower(false, 'asleep').fills, 'one asleep: dark as ever');
  });
  atHour(12, () => assert.deepEqual(on(() => tower(true)).fills, tower(false).fills, 'by day: no different'));
});

test('city power: drawTower and floodlight draw nothing extra by day, or unpowered', () => {
  const draw = (o) => { const r = recorder(); drawTower(r, { x: 0, y: 0, w: 1.8, d: 1.8, kind: 'glass', n: 8, accent: '#f6c343', seed: 3, lit: 0.5, ...o }); return r.fills; };
  atHour(23, () => assert.deepEqual(draw({}), draw({ power: false }), 'unpowered: as it always was'));
  atHour(12, () => {
    assert.deepEqual(draw({ power: true }), draw({}), 'by day: no lit lobby');
    const r = recorder();
    floodlight(r, [0, 0, 2, 2], 60, 20);
    assert.equal(r.fills.length + r.glows, 0, 'by day: no floodlights');
  });
});

test("city power: a block on the grid has street lights along its kerbs, lit while it's fed; off it, none", () => {
  const block = { ...A, ents: [] };
  const lamps = () => plotScenery(block, { allTimeMs: 0 }).filter((s) => s.kind === 'lamp');
  resetPower();
  assert.equal(lamps().length, 0, 'off the grid: none');
  asGrid([at('pylon', 20, 0), at('turbine', 23, 1)]);
  hearPower(world([A]));
  const posts = lamps();
  assert.ok(posts.length >= 6, `on the grid: its kerb lights (${posts.length})`);
  const glows = () => { let g = 0; atHour(23, () => { for (const s of lamps()) { const r = recorder(); s.draw(r, 0); g += r.glows; } }); return g; };
  assert.equal(glows(), 0, 'dark: the turbine is still');
  hearPower(world([A], [{ key: A.key, vs: 'tool' }]));
  assert.ok(glows() >= posts.length * 2, 'lit, the blades turning');
  const taken = { ...block, ents: [{ station: 6, gone: null }] }; // (an agent's tower at the block's front kerb: the light there gives way)
  assert.equal(plotScenery(taken, {}).filter((s) => s.kind === 'lamp').length, posts.length - 1);
  resetPower();
  asGrid([]);
});

test("city power: the turbine's cable is drawn with the rest of them, and its junction box with it", () => {
  const [p, t] = [at('pylon', 20, 0), at('turbine', 22, 2)];
  asGrid([p, t]);
  assert.equal(grid().links.length, 1);
  assert.ok(cablePieces().length >= 2, 'in pieces, each at its depth');
  const box = tapOf(t.id);
  assert.ok(box && Math.hypot(box[0] - 22.5, box[1] - 2.5) < 0.15, 'its junction box on its tower');
  assert.equal(tapOf(p.id), null);
  asGrid([]);
});
