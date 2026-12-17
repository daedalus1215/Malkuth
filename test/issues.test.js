// The issue source (#72): a GitHub issue, found through `gh` in a chat's folder, as a saved prompt's raw text.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRef, ghReason, issueName, issueText, sortIssues, makeIssues } from '../lib/issues.js';

test('parseRef: a number, #n, or an issue URL (any repo); anything else is a search', () => {
  assert.deepEqual(parseRef('72'), { n: 72 });
  assert.deepEqual(parseRef(' #72 '), { n: 72 });
  assert.deepEqual(parseRef('https://github.com/acme/rocket/issues/9#issuecomment-1'), { n: 9, repo: 'acme/rocket' });
  assert.deepEqual(parseRef('github.com/acme/rocket/issues/9'), { n: 9, repo: 'acme/rocket' });
  assert.equal(parseRef('https://github.com/acme/rocket/pull/9'), null); // a PR is no issue
  assert.equal(parseRef('fix #72 soon'), null);
  assert.equal(parseRef(''), null);
});

test('ghReason: why the button is greyed, from what gh said', () => {
  assert.equal(ghReason({ code: 'ENOENT' }), "gh isn't installed here");
  assert.equal(ghReason({ exit: 4, err: 'To get started with GitHub CLI, please run:  gh auth login' }), "gh isn't signed in: run gh auth login");
  assert.equal(ghReason({ exit: 1, err: 'no git remotes found' }), 'This folder has no GitHub remote');
  assert.equal(ghReason({ exit: 1, err: 'none of the git remotes configured for this repository point to a known GitHub host.' }), 'This folder has no GitHub remote');
  assert.equal(ghReason({ exit: 1, err: 'failed to run git: fatal: not a git repository (or any parent up to mount point /)' }), "This folder isn't a git repository");
  assert.equal(ghReason({ exit: 1, err: 'HTTP 502: Bad gateway\nmore' }), 'gh: HTTP 502: Bad gateway');
});

test('issueName: #n and the title, within a name\'s 80 characters', () => {
  assert.equal(issueName({ number: 72, title: 'The issue source' }), '#72 The issue source');
  const long = issueName({ number: 1, title: 'x'.repeat(200) });
  assert.equal(long.length, 80);
  assert.ok(long.endsWith('…'));
});

const issue = (over = {}) => ({
  number: 72, title: 'The issue source', state: 'OPEN', url: 'https://github.com/acme/rocket/issues/72',
  body: 'Search the repo\nvia gh.',
  comments: [
    { author: { login: 'ann' }, createdAt: '2026-12-16T10:00:00Z', body: 'First.' },
    { author: { login: 'bo' }, createdAt: '2026-12-17T11:00:00Z', body: 'Second.' },
  ],
  ...over,
});

test('issueText: title, link and state, the body raw, then every comment oldest first', () => {
  assert.equal(issueText(issue()), [
    '# The issue source (#72)',
    'https://github.com/acme/rocket/issues/72 · open',
    '',
    'Search the repo\nvia gh.',
    '',
    '## Comments',
    '',
    '**ann**, 2026-12-16:',
    'First.',
    '',
    '**bo**, 2026-12-17:',
    'Second.',
  ].join('\n'));
  assert.equal(issueText(issue({ comments: [], body: '', state: 'CLOSED' })),
    '# The issue source (#72)\nhttps://github.com/acme/rocket/issues/72 · closed\n\n(no description)');
});

test('issueText: over the limit, the oldest comments go first, with a note saying how many', () => {
  const comments = Array.from({ length: 5 }, (_, i) => ({ author: { login: `u${i}` }, createdAt: `2026-12-1${i}T00:00:00Z`, body: String(i).repeat(100) }));
  const t = issueText(issue({ comments }), 600);
  assert.ok(t.length <= 600, `${t.length}`);
  assert.ok(!t.includes('0'.repeat(100)));
  assert.ok(t.includes('4'.repeat(100)));
  assert.match(t, /\(\d earlier comments? left out: too long to keep\)/);
  // and a body too long by itself is cut
  const big = issueText(issue({ comments: [], body: 'y'.repeat(2000) }), 500);
  assert.ok(big.length <= 500);
  assert.ok(big.endsWith('… (cut: too long to keep)'));
});

test('sortIssues: open first, each kept in the order gh gave (newest updated first)', () => {
  const got = sortIssues([
    { number: 1, title: 'a', state: 'CLOSED', updatedAt: '3' },
    { number: 2, title: 'b', state: 'OPEN', updatedAt: '2' },
    { number: 3, title: 'c', state: 'CLOSED', updatedAt: '1' },
    { number: 4, title: 'd', state: 'OPEN', updatedAt: '0' },
  ]);
  assert.deepEqual(got.map((x) => x.n), [2, 4, 1, 3]);
  assert.deepEqual(got[0], { n: 2, title: 'b', state: 'open', updated: '2' });
});

