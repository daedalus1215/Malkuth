// Human's landmarks and their celebration (docs/specs/warcraft-town.md §15, §8, §9.3, §12): earned at City's
// hours, each drawn (its stand-in) in every palette by day and night, the project's arms, the Royal crown's height and
// that earning it never re-bakes the castle, the Celebration setting (its two shows, silent, never under reduced motion
// nor for a threshold crossed before the page opened), one celebration where a ring lands with a landmark under Ring by
// ring, and City's four mapping one for one, none hidden. (How they look is checked in the browser:
// public/themes/wc3town/test-landmarks.html.)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.XDG_STATE_HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-wc3town-landmarks-'));
globalThis.Path2D ??= class { moveTo() {} lineTo() {} closePath() {} rect() {} };
const kept = new Map();
globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)), removeItem: (k) => kept.delete(k) };
let REDUCED = false;
globalThis.matchMedia = (q) => ({ matches: REDUCED && /reduce/.test(q) });

const { THEMES } = await import('../public/themes/index.js');
const sheet = await import('../public/themes/wc3town.js');
const LM = await import('../public/themes/wc3town/js/landmarks-plan.js');
const SH = await import('../public/themes/wc3town/js/shows.js');
const CP = await import('../public/themes/wc3town/js/castle-plan.js');
const { PLAYER } = await import('../public/themes/wc3town/js/players.js');
const keys = await import('../public/themes/wc3town/keys.js');
const CITY = await import('../public/themes/city/js/landmarks.js');
const { zOf, TALL } = await import('../public/themes/city/js/tower.js');
const { setDarkness } = await import('../public/fieldguide/dim.js');
const { faceCols } = await import('../public/draw.js');
const { CUES } = await import('../public/townflow/sound.js');
const town = THEMES.wc3town;
const H = 3.6e6;
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

/** A 2D context that does nothing but note each colour it fills or strokes with, and each glow (gradient) it makes. */
function recorder() {
  const used = [], glows = [];
  const o = { fillStyle: '#000', strokeStyle: '#000', globalAlpha: 1, lineWidth: 1, canvas: { width: 1280, height: 800 } };
  const ctx = new Proxy(o, {
    get: (t, k) => {
      if (k in t) return t[k];
      if (k === 'fill' || k === 'fillRect') return () => { if (typeof t.fillStyle === 'string') used.push(t.fillStyle); };
      if (k === 'stroke' || k === 'strokeRect') return () => { if (typeof t.strokeStyle === 'string') used.push(t.strokeStyle); };
      if (k === 'createRadialGradient' || k === 'createLinearGradient') return () => ({ addColorStop: (_, c) => glows.push(String(c)) });
      if (k === 'getTransform') return () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 });
      if (k === 'measureText') return () => ({ width: 10 });
      return () => {};
    },
    set: (t, k, v) => { t[k] = v; return true; },
  });
  return { ctx, used, glows };
}
const block = (key, ox = 0, oy = 0) => ({ key, ox, oy, roof: '#c0563a', name: key, ents: [] });
/** Re-dresses Human with a setting kept as v. */
function setRace(key, v) { town.setRaceSetting(key, v); }

test('earned at 10, 25, 60 and 120 h exactly, not a moment before; the card says what\'s next', () => {
  setRace('hall', 'whole');
  const names = ['Paladin statue', "Herald's arch", 'Fountain of Health', 'Royal crown'];
  assert.deepEqual(sheet.TIERS.map((t) => [t.name, t.hours]), names.map((n, i) => [n, [10, 25, 60, 120][i]]), 'the names of §10, at City\'s hours');
  for (const [i, h] of [10, 25, 60, 120].entries()) {
    const at = town.landmarksOf('p', { allTimeMs: h * H }), under = town.landmarksOf('p', { allTimeMs: h * H - 1 });
    assert.deepEqual(at.have, names.slice(0, i + 1), `at ${h} h`);
    assert.deepEqual(under.have, names.slice(0, i), `just under ${h} h`);
    assert.equal(under.next.name, names[i]);
    assert.equal(under.next.ms, 1, 'what\'s still to go');
  }
  assert.deepEqual(town.landmarksOf('p', { allTimeMs: 0 }), { have: [], next: { name: 'Paladin statue', ms: 10 * H } });
  assert.equal(town.landmarksOf('p', { allTimeMs: 500 * H }).next, null, 'all four: nothing next');
});

