import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Orders, SETTLE_MS } from '../lib/orders.js';

const fresh = () => new Orders(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-orders-')), 'orders.json'));
const idle = (now) => ({ key: 'k', control: true, state: 'idle', stateSince: now - SETTLE_MS - 1 });

test('orders: an order being sent can not be claimed again', () => {
  const o = fresh();
  const a = o.add('k', 'hello');
  assert.equal(o.claim(a.id), true);
  assert.equal(o.claim(a.id), false); // a second "now" click, or the queue
  o.release(a.id);
  assert.equal(o.claim(a.id), true);
});

test('orders: the queue waits while its next order is on its way', () => {
  const o = fresh();
  const now = Date.now();
  const a = o.add('k', 'hello');
  assert.equal(o.readiness(idle(now), now).ready, true);
  o.claim(a.id);
  assert.equal(o.readiness(idle(now), now).ready, false);
  o.release(a.id);
  assert.equal(o.readiness(idle(now), now).ready, true);
});

test('orders §7.3: a Form, permission or Menu up blocks "now" honestly', () => {
  const o = fresh();
  const now = Date.now();
  o.add('k', 'hello');
  const base = idle(now);
  for (const [extra, why] of [
    [{ form: { id: 'f' } }, 'Paused: answer its question first'],
    [{ permission: { id: 'p' } }, 'Paused: allow or reject its permission first'],
    [{ menu: { options: [] } }, 'Paused: answer its menu first'],
    [{ state: 'blocked' }, 'Waiting: it needs your answer first'],
  ]) {
    const r = o.readiness({ ...base, ...extra }, now);
    assert.equal(r.ready, false);
    assert.equal(r.why, why);
    assert.equal(r.nowBlocked, why, 'the "now" button disables with this reason');
    assert.ok(!r.why.includes('send the next order now'), 'readiness stops promising "send now"');
  }
  // a Form beats a trailing question: no "or send the next order now" promise
  const withForm = o.readiness({ ...base, form: { id: 'f' }, question: 'Which one?' }, now);
  assert.equal(withForm.nowBlocked, 'Paused: answer its question first');
  // busy / errored / idle-with-a-question: "now" stays the override it always was
  assert.equal(o.readiness({ ...base, state: 'tool' }, now).nowBlocked, null);
  assert.equal(o.readiness({ ...base, state: 'error' }, now).nowBlocked, null);
  assert.match(o.readiness({ ...base, question: 'Which one?' }, now).why, /send the next order now/);
  assert.equal(o.readiness({ ...base, question: 'Which one?' }, now).nowBlocked, null);
  assert.equal(o.readiness(base, now).nowBlocked, null);
});

test('orders: shift takes the sent order off even after it was moved down', () => {
  const o = fresh();
  const a = o.add('k', 'first');
  const b = o.add('k', 'second');
  o.move('k', a.id, 1); // moved while it was being sent
  o.shift('k', a.id);
  assert.deepEqual(o.list('k').map((x) => x.id), [b.id]);
});
