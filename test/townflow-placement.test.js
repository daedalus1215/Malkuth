// Town flow's placement and look rules (public/townflow/placement.js, looks.js), over a made-up sheet's data: the rules
// are the flow's, the slots, kinds and crowns the sheet's.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { placement } from '../public/townflow/placement.js';
import { lookRules } from '../public/townflow/looks.js';

const sites = new Map();
const sheet = (over = {}) => placement({
  slots: [[1, 1], [4, 1], [1, 4]], foot: 2, at: [1, 1], cell: 14, lawn: [0.5, 4.5], rings: 2,
  siteOf: (k) => sites.get(k), keepSite: (k, s) => sites.set(k, s), siteBoxes: () => [], allSites: () => sites,
  itemBoxes: () => [], itemsClear: () => true, riverCell: (i) => i === 3, lookOf: () => ({ kind: 'a', crown: 'x', seed: 1 }), ...over,
});

test('a sheet\'s own slots, then out onto the lawns, missing what you\'ve built', () => {
  const P = sheet();
  const p = { key: '/p', ox: 10, oy: 10, ents: [] };
  assert.deepEqual(P.freeSpot(0, p, new Map([['/p', p]])), [11, 11]);
  assert.deepEqual(P.freeSpot(2, p, new Map([['/p', p]])), [11, 14]);
  const lawn = P.freeSpot(3, p, new Map([['/p', p]]));
  assert.ok(lawn[0] < 10 || lawn[1] < 10 || lawn[0] >= 20 || lawn[1] >= 20, 'past the block');
  const built = sheet({ itemBoxes: () => [[11, 11, 13, 13]] });
  assert.deepEqual(built.freeSpot(0, p, new Map([['/p', p]])), [14, 11], 'the first slot is built on');
  assert.deepEqual(P.stationAt(1), { at: [5, 2], deck: [4, 1, 6, 3] }, 'with only a station: its slot, its point by the sheet\'s');
});

test('one done with is kept where it stood, with its look', () => {
  const P = sheet();
  const p = { key: '/p', ox: 0, oy: 0, ents: [] };
  const e = { id: 'x', gx: 6, gy: 3, a: { key: 's1', rested: true } };
  P.stationAt(0, e, p, new Map([['/p', p]]));
  assert.deepEqual(sites.get('s1'), { lot: '/p', at: [5, 2], kind: 'a', crown: 'x', seed: 1 });
});

test('where a block may go: the sheet\'s words for why not', () => {
  const P = sheet();
  const words = { river: 'R', built: 'B', sites: 'S', lawns: 'L' };
  assert.equal(P.blockClear(3 * 14 - 4, 10, '/q', new Map(), words), 'R');
  assert.equal(sheet({ itemsClear: () => false }).blockClear(10, 10, '/q', new Map(), words), 'B');
  assert.equal(P.blockClear(10, 10, '/q', new Map(), words), true);
});

test('looks: by station, weighted; one you\'ve chosen; stepping round gives the block\'s back', () => {
  const chosen = new Map();
  const L = lookRules({
    kindsOn: () => ['sake', 'rice', 'pagoda'], kinds: ['sake', 'rice', 'pagoda'], crowns: ['tile', 'thatch'],
    weights: { kind: { sake: 2, rice: 2, pagoda: 1 }, crown: null }, titles: {}, bare: () => false, hash: () => 0,
    places: new Map(), siteOf: () => null, chosenLook: (k) => chosen.get(k), chooseLook: (k, v) => chosen.set(k, v),
  });
  const ks = [0, 1, 2, 3, 4].map((i) => L.blockLook('a', i, '/p').kind);
  assert.equal(ks.filter((k) => k === 'pagoda').length, 1, 'one in five');
  const e = { id: 'a', station: 0, plotKey: '/p', a: { key: 's' } };
  const was = L.lookOf('a', 0, '/p', 's').kind;
  const r = L.changeLook(e, 'kind');
  assert.equal(r.chosen, true);
  assert.notEqual(L.lookOf('a', 0, '/p', 's').kind, was);
  L.changeLook(e, 'kind', -1);
  assert.equal(L.lookOf('a', 0, '/p', 's').kind, was);
  assert.deepEqual(chosen.get('s'), {});
});

test('the town pulse: at work and done, who\'s just finished, the landmarks just earned', async () => {
  const { townPulse } = await import('../public/townflow/pulse.js');
  let marks = [];
  const pulse = townPulse({ busy: new Set(['thinking', 'tool']), watch: () => marks });
  const ents = new Map([
    ['a', { id: 'a', station: 0, a: { vs: 'thinking', title: 'Alpha' } }],
    ['b', { id: 'b', station: 1, a: { vs: 'idle', asleep: true } }],
    ['v', { id: 'v', a: { vs: 'tool' } }], // (a van: not counted)
  ]);
  let p = pulse({ ents });
  assert.deepEqual([p.busy, p.done, p.finished, p.agents.map((x) => x.vs)], [1, 0, [], ['thinking', 'asleep']]);
  ents.get('a').a.vs = 'done';
  marks = [{ key: '/p', name: 'P', landmark: 'Time bell' }];
  p = pulse({ ents });
  assert.deepEqual([p.busy, p.done, p.finished, p.landmarks], [0, 1, [{ id: 'a', name: 'Alpha' }], marks]);
  assert.deepEqual(pulse({ ents }).finished, [], 'only once');
});

