// The drawn walk cycle: a flat figure's legs swing along the screen whichever way it faces, so its stride
// follows its screen x. Walked along each heading, between one legs-apart moment and the next one foot stays put (the
// planted one) and the other steps on past it: the cycle runs the way it goes and the feet don't slide.
import test from 'node:test';
import assert from 'node:assert/strict';
import { iso } from '../public/draw.js';
import { flatStride, BASE } from '../public/fieldguide/figure.js';
import { walker } from '../public/themes/japan/traffic.js';

// a canvas that draws nothing and keeps each roundRect's x (the flat figure's legs are its first two)
const legsOf = (draw) => {
  const xs = [];
  const ctx = new Proxy({ globalAlpha: 1 }, {
    get: (t, k) => (k in t ? t[k] : k === 'roundRect' ? (x) => xs.push(x) : () => {}),
    set: (t, k, v) => ((t[k] = v), true),
  });
  draw(ctx);
  return xs.slice(0, 2);
};

const STEP = { E: [1, 0], W: [-1, 0], S: [0, 1], N: [0, -1] };

/**
 * Walks draw (at map point gx, gy) along dir for `far` squares; each step, from one turn of the stride (the legs
 * furthest apart, one way or the other) to the next: [how far leg 0 moved, leg 1, the body], screen x.
 */
function steps(dir, draw, far = 2.5, ds = 0.0005) {
  const [dx, dy] = STEP[dir];
  const at = (u) => { const gx = 5 + dx * u, gy = 5 + dy * u; return { legs: legsOf((ctx) => draw(ctx, gx, gy)), x: iso(gx, gy)[0] }; };
  const out = [];
  let prev = at(0), apart = prev.legs[0] - prev.legs[1], grow = 0, mark = prev;
  for (let u = ds; u <= far; u += ds) {
    const cur = at(u);
    const a = cur.legs[0] - cur.legs[1];
    const g = Math.sign(a - apart);
    if (g && grow && g !== grow) { // (the stride turned at prev: the legs were furthest apart, one way or the other)
      out.push([prev.legs[0] - mark.legs[0], prev.legs[1] - mark.legs[1], prev.x - mark.x]);
      mark = prev;
    }
    if (g) grow = g;
    prev = cur; apart = a;
  }
  return out.slice(1); // (the first, from where it started, is part of a step)
}

for (const dir of Object.keys(STEP)) {
  test(`a Japan walker heading ${dir}: one foot planted each step, the other stepping past it`, () => {
    const s = steps(dir, (ctx, gx, gy) => walker(ctx, gx, gy, { dir, seed: 4 }));
    assert.ok(s.length >= 10, `${s.length} steps`);
    for (const [a, b, body] of s) {
      const [still, moved] = Math.abs(a) < Math.abs(b) ? [a, b] : [b, a];
      assert.ok(Math.abs(still) < 0.05, `the planted foot moved ${still.toFixed(3)}px (body ${body.toFixed(3)})`);
      assert.ok(Math.abs(moved - 2 * body) < 0.05, `the stepping foot moved ${moved.toFixed(3)}px, body ${body.toFixed(3)}`);
    }
  });
}

test('the stride: a step (π) is the flat legs\' whole swing, 1.8px at height 12, scaled with the height', () => {
  assert.ok(Math.abs(flatStride(1.8, BASE) - Math.PI) < 1e-9);
  assert.ok(Math.abs(flatStride(3.6, 2 * BASE) - Math.PI) < 1e-9);
  assert.equal(flatStride(0, BASE, 0.7), 0.7);
});

// Japan's modelled people: their walk's clock goes on as they come along their way, on every heading, a loop
// every two steps of 6 rig units (6/45.25 of a square), so a planted foot keeps its place.
test('a modelled walker\'s clock: on as it comes, whichever way it heads, a loop every 12/45.25 of a square', async () => {
  const { loopAt } = await import('../public/themes/japan/people3d.js');
  const { walkedOf } = await import('../public/themes/japan/traffic.js');
  for (const dir of Object.keys(STEP)) {
    const [dx, dy] = STEP[dir];
    const a = walkedOf(5, 5, dir), b = walkedOf(5 + dx * 0.01, 5 + dy * 0.01, dir);
    assert.ok(Math.abs(b - a - 0.01) < 1e-9, `${dir}: walked on by what it moved`);
  }
  assert.ok(Math.abs(loopAt(6 / 45.25) - 0.5) < 1e-9, 'a step is half a loop');
  assert.ok(Math.abs(loopAt(12 / 45.25, 0.25) - 0.25) < 1e-9, 'two steps, the whole loop round');
  assert.ok(loopAt(0.01) > loopAt(0), 'forward is on round the loop');
});
