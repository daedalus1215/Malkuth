// Town flow's map key (townflow/key.js, read through each sheet's table): every signal on the map, in the showing
// sheet's words (City's beacon, Edo's lantern, Sengoku's jewel, Human's state signs), each agent state a row in its own
// colour; an agent's card says what its building's sign shows now and how far up its ladder it is (no sign on a
// pagoda, no crane on a works); and the Traffic card a car, bus or lorry opens says how many and why, by the rush rule
// (a few, plus some for each agent at work, plus the land), in the sheet's nouns. Shift+K opens it: free in keyboard.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.XDG_STATE_HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-key-'));
globalThis.Path2D ??= class { moveTo() {} lineTo() {} closePath() {} rect() {} };
const kept = new Map();
globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)), removeItem: (k) => kept.delete(k) };
const { setTheme, getTheme } = await import('../public/world.js');
const { THEMES } = await import('../public/themes/index.js');
const { SIGNALS, STATE_ORDER, mapKeyOf, agentSigns } = await import('../public/townflow/key.js');
const { trafficSays, useRoster, roster } = await import('../public/townflow/traffic.js');
const { wordsOf } = await import('../public/townflow/words.js');
const { MAP_KEY: CITY_KEY } = await import('../public/themes/city/js/key.js');
const { LADDER } = await import('../public/themes/city/js/tower.js');
const { keySections } = await import('../public/keys.js');

const SHEETS = [['city', () => setTheme('city')], ['japan.edo', () => { THEMES.japan.setEra('edo'); setTheme('japan'); }],
  ['japan.sengoku', () => { THEMES.japan.setEra('sengoku'); setTheme('japan'); }], ['wc3town.human', () => setTheme('wc3town')]];
const signs = (theme) => theme.mapKey().flatMap((s) => s.rows.map((r) => r.sign));

test('map key: each sheet lists its own signals, in the flow\'s sections and order, each with something said', () => {
  const seen = {};
  for (const [id, wear] of SHEETS) {
    wear();
    const t = getTheme();
    const key = t.mapKey();
    assert.deepEqual(key.map((s) => s.id), ['agents', 'ways', 'town'], id);
    for (const r of key.flatMap((s) => s.rows)) assert.ok(r.sign && r.says && (r.swatch || r.says.length > 20), `${id}: ${r.sign}`);
    seen[id] = signs(t);
  }
  assert.ok(seen.city.includes('Beacon on a tower\'s roof') && seen.city.includes('Crane on a roof') && seen.city.includes('White vans at a tower\'s door'));
  assert.ok(seen['japan.edo'].includes('Lantern on a pole off a townhouse\'s roof') && !seen['japan.edo'].includes('Beacon on a tower\'s roof'), 'Edo\'s lantern, not City\'s beacon');
  assert.ok(seen['japan.sengoku'].includes('Jewel on a turret\'s top'));
  assert.ok(seen['wc3town.human'].includes('Signs over a tower') && !seen['wc3town.human'].includes('Bubble over a building'), 'Human\'s signs stand for the beacon and the bubbles');
  for (const id of ['japan.edo', 'japan.sengoku', 'wc3town.human']) assert.ok(!seen[id].includes('Goods trains'), `${id} keeps no railway`);
  assert.ok(seen['japan.edo'].includes('Townspeople on the paths') && seen['japan.sengoku'].includes('Townspeople on the paths'), 'Japan\'s eras walk the paths');
  assert.ok(seen['japan.edo'].includes('The sumo ring\'s cheer') && seen['wc3town.human'].includes('The tournament lists\' crowd'));
});

