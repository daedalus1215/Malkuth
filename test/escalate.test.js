import { test } from 'node:test';
import assert from 'node:assert/strict';
import { escalationSteps, dueEscalations } from '../public/app/escalate.js';
import { recordAlert, alertIds, readAlerts, ALERTS_MAX } from '../public/app/alertlog.js';

const MIN = 60e3;
const at0 = 1_000_000;

test('escalationSteps §10: needs-you repeats +5/+15/+60, stuck/conflict once at +15, done/error never', () => {
  assert.deepEqual(escalationSteps('blocked'), [5 * MIN, 15 * MIN, 60 * MIN]);
  assert.deepEqual(escalationSteps('stuck'), [15 * MIN]);
  assert.deepEqual(escalationSteps('conflict'), [15 * MIN]);
  assert.deepEqual(escalationSteps('done'), []);
  assert.deepEqual(escalationSteps('error'), []);
  assert.deepEqual(escalationSteps('start'), []);
  assert.deepEqual(escalationSteps(null), []);
});

test('dueEscalations: steps come due on their offsets and stay counted (§10)', () => {
  const ep = { kind: 'blocked', at: at0 };
  assert.equal(dueEscalations(ep, at0 + 4 * MIN), 0);
  assert.equal(dueEscalations(ep, at0 + 5 * MIN), 1);
  assert.equal(dueEscalations(ep, at0 + 14 * MIN), 1);
  assert.equal(dueEscalations(ep, at0 + 15 * MIN), 2);
  assert.equal(dueEscalations(ep, at0 + 59 * MIN), 2);
  assert.equal(dueEscalations(ep, at0 + 60 * MIN), 3);
  assert.equal(dueEscalations(ep, at0 + 600 * MIN), 3, 'then quiet forever: never more than the steps');
  assert.equal(dueEscalations({ kind: 'stuck', at: at0 }, at0 + 15 * MIN), 1);
  assert.equal(dueEscalations({ kind: 'done', at: at0 }, at0 + 600 * MIN), 0);
  assert.equal(dueEscalations(null, at0), 0);
});

test('recordAlert: newest last, deduped by agent, capped at the last 8 (§10)', () => {
  let alerts = [];
  for (let i = 0; i < 10; i++) alerts = recordAlert(alerts, { id: `a${i}`, kind: 'blocked', at: i });
  assert.equal(alerts.length, ALERTS_MAX);
  assert.deepEqual(alertIds(alerts), ['a2', 'a3', 'a4', 'a5', 'a6', 'a7', 'a8', 'a9']);
  alerts = recordAlert(alerts, { id: 'a5', kind: 'error', at: 99 });
  assert.equal(alerts.length, ALERTS_MAX, 'a repeat moves it, not duplicates it');
  assert.deepEqual(alerts.at(-1), { id: 'a5', kind: 'error', at: 99 });
});

test('readAlerts: persisted values normalize, legacy plain ids included (§10)', () => {
  assert.deepEqual(readAlerts(null), []);
  assert.deepEqual(readAlerts('nope'), []);
  assert.deepEqual(readAlerts([{ id: 'a', kind: 'done', at: 5 }, 'b', { nope: 1 }, null, { id: 7 }]), [
    { id: 'a', kind: 'done', at: 5 },
    { id: 'b', kind: 'blocked', at: 0 },
  ]);
  assert.deepEqual(alertIds(['x', { id: 'y' }, null]), ['x', 'y']);
});
