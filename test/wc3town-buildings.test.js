// Human's Buildings row (docs/specs/warcraft-town.md §7): the waystone, market stall, tavern, village green,
// Altar of Kings, stone footbridge, signal beacon, barracks and tournament lists, each its City Buildings piece's
// counterpart (its squares, price and behaviour), and the church, Human's own (2×2, 110 gold); built, turned, charged
// and taken down under Human on City's rules; gold's name and coin. What they look like is checked in a real browser
// (public/themes/wc3town/test-buildings.html); these check how they behave, and that each draws.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.XDG_STATE_HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-wc3town-buildings-'));
globalThis.Path2D ??= class { moveTo() {} lineTo() {} closePath() {} rect() {} };
const kept = new Map();
globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)), removeItem: (k) => kept.delete(k) };
const { setTheme, getTheme } = await import('../public/world.js');
const { THEMES } = await import('../public/themes/index.js');
const B = await import('../public/themes/city/js/build.js');
const { setTickets } = await import('../public/tickets.js');
const { shownBy } = await import('../public/townflow/index.js');
const { setDarkness } = await import('../public/fieldguide/dim.js');
const BU = await import('../public/themes/wc3town/js/buildings-plan.js');
const { buildingsArt, seeWork, teamNear } = await import('../public/themes/wc3town.js');
const { ticketIcon, ticketMark, ticketWord } = await import('../public/app/words.js');

const town = THEMES.wc3town;
const ground = () => 'grass';
const ctx = (item) => ({ plots: new Map(), ground, item });
const PAIRS = {
  waystone: ['busstop', 1, 10], stall: ['shop', 1, 40], tavern: ['cafe', 1, 50], green: ['pocket', 2, 60], altar: ['fountain', 2, 80],
  footbridge: ['bridge', 1, 100], beacon: ['mast', 1, 120], barracks: ['station', 2, 150], lists: ['stadium', 3, 300],
};

test("Human's Build menu: the Buildings row first, each its City pair's squares and price (the church its own), then Trades", () => {
  setTickets({ prompts: 100000, tools: 100000 });
  B.adoptItems({ items: {} }, {});
  setTheme('wc3town');
  const menu = town.catalog();
  assert.deepEqual([...new Set(menu.map((c) => c.group))], [null, 'Trades'], 'Buildings · Trades');
  const row = menu.filter((c) => c.group === null);
  assert.deepEqual(row.map((c) => c.kind.split(':')[1]), ['waystone', 'stall', 'tavern', 'green', 'altar', 'footbridge', 'church', 'beacon', 'barracks', 'lists'], 'cheapest first');
  assert.deepEqual(row.map((c) => c.title), ['Waystone', 'Market stall', 'Tavern', 'Village green', 'Altar of Kings', 'Stone footbridge', 'Church', 'Signal beacon', 'Barracks', 'Tournament lists']);
  for (const c of row) {
    const own = c.kind.split(':')[1];
    if (own === 'church') {
      assert.equal(c.price, 110, 'the church: 110 gold');
      assert.equal(B.ruleOf(c.kind), c.kind, "its own rules: there's no City church");
      assert.equal(B.sizeOf(c.kind), 2, '2×2');
      continue;
    }
    const [city, n, price] = PAIRS[own];
    assert.equal(c.price, price, `${c.title} costs its ${city}'s price in gold`);
    assert.equal(B.ruleOf(c.kind), city, `${c.title} keeps its ${city}'s rules (its behaviour)`);
    assert.equal(B.sizeOf(city), n, `${c.title} takes its ${city}'s squares`);
  }
  setTheme('city');
  assert.ok(!B.catalog().some((c) => /church/.test(c.kind)), "the church never in City's menu");
});

