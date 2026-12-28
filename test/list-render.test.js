// Drawing a list cut into sections (public/panel.js): the one header shape, the rows under it, and a History row.
import test from 'node:test';
import assert from 'node:assert/strict';
import { headHtml, renderSections, historyRow, filterRows, rowHtml, renderDay } from '../public/panel.js';
import { agentSections, historySections, layout } from '../public/app/sections.js';

const agent = (id, o = {}) => ({ id, key: `claude:${id}`, harness: 'claude', vs: 'idle', name: id, project: 'web', ...o });
const el = () => ({ innerHTML: '' });

test('one header shape: the fold caret, the worst-state dot, the name and the count', () => {
  const s = { id: 'studio', name: 'studio', box: 'studio', rows: [agent('a'), agent('b')] };
  const open = headHtml(s, false, { worst: 'blocked', color: '#ffd34d', hue: 210, title: 'studio · 2 agents · 1 needs you', extra: '<button class="s-new">+</button>' });
  assert.match(open, /^<li class="s-head hued" data-key="studio" data-worst="blocked" style="--sh:210;--sw:#ffd34d" title="studio · 2 agents · 1 needs you">/);
  assert.match(open, /<span class="s-caret">▾<\/span><span class="s-worst"><\/span><span class="s-name">studio<\/span><span class="s-count">2<\/span><button class="s-new">\+<\/button><\/li>$/);
  const shut = headHtml(s, true, { worst: 'idle', color: '#8a93a6' });
  assert.match(shut, /class="s-head shut"/);
  assert.match(shut, /<span class="s-caret">▸<\/span>/);
  assert.doesNotMatch(shut, /hued|--sh/); // no colour of its own
  // History's header: caret, name, count, and no dot
  const h = headHtml({ id: '2026-12-15', name: 'Today', rows: [1] }, false, { title: 'Today · click to fold' });
  assert.match(h, /<span class="s-caret">▾<\/span><span class="s-name">Today<\/span><span class="s-count">1<\/span><\/li>$/);
  // a group's header carries where a dropped row goes and which group its buttons act on
  const g = headHtml({ id: 'g1', name: 'Review pass', group: 'g1', drop: 'g1', hue: 270, rows: [] }, false, { name: '<input class="g-rename">' });
  assert.match(g, /data-key="g1" data-drop="g1" data-group="g1"/);
  assert.match(g, /<span class="s-name"><input class="g-rename"><\/span>/);
  // a name with markup in it is escaped
  assert.match(headHtml({ id: '<b>', name: '<b>x</b>', rows: [] }, false, {}), /data-key="&lt;b&gt;"/);
  assert.match(headHtml({ id: '', name: 'Not in a group', rows: [] }, false, { title: 'a "b"' }), /title="a &quot;b&quot;"/);
});

test('a list draws its sections in order: headers, the rows under them, a note where there are none', () => {
  const rows = [agent('a1', { vs: 'blocked' }), agent('a2', { vs: 'idle' })];
  const plan = layout(agentSections(rows, 'state'), { number: () => true });
  const list = el();
  renderSections(list, plan, {
    head: (s, folded) => headHtml(s, folded, { worst: 'idle', color: '#8a93a6' }),
    row: (a, kbd) => rowHtml(a, { selected: null, now: 1000, kbd }),
    note: (s) => `<li class="s-note">${s.name} is empty</li>`,
    empty: '<li class="empty">nothing</li>',
  });
  const order = [...list.innerHTML.matchAll(/class="(s-head[^"]*|agent-row[^"]*|s-note)"/g)].map((m) => m[1]);
  assert.deepEqual(order, ['s-head', 'agent-row', 's-head', 'agent-row']);
  assert.match(list.innerHTML, /<kbd>1<\/kbd>/);
  assert.match(list.innerHTML, /<kbd>2<\/kbd>/);

  // a section with no rows: its header, then the note; folded: the header alone
  const groups = [{ id: 'g1', name: 'Lead', hue: 150, members: [] }];
  const empty = layout(agentSections([], 'groups', { groups }));
  const one = el();
  renderSections(one, empty, { head: (s, f) => headHtml(s, f, {}), row: () => '', note: (s) => `<li class="s-note">${s.name} is empty</li>` });
  assert.match(one.innerHTML, /s-head[\s\S]*Lead[\s\S]*s-note">Lead is empty[\s\S]*s-head[\s\S]*Not in a group[\s\S]*s-note">Not in a group is empty/);
  const folded = layout(agentSections([], 'groups', { groups }), { folded: () => true });
  const two = el();
  renderSections(two, folded, { head: (s, f) => headHtml(s, f, {}), row: () => '', note: () => '<li class="s-note">x</li>' });
  assert.doesNotMatch(two.innerHTML, /s-note/);

  // nothing at all: the list's own empty line
  const none = el();
  renderSections(none, layout(agentSections([], 'none')), { head: () => '', row: () => '', empty: '<li class="empty">nothing</li>' });
  assert.equal(none.innerHTML, '<li class="empty">nothing</li>');
});

