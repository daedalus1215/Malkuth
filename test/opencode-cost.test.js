// opencode cost: pricing tokens from its cached model catalog when opencode records no cost (opencode-go, free),
// and using its recorded cost when it does.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { gzipSync } from 'node:zlib';

// A scratch home and data dir, set before lib/ reads them at import.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-opencode-cost-'));
process.env.HOME = path.join(tmp, 'home');
process.env.XDG_DATA_HOME = path.join(tmp, 'data');
process.env.XDG_STATE_HOME = path.join(tmp, 'state');
fs.mkdirSync(path.join(tmp, 'data', 'opencode'), { recursive: true });
fs.mkdirSync(process.env.HOME, { recursive: true });

const dbFile = path.join(tmp, 'data', 'opencode', 'opencode.db');
const { DatabaseSync } = await import('node:sqlite');
const db = new DatabaseSync(dbFile);
db.exec(`
  CREATE TABLE kv (key text PRIMARY KEY, value text);
  CREATE TABLE session_v2 (
    id text PRIMARY KEY, parent_id text, directory text, title text, model text, agent text,
    cost real DEFAULT 0 NOT NULL, tokens_input integer DEFAULT 0 NOT NULL, tokens_output integer DEFAULT 0 NOT NULL,
    tokens_reasoning integer DEFAULT 0 NOT NULL, tokens_cache_read integer DEFAULT 0 NOT NULL,
    tokens_cache_write integer DEFAULT 0 NOT NULL, time_created integer NOT NULL, time_updated integer NOT NULL,
    time_busy integer, time_idle integer, idle_outcome text, time_archived integer
  );
  CREATE TABLE session_message (
    id text PRIMARY KEY, session_id text NOT NULL, type text NOT NULL, seq integer NOT NULL,
    time_created integer NOT NULL, time_updated integer NOT NULL, data text NOT NULL
  );
  CREATE TABLE session_part (
    message_id text NOT NULL, session_id text NOT NULL, ordinal integer NOT NULL,
    time_updated integer NOT NULL, data text NOT NULL
  );
`);

const providers = [
  { info: { id: 'opencode-go' }, models: [
    { id: 'm1', cost: [{ input: 1, output: 2, cache: { read: 0.1, write: 0.5 } }] },
    { id: 'free', cost: [{ input: 0, output: 0, cache: { read: 0, write: 0 } }] },
  ] },
  { info: { id: 'metered' }, models: [
    { id: 'paid', cost: [{ input: 10, output: 20, cache: { read: 1, write: 5 } }] },
  ] },
];
const catalog = { updatedAt: 1, base: gzipSync(Buffer.from(JSON.stringify(providers))).toString('base64') };
db.prepare('insert into kv (key, value) values (?, ?)').run('models-dev:v11:catalog', JSON.stringify(catalog));

const T = 1_800_000_000_000;
const session = (id, directory, model, cost, over = {}) => db.prepare(`insert into session_v2
  (id, directory, title, model, agent, cost, tokens_input, tokens_output, tokens_reasoning, tokens_cache_read,
   tokens_cache_write, time_created, time_updated, idle_outcome)
  values (?, ?, ?, ?, 'build', ?, ?, ?, ?, ?, ?, ?, ?, 'succeeded')`).run(
  id, directory, id, JSON.stringify(model), cost,
  over.input || 0, over.output || 0, over.reasoning || 0, over.cacheRead || 0, over.cacheWrite || 0, T, T);
const message = (id, sid, model, tokens, cost = 0, seq = 1) => db.prepare(`insert into session_message
  (id, session_id, type, seq, time_created, time_updated, data) values (?, ?, 'assistant', ?, ?, ?, ?)`)
  .run(id, sid, seq, T, T, JSON.stringify({ model, tokens, cost, finish: 'stop', time: { created: T, completed: T } }));

session('ses_go', '/work/proj', { id: 'm1', providerID: 'opencode-go' }, 0,
  { input: 1000, output: 100, reasoning: 50, cacheRead: 2000, cacheWrite: 100 });
message('m_go', 'ses_go', { id: 'm1', providerID: 'opencode-go' },
  { input: 1000, output: 100, reasoning: 50, cache: { read: 2000, write: 100 } });
message('m_free', 'ses_go', { id: 'free', providerID: 'opencode-go' },
  { input: 1e6, output: 0, reasoning: 0, cache: { read: 0, write: 0 } }, 0, 2);

session('ses_paid', '/work/proj', { id: 'paid', providerID: 'metered' }, 0.5);
message('m_paid', 'ses_paid', { id: 'paid', providerID: 'metered' },
  { input: 1000, output: 100, reasoning: 0, cache: { read: 0, write: 0 } }, 0.5);

session('ses_free', '/work/other', { id: 'free', providerID: 'opencode-go' }, 0);
message('m_other', 'ses_free', { id: 'free', providerID: 'opencode-go' },
  { input: 1e6, output: 0, reasoning: 0, cache: { read: 0, write: 0 } });

session('ses_mixed', '/work/mixed', { id: 'paid', providerID: 'metered' }, 0.5,
  { input: 2000, output: 200, reasoning: 50, cacheRead: 2000, cacheWrite: 100 });
message('m_mixed_paid', 'ses_mixed', { id: 'paid', providerID: 'metered' },
  { input: 1000, output: 100, reasoning: 0, cache: { read: 0, write: 0 } }, 0.5, 1);
message('m_mixed_go', 'ses_mixed', { id: 'm1', providerID: 'opencode-go' },
  { input: 1000, output: 100, reasoning: 50, cache: { read: 2000, write: 100 } }, 0, 2);