test('each piece places, turns, removes and charges gold, kept as built', () => {
  setTickets({ prompts: 0, tools: 100000 });
  B.adoptItems({ items: {} }, {});
  setTheme('wc3town');
  for (const c of town.catalog().filter((m) => m.group === null && !/footbridge/.test(m.kind))) { // (its footbridge: over the river, below)
    const spot = town.siteAt(null, [23.5, 23.5], ctx({ kind: c.kind }));
    assert.equal(spot.ok, true, `${c.title} can go up (${spot.why || ''})`);
    const before = B.tickets().have;
    const id = town.placeItem({ kind: c.kind }, spot.spot);
    assert.ok(id, `${c.title} built`);
    assert.equal(before - B.tickets().have, c.price, `${c.title} charged ${c.price} gold`);
    assert.equal(B.STORE.items.get(id).kind, c.kind, 'kept as built');
    assert.equal(town.itemInfo(id).title, c.title, 'named as Human has it');
    const own = c.kind.split(':')[1];
    if (BU.BUILDINGS[own].turns) {
      assert.ok(town.itemInfo(id).turns, `${c.title} turns to face its street`);
      const s0 = B.STORE.items.get(id).side ?? 0; town.turnItem(id);
      assert.equal(B.STORE.items.get(id).side, (s0 + 1) % 4, `${c.title} turned`); assert.equal(B.STORE.items.get(id).kind, c.kind);
    }
    const back = B.tickets().have;
    assert.equal(town.removeItem(id), true, `${c.title} taken down`);
    assert.equal(B.tickets().have - back, c.price, 'its gold back');
  }
});

test('the stone footbridge: over the river only, refused over a street; a City one over a street kept, not drawn', async () => {
  const { setRiver, channelAt } = await import('../public/townflow/river.js');
  setRiver(true);
  try {
    const y = 14, [a] = channelAt(y), kind = 'wc3town.human:footbridge';
    B.adoptItems({ items: { 'item:r': { kind: 'bridge', at: [a - 1, y], side: 1, built: 1 }, 'item:s': { kind: 'bridge', at: [30, 30], built: 1 } } }, {});
    setTheme('wc3town');
    assert.equal(town.itemInfo('item:r').title, 'Stone footbridge', "City's over the river: Human's");
    assert.deepEqual(B.hiddenItems().map((h) => h.name), ['Footbridge · not drawn in Human'], "City's over a street: kept, not drawn");
    B.adoptItems({ items: {} }, {});
    assert.match(town.siteAt(null, [30.5, 20.5], ctx({ kind })).why, /crosses the river/, 'not over a street');
    const r = town.siteAt(null, [a + 1, y + 0.5], ctx({ kind }));
    assert.equal(r.ok, true, r.why);
    const id = town.placeItem({ kind }, r.spot);
    assert.equal(B.STORE.items.get(id).kind, kind, 'kept as built');
    setTheme('city');
    assert.equal(B.ITEMS.get(id).kind, 'bridge', "City's footbridge in City");
    assert.equal(B.titleOf(B.ruleOf(kind)), 'Footbridge');
  } finally { setRiver(false); setTheme('city'); }
});

test("counterparts through City: City's Buildings are Human's, and back, and on to Edo; the church is kept, not drawn, elsewhere", () => {
  const F = shownBy();
  for (const [own, [city]] of Object.entries(PAIRS)) {
    assert.equal(F.show({ kind: city, at: [0, 0], side: 1 }, 'wc3town.human').kind, `wc3town.human:${own}`, `City's ${city} is Human's ${own}`);
    const back = F.show({ kind: `wc3town.human:${own}`, at: [0, 0], side: 2 }, 'city');
    assert.deepEqual([back.kind, back.side], [city, 2], 'and back, the same side');
    assert.equal(F.show({ kind: `wc3town.human:${own}`, at: [0, 0], side: 1 }, 'japan.edo').hidden ?? false, false, `${own} goes on to Edo through City`);
  }
  for (const sheet of ['city', 'japan.edo', 'japan.sengoku']) assert.equal(F.show({ kind: 'wc3town.human:church', at: [0, 0] }, sheet).hidden, true, `the church kept, not drawn, in ${sheet}`);
  B.adoptItems({ items: { 'item:c': { kind: 'wc3town.human:church', at: [30, 30], built: 1 } } }, {});
  setTheme('city');
  assert.deepEqual(B.hiddenItems().map((h) => h.name), ['Church · not drawn in City']);
  setTheme('wc3town');
  assert.deepEqual(B.hiddenItems(), [], 'drawn in Human');
  B.adoptItems({ items: {} }, {});
});

