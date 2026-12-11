import test from 'node:test';
import assert from 'node:assert/strict';
import { adoptItems, syncItems, placeItem, showItems, setWall, hear } from '../public/themes/city/js/build.js';
import { TRAFFIC, BUS_QUIET, see, trafficItems } from '../public/themes/city/js/traffic.js';
import { CUES, LOUD, sound, heardAt } from '../public/themes/city/js/sound.js';
import { setTickets } from '../public/tickets.js';
import { iso } from '../public/draw.js';
import city from '../public/themes/city.js';

// (the city's sounds, tested where they are: a bus pulling in, a stadium's cheer; the map from -40 to 40)
const T0 = Date.parse('2026-11-27T12:00:00');
const BOUNDS = { minX: -40, maxX: 40, minY: -40, maxY: 40 };
function fresh() {
  setWall(() => T0);
  adoptItems({}, { park: { opened: '2026-11-20' } });
  setTickets({ prompts: 0, tools: 1000 });
  syncItems(() => {});
  showItems(true);
  TRAFFIC.cars = [];
  TRAFFIC.buses = new Map();
  CUES.splice(0);
}
/** The world as the city sees it: its agents' states, its map, and a camera looking at map point (gx, gy). */
const world = (states, [gx, gy] = [0, 0], z = 1) => {
  const [x, y] = iso(gx, gy);
  return { bounds: BOUNDS, W: 1600, H: 1000, cam: { x, y, z },
    ents: new Map(Object.entries(states).map(([id, vs], i) => [id, { id, station: i, a: { vs, title: `agent ${id}` } }])) };
};

/** An AudioContext of our own that keeps what's made on it: its nodes, what each connects to, each param's moves. */
function fakeAudio() {
  const nodes = [];
  const param = (value) => {
    const p = { value, moves: [] };
    for (const k of ['setValueAtTime', 'linearRampToValueAtTime', 'setTargetAtTime']) p[k] = (v, t) => { p.moves.push([v, t]); return p; };
    p.exponentialRampToValueAtTime = (v, t) => { if (!(v > 0)) throw new RangeError(`an exponential ramp to ${v}`); p.moves.push([v, t]); return p; };
    return p;
  };
  const node = (kind, extra = {}) => {
    const n = { kind, outs: [], connect: (o) => { n.outs.push(o); return o; }, ...extra };
    nodes.push(n);
    return n;
  };
  const source = (kind, extra) => node(kind, { start(t) { this.from = t; }, stop(t) { this.to = t; }, ...extra });
  const audio = {
    currentTime: 10, sampleRate: 8000,
    destination: node('destination'),
    createGain: () => node('gain', { gain: param(1) }),
    createOscillator: () => source('oscillator', { frequency: param(440), type: 'sine' }),
    createBiquadFilter: () => node('filter', { frequency: param(350), Q: param(1) }),
    createStereoPanner: () => node('panner', { pan: param(0) }),
    createBufferSource: () => source('buffer', { buffer: null, loop: false }),
    createBuffer: (ch, len) => { const d = new Float32Array(len); return { length: len, getChannelData: () => d }; },
  };
  return { audio, nodes };
}
/** Whether node n reaches the speakers, or a param (a level it wobbles), through what it connects to. */
const reaches = (n, dest, seen = new Set()) => n === dest || !n.outs || (!seen.has(n) && (seen.add(n), n.outs.some((o) => reaches(o, dest, seen))));

// (how loud they are is measured in a browser, rendered offline and K-weighted: about 12 and 8 dB under the done chime)
test('city sound: a bus pulling in and a crowd cheering: every sound reaches the speakers, from where it is, and stops', () => {
  for (const kind of ['bus', 'cheer']) {
    const { audio, nodes } = fakeAudio();
    sound(audio, kind, { pan: -0.4, near: 0.5, seed: 3 });
    const sources = nodes.filter((n) => n.from != null);
    assert.ok(sources.length >= 2, `${kind}: it makes a sound`);
    for (const s of sources) {
      assert.ok(s.to != null && s.to <= audio.currentTime + 5, `${kind}: its ${s.kind} stops (at ${s.to}): none plays on`);
      assert.ok(s.to > s.from, `${kind}: after it starts`);
    }
    assert.ok(sources.every((s) => reaches(s, audio.destination)), `${kind}: heard (or wobbling a level)`);
    assert.ok(sources.some((s) => s.kind === 'buffer' && reaches(s, audio.destination) && s.outs.length), `${kind}: its noise heard`);
    assert.equal(nodes.find((n) => n.kind === 'panner').pan.value, -0.4, `${kind}: from where it is on the screen`);
    assert.ok(nodes.some((n) => n.kind === 'gain' && n.gain.value === LOUD[kind] * 0.5), `${kind}: as near as it is`);
  }
});

