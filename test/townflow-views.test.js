// Town flow: map views. V steps the normal map through tokens, activity and trouble and round again (Shift+V
// back, Esc to the normal map); each town's value and the tint it asks for are the flow's, the same under every
// sheet; Field guide puts the fade and a town's tint on each colour as the night is put on (dim()), on a town's ground
// after it's laid (view.js), and on what's baked as it's laid (viewState). Off, nothing changes and nothing extra is kept.
import test from 'node:test';
import assert from 'node:assert/strict';
import { VIEWS, FADE, SCALES, viewNow, stepView, endView, townValue, stepIn, tintFor, legendOf, valueSays, tokensShort, agoShort } from '../public/townflow/views.js';
import { dim, setTint, setDarkness, setView, setTown, viewKey, viewState, viewed, lit } from '../public/fieldguide/dim.js';
import { lotOutline, tintOver } from '../public/fieldguide/view.js';
import { FEATURES, townTheme } from '../public/townflow/theme.js';
import { wordsOf, statesOf } from '../public/townflow/words.js';
import { rgb, iso } from '../public/draw.js';

const MIN = 60e3, HOUR = 3600e3, NOW = 1.8e12;
const ent = (a, more = {}) => ({ station: 0, a: { vs: 'idle', ...a }, ...more });

test('views: V steps normal → tokens → activity → trouble → normal; Shift+V back; Esc to the normal map', () => {
  endView();
  assert.equal(viewNow(), null, 'a page opens on the normal map');
  assert.deepEqual(VIEWS, ['tokens', 'activity', 'trouble']);
  assert.deepEqual([1, 2, 3, 4].map(() => stepView(1)), ['tokens', 'activity', 'trouble', null]);
  assert.deepEqual([1, 2, 3, 4].map(() => stepView(-1)), ['trouble', 'activity', 'tokens', null]);
  stepView(1);
  stepView(1);
  assert.equal(endView(), true, 'one was on');
  assert.equal(viewNow(), null);
  assert.equal(endView(), false, 'none on: Esc goes on to what it did before');
});

test('views: a town\'s tokens, its agents\' buildings all told (the done-with ones\' standing too), not its vans', () => {
  const ents = [
    ent({ tokensUsed: 1.5e6 }), ent({ tokensUsed: 2e5, rested: true }), ent({ tokensUsed: 3e5 }, { gone: 2 }),
    ent({ tokensUsed: 9e9 }, { station: null }), ent({}),
  ];
  assert.equal(townValue('tokens', ents), 1.7e6);
  assert.equal(townValue('tokens', []), 0);
});

test('views: a town\'s activity, how long since any of its agents last did something', () => {
  const ents = [ent({ lastActivityAt: NOW - 40 * MIN }), ent({ lastActivityAt: NOW - 3 * MIN }), ent({ stateSince: NOW - 20 * MIN })];
  assert.equal(townValue('activity', ents, NOW), 3 * MIN);
  assert.equal(townValue('activity', [ent({})], NOW), null, 'none ever has');
  assert.equal(townValue('activity', [ent({ lastActivityAt: NOW + 5e3 })], NOW), 0, 'a clock a little ahead: just now');
});

test('views: a town\'s trouble, its agents in error and those waiting on you (not asleep, not done with)', () => {
  const ents = [ent({ vs: 'error' }), ent({ vs: 'blocked' }), ent({ vs: 'blocked' }), ent({ vs: 'error', asleep: true }), ent({ vs: 'blocked', rested: true }), ent({ vs: undefined, state: 'error' })];
  assert.deepEqual(townValue('trouble', ents), { error: 2, blocked: 2 });
  assert.deepEqual(townValue('trouble', [ent({ vs: 'tool' })]), { error: 0, blocked: 0 });
  assert.equal(townValue(null, ents), null, 'no view, no value');
});

test('views: the tokens scale is sequential, each step stronger than the last', () => {
  assert.deepEqual([0, 9999, 1e4, 99999, 1e5, 5e5, 2e6, 1e7, 5e8].map((v) => stepIn('tokens', v)), [0, 0, 1, 1, 2, 3, 4, 5, 5]);
  const ks = SCALES.tokens.map((s) => s.k);
  assert.ok(ks.every((k, i) => i === 0 || k > ks[i - 1]), 'stronger as it goes');
  const t = tintFor('tokens', 3e6);
  assert.deepEqual(t, { tint: rgb(SCALES.tokens[4].tint), k: 0.8, key: 'tokens4' });
  assert.equal(tintFor('tokens', 3.1e6), t, 'the same object for the same step, frame after frame');
});