test("behaviours: the cart stops at the waystone and the barracks; the lists cheer as the stadium; the tavern's regulars are the café's", () => {
  const rule = (own) => B.KINDS[B.ruleOf(`wc3town.human:${own}`)];
  assert.equal(rule('waystone').stop, 'bus', 'the cart stops at a waystone');
  assert.equal(rule('barracks').stop, 'bus', 'and at the barracks');
  for (const own of ['stall', 'tavern', 'green', 'altar', 'beacon', 'lists', 'church']) assert.ok(!rule(own).stop, `nothing stops at the ${own}`);
  // (City's café seats its regulars by its rule, cafe; the stadium's cheer by its rule, stadium: build.js hear, on ITEMS' kinds)
  B.adoptItems({ items: { 'item:t': { kind: 'wc3town.human:tavern', at: [20, 20], built: 1 }, 'item:l': { kind: 'wc3town.human:lists', at: [30, 30], built: 1 } } }, {});
  setTheme('wc3town');
  assert.equal(B.ITEMS.get('item:t').kind, 'cafe', 'the tavern seats as a café');
  assert.equal(B.ITEMS.get('item:l').kind, 'stadium', 'the lists cheer as a stadium');
  const dr = BU.drinkersAt(20.5, 20.5, 0, 9);
  assert.equal(dr.length, 6, 'six at its door at most, as six to a café');
  B.adoptItems({ items: {} }, {});
});

test('the church: one candle in its windows for each agent at work, as many as its windows seen show', () => {
  for (const side of [0, 1, 2, 3]) {
    const seen = BU.windowsSeen(side);
    assert.ok(seen.length >= 6, `side ${side}: ${seen.length} windows seen`);
    for (let work = 0; work <= 12; work++) assert.equal(BU.candlesOf(work, side), Math.min(work, seen.length));
  }
  const w = (states) => ({ ents: new Map(states.map((vs, i) => [`a${i}`, { id: `a${i}`, station: i, a: { vs } }])) });
  const lit = () => { // (the candles drawn: the church's glows, by day straight onto the map)
    let n = 0;
    const c = new Proxy({ globalAlpha: 1, canvas: { width: 800, height: 600 } }, {
      get: (o, k) => (k in o ? o[k] : k === 'getTransform' ? () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }) : k === 'createRadialGradient' ? () => { n++; return { addColorStop() {} }; } : k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : typeof k === 'string' && k !== 'then' ? () => {} : undefined),
      set: (o, k, v) => { o[k] = v; return true; },
    });
    buildingsArt(c, 'wc3town.human:church', [0, 0], 1, { id: 'item:c', side: 0 });
    return n;
  };
  seeWork(w([]));
  const none = lit();
  seeWork(w(['tool', 'thinking', 'idle', 'done', 'responding']));
  assert.equal(lit() - none, 3, 'three at work: three candles');
  seeWork(w([]));
});

test('each draws, every way it faces, placed or a ghost, by day and at night, with no WebGL (the stand-in); others are left to City', () => {
  let calls = 0;
  const ctx2 = new Proxy({ globalAlpha: 1, canvas: { width: 800, height: 600 } }, {
    get: (o, k) => (k in o ? o[k] : typeof k === 'string' && k !== 'then' ? (k === 'getTransform' ? () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }) : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => { calls++; }) : undefined),
    set: (o, k, v) => { o[k] = v; return true; },
  });
  for (const dark of [0, 1]) {
    setDarkness(dark);
    for (const own of Object.keys(BU.BUILDINGS)) for (const side of [0, 1, 2, 3]) for (const id of ['item:a', '']) for (const t of [0, 3.3]) {
      const hit = buildingsArt(ctx2, `wc3town.human:${own}`, [4, 6], t, { id, side });
      assert.ok(hit && hit.y0 < hit.y1 && hit.x0 < hit.x1, `${own} side ${side}: its hit box`);
    }
    for (const part of [0, 1, 2, 3]) assert.ok(buildingsArt(ctx2, 'wc3town.human:footbridge', [4, 6], 0, { id: 'item:f', side: 1, part }), `the footbridge's square ${part}`);
  }
  setDarkness(0);
  assert.ok(calls > 0, 'it drew');
  assert.equal(buildingsArt(ctx2, 'busstop', [0, 0], 0, {}), null, "not Human's: City's drawing");
  assert.equal(buildingsArt(ctx2, 'wc3town.human:farm', [0, 0], 0, {}), null, 'a Trades piece: tradesArt');
});