test('city sound: where a thing is heard from: on the screen or not, left or right, closer the more you zoom in', () => {
  const w = world({}, [20, 20], 1);
  const mid = heardAt(w, 20, 20);
  assert.deepEqual([mid.seen, Math.abs(mid.pan) < 1e-9], [true, true], 'in the middle of the screen');
  assert.ok(heardAt(w, 15, 25).pan < -0.2, 'to the left (x less, y more: the screen\'s left)');
  assert.ok(heardAt(w, 25, 15).pan > 0.2, 'to the right');
  assert.equal(heardAt(w, -20, -20).seen, false, 'off the screen');
  assert.ok(heardAt(world({}, [20, 20], 0.5), 20, 20).near < mid.near, 'zoomed out: further off');
});

test('city sound: a bus is heard pulling in at its stop where you can see it, not off the screen, and not every bus', () => {
  fresh();
  placeItem({ kind: 'busstop' }, [20, 17]); // (by the street along x at rows 18 and 19: buses heading W stop at x 20.5)
  placeItem({ kind: 'busstop' }, [22, 17]); // (and the next along: its bus a moment ahead of the other's)
  const run = (w, from, secs) => {
    const heard = [];
    let arrived = 0;
    see(w);
    for (let t = from; t < from + secs; t += 0.1) {
      trafficItems(t);
      arrived += TRAFFIC.arrived.length;
      for (const c of CUES.splice(0)) heard.push({ ...c, t });
    }
    return { heard, arrived };
  };
  const here = run(world({}, [21, 18.5]), 100, 60);
  assert.equal(here.arrived, 2, 'both buses pulled in');
  assert.deepEqual(here.heard.map((c) => c.kind), ['bus'], `heard once: the second only ${BUS_QUIET} s or less after`);
  assert.ok(Math.abs(here.heard[0].pan) < 0.1 && here.heard[0].near > 0.8, 'from the middle of the screen, close');
  fresh();
  placeItem({ kind: 'busstop' }, [20, 17]);
  const away = run(world({}, [-30, -30]), 1000, 60);
  assert.equal(away.arrived, 1, 'it pulled in');
  assert.deepEqual(away.heard, [], 'but off the screen: not heard');
});

test("city sound: a stadium's crowd is heard cheering an agent home; with no stadium, or what you've built hidden, not", () => {
  fresh();
  const cheer = (from, to, at = T0, w = (s) => world(s, [21.5, 21.5])) => {
    setWall(() => at);
    hear(w({ a: from }));
    hear(w({ a: to }));
    return CUES.splice(0);
  };
  const kinds = (cues) => cues.map((c) => c.kind);
  assert.deepEqual(kinds(cheer('tool', 'done')), [], 'no stadium: no crowd');
  placeItem({ kind: 'stadium' }, [20, 20]);
  const [near] = cheer('tool', 'done', T0 + 10e3);
  assert.equal(near?.kind, 'cheer', 'one finishes: a cheer');
  assert.deepEqual(kinds(cheer('thinking', 'done', T0 + 11e3)), [], 'another just after: the same cheer still going up');
  assert.deepEqual(kinds(cheer('tool', 'done', T0 + 16e3)), ['cheer'], 'and a while later, another');
  assert.deepEqual(kinds(cheer('done', 'done', T0 + 30e3)), [], 'one already done: none');
  const [off] = cheer('tool', 'done', T0 + 40e3, (s) => world(s, [-30, -30]));
  assert.ok(off?.kind === 'cheer' && off.near < near.near, 'the stadium off the screen: heard, further off');
  showItems(false);
  assert.deepEqual(kinds(cheer('tool', 'done', T0 + 60e3)), [], "what you've built hidden: none");
  showItems(true);
});

test('city sound: the theme hands its cues to the app (theme.cues), each once', () => {
  fresh();
  CUES.push({ kind: 'bus', pan: 0, near: 1, seed: 1 });
  assert.deepEqual(city.cues().map((c) => c.kind), ['bus']);
  assert.deepEqual(city.cues(), []);
});