test('views: activity is warm just now and fades to nothing as a town goes quiet; trouble is red, orange or neutral', () => {
  assert.deepEqual([0, MIN, MIN + 1, 5 * MIN, 15 * MIN, HOUR, 4 * HOUR, 4 * HOUR + 1, null].map((v) => stepIn('activity', v)), [0, 0, 1, 1, 2, 3, 4, 5, 5]);
  const ks = SCALES.activity.map((s) => s.k);
  assert.ok(ks.every((k, i) => i === 0 || k < ks[i - 1]), 'fading as it goes quiet');
  assert.equal(tintFor('activity', 5 * HOUR), null, 'quiet: just the fade');
  assert.equal(tintFor('activity', null), null);
  const [r, g, b] = tintFor('activity', 0).tint;
  assert.ok(r > g && g > b, 'warm');
  assert.equal(tintFor('trouble', { error: 1, blocked: 3 }).key, 'trouble0', 'an error over a wait');
  assert.equal(tintFor('trouble', { error: 0, blocked: 1 }).key, 'trouble1');
  assert.equal(tintFor('trouble', { error: 0, blocked: 0 }), null, 'neutral');
  const red = tintFor('trouble', { error: 1 }).tint, orange = tintFor('trouble', { blocked: 1 }).tint;
  assert.ok(red[0] > 200 && red[1] < 80, 'red');
  assert.ok(orange[0] > 200 && orange[1] > red[1] + 60 && orange[2] < 80, 'orange');
  assert.equal(tintFor(null, 5), null, 'no view');
});