test('a History row keeps its outcome tag, or says it is running', () => {
  const now = 1000;
  const past = historyRow({ id: 'sleep:k', key: 'k', outcome: 'asked', lastActivityAt: 500, name: 'n', harness: 'claude' }, { selected: null, now });
  assert.match(past, /data-id="sleep:k" data-vs="asleep"/);
  assert.match(past, /<span class="oc" style="--oc:[^"]+">asked you<\/span>/);
  const live = historyRow({ id: 'sleep:k', key: 'k', liveId: 'a1', outcome: 'finished', lastActivityAt: 500, name: 'n', harness: 'claude' }, { selected: 'a1', now });
  assert.match(live, /class="agent-row sel" data-id="a1"/);
  assert.match(live, /<span class="live-tag">running<\/span>/);
  assert.doesNotMatch(live, /<kbd>/); // no numbered keys in History
});

test('a Day row carries its session outcome tag (§11), or running for a live one', () => {
  const t0 = new Date(2026, 11, 16, 9).getTime();
  const day = {
    totals: { sessions: 2, projects: 1, agentMs: 3600e3, wallMs: 3600e3 },
    projects: [{ cwd: '/p/web', project: 'web', agentMs: 3600e3, wallMs: 3600e3, sessions: ['k1', 'k2'] }],
    sessions: [
      { key: 'k1', harness: 'claude', cwd: '/p/web', project: 'web', name: 'One', first: t0, last: t0 + 1800e3, activeMs: 1800e3, outcome: 'asked', question: 'Which port?', turns: [{ t: t0, prompt: 'go', reply: 'Which port?' }] },
      { key: 'k2', harness: 'claude', cwd: '/p/web', project: 'web', name: 'Two', first: t0, last: t0 + 1800e3, activeMs: 1800e3, outcome: 'finished', liveId: 'live2', turns: [{ t: t0, prompt: 'go', reply: 'done' }] },
    ],
  };
  const body = el(); const sum = el();
  renderDay(body, sum, day, null, t0 + 3600e3);
  assert.match(body.innerHTML, /<span class="oc"[^>]*title="Which port\?">asked you<\/span>/);
  assert.match(body.innerHTML, /<span class="live-tag">running<\/span>/);
  assert.doesNotMatch(body.innerHTML, />finished</);
});

test('the filter narrows on what a row shows', () => {
  const list = [
    { id: 'sleep:a', title: 'Fix login', project: 'web', model: 'claude-opus-4', lastPrompt: 'the login bug' },
    { id: 'sleep:b', title: null, name: 'api', project: 'api', model: 'gpt', lastPrompt: 'ship it' },
  ];
  assert.deepEqual(filterRows(list, '').map((r) => r.id), ['sleep:a', 'sleep:b']);
  assert.deepEqual(filterRows(list, '  LOGIN ').map((r) => r.id), ['sleep:a']);
  assert.deepEqual(filterRows(list, 'gpt').map((r) => r.id), ['sleep:b']);
  assert.deepEqual(filterRows(list, 'nothing'), []);
  // and what it leaves is still cut into sections, in the same order
  const s = historySections(filterRows(list, 'login'), 'project');
  assert.deepEqual(s.map((x) => `${x.name}:${x.rows.length}`), ['web:1']);
});

test("a row's last-prompt line: one line, cut, under the activity; expanded, the last three with their times (§10.5)", async () => {
  const { setLastThree } = await import('../public/panel.js');
  const now = Date.now();
  const a = agent('a', { lastPrompt: 'fix the\nbuild <now>' });
  const html = rowHtml(a, { now });
  assert.match(html, /<div class="r-lp" data-lp="claude:a"[^>]*><span class="lp-one">fix the build &lt;now&gt;<\/span><\/div>/);
  assert.ok(html.indexOf('class="r2"') < html.indexOf('class="r-lp"'), 'under the activity line');
  assert.doesNotMatch(rowHtml(agent('b'), { now }), /r-lp/, 'nothing said: no line');
  setLastThree('claude:a', [{ t: now, text: 'three' }, { t: now - 1, text: 'two' }, { t: now - 2, text: 'one' }]);
  const open = rowHtml(a, { now });
  assert.match(open, /class="r-lp open"/);
  assert.deepEqual([...open.matchAll(/<span class="lp-txt">([^<]*)<\/span>/g)].map((m) => m[1]), ['three', 'two', 'one']);
  setLastThree('claude:a', null);
  assert.doesNotMatch(rowHtml(a, { now }), /open/);
});
