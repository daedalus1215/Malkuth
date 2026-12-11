// Field guide: the linework and the night tint every theme that wears it shares, in public/fieldguide/. What it
// looks like is checked in a real browser (City before and after the move, at a few hours and zooms); these check the
// state the themes set, the struts' line, and that no theme reaches into City for them.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { rgb } from '../public/draw.js';
import { inkOf, inkZoom, lineWidth, beam, line } from '../public/fieldguide/ink.js';
import { setDarkness, darkness, dim } from '../public/fieldguide/dim.js';
import { update, darkAt, DARK } from '../public/themes/city/js/light.js';

// a canvas that draws nothing, and keeps each stroke's colour and width
const recorder = () => {
  const strokes = [];
  const o = { strokes };
  return new Proxy(o, {
    get: (t, k) => {
      if (k in t) return t[k];
      if (k === 'stroke') return () => strokes.push([t.strokeStyle, t.lineWidth]);
      return () => {};
    },
    set: (t, k, v) => ((t[k] = v), true),
  });
};

test('field guide: dim follows the darkness the theme sets, and nothing else', () => {
  setDarkness(0);
  assert.equal(dim('#c94a3b'), '#c94a3b', 'by day: as it is');
  setDarkness(1);
  assert.equal(darkness(), 1);
  const [r, g, b] = rgb(dim('#c0c0c0'));
  assert.ok(r < 0xc0 && b < 0xc0, 'at night: darker');
  assert.ok(b > r && b > g, 'and bluer');
  assert.equal(dim('#c0c0c0', 0), '#c0c0c0', "k 0: the night doesn't reach it");
  setDarkness(0.5);
  const half = rgb(dim('#c0c0c0'));
  assert.ok(half[0] > r && half[0] < 0xc0, 'at dusk: between');
  setDarkness(7);
  assert.equal(darkness(), 1, 'held to 0–1');
  setDarkness(0);
});

test("field guide: City's clock sets the darkness each frame", () => {
  const Real = Date;
  for (const h of [12, 19, 23]) {
    globalThis.Date = class extends Real {
      getHours() { return h; }
      getMinutes() { return 0; }
    };
    try { update(); } finally { globalThis.Date = Real; }
    assert.equal(darkness(), darkAt(h), `at ${h}:00`);
    assert.equal(darkness(), DARK, "the same as City's own");
  }
  update();
});

test('field guide: a beam and a line are stroked in their line, then over it in their colour', () => {
  inkZoom(1);
  for (const draw of [(c) => beam(c, [0, 0], [10, 10], 2, '#9aa3ad'), (c) => line(c, [[0, 0], [5, 2], [10, 0]], 2, '#9aa3ad', true)]) {
    const ctx = recorder();
    draw(ctx);
    assert.deepEqual(ctx.strokes, [[inkOf('#9aa3ad'), 2 + 2 * lineWidth()], ['#9aa3ad', 2]]);
  }
  inkZoom(2);
  const ctx = recorder();
  beam(ctx, [0, 0], [1, 1], 1, '#9aa3ad');
  assert.equal(ctx.strokes[0][1], 1 + 2 * lineWidth(), 'its line follows the zoom');
  inkZoom(1);
});

test("field guide: ink and dim come from Field guide, never from City's modules", () => {
  const root = path.join(import.meta.dirname, '..');
  assert.ok(!fs.existsSync(path.join(root, 'public/themes/city/js/ink.js')), "City's ink.js is gone: no shim");
  const files = [];
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) { if (e.name !== 'node_modules') walk(p); } else if (p.endsWith('.js')) files.push(p);
    }
  };
  walk(path.join(root, 'public'));
  walk(path.join(root, 'test'));
  for (const f of files) {
    const src = fs.readFileSync(f, 'utf8');
    assert.ok(!/from '[^']*city\/js\/ink\.js'/.test(src), `${path.relative(root, f)}: ink from fieldguide/ink.js`);
    for (const m of src.matchAll(/import \{([^}]*)\} from '[^']*light\.js'/g)) {
      assert.ok(!/\bdim\b/.test(m[1]), `${path.relative(root, f)}: dim from fieldguide/dim.js`);
    }
  }
});