test('map key: each agent state a row in the sheet\'s colour and label, in the flow\'s order', () => {
  THEMES.japan.setEra('edo');
  setTheme('japan');
  const t = getTheme();
  const rows = t.mapKey()[0].rows.filter((r) => r.swatch);
  assert.deepEqual(rows.map((r) => r.sign), STATE_ORDER.map((s) => t.state[s].label), 'every state, in Edo\'s words');
  assert.equal(rows[3].sign, 'Calls for you');
  assert.equal(rows[3].swatch, t.state.blocked.color);
  setTheme('wc3town');
  const human = getTheme().mapKey()[0].rows.filter((r) => r.swatch).map((r) => r.sign);
  assert.ok(!human.includes('Idle') && human.includes('Awaiting orders'), 'a state with no sign isn\'t listed');
});

test('map key: a signal a sheet hasn\'t got (null) or doesn\'t say isn\'t listed; one it doesn\'t override says City\'s', () => {
  const key = mapKeyOf({ state: { sign: 'A', says: 'a' }, works: null, boats: { sign: 'B', says: 'b' }, trains: {} }, {});
  assert.deepEqual(key.map((s) => [s.id, s.rows.map((r) => r.sign)]), [['agents', ['A']], ['ways', ['B']]]);
  assert.deepEqual(mapKeyOf({}, {}), []);
  assert.ok(SIGNALS.every(([id]) => id in CITY_KEY), 'City says every signal: the others build on it');
  setTheme('wc3town');
  assert.ok(signs(getTheme()).includes(CITY_KEY.rings.sign), 'Human\'s rings are City\'s');
});

test('map key: an agent\'s card says what its sign shows now, and its step and crane', () => {
  const table = CITY_KEY;
  const ent = (a) => ({ a: { tokensUsed: 0, ...a } });
  const city = { ladder: LADDER, sign: true };
  assert.deepEqual(agentSigns(ent({ vs: 'blocked' }), table, city), ['Its beacon: blinking, as it needs you', `Storey ${LADDER.curve(0).n} of 24: a crane on its roof while its agent works`]);
  assert.deepEqual(agentSigns(ent({ vs: 'tool', tokensUsed: 4e5 }), table, city).slice(1), [`Storey ${LADDER.curve(4e5).n} of 24, going up: a crane on its roof`]);
  assert.deepEqual(agentSigns(ent({ vs: 'tool', tokensUsed: 9e9 }), table, city).slice(1), ['Storey 24 of 24: full height, nothing more to grow']);
  assert.deepEqual(agentSigns(ent({ vs: 'idle' }), table, { ladder: null, sign: true }), ['Its beacon: dark'], 'a works: no crane');
  const steps = { ladder: { steps: [0, 10, 20] }, sign: false };
  assert.deepEqual(agentSigns(ent({ vs: 'thinking', tokensUsed: 15 }), { ...table, growing: { unit: 'tier', card: 'scaffolding' } }, steps), ['Tier 2 of 3, going up: scaffolding'], 'a pagoda: no sign');
  assert.deepEqual(agentSigns(null, table, city), []);
});

test('map key: each sheet\'s card says its own sign; a pagoda wears none', () => {
  const e = { id: 'x', station: 0, plotKey: '/p', a: { id: 'x', vs: 'blocked', tokensUsed: 0 } };
  setTheme('city');
  assert.match(getTheme().agentSigns(e)[0], /^Its beacon: blinking/);
  THEMES.japan.setEra('edo');
  setTheme('japan');
  const edo = getTheme();
  assert.ok(edo.agentSigns(e).every((l) => !l.startsWith('Its beacon')));
  assert.equal(edo.agentSigns(e).filter((l) => l.startsWith('Its lantern')).length <= 1, true);
  const g = edo.growthOf(e);
  assert.ok(g.sign ? g.ladder.steps.length === 7 : g.ladder.steps.length === 5, 'a townhouse climbs Edo\'s seven steps, a pagoda its five');
  setTheme('wc3town');
  assert.match(getTheme().agentSigns(e)[0], /^Its signs: a gold "!"/);
});