test('moving an agent\'s building: to a free place on its block or the lawns round it, kept for good', () => {
  sites.clear();
  const P = sheet();
  const words = { nokey: 'K', far: 'F', here: 'H', taken: 'T' };
  const p = { key: '/p', ox: 0, oy: 0, ents: [] };
  const e = { id: 'x', station: 0, plotKey: '/p', gx: 2, gy: 2, a: { key: 's1' } }; // (in slot 0: corner [1, 1])
  const o = { id: 'y', station: 1, plotKey: '/p', gx: 5, gy: 2, a: { key: 's2' } }; // (in slot 1: corner [4, 1])
  p.ents.push(e, o);
  const plots = new Map([['/p', p]]);
  assert.equal(P.moveSite(e, [2, 2], p, plots, words).why, 'H', 'where it stands already');
  assert.equal(P.moveSite(e, [5, 2], p, plots, words).why, 'T', 'where another stands');
  assert.equal(P.moveSite(e, [60, 60], p, plots, words).why, 'F', 'far from its block');
  assert.equal(P.moveSite({ ...e, a: {} }, [2, 5], p, plots, words).why, 'K', 'no session yet');
  const r = P.moveSite(e, [2.2, 4.9], p, plots, words);
  assert.deepEqual([r.ok, r.spot], [true, [1, 4]], 'snapped to the nearest free slot');
  assert.ok(P.moveTo(e, r.spot, p));
  assert.deepEqual(sites.get('s1'), { lot: '/p', at: [1, 4], kind: 'a', crown: 'x', seed: 1 });
  assert.deepEqual(P.stationAt(0, e, p, plots).at, [2, 5], 'it stands there now');
  const out = [...P.placesFor(p, plots)].find(([x, y]) => x < 0 || y < 0 || x >= 10 || y >= 10); // (a place on a lawn round it)
  const lawn = P.moveSite(o, [out[0] + 1, out[1] + 1], p, plots, words);
  assert.deepEqual([lawn.ok, lawn.spot], [true, out], 'out on the lawn round its block');
  const far = [...P.placesFor(p, plots)].find(([x, y]) => Math.max(Math.abs(Math.floor((x + 4) / 14)), Math.abs(Math.floor((y + 4) / 14))) === 2);
  assert.equal(P.moveSite(o, [far[0] + 1, far[1] + 1], p, plots, words).why, 'F', 'not two cells out, where none of its own stand');
  sites.set('s3', { lot: '/p', at: [far[0], far[1]] }); // (one of its own done with, out there)
  const by = [...P.placesFor(p, plots)].find(([x, y]) => Math.floor((x + 4) / 14) === Math.floor((far[0] + 4) / 14) && Math.floor((y + 4) / 14) === Math.floor((far[1] + 4) / 14) && (x !== far[0] || y !== far[1]));
  assert.equal(P.moveSite(o, [by[0] + 1, by[1] + 1], p, plots, words).ok, true, 'but where one of its own stands, its block holds that lawn');
  sites.clear();
});

test('moving onto another block: kept there free, with that block\u2019s look; its newcomers go round it', () => {
  sites.clear();
  const P = sheet({ lookOf: (id, station, plotKey) => ({ kind: plotKey, crown: 'x', seed: 1 }) });
  const words = { nokey: 'K', far: 'F', here: 'H', taken: 'T' };
  const p = { key: '/p', ox: 0, oy: 0, ents: [] };
  const q = { key: '/q', ox: 14, oy: 0, ents: [] };
  const e = { id: 'x', station: 0, plotKey: '/p', gx: 2, gy: 2, a: { key: 's1' } };
  p.ents.push(e);
  const plots = new Map([['/p', p], ['/q', q]]);
  const r = P.moveSite(e, [16, 2], p, plots, words); // (/q's first slot, its middle)
  assert.deepEqual([r.ok, r.spot, r.block.key], [true, [15, 1], '/q'], 'the nearest place, on /q, whatever e\u2019s project');
  assert.ok(P.moveTo(e, r.spot, r.block));
  assert.deepEqual(sites.get('s1'), { lot: '/q', at: [1, 1], kind: '/q', crown: 'x', seed: 1, free: true }, 'kept on /q free, wearing /q\u2019s look');
  assert.deepEqual(P.stationAt(0, e, p, plots).at, [16, 2], 'it stands there, laid out from its own block');
  const n = { id: 'n', station: 0, plotKey: '/q', a: { key: 'sn' } };
  q.ents.push(n);
  assert.deepEqual(P.stationAt(0, n, q, plots).at, [5, 2], '/q\u2019s own newcomer takes the next slot ([4, 1] on /q), round the guest');
  sites.clear();
});
