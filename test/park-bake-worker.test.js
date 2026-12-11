// The bake off the main thread (bake.js, bake-worker.js): a bake not kept yet is asked of a worker, once, given
// the look to make it in, and kept when it comes back; meanwhile scenery is drawn live and an attraction stands in with
// its nearest phase, or, with nothing to stand in, is baked here and now. What comes back too late is let go, and a
// worker that fails or hangs (or a subject it can't make) leaves the baking here. That a worker's bake is the same as one made
// here, pixel for pixel, needs a browser: checked there (every drawn subject, by day, a winter night and a dusk).
// Here the Worker is a stand-in that keeps what it's sent, and answers when told.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Raster } from './raster.js';
import { stampBaked, clearBaked, baked, offThread, HUNG_MS } from '../public/themes/park/js/bake.js';
import { setDarkness, setTint } from '../public/fieldguide/dim.js';
import { setSnow } from '../public/fieldguide/snow.js';
import { inkZoom } from '../public/fieldguide/ink.js';

class FakeWorker {
  static made = [];
  constructor(url, opts) {
    this.url = String(url);
    this.opts = opts;
    this.sent = [];
    FakeWorker.made.push(this);
  }
  postMessage(m) { this.sent.push(m); }
  terminate() { this.dead = true; }
  /** Answers ask m with a bake (or err), as bake-worker.js does. */
  answer(m, { err = null, closed = [] } = {}) {
    const img = { width: 8, height: 8, close: () => closed.push(m.ask) };
    this.onmessage({ data: { ask: m.ask, id: m.id, e: err ? null : { img, w: 8, h: 8, l: 4, u: 4, z: m.z, lights: [], bytes: 256 }, err } });
  }
}

const RED = '#e9533d';
// a made-up ride and a made-up piece of scenery, each counting the times it's drawn (made here)
const drawn = { ride: 0, tree: 0 };
const RIDE = { META: { kind: 'ride', run: 8, height: 1 }, draw: (ctx) => { drawn.ride++; ctx.fillStyle = RED; ctx.fillRect(-3, -3, 6, 6); } };
const TREE = { META: { kind: 'scenery', height: 1 }, draw: (ctx) => { drawn.tree++; ctx.fillStyle = '#3a7a3a'; ctx.fillRect(-2, -6, 4, 6); } };
const run = (phase) => ({ frame: `run${phase}`, stage: 'open', state: 'run', phase });
const idle = { frame: 'idle', stage: 'open', state: 'idle', phase: 0 };
const OAK = { frame: 'oak' };

// the map's canvas: what's laid down on it kept
const map = () => {
  const images = [];
  return { images, getTransform: () => ({ a: 2, b: 0, c: 0, d: 2, e: 0, f: 0 }), drawImage: (img) => images.push(img), save() {}, restore() {} };
};

/** Runs body with a browser's globals stood in for (a Worker, OffscreenCanvas, a document), baking off the main thread. */
function inBrowser(body) {
  const was = { Worker: globalThis.Worker, OffscreenCanvas: globalThis.OffscreenCanvas, document: globalThis.document };
  Object.assign(globalThis, { Worker: FakeWorker, OffscreenCanvas: Raster, document: {} });
  FakeWorker.made.length = 0;
  drawn.ride = drawn.tree = 0;
  setTint([0.3, 0.4, 0.6], null);
  setDarkness(0, 0);
  setSnow(null);
  inkZoom(2);
  try {
    assert.equal(offThread(true), true);
    clearBaked();
    body();
  } finally {
    offThread(false); // (its worker let go)
    clearBaked();
    for (const [k, v] of Object.entries(was)) if (v === undefined) delete globalThis[k]; else globalThis[k] = v;
  }
}
const worker = () => FakeWorker.made[FakeWorker.made.length - 1];

test('bake worker: there is none to ask without a Worker (Node, the tests): everything is baked here', () => {
  assert.equal(typeof globalThis.Worker, 'undefined');
  assert.equal(offThread(true), false);
});

