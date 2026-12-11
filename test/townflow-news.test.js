// Town flow's news (public/townflow/news.js): what the ticker tells. The same news never twice, a burst on one
// town summed up, a headline at a time (the newest as it comes, then the last few in turn), the town pulse heard for
// it, and each sheet's own words for it (City's the defaults; Edo's bays, Sengoku's tiers, Human's tower tiers).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.XDG_STATE_HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-news-'));
globalThis.Path2D ??= class { moveTo() {} lineTo() {} closePath() {} rect() {} };
const kept = new Map();
globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)), removeItem: (k) => kept.delete(k) };
const { setTheme } = await import('../public/world.js');
const { THEMES } = await import('../public/themes/index.js');
const { worn } = await import('../public/townflow/index.js');
const { townPulse } = await import('../public/townflow/pulse.js');
const { wordsOf } = await import('../public/townflow/words.js');
const { newsDesk, newsStep, headline, sheetHeadline, spent } = await import('../public/townflow/news.js');
const { LADDER: CITY_LADDER } = await import('../public/themes/city/js/tower.js');

const G = { key: '/p/malkuth', name: 'malkuth' };
const H = { key: '/p/hermes', name: 'hermes' };
const agent = (id) => ({ id, name: `agent ${id}` });
const CITY = wordsOf({});
const say = (item) => headline(item, CITY);

test('the same news is never told twice; an agent finished or needing you is news again after a while', () => {
  const d = newsDesk();
  assert.equal(d.tell({ kind: 'step', town: G, agent: agent('a'), n: 10, tokens: 1 }, 0), true);
  assert.equal(d.tell({ kind: 'step', town: G, agent: agent('a'), n: 10, tokens: 1 }, 60e3), false, 'the same step');
  assert.equal(d.tell({ kind: 'landmark', town: G, n: 2 }, 0), true);
  assert.equal(d.tell({ kind: 'landmark', town: G, n: 2 }, 3600e3), false, 'the same landmark, ever');
  assert.equal(d.tell({ kind: 'arrived', town: G, agent: agent('b') }, 0), true);
  assert.equal(d.tell({ kind: 'arrived', town: G, agent: agent('b') }, 3600e3), false);
  assert.equal(d.tell({ kind: 'finished', town: H, agent: agent('c'), ms: 60e3 }, 0), true);
  assert.equal(d.tell({ kind: 'finished', town: H, agent: agent('c'), ms: 60e3 }, 2 * 60e3), false, 'from it again so soon');
  assert.equal(d.tell({ kind: 'finished', town: H, agent: agent('c'), ms: 60e3 }, 6 * 60e3), true, 'a while on: news again');
});

test('a burst on one town is summed up as one, without the time; on another town, or later, it is news of its own', () => {
  const d = newsDesk();
  d.tell({ kind: 'finished', town: G, agent: agent('a'), ms: 42 * 60e3 }, 0);
  assert.equal(say(d.items()[0]), 'malkuth: an agent finished after 42 min');
  d.tell({ kind: 'finished', town: G, agent: agent('b'), ms: 5 * 60e3 }, 2e3);
  d.tell({ kind: 'finished', town: H, agent: agent('x'), ms: 5 * 60e3 }, 3e3);
  d.tell({ kind: 'finished', town: G, agent: agent('c'), ms: 5 * 60e3 }, 4e3);
  const [g, h] = d.items();
  assert.equal(d.items().length, 2);
  assert.equal(say(g), '3 agents finished on malkuth');
  assert.deepEqual(g.agents.map((a) => a.id), ['a', 'b', 'c']);
  assert.equal(say(h), 'hermes: an agent finished after 5 min');
  d.tell({ kind: 'finished', town: G, agent: agent('d'), ms: 90 * 60e3 }, 60e3);
  assert.equal(d.items().length, 3, 'past the burst: a headline of its own');
  assert.equal(say(d.items()[0]), 'malkuth: an agent finished after 1 h 30 min');
  d.tell({ kind: 'needs', town: G, agent: agent('a') }, 61e3);
  d.tell({ kind: 'needs', town: G, agent: agent('b') }, 62e3);
  assert.equal(say(d.items()[0]), '2 agents on malkuth need you');
  d.tell({ kind: 'landmark', town: G, n: 1, landmark: 'Statue' }, 63e3);
  d.tell({ kind: 'landmark', town: G, n: 2, landmark: 'Clock arch' }, 64e3);
  assert.equal(say(d.items()[0]), "malkuth's block earns its clock arch", 'landmarks are never summed up');
  assert.equal(say(d.items()[1]), "malkuth's block earns its statue");
});