test('each ground landmark appears on its town at its hour, in City\'s place, and City\'s gives way to it', () => {
  const p = block('/home/me/malkuth', 8, 20);
  const kinds = (h) => town.plotScenery(p, { allTimeMs: h * H }).map((x) => x.kind);
  for (const k of ['statue', 'arch', 'fountain', 'garden']) assert.ok(!kinds(9.99).includes(k));
  assert.ok(kinds(10).includes('statue') && !kinds(10).includes('arch'));
  assert.ok(kinds(25).includes('arch') && !kinds(25).includes('fountain'));
  assert.ok(kinds(60).includes('fountain'));
  for (const k of ['statue', 'arch', 'garden', 'spire']) assert.equal(kinds(500).filter((x) => x === k).length, k === 'statue' || k === 'arch' ? 1 : 0, `${k}: Human's, once; never City's`);
  assert.deepEqual(LM.PLACES, { statue: CITY.PLACES.statue, arch: CITY.PLACES.arch, fountain: CITY.PLACES.garden }, 'City\'s places');
  for (const x of town.plotScenery(p, { allTimeMs: 500 * H })) if (['statue', 'arch', 'fountain'].includes(x.kind)) assert.ok(typeof x.draw === 'function' && Number.isFinite(x.d));
});

test('an industrial block keeps its works yard and has its landmarks too: one hook chain, not two', async () => {
  const { chooseZone } = await import('../public/themes/city/js/zones.js');
  const key = '/home/me/landmark-works';
  chooseZone(key, 'industry');
  const p = block(key, 12, 20), kinds = town.plotScenery(p, { allTimeMs: 500 * H }).map((x) => x.kind);
  for (const k of ['statue', 'arch', 'fountain']) assert.ok(kinds.includes(k), `${k} on the works block`);
  for (const k of ['lorry', 'bays', 'garden', 'spire']) assert.ok(!kinds.includes(k), `${k}: not on the works block`);
});

test('each landmark draws (its stand-in) in palettes A, B and C, by day and by night, its lights only after dark', () => {
  for (const palette of ['A', 'B', 'C']) {
    const stone = faceCols(LM.coloursIn(palette).stone).top; // (its top face, as Field guide fills it)
    for (const kind of ['statue', 'arch', 'fountain']) {
      const day = recorder(), night = recorder();
      setDarkness(0);
      const hit = LM.drawLandmark(day.ctx, kind, 5, 5, { team: PLAYER.red, palette, charge: 'lion', t: 1.5 });
      setDarkness(1);
      LM.drawLandmark(night.ctx, kind, 5, 5, { team: PLAYER.red, palette, charge: 'lion', t: 1.5 });
      setDarkness(0);
      assert.ok(day.used.length > 4, `${kind} in ${palette}: drawn`);
      assert.ok(hit.y0 < hit.y1 && hit.x0 < hit.x1);
      if (kind !== 'fountain') assert.ok(day.used.includes(stone), `${kind} in ${palette}: its palette's stone`);
      assert.ok(night.glows.length > day.glows.length, `${kind} in ${palette}: lit after dark`);
      if (kind === 'statue') assert.equal(day.glows.length, 0, 'the statue: still by day, no glint');
      if (kind === 'fountain') assert.ok(day.glows.length > 0, 'the fountain: its glow breathing always');
    }
  }
});

test('the project\'s arms: one of six charges, fixed by the project\'s seed, varying across projects', () => {
  assert.deepEqual([...LM.CHARGES], ['lion', 'eagle', 'tower', 'swords', 'crown', 'sun']);
  const seen = new Set();
  for (let i = 0; i < 200; i++) {
    const c = LM.chargeOf(`/home/me/project-${i}`);
    assert.ok(LM.CHARGES.includes(c));
    assert.equal(LM.chargeOf(`/home/me/project-${i}`), c, 'the same every time');
    seen.add(c);
  }
  assert.equal(seen.size, 6, 'projects spread over all six');
});

test('the Royal crown: under 70 px over every keep\'s apex, and the crowned keep under City\'s tallest tower', () => {
  const tallest = zOf(TALL); // (City's tallest tower's roof, from its own geometry)
  for (const hall of ['whole', 'rings']) for (let n = 0; n < CP.VARIANTS; n++) {
    const o = CP.specOf(hall, 120, CP.variantOf(null, n)), g = CP.geomOf(o), f = LM.crownFit(g);
    assert.ok(LM.crownTop(g) - g.apex <= 70, `variant ${n}: ${LM.crownTop(g) - g.apex} px over the apex`);
    assert.ok(LM.crownTop(g) < tallest, `variant ${n}: ${LM.crownTop(g)} under ${tallest}`);
    assert.ok(f.top > g.kz && f.top < g.apex && f.half > 0, 'its band on the keep\'s roof');
    for (const m of LM.massOf('crown', g)) assert.ok(m.z + m.h <= LM.crownTop(g), 'its stand-in no higher');
    const sq = LM.crownSquare(g);
    assert.ok(-sq.cy + sq.B >= LM.crownTop(g) && -sq.cy - sq.B <= f.top, 'its bake\'s square holds it');
  }
  assert.ok(new Set(Array.from({ length: CP.VARIANTS }, (_, n) => LM.crownName(CP.variantOf(null, n)))).size === 3, 'fitted to each of the three keeps');
});

