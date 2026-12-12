// Human's castle (docs/specs/warcraft-town.md §12, §11.2, §9.1): its seeded variants (at most 12), its apex
// (about 195 px: over a grown guard tower, under City's tallest), the Hall setting (Whole, or Ring by ring at the
// landmark hours), the Castle colour setting, the favicon, and that three.js is loaded only when it's drawn. (How it
// looks is checked in the browser: public/themes/wc3town/test-castle.html.)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.XDG_STATE_HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-wc3town-castle-'));
globalThis.Path2D ??= class { moveTo() {} lineTo() {} closePath() {} rect() {} };
const kept = new Map();
globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)), removeItem: (k) => kept.delete(k) };
const { THEMES } = await import('../public/themes/index.js');
const plan = await import('../public/themes/wc3town/js/castle-plan.js');
const { PLAYER, castleColour } = await import('../public/themes/wc3town/js/players.js');
const { variantOf, specOf, geomOf, ringAt, lookName, massOf, windowsOf, COLOURS, VARIANTS, RING_HOURS } = plan;
const town = THEMES.wc3town;

/** A 2D context that takes every call and does nothing (the stand-in's drawing, in node). */
const ctx = new Proxy({}, {
  get: (o, k) => (k in o ? o[k] : k === 'createRadialGradient' || k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : k === 'getTransform' ? () => ({ a: 1 }) : k === 'measureText' ? () => ({ width: 10 }) : () => {}),
  set: (o, k, v) => { o[k] = v; return true; },
});
const block = (key) => ({ key, ox: 0, oy: 0, roof: '#c0563a', name: key, ents: [] });
const H = 3.6e6;

test('castle: at most 12 seeded variants, each reachable, the same every day for a project', () => {
  const all = Array.from({ length: VARIANTS }, (_, n) => variantOf(null, n));
  assert.equal(VARIANTS, 12);
  assert.equal(new Set(all.map((v) => `${v.keep}${v.clockLeft}${v.dormers}`)).size, 12, '3 keeps × clock left or right × 1 or 2 dormers');
  for (const v of all) { assert.ok([0, 1, 2].includes(v.keep)); assert.ok([1, 2].includes(v.dormers)); }
  const seen = new Set();
  for (let i = 0; i < 400; i++) { const v = variantOf(`/home/me/project-${i}`); assert.ok(v.n >= 0 && v.n < 12); seen.add(v.n); }
  assert.equal(seen.size, 12, 'projects spread over all twelve');
  assert.deepEqual(variantOf('/home/me/malkuth'), variantOf('/home/me/malkuth'), 'seeded: the same every time');
  assert.equal(new Set(all.map((v) => lookName(specOf('whole', 0, v)))).size, 12, 'each its own look');
});

test('castle: the keep\'s apex about 195 px, over a grown guard tower (~156), under City\'s tallest (~278)', () => {
  for (let n = 0; n < VARIANTS; n++) {
    const g = geomOf(specOf('whole', 0, variantOf(null, n)));
    assert.ok(g.apex >= 190 && g.apex <= 200, `variant ${n}: ${g.apex}`);
    assert.ok(g.apex > 156 && g.apex < 278);
  }
});

test('castle: it fits City\'s 3×3 headquarters squares (walls and towers within ±1.5 of its middle)', () => {
  for (let n = 0; n < VARIANTS; n++) {
    const o = specOf('whole', 0, variantOf(null, n)), g = geomOf(o);
    assert.ok(g.R + g.TR <= 1.5, 'corner towers inside');
    for (const m of massOf(o, g)) { assert.ok(m.x >= -1.5 && m.x + m.w <= 1.5 && m.y >= -1.5 && m.y + m.d <= 1.5, `${JSON.stringify(m)}`); }
    for (const [x, y] of windowsOf(o, g)) assert.ok(Math.abs(x) <= 1.5 && Math.abs(y) <= 1.5);
  }
});

test('the Hall setting: Whole is the whole castle from day one; Ring by ring grows at 0, 10, 25 and 60 h', () => {
  const v = variantOf(null, 0);
  for (const h of [0, 5, 200]) assert.deepEqual(specOf('whole', h, v), specOf('whole', 0, v), 'Whole: no growth');
  const whole = specOf('whole', 0, v);
  for (const k of ['wall', 'gate', 'towers', 'turrets', 'roofed', 'hall', 'clock']) assert.equal(whole[k], true, k);
  assert.deepEqual(RING_HOURS, [0, 10, 25, 60]);
  assert.deepEqual([0, 9.9, 10, 24.9, 25, 59.9, 60, 500].map(ringAt), [0, 0, 1, 1, 2, 2, 3, 3]);
  const at = (h) => specOf('rings', h, v);
  assert.equal(at(0).palisade && at(0).motte && !at(0).wall && !at(0).hall, true, 'day one: a keep on a motte in a palisade');
  assert.equal(at(10).wall && at(10).gate && !at(10).towers && !at(10).palisade, true, '10 h: the curtain wall and gatehouse');
  assert.equal(at(25).towers && at(25).roofed && !at(25).hall, true, '25 h: the corner towers and the keep\'s roof');
  assert.equal(at(60).hall && at(60).clock, true, '60 h: the great hall and clock tower');
  assert.deepEqual(at(60), { ...whole, ring: 3 }, 'grown: the whole castle');
  assert.ok(geomOf(at(0)).apex < geomOf(at(25)).apex, 'the keep stands short until its roof comes');
  assert.equal(new Set([0, 10, 25, 60].map((h) => lookName(at(h)))).size, 4, 'each ring its own look');
});

