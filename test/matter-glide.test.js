// Gliding between Matter's scales (public/themes/matter/js/glide.js): a sheet worn straight after another Matter sheet
// drew morphs out of it for GLIDE_S; a page opening on a scale doesn't; a blended hook draws both while it glides.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register, wear, gliding, blend, GLIDE_S } from '../public/themes/matter/js/glide.js';

const ctx = () => ({ globalAlpha: 1, calls: [] });
const hook = (name) => (c) => { c.calls.push([name, +c.globalAlpha.toFixed(2)]); return name; };

test('matter glide: a change of scale straight after another glides; a first scale, or a stale one, does not', async () => {
  register('t.a', { drawLow: hook('a') });
  register('t.b', { drawLow: hook('b') });
  register('t.c', { drawLow: hook('c') });
  wear('t.a');
  assert.equal(gliding('t.a'), null, 'the first scale drawn: no glide');
  wear('t.b');
  const k = gliding('t.b');
  assert.ok(k != null && k >= 0 && k < 1, 'worn right after a: gliding');
  // while gliding, the blended hook draws the last scale's fading under its own, and answers with its own
  const c = ctx();
  const r = blend('t.b', 'drawLow', hook('b'))(c);
  assert.equal(r, 'b');
  assert.deepEqual(c.calls.map(([n]) => n), ['a', 'b']);
  assert.equal(c.globalAlpha, 1, 'the alpha put back');
  // the last scale gone a moment: wearing another is a page's first draw, not a glide
  await new Promise((res) => setTimeout(res, 1050));
  wear('t.c');
  assert.equal(gliding('t.c'), null);
  assert.ok(GLIDE_S > 1 && GLIDE_S < 3);
});

test('matter glide: outside a glide a blended hook is just its own', () => {
  register('u.a', { drawSky: hook('ua') });
  const c = ctx();
  wear('u.a');
  blend('u.a', 'drawSky', hook('ua'), 'cover')(c);
  assert.deepEqual(c.calls, [['ua', 1]]);
});
