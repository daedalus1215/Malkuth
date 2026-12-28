import test from 'node:test';
import assert from 'node:assert/strict';
import { chatsOf, chatFor, promptRows, searchRows, daySections, lastPrompts, chainPrompts } from '../public/prompthistory.js';
import { PromptHistory } from '../public/history.js';

const T = (h, m = 0, day = 16) => new Date(2026, 11, day, h, m).getTime();
const sess = (key, turns, more = {}) => ({ key, name: more.name || key, project: more.project || 'malkuth', cwd: '/p/malkuth', turns, ...more });
const said = (t, prompt) => ({ t, prompt, reply: null });

test('a chat joins its sessions across /clear through the succession record, under its newest name', () => {
  const range = {
    succession: { a: 'b', b: 'c' },
    days: [
      { date: '2026-12-15', sessions: [sess('a', [said(T(9, 0, 15), 'first')], { name: 'Old name' })] },
      { date: '2026-12-16', sessions: [sess('b', [said(T(9), 'second')]), sess('c', [said(T(10), 'third')], { name: 'Wayfinder' })] },
    ],
  };
  const chats = chatsOf(range, []);
  assert.equal(chats.length, 1);
  assert.equal(chats[0].name, 'Wayfinder');
  assert.deepEqual(chats[0].prompts.map((p) => p.text), ['first', 'second', 'third']);
  assert.equal(chats[0].joined, 'clear');
  assert.equal(chatFor(chats, 'a'), chats[0], 'any of its keys finds it');
});

test('a group is one chat, in its hue; a session seen on two days is one session', () => {
  const range = {
    succession: {},
    days: [
      { date: '2026-12-15', sessions: [sess('x', [said(T(9, 0, 15), 'x1')])] },
      { date: '2026-12-16', sessions: [sess('x', [said(T(8), 'x2')]), sess('y', [said(T(9), 'y1')]), sess('z', [said(T(11), 'z1')])] },
    ],
  };
  const chats = chatsOf(range, [{ id: 'g1', name: 'Review', hue: 120, members: ['x', 'y'] }]);
  assert.equal(chats.length, 2);
  assert.equal(chats[0].name, 'z', 'newest prompt first');
  const g = chatFor(chats, 'y');
  assert.equal(g.hue, 120);
  assert.equal(g.joined, 'group');
  assert.deepEqual(g.prompts.map((p) => p.text), ['x1', 'x2', 'y1']);
});

test('shell lines are not prompts; repeats stay, each with its time', () => {
  const range = { succession: {}, days: [{ date: '2026-12-16', sessions: [sess('k', [said(T(9), 'go'), said(T(10), '!ls'), said(T(11), 'go'), { t: T(12), prompt: null }])] }] };
  assert.deepEqual(chatsOf(range, [])[0].prompts.map((p) => [p.t, p.text]), [[T(9), 'go'], [T(11), 'go']]);
});

test('rows: this chat or all chats, newest first, searching text and (all chats) the chat name, the newest 200 with the total', () => {
  const many = Array.from({ length: 250 }, (_, i) => said(T(0, 0, 1) + i * 60e3, `p${i}`));
  const range = { succession: {}, days: [{ date: '2026-12-16', sessions: [sess('a', many, { name: 'Alpha' }), sess('b', [said(T(12), 'Fix the build')], { name: 'Wayfinder' })] }] };
  const chats = chatsOf(range, []);
  const mine = promptRows(chats, { scope: 'chat', key: 'a' });
  assert.equal(mine.rows.length, 200);
  assert.equal(mine.total, 250);
  assert.equal(mine.rows[0].text, 'p249');
  const all = promptRows(chats, { scope: 'all', key: 'a' });
  assert.equal(all.rows[0].text, 'Fix the build');
  assert.equal(all.rows[0].chat.name, 'Wayfinder');
  assert.deepEqual(promptRows(chats, { scope: 'all', q: 'wayFINDER' }).rows.map((r) => r.text), ['Fix the build'], 'the chat name matches in all chats');
  assert.equal(promptRows(chats, { scope: 'chat', key: 'a', q: 'wayfinder' }).total, 0, 'but not in this chat');
  assert.equal(promptRows(chats, { scope: 'chat', key: 'nobody' }).total, 0);
});