test('the Castle colour setting: by project (the eight player colours), one of the eight, or City\'s free hue', () => {
  const eight = Object.values(PLAYER);
  assert.equal(eight.length, 8);
  assert.deepEqual(eight, ['#e01f1f', '#2a5cff', '#1ce6b9', '#8a2bd6', '#fffc01', '#feba0e', '#20c000', '#e55bb0'], "the old theme's, in its order");
  const mine = castleColour('project', '/home/me/malkuth', '#123456');
  assert.ok(eight.includes(mine));
  assert.equal(castleColour('project', '/home/me/malkuth'), mine, 'the same every time');
  assert.ok(new Set(Array.from({ length: 50 }, (_, i) => castleColour('project', `p${i}`))).size > 4, 'projects differ');
  assert.equal(castleColour('teal', 'x'), PLAYER.teal);
  assert.equal(castleColour('blue', 'x'), '#2a5cff');
  assert.equal(castleColour('hue', 'x', '#123456'), '#123456', "City's free hue: the block's own");
  assert.equal(castleColour('nonsense', 'x'), castleColour('project', 'x'), 'unknown: by project');
});

test('castle: its massing in its own colours and the team\'s (the stand-in while it bakes, and with no WebGL)', () => {
  for (const h of [0, 10, 25, 60]) {
    const o = specOf('rings', h, variantOf(null, 7)), mass = massOf(o, geomOf(o));
    assert.ok(mass.length > 1);
    for (const m of mass) assert.ok(m.material === 'team' || COLOURS[m.material], m.material);
  }
});

test('Human\'s headquarters is the castle: on every block, Castle and Castle colour in the race section', () => {
  assert.notEqual(town.drawBuilding, THEMES.city.drawBuilding);
  const { list } = town.raceSettings();
  const colour = list.find((s) => s.key === 'castleColour'), hall = list.find((s) => s.key === 'hall');
  assert.equal(colour.value, 'project', 'by project, by default');
  assert.equal(hall.value, 'whole', 'Whole, by default');
  assert.deepEqual(hall.choices, [['whole', 'Whole'], ['rings', 'Ring by ring']]);
  const flat = colour.choices.flatMap((c) => (Array.isArray(c) ? [c[0]] : c.choices.map(([v]) => v)));
  assert.deepEqual(flat, ['project', ...Object.keys(PLAYER), 'hue'], 'by project; the eight; the free hue');
  const group = colour.choices.find((c) => !Array.isArray(c));
  assert.equal(group.group, 'One colour for all your towns');
  assert.equal(group.choices.length, 8);
});

test('the Hall setting reaches the map: Ring by ring stands a short keep on day one, Whole the whole castle', () => {
  const p = block('/home/me/malkuth'), lot = { allTimeMs: 0 };
  const top = () => town.drawBuilding(ctx, p, { t: 1, lot, active: true }).y0;
  town.setRaceSetting('hall', 'whole');
  const whole = top();
  town.setRaceSetting('hall', 'rings');
  const day1 = top();
  assert.ok(day1 > whole + 60, `the keep on its motte is lower: ${day1} vs ${whole}`);
  lot.allTimeMs = 60 * H;
  assert.equal(top(), whole, 'grown at 60 h: the whole castle');
  assert.equal(JSON.parse(kept.get('malkuth.wc3town.human.hall')), 'rings', 'kept for Human');
  town.setRaceSetting('hall', 'whole');
  for (const c of ['red', 'hue', 'project']) { town.setRaceSetting('castleColour', c); assert.ok(town.drawBuilding(ctx, p, { t: 0, lot })); }
  assert.ok(town.drawPlotShadow); town.drawPlotShadow(ctx, { ...p, ents: [] }, { lot });
});

test('the favicon: the inked keep on Lordaeron blue in a thin gold rim, its cones Human blue, gold crown and flag', () => {
  const svg = decodeURIComponent(town.favicon.slice(town.favicon.indexOf(',') + 1));
  assert.match(town.favicon, /^data:image\/svg\+xml,/);
  assert.match(svg, /<rect[^>]*fill='#142a5c'[^>]*stroke='#d9a53c'/, 'Lordaeron blue, a gold rim');
  assert.match(svg, /fill='#2a5cff'/, "the game's Human blue on the turrets' cones");
  assert.match(svg, /fill='#e6b53e'/, 'gold crown and flag');
  assert.match(svg, /fill='#f2efe6'/, 'white stone');
});

test('three.js comes only when the castle\'s drawn: Human\'s sheet loads castle.js by import(), never statically', () => {
  const src = fs.readFileSync(path.join(import.meta.dirname, '../public/themes/wc3town.js'), 'utf8'), race = fs.readFileSync(path.join(import.meta.dirname, '../public/themes/wc3town/human.js'), 'utf8');
  assert.match(race, /\bimport\(\s*['"]\.\/js\/castle\.js['"]\s*\)/);
  assert.doesNotMatch(src + race, /^import[^;]*from\s*['"][^'"]*(castle\.js|bakery\.js|kit\.js|solid\/)/m);
  const planSrc = fs.readFileSync(path.join(import.meta.dirname, '../public/themes/wc3town/js/castle-plan.js'), 'utf8');
  assert.doesNotMatch(planSrc, /from\s*['"][^'"]*(solid\/|three|kit\.js|bakery\.js)/, 'the plan reads no renderer');
});