test('views: the legend and a town\'s number, in the sheet\'s words, City\'s by default', () => {
  const city = wordsOf({});
  const states = statesOf({ error: { color: '#f00', label: 'Error' }, blocked: { color: '#fa0', label: 'Needs you' } });
  const L = legendOf('tokens', city, states);
  assert.equal(L.title, 'Tokens');
  assert.deepEqual(L.steps.map((s) => s.label), ['0', '10k', '100k', '500k', '2M', '10M']);
  assert.ok(L.steps.every((s) => /^#[0-9a-f]{6}$/.test(s.swatch)));
  assert.deepEqual(legendOf('trouble', city, states).steps.map((s) => s.label), ['Error', 'Needs you', 'all well']);
  const A = legendOf('activity', city, states).steps;
  assert.equal(A[0].label, 'just now');
  assert.equal(A[A.length - 1].label, 'quiet');
  // a sheet's own words, and its states' labels (Edo's)
  const edo = wordsOf({ viewActivity: 'Bustle', viewWell: 'all quiet', viewQuiet: 'still' });
  const edoStates = statesOf({ error: { label: 'Error' }, blocked: { label: 'Needs you' } }, { error: 'Ablaze', blocked: 'Calls for you' });
  assert.equal(legendOf('activity', edo, edoStates).title, 'Bustle');
  assert.deepEqual(legendOf('trouble', edo, edoStates).steps.map((s) => s.label), ['Ablaze', 'Calls for you', 'all quiet']);
  assert.equal(legendOf(null, city, states), null);
  // the number behind the tint
  assert.equal(valueSays('tokens', 1.23e6, city, states).says, '1.2M');
  assert.equal(valueSays('activity', 30e3, city, states).says, 'just now');
  assert.equal(valueSays('activity', 4 * MIN, city, states).says, '4 min ago');
  assert.equal(valueSays('activity', null, edo, edoStates).says, 'still');
  assert.equal(valueSays('trouble', { error: 1, blocked: 2 }, edo, edoStates).says, '1 Ablaze · 2 Calls for you');
  assert.equal(valueSays('trouble', { error: 0, blocked: 0 }, edo, edoStates).says, 'all quiet');
  assert.equal(valueSays('trouble', { error: 1, blocked: 0 }, city, states).swatch, legendOf('trouble', city, states).steps[0].swatch, 'its card\'s swatch is its legend step\'s');
  assert.deepEqual([840, 12_400, 1e6, 2.5e7].map(tokensShort), ['840', '12k', '1M', '25M']);
  assert.deepEqual([5e3, 90e3, 3 * HOUR, 72 * HOUR].map(agoShort), ['5 s', '2 min', '3 h', '3 d']);
});

test('Field guide: a view fades a colour toward its own grey, then tints it at its own luminance; off, nothing changes', () => {
  const lum = ([r, g, b]) => 0.3 * r + 0.59 * g + 0.11 * b;
  const c = [200, 60, 40];
  assert.deepEqual(viewed(c, 0), c);
  const grey = viewed(c, 1);
  assert.ok(grey.every((v) => Math.abs(v - lum(c)) < 1e-9), 'all the way: its grey');
  const t = viewed(c, 1, [40, 80, 230], 1);
  assert.ok(Math.abs(lum(t) - lum(c)) < 1e-6, 'a tint never lightens or darkens it');
  assert.ok(t[2] > t[0], 'and turns it the tint\'s way');
  // dim(): off, each colour as it was (by day, itself); on, faded; round a town, tinted too, and kept apart
  setTint([0.34, 0.4, 0.6]);
  setDarkness(0);
  setView(0);
  setTown(null);
  assert.equal(viewKey(), '');
  assert.equal(dim('#c83c28'), '#c83c28');
  assert.equal(lit('#ffcc00'), '#ffcc00');
  setView(FADE);
  const faded = dim('#c83c28');
  assert.notEqual(faded, '#c83c28');
  assert.match(viewKey(), /^\|v/);
  const town = { tint: [40, 80, 230], k: 0.8, key: 'tokens3' };
  setTown(town);
  const tinted = dim('#c83c28');
  assert.notEqual(tinted, faded, 'a town\'s own tint');
  assert.match(viewKey(), /tokens3/, 'what\'s kept as drawn in a town is kept apart');
  assert.equal(dim('rgba(200,60,40,0.5)').endsWith(',0.5)'), true, 'its alpha kept');
  setTown(null);
  assert.equal(dim('#c83c28'), faded);
  setDarkness(1);
  assert.notEqual(dim('#c83c28'), faded, 'the night on top');
  setDarkness(0);
  setView(0);
  assert.equal(viewKey(), '');
  assert.equal(dim('#c83c28'), '#c83c28', 'off again: as it was');
});

/** A canvas context that notes the fills done to it. */
function fakeCtx() {
  const log = [];
  let m = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
  const st = [];
  return {
    log, canvas: { width: 40, height: 30 }, globalAlpha: 1, globalCompositeOperation: 'source-over', fillStyle: '#000',
    save() { st.push([this.globalAlpha, this.globalCompositeOperation, this.fillStyle, m]); },
    restore() { [this.globalAlpha, this.globalCompositeOperation, this.fillStyle, m] = st.pop(); },
    getTransform() { return m; }, setTransform(...x) { m = x; },
    beginPath() {}, moveTo() {}, lineTo() {}, closePath() {},
    fill() { log.push(['fill', this.globalCompositeOperation, this.globalAlpha, this.fillStyle]); },
    fillRect(x, y, w, h) { log.push(['fillRect', this.globalCompositeOperation, this.globalAlpha, this.fillStyle, w, h]); },
  };
}

test('Field guide: a town\'s ground tinted after it\'s laid, by one color fill over its lot', () => {
  const pts = lotOutline(0, 0, 10);
  assert.deepEqual(pts, [iso(0, 0), iso(10, 0), iso(10, 10), iso(0, 10)]);
  const ctx = fakeCtx();
  tintOver(ctx, pts, [255, 0, 0], 0.85);
  assert.deepEqual(ctx.log, [['fill', 'color', 0.85, 'rgb(255,0,0)']]);
  assert.equal(ctx.globalCompositeOperation, 'source-over', 'left as it was');
  const none = fakeCtx();
  tintOver(none, pts, [1, 2, 3], 0);
  tintOver(none, pts, null, 0.5);
  assert.deepEqual(none.log, []);
});

const sheet = (over = {}) => ({
  id: 'test.views', label: 'Test', words: { viewTrouble: 'Alarms' }, labels: {},
  states: { error: { color: '#f00', label: 'Error' }, blocked: { color: '#fa0', label: 'Needs you' } },
  voices: {}, ambience: [], wear: () => {},
  features: Object.fromEntries(FEATURES.map((f) => [f, {}])), ...over,
});
const plot = (key, ents, ox = 0) => ({ key, ox, oy: 0, ents });

test('the theme: the view and its legend for the app, and a town\'s drawing in its tint, only in a view', () => {
  endView();
  setTint([0.34, 0.4, 0.6]);
  setDarkness(0);
  const seen = [];
  const draw = (tag) => (ctx) => seen.push([tag, dim('#c83c28'), viewKey()]);
  const features = Object.fromEntries(FEATURES.map((f) => [f, {}]));
  features.pulse = { backdropKey: () => 'ground' };
  features.headquarters = {
    drawBuilding: draw('hall'), drawPlotShadow: draw('shadow'),
    plotScenery: (p) => [{ d: 1, draw: draw('scenery') }],
  };
  features.building = { drawStation: draw('station') };
  const t = townTheme(sheet({ features }));
  const hot = plot('/hot', [ent({ vs: 'error' })]), calm = plot('/calm', [ent({ vs: 'idle' })], 12);
  const w = { cam: { z: 1 }, plots: new Map([[hot.key, hot], [calm.key, calm]]) };
  const frame = () => {
    seen.length = 0;
    const ctx = fakeCtx();
    const key = t.backdropKey(w);
    for (const p of [hot, calm]) {
      t.drawPlotShadow(ctx, p, {});
      t.drawBuilding(ctx, p, {});
      for (const s of t.plotScenery(p, {})) s.draw(ctx, 0);
      t.drawStation(ctx, { plotKey: p.key, a: {} }, {});
    }
    t.drawLight(ctx, {});
    return { key, ctx, after: dim('#c83c28') };
  };
  // the normal map: everything as it is, nothing kept apart, the backdrop's key the sheet's own
  assert.equal(t.mapView(), null);
  assert.equal(t.legend(), null);
  assert.equal(t.viewOf(hot), null);
  let f = frame();
  assert.equal(f.key, 'ground');
  assert.ok(seen.every(([, c, k]) => c === '#c83c28' && k === ''));
  assert.deepEqual(f.ctx.log, [], 'nothing laid on');
  // trouble: the hot town tinted (its ground under its shadow, then all it draws), the calm one only faded
  t.stepView(-1);
  assert.equal(t.mapView(), 'trouble');
  assert.equal(t.legend().title, 'Alarms', 'the sheet\'s word');
  assert.deepEqual(t.viewOf(hot).says, '1 Error');
  f = frame();
  assert.equal(f.key, 'ground|view:trouble', 'the ground laid again, faded');
  const hotDraws = seen.slice(0, 4), calmDraws = seen.slice(4);
  assert.ok(hotDraws.every(([, , k]) => /trouble0/.test(k)), 'the hot town\'s drawing in its tint');
  assert.ok(calmDraws.every(([, c, k]) => k === `|v${FADE}` && c !== '#c83c28'), 'the calm one faded, untinted');
  assert.notEqual(hotDraws[0][1], calmDraws[0][1]);
  assert.deepEqual(f.ctx.log.map((x) => x.slice(0, 2)), [['fill', 'color']], 'the hot town\'s ground tinted, once');
  assert.equal(f.after, '#c83c28', 'after the light: put away, for the bubbles and names over it');
  endView();
  f = frame();
  assert.equal(f.key, 'ground');
  assert.ok(seen.every(([, c]) => c === '#c83c28'));
});

test('the theme: under a look with the night as one multiply, the view still goes on each colour (the night after), and on what\'s baked as it\'s laid', () => {
  endView();
  setTint([0.34, 0.4, 0.6], null, 'multiply');
  setDarkness(1);
  assert.equal(dim('#c83c28'), '#c83c28', 'no view: as by day, the night laid on after');
  assert.equal(viewState(), null);
  const features = Object.fromEntries(FEATURES.map((f) => [f, {}]));
  features.pulse = { backdropKey: () => 'ground' };
  let colour = null, state = null;
  features.headquarters = { drawBuilding: () => { colour = dim('#c83c28'); state = viewState(); }, drawPlotShadow: () => {} };
  const t = townTheme(sheet({ id: 'test.multiply', features }));
  const hot = plot('/hot', [ent({ vs: 'blocked' })]);
  const w = { cam: { z: 1 }, plots: new Map([[hot.key, hot]]) };
  stepView(-1);
  const ctx = fakeCtx();
  t.backdropKey(w);
  t.drawPlotShadow(ctx, hot, {});
  t.drawBuilding(ctx, hot, {});
  const want = '#' + viewed(rgb('#c83c28'), FADE, tintFor('trouble', { blocked: 1 }).tint, 0.85).map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
  assert.equal(colour, want, 'faded and tinted, not darkened: the multiply does that');
  assert.match(state.key, /trouble1/, 'a baked look is told the same, kept apart by its town\'s step');
  assert.deepEqual({ ...state, key: null }, { key: null, fade: FADE, tint: tintFor('trouble', { blocked: 1 }).tint, k: 0.85 });
  assert.deepEqual(ctx.log.map((x) => x.slice(0, 2)), [['fill', 'color']], 'its ground tinted');
  t.drawLight(ctx, {});
  assert.equal(viewState(), null, 'put away after the light');
  endView();
  setDarkness(0);
  setTint([0.34, 0.4, 0.6]);
});
