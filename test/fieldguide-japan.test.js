// Field guide's Japan part (public/fieldguide/japan.js): every part draws, by day and at night, and a palette's remap
// of the materials is what they're drawn in.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setDarkness, setTint } from '../public/fieldguide/dim.js';
import * as J from '../public/fieldguide/japan.js';
import { faceCols } from '../public/draw.js';

globalThis.Path2D ??= class { moveTo() {} lineTo() {} closePath() {} rect() {} };
/** A canvas that writes down every fill colour it's given. */
function recorder() {
  const fills = new Set();
  const ctx = new Proxy({}, {
    get: (o, k) => (k in o ? o[k] : (...a) => (k === 'createLinearGradient' || k === 'createRadialGradient' ? { addColorStop() {} } : undefined)),
    set: (o, k, v) => { if (k === 'fillStyle') fills.add(String(v)); o[k] = v; return true; },
  });
  return { ctx, fills };
}
const ALL = (ctx) => {
  for (const k of ['tile', 'board', 'stoneBoard', 'thatch']) J.roof(ctx, [0, 0, 1.6, 1.2], 14, 12, 0.2, k);
  J.skirt(ctx, [0, 0, 1, 1], [0.1, 0.1, 0.9, 0.9], 10, 15, 0.2, 'tile');
  for (const k of ['plaster', 'blackBoard', 'namako']) J.walls(ctx, 0, 0, 1.6, 1.2, 0, 14, k);
  J.namakoSkirt(ctx, 0, 0, 1, 1, 0, 8);
  J.lattice(ctx, 1, 0.2, 0.8, 1, 9);
  J.latticeX(ctx, 1, 0.2, 0.8, 1, 9);
  for (const k of ['cut', 'rough']) J.base(ctx, [0, 0, 2, 2], 0, 14, k);
  J.chochin(ctx, 10, 10);
  J.stoneLantern(ctx, 0.5, 0.5);
  J.andon(ctx, 1, 1, { glyph: '✳' });
  J.frame(ctx, [0, 0, 1, 1], 0, 16, 1);
  J.scaffold(ctx, [0, 0, 1, 1], 0, 16, 1, 2);
  J.noren(ctx, 1, 0.2, 0.8, 10, 6);
  J.nobori(ctx, 1, 1, 46, '#b8402e', 1, 1);
};

test('every part draws, by day and at night', () => {
  setTint([0.34, 0.4, 0.6]);
  for (const d of [0, 1]) {
    setDarkness(d);
    const { ctx, fills } = recorder();
    assert.doesNotThrow(() => ALL(ctx));
    assert.ok(fills.size > 10, `drawn in its colours (${d ? 'night' : 'day'})`);
  }
  setDarkness(0);
});

test('a palette\'s remap of the materials is what they\'re drawn in', () => {
  setDarkness(0);
  J.setMaterials({ plaster: '#abcdef' });
  const { ctx, fills } = recorder();
  J.walls(ctx, 0, 0, 1, 1, 0, 10, 'plaster');
  const shades = Object.values(faceCols('#abcdef')).filter(Boolean).map(String);
  assert.ok(shades.some((c) => fills.has(c)), 'the plaster\'s faces, as the palette has it');
  assert.ok(!Object.values(faceCols(J.MATERIALS.plaster)).filter(Boolean).map(String).some((c) => fills.has(c)), 'and none of the old');
  assert.equal(J.mat('plaster'), '#abcdef');
  J.setMaterials();
  assert.equal(J.mat('plaster'), J.MATERIALS.plaster, 'and back');
});