test('earning the crown never changes the castle\'s look (its bake key): the crown is its own piece', () => {
  for (const hall of ['whole', 'rings']) for (let n = 0; n < CP.VARIANTS; n++) {
    const v = CP.variantOf(null, n);
    assert.equal(CP.lookName(CP.specOf(hall, 119.9, v)), CP.lookName(CP.specOf(hall, 120, v)));
    assert.deepEqual(CP.specOf(hall, 119.9, v), CP.specOf(hall, 500, v));
  }
  const castle = fs.readFileSync(path.join(ROOT, 'public/themes/wc3town/js/castle.js'), 'utf8');
  assert.match(castle, /bk\.keys\(\{ subject: 'castle', band: team, stage: name \}\)/, 'the castle\'s parts: its look and colour only');
  assert.doesNotMatch(castle, /crown|allTimeMs/, 'nothing of the crown or the hours in the castle\'s bake');
  // drawn: the castle's stand-in the same with and without the crown, the crown laid over it after
  const draw = (h) => { const r = recorder(); town.drawBuilding(r.ctx, block('/home/me/malkuth'), { t: 0, lot: { allTimeMs: h * H } }); return r.used; };
  const before = draw(119.9), after = draw(120);
  assert.ok(after.length > before.length, 'the crown drawn');
  const hitTop = (h) => town.drawBuilding(recorder().ctx, block('/home/me/malkuth'), { t: 0, lot: { allTimeMs: h * H } }).y0;
  assert.ok(hitTop(120) < hitTop(119.9), 'clicked up to its spire');
});

