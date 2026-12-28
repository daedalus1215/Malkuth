// Map signal legibility at density (fast-loop §6.3, #157, from #153): a bigger, outlined beacon that keeps its
// state colours and blink/pulse; one smaller, quieter ring per building for blocked/done (none for error); and every
// agent's bubble stacked clear of every other so no glyph is hidden in a cluster.
import test from 'node:test';
import assert from 'node:assert/strict';
import { STATE } from '../public/themes/city/js/palette.js';
import { FOOT, stationAt, drawBeacon, drawStation, drawOverlay, drawRings, layoutOverlays } from '../public/themes/city/js/skyline.js';
import { SHEET as CITY } from '../public/themes/city.js';
import { themeById } from '../public/themes/index.js';

globalThis.Path2D ??= class { moveTo() {} lineTo() {} closePath() {} rect() {} };

/** A canvas that draws nothing but records its path fills/strokes, gradients (glows) and texts in ctx-space coords. */
function recorder({ charW = 7.5 } = {}) {
  const fills = [], strokes = [], texts = [], glows = [], dashes = [];
  let m = [1, 0, 0, 1, 0, 0]; // [a, b, c, d, e, f]: (x, y) -> (a*x + c*y + e, b*x + d*y + f)
  const stack = [];
  const px = (x, y) => m[0] * x + m[2] * y + m[4];
  const py = (x, y) => m[1] * x + m[3] * y + m[5];
  let shapes = [];
  const t = {
    fills, strokes, texts, glows, dashes,
    globalAlpha: 1, globalCompositeOperation: 'source-over', lineWidth: 1,
    save() { stack.push(m.slice()); },
    restore() { const s = stack.pop(); if (s) m = s; },
    transform(a, b, c, d, e, f) {
      m = [m[0] * a + m[2] * b, m[1] * a + m[3] * b, m[0] * c + m[2] * d, m[1] * c + m[3] * d, m[0] * e + m[2] * f + m[4], m[1] * e + m[3] * f + m[5]];
    },
    rotate(rad) { t.transform(Math.cos(rad), Math.sin(rad), -Math.sin(rad), Math.cos(rad), 0, 0); },
    translate(x, y) { t.transform(1, 0, 0, 1, x, y); },
    scale(x, y = x) { t.transform(x, 0, 0, y, 0, 0); },
    beginPath() { shapes = []; },
    closePath() {},
    moveTo() {}, lineTo() {}, arc() {}, quadraticCurveTo() {}, bezierCurveTo() {},
    ellipse(x, y, rx, ry) {
      const cx = px(x, y), cy = py(x, y);
      shapes.push({ kind: 'ellipse', x: cx, y: cy, rx: Math.abs(rx * m[0]), ry: Math.abs(ry * m[3]) });
    },
    roundRect(x, y, w, h) {
      shapes.push({ kind: 'roundRect', x: px(x, y), y: py(x, y), w: w * m[0], h: h * m[3] });
    },
    fillRect(x, y, w, h) {
      if (t.globalCompositeOperation === 'lighter') glows.push({ x: px(x, y), y: py(x, y), w: w * m[0], h: h * m[3], color: t.fillStyle });
    },
    fill() { fills.push({ color: t.fillStyle, shapes: shapes.map((s) => ({ ...s })) }); },
    stroke() { strokes.push({ color: t.strokeStyle, lineWidth: t.lineWidth, shapes: shapes.map((s) => ({ ...s })) }); },
    fillText(text, x, y) { texts.push({ text: String(text), x: px(x, y), y: py(x, y) }); },
    measureText(s) { return { width: String(s).length * charW }; },
    createRadialGradient() { return { addColorStop() {} }; },
    createLinearGradient() { return { addColorStop() {} }; },
    setLineDash(d) { dashes.push(d); },
  };
  return t;
}

const overlap = (a, b, eps = 1e-4) => a.x < b.x + b.w - eps && b.x < a.x + a.w - eps && a.y < b.y + b.h - eps && b.y < a.y + a.h - eps;
const alphaOf = (css) => { const m = String(css).match(/rgba?\([^)]*\)/); if (!m) return 1; const parts = m[0].match(/[\d.]+/g); return parts.length > 3 ? Number(parts[3]) : 1; };