test('one headline at a time: each new one in turn, up a while at least; with nothing new, the last few every six seconds', () => {
  const d = newsDesk({ keep: 3 });
  assert.equal(d.at(0), null, 'no news: nothing shown');
  const tell = (id, t) => d.tell({ kind: 'arrived', town: { key: id, name: id }, agent: agent(id) }, t);
  tell('a', 0);
  assert.equal(d.at(0).town.name, 'a');
  tell('b', 1e3);
  assert.equal(d.at(1e3).town.name, 'a', 'a new one waits till the one on has been up a while');
  assert.equal(d.at(3e3).town.name, 'b');
  tell('c', 4e3);
  tell('d', 4.5e3);
  assert.equal(d.at(6e3).town.name, 'c', 'in the order they came');
  assert.equal(d.at(8e3).town.name, 'c');
  assert.equal(d.at(9e3).town.name, 'd');
  assert.deepEqual(d.items().map((it) => it.town.name), ['d', 'c', 'b'], 'the last few kept, newest first');
  assert.equal(d.at(14e3).town.name, 'd', 'nothing new: it stays its six seconds');
  assert.equal(d.at(15e3).town.name, 'c', 'then the next older');
  assert.equal(d.at(21e3).town.name, 'b');
  assert.equal(d.at(27e3).town.name, 'd', 'and round to the newest');
  assert.equal(d.at(13 * 3600e3), null, 'the day\'s news: old news let go');
});

test('a ladder\'s steps as news: a step table\'s every step; a curve\'s (City\'s storeys) every fifth, and its top', () => {
  const steps = { steps: [0, 10, 20] };
  assert.equal(newsStep(steps, { n: 1, next: 0.5 }, { n: 2, next: 0 }), 2);
  assert.equal(newsStep(steps, { n: 2, next: 0.2 }, { n: 2, next: 0.4 }), null);
  assert.equal(newsStep(steps, null, { n: 2, next: 0 }), null, 'first seen: not news');
  assert.equal(newsStep(CITY_LADDER, { n: 9, next: 0.9 }, { n: 10, next: 0.1 }), 10);
  assert.equal(newsStep(CITY_LADDER, { n: 10, next: 0.9 }, { n: 11, next: 0.1 }), null);
  assert.equal(newsStep(CITY_LADDER, { n: 23, next: 0.99 }, { n: 24, next: 0 }), 24, 'its top');
  assert.equal(spent(20e3), 'under a minute');
  assert.equal(spent(2 * 3600e3), '2 h');
});