test('landmarks.js: every look keyed through bk.keys(parts) from one parts maker, never a key written out', () => {
  const src = fs.readFileSync(path.join(ROOT, 'public/themes/wc3town/js/landmarks.js'), 'utf8');
  assert.equal((src.match(/bk\.keys\(/g) || []).length, 1, 'one call');
  assert.match(src, /keys: bk\.keys\(parts\)/);
  assert.match(src, /export const partsOf = \(subject, band, stage\) => \(\{ subject: `landmark\.\$\{subject\}`, band, stage \}\)/);
  assert.doesNotMatch(src, /bk\.look\(ctx, ['"`]/, 'no key strings handed to the bake');
  assert.doesNotMatch(src, /darkness\(\)/, 'no night in a bake key');
  const plan = fs.readFileSync(path.join(ROOT, 'public/themes/wc3town/js/landmarks-plan.js'), 'utf8');
  assert.doesNotMatch(plan, /from '[^']*(solid\/solid|three|bake)\.js'/, 'the plan loads no renderer');
  const wc3town = fs.readFileSync(path.join(ROOT, 'public/themes/wc3town.js'), 'utf8'), race = fs.readFileSync(path.join(ROOT, 'public/themes/wc3town/human.js'), 'utf8');
  assert.match(race, /import\('\.\/js\/landmarks\.js'\)/, 'the 3D loaded only with import(), by Human\'s sheet');
  assert.doesNotMatch(wc3town + race, /from '\.\/(wc3town\/)?js\/landmarks\.js'/);
});

// ---------- the celebration ----------

/** A world of town keys → all-time hours, as the pulse sees it (t: its clock, s). */
function world(hours, t = 0) {
  const plots = new Map(Object.keys(hours).map((k, i) => [k, block(k, i * 12, 0)]));
  return { t, date: '2026-12-05', plots, lotInfo: (k) => ({ allTimeMs: hours[k] * H }), wake() {} };
}
const opts = (o = {}) => ({ celebration: 'light', hall: 'whole', colour: 'project', ...o });

test('Celebration: the race section\'s row, Level-up light by default, Fireworks the other', () => {
  const row = town.raceSettings().list.find((s) => s.key === 'celebration');
  assert.deepEqual(row.choices, [['light', 'Level-up light'], ['fireworks', 'Fireworks']]);
  assert.equal(keys.setting('human', 'celebration'), 'light');
  assert.equal(row.value, 'light');
  assert.equal(keys.keyOf('human', 'celebration'), 'malkuth.wc3town.human.celebration');
});

test('Celebration: only for a threshold crossed with the page open, and never under reduced motion', () => {
  SH.SHOWS.length = 0;
  const key = '/home/me/opened-late';
  assert.equal(sheet.watchLandmarks(world({ [key]: 30 }), opts()), 0, 'two already earned when the page opened: no show');
  assert.equal(sheet.watchLandmarks(world({ [key]: 59 }, 1), opts()), 0);
  assert.equal(sheet.watchLandmarks(world({ [key]: 60 }, 2), opts()), 1, 'the fountain, earned while watching');
  assert.equal(SH.SHOWS.length, 1);
  assert.deepEqual(SH.SHOWS[0].spot, LM.middleOf(block(key), 'fountain'), 'round the new landmark');
  REDUCED = true;
  const k2 = '/home/me/reduced';
  sheet.watchLandmarks(world({ [k2]: 9 }), opts({ celebration: 'fireworks' }));
  assert.equal(sheet.watchLandmarks(world({ [k2]: 10 }, 3), opts({ celebration: 'fireworks' })), 0, 'reduced motion: none');
  assert.equal(sheet.watchLandmarks(world({ [k2]: 25 }, 4), opts()), 0);
  REDUCED = false;
  SH.SHOWS.length = 0;
});

test('Level-up light: rings round the new landmark (round the keep at 120 h), the castle\'s flags flying out full for about 4 s', () => {
  SH.SHOWS.length = 0;
  const key = '/home/me/crowned';
  sheet.watchLandmarks(world({ [key]: 119 }), opts());
  sheet.watchLandmarks(world({ [key]: 120 }, 10), opts());
  const s = SH.SHOWS[0], g = CP.geomOf(CP.specOf('whole', 120, CP.variantOf(key)));
  assert.equal(s.kind, 'light');
  assert.ok(s.z1 === LM.crownTop(g) && s.z0 === g.kz, 'round the keep');
  assert.equal(SH.fullAt(key, 9.9), 0);
  assert.equal(SH.fullAt(key, 12), 1, 'flying out full');
  assert.equal(SH.fullAt('/home/me/other', 12), 0, 'only its own castle');
  assert.equal(SH.fullAt(key, 10 + SH.LIGHT_S + 0.1), 0, 'over after about 4 s');
  const r = recorder();
  for (const t of [10.1, 11, 12.5, 13.9]) SH.drawShows(r.ctx, t);
  assert.ok(r.used.length > 0);
  SH.drawShows(r.ctx, 20);
  assert.equal(SH.SHOWS.length, 0, 'cleared once over');
});

test('Fireworks: City\'s nine rockets, from the castle\'s walls, in gold, white and the castle colour only', () => {
  SH.SHOWS.length = 0;
  const key = '/home/me/fireworks', p = block(key);
  sheet.watchLandmarks(world({ [key]: 24 }), opts({ celebration: 'fireworks', colour: 'teal' }));
  assert.equal(sheet.watchLandmarks(world({ [key]: 25 }, 5), opts({ celebration: 'fireworks', colour: 'teal' })), 1);
  const s = SH.SHOWS[0];
  assert.equal(s.kind, 'fireworks');
  assert.equal(s.rockets.length, 9);
  assert.deepEqual(s.sparks, [LM.COLOURS.gold, '#ffffff', PLAYER.teal]);
  const at = sheet.landmarkAt(p, 2, { allTimeMs: 25 * H }, { hall: 'whole', colour: 'teal' }), [cx, cy] = at.castle;
  for (const q of s.rockets) { // (from a point on the castle's walls, 20 px up)
    const ok = [[-1, 0], [1, 0], [0, -1], [0, 1]].some(([sx, sy]) => {
      for (let u = -at.R; u <= at.R; u += 0.01) {
        const [wx, wy] = sx ? [cx + sx * at.R, cy + u] : [cx + u, cy + sy * at.R], X = ((wx - wy) * 64) / 2, Y = ((wx + wy) * 32) / 2 - 20;
        if (Math.abs(X - q.from[0]) < 0.6 && Math.abs(Y - q.from[1]) < 0.6) return true;
      }
      return false;
    });
    assert.ok(ok, `rocket from ${q.from}`);
  }
  const r = recorder();
  for (let t = 5; t < 12; t += 0.1) SH.drawShows(r.ctx, t);
  const rgb = (c) => { const m = c.match(/^#([0-9a-f]{6})$/i); if (m) return [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16)); const n = c.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/); return n ? n.slice(1, 4).map(Number) : null; };
  const same = (a, b) => a && b && a.every((v, i) => v === b[i]);
  const allowed = (c) => { if (/^rgba\([^)]*,\s*0\)$/.test(c)) return true; const v = rgb(c); // (a glow's clear edge: no colour)
    return v && (same(v, rgb(LM.COLOURS.gold)) || same(v, rgb(PLAYER.teal)) || Math.min(...v) >= 200); };
  for (const c of [...r.used, ...r.glows]) assert.ok(allowed(c), `${c}: gold, white or the castle colour`);
  assert.ok(r.used.some((c) => same(rgb(c), rgb(PLAYER.teal))) && r.used.some((c) => same(rgb(c), rgb(LM.COLOURS.gold))), 'all three in it');
  SH.SHOWS.length = 0;
});

test('Celebration: silent apart from the lists\' cheer (City\'s, as it stands): no cue of its own', () => {
  SH.SHOWS.length = 0;
  CUES.length = 0;
  const key = '/home/me/silent';
  sheet.watchLandmarks(world({ [key]: 9 }), opts());
  sheet.watchLandmarks(world({ [key]: 10 }, 1), opts());
  SH.drawShows(recorder().ctx, 2);
  assert.equal(SH.SHOWS.length, 1);
  assert.equal(CUES.length, 0, 'nothing asked to be played');
  for (const f of ['public/themes/wc3town/js/landmarks-plan.js', 'public/themes/wc3town/js/landmarks.js', 'public/themes/wc3town/js/shows.js']) assert.doesNotMatch(fs.readFileSync(path.join(ROOT, f), 'utf8'), /sound\.js|cue\(/, `${f}: no sound`);
  // City's rockets, set off by its own watch under every sheet, are never drawn under Human
  CITY.SHOWS.push({ from: [0, 0], to: [0, -100], t0: 0, seed: 1 });
  town.drawAir(recorder().ctx);
  assert.equal(CITY.SHOWS.length, 0);
  SH.SHOWS.length = 0;
});

test('Ring by ring: a landmark landing with a ring gives one celebration, and the card names both; the keep till 25 h', () => {
  setRace('hall', 'rings');
  try {
    SH.SHOWS.length = 0;
    const key = '/home/me/rings';
    for (const [h, t] of [[9.9, 0], [10, 1], [24.9, 2], [25, 3], [59.9, 4], [60, 5]]) sheet.watchLandmarks(world({ [key]: h }, t), opts({ hall: 'rings' }));
    assert.equal(SH.SHOWS.length, 3, 'one for each of the three: the rings simply stand');
    assert.ok(SH.SHOWS.every((s) => s.kind === 'light'));
    assert.deepEqual(town.landmarksOf(key, { allTimeMs: 10 * H }).have, ['Paladin statue · walls and gatehouse']);
    assert.equal(town.landmarksOf(key, { allTimeMs: 24 * H }).next.name, "Herald's arch · corner towers and the keep's roof");
    assert.deepEqual(town.landmarksOf(key, { allTimeMs: 200 * H }).have.slice(2), ['Fountain of Health · great hall and clock tower', 'Royal crown'], 'the crown lands with no ring');
    assert.equal(town.hallWord({ allTimeMs: 24.9 * H }), 'keep');
    assert.equal(town.hallWord({ allTimeMs: 25 * H }), 'castle');
    for (const [i, h] of CP.RING_HOURS.slice(1).entries()) assert.equal(sheet.TIERS[i].hours, h, 'each ring at a landmark\'s hour');
  } finally {
    setRace('hall', 'whole');
    SH.SHOWS.length = 0;
  }
  assert.deepEqual(town.landmarksOf('k', { allTimeMs: 10 * H }).have, ['Paladin statue'], 'under Whole, just the landmark');
});

test('City\'s landmarks map one for one to Human\'s (§8), none hidden', () => {
  const MAP = { Statue: 'Paladin statue', 'Clock arch': "Herald's arch", 'Garden court': 'Fountain of Health', Spire: 'Royal crown' };
  assert.equal(CITY.TIERS.length, sheet.TIERS.length);
  CITY.TIERS.forEach((c, i) => {
    assert.equal(sheet.TIERS[i].name, MAP[c.name], `${c.name} → ${MAP[c.name]}`);
    assert.equal(sheet.TIERS[i].hours, c.hours, 'at City\'s hour');
    assert.equal(LM.IDS[i].city, c.id);
    assert.equal(LM.IDS[i].id, sheet.TIERS[i].id);
  });
  assert.equal(new Set(sheet.TIERS.map((t) => t.name)).size, 4);
  const L = town.landmarksOf('p', { allTimeMs: 500 * H });
  assert.deepEqual(L.have, Object.values(MAP), 'all four named on the card');
  assert.ok(L.have.every((n) => !/not drawn/.test(n)), 'none hidden');
});
