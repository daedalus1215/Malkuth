import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stripReminders } from '../lib/util.js';

test('stripReminders drops reminders and unwraps pasted blocks', () => {
  const raw = '<pasted_content id="8cf3">\nfirst\n\nsecond\n</pasted_content id="8cf3"><system-reminder>x</system-reminder>';
  assert.equal(stripReminders(raw), 'first\n\nsecond');
  assert.equal(stripReminders('plain'), 'plain');
});
