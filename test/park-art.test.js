// The park's Art style (PARK.md: Art style): the switch, the drawn-module lookup and its group rule, and the names
// checked as the park loads.
import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { THEMES } from '../public/themes/index.js';
import { artStyle, fieldGuide, setArt, DEFAULT_ART, STALL_KINDS, groupDrawn, drawnOf, NAMES, badNames, checkNames,
  frameArgs } from '../public/themes/park/js/art.js';
import { DRAWN, NEW } from '../public/themes/park/js/drawn/index.js';
import { S, ensure, sprite } from '../public/themes/park/js/sprites.js';
import { SCENERY } from '../public/themes/park/js/items.js';

const META = JSON.parse(fs.readFileSync(new URL('../public/themes/park/sprites.json', import.meta.url), 'utf8'));
const HTML = fs.readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
const PARK_NAMES = [...NAMES, ...Object.values(SCENERY).map((sc) => sc.sprite).filter(Boolean)];

// A drawn module for a test: it keeps what it was asked to draw.
const fixture = (META = { kind: 'ride', height: 3 }) => {
  const calls = [];
  return { META, calls, draw: (ctx, o) => calls.push(o) };
};
// What a whole chat's group is drawn with, as a registry: its ride, a stall module of every kind, the trim and the arch.
const whole = (ride = 'ferris') => ({ [ride]: fixture(), stall: fixture({ kind: 'stall', height: 1.2, kinds: [...STALL_KINDS] }),
  trim: fixture({ kind: 'decor', height: 1.2 }), arch: fixture({ kind: 'decor', height: 1.8 }) });
// a canvas that keeps nothing
const ctx = () => ({ save() {}, restore() {}, translate() {}, scale() {}, drawImage() {}, imageSmoothingEnabled: true,
  getTransform: () => null, globalAlpha: 1 });

test('park art: every name in drawn/index.js is in sprites.json, or NEW says it is new on purpose', () => {
  for (const n of Object.keys(DRAWN)) assert.ok(META[n] || NEW.has(n), `${n}: in neither sprites.json nor NEW`);
  for (const n of NEW) {
    assert.ok(DRAWN[n], `${n}: NEW, but not drawn`);
    assert.ok(!META[n], `${n}: NEW, but sprites.json has it`);
  }
  assert.deepEqual(badNames(PARK_NAMES, META), { missing: [], unmeant: [] });
});

test('park art: a chat\'s group is the stall kinds sprites.json has', () => {
  assert.deepEqual([...STALL_KINDS].sort(), [...META.stall.kinds].sort());
});

test('park art: Field guide is the default, and the switch is the whole park\'s', () => {
  assert.equal(DEFAULT_ART, 'fieldguide');
  assert.equal(artStyle(), 'fieldguide');
  assert.equal(fieldGuide(), true);
  setArt('blender');
  assert.equal(fieldGuide(), false);
  setArt('fieldguide');
  assert.equal(fieldGuide(), true);
  setArt('drawing'); // (not an Art style: let be)
  assert.equal(artStyle(), 'fieldguide');
  setArt('blender');
  assert.equal(artStyle(), 'blender');
});

test('park art: a chat\'s ride is drawn only once its ride, every stall kind, its trim and its arch are', () => {
  const all = whole();
  assert.equal(groupDrawn('ferris', all), true);
  assert.equal(groupDrawn('carousel', all), false, 'another ride');
  assert.equal(groupDrawn('ferris', {}), false);
  assert.equal(groupDrawn('ferris', { ferris: all.ferris }), false, 'the ride alone');
  for (const part of ['stall', 'trim', 'arch']) {
    const less = { ...all };
    delete less[part];
    assert.equal(groupDrawn('ferris', less), false, `no ${part}`);
  }
  // a stall module that draws all but one kind: the group waits for it
  const short = { ...all, stall: fixture({ kind: 'stall', height: 1.2, kinds: STALL_KINDS.slice(1) }) };
  assert.equal(groupDrawn('ferris', short), false);
  // under Field guide, the whole group, drawn; any of it with the group short of a part, Blender
  for (const part of ['ferris', 'stall', 'trim', 'arch']) {
    assert.equal(drawnOf(part, { group: 'ferris', kind: part === 'stall' ? 'games' : undefined }, all, 'fieldguide'), all[part]);
    assert.equal(drawnOf(part, { group: 'ferris', kind: part === 'stall' ? 'games' : undefined }, short, 'fieldguide'), null);
  }
});

