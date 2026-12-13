// Japan's theme (public/themes/japan.js): one theme over its era sheets, Edo unless it says, the era's words and
// labels, its own settings kept per era, live switching through Town flow's wear, and in the picker after City.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.XDG_STATE_HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-japan-'));
globalThis.Path2D ??= class { moveTo() {} lineTo() {} closePath() {} rect() {} };
const kept = new Map();
globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)), removeItem: (k) => kept.delete(k) };
const { setTheme } = await import('../public/world.js');
const { THEMES } = await import('../public/themes/index.js');
const { worn } = await import('../public/townflow/index.js');
const { railKept } = await import('../public/townflow/rail.js');
const { supplyKept } = await import('../public/townflow/power.js');
const { stepOf } = await import('../public/townflow/ladder.js');
const japan = THEMES.japan;

test('Edo unless it says; the eras in time order with their dates; in the picker, after City', () => {
  assert.equal(japan.era(), 'edo');
  assert.deepEqual(japan.eras(), [{ id: 'sengoku', label: 'Sengoku', dates: '1576–1615' }, { id: 'edo', label: 'Edo', dates: '1603–1868' }]);
  assert.ok(!japan.hidden, 'in the picker');
  const ids = Object.keys(THEMES); assert.equal(ids.indexOf('japan'), ids.indexOf('city') + 1, 'after City');
  assert.equal(japan.family, 'city');
  assert.equal(japan.setEra('heian'), false, 'an era not known: as it was');
  assert.equal(japan.era(), 'edo');
});

test('worn live: each era\'s sheet, its words, labels and what it keeps; City\'s back after', () => {
  setTheme('japan');
  assert.equal(worn().id, 'japan.edo');
  assert.equal(japan.copy.lot, 'ward');
  assert.equal(japan.state.blocked.label, 'Calls for you');
  assert.equal(railKept(), false, 'no railway in Edo');
  assert.equal(supplyKept(), true, 'the aqueduct');
  japan.setEra('sengoku');
  setTheme('japan');
  assert.equal(worn().id, 'japan.sengoku');
  assert.equal(japan.sheet, 'japan.sengoku');
  assert.equal(japan.copy.short.error, 'in disorder');
  assert.equal(supplyKept(), false);
  assert.equal(JSON.parse(kept.get('malkuth.japan.era')), 'sengoku', 'kept');
  setTheme('city');
  assert.equal(worn().id, 'city');
  assert.equal(railKept(), true);
  assert.equal(supplyKept(), true);
});

test('the same tokens, a step on each era\'s ladder', () => {
  const t = 75e3;
  assert.equal(stepOf({ steps: [0, 15e3, 40e3, 70e3, 110e3, 170e3, 280e3] }, t).n, 4, 'Edo: 3 bays');
  assert.equal(stepOf({ steps: [0, 30e3, 70e3, 130e3, 250e3] }, t).n, 3, 'Sengoku: tier 3');
});

test('each era\'s own settings, kept per era; Words in English drops the gloss', () => {
  japan.setEra('edo');
  const { legend, list } = japan.eraSettings();
  assert.equal(legend, 'Edo');
  assert.deepEqual(list.map((s) => [s.key, s.value]), [['palette', 'A'], ['words', 'gloss'], ['people', 'unlined'], ['police', 'unit'], ['keep', 'standing']]);
  assert.equal(japan.copy.agent, 'machiya · townhouse');
  assert.deepEqual([japan.copy.ticketName, japan.copy.ticketIcon], ['mon', 'mon'], 'tickets are mon');
  assert.match(japan.copy.ticketMark, /^<svg [^>]*aria-label="mon"[\s\S]*<\/svg>$/, 'the holed coin, drawn');
  japan.setEraSetting('words', 'english');
  assert.equal(japan.copy.agent, 'townhouse');
  assert.deepEqual([japan.copy.ticketName, japan.copy.ticketIcon], ['coins', 'coins']);
  assert.match(japan.copy.ticketMark, /<svg/, 'the same coin');
  japan.setEra('sengoku');
  assert.deepEqual(japan.eraSettings().list.map((s) => [s.key, s.value]), [['palette', 'A'], ['words', 'gloss'], ['people', 'unlined'], ['police', 'unit'], ['celebration', 'azuchi']], 'Sengoku\'s own');
  assert.equal(japan.copy.agent, 'yagura · turret');
  japan.setAmbience(false);
  assert.equal(japan.ambience(), false);
  assert.equal(JSON.parse(kept.get('malkuth.japan.ambience')), false);
});