test('the town pulse heard: nothing on the first look; then finishes (with their time), needs, new agents and steps', () => {
  const d = newsDesk();
  const ladder = { steps: [0, 100, 200] };
  const a = (id, vs, o = {}) => ({ id, name: id, vs, busy: ['thinking', 'tool', 'responding'].includes(vs), lot: G, tokens: 0, started: 0, ...o });
  const hear = (now, agents, finished = [], landmarks = []) => d.hear({ agents, finished, landmarks }, { now, ladder });
  hear(0, [a('old', 'tool'), a('idle', 'idle'), a('w', 'idle')]);
  assert.equal(d.items().length, 0, 'the first look: none of it news');
  hear(10e3, [a('old', 'done'), a('idle', 'idle'), a('w', 'thinking')], [{ id: 'old' }]);
  assert.equal(say(d.items()[0]), 'malkuth: an agent finished', 'at work when first seen: how long, not known');
  hear(20e3, [a('old', 'done'), a('idle', 'idle'), a('w', 'blocked')]);
  assert.equal(say(d.items()[0]), 'An agent on malkuth needs you');
  hear(30e3, [a('old', 'done'), a('idle', 'idle'), a('w', 'tool', { tokens: 150 })]);
  assert.equal(say(d.items()[0]), "malkuth's new tower tops 2 storeys");
  hear(13 * 60e3, [a('old', 'done'), a('idle', 'idle'), a('w', 'done', { tokens: 150 })], [{ id: 'w' }]);
  assert.equal(say(d.items()[0]), 'malkuth: an agent finished after 13 min', 'from going to work, through needing you, to done');
  hear(14 * 60e3, [a('idle', 'idle'), a('new', 'thinking', { started: 14 * 60e3 - 5e3 }), a('woken', 'idle', { started: 1 })]);
  assert.equal(say(d.items()[0]), 'A new agent sets up on malkuth', 'one just started; not one long running that comes into view');
  assert.equal(d.items().filter((it) => it.kind === 'arrived').length, 1);
  hear(15 * 60e3, [], [], [{ key: G.key, name: G.name, n: 3, landmark: 'Garden court' }]);
  assert.equal(say(d.items()[0]), "malkuth's block earns its garden court");
  d.hear({ agents: [a('idle', 'idle', { tokens: 500 })], finished: [], landmarks: [] }, { now: 16 * 60e3, ladder: { steps: [0, 10] } });
  assert.notEqual(d.items()[0].kind, 'step', 'another sheet\'s ladder: no news of the steps it puts buildings on');
});

// each sheet as worn, its words over City's
const sheetOf = (id, era) => {
  if (era) THEMES[id].setEra(era);
  setTheme(id);
  return worn();
};
const step = (tokens) => ({ kind: 'step', town: G, agents: [agent('a')], tokens, n: null });
const many = (kind) => ({ kind, town: G, agents: [agent('a'), agent('b'), agent('c')] });
const mark = (n) => ({ kind: 'landmark', town: G, agents: [], n });

test('City\'s headlines are the flow\'s own: its storeys, its block, its landmarks by name', () => {
  const city = sheetOf('city');
  assert.equal(sheetHeadline(step(2e6), city), "malkuth's new tower tops 24 storeys");
  assert.equal(sheetHeadline(many('step'), city), '3 towers on malkuth rise');
  assert.equal(sheetHeadline(mark(2), city), "malkuth's block earns its clock arch");
  assert.equal(sheetHeadline(mark(4), city), "malkuth's block earns its spire");
  assert.equal(sheetHeadline(many('arrived'), city), '3 new agents set up on malkuth');
});

test('Edo\'s headlines: its townhouse\'s bays and kura, its ward, its own landmarks, calling for you; in English with Words on English', () => {
  const edo = sheetOf('japan', 'edo');
  assert.equal(sheetHeadline(step(15e3), edo), "malkuth's machiya widens to two bays");
  assert.equal(sheetHeadline(step(110e3), edo), "malkuth's machiya builds a kura behind");
  assert.equal(sheetHeadline(step(300e3), edo), "malkuth's machiya builds a second kura");
  assert.equal(sheetHeadline(mark(1), edo), "malkuth's ward earns its Time bell");
  assert.equal(sheetHeadline(mark(4), edo), "malkuth's ward earns its Shachi", 'a glossed name by its Japanese, as the Build menu has it');
  assert.equal(sheetHeadline({ kind: 'needs', town: G, agents: [agent('a')] }, edo), 'An agent on malkuth calls for you');
  assert.equal(sheetHeadline(many('needs'), edo), '3 agents on malkuth call for you');
  assert.equal(sheetHeadline(many('step'), edo), '3 machiya on malkuth grow');
  THEMES.japan.setEraSetting('words', 'english');
  const plain = sheetOf('japan', 'edo');
  assert.equal(sheetHeadline(step(110e3), plain), "malkuth's townhouse builds a storehouse behind");
  assert.equal(sheetHeadline(mark(4), plain), "malkuth's ward earns its Gilded keep");
  assert.equal(sheetHeadline(many('step'), plain), '3 townhouses on malkuth grow');
  THEMES.japan.setEraSetting('words', 'gloss');
});

