// City · Roman (docs/grills/city-roman.md): a complete new era sheet under City — its words, settings, curve ladder,
// pieces and counterparts, landmarks, aqueduct, modelled/drawn people, ambience and score, and every drawing hook.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.XDG_STATE_HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-roman-'));
globalThis.Path2D ??= class {
  constructor() {
    const self = this;
    return new Proxy(self, {
      get(o, k) {
        if (k in o) return o[k];
        return (...a) => { o[k + ':' + a.length] = a; };
      },
      set(o, k, v) { o[k] = v; return true; },
    });
  }
};
const kept = new Map();
globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)), removeItem: (k) => kept.delete(k) };

const { setTheme } = await import('../public/world.js');
const { THEMES } = await import('../public/themes/index.js');
const { worn, shownBy } = await import('../public/townflow/index.js');
const { stepOf } = await import('../public/townflow/ladder.js');
const { railKept } = await import('../public/townflow/rail.js');
const { supplyKept } = await import('../public/townflow/power.js');
const { lookNow } = await import('../public/townflow/light.js');
const { mat } = await import('../public/fieldguide/japan.js');
const { PALETTES } = await import('../public/themes/city/roman/palette.js');
const { PIECES, ownKinds, catalogOf } = await import('../public/themes/city/roman/build.js');
const { KINDS: CITY_KINDS } = await import('../public/themes/city/js/build.js');
const { DOES } = await import('../public/themes/city/roman/does.js');
const { TIERS, tiersOf, earned, landmarksOf, landmarkScenery, celebrate, sundial, arch, column } = await import('../public/themes/city/roman/landmarks.js');
const { SHOWS, showsNow } = await import('../public/themes/city/js/landmarks.js');
const { KINDS: PEOPLE_KINDS } = await import('../public/themes/city/roman/people3d.js');
const artMod = await import('../public/themes/city/roman/build.js');
const { drawRomanArea } = await import('../public/themes/city/roman/area.js');
const { drawBasilica, drawCollegium } = await import('../public/themes/city/roman/headquarters.js');
const { drawDomus, drawTemple } = await import('../public/themes/city/roman/building.js');
const { drawCenter, plotScenery } = await import('../public/themes/city/roman/scenery.js');
const { SHEET: CITY_SHEET, ROMAN } = await import('../public/themes/city.js');
const { romanTown, romanOwn } = await import('../public/themes/city/roman/sheet.js');

const city = THEMES.city;
const wearRoman = () => { city.setEra('roman'); setTheme('city'); return city; };

/** A canvas-like recorder for drawing smoke tests. */
function recorder() {
  const calls = [];
  const gradient = { addColorStop() {} };
  const ctx = new Proxy({}, {
    get(o, k) {
      if (k in o) return o[k];
      if (k === 'measureText') return (s) => ({ width: String(s).length * 6 });
      if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => gradient;
      if (k === 'getTransform') return () => ({ a: 1, d: 1, e: 0, f: 0 });
      if (k === 'canvas') return { width: 1280, height: 800 };
      return (...a) => { calls.push([k, ...a]); return k.startsWith('create') ? { addColorStop() {} } : undefined; };
    },
    set(o, k, v) { o[k] = v; return true; },
  });
  return { ctx, calls };
}