session('ses_sub', '/work/proj/sub', { id: 'm1', providerID: 'opencode-go' }, 0, { input: 1e6 });
message('m_sub', 'ses_sub', { id: 'm1', providerID: 'opencode-go' },
  { input: 1e6, output: 0, reasoning: 0, cache: { read: 0, write: 0 } });

const opencode = await import('../lib/opencode.js');
test.after(() => { db.close(); fs.rmSync(tmp, { recursive: true, force: true }); });

const near = (a, b) => Math.abs(a - b) < 1e-9;

test('costOfTokens: input, output plus reasoning, cache read and write, per million; context tiers pick the larger rate', () => {
  const price = [{ input: 1, output: 2, cache: { read: 0.1, write: 0.5 } }];
  const got = opencode.costOfTokens(price, {
    input: 1e6, output: 5e5, reasoning: 25e4, cache: { read: 2e6, write: 1e5 },
  });
  assert.ok(Math.abs(got - (1 + 1.5 + 0.2 + 0.05)) < 1e-9);
  assert.equal(opencode.costOfTokens([], { input: 1e6 }), 0, 'no price: nothing');
  const tiered = [
    { input: 1, output: 2, cache: { read: 0.1, write: 0.5 } },
    { input: 2, output: 4, cache: { read: 0.2, write: 1 }, tier: { type: 'context', size: 200e3 } },
  ];
  assert.equal(opencode.costOfTokens(tiered, { input: 100e3, output: 0, cache: { read: 0, write: 0 } }), 0.1, 'under tier: base price');
  assert.equal(opencode.costOfTokens(tiered, { input: 300e3, output: 0, cache: { read: 0, write: 0 } }), 0.6, 'over tier: tier price');
});

test('sessionCost: a session opencode priced at $0 is priced from its tokens; free models add nothing', () => {
  const c = new DatabaseSync(dbFile, { readOnly: true });
  const go = opencode.sessionCost(c, 'ses_go', { cost: 0, tokens_input: 1000, tokens_output: 100, tokens_reasoning: 50, tokens_cache_read: 2000, tokens_cache_write: 100 });
  assert.equal(go.estimated, true);
  assert.ok(near(go.cost, (1000 * 1 + 150 * 2 + 2000 * 0.1 + 100 * 0.5) / 1e6));
  const free = opencode.sessionCost(c, 'ses_free', { cost: 0 });
  assert.equal(free.estimated, true);
  assert.equal(free.cost, 0);
  c.close();
});

test('sessionCost: a recorded cost wins over an estimate', () => {
  const c = new DatabaseSync(dbFile, { readOnly: true });
  const paid = opencode.sessionCost(c, 'ses_paid', { cost: 0.5 });
  assert.deepEqual(paid, { cost: 0.5, estimated: false });
  c.close();
});

test('sessionCost: a session that switches between metered and flat-rate models prices both', () => {
  const c = new DatabaseSync(dbFile, { readOnly: true });
  const mixed = opencode.sessionCost(c, 'ses_mixed', {
    cost: 0.5, tokens_input: 2000, tokens_output: 200, tokens_reasoning: 50, tokens_cache_read: 2000, tokens_cache_write: 100,
  });
  const go = (1000 * 1 + 150 * 2 + 2000 * 0.1 + 100 * 0.5) / 1e6;
  assert.equal(mixed.estimated, true);
  assert.ok(near(mixed.cost, 0.5 + go), `${mixed.cost} vs ${0.5 + go}`);
  c.close();
});

test('costsByDirectory: sums every session in a folder (recorded plus estimated), skips folders with no cost', () => {
  const costs = opencode.costsByDirectory();
  assert.deepEqual(Object.keys(costs).sort(), ['/work/mixed', '/work/proj', '/work/proj/sub']);
  const go = (1000 * 1 + 150 * 2 + 2000 * 0.1 + 100 * 0.5) / 1e6;
  assert.ok(Math.abs(costs['/work/proj'] - (go + 0.5)) < 1e-9, `${costs['/work/proj']} vs ${go + 0.5}`);
  assert.ok(Math.abs(costs['/work/mixed'] - (go + 0.5)) < 1e-9, `${costs['/work/mixed']} vs ${go + 0.5}`);
  assert.ok(Math.abs(costs['/work/proj/sub'] - 1) < 1e-9, `${costs['/work/proj/sub']} vs 1`);
});

test('costsByDirectory: maps folders to their lot before adding up', () => {
  const costs = opencode.costsByDirectory((d) => (d.startsWith('/work/proj') ? '/work/proj' : d));
  assert.deepEqual(Object.keys(costs).sort(), ['/work/mixed', '/work/proj']);
  const go = (1000 * 1 + 150 * 2 + 2000 * 0.1 + 100 * 0.5) / 1e6;
  assert.ok(Math.abs(costs['/work/proj'] - (go + 0.5 + 1)) < 1e-9, `${costs['/work/proj']} vs ${go + 1.5}`);
});

test('summary and snapshot carry cost and whether it is estimated', () => {
  const tr = opencode.openSession('ses_go');
  const sum = tr.summary();
  assert.equal(sum.costEstimated, true);
  assert.ok(near(sum.cost, (1000 * 1 + 150 * 2 + 2000 * 0.1 + 100 * 0.5) / 1e6));
  assert.equal(sum.tokensUsed, 1200);
  const snap = tr.snapshot(T + 1000);
  assert.equal(snap.costEstimated, true);
  assert.ok(near(snap.cost, sum.cost));
  const paid = opencode.openSession('ses_paid').summary();
  assert.equal(paid.cost, 0.5);
  assert.equal(paid.costEstimated, false);
});
