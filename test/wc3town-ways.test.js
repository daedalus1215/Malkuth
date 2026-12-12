// Human's ways and river (docs/specs/warcraft-town.md §14.1, §14.3): cobbled roads with no lines, tracks with two
// ruts, flagstones, braziers by the junctions, the market square, the quay in town, stone arch bridges and plain-sailed
// barges; each light over the night's multiply. What they look like is checked in a real browser
// (public/themes/wc3town/test-ways.html); these check what's laid where, that each draws with no WebGL, and the rules
// of the bake.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.XDG_STATE_HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-wc3town-ways-'));
/** A path that counts its strokes (each moveTo) and shapes (each closePath). */
class CountingPath { constructor() { this.moves = 0; this.shapes = 0; } moveTo() { this.moves++; } lineTo() {} closePath() { this.shapes++; } rect() {} }
globalThis.Path2D = CountingPath;
const kept = new Map();
globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)), removeItem: (k) => kept.delete(k) };
const { setTheme } = await import('../public/world.js');
const { THEMES } = await import('../public/themes/index.js');
const WY = await import('../public/themes/wc3town/js/ways-plan.js');
const { PLAYER } = await import('../public/themes/wc3town/js/players.js');
const { setTint, setDarkness, drawNight } = await import('../public/fieldguide/dim.js');

const town = THEMES.wc3town;
/** A canvas context that counts what's drawn on it. */
function counting() {
  const c = { calls: 0, styles: [] };
  const ctx = new Proxy({ globalAlpha: 1, canvas: { width: 800, height: 600 } }, {
    get: (o, k) => (k in o ? o[k] : typeof k === 'string' && k !== 'then' ? (k === 'getTransform' ? () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }) : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => { c.calls++; }) : undefined),
    set: (o, k, v) => { if (k === 'fillStyle' || k === 'strokeStyle') c.styles.push(v); o[k] = v; return true; },
  });
  return { ctx, c };
}

// a patch of City's grid round the junction at (6..7, 6..7): streets, a lane going south, a path, lawn
const across = (v) => v === 6 || v === 7;
const tiles = [];
for (let x = 0; x <= 13; x++) for (let y = 0; y <= 13; y++) tiles.push({ x, y });
const kindOf = ({ x, y }) => (across(x) && y >= 10 ? 'lane' : across(x) || across(y) ? 'street' : x === 2 && y < 5 ? 'path' : x >= 10 && y <= 3 ? 'yard' : 'lawn');