test('Roman wears live: identity, words, labels, settings, keeps, curve ladder and six crowns', () => {
  wearRoman();
  assert.equal(worn().id, 'city.roman');
  assert.equal(city.sheet, 'city.roman');
  assert.equal(city.label, 'City');
  assert.equal(city.family, 'city');
  assert.equal(city.copy.emptyTitle, 'The forum is quiet');
  assert.equal(city.copy.lot, 'insula · block');
  assert.equal(city.copy.agent, 'domus · house');
  assert.equal(city.copy.ticketName, 'sesterces');
  assert.match(city.copy.ticketMark, /^<svg [^>]*aria-label="sesterces"[\s\S]*<\/svg>$/);
  assert.equal(city.state.thinking.label, 'Deliberating');
  assert.equal(city.state.tool.label, 'Labouring');
  assert.equal(city.state.blocked.label, 'Summons you');
  assert.equal(city.state.error.label, 'Afire');
  assert.equal(city.state.rested.label, 'Shutters up');
  assert.equal(city.copy.short.working, 'labouring');
  assert.equal(city.copy.short.needs, 'summon you');
  assert.equal(railKept(), false, 'no railway in Roman');
  assert.equal(supplyKept(), true, 'the aqueduct');
  assert.deepEqual(city.eraSettings().list.map((s) => s.key), ['palette', 'words', 'people', 'police']);
  assert.deepEqual(city.eraSettings().list.map((s) => s.value), ['A', 'gloss', 'unlined', 'unit']);
  // City's curve to 2M is the domus ladder too
  assert.equal(stepOf(ROMAN.ladder, 0).n, 3);
  assert.equal(stepOf(ROMAN.ladder, 2e6).n, 24);
  const sheet = ROMAN;
  assert.deepEqual(sheet.kindsOf, ['stucco', 'brick', 'retic', 'marble', 'timber', 'temple']);
  assert.equal(sheet.crownsOf.length, 6);
  const total = Object.values(sheet.weights.kind).reduce((a, b) => a + b, 0);
  assert.equal(sheet.weights.kind.temple / total, 0.1, 'the small temple is 1 in 10');
  assert.ok(city.favicon.startsWith('data:image/svg+xml'));
  assert.notEqual(city.favicon, CITY_SHEET.favicon);
});

test('Modern remains the anchor sheet and default; Roman is one of the built eras', () => {
  const eras = city.eras();
  assert.equal(eras[0].id, 'roman');
  assert.equal(eras.at(-1).id, 'modern');
  assert.ok(eras.some((e) => e.id === 'western'));
  city.setEra('modern');
  setTheme('city');
  assert.equal(worn().id, 'city');
  assert.equal(city.copy.agent, 'tower');
  assert.equal(railKept(), true);
  assert.equal(supplyKept(), true);
  assert.deepEqual(city.eraSettings(), { legend: 'Modern', list: [] });
  assert.equal(city.setAmbience, undefined, 'Modern has no Ambience toggle');
  assert.equal(city.setMusicOrder, undefined);
  assert.equal(city.score, undefined);
});

test('Roman Build menu: every City piece has its counterpart, thermae is its own, prices and rows stand', () => {
  wearRoman();
  const list = city.catalog();
  const by = Object.fromEntries(list.map((c) => [c.kind.split(':')[1], c]));
  assert.equal(list.length, 18);
  for (const c of list) assert.ok(c.kind.startsWith('city.roman:'), c.kind);
  assert.equal(by.raedahalt.price, 10);
  assert.equal(by.thermopolium.price, 40);
  assert.equal(by.caupona.price, 50);
  assert.equal(by.hortus.price, 60);
  assert.equal(by.nymphaeum.price, 80);
  assert.equal(by.stonebridge.price, 100);
  assert.equal(by.thermae.price, 110);
  assert.equal(by.signaltower.price, 120);
  assert.equal(by.mansio.price, 150);
  assert.equal(by.amphitheatre.price, 300);
  assert.equal(by.dyers.price, 90);
  assert.equal(by.granary.price, 160);
  assert.equal(by.amphorayard.price, 200);
  assert.equal(by.aqueduct.price, 15);
  assert.equal(by.lacus.price, 70);
  assert.equal(by.builders.price, 140);
  assert.equal(by.castellum.price, 180);
  assert.equal(by.aqueducthead.price, 450);
  assert.equal(by.aqueduct.group, 'Aqueduct');
  assert.equal(by.dyers.group, 'Trades');
  assert.ok(!by.track, 'no railway in Roman');
  const F = shownBy();
  assert.equal(F.kindIn('city.roman:thermae', 'japan.edo'), 'japan.edo:bathhouse', 'a bath stays a bath');
  assert.equal(F.kindIn('japan.edo:bathhouse', 'city.roman'), 'city.roman:thermae');
  assert.equal(F.kindIn('city:busstop', 'city.roman'), 'city.roman:raedahalt');
  assert.equal(F.kindIn('city.roman:aqueduct', 'city'), 'pylon');
  assert.equal(F.kindIn('city:pylon', 'city.roman'), 'city.roman:aqueduct');
  assert.equal(F.kindIn('city.roman:aqueduct', 'japan.sengoku'), null, 'kept, not drawn in Sengoku');
  // every catalog piece has a "what it does" line
  for (const c of list) {
    const own = c.kind.split(':')[1];
    const line = typeof DOES[own] === 'string' ? DOES[own] : DOES[own]?.does;
    assert.ok(line, own);
  }
  // words English drops the gloss and Latin signatures
  city.setEraSetting('words', 'english');
  setTheme('city');
  assert.equal(city.copy.agent, 'house');
  assert.equal(city.copy.lot, 'block');
  assert.equal(city.catalog().find((c) => c.kind === 'city.roman:thermae').title, 'Baths');
  assert.equal(city.landmarksOf('/w', { allTimeMs: 200 * 3600e3 }).have[0], 'Sundial');
  city.setEraSetting('words', 'gloss');
});