test('park art: your own ride and your scenery are drawn one subject at a time, and nothing\'s drawn under Blender', () => {
  const ferris = fixture();
  const bench = fixture({ kind: 'scenery', height: 0.5 });
  const drawn = { ferris, bench };
  assert.equal(drawnOf('ferris', {}, drawn, 'fieldguide'), ferris, 'your own wheel: drawn as soon as the wheel is');
  assert.equal(drawnOf('ferris', { group: 'ferris' }, drawn, 'fieldguide'), null, 'a chat\'s wheel: not till its arcade is');
  assert.equal(drawnOf('bench', {}, drawn, 'fieldguide'), bench);
  assert.equal(drawnOf('tree', {}, drawn, 'fieldguide'), null, 'not drawn yet: Blender');
  for (const n of ['ferris', 'bench']) assert.equal(drawnOf(n, {}, drawn, 'blender'), null);
  assert.equal(drawnOf('ferris', { group: 'ferris' }, whole(), 'blender'), null);
});

test('park art: a name in neither drawn/index.js nor sprites.json fails, saying which', () => {
  assert.doesNotThrow(() => checkNames(PARK_NAMES, META));
  assert.throws(() => checkNames([...PARK_NAMES, 'zeppelin'], META), /zeppelin/);
  const { lamp, ...noLamp } = META;
  assert.throws(() => checkNames(PARK_NAMES, noLamp), /lamp/);
  assert.doesNotThrow(() => checkNames(PARK_NAMES, noLamp, { lamp: fixture({ kind: 'scenery', height: 1 }) }, new Set(['lamp'])), 'drawn: no strip needed');
  assert.throws(() => checkNames(PARK_NAMES, META, { zeppelin: fixture() }, new Set()), /zeppelin/, 'drawn, new, and not said to be');
  assert.doesNotThrow(() => checkNames(PARK_NAMES, META, { zeppelin: fixture() }, new Set(['zeppelin'])));
});

