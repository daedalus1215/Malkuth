// The park's wall (PARK.md: The wall): round the map's rim, a brick wall along the two back edges, railings along the two
// toward you, piers at the corners and along, the gate standing in it, the railings running up into its towers; laid
// again as the map grows; nothing of yours on the squares along the rim.
import test from 'node:test';
import assert from 'node:assert/strict';
import park from '../public/themes/park.js';
import { boundaryOf, boundary, onBoundary, boundDepth, BOUND_IN, BOUND_PIER, BOUND_D, BOUND_WHY } from '../public/themes/park/js/boundary.js';
import { CROWDS } from '../public/themes/park/js/crowd.js';
import { gateway, gateDepth } from '../public/themes/park/js/gate.js';
import { adoptItems, setTickets, itemSiteAt } from '../public/themes/park/js/items.js';
import { siteAt } from '../public/themes/park/js/placement.js';
import { ENTS } from '../public/themes/park/js/rides.js';
import { S } from '../public/themes/park/js/sprites.js';
import { setGround, setBounds, resetGate as reset } from './park-setup.js';


const B = { minX: -11, maxX: 27, minY: -11, maxY: 27 };
const of = (pieces, frame) => pieces.filter((p) => p.frame === frame);
const near = (a, b) => Math.abs(a - b) < 1e-9;

test('wall: brick along the back edges, railings along the front ones, a tile a piece, corner to corner, on its lines', () => {
  const pieces = boundaryOf(B, null);
  const [x0, x1, y0, y1] = [B.minX + BOUND_IN, B.maxX + 1 - BOUND_IN, B.minY + BOUND_IN, B.maxY + 1 - BOUND_IN];
  assert.equal(x0, B.minX + 0.5, 'along the middle of the rim\'s squares');
  const across = x1 - x0;
  const down = y1 - y0;
  assert.equal(of(pieces, 'wall1').length, down, 'back left: corner to corner, a tile a square');
  assert.equal(of(pieces, 'wall0').length, across, 'back right');
  assert.equal(of(pieces, 'rail1').length, down, 'front right');
  assert.equal(of(pieces, 'rail0').length, across, 'front left, with no gate: no gap');
  assert.ok(of(pieces, 'wall1').every((p) => near(p.at[0], x0)), 'the back left on its line');
  assert.ok(of(pieces, 'wall0').every((p) => near(p.at[1], y0)), 'the back right on its');
  assert.ok(of(pieces, 'rail1').every((p) => near(p.at[0], x1)), 'the front right on its');
  assert.ok(of(pieces, 'rail0').every((p) => near(p.at[1], y1)), 'the front left on its');
  // none runs on past a corner: a tile's ends, half a square either side of its middle, between them
  for (const p of [...of(pieces, 'wall1'), ...of(pieces, 'rail1')]) assert.ok(p.at[1] - 0.5 >= y0 - 1e-9 && p.at[1] + 0.5 <= y1 + 1e-9, `${p.frame} at ${p.at}`);
  for (const p of [...of(pieces, 'wall0'), ...of(pieces, 'rail0')]) assert.ok(p.at[0] - 0.5 >= x0 - 1e-9 && p.at[0] + 0.5 <= x1 + 1e-9, `${p.frame} at ${p.at}`);
  // the back walls before anything that stands on the map, the railings after it all
  const deepest = B.maxX + B.maxY + 2;
  for (const p of pieces) {
    const back = p.frame.startsWith('wall') || (p.frame === 'pier' && near(p.at[0], x0) && near(p.at[1], y0));
    if (back) assert.ok(p.d < B.minX + B.minY - 1, `${p.frame} at ${p.at}: behind it all`);
    else if (p.frame.startsWith('rail')) assert.ok(p.d > deepest, `${p.frame} at ${p.at}: in front of it all`);
  }
});

test('wall: a pier at each corner and every few squares along, none crowding a corner', () => {
  const piers = of(boundaryOf(B, null), 'pier');
  const [x0, x1, y0, y1] = [B.minX + BOUND_IN, B.maxX + 1 - BOUND_IN, B.minY + BOUND_IN, B.maxY + 1 - BOUND_IN];
  for (const [cx, cy] of [[x0, y0], [x0, y1], [x1, y0], [x1, y1]]) {
    assert.equal(piers.filter((p) => near(p.at[0], cx) && near(p.at[1], cy)).length, 1, `one at the corner ${cx},${cy}`);
  }
  const backLeft = piers.filter((p) => near(p.at[0], x0) && !near(p.at[1], y0) && !near(p.at[1], y1)).map((p) => p.at[1]).sort((a, b) => a - b);
  assert.ok(backLeft.length >= 2, 'some along the edge');
  assert.equal(backLeft[0] - y0, BOUND_PIER, 'the first BOUND_PIER squares from the corner');
  for (let i = 1; i < backLeft.length; i++) assert.equal(backLeft[i] - backLeft[i - 1], BOUND_PIER, 'BOUND_PIER squares apart');
  assert.ok(y1 - backLeft.at(-1) >= 2, 'none within two squares of the far corner');
  // each at a joint between two tiles, not partway along one
  const joints = new Set(of(boundaryOf(B, null), 'wall1').map((p) => p.at[1] + 0.5));
  assert.ok(backLeft.every((y) => joints.has(y)), `at the joints: ${backLeft}`);
});