test('each era\'s palette, kept per era: its look and materials worn with it', async () => {
  const { lookNow } = await import('../public/townflow/light.js');
  const { mat } = await import('../public/fieldguide/japan.js');
  const { PALETTES } = await import('../public/themes/japan/palettes.js');
  japan.setEra('edo');
  japan.setEraSetting('palette', 'B');
  setTheme('japan');
  assert.deepEqual(lookNow().sky, PALETTES.edo.B.sky);
  assert.equal(mat('tile'), PALETTES.edo.B.remap.tile, 'the tile, as Hiroshige B has it');
  japan.setEra('sengoku');
  setTheme('japan');
  assert.deepEqual(lookNow().night, PALETTES.sengoku.A.night, 'Sengoku\'s own: A');
  setTheme('city');
  assert.equal(lookNow().sky.day[0], '#7dbde6', 'City\'s sky back');
  assert.equal(mat('tile'), '#5f646c', 'and the materials as named');
});

test('each era\'s roster: its own people and responders, on City\'s counts and rules; City\'s back after', async () => {
  const { roster } = await import('../public/townflow/traffic.js');
  const { ROSTER } = await import('../public/themes/city/js/traffic.js');
  japan.setEra('edo');
  setTheme('japan');
  const R = roster();
  assert.notEqual(R.call.draw, ROSTER.call.draw, 'Edo\'s brigade and constable, not City\'s engines');
  assert.equal(R.call.half, ROSTER.call.half, 'parked by the same rules');
  assert.equal(R.car.most, ROSTER.car.most / 2, 'the street\'s own: half as many, most on foot are on the paths');
  assert.equal(R.walker.most, ROSTER.walker.most, 'Edo\'s on the paths: as many as City\'s');
  assert.notEqual(R.walker.draw, ROSTER.walker.draw, 'in Edo\'s kimono');
  assert.ok(R.car.speed < ROSTER.car.speed, 'on foot: slower');
  setTheme('city');
  assert.equal(roster(), ROSTER);
});

test('landmarks: each era\'s set at 0, 10, 25, 60 and 120 hours; its names as Words says; both celebrations play', async () => {
  const L = await import('../public/themes/japan/landmarks.js');
  const { SHOWS, watch } = await import('../public/themes/city/js/landmarks.js');
  const H = 3600e3;
  for (const era of ['edo', 'sengoku']) {
    assert.deepEqual([0, 10, 25, 60, 120].map((h) => L.earned(era, h * H)), [0, 1, 2, 3, 4]);
    const ward = { key: '/w', ox: 0, oy: 0 };
    assert.deepEqual([0, 1, 2, 3].map((n) => L.landmarkScenery(ward, n, era).length), [0, 1, 2, 3], `${era}: one more each step (the fourth is on the keep)`);
  }
  assert.equal(L.landmarksOf('sengoku', true)('/w', { allTimeMs: 30 * H }).have[1], 'War curtain', 'English');
  assert.equal(L.landmarksOf('sengoku', false)('/w', { allTimeMs: 30 * H }).have[1], 'Jinmaku · war curtain');
  for (const kind of ['azuchi', 'gion']) {
    watch({ t: 100 });
    SHOWS.length = 0;
    SHOWS.push({ from: [0, 0], to: [0, -100], t0: 99, seed: 1 });
    let calls = 0;
    const ctx = new Proxy({}, { get: (o, k) => (k in o ? o[k] : () => { calls++; return k.startsWith('create') ? { addColorStop() {} } : undefined; }), set: (o, k, v) => { o[k] = v; return true; } });
    L.celebrate(kind)(ctx);
    assert.ok(calls > 5, `${kind} plays`);
    watch({ t: 110 });
    L.celebrate(kind)(ctx);
    assert.equal(SHOWS.length, 0, `${kind} over, and cleared`);
  }
});

