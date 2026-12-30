import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ECHO_GRACE_MS, truncFeedText, echoMatchKey, echoMatchesEvent } from '../public/app/feed-echo.js';

test('echoMatchKey truncates like the feed (4000-char prefix, ellipsis when cut)', () => {
  assert.equal(echoMatchKey('hello'), 'hello');
  assert.equal(echoMatchKey(''), '');
  assert.equal(echoMatchKey(null), '');
  const long = 'x'.repeat(5000);
  const key = echoMatchKey(long);
  assert.equal(key.length, 4000);
  assert.equal(key.slice(0, 3999), 'x'.repeat(3999));
  assert.equal(key.slice(-1), '…');
});

test('echoMatchesEvent matches on full text and 4000-char prefix', () => {
  assert.equal(echoMatchesEvent(echoMatchKey('hi'), 'hi'), true);
  assert.equal(echoMatchesEvent(echoMatchKey('hi'), 'hi there'), false);
  assert.equal(echoMatchesEvent(echoMatchKey(''), 'hi'), false);

  const long = 'a'.repeat(4500);
  // event text as stored by the feed (truncated)
  const eventText = truncFeedText(long);
  assert.equal(echoMatchesEvent(echoMatchKey(long), eventText), true);
  // different within the 4000-char prefix => no match
  const other = 'a'.repeat(3998) + 'b' + 'a'.repeat(100);
  assert.equal(echoMatchesEvent(echoMatchKey(long), truncFeedText(other)), false);
});

test('ECHO_GRACE_MS is a 5s grace window', () => {
  assert.equal(ECHO_GRACE_MS, 5000);
});

test('a paste wrapped in <pasted_content> still matches its echo', async () => {
  const { unwrapPasted } = await import('../public/app/feed-echo.js');
  const sent = 'line one\n\nline two';
  const wrapped = `<pasted_content id="8cf3">\n${sent}\n</pasted_content id="8cf3">`;
  assert.equal(unwrapPasted(wrapped), sent);
  assert.equal(echoMatchesEvent(echoMatchKey(sent), wrapped), true);
  assert.equal(echoMatchesEvent(echoMatchKey(`intro\n${sent}`), `intro\n${wrapped}`), true);
});