/** One block's six towers like the #153 hard bar: mixed states, varied token heights, real City placement. */
function clusterBlock() {
  const p = { key: '/map-signals/alpha', ox: -4, oy: -4, ents: [], allEnts: [] };
  const specs = [
    { state: 'blocked', tokens: 120e3, question: 'Allow Bash?' },
    { state: 'error', tokens: 80e3 },
    { state: 'blocked', tokens: 60e3, question: 'Which file?' },
    { state: 'error', tokens: 40e3 },
    { state: 'done', tokens: 200e3 },
    { state: 'tool', tokens: 150e3, tool: { name: 'Bash', cat: 'shell', summary: 'npm test' } },
  ];
  const ents = specs.map((s, i) => {
    const a = { id: `claude:alpha-${i + 1}`, key: `key-${i + 1}`, name: `alpha-${i + 1}`, title: `alpha ${i + 1}`, harness: 'claude', model: 'claude-opus-5-5', vs: s.state, ...s };
    const e = { id: a.id, a, seed: i * 0.7, station: i, plotKey: p.key, born: 0, gone: null };
    // where layout.js puts it: stationAt gives its point on the block from the block's corner
    const own = stationAt(i, e, p, new Map());
    e.gx = p.ox + own.at[0];
    e.gy = p.oy + own.at[1];
    drawStation(recorder(), e, { vs: s.state, t: 1, band: '#f6c343' });
    p.ents.push(e); p.allEnts.push(e);
    return e;
  });
  return { p, ents };
}

test('beacon: 4px dot with a thin dark outline; state colour and glow while lit, dark without glow when idle/asleep/rested', () => {
  const seed = 0.3;
  for (const vs of ['thinking', 'tool', 'responding', 'error']) {
    const ctx = recorder();
    drawBeacon(ctx, 10, 20, vs, 1, seed);
    const dot = ctx.fills.find((f) => f.shapes[0]?.kind === 'ellipse');
    assert.ok(dot, `${vs}: dot drawn`);
    assert.equal(dot.shapes[0].rx, 4);
    assert.equal(dot.shapes[0].ry, 4);
    assert.equal(dot.color, STATE[vs].color);
    assert.equal(ctx.glows.length, 1, `${vs}: keeps its glow`);
    assert.equal(ctx.strokes.length, 1, `${vs}: outlined`);
    assert.equal(ctx.strokes[0].lineWidth, 1);
    assert.ok(alphaOf(ctx.strokes[0].color) >= 0.8, 'dark, mostly opaque outline');
  }
  for (const vs of ['idle', 'asleep', 'rested']) {
    const ctx = recorder();
    drawBeacon(ctx, 10, 20, vs, 1, seed);
    assert.equal(ctx.fills.filter((f) => f.shapes[0]?.kind === 'ellipse').length, 1);
    assert.equal(ctx.fills.find((f) => f.shapes[0]?.kind === 'ellipse').shapes[0].rx, 4);
    assert.equal(ctx.glows.length, 0, `${vs}: unlit, no glow`);
    assert.equal(ctx.strokes.length, 1);
  }
});

test('beacon: blocked still blinks (glow only on the lit half of the blink)', () => {
  const seed = 0;
  const lit = recorder(), dark = recorder();
  // find two nearby times either side of a blink crossing
  let tLit = 0, tDark = 0;
  for (let t = 0; t < 1; t += 0.01) {
    if (Math.sin(t * 10 + seed) > 0.5 && !tLit) tLit = t + 0.001;
    if (Math.sin(t * 10 + seed) < -0.5) tDark = t;
  }
  drawBeacon(lit, 0, 0, 'blocked', tLit, seed);
  drawBeacon(dark, 0, 0, 'blocked', tDark, seed);
  assert.equal(lit.glows.length, 1, 'lit half glows');
  assert.equal(lit.fills.find((f) => f.shapes[0]?.kind === 'ellipse').color, STATE.blocked.color);
  assert.equal(dark.glows.length, 0, 'dark half does not glow');
  assert.notEqual(dark.fills.find((f) => f.shapes[0]?.kind === 'ellipse').color, STATE.blocked.color);
  assert.equal(dark.strokes.length, 1, 'still outlined while blinking dark');
});

test('rings: blocked and done draw one smaller, quieter ring per building; error draws none; selection ring unchanged', () => {
  const baseRx = FOOT * 32 + 14, baseRy = FOOT * 16 + 7;
  const e = { id: 'x', a: {}, gx: 1, gy: 1, plotKey: 'p' };
  for (const vs of ['blocked', 'done']) {
    for (const t of [0, 0.5, 1.2, 3.7]) {
      const ctx = recorder();
      drawRings(ctx, e, { vs, t, selected: false, hovered: false, kin: null });
      const ringEllipses = ctx.strokes.flatMap((s) => s.shapes.filter((sh) => sh.kind === 'ellipse'));
      assert.equal(ringEllipses.length, 1, `${vs} at ${t}: one ring, de-duplicated (was two)`);
      assert.ok(ringEllipses[0].rx <= baseRx + 8 + 1e-6, `max radius x smaller (+8, not +22): ${ringEllipses[0].rx}`);
      assert.ok(ringEllipses[0].ry <= baseRy + 4 + 1e-6, `max radius y smaller (+4, not +11): ${ringEllipses[0].ry}`);
      assert.ok(alphaOf(ctx.strokes[0].color) <= 0.5 + 1e-6, `alpha lower (≤0.5, was 0.8): ${ctx.strokes[0].color}`);
    }
  }
  const err = recorder();
  drawRings(err, e, { vs: 'error', t: 1, selected: false, hovered: false, kin: null });
  assert.equal(err.strokes.length, 0, 'error still has no ring');

  const sel = recorder();
  drawRings(sel, e, { vs: 'idle', t: 1, selected: true, hovered: false, kin: null });
  assert.equal(sel.strokes.length, 1, 'selection ring still drawn');
  assert.ok(sel.dashes.length >= 1, 'selection ring stays dashed');
});