test('park art: every name the park\'s code draws by is one the park checks as it loads', () => {
  // (a sprite() by a name written in the code, not checked, would be a blank under the Art style it's missing from)
  const dir = new URL('../public/themes/park/js/', import.meta.url);
  const files = [new URL('../public/themes/park.js', import.meta.url),
    ...fs.readdirSync(dir).filter((f) => f.endsWith('.js')).map((f) => new URL(f, dir))];
  const named = new Set();
  for (const f of files) for (const m of fs.readFileSync(f, 'utf8').matchAll(/\bsprite\(\w+, '([a-z]+)'/g)) named.add(m[1]);
  assert.ok(named.has('guest') && named.has('stall'), 'the scan finds them');
  for (const n of named) assert.ok(NAMES.includes(n), `${n}: drawn by name, but not in art.js's NAMES`);
  for (const n of ['stall', 'trim', 'arch']) assert.ok(NAMES.includes(n), `${n}: a part of a chat's group`);
});

test('park art: a frame of a Blender strip, as a drawing\'s arguments', () => {
  assert.deepEqual(frameArgs('ferris', 'idle'), { frame: 'idle', stage: 'open', state: 'idle', phase: 0 });
  assert.deepEqual(frameArgs('ferris', 'loaded'), { frame: 'loaded', stage: 'open', state: 'loaded', phase: 0 });
  assert.deepEqual(frameArgs('ferris', 'run13'), { frame: 'run13', stage: 'open', state: 'run', phase: 13 });
  assert.deepEqual(frameArgs('ferris', 'stage2'), { frame: 'stage2', stage: 2, state: 'idle', phase: 0 });
  assert.deepEqual(frameArgs('stall', 'icecream3r1'), { frame: 'icecream3r1', kind: 'icecream', stage: 3, facing: 1 });
  assert.deepEqual(frameArgs('trim', 'lights1r3'), { frame: 'lights1r3', kind: 'lights', phase: 1, facing: 3 });
  assert.deepEqual(frameArgs('trim', 'flagsr2'), { frame: 'flagsr2', kind: 'flags', phase: 0, facing: 2 });
  assert.deepEqual(frameArgs('trim', 'tower'), { frame: 'tower', kind: 'tower', phase: 0, facing: 0 });
  assert.deepEqual(frameArgs('gate', 5, { frames: ['gate0', 'gate1'] }), { frame: 'gate1' }); // (by number: its name)
  assert.deepEqual(frameArgs('fountain', 2), { frame: 2, phase: 2 });
  assert.deepEqual(frameArgs('tree', 'oak'), { frame: 'oak' });
});

test('park art: sprite() goes through the lookup: drawn under Field guide, the strip under Blender', (t) => {
  S.meta = { ferris: { kind: 'ride', w: 196, h: 179, ax: 98, ay: 130, frames: ['idle', 'run0'], index: { idle: 0, run0: 1 } } };
  S.base.ferris = { width: 392, height: 179 };
  S.state = 'ready';
  const parts = whole();
  // (the registry stood in for: the wheel alone at first, its arcade not drawn; the real one back after)
  const real = { ...DRAWN };
  for (const k of Object.keys(DRAWN)) delete DRAWN[k];
  Object.assign(DRAWN, { ferris: parts.ferris });
  t.after(() => { for (const k of Object.keys(DRAWN)) delete DRAWN[k]; Object.assign(DRAWN, real); setArt('blender'); });
  const blender = sprite(ctx(), 'ferris', 'run0', 100, 100); // (no colour: no tint strip to colour, here)
  assert.equal(parts.ferris.calls.length, 0, 'Blender renders: the strip');
  assert.deepEqual(blender, { x0: 2, y0: -30, x1: 198, y1: 149 });
  setArt('fieldguide');
  const box = sprite(ctx(), 'ferris', 'run0', 100, 100, '#c04040', 1, { seed: 7 }); // (your own wheel: no group)
  assert.deepEqual(parts.ferris.calls, [{ frame: 'run0', stage: 'open', state: 'run', phase: 0, band: '#c04040', seed: 7 }]);
  assert.ok(box.x0 < 100 && box.x1 > 100 && box.y0 < 100 && box.y1 > 100, 'its box, round where it stands');
  // a chat's wheel, its arcade not drawn yet: the strip; once it is, drawn
  sprite(ctx(), 'ferris', 'idle', 100, 100, null, 1, { group: 'ferris' });
  assert.equal(parts.ferris.calls.length, 1);
  Object.assign(DRAWN, parts);
  sprite(ctx(), 'ferris', 'idle', 100, 100, '#c04040', 1, { group: 'ferris' });
  sprite(ctx(), 'stall', 'games2r1', 100, 100, '#c04040', 1, { group: 'ferris' });
  assert.equal(parts.ferris.calls.length, 2);
  assert.deepEqual(parts.stall.calls.map((o) => [o.kind, o.stage, o.facing]), [['games', 2, 1]]);
});

test('park art: the park fails as it loads, naming what it has nothing to draw with', async (t) => {
  const { lamp, ...noLamp } = META;
  const was = { fetch: globalThis.fetch, Image: globalThis.Image };
  t.after(() => Object.assign(globalThis, was));
  globalThis.fetch = async () => ({ json: async () => structuredClone(noLamp) });
  globalThis.Image = class { set src(v) { queueMicrotask(() => this.onload?.()); } };
  const err = console.error;
  const said = [];
  console.error = (...a) => said.push(a.join(' '));
  t.after(() => { console.error = err; });
  Object.assign(S, { meta: null, state: 'none', error: null });
  ensure();
  while (S.state === 'loading') await new Promise((r) => setTimeout(r, 5));
  assert.equal(S.state, 'failed');
  assert.match(S.error.message, /lamp/);
  assert.ok(said.some((s) => /lamp/.test(s)), 'said so, out loud');
  // and with every name there, it loads
  globalThis.fetch = async () => ({ json: async () => structuredClone(META) });
  Object.assign(S, { meta: null, state: 'none', error: null });
  ensure();
  while (S.state === 'loading') await new Promise((r) => setTimeout(r, 5));
  assert.equal(S.state, 'ready');
});

test('park art: the Art style row is in Options, for a theme that offers it (the park)', () => {
  assert.match(HTML, /id="o-art-wrap" hidden>Art style <select name="artStyle"/);
  assert.match(HTML, /<option value="blender">Blender renders<\/option>/);
  assert.match(HTML, /<option value="fieldguide">Field guide/);
  assert.equal(typeof THEMES.park.setArt, 'function');
  for (const [id, theme] of Object.entries(THEMES)) if (id !== 'park') assert.equal(theme.setArt, undefined, `${id} has no Art style`);
});
