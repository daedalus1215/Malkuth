// Human's art pass (#24): the rules every lifted family keeps, held for every look of the quarters' kinds. A look stays
// at 120 solids or fewer, so none starts baking in parts (solid/bake-math.js FRAME_SOLIDS); one already over before
// its lift may grow by half at most. A lifted kind has three looks, picked by its place; one not yet lifted has one.
// After dark at most two of a building's lit windows glow, on the side that's seen. (How each looks is the owner's
// sign-off, on its dev page: test-quarters.html?set=…&before=1&v=all.)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.XDG_STATE_HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-wc3town-art-pass-'));
globalThis.Path2D ??= class { moveTo() {} lineTo() {} closePath() {} rect() {} arc() {} ellipse() {} };
const kept = new Map();
globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)), removeItem: (k) => kept.delete(k) };
const { VARIANTS, litOf, coloursOf } = await import('../public/themes/wc3town/js/quarters-plan.js');
const { FRAME_SOLIDS } = await import('../public/solid/bake-math.js');
const { setDarkness } = await import('../public/fieldguide/dim.js');
const SETS = {
  homes: (await import('../public/themes/wc3town/js/homes-plan.js')).default,
  trade: (await import('../public/themes/wc3town/js/trade-plan.js')).default,
  civic: (await import('../public/themes/wc3town/js/civic-plan.js')).default,
  harbour: (await import('../public/themes/wc3town/js/harbour-plan.js')).default,
};

/** The looks over 120 solids before the art pass (#24's count), by set, kind, level and annex: they may grow by half at most. */
const OVER_BEFORE = Object.freeze({ 'homes.tenement.l3a0': 135, 'homes.tenement.l4a1': 166, 'homes.tenement.l4a2': 170 });
/** A stage's place on its kind's ladder, as OVER_BEFORE has it (a built building's solids are its level's and annex's). */
const rung = (set, st) => `${set.id}.${st.kind}.${st.built ? `l${st.level}` : `f${st.floors}p${st.part}`}a${st.annex}`;
/** Every step of the ladder, from the first scaffold to 2M (stepAt's: each look a building wears). */
const TOKENS = [0, 10e3, 20e3, 30e3, 40e3, 50e3, 60e3, 140e3, 220e3, 300e3, 380e3, 460e3, 540e3, 620e3, 700e3, 2e6];
/** Each look of set's kind at tokens: as built, and (a harbour building by its basin) turned with no strip of its own. */
function* looksOf(set, kind) {
  const n = set.KINDS[kind].variants || 1;
  for (const tokens of TOKENS) {
    const s0 = set.stageOf(tokens, kind);
    for (let variant = 0; variant < n; variant++) {
      yield { s0, st: n > 1 ? { ...s0, variant } : s0 };
      if (set.id === 'harbour') yield { s0, st: { ...s0, variant, turn: 1, strip: false } };
    }
  }
}

test('every look stays at 120 solids or fewer, so none bakes in parts; one over before its lift grows by half at most', () => {
  assert.equal(FRAME_SOLIDS, 120, "the bake's frame (bake-math.js), as #24 counted it");
  for (const [id, set] of Object.entries(SETS)) for (const kind of set.NAMES) for (const { s0, st } of looksOf(set, kind)) {
    const solids = set.geomOf(st).parts.length + 1, before = OVER_BEFORE[rung(set, s0)]; // (+1: its plinth, quarters.js's)
    const cap = before ? Math.floor(before * 1.5) : FRAME_SOLIDS;
    assert.ok(solids <= cap, `${id} ${set.lookName(st)}: ${solids} solids (at most ${cap})`);
  }
});

test("every solid's material is one of the quarters' colours, in every palette (one missing can't be baked)", () => {
  for (const palette of ['A', 'B', 'C']) {
    const C = coloursOf(palette, '#e01f1f');
    for (const set of Object.values(SETS)) for (const kind of set.NAMES) for (const { st } of looksOf(set, kind)) {
      for (const p of set.geomOf(st).parts) assert.match(C[p.m] || '', /^#[0-9a-f]{6}$/, `${palette} ${set.lookName(st)}: its ${p.m}`);
    }
  }
});

test('a lifted kind has three looks, picked by its place, each its own bake; a kind not yet lifted has one', () => {
  for (const set of Object.values(SETS)) for (const kind of set.NAMES) {
    const n = set.KINDS[kind].variants || 1, st = set.stageOf(700e3, kind);
    assert.ok(n === 1 || n === VARIANTS, `${set.id} ${kind}: one look, or ${VARIANTS}`);
    const names = new Set(Array.from({ length: n }, (_, variant) => set.lookName({ ...st, variant })));
    assert.equal(names.size, n, `${set.id} ${kind}: a look's name for each`);
    if (n > 1) {
      const shapes = new Set(Array.from({ length: n }, (_, variant) => JSON.stringify(set.geomOf({ ...st, variant }).parts.map((p) => [p.m, p.x, p.y, p.w, p.d, p.z, p.h]))));
      assert.equal(shapes.size, n, `${set.id} ${kind}: its looks differ`);
    }
  }
});

test('after dark at most two lit windows glow, on the side that is seen; none asleep, none by day', () => {
  /** A context counting the glows drawn on it (each a radial gradient). */
  const counter = () => { let n = 0; const ctx = new Proxy({ canvas: { width: 1600, height: 1000 } }, { get: (o, k) => (k in o ? o[k] : k === 'createRadialGradient' ? () => { n++; return { addColorStop() {} }; } : k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : k === 'getTransform' ? () => ({ a: 1, b: 0, c: 0, d: 1, e: 800, f: 600 }) : () => {}), set: (o, k, v) => { o[k] = v; return true; } }); return { ctx, n: () => n }; };
  for (const set of Object.values(SETS)) for (const kind of set.NAMES) for (const { st } of looksOf(set, kind)) {
    const g = set.geomOf(st), lit = litOf(g);
    assert.ok(lit.length <= 2, `${set.lookName(st)}: two at most`);
    const all = g.parts.filter((p) => p.m === 'lit'), near = (p) => p.x + p.w + p.y + p.d;
    for (const p of lit) assert.ok(all.filter((q) => near(q) > near(p) + 0.12).length <= 2 * lit.length, `${set.lookName(st)}: nearest the view`);
  }
  try {
    for (const set of Object.values(SETS)) for (const kind of set.NAMES) {
      const lit = litOf(set.geomOf(set.stageOf(2e6, kind))).length;
      setDarkness(1);
      const night = counter();
      set.drawAgent(night.ctx, 3, 3, { tokens: 2e6, vs: 'idle', t: 1, team: '#e01f1f', kind, palette: 'A', place: 'x' });
      assert.equal(night.n(), 1 + lit, `${set.id} ${kind}: its door's lantern, and ${lit} window${lit === 1 ? '' : 's'}`);
      const asleep = counter();
      set.drawAgent(asleep.ctx, 3, 3, { tokens: 2e6, vs: 'asleep', t: 1, team: '#e01f1f', kind, palette: 'A', place: 'x' });
      assert.equal(asleep.n(), 0, `${set.id} ${kind}: asleep, dark`);
      setDarkness(0);
      const day = counter();
      set.drawAgent(day.ctx, 3, 3, { tokens: 2e6, vs: 'idle', t: 1, team: '#e01f1f', kind, palette: 'A', place: 'x' });
      assert.equal(day.n(), 0, `${set.id} ${kind}: by day, none`);
    }
  } finally { setDarkness(0); }
});
