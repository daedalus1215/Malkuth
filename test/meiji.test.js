// Asia · Meiji (docs/specs/eras.md §2.4, §5, §7, §9; docs/grills/asia-meiji.md M1–M64):
// complete-sheet tests for asia.meiji — identity, Edo ↔ Meiji ladder parity, shōka trades/crowns/aniline bands/rickshaw
// subagents, kenchō headquarters & 120 h Tokeidai clock tower, no-kido Area square, Build catalog & counterparts
// (including gyūnabe-ya, narrow-gauge railway & electric grid), landmarks, Words: English, 3 palettes, 3D people kinds,
// cues/ambience/score, and per-sheet looks in towns.sheetLooks['asia.meiji'].
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.XDG_STATE_HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-meiji-'));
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
const { supplyKept, hearPower, powered } = await import('../public/townflow/power.js');
const { seasonsKept } = await import('../public/townflow/seasons.js');
const { lookNow } = await import('../public/townflow/light.js');
const { setDarkness, mat } = { setDarkness: (await import('../public/fieldguide/dim.js')).setDarkness, mat: (await import('../public/fieldguide/japan.js')).mat };
const { PALETTES } = await import('../public/themes/japan/palettes.js');
const { default: EDO } = await import('../public/themes/japan/edo.js');
const { default: MEIJI } = await import('../public/themes/japan/meiji.js');
const { drawShoka } = await import('../public/themes/japan/meiji/shoka.js');
const { drawKencho } = await import('../public/themes/japan/meiji/kencho.js');
const { MEIJI_RAIL, drawMeijiCar, drawMeijiShed, drawMeijiBuffers, drawMeijiBarrier } = await import('../public/themes/japan/meiji/railway.js');
const { drawAreaFor } = await import('../public/themes/japan/area.js');
const { PIECES, ROWS, artOf } = await import('../public/themes/japan/build.js');
const { DOES, powerSaysMeiji } = await import('../public/themes/japan/does.js');
const { earned, landmarksOf, landmarkScenery, MEIJI_SPARKS, EDO_SPARKS } = await import('../public/themes/japan/landmarks.js');
const { KINDS: PEOPLE_KINDS } = await import('../public/themes/japan/people3d.js');
const { drawWorks, KINDS: WORKS_KINDS } = await import('../public/themes/japan/works.js');
const B = await import('../public/themes/city/js/build.js');
const infra = await import('../public/themes/city/js/infra.js');
const { setTickets } = await import('../public/tickets.js');
const { mergeTowns, emptyTowns } = await import('../lib/towns.js');

const asia = THEMES.asia;
const wearMeiji = () => { asia.setEra('meiji'); setTheme('asia'); return asia; };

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

test('Meiji sits after Edo in Asia, with Edo still default, and wears live with its identity, words, labels and keeps', () => {
  assert.deepEqual(asia.eras(), [
    { id: 'sengoku', label: 'Sengoku', dates: '1576–1615' },
    { id: 'edo', label: 'Edo', dates: '1603–1868' },
    { id: 'meiji', label: 'Meiji', dates: '1868–1912' },
  ]);
  assert.equal(asia.era(), 'edo', 'Edo stays the default era');
  wearMeiji();
  assert.equal(worn().id, 'asia.meiji');
  assert.equal(asia.sheet, 'asia.meiji');
  assert.equal(asia.sheetLabel, 'Meiji');
  assert.equal(MEIJI.description, "A brick-and-gaslight town that grows with the day's work");
  assert.equal(asia.copy.emptyTitle, 'The brick street is quiet');
  assert.equal(asia.copy.canvasLabel, 'Isometric Meiji town of running agents');
  assert.equal(asia.copy.lot, 'ward');
  assert.equal(asia.copy.hall, 'kenchō · prefectural office');
  assert.equal(asia.copy.agent, 'shōka · shophouse');
  assert.equal(asia.copy.ticketName, 'sen');
  assert.equal(asia.copy.ticketIcon, 'sen');
  assert.match(asia.copy.ticketMark, /^<svg [^>]*aria-label="sen"[\s\S]*<\/svg>$/);
  assert.equal(asia.state.thinking.label, 'Reckoning');
  assert.equal(asia.state.tool.label, 'At work');
  assert.equal(asia.state.responding.label, 'Telegraphing');
  assert.equal(asia.state.blocked.label, 'Calls for you');
  assert.equal(asia.state.done.label, 'Closed for the day');
  assert.equal(asia.state.error.label, 'Ablaze');
  assert.equal(asia.state.rested.label, 'Shutters down');
  assert.equal(railKept(), true, 'Meiji keeps the narrow-gauge railway');
  assert.equal(supplyKept(), true, 'Meiji keeps electric light supply');
  assert.equal(seasonsKept(), false, 'no seasons');
  assert.deepEqual(asia.eraSettings().list.map((s) => [s.key, s.value]), [
    ['palette', 'A'],
    ['words', 'gloss'],
    ['people', 'unlined'],
    ['police', 'unit'],
  ]);
  assert.equal(JSON.parse(kept.get('malkuth.asia.era')), 'meiji');
  // distinct cupola favicon on brick red
  const meijiIcon = asia.favicon;
  assert.ok(meijiIcon.startsWith('data:image/svg+xml'));
  asia.setEra('edo');
  assert.notEqual(meijiIcon, asia.favicon);
});