test('traffic card: how many cars and why, by the rush rule, in the sheet\'s words', () => {
  setTheme('city');
  const w = wordsOf({}).traffic;
  const b = { minX: 0, maxX: 47, maxY: 47, minY: 0 }; // (four cells by four: no more for the land)
  const quiet = trafficSays({ busy: 0, bounds: b, stops: 0, yards: 0, works: [0, 0] }, w);
  assert.equal(quiet.title, 'Traffic');
  assert.equal(quiet.lines[0], '6 cars: 6 on a quiet day, and 3 more for each agent at work.');
  assert.match(quiet.lines[1], /^No buses: build a bus stop or a station facing a street/);
  assert.match(quiet.lines[2], /^No lorries: they come with works/);
  const busy = trafficSays({ busy: 3, bounds: b, stops: 2, yards: 1, works: [2, 1], calls: { fire: 1, police: 0 } }, w);
  assert.equal(busy.lines[0], '15 cars: 6 on a quiet day, and 3 more for each of the 3 agents at work.');
  assert.equal(busy.lines[1], '2 buses: one for each bus stop or station facing a street, 6 at most.');
  assert.equal(busy.lines[2], '2 lorries: one while there are works on the map, and one more for each of them at work (1 now), 8 at most; and one lorry calling at your container yard.');
  assert.equal(busy.lines[3], 'Out on a call: one fire engine at an agent in error. Click one for its agent.');
  const big = { minX: 0, maxX: 95, minY: 0, maxY: 95 }; // (eight cells by eight: four times the land, up to thrice)
  assert.equal(trafficSays({ busy: 10, bounds: big, works: [0, 0] }, w).lines[0],
    '90 cars: 6 on a quiet day, and 3 more for each of the 10 agents at work, 30 at most; and 3 times that for the land, as many to a cell of it, up to 3 times.');
});

test('traffic card: each sheet\'s nouns (peddlers and packhorses, kago, carts, packhorse trains, the cart, peasants)', () => {
  const b = { minX: 0, maxX: 47, maxY: 47, minY: 0 };
  THEMES.japan.setEra('edo');
  setTheme('japan');
  let c = getTheme().trafficCard();
  assert.equal(c.title, 'Traffic');
  const edo = trafficSays({ busy: 1, bounds: b, stops: 1, yards: 2, works: [0, 0] }, getTheme().copy.traffic);
  assert.equal(edo.lines[0], '5 peddlers and packhorses in the street: 3 on a quiet day, and 3 more for every two agents at work (1 now).', 'half City\'s cars');
  assert.equal(edo.lines[1], 'One kago: one for each kago stand or post-station office facing a street, 6 at most.');
  assert.equal(edo.lines[2], '2 daihachi carts: one calling at each of your carters\' yards.', 'Edo\'s agents\' buildings are never works');
  THEMES.japan.setEra('sengoku');
  setTheme('japan');
  assert.match(trafficSays({ busy: 0, bounds: b, works: [0, 0] }, getTheme().copy.traffic).lines[2], /^No packhorse trains: build a forwarders' yard facing a street/);
  setTheme('wc3town');
  c = getTheme().trafficCard();
  assert.ok(c.lines.length >= 3);
  const human = trafficSays({ busy: 0, bounds: b, stops: 1, works: [1, 1] }, getTheme().copy.traffic);
  assert.match(human.lines[0], /peasants: .* on a quiet day, .*Half as many are about after dark\.$/);
  assert.equal(human.lines[1], 'One cart: one for each waystone or barracks facing a road, 6 at most.');
  assert.match(human.lines[2], /^2 supply runs: one while there are works on the map/);
  useRoster(roster());
});

test('map key: Shift+K is free for it, and the shortcut sheet lists it', () => {
  const src = fs.readFileSync(new URL('../public/app/keyboard.js', import.meta.url), 'utf8');
  assert.equal((src.match(/k === 'K'/g) || []).length, 1, 'bound once');
  assert.ok(/k === 'k' \|\| k === 'ArrowUp'/.test(src), 'k alone is still the agent before');
  const rows = keySections().flatMap((s) => s.rows.map(([a]) => a));
  assert.ok(rows.some((a) => a.includes('<kbd>Shift</kbd> <kbd>K</kbd>')));
});