test('searchRows §9: prompts and replies merged behind You/Agents/Both, newest first', () => {
  const range = {
    succession: {},
    days: [{
      date: '2026-12-16', sessions: [
        sess('a', [
          { t: T(9), prompt: 'fix the build', reply: 'The build was broken by a stale cache' },
          { t: T(10), prompt: '!ls', reply: 'shell output about the build cache' },
          { t: T(11), prompt: null, reply: 'continuing reply, no prompt this day' },
        ], { name: 'Alpha' }),
        sess('b', [{ t: T(12), prompt: 'another thing', reply: 'agent answer about cats' }], { name: 'Wayfinder' }),
      ],
    }],
  };
  const chats = chatsOf(range, []);
  // turns are retained with their session key and reply; a shell line is no prompt but its reply still counts
  const alpha = chats.find((c) => c.name === 'Alpha');
  assert.deepEqual(alpha.turns.map((t) => [t.prompt, t.reply]), [
    ['fix the build', 'The build was broken by a stale cache'],
    [null, 'shell output about the build cache'],
    [null, 'continuing reply, no prompt this day'],
  ]);
  assert.equal(alpha.sessions[0].key, 'a');
  const both = searchRows(chats, { scope: 'all', q: 'build' });
  assert.deepEqual(both.rows.map((r) => [r.kind, r.text]), [
    ['agent', 'shell output about the build cache'],
    ['you', 'fix the build'], // same turn time as its reply; the prompt sorts first (stable)
    ['agent', 'The build was broken by a stale cache'],
  ]);
  assert.equal(both.rows[0].key, 'a', 'an agent row carries the session it jumps from');
  assert.deepEqual(searchRows(chats, { scope: 'all', q: 'build', filter: 'you' }).rows.map((r) => r.kind), ['you']);
  assert.deepEqual(searchRows(chats, { scope: 'all', q: 'build', filter: 'agents' }).rows.map((r) => r.kind), ['agent', 'agent']);
  // this chat only, and the chat name matching in all chats as prompts do
  assert.equal(searchRows(chats, { scope: 'chat', key: 'b', q: 'build' }).total, 0);
  assert.ok(searchRows(chats, { scope: 'all', q: 'wayfinder' }).total >= 1);
  // an unsearched listing is the merged feed, newest first, capped like the prompts
  const all = searchRows(chats, { scope: 'all' });
  assert.equal(all.rows[0].text, 'another thing');
  assert.equal(searchRows(chats, { scope: 'all', filter: 'you' }).total, promptRows(chats, { scope: 'all' }).total);
});

test('day sections: Today, Yesterday, then the weekday and date', () => {
  const now = T(18);
  const rows = [{ t: T(9) }, { t: T(8) }, { t: T(20, 0, 15) }, { t: T(9, 0, 10) }];
  const s = daySections(rows, now);
  assert.deepEqual(s.map((x) => [x.label.split(',')[0].split(' ')[0], x.rows.length]).slice(0, 2), [['Today', 2], ['Yesterday', 1]]);
  assert.equal(s.length, 3);
  assert.match(s[2].label, /10/);
});

test('last three, newest first; the chain for ↑, oldest first and cut to the newest 200', () => {
  const turns = Array.from({ length: 205 }, (_, i) => said(T(0) + i * 1000, `q${i}`));
  const chat = chatsOf({ succession: {}, days: [{ date: '2026-12-16', sessions: [sess('a', turns)] }] }, [])[0];
  assert.deepEqual(lastPrompts(chat).map((p) => p.text), ['q204', 'q203', 'q202']);
  const chain = chainPrompts(chat);
  assert.equal(chain.length, 200);
  assert.equal(chain[0], 'q5');
  assert.equal(chain.at(-1), 'q204');
  assert.deepEqual(lastPrompts(null), []);
});

test('a picked prompt is the newest said; ↑ steps back from it and ↓ past it brings back what it replaced', () => {
  const h = new PromptHistory();
  for (const s of ['one', 'two']) h.add(s);
  h.picked('one', 'my draft');
  assert.equal(h.showing('one'), true);
  assert.equal(h.back('one'), 'two');
  assert.equal(h.forward(), 'one');
  assert.equal(h.forward(), 'my draft');
});

test('seed puts the chain behind what the feed already said', () => {
  const h = new PromptHistory();
  h.add('from the feed');
  h.seed(['older', 'from the feed', 'old']);
  assert.deepEqual(h.list, ['older', 'old', 'from the feed']);
  assert.equal(h.back(''), 'from the feed');
});

test("the shortcut sheet's selected-agent rows name ↑, the popover's caret and Ctrl+↑, and the chat menu's keys (§11.1)", async () => {
  const { keySections } = await import('../public/keys.js');
  const sel = keySections().find((s) => s.title === 'The selected agent').rows.map(([a, b]) => `${a} | ${b}`);
  assert.ok(sel.some((r) => r.includes('<kbd>↑</kbd> |') && r.includes('one at a time') && r.includes('↓ back to your draft')));
  assert.ok(sel.some((r) => r.includes('⌃') && r.includes('<kbd>Ctrl</kbd> <kbd>↑</kbd>') && r.includes('this chat or all chats')));
  assert.ok(sel.some((r) => r.includes('Shift') && r.includes('F10') && r.includes('Menu') && r.includes('its chat menu')));
});