test('Words: English shows no Japanese, in either era (the copy, the labels, the Build menu, the landmarks)', () => {
  const GLOSSED = /kura|kido|matoi|kago|nobori|ashigaru|horo|nagaya|yanebune|ch[oō]chin|d[oō]shin|machiya|yagura|\bmon\b|shachi|jinmaku|chashitsu|sent[oō]|tensui|hanetsurube|mizu-masu|·/i;
  for (const era of ['edo', 'sengoku']) {
    japan.setEra(era);
    japan.setEraSetting('words', 'english');
    setTheme('japan');
    const words = [...Object.values(japan.copy).filter((v) => typeof v === 'string'), ...Object.values(japan.copy.short),
      ...Object.values(japan.state).map((s) => s.label), ...japan.catalog().map((c) => c.title),
      ...japan.landmarksOf('/w', { allTimeMs: 200 * 3600e3 }).have];
    for (const w of words) assert.doesNotMatch(w.replace(/<[^>]+>/g, ''), GLOSSED, `${era}: "${w}"`);
    japan.setEraSetting('words', 'gloss');
    setTheme('japan');
    assert.match(japan.copy.agent, /·/, 'with the gloss: the Japanese leads');
  }
  setTheme('city');
});

test('a ward\'s scenery is the era\'s: its bell, gate and cherry (or tea hut) when earned, never City\'s statue, arch or garden', () => {
  const p = { key: '/ward', ox: 12, oy: 12, roof: '#c0563a' };
  const lot = { allTimeMs: 200 * 3.6e6 }; // (all four earned)
  for (const [era, third] of [['edo', 'cherry'], ['sengoku', 'hut']]) {
    japan.setEra(era);
    setTheme('japan');
    const kinds = japan.plotScenery(p, lot).map((s) => s.kind);
    for (const k of ['bell', 'gate', third, 'kido']) assert.ok(kinds.includes(k), `${era}: its ${k}`);
    for (const k of ['statue', 'arch', 'garden']) assert.ok(!kinds.includes(k), `${era}: no City ${k}`);
  }
  setTheme('city');
});

test('a ward\'s sign is the era\'s own, where City\'s stands: its name and time, its hit box over it', () => {
  const said = [];
  const ctx = new Proxy({ measureText: (s) => ({ width: s.length * 6 }), fillText: (s) => said.push(s) }, { get: (o, k) => (k in o ? o[k] : () => {}), set: () => true });
  const p = { key: '/ward', ox: 12, oy: 12 };
  const city = THEMES.city.drawSign(ctx, p, { label: 'alpha', time: ' · 6h' });
  for (const era of ['edo', 'sengoku']) {
    japan.setEra(era);
    setTheme('japan');
    assert.notEqual(japan.drawSign, THEMES.city.drawSign, `${era}: its own`);
    said.length = 0;
    const box = japan.drawSign(ctx, p, { label: 'alpha', time: ' · 6h' });
    assert.deepEqual(said, ['alpha', ' · 6h']);
    assert.ok(box.x0 <= city.x0 && box.x1 >= city.x1 && box.y0 <= city.y0 && box.y1 === city.y1, `${era}: clicked where City's is, and over its roof`);
  }
  setTheme('city');
});

test('music: the era\'s score (no recordings), its tunes in turn unless set by the hour, kept for all of Japan', () => {
  assert.equal(typeof japan.score, 'function', 'a score: the music button shows');
  assert.ok(!japan.music?.length, 'and no recorded tracks');
  assert.equal(japan.musicOrder(), 'turn');
  assert.equal(japan.setMusicOrder('shuffle'), false, 'a choice not known: as it was');
  assert.equal(japan.musicOrder(), 'turn');
  assert.equal(japan.setMusicOrder('hour'), true);
  assert.equal(japan.musicOrder(), 'hour');
  assert.equal(JSON.parse(kept.get('malkuth.japan.tunes')), 'hour', 'kept');
  japan.setMusicOrder('turn');
});
