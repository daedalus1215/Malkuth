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

test('orders: shift takes the sent order off even after it was moved down', () => {
  const o = fresh();
  const a = o.add('k', 'first');
  const b = o.add('k', 'second');
  o.move('k', a.id, 1); // moved while it was being sent
  o.shift('k', a.id);
  assert.deepEqual(o.list('k').map((x) => x.id), [b.id]);
});