test('wall: the gate stands in it, the railings either side running up into its towers; no pier crowding them', () => {
  const gap = 8;
  const pieces = boundaryOf(B, gap);
  const y1 = B.maxY + 1 - BOUND_IN;
  assert.equal(y1, B.maxY + 0.5, 'the gate\'s line: its towers\' middles, the rim\'s squares\' middles');
  const front = of(pieces, 'rail0');
  assert.equal(front.length, B.maxX - B.minX - 2, 'two tiles left out, where the gate stands');
  // (the gate's Blender model: its towers either side of its middle, 1.06 off, 0.34 round)
  const towers = [[gap + 0.5 - 1.06 - 0.34, gap + 0.5 - 1.06 + 0.34], [gap + 0.5 + 1.06 - 0.34, gap + 0.5 + 1.06 + 0.34]];
  const left = front.filter((p) => p.at[0] < gap).at(-1);
  const right = front.find((p) => p.at[0] > gap);
  assert.ok(left.at[0] + 0.5 > towers[0][0] && left.at[0] + 0.5 < towers[0][1], `the left railings end inside the left tower: ${left.at[0] + 0.5}`);
  assert.ok(right.at[0] - 0.5 > towers[1][0] && right.at[0] - 0.5 < towers[1][1], `the right ones inside the right: ${right.at[0] - 0.5}`);
  assert.ok(front.every((p) => p.at[0] + 0.5 <= towers[0][1] || p.at[0] - 0.5 >= towers[1][0]), 'and none across the way in, between them');
  // drawn under the gate where it takes their ends: the left by where it is, the right put under it
  const gd = gateDepth(gap, B.maxY);
  assert.ok(left.d < gd && right.d < gd, 'both before the gate');
  assert.ok(front.filter((p) => p !== right && p.at[0] > gap).every((p) => p.d > gd), 'the rest on the right after it');
  assert.equal(of(pieces, 'gatepost').length, 0, 'its towers are the posts');
  for (const p of of(pieces, 'pier')) {
    if (near(p.at[1], y1)) assert.ok(p.at[0] < towers[0][0] - 2 || p.at[0] > towers[1][1] + 2, `no pier by the gate: ${p.at}`);
  }
});

test('wall: laid round the map\'s edges as they are, the gate\'s place in it where the gate is, and again when the map grows', () => {
  S.meta = { gate: { kind: 'scenery', fps: 6, run: 12, frames: ['gate0'], index: { gate0: 0 } } };
  S.state = 'ready';
  setTickets({ prompts: 0, tools: 1000 });
  CROWDS.clear();
  ENTS.clear();
  reset();
  park.showItems(true);
  adoptItems({ opened: '2026-11-21', items: {} });
  const ground = (b) => {
    const m = new Map();
    for (let x = b.minX; x <= b.maxX; x++) for (let y = b.minY; y <= b.maxY; y++) m.set(`${x},${y}`, 'grass');
    for (let x = -2; x <= 2; x++) for (let y = -2; y <= 2; y++) m.set(`${x},${y}`, 'plaza');
    return m;
  };
  setBounds(B);
  setGround(ground(B));
  const G = gateway();
  assert.ok(G, 'the gate laid');
  const W = boundary();
  assert.equal(W.gap, G.at[0], 'the gate\'s place in it where the gate is');
  assert.equal(boundary(), W, 'kept while nothing\'s moved');
  const grown = { ...B, maxX: B.maxX + 19 };
  setBounds(grown);
  setGround(ground(grown));
  const W2 = boundary();
  assert.notEqual(W2, W, 'laid again');
  assert.ok(of(W2.pieces, 'rail1').every((p) => near(p.at[0], grown.maxX + 1 - BOUND_IN)), 'the front right out at the new edge');
  assert.equal(of(W2.pieces, 'wall0').length, grown.maxX - grown.minX, 'the back right as long as the edge is now, corner to corner');
});

test('wall: nothing of yours on the squares along the rim', () => {
  setBounds(B);
  const g = (x, y) => (x >= B.minX && x <= B.maxX && y >= B.minY && y <= B.maxY ? 'grass' : undefined);
  const plots = new Map();
  assert.equal(onBoundary([B.minX, 0, B.minX + 1, 1]), true, 'the back left\'s squares');
  assert.equal(onBoundary([0, B.maxY, 1, B.maxY + 1]), true, 'the front left\'s');
  assert.equal(onBoundary([B.minX + 1, B.minY + 1, B.maxX, B.maxY]), false, 'a square in from it, all round: fine');
  const rim = itemSiteAt([B.maxX + 0.5, 0.5], { plots, ground: g, item: { kind: 'bench' } });
  assert.equal(rim.ok, false);
  assert.equal(rim.why, BOUND_WHY);
  const back = itemSiteAt([0.5, B.minY + 0.5], { plots, ground: g, item: { kind: 'bench' } });
  assert.equal(back.why, BOUND_WHY);
  const inside = itemSiteAt([B.maxX - 0.5, 0.5], { plots, ground: g, item: { kind: 'bench' } });
  assert.equal(inside.ok, true, `a square in: ${inside.why}`);
  // nor a chat's ride put down there: the row in front of it, for its gate, on the rim's squares
  const ride = siteAt({ a: { key: 'x' } }, [0, B.maxY - 1.5], { plots, ground: g });
  assert.equal(ride.why, BOUND_WHY);
  assert.equal(siteAt({ a: { key: 'x' } }, [0, B.maxY - 2.5], { plots, ground: g }).ok, true, 'a row further in: fine');
});

test('wall: a guest out past the railings (in at the gate, or out) is drawn among them; inside, as it was', () => {
  setBounds(B);
  assert.equal(boundDepth(5.5, 10.5, 16.05), 16.05, 'inside: its own depth');
  assert.equal(boundDepth(5.5, B.maxY + 0.3, 0), 0, 'on the rim\'s square, inside the railings: its own');
  assert.equal(boundDepth(5.5, B.maxY + 0.9, 0), BOUND_D + 5.5 + B.maxY + 0.9, 'out past them: among them');
});