test('bake worker: scenery not baked yet is asked of the worker once, drawn live meanwhile, and stamped once it\'s back', () => {
  inBrowser(() => {
    assert.equal(stampBaked(map(), TREE, 'tree', OAK, 0, 0, RED, 1, 7), false, 'drawn live this frame');
    assert.equal(stampBaked(map(), TREE, 'tree', OAK, 0, 0, RED, 1, 7), false);
    assert.equal(FakeWorker.made.length, 1, 'one worker');
    const w = worker();
    assert.match(w.url, /bake-worker\.js$/);
    assert.equal(w.opts.type, 'module');
    assert.equal(w.sent.length, 1, 'asked once, not every frame');
    assert.equal(drawn.tree, 0, 'not made here');
    const [m] = w.sent;
    assert.equal(m.name, 'tree');
    assert.equal(m.z, 2);
    assert.deepEqual(m.args, OAK);
    assert.deepEqual(Object.keys(m.look).sort(), ['dark', 'ink', 'season', 'snow', 'tints', 'warm'], 'all the look a bake is made in');
    assert.equal(baked().asked, 1);
    w.answer(m);
    assert.equal(baked().asked, 0);
    assert.equal(baked().away, 1);
    const c = map();
    assert.equal(stampBaked(c, TREE, 'tree', OAK, 0, 0, RED, 1, 7), true, 'stamped from the bake that came back');
    assert.equal(c.images.length, 1);
    assert.equal(w.sent.length, 1, 'not asked again');
  });
});

test('bake worker: an attraction with nothing to stand in is baked here; its next phase stands in and is asked', () => {
  inBrowser(() => {
    assert.equal(stampBaked(map(), RIDE, 'ride', idle, 0, 0, RED), true);
    assert.equal(drawn.ride, 1, 'baked here: never a blank');
    assert.equal(FakeWorker.made.length, 0, 'nothing asked');
    const c = map();
    assert.equal(stampBaked(c, RIDE, 'ride', run(3), 0, 0, RED), true);
    assert.equal(c.images.length, 1, 'its idle laid down meanwhile');
    assert.equal(drawn.ride, 1, 'not made here');
    assert.equal(baked().stood, 1);
    const w = worker();
    assert.equal(w.sent.length, 1);
    assert.deepEqual(w.sent[0].args, run(3));
    assert.equal(w.sent[0].seed, 0, 'an attraction\'s bake is every chat\'s');
    w.answer(w.sent[0]);
    assert.equal(baked().n, 2, 'its idle and its run phase kept');
    stampBaked(map(), RIDE, 'ride', run(3), 0, 0, RED);
    assert.equal(w.sent.length, 1);
  });
});

test('bake worker: what comes back after the cache is cleared, or a second time, is let go', () => {
  inBrowser(() => {
    stampBaked(map(), TREE, 'tree', OAK, 0, 0, RED, 1, 7);
    const w = worker();
    const [m] = w.sent;
    clearBaked();
    const closed = [];
    w.answer(m, { closed });
    assert.equal(closed.length, 1, 'its bitmap let go');
    assert.equal(baked().n, 0);
    // or once baking off the main thread is turned off: what was asked is let go, and it is baked here
    stampBaked(map(), TREE, 'tree', OAK, 0, 0, RED, 1, 7);
    const m2 = w.sent[1];
    offThread(false);
    stampBaked(map(), TREE, 'tree', OAK, 0, 0, RED, 1, 7);
    assert.equal(drawn.tree, 1, 'baked here');
    w.answer(m2, { closed });
    assert.equal(closed.length, 2);
    assert.equal(baked().n, 1);
  });
});