test('Roman palettes and per-era settings: look, materials, cache invalidation', () => {
  wearRoman();
  city.setEraSetting('palette', 'B');
  setTheme('city');
  assert.deepEqual(lookNow().sky, PALETTES.roman.B.sky);
  assert.equal(mat('tile'), PALETTES.roman.B.remap.tile);
  city.setEraSetting('palette', 'C');
  setTheme('city');
  assert.equal(mat('tile'), PALETTES.roman.C.remap.tile, 'C keeps Rome\'s materials');
  assert.deepEqual(lookNow().sky, PALETTES.roman.C.sky, 'and City\'s sky');
  assert.equal(JSON.parse(kept.get('malkuth.city.roman.palette')), 'C');
  city.setEraSetting('palette', 'A');
  setTheme('city');
  assert.deepEqual(lookNow().sky, PALETTES.roman.A.sky);
});

test('Roman landmarks: Sundial, Triumphal arch, Column of honour, Quadriga; petals and no fireworks', () => {
  const H = 3600e3;
  assert.deepEqual([0, 10, 25, 60, 120].map((h) => earned(h * H)), [0, 1, 2, 3, 4]);
  assert.deepEqual(tiersOf(true).map((t) => t.name), ['Sundial', 'Triumphal arch', 'Column of honour', 'Quadriga']);
  assert.deepEqual(landmarksOf(true)('/w', { allTimeMs: 30 * H }).have, ['Sundial', 'Triumphal arch']);
  const p = { key: '/w', ox: 10, oy: 10, roof: '#8f3a2b' };
  assert.deepEqual([0, 1, 2, 3, 4].map((n) => landmarkScenery(p, n).length), [0, 1, 2, 3, 3]);
  // rose petals play and clear, ignoring the City rockets in SHOWS
  SHOWS.length = 0;
  SHOWS.push({ from: [0, 0], to: [0, -100], t0: showsNow() - 1, seed: 1 });
  const { ctx, calls } = recorder();
  celebrate()(ctx);
  assert.ok(calls.length > 5, 'petals draw');
  SHOWS.length = 0;
  const { ctx: c2, calls: calls2 } = recorder();
  celebrate()(c2);
  assert.equal(calls2.length, 0, 'nothing while no show is up');
});

test('Roman ambience and score: only while Roman is worn, kept under City\'s own keys', () => {
  wearRoman();
  assert.equal(typeof city.setAmbience, 'function');
  assert.equal(typeof city.setMusicOrder, 'function');
  assert.equal(typeof city.score, 'function');
  assert.equal(city.ambience(), true);
  city.setAmbience(false);
  assert.equal(city.ambience(), false);
  assert.equal(JSON.parse(kept.get('malkuth.city.ambience')), false);
  city.setAmbience(true);
  assert.equal(city.musicOrder(), 'turn');
  assert.equal(city.setMusicOrder('shuffle'), false);
  assert.equal(city.musicOrder(), 'turn');
  assert.equal(city.setMusicOrder('hour'), true);
  assert.equal(JSON.parse(kept.get('malkuth.city.tunes')), 'hour');
  city.setMusicOrder('turn');
  city.setEra('modern');
  assert.equal(city.setAmbience, undefined);
  assert.equal(city.score, undefined);
  city.setEra('roman');
});

test('Roman people: modelled 3D figures include tunic, toga, stola, lictor, vigile and soldier', () => {
  for (const k of ['tunic', 'toga', 'stola', 'lictor', 'vigile', 'soldier']) assert.ok(PEOPLE_KINDS[k], k);
});