test('Edo ↔ Meiji time-lapse parity: identical 7-step token table, 5 bunmei kaika trades + 1-in-16 pagoda, 6 crowns and 8 aniline bands', () => {
  assert.deepEqual(MEIJI.ladder.steps, EDO.ladder.steps);
  for (const tok of [0, 15e3, 40e3, 70e3, 110e3, 170e3, 280e3, 500e3]) {
    assert.equal(stepOf(MEIJI.ladder, tok).n, stepOf(EDO.ladder, tok).n, `same house step at ${tok} tokens`);
  }
  assert.deepEqual(MEIJI.kindsOf, ['silk', 'tea', 'yohin', 'bakery', 'photo', 'pagoda']);
  assert.deepEqual(MEIJI.crownsOf, ['plain', 'shrine', 'ladder', 'cupola', 'weathercock', 'chimney']);
  assert.equal(MEIJI.bands.length, 8);
  assert.notDeepEqual(MEIJI.bands, EDO.bands, 'loud aniline colours instead of Edo dyes');
  const totalWeight = Object.values(MEIJI.weights.kind).reduce((a, b) => a + b, 0);
  assert.equal(MEIJI.weights.kind.pagoda / totalWeight, 1 / 16);
});

test('Meiji Build catalog & counterparts: 19 pieces across Buildings · Trades · Railway · Electric, asia.meiji:… kinds, gyūnabe direct pair, railway and electric grid', () => {
  setTickets({ prompts: 200000, tools: 200000 });
  B.adoptItems({ items: {} }, {});
  wearMeiji();
  const menu = asia.catalog();
  assert.equal(menu.length, 19, '18 City counterparts (including narrow-gauge track) + gyūnabe-ya');
  assert.ok(menu.every((c) => c.kind.startsWith('asia.meiji:')), 'all Meiji catalog kinds use asia.meiji:…');
  assert.deepEqual([...new Set(menu.map((c) => c.group))], [null, 'Trades', 'Railway', 'Electric']);
  assert.deepEqual(ROWS.meiji, ['Buildings', 'Trades', 'Railway', 'Electric']);

  const by = Object.fromEntries(menu.map((c) => [c.kind.split(':')[1], c]));
  assert.equal(by.omnibusstand.price, 10);
  assert.equal(by.kiosk.price, 40);
  assert.equal(by.coffeehouse.price, 50);
  assert.equal(by.flowergarden.price, 60);
  assert.equal(by.cranefountain.price, 80);
  assert.equal(by.ironbridge.price, 100);
  assert.equal(by.gyunabe.price, 110);
  assert.equal(by.firewatch.price, 120);
  assert.equal(by.railstation.price, 150);
  assert.equal(by.kokugikan.price, 300);
  assert.equal(by.dyeworks.price, 90);
  assert.equal(by.bricklayers.price, 140);
  assert.equal(by.gasholder.price, 160);
  assert.equal(by.goodsyard.price, 200);
  assert.equal(by.narrowgauge.price, 6);
  assert.equal(by.narrowgauge.laid, true);
  assert.equal(by.electricpole.price, 15);
  assert.equal(by.arclamp.price, 70);
  assert.equal(by.transformer.price, 180);
  assert.equal(by.coalplant.price, 450);

  // Counterpart translations across City, Roman, Edo, Sengoku and Meiji
  const F = shownBy();
  assert.equal(F.kindIn('asia.meiji:gyunabe', 'japan.edo'), 'japan.edo:gyunabe', 'gyūnabe -> Edo 2×2 garden teahouse');
  assert.equal(F.kindIn('asia.meiji:gyunabe', 'city'), null, 'kept, not drawn in City');
  assert.equal(F.kindIn('asia.meiji:gyunabe', 'japan.sengoku'), null, 'kept, not drawn in Sengoku');
  assert.equal(F.kindIn('japan.edo:bathhouse', 'asia.meiji'), 'asia.meiji:bathhouse', 'Edo bathhouse -> Meiji brick-chimney sentō');
  assert.equal(F.kindIn('city.roman:thermae', 'asia.meiji'), 'asia.meiji:bathhouse', 'Roman thermae -> Meiji sentō');
  assert.equal(F.kindIn('japan.sengoku:noh', 'asia.meiji'), 'asia.meiji:noh', 'Sengoku Noh stage -> Meiji Noh stage');
  assert.equal(F.kindIn('asia.meiji:narrowgauge', 'city'), 'track', 'narrow-gauge line <-> City freight railway');
  assert.equal(F.kindIn('track', 'asia.meiji'), 'asia.meiji:narrowgauge');
  assert.equal(F.kindIn('asia.meiji:narrowgauge', 'japan.edo'), null, 'track laid in Meiji is kept, not drawn in Edo');
  assert.equal(F.kindIn('asia.meiji:electricpole', 'japan.edo'), 'japan.edo:wellhead', 'electric pole <-> Edo well-head');

  // Laying & taking up narrow-gauge track under Meiji keeps asia.meiji:narrowgauge in the store
  assert.equal(asia.laysItem({ kind: 'asia.meiji:narrowgauge' }), true);
  const ground = () => 'grass';
  const stroke = [[20, 22], [21, 22], [22, 22], [23, 22], [24, 22], [25, 22]];
  const site = asia.siteAt(null, [20.5, 22.5], { plots: new Map(), ground, item: { kind: 'asia.meiji:narrowgauge' }, stroke });
  assert.equal(site.ok, true);
  const laidIds = asia.layItems({ kind: 'asia.meiji:narrowgauge' }, site.tiles);
  assert.equal(laidIds.length, 6);
  assert.equal(B.STORE.items.get(laidIds[0]).kind, 'asia.meiji:narrowgauge');
  assert.equal(asia.itemInfo(laidIds[0]).title, 'Narrow-gauge line');
  // Switching to Edo hides Meiji's track without losing it
  asia.setEra('edo');
  setTheme('asia');
  assert.equal(B.hiddenItems().length, 6);
  assert.match(B.hiddenItems()[0].name, /Narrow-gauge line · not drawn in Edo/);
  // Back to Meiji: drawn again and Ctrl-drag takes it up
  wearMeiji();
  assert.equal(B.hiddenItems().length, 0);
  const upSite = asia.siteAt(null, [20.5, 22.5], { plots: new Map(), ground, item: { kind: 'asia.meiji:narrowgauge' }, stroke: [[20, 22]], up: true });
  assert.equal(asia.layItems({ kind: 'asia.meiji:narrowgauge' }, upSite.tiles, { up: true }).length, 1);
  B.adoptItems({ items: {} }, {});
});