test('turned pieces face their street; the footbridge runs the way it crosses; the night is never in a look', () => {
  for (const side of [0, 1, 2, 3]) {
    const [u, v] = BU.turned(0, 1, side), want = [[0, 1], [1, 0], [0, -1], [-1, 0]][side];
    assert.ok(Math.abs(u - want[0]) < 1e-9 && Math.abs(v - want[1]) < 1e-9, `side ${side}`);
    assert.equal(BU.facingOf('barracks', side), side);
    assert.equal(BU.facingOf('lists', side), 0, "the lists don't turn");
    assert.equal(BU.facingOf('footbridge', side), side % 2);
  }
  assert.deepEqual(BU.footOf('footbridge', 0), [1, 4]);
  assert.deepEqual(BU.footOf('footbridge', 1), [4, 1]);
  assert.deepEqual(BU.footOf('lists'), [3, 3]);
  const src = fs.readFileSync('public/themes/wc3town/js/buildings.js', 'utf8');
  assert.ok(!/darkness\(\)|band:\s*dark/.test(src), "no night in a bake key: it's the multiply");
  assert.match(src, /shade: nightShade\(\)/);
  assert.match(src, /heldZoom\(zoomOf\(ctx\)\)/, 'a zoom under way bakes nothing');
  const plan = fs.readFileSync('public/themes/wc3town/js/buildings-plan.js', 'utf8'), live = plan.split('export function drawLive')[1];
  for (const light of ['beacon', 'altar', 'church']) assert.match(live.split(`case '${light}'`)[1].split('case ')[0], /overNight\(/, `the ${light}'s light over the night`);
  assert.match(plan, /function lantern[^]*?overNight\(/, 'lanterns and windows over the night');
});

test('every model is put: one for each piece', async () => {
  const src = fs.readFileSync('public/themes/wc3town/js/buildings.js', 'utf8');
  for (const own of Object.keys(BU.BUILDINGS)) assert.match(src, new RegExp(`\\n  ${own}\\(S, f\\)`), `${own}'s solids`);
  for (const own of Object.keys(BU.BUILDINGS)) { assert.ok(BU.SQUARES[own] && BU.APEX[own], own); assert.ok(BU.massOf(own).length, `${own}'s stand-in`); }
});

test("gold: tickets are called gold, and its icon is an inked gold coin, not the game's", () => {
  setTheme('wc3town');
  assert.equal(getTheme().copy.ticketName, 'gold');
  assert.equal(ticketWord(), 'gold');
  assert.equal(ticketIcon(), 'gold');
  assert.match(ticketMark(), /^<svg class="coin"[^>]*aria-label="gold"/, 'drawn: an inline coin');
  assert.ok(!/#000(000)?\b|black/.test(ticketMark()), 'inked in a darker gold, never black');
  assert.ok(!/<image|href=/.test(ticketMark()), "not the game's baked icon");
  setTheme('city');
  assert.equal(ticketWord(), 'tickets', 'City keeps its tickets');
});

test("Human's sheet loads the Buildings pieces' 3D only with import(); buildings-plan.js loads no renderer", () => {
  const sheet = fs.readFileSync('public/themes/wc3town.js', 'utf8'), race = fs.readFileSync('public/themes/wc3town/human.js', 'utf8');
  assert.ok(!/^import[^;]*['"]\.\/(wc3town\/)?js\/buildings\.js/m.test(sheet + race), 'no static import of buildings.js');
  assert.match(race, /import\('\.\/js\/buildings\.js'\)/);
  const plan = fs.readFileSync('public/themes/wc3town/js/buildings-plan.js', 'utf8');
  assert.ok(!/solid\/|three|bakery|buildings\.js/.test(plan.split('\n').filter((l) => l.startsWith('import')).join('\n')));
});

test("a Buildings piece takes its nearest castle's colour (§11.2)", async () => {
  const { castleColour, PLAYER } = await import('../public/themes/wc3town/js/players.js');
  const plots = new Map([['/home/me/a', { key: '/home/me/a', ox: 0, oy: 0, roof: '#112233' }], ['/home/me/b', { key: '/home/me/b', ox: 40, oy: 0, roof: '#445566' }]]);
  assert.equal(teamNear(4, 4, 'project', plots), castleColour('project', '/home/me/a'), 'beside a: its castle');
  assert.equal(teamNear(44, 6, 'project', plots), castleColour('project', '/home/me/b'), 'beside b: its castle');
  assert.equal(teamNear(30, 2, 'hue', plots), '#445566', "City's free hue: the nearer project's");
  assert.equal(teamNear(4, 4, 'green', plots), PLAYER.green, 'one colour for all your towns');
  assert.equal(teamNear(4, 4, 'project', new Map()), BU.ALLIANCE, 'no castle: the Alliance blue');
  assert.equal(teamNear(4, 4, 'red', new Map()), PLAYER.red, "no castle: the setting's one colour");
});