test('bake worker: a subject the worker can\'t make is baked here from then on', () => {
  inBrowser(() => {
    stampBaked(map(), TREE, 'tree', OAK, 0, 0, RED, 1, 7);
    const w = worker();
    w.answer(w.sent[0], { err: 'no drawing called tree' });
    assert.equal(stampBaked(map(), TREE, 'tree', OAK, 0, 0, RED, 1, 7), true, 'baked here, in the frame\'s time');
    assert.equal(drawn.tree, 1);
    assert.equal(w.sent.length, 1, 'not asked again');
  });
});

test('bake worker: a worker that fails leaves all the baking here', () => {
  inBrowser(() => {
    stampBaked(map(), TREE, 'tree', OAK, 0, 0, RED, 1, 7);
    const w = worker();
    w.onerror(new Error('failed to load'));
    assert.equal(w.dead, true);
    assert.equal(baked().asked, 0);
    assert.equal(stampBaked(map(), TREE, 'tree', OAK, 0, 0, RED, 1, 7), true);
    assert.equal(drawn.tree, 1, 'baked here');
    assert.equal(FakeWorker.made.length, 1, 'no new worker');
  });
});

test('bake worker: no more than 64 are asked at once; the rest wait their turn, never baked here meanwhile', () => {
  inBrowser(() => {
    for (let i = 0; i < 64; i++) assert.equal(stampBaked(map(), TREE, 'tree', { frame: `f${i}` }, 0, 0, RED, 1, 7), false);
    assert.equal(baked().asked, 64);
    assert.equal(stampBaked(map(), TREE, 'tree', { frame: 'f64' }, 0, 0, RED, 1, 7), false, 'the 65th drawn live');
    assert.equal(worker().sent.length, 64, 'not asked yet');
    // an attraction past 64 stands in, rather than being baked here
    stampBaked(map(), RIDE, 'ride', idle, 0, 0, RED);
    assert.equal(drawn.ride, 1);
    const c = map();
    assert.equal(stampBaked(c, RIDE, 'ride', run(2), 0, 0, RED), true);
    assert.equal(c.images.length, 1, 'stood in for');
    assert.equal(drawn.ride, 1, 'not baked here');
    assert.equal(drawn.tree, 0, 'nothing baked here');
    worker().answer(worker().sent[0]);
    assert.equal(stampBaked(map(), TREE, 'tree', { frame: 'f64' }, 0, 0, RED, 1, 7), false, 'room again: asked');
    assert.equal(worker().sent.length, 65);
    assert.equal(worker().sent[64].args.frame, 'f64');
  });
});

test('bake worker: one that never answers is given up on after HUNG_MS: nothing left asked, all baked here from then on', () => {
  const was = globalThis.performance;
  let t = 1000;
  globalThis.performance = { now: () => t }; // (a clock the test moves)
  try {
    inBrowser(() => {
      for (let i = 0; i < 64; i++) stampBaked(map(), TREE, 'tree', { frame: `f${i}` }, 0, 0, RED, 1, 7);
      const w = worker();
      assert.equal(baked().asked, 64, 'the most out at once, and it never answers');
      t += HUNG_MS - 1;
      assert.equal(stampBaked(map(), TREE, 'tree', { frame: 'f64' }, 0, 0, RED, 1, 7), false, 'a slow worker is waited on');
      assert.equal(baked().asked, 64);
      assert.equal(w.dead, undefined);
      t += 2;
      assert.equal(stampBaked(map(), TREE, 'tree', { frame: 'f0' }, 0, 0, RED, 1, 7), true, 'past HUNG_MS: baked here');
      assert.equal(drawn.tree, 1);
      assert.equal(w.dead, true, 'the hung worker let go');
      assert.equal(baked().asked, 0, 'nothing left asked');
      assert.equal(stampBaked(map(), TREE, 'tree', { frame: 'f1' }, 0, 0, RED, 1, 7), true, 'and from then on');
      assert.equal(w.sent.length, 64, 'nothing more asked of it');
      assert.equal(FakeWorker.made.length, 1, 'no new worker');
    });
  } finally {
    globalThis.performance = was;
  }
});
