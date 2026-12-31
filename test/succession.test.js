// A chat's sessions under one process (a /clear): the succession record, the last prompt carried over to the new
// session, and the site's building going with it.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// A scratch home and state dir, set before lib/state.js (and the harnesses it reads) is loaded.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-succession-'));
process.env.HOME = path.join(tmp, 'home');
process.env.XDG_STATE_HOME = path.join(tmp, 'state');
process.env.XDG_DATA_HOME = path.join(tmp, 'data');
fs.mkdirSync(process.env.HOME, { recursive: true });
const { Memory } = await import('../lib/state.js');
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

const T = Date.parse('2026-11-12T12:00:00Z');
const DAY = 86400e3;
const agent = (sessionId, over = {}) => ({ harness: 'claude', sessionId, cwd: '/work/web', project: 'web', state: 'idle', activity: '', lastPrompt: 'fix the login bug', ...over });
const site = (lot = '/work/web', at = [3, 4]) => ({ lot, at });

/** A memory with nothing saved before it, so no test reads what another wrote. */
const memory = () => {
  fs.rmSync(path.join(tmp, 'state'), { recursive: true, force: true });
  return new Memory();
};

/** A transcript on disk for a session that has been asked something. */
function transcript(sessionId, text = 'an older question') {
  const dir = path.join(process.env.HOME, '.claude/projects/-work-web');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, `${sessionId}.jsonl`), `${JSON.stringify({ cwd: '/work/web', timestamp: new Date(T).toISOString(), type: 'user', message: { role: 'user', content: text } })}\n`);
}

test('succession: a /clear records old key → new key, carries the last prompt, and the site goes along', () => {
  const m = memory();
  m.observe([agent('s1')], T);
  m.mergeTowns({ sites: { 'claude:s1': site() } });

  assert.equal(m.succeed('claude:s1', 'claude:s2', T + 1000), true);
  assert.deepEqual(m.successionView(), { 'claude:s1': 'claude:s2' });
  assert.equal(m.lastPromptOf('claude:s2'), 'fix the login bug', 'the row keeps the chat\'s last prompt until it says something');
  assert.deepEqual(m.towns.sites, { 'claude:s2': { lot: '/work/web', at: [3, 4] } }, 'the building stays where it was put');

  m.ownPrompt('claude:s2'); // (it has said something itself)
  assert.equal(m.lastPromptOf('claude:s2'), null);

  m.save(T + 2000, true);
  const back = new Memory(); // (read back from the file just saved)
  assert.deepEqual(back.successionView(), { 'claude:s1': 'claude:s2' });
  assert.deepEqual(back.towns.sites, { 'claude:s2': { lot: '/work/web', at: [3, 4] } });
});

test('succession: the park\'s ride, where it was put, goes along too; one the new key has of its own stays', () => {
  const m = memory();
  m.observe([agent('s1')], T);
  m.mergeTowns({ rides: { 'claude:s1': [40, 41] } });
  assert.equal(m.succeed('claude:s1', 'claude:s2', T + 1000), true);
  assert.deepEqual(m.towns.rides, { 'claude:s2': [40, 41] }, 'the ride stays where it was dragged');
  m.mergeTowns({ rides: { 'claude:s3': [10, 10], 'claude:s4': [20, 20] } });
  assert.equal(m.followSite('claude:s3', 'claude:s4'), false);
  assert.deepEqual(m.towns.rides['claude:s4'], [20, 20]);
});

test('succession: where its mote was put (Matter) goes along too, and outlives a reload', () => {
  const m = memory();
  m.observe([agent('s1')], T);
  m.mergeTowns({ motes: { 'claude:s1': '/work/api' } });
  assert.equal(m.succeed('claude:s1', 'claude:s2', T + 1000), true);
  assert.deepEqual(m.towns.motes, { 'claude:s2': '/work/api' }, 'the mote stays in the lot it was dragged into');
  m.save(T + 2000, true);
  assert.deepEqual(new Memory().towns.motes, { 'claude:s2': '/work/api' });
});

test('succession: chained through repeated clears; a chat that has said nothing carries nothing', () => {
  const m = memory();
  m.observe([agent('s1', { lastPrompt: null })], T);
  assert.equal(m.succeed('claude:s1', 'claude:s2', T + 1000), true);
  assert.equal(m.succeed('claude:s2', 'claude:s3', T + 2000), true);
  assert.deepEqual(m.successionView(), { 'claude:s1': 'claude:s2', 'claude:s2': 'claude:s3' });
  assert.equal(m.lastPromptOf('claude:s3'), null);
});

test('succession: only when the new key is fresh — a /resume onto an older session is not spliced', () => {
  const m = memory();
  m.observe([agent('s1')], T);
  transcript('older');

  assert.equal(m.succeed('claude:s1', 'claude:older', T + 1000), false, 'it has a transcript of its own');
  assert.equal(m.succeed('claude:s1', 'claude:s1', T + 1000), false, 'the same key is no change');
  m.rename('claude:named', 'billing', T);
  assert.equal(m.succeed('claude:s1', 'claude:named', T + 1000), false, 'a session malkuth already knows');
  m.mergeTowns({ sites: { 'claude:sited': site() } });
  assert.equal(m.succeed('claude:s1', 'claude:sited', T + 1000), false, 'one with a building of its own');
  assert.deepEqual(m.successionView(), {});
  assert.equal(m.lastPromptOf('claude:older'), null);
});

test('succession: kept as long as a name is (60 days after the old session was last seen)', () => {
  const m = memory();
  m.observe([agent('s1', { lastPrompt: null })], T); // (never worked: nothing is rested for it)
  m.succeed('claude:s1', 'claude:s2', T + 1000);
  m.observe([], T + 59 * DAY);
  assert.deepEqual(m.successionView(), { 'claude:s1': 'claude:s2' });
  m.observe([], T + 61 * DAY);
  assert.deepEqual(m.successionView(), {}, 'the old session is gone from memory, and so is the record');
});

test('succession: a site follows the chat to its new key, unless the new key has a building of its own', () => {
  const m = memory();
  m.mergeTowns({ sites: { 'claude:s1': site('/work/web', [3, 4]), 'claude:s2': site('/work/web', [9, 9]), 'claude:s3': site('/work/api', [1, 1]) } });

  assert.equal(m.followSite('claude:s1', 'claude:s2'), false, 'it has its own site');
  assert.equal(m.followSite('claude:s1', 'claude:s1'), false);
  assert.equal(m.followSite('claude:nowhere', 'claude:s4'), false, 'there was no site to move');
  assert.equal(m.followSite('claude:s3', 'claude:s4'), true);
  assert.deepEqual(m.towns.sites, { 'claude:s1': site('/work/web', [3, 4]), 'claude:s2': site('/work/web', [9, 9]), 'claude:s4': site('/work/api', [1, 1]) });

  // the name's follow takes the site too, whether or not the new key is fresh
  m.follow('claude:s1', 'claude:s5', T);
  assert.deepEqual(Object.keys(m.towns.sites).sort(), ['claude:s2', 'claude:s4', 'claude:s5']);
});