test('Meiji electric grid: coal power station and poles power a ward, place an arc lamp at its door and word its card', () => {
  const now = Date.now();
  B.adoptItems({
    items: {
      'item:c': { kind: 'asia.meiji:coalplant', at: [20, -3], built: now },
      'item:p1': { kind: 'asia.meiji:electricpole', at: [24, -2], built: now },
      'item:p2': { kind: 'asia.meiji:electricpole', at: [28, -2], built: now },
    },
  }, {});
  wearMeiji();
  const ward = { key: '/meiji-ward', ox: 32, oy: -4, roof: '#d12c38' };
  const w = { plots: new Map([[ward.key, ward]]), ents: new Map() };
  hearPower(w, infra.grid(), () => false, new Set());
  assert.equal(powered(ward.key), true);
  assert.match(powerSaysMeiji(ward.key).says, /On the electric grid: fed by the coal power station/);
  const sceneryKinds = asia.plotScenery(ward, { allTimeMs: 0 }).map((s) => s.kind);
  assert.ok(sceneryKinds.includes('arclamp'), 'fed Meiji ward gets an electric arc lamp at its door');
  assert.ok(!sceneryKinds.includes('kido'), 'no kido gate in Meiji');
  assert.ok(sceneryKinds.includes('postbox'), 'Meiji ward corner has its postbox and telegraph pole');
  B.adoptItems({ items: {} }, {});
});