/** A fake gh: answers by the first args, recording each call. */
function fakeGh(answers) {
  const calls = [];
  const run = async (args, cwd) => {
    calls.push({ args, cwd });
    const key = args.slice(0, 2).join(' ');
    const a = answers[key];
    if (!a) return { ok: false, exit: 1, err: `unexpected: ${args.join(' ')}` };
    return typeof a === 'function' ? a(args) : a;
  };
  return { run, calls };
}

test('check: the repo of the folder, or the reason', async () => {
  const { run, calls } = fakeGh({ 'repo view': { ok: true, out: '{"nameWithOwner":"acme/rocket"}' } });
  assert.deepEqual(await makeIssues(run).check('/src/rocket'), { ok: true, repo: 'acme/rocket' });
  assert.equal(calls[0].cwd, '/src/rocket');
  const bad = fakeGh({ 'repo view': { ok: false, exit: 1, err: 'no git remotes found' } });
  assert.deepEqual(await makeIssues(bad.run).check('/x'), { ok: false, reason: 'This folder has no GitHub remote' });
});

test('search: issues of all states, open first; empty lists recently updated open ones; a #n or URL lists that one', async () => {
  const { run, calls } = fakeGh({
    'repo view': { ok: true, out: '{"nameWithOwner":"acme/rocket"}' },
    'issue list': { ok: true, out: JSON.stringify([{ number: 5, title: 'old', state: 'CLOSED', updatedAt: 'b' }, { number: 6, title: 'new', state: 'OPEN', updatedAt: 'a' }]) },
    'issue view': (args) => ({ ok: true, out: JSON.stringify({ number: Number(args[2]), title: 'that one', state: 'OPEN', updatedAt: 'c' }) }),
  });
  const is = makeIssues(run);
  const got = await is.search('/src/rocket', 'gh login');
  assert.deepEqual(got.issues.map((x) => x.n), [6, 5]);
  assert.equal(got.repo, 'acme/rocket');
  const list = calls.find((c) => c.args[1] === 'list').args;
  assert.ok(list.includes('--state') && list[list.indexOf('--state') + 1] === 'all');
  assert.equal(list[list.indexOf('--search') + 1], 'gh login sort:updated-desc');
  assert.equal(list[list.indexOf('--limit') + 1], '20');
  assert.equal(list[list.indexOf('-R') + 1], 'acme/rocket');

  calls.length = 0;
  await is.search('/src/rocket', '  ');
  const empty = calls.find((c) => c.args[1] === 'list').args;
  assert.equal(empty[empty.indexOf('--state') + 1], 'open');
  assert.equal(empty[empty.indexOf('--search') + 1], 'sort:updated-desc');

  const one = await is.search('/src/rocket', 'https://github.com/other/thing/issues/3');
  assert.deepEqual(one.issues, [{ n: 3, title: 'that one', state: 'open', updated: 'c', repo: 'other/thing' }]);
  const view = calls.at(-1).args;
  assert.equal(view[view.indexOf('-R') + 1], 'other/thing');
});

test('search: a #n that is no issue, or gh failing, says so', async () => {
  const { run } = fakeGh({
    'repo view': { ok: true, out: '{"nameWithOwner":"acme/rocket"}' },
    'issue view': { ok: false, exit: 1, err: 'GraphQL: Could not resolve to an issue or pull request with the number of 999.' },
  });
  assert.deepEqual(await makeIssues(run).search('/x', '#999'), { ok: true, repo: 'acme/rocket', issues: [] });
  const down = fakeGh({ 'repo view': { ok: false, exit: 4, err: 'gh auth login' } });
  assert.deepEqual(await makeIssues(down.run).search('/x', 'a'), { ok: false, reason: "gh isn't signed in: run gh auth login" });
});

test('fetch: the issue as a saved prompt\'s name and raw text, in its own repo', async () => {
  const { run, calls } = fakeGh({
    'repo view': { ok: true, out: '{"nameWithOwner":"acme/rocket"}' },
    'issue view': { ok: true, out: JSON.stringify(issue()) },
  });
  const got = await makeIssues(run).fetch('/src/rocket', { n: 72 });
  assert.equal(got.ok, true);
  assert.equal(got.name, '#72 The issue source');
  assert.equal(got.url, 'https://github.com/acme/rocket/issues/72');
  assert.ok(got.text.startsWith('# The issue source (#72)\n'));
  const v = calls.at(-1).args;
  assert.deepEqual(v.slice(0, 3), ['issue', 'view', '72']);
  assert.equal(v[v.indexOf('-R') + 1], 'acme/rocket');
  await makeIssues(run).fetch('/src/rocket', { n: 1, repo: 'other/thing' });
  const w = calls.at(-1).args;
  assert.equal(w[w.indexOf('-R') + 1], 'other/thing');
  assert.equal((await makeIssues(run).fetch('/x', { n: 'x' })).ok, false);
});