test('Roman draws: every Build piece, area part, landmark, headquarters, domus and temple stage without throwing', () => {
  const { ctx } = recorder();
  wearRoman();
  for (const [own, P] of Object.entries(PIECES)) {
    const art = artMod.artOf();
    const n = P.own?.size || CITY_KINDS[P.city]?.size || 1;
    const hit = art(ctx, `city.roman:${own}`, [20, 20], 0, { id: 'item:x', n, side: 0, floor: true });
    assert.ok(hit && typeof hit.x0 === 'number', own);
    art(ctx, `city.roman:${own}`, [20, 20], 0, { id: 'item:x', n: 1, side: 0, part: 1 }); // footbridge part (ignored by others)
  }
  const area = { ox: 10, oy: 10, hue: 270, color: '#8535d4' };
  for (const part of ['edge', 'centre', 'sign']) drawRomanArea(ctx, area, { part, t: 0, label: 'Launch', time: ' · 5m' });
  for (const n of [0, 3, 24]) {
    drawDomus(ctx, 10, 10, { tokens: n === 24 ? 2e6 : n === 3 ? 0 : 180e3, kind: 'stucco', crown: 'pergola', vs: 'tool', band: '#7a2e2a', t: 1, seed: 2 });
  }
  for (const tokens of [0, 30e3, 70e3, 130e3, 250e3]) drawTemple(ctx, 10, 10, { tokens, band: '#7a2e2a', busy: true, t: 1, seed: 2 });
  drawBasilica(ctx, { ox: 10, oy: 10, key: '/p', roof: '#8f3a2b' }, { t: 0, crowned: true });
  drawCollegium(ctx, { ox: 10, oy: 10, key: '/p', roof: '#8f3a2b' }, { t: 0 });
  assert.ok(plotScenery({ ox: 10, oy: 10, key: '/p', roof: '#8f3a2b', ents: [] }, { allTimeMs: 200 * 3600e3 }).length > 0);
  sundial(ctx, 10, 10, 0);
  arch(ctx, 10, 10, '#8f3a2b');
  column(ctx, 10, 10, 0);
  drawCenter(ctx, 0);
});

test('Roman full theme contract when worn', () => {
  wearRoman();
  const t = THEMES.city;
  for (const f of ['drawSky', 'drawEdges', 'decorAt', 'drawCenter', 'drawLamp', 'drawDecor', 'drawBuilding', 'drawSign',
    'drawStation', 'drawAgent', 'particle', 'drawOverlay', 'drawRings', 'roofColor', 'sound', 'catalog', 'news', 'mapKey']) {
    assert.equal(typeof t[f], 'function', f);
  }
  for (const k of ['building', 'shows', 'flag', 'area', 'headquarters', 'responders', 'build', 'pulse', 'landmarks', 'time', 'cues', 'ways', 'traffic', 'river', 'zoning', 'country', 'rim']) {
    assert.ok(ROMAN.features[k], k);
  }
  assert.equal(typeof ROMAN.features.ways.drawGround, 'function');
  let d = null;
  for (let x = 0; x < 40 && !d; x++) for (let y = 0; y < 40 && !d; y++) d = t.decorAt(x, y, true);
  assert.ok(d, 'decor somewhere');
  const key = t.mapKey();
  assert.ok(key.some((s) => /Brazier/.test(s.rows[0]?.sign || s.rows?.[0]?.sign || '')));
  assert.ok(ROMAN.features.zoning.zones.length >= 6);
  assert.deepEqual(ROMAN.features.zoning.zones.map((z) => z.label), ['Forum', 'Workshops', 'Houses', 'Market', 'Port', 'Public']);
});

test('the Ambience toggle and the seen world reach Town flow (romanTown)', () => {
  assert.equal(typeof romanTown.ambienceOn, 'function', 'town: the toggle Town flow reads');
  assert.equal(typeof romanTown.seen, 'function', 'town: the seen world, for the hour, the dark and the zoom');
  const saved = new Map([['ambience', false]]);
  const own = romanOwn(() => 'roman', { load: (k, d) => (saved.has(k) ? saved.get(k) : d), save: (k, v) => saved.set(k, v) });
  assert.equal(romanTown.ambienceOn(), false, 'the kept key gates playback from the first');
  own.setAmbience(true);
  assert.equal(romanTown.ambienceOn(), true, 'the toggle writes through to what Town flow reads');
  assert.equal(saved.get('ambience'), true, 'and is kept');
});