test('Meiji Words: English drops Japanese glosses across copy, catalog and landmarks; palettes A/B/C and sheetLooks work', () => {
  wearMeiji();
  const GLOSSED = /sh[oō]ka|kench[oō]|giy[oō]f[uū]|gy[uū]nabe|kahiichakan|ryokumon|ongakud[oō]|tokeidai|noriai|hansh[oō]|\bsen\b|·/i;
  asia.setEraSetting('words', 'english');
  setTheme('asia');
  const words = [
    ...Object.values(asia.copy).filter((v) => typeof v === 'string'),
    ...Object.values(asia.copy.short),
    ...Object.values(asia.state).map((s) => s.label),
    ...asia.catalog().map((c) => c.title),
    ...asia.landmarksOf('/w', { allTimeMs: 200 * 3600e3 }).have,
  ];
  for (const w of words) assert.doesNotMatch(w.replace(/<[^>]+>/g, ''), GLOSSED, `English Meiji: "${w}"`);
  assert.deepEqual(asia.landmarksOf('/w', { allTimeMs: 200 * 3600e3 }).have, ['Noon gun', 'Green arch', 'Bandstand', 'Clock tower']);
  asia.setEraSetting('words', 'gloss');
  setTheme('asia');
  assert.deepEqual(asia.landmarksOf('/w', { allTimeMs: 200 * 3600e3 }).have, [
    'Don · noon gun',
    'Ryokumon · green arch',
    'Ongakudō · bandstand',
    'Tokeidai · clock tower',
  ]);

  // Palettes A, B, C
  for (const id of ['A', 'B', 'C']) {
    asia.setEraSetting('palette', id);
    setTheme('asia');
    assert.deepEqual(lookNow().sky, PALETTES.meiji[id].sky);
    assert.equal(mat('brick'), PALETTES.meiji[id].remap.brick);
  }
  assert.equal(JSON.parse(kept.get('malkuth.asia.meiji.palette')), 'C');
  asia.setEraSetting('palette', 'A');
  setTheme('asia');

  // Meiji celebrations use full-colour fireworks; looks live in towns.sheetLooks['asia.meiji']
  assert.ok(MEIJI_SPARKS.length >= 5 && MEIJI_SPARKS.length > EDO_SPARKS.length);
  const { towns } = mergeTowns(emptyTowns(), { sheetLooks: { 'asia.meiji': { 'claude:a': { kind: 'silk', crown: 'cupola' } } } });
  assert.deepEqual(towns.sheetLooks['asia.meiji']['claude:a'], { kind: 'silk', crown: 'cupola' });
  assert.deepEqual(towns.looks, {}, 'City anchor looks untouched');
});

