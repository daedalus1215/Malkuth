// Human's hitching rail (docs/specs/warcraft-town.md §12.1): City's car park never shows in Human, under any palette,
// zone or setting. In its place before each castle, a wooden rail with a horse tied at it for each car City would park
// there (one for each agent on the town not put to rest, three at most, in the slots City fills); none on an industrial
// block (the castle's wagon yard stands by its gate) or where a tower stands over the bays; and nothing at all under
// the Hitching rail setting's None. The map key says which. (How they look is checked in the browser:
// public/themes/wc3town/test-hitch.html.)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.XDG_STATE_HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-wc3town-carpark-'));
globalThis.Path2D ??= class { moveTo() {} lineTo() {} closePath() {} rect() {} arc() {} };
const kept = new Map();
globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)), removeItem: (k) => kept.delete(k) };
const { THEMES } = await import('../public/themes/index.js');
const H = await import('../public/themes/wc3town/js/hitch-plan.js');
const { BARE } = await import('../public/themes/wc3town/js/season.js');
const { humanKey } = await import('../public/themes/wc3town/js/key.js');
const { chooseZone } = await import('../public/themes/city/js/zones.js');
const { hash } = await import('../public/draw.js');
const keys = await import('../public/themes/wc3town/keys.js');
const town = THEMES.wc3town, city = THEMES.city;
const ROOT = path.join(import.meta.dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

/** A 2D context that records every colour filled with; on a canvas 1600×1000. */
function recorder() {
  const fills = [];
  const ctx = new Proxy({ canvas: { width: 1600, height: 1000 } }, {
    get: (o, k) => (k in o ? o[k] : k === 'createRadialGradient' || k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : k === 'getTransform' ? () => ({ a: 1, b: 0, c: 0, d: 1, e: 800, f: 600 }) : () => {}),
    set: (o, k, v) => { if (k === 'fillStyle') fills.push(v); o[k] = v; return true; },
  });
  return { ctx, fills };
}
/** Block key with n agents on it (rested: how many of them are at rest), its corner at (ox, oy). */
const block = (key, n, { rested = 0, ox = 0, oy = 0, station = null } = {}) => ({
  key, ox, oy, ents: Array.from({ length: n }, (_, i) => ({ id: `${key}#${i}`, station, a: { rested: i < rested } })),
});
const scenery = (p) => town.plotScenery(p, { allTimeMs: 0 });
const kinds = (p) => scenery(p).map((x) => x.kind);
const count = (p, kind) => kinds(p).filter((k) => k === kind).length;
const CAR_PARK = ['bays', 'car', 'lorry'];
const ZONES = ['downtown', 'industry', 'residential', 'commercial', 'harbor', 'civic'];
for (const z of ZONES) chooseZone(`/home/me/${z}`, z);

test("City's car park never shows in Human: no bays, cars or lorries, under any palette, zone or setting", () => {
  for (const palette of ['A', 'B', 'C']) for (const carpark of ['horses', 'none']) {
    town.setRaceSetting('palette', palette); town.setRaceSetting('carpark', carpark);
    for (const z of ZONES) for (const n of [0, 1, 3, 5]) {
      const p = block(`/home/me/${z}`, n), k = kinds(p);
      for (const c of CAR_PARK) assert.ok(!k.includes(c), `${palette} ${carpark} ${z} ${n}: no ${c}`);
      for (const x of scenery(p)) x.draw(recorder().ctx, 3); // (each piece draws, as the stand-in with no WebGL)
    }
  }
  assert.ok(kinds(block('/home/me/downtown', 2)).includes('tree'), "City's street trees, as ever");
  town.setRaceSetting('palette', 'A'); town.setRaceSetting('carpark', 'horses');
});

test('in its place, a hitching rail, and a horse tied at it for each car City would park: three at most, none for an agent at rest', () => {
  const key = '/home/me/downtown';
  for (const n of [0, 1, 2, 3, 4, 7]) {
    const p = block(key, n);
    assert.equal(count(p, 'rail'), 1, `${n} agents: the rail`);
    assert.equal(count(p, 'horse'), Math.min(3, n), `${n} agents: a horse each, three at most`);
    assert.equal(count(p, 'horse'), city.plotScenery(p, { allTimeMs: 0 }).filter((x) => x.kind === 'car').length, "as many as City's cars");
  }
  assert.equal(count(block(key, 3, { rested: 2 }), 'horse'), 1, 'not those put to rest');
  // the slots City fills its bays in, by the block's key; each slot's coat the same every day
  for (const k of ['/home/me/a', '/home/me/b', '/home/me/c', '/home/me/d']) {
    const ps = H.piecesOf({ key: k, ox: 0, oy: 0 }, [{ kind: 'bays' }, { kind: 'car' }]).filter((x) => x.kind === 'horse');
    assert.deepEqual(ps.map((x) => x.slot), [hash(k) % 3], `${k}: City's first bay`);
    assert.equal(ps[0].coat, H.coatOf(k, ps[0].slot));
    assert.equal(H.coatOf(k, 0), H.coatOf(k, 0), 'the same every time');
  }
  assert.ok(new Set(Array.from({ length: 40 }, (_, i) => H.coatOf(`p${i}`, 0).id)).size >= 4, 'coats differ from town to town');
});

test("where it stands: in City's bays, the horses behind the rail; the rail drawn over them", () => {
  const p = block('/home/me/downtown', 3, { ox: 24, oy: -12 }), s = scenery(p);
  const rail = s.find((x) => x.kind === 'rail'), horses = s.filter((x) => x.kind === 'horse');
  for (const h of horses) assert.ok(h.d < rail.d, 'each horse drawn before the rail');
  const ps = H.piecesOf(p, [{ kind: 'bays' }, { kind: 'car' }, { kind: 'car' }, { kind: 'car' }]);
  const r = ps.find((x) => x.kind === 'rail');
  assert.ok(Math.abs(r.gx - p.ox - H.RAIL.x) < 1e-9 && Math.abs(r.gy - p.oy - H.RAIL.y) < 1e-9, 'at its place on the block');
  assert.ok(r.gx - p.ox - H.RAIL.half >= 0.9 && r.gx - p.ox + H.RAIL.half <= 4.5 && r.gy - p.oy >= 6.3 && r.gy - p.oy <= 7.9, "inside City's bays (block.js BAYS: 0.9–4.5 across, 6.3–7.9 deep)");
  for (const h of ps.filter((x) => x.kind === 'horse')) assert.ok(h.gy < r.gy && Math.abs(h.gx - r.gx) < H.RAIL.half, 'tied behind it, along it');
});

test('none where City has no car park: on an industrial block (its wagon yard), or under a tower over the bays', () => {
  assert.equal(count(block('/home/me/industry', 3), 'rail'), 0, 'industrial: none');
  assert.equal(count(block('/home/me/industry', 3), 'horse'), 0);
  let station = null; // (a station whose tower stands over City's bays)
  for (let s = 0; s < 40 && station == null; s++) if (!city.plotScenery(block('/home/me/x', 1, { station: s }), {}).some((x) => x.kind === 'bays')) station = s;
  assert.ok(station != null, 'some tower stands over the bays');
  const k = kinds(block('/home/me/downtown', 2, { station }));
  assert.ok(!k.includes('rail') && !k.includes('horse'), 'a tower over the bays: none');
});

test("the Hitching rail setting: a horse for each agent (the default), or none; kept per race", () => {
  const list = town.raceSettings().list, row = list.find((s) => s.key === 'carpark');
  assert.equal(row.label, 'Hitching rail');
  assert.deepEqual(row.choices, [['horses', 'A horse for each agent'], ['none', 'None']]);
  assert.equal(keys.setting('human', 'carpark'), 'horses', 'a horse for each agent by default');
  assert.equal(keys.keyOf('human', 'carpark'), 'malkuth.wc3town.human.carpark');
  town.setRaceSetting('carpark', 'none');
  assert.equal(kept.get('malkuth.wc3town.human.carpark'), '"none"');
  const k = kinds(block('/home/me/downtown', 3));
  assert.ok(!k.includes('rail') && !k.includes('horse'), 'None: nothing in its place');
  town.setRaceSetting('carpark', 'horses');
  assert.equal(count(block('/home/me/downtown', 3), 'horse'), 3);
});

test('the map key says what stands there: horses at the rail, or nothing; never City\'s cars', () => {
  const row = () => town.mapKey().flatMap((s) => s.rows).find((r) => /hitching rail|car park/i.test(r.sign));
  assert.match(row().sign, /^Horses at a castle's hitching rail$/);
  assert.match(row().says, /One for each agent on its town \(not those put to rest\), three at most/);
  town.setRaceSetting('carpark', 'none');
  assert.equal(row(), undefined, 'None: not listed');
  town.setRaceSetting('carpark', 'horses');
  const CITY_ROW = { sign: "Cars in a block's car park", says: '' };
  assert.notDeepEqual(humanKey({ carpark: CITY_ROW }).carpark, CITY_ROW, "City's row never comes through");
  assert.equal(humanKey({ carpark: CITY_ROW }, { carpark: 'none' }).carpark, null);
});

test('a horse takes no snow; the rail does; the stand-in is its massing in its own colours', () => {
  for (const m of ['coat', 'mane', 'tack', 'cloth', 'muzzle', 'hoof']) assert.ok(BARE.includes(m), `${m}: bare`);
  assert.ok(!BARE.includes('timber'), 'the rail takes snow');
  for (const c of H.COATS) {
    const { ctx, fills } = recorder(), pc = { kind: 'horse', gx: 3, gy: 7, coat: c };
    H.drawCarpark(ctx, pc, 'A', null);
    assert.ok(fills.length > 0, `${c.id}: drawn`);
    for (const m of H.massOf(pc)) assert.match(H.coloursOf('A', c)[m.material], /^#[0-9a-f]{6}$/, `${c.id}: ${m.material}`);
    assert.equal(H.lookName(pc, 'B'), `B.horse.${c.id}`, 'a look per coat and palette');
  }
  assert.equal(H.lookName({ kind: 'rail' }, 'C'), 'C.rail');
  for (const p of ['A', 'B', 'C']) assert.match(H.coloursOf(p).timber, /^#[0-9a-f]{6}$/, `${p}: its timber`);
});

test('three.js comes only when the rail is drawn; the plan reads no renderer; looks go to keys() as parts', () => {
  const src = read('public/themes/wc3town.js'), race = read('public/themes/wc3town/human.js');
  assert.match(race, /\bimport\(\s*['"]\.\/js\/hitch\.js['"]\s*\)/);
  assert.doesNotMatch(src + race, /^import[^;]*from\s*['"][^'"]*\/js\/hitch\.js/m);
  assert.doesNotMatch(read('public/themes/wc3town/js/hitch-plan.js'), /from\s*['"][^'"]*(solid\/|three|kit\.js|bakery\.js)/, 'hitch-plan.js reads no renderer');
  const s = read('public/themes/wc3town/js/hitch.js');
  assert.match(s, /bk\.keys\(parts\)/);
  assert.match(s, /parts = \{ subject: 'hitch', band: '', stage, phase: 0 \}/);
  assert.doesNotMatch(s, /bakeKey|@\$\{|`\$\{[^`]*\}\|\$\{[^`]*\}@/, 'no key built by hand');
});
