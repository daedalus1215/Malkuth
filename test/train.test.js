// The train carries guests (PARK.md: The railway): as it comes in, its station calls for riders, who queue at its
// front door; at the station, who's aboard gets off, then the queue gets on, and it leaves on time with them.
import test from 'node:test';
import assert from 'node:assert/strict';
import park from '../public/themes/park.js';
import { stepCrowd } from '../public/themes/park/js/carry.js';
import { CROWDS } from '../public/themes/park/js/crowd.js';
import { adoptItems, itemInfo, setTickets } from '../public/themes/park/js/items.js';
import { snapStation, railway, trainAt, trainCars, trainInfo, tripLoad, TRAIN_CAP, TRAIN_CALL, TRAIN_DWELL } from '../public/themes/park/js/railway.js';
import { ENTS } from '../public/themes/park/js/rides.js';
import { S } from '../public/themes/park/js/sprites.js';
import { setClock, setWall, setBounds, train, resetTrain as reset } from './park-setup.js';


const CARS = ['engine', 'car', 'carhalf', 'carempty'].flatMap((k) => [0, 1, 2, 3].map((d) => k + d));
const META = {
  carousel: { kind: 'ride', fps: 8, run: 2, capacity: 4, entrance: [-0.6, 1.75], exit: [0.7, 1.75], board_secs: 2, frames: ['idle'], index: { idle: 0 } },
  stall: { kind: 'stall', stages: 4, kinds: ['icecream'], frames: [], index: {} },
  train: { kind: 'scenery', frames: CARS, index: Object.fromEntries(CARS.map((f, i) => [f, i])) },
};
// one area (4..14 each way) with a chat's ride, idle; the map's front-left edge 4 past it, so the line runs along
// y 16.5 and the station, on that side, stands at y 14..16 with its door on the area's ground
function setup({ far = false } = {}) {
  S.meta = META;
  S.state = 'ready';
  setTickets({ prompts: 0, tools: 1000 });
  CROWDS.clear();
  ENTS.clear();
  reset();
  park.showItems(true);
  adoptItems({ opened: '2026-11-21', items: {} });
  setBounds(far ? { minX: -2, maxX: 60, minY: -2, maxY: 60 } : { minX: -2, maxX: 27, minY: -2, maxY: 18 });
  const p = { key: '/tmp/train', ox: 4, oy: 4, ents: [] };
  const e = { id: 'a', gx: 11, gy: 7.6, seed: 0, a: { key: 'a', startedAt: 1, vs: 'idle' }, prompts: [] };
  p.ents.push(e);
  e.plot = p;
  ENTS.set('a', e);
  const snap = snapStation([10, far ? 60 : 18]);
  assert.equal(snap.ok, true, snap.why);
  adoptItems({ opened: '2026-11-21', items: { 'item:st': { kind: 'station', at: snap.spot, side: snap.side } } });
  return { p, spot: snap.spot };
}
const period = (r) => r.length / 2 + 2 + TRAIN_DWELL;

test('train: as it comes in, guests queue at the station\'s door; who\'s aboard gets off, then they get on, and it leaves with them', () => {
  const { p, spot } = setup();
  const r = railway();
  const P = period(r);
  const k = 1000;
  // the page opens with the train under way, due in at stop k in 25 s
  const w0 = k * P - 25;
  let t = 0;
  const step = (secs) => { for (const end = t + secs; t < end; t += 0.05) { setWall((w0 + t) * 1000); setClock(t); stepCrowd(p); } };
  step(0.05);
  const L = train().load;
  assert.equal(L.riders, tripLoad(k - 1), 'a trip under way when the page opened has riders aboard');
  const aboard = L.riders;
  assert.equal(L.calling, false, 'not due yet');
  const { due } = itemInfo('item:st').train;
  assert.ok(due >= 24 && due <= 26, `its menu has it due in 25 s: ${due}`);
  // its station calls for riders as it comes in: they queue at its front door, on the park's side
  step(25 - TRAIN_CALL + 0.5);
  assert.equal(L.calling, true, 'due in: calling');
  let queued = 0;
  for (let i = 0; i < (TRAIN_CALL - 1) / 0.05; i++) {
    step(0.05);
    const c = CROWDS.get(p.key);
    const q = c.guests.filter((g) => !g.gone && g.mode === 'queue' && g.ride === 'train');
    queued = Math.max(queued, q.length);
    for (const g of q) assert.ok(g.y < spot[1], `queued on the park's side of the station: ${g.x}, ${g.y}`);
  }
  assert.ok(queued > 0, 'guests queue for it');
  assert.equal(L.riders, aboard, 'nobody gets on, or off, before it\'s in');
  // in: its riders off first, and only then the queue on
  const c = CROWDS.get(p.key);
  const was = new Set(c.guests);
  let off = 0;
  let boardedEarly = false;
  let prev = L.riders;
  while (trainAt(r, w0 + t).moving) step(0.05);
  for (let i = 0; i < TRAIN_DWELL / 0.05 + 2; i++) {
    step(0.05);
    for (const g of c.guests) if (!was.has(g)) { was.add(g); off++; assert.ok(g.y < spot[1], 'off on the park\'s side'); }
    if (L.riders > prev && L.out > 0) boardedEarly = true;
    prev = L.riders;
  }
  assert.equal(off, aboard, 'everyone who was aboard got off');
  assert.equal(boardedEarly, false, 'nobody got on till they were off');
  assert.ok(trainAt(r, w0 + t).moving, 'it has left, on time');
  assert.equal(L.calling, false, 'the call is over');
  assert.ok(L.riders > 0 && L.riders <= TRAIN_CAP, `it left with riders: ${L.riders}`);
  assert.equal(c.guests.filter((g) => !g.gone && g.ride === 'train').length, 0, 'the rest went back to the crowd');
  // its carriages show who's aboard, filled from the front
  const n = L.riders;
  const want = [1, 2, 3].map((i) => ['carempty', 'carhalf', 'car'][Math.max(0, Math.min(2, n - 2 * (i - 1)))]);
  const cars = trainCars();
  assert.equal(cars.length, 4);
  assert.match(cars[0].frame, /^engine\d$/);
  assert.deepEqual(cars.slice(1).map((d) => d.frame.slice(0, -1)), want, `${n} aboard`);
  // round it goes with them, nobody getting on or off
  const riding = L.riders;
  step(20);
  assert.equal(L.riders, riding);
  assert.equal(trainInfo().aboard, riding);
});

test('train: a station on no area\'s ground has no crowd, and its train fills and empties as it goes', () => {
  const { p } = setup({ far: true });
  const r = railway();
  const P = period(r);
  const k = 2000;
  for (const [into, trip] of [[3, k], [20, k], [P + 30, k + 1]]) {
    setWall((k * P + into) * 1000);
    setClock(into);
    stepCrowd(p);
    park.parkItems(into);
    assert.equal(train().load.riders, tripLoad(trip), `${into} s into trip ${k}`);
    assert.equal(train().load.calling, false);
  }
  const c = CROWDS.get(p.key);
  assert.equal(c.guests.filter((g) => g.ride === 'train').length, 0, 'nobody walks to it');
});