test('Meiji drawing hooks: shōka steps/trades/crowns, rickshaw subagents, kenchō & Tokeidai, landmarks, Area, pieces, works and railway draw cleanly', () => {
  wearMeiji();
  assert.ok(PEOPLE_KINDS.junsa && PEOPLE_KINDS.gentleman && PEOPLE_KINDS.student, '3D Meiji figure kinds registered');
  assert.equal(MEIJI_RAIL.gauge < 0.15, true, '3′6″ narrow gauge');

  for (const dark of [0, 0.8]) {
    setDarkness(dark);
    for (const [i, kind] of ['silk', 'tea', 'yohin', 'bakery', 'photo'].entries()) {
      const crown = MEIJI.crownsOf[i % MEIJI.crownsOf.length];
      const { ctx, calls } = recorder();
      const res = drawShoka(ctx, 10, 10, { tokens: MEIJI.ladder.steps[Math.min(i + 2, 6)], kind, crown, vs: 'tool', t: 2.5, band: MEIJI.bands[i], power: dark > 0 });
      assert.ok(Number.isFinite(res.top) && calls.length > 15, `shōka ${kind}/${crown} dark=${dark}`);
    }
    // chimney crown coal smoke while working
    const busyCalls = recorder(), idleCalls = recorder();
    drawShoka(busyCalls.ctx, 0, 0, { tokens: 50e3, kind: 'silk', crown: 'chimney', vs: 'tool', t: 1.2 });
    drawShoka(idleCalls.ctx, 0, 0, { tokens: 50e3, kind: 'silk', crown: 'chimney', vs: 'idle', t: 1.2 });
    assert.ok(busyCalls.calls.length > idleCalls.calls.length, 'coal smoke curls from chimney crown while working');

    // rickshaw subagent
    const sub = recorder();
    asia.drawAgent(sub.ctx, 40, 40, { minion: true, parentBand: '#d12c38', seed: 3 });
    assert.ok(sub.calls.length > 8, 'rickshaw subagent draws');

    // kenchō headquarters (uncrowned and 120 h Tokeidai crowned)
    for (const crowned of [false, true]) {
      const hq = recorder();
      const box = drawKencho(hq.ctx, { key: '/alpha', ox: 0, oy: 0, roof: '#d12c38' }, { t: 1, crowned, power: true });
      assert.ok(box.y1 > box.y0 && hq.calls.length > 20);
    }

    // Meiji Area (edge, centre, sign)
    const areaDraw = drawAreaFor('meiji');
    for (const part of ['edge', 'centre', 'sign']) {
      const ar = recorder();
      areaDraw(ar.ctx, { ox: 0, oy: 0, hue: 210 }, { part, label: 'Ginza', time: ' · 2h', t: 1 });
      assert.ok(ar.calls.length > 4, `Area ${part}`);
    }

    // All 4 landmarks (3 scenery pieces + 120 h earned count)
    assert.equal(earned('meiji', 130 * 3600e3), 4);
    for (const lm of landmarkScenery({ key: '/alpha', ox: 0, oy: 0, roof: '#d12c38' }, 3, 'meiji', { busy: true })) {
      const lr = recorder();
      lm.draw(lr.ctx, 1.5);
      assert.ok(lr.calls.length > 5, `landmark ${lm.kind}`);
    }

    // Every Meiji Build piece art (excluding laid track, which draws on ground/train)
    const art = artOf('meiji');
    for (const [own, P] of Object.entries(PIECES.meiji)) {
      if (P.city === 'track') continue;
      const pr = recorder();
      const hit = art(pr.ctx, `asia.meiji:${own}`, [10, 10], 2, { id: 'item:1', n: (P.own || { size: 2 }).size || 2, side: 1 });
      assert.ok(hit && pr.calls.length > 4, `Build art ${own}`);
    }

    // All 5 Meiji industrial works
    for (const wk of WORKS_KINDS.meiji) {
      const wr = recorder();
      drawWorks(wr.ctx, 4, 4, wk, 'meiji', 2);
      assert.ok(wr.calls.length > 6, `Works ${wk}`);
    }

    // Narrow-gauge tank engine, wagons, shed, buffers and keeper's level crossing
    const tr = recorder();
    drawMeijiCar(tr.ctx, { kind: 'loco', len: 1, col: '#22252b' }, { cx: 10, cy: 10, ux: 1, uy: 0 }, -1, 1, 2, true);
    drawMeijiCar(tr.ctx, { kind: 'flat', len: 0.84, col: '#8a6542', two: '#efeae0' }, { cx: 11, cy: 10, ux: 1, uy: 0 }, -1, 1, 2, true);
    drawMeijiShed(tr.ctx, [10, 10], 0);
    drawMeijiBuffers(tr.ctx, [12, 10], 1);
    drawMeijiBarrier(tr.ctx, { post: [14, 14], arm: [0, -1], L: 0.88 }, 1, true, 2, 0);
    assert.ok(tr.calls.length > 30, 'narrow-gauge train, shed, buffers and keeper crossing draw');
  }
  setDarkness(0);
  setTheme('city');
});