test('roads: setts on every street square, a low stone edge only where a road meets something else, no centre line, no zebras', () => {
  const P = WY.paintOf(tiles, kindOf);
  const streets = tiles.filter((t) => kindOf(t) === 'street').length;
  assert.equal(P.n.street, streets);
  assert.equal([...P.setts.values()].reduce((n, p) => n + p.shapes, 0), streets, 'each street square paved');
  // edges: a street square's side on lawn or a path, never on another street, a lane or a bridge
  let want = 0;
  for (const t of tiles) {
    if (kindOf(t) !== 'street') continue;
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const n = tiles.find((u) => u.x === t.x + dx && u.y === t.y + dy);
      if (n && !['street', 'lane', 'bridge'].includes(kindOf(n))) want++;
    }
  }
  assert.equal(P.n.edge, want);
  assert.ok(!('lines' in P) && !('zebras' in P), 'none of City\'s markings');
  const { ctx, c } = counting();
  WY.drawWays(ctx, P, 'A');
  assert.ok(!c.styles.some((s) => /#f4f2ea|#eeebe2/i.test(s)), "nothing in City's centre line's or zebras' white");
});

test('tracks: the streets go on into the country as dirt, two cart ruts along each (one in each of its two squares)', () => {
  const P = WY.paintOf(tiles, kindOf);
  const lanes = tiles.filter((t) => kindOf(t) === 'lane');
  assert.equal(P.n.lane, lanes.length);
  assert.equal(P.ruts.moves, lanes.length, 'one rut a square');
  assert.equal(P.dirt.shapes, lanes.length);
});

test('flagstones on the paths, the yards and the middle; none on the lawn', () => {
  const P = WY.paintOf(tiles, kindOf);
  assert.equal(P.n.flag, tiles.filter((t) => ['path', 'yard'].includes(kindOf(t))).length);
});

test('the quay: stone along the rows in town, none out in the country, none with no river', () => {
  const R = { HALF: 1, WET: 0.7, DIP: 3, centreAt: () => 3, riverIn: () => true };
  const b = { minX: 0, maxX: 13, minY: 0, maxY: 13 };
  const { ctx } = counting();
  assert.equal(WY.drawQuay(ctx, b, R, (y) => y < 9, 'B'), 9);
  assert.equal(WY.drawQuay(ctx, b, R, () => false, 'C'), 0, 'grassy all along: City\'s banks, in the palette');
  assert.equal(WY.drawQuay(ctx, b, { ...R, riverIn: () => false }, () => true), 0);
});

test('every palette has the ways\' colours, and none of them is a team\'s (§11.2)', () => {
  const keys = Object.keys(WY.WAYS.A).sort();
  const team = new Set(Object.values(PLAYER).map((h) => h.toLowerCase()));
  for (const id of ['A', 'B', 'C']) {
    assert.deepEqual(Object.keys(WY.WAYS[id]).sort(), keys, id);
    for (const v of Object.values(WY.WAYS[id]).flat()) assert.ok(!team.has(String(v).toLowerCase()), `${id}: ${v}`);
  }
  assert.ok(!team.has(WY.COLOURS.sail.toLowerCase()), 'a barge\'s sail is plain');
  for (const id of ['A', 'B', 'C']) assert.equal(WY.coloursIn(id).sail, WY.COLOURS.sail, 'and no palette makes it a team\'s');
});

test('barges: each one\'s cargo and sail fixed by its number; its heading one of sixteen, baked turned', () => {
  for (let n = 0; n < 40; n++) {
    const o = WY.bargeOf(n);
    assert.deepEqual(WY.bargeOf(n), o);
    assert.ok(['barrels', 'sacks', 'timber'].includes(o.cargo));
    assert.equal(typeof o.sail, 'boolean');
  }
  const seen = new Set(Array.from({ length: 40 }, (_, n) => WY.bargeName(WY.bargeOf(n))));
  assert.ok(seen.size >= 5, `the kinds mixed: ${[...seen]}`);
  for (let k = 0; k < 16; k++) {
    const a = WY.psiOfFacing(k);
    assert.equal(WY.facingOf(Math.cos(a), Math.sin(a)), k);
  }
  assert.equal(WY.facingOf(0, 1), 4, 'down the river (+y): a quarter turn');
});

test('every light goes through overNight: under the multiply, after dark, nothing is drawn till the night is laid', () => {
  setTint([0.3, 0.4, 0.6], null, 'multiply');
  setDarkness(1, 0);
  try {
    const { ctx, c } = counting();
    WY.drawBrazierFire(ctx, 4, 4, 1.2, 0, 'A');
    WY.drawLanterns(ctx, [3, 6], 1.2, 'B');
    WY.drawStern(ctx, { cx: 3, cy: 2, ux: 0, uy: 1 }, 1.2, 'C');
    assert.equal(c.calls, 0, 'each kept for over the night');
    drawNight(ctx);
    assert.ok(c.calls > 0, 'then drawn over it');
  } finally { setDarkness(0, 0); setTint(null, null); }
  const { ctx, c } = counting();
  WY.drawBrazierFire(ctx, 4, 4, 1.2);
  assert.ok(c.calls > 0, 'by day the brazier still burns');
});

test("Human's sheet: its ground, braziers, market square and river style draw with no WebGL (the stand-ins)", () => {
  setTheme('wc3town');
  const { ctx, c } = counting();
  assert.equal(town.drawGround(ctx, tiles.map((t) => ({ ...t, type: 'grass', color: '#86c34b' })), { minX: 0, maxX: 13, minY: 0, maxY: 13 }, {}), true);
  town.drawLamp(ctx, { gx: 5.6, gy: 5.6 }, 0.5);
  town.drawCenter(ctx, 0.5);
  assert.ok(c.calls > 0);
  for (const kind of ['brazier', 'cross', 'well', 'oak', 'bridgeFar', 'bridgeNear', 'barge']) {
    assert.ok(WY.massOf(kind, WY.bargeOf(1)).length > 0, `${kind} has a stand-in`);
    assert.ok(WY.SQUARES[kind] && WY.APEX[kind], `${kind}: its bake's square`);
  }
});

test("Human's sheet loads the ways' 3D only with import(); ways-plan.js loads no renderer; no night in a bake key", () => {
  const sheet = fs.readFileSync('public/themes/wc3town.js', 'utf8'), race = fs.readFileSync('public/themes/wc3town/human.js', 'utf8');
  assert.ok(!/^import[^;]*['"]\.\/(wc3town\/)?js\/ways\.js/m.test(sheet + race), 'no static import of ways.js');
  assert.match(race, /import\('\.\/js\/ways\.js'\)/);
  assert.match(sheet, /useBridges\(riverStyle\(palette\)\)/, 'its bridges and barges, worn with its palette');
  const plan = fs.readFileSync('public/themes/wc3town/js/ways-plan.js', 'utf8');
  assert.ok(!/solid\/|three|bakery|ways\.js/.test(plan.split('\n').filter((l) => l.startsWith('import')).join('\n')));
  const src = fs.readFileSync('public/themes/wc3town/js/ways.js', 'utf8');
  assert.ok(!/darkness\(\)|band:\s*dark/.test(src), "no night in a bake key: it's the multiply");
  assert.match(src, /shade: nightShade\(\)/);
  assert.match(src, /heldZoom\(zoomOf\(ctx\)\)/, 'a zoom under way bakes nothing');
});