test('bubbles: at clustered density on one block, every agent glyph is drawn and none overlap at any zoom or bob phase', () => {
  const { ents } = clusterBlock();
  for (const zoom of [0.45, 0.8, 1.0, 1.6, 2.5]) {
    for (const t0 of [0, 0.37, 0.91, 1.63]) {
      // lay out once per t0, then let bob run across 40 frames WITHOUT re-laying out: offsets must already leave bob room
      layoutOverlays(ents, recorder(), zoom);
      const k = Math.min(1.9, Math.max(0.9, 1 / zoom));
      for (let f = 0; f < 40; f++) {
        const t = t0 + f * 0.17;
        const boxes = [];
        for (const e of ents) {
          const ctx = recorder();
          drawOverlay(ctx, e, { vs: e.a.vs, t, k, a: e.a, selected: false, hovered: false, zoom, chip: null });
          const body = ctx.fills.filter((fl) => fl.shapes.some((s) => s.kind === 'roundRect') && fl.color !== 'rgba(12,15,24,0.8)');
          assert.equal(body.length, 1, `${e.id} (${e.a.vs}) still draws its own bubble — never dropped or counted`);
          boxes.push({ id: e.id, r: body[0].shapes.find((s) => s.kind === 'roundRect') });
        }
        for (let i = 0; i < boxes.length; i++) {
          for (let j = i + 1; j < boxes.length; j++) {
            assert.ok(!overlap(boxes[i].r, boxes[j].r), `zoom ${zoom}, t ${t.toFixed(2)}: ${boxes[i].id} overlaps ${boxes[j].id} (${JSON.stringify(boxes[i].r)} vs ${JSON.stringify(boxes[j].r)})`);
          }
        }
      }
    }
  }
});

test('bubbles: unclustered bubbles (well-apart towers, similar heights) stay at their natural spot above their beacons', () => {
  const e1 = { id: 'a', a: { vs: 'tool', state: 'tool', tool: { cat: 'shell' } }, gx: 0, gy: 0, towerTop: 100, seed: 0 };
  const e2 = { id: 'b', a: { vs: 'error', state: 'error' }, gx: 20, gy: 0, towerTop: 100, seed: 0 };
  const baseline = (e) => {
    const ctx = recorder();
    drawOverlay(ctx, e, { vs: e.a.vs, t: 0.4, k: 1, a: e.a, selected: false, hovered: false, zoom: 1, chip: null });
    return ctx.fills.map((f) => f.shapes).concat([ctx.texts]);
  };
  layoutOverlays([], recorder(), 1); // (no stacked positions: each bubble sits at its natural anchor)
  const before = [baseline(e1), baseline(e2)];
  layoutOverlays([e1, e2], recorder(), 1);
  assert.deepEqual(baseline(e1), before[0], 'e1 untouched when nothing overlaps it');
  assert.deepEqual(baseline(e2), before[1], 'e2 untouched when nothing overlaps it');
});

test('bubbles: badge colours, text and question mark are unchanged (same per-agent discriminator)', () => {
  const e = { id: 'q', a: { vs: 'done', state: 'done', question: 'Ready?' }, gx: 0, gy: 0, towerTop: 50, seed: 0 };
  const ctx = recorder();
  drawOverlay(ctx, e, { vs: 'done', t: 0, k: 1, a: e.a, selected: false, hovered: false, zoom: 1, chip: null });
  const fill = ctx.fills.find((fl) => fl.shapes[0]?.kind === 'roundRect');
  assert.equal(fill.color, '#ffd34d');
  assert.ok(ctx.texts.some((x) => x.text === '?'));
  const ny = { id: 'ny', a: { vs: 'blocked', state: 'blocked' }, gx: 0, gy: 0, towerTop: 50, seed: 0 };
  const nctx = recorder();
  drawOverlay(nctx, ny, { vs: 'blocked', t: 0, k: 1, a: ny.a, selected: false, hovered: false, zoom: 1, chip: null });
  assert.equal(nctx.fills.find((fl) => fl.shapes[0]?.kind === 'roundRect').color, '#ff8a3d');
  assert.ok(nctx.texts.some((x) => x.text === 'needs you'));
});

test('wiring: layoutOverlays rides City\'s shows hooks onto City and Asia themes; Park leaves it optional', () => {
  assert.equal(CITY.features.shows.layoutOverlays, layoutOverlays);
  assert.equal(typeof themeById('city').layoutOverlays, 'function');
  assert.equal(typeof themeById('asia').layoutOverlays, 'function');
  assert.equal(themeById('park').layoutOverlays, undefined);
});