test('Sengoku\'s headlines: its turret\'s tiers, its ward and landmarks, awaiting orders', () => {
  const sengoku = sheetOf('japan', 'sengoku');
  assert.equal(sheetHeadline(step(70e3), sengoku), "malkuth's yagura rises to 3 tiers");
  assert.equal(sheetHeadline(step(250e3), sengoku), "malkuth's yagura rises to 5 tiers");
  assert.equal(sheetHeadline(mark(2), sengoku), "malkuth's ward earns its Jinmaku");
  assert.equal(sheetHeadline(mark(4), sengoku), "malkuth's ward earns its Azuchi crown");
  assert.equal(sheetHeadline({ kind: 'needs', town: G, agents: [agent('a')] }, sengoku), 'An agent on malkuth awaits orders');
  assert.equal(sheetHeadline({ kind: 'finished', town: G, agents: [agent('a')], ms: 42 * 60e3 }, sengoku), 'malkuth: an agent finished after 42 min', 'City\'s, where it doesn\'t say');
});

test('Human\'s headlines: its tower up its ladder, scout to guard to the top tier', () => {
  const human = sheetOf('wc3town');
  assert.equal(sheetHeadline(step(20e3), human), 'A tower goes up on malkuth, a storey high');
  assert.equal(sheetHeadline(step(60e3), human), "malkuth's scout tower is finished");
  assert.equal(sheetHeadline(step(380e3), human), "malkuth's scout tower rises to 5 storeys");
  assert.equal(sheetHeadline(step(700e3), human), "malkuth's scout tower becomes a guard tower");
  assert.equal(sheetHeadline(step(2e6), human), "malkuth's guard tower reaches its top tier");
  assert.equal(sheetHeadline(mark(1), human), "malkuth's town earns its paladin statue", 'its town, and its landmarks as its sheet has them');
  assert.equal(sheetHeadline({ kind: 'needs', town: G, agents: [agent('a')] }, human), 'An agent on malkuth awaits orders', 'its blocked label\'s words');
});

test('a Town-flow theme has the news (and the Options\' toggle); Park has none', () => {
  for (const id of ['city', 'japan', 'wc3town']) assert.equal(typeof THEMES[id].news, 'function', id);
  for (const [id, t] of Object.entries(THEMES)) if (!['city', 'japan', 'wc3town'].includes(id)) assert.equal(t.news, undefined, id);
});

test('the theme\'s news: the town pulse heard by the flow, the headline in the worn sheet\'s words', () => {
  sheetOf('city');
  const pulse = townPulse({ busy: new Set(['thinking', 'tool', 'responding']), watch: () => [] });
  const plot = { key: '/p/news', name: 'news' };
  const world = (vs) => ({ ents: new Map([['n1', { id: 'n1', station: 0, gone: null, plot, a: { vs, title: 'n1', tokensUsed: 10 } }]]) });
  pulse(world('tool'));
  pulse(world('tool'));
  pulse(world('blocked'));
  const h = THEMES.city.news(Date.now());
  assert.equal(h.text, 'An agent on news needs you');
  assert.deepEqual(h.agents, ['n1']);
  assert.deepEqual(h.town, plot);
});
