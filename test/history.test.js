import test from 'node:test';
import assert from 'node:assert/strict';
import { PromptHistory } from '../public/history.js';

test('↑ brings back the last prompt, then older ones, and stops at the oldest', () => {
  const h = new PromptHistory();
  assert.equal(h.back(''), null, 'nothing said yet');
  for (const s of ['fix the tests', 'continue', 'ship it']) h.add(s);
  assert.equal(h.back(''), 'ship it');
  assert.equal(h.showing('ship it'), true);
  assert.equal(h.back('ship it'), 'continue');
  assert.equal(h.back('continue'), 'fix the tests');
  assert.equal(h.back('fix the tests'), null, 'none older');
  assert.equal(h.showing('fix the tests'), true, 'still on the oldest');
});

test('↓ steps forward, and past the newest gives back what you were typing', () => {
  const h = new PromptHistory();
  for (const s of ['one', 'two']) h.add(s);
  assert.equal(h.forward(), null, 'not looking back: ↓ is the cursor');
  assert.equal(h.back('half a thou'), 'two');
  assert.equal(h.back('two'), 'one');
  assert.equal(h.forward(), 'two');
  assert.equal(h.forward(), 'half a thou');
  assert.equal(h.showing('half a thou'), false, "it's yours again");
  assert.equal(h.forward(), null);
  assert.equal(h.back(''), 'two', 'from the newest again');
});

test('a prompt said again moves up to newest, not in twice; blanks are not kept', () => {
  const h = new PromptHistory();
  for (const s of ['a', 'b', 'a', '  ', '', null, ' b ']) h.add(s);
  assert.deepEqual(h.list, ['a', 'b']);
  h.add('b'); // sent here, then the feed brings the same back
  assert.deepEqual(h.list, ['a', 'b']);
});

test('prompts arriving while you look back keep your place', () => {
  const h = new PromptHistory();
  for (const s of ['a', 'b', 'c']) h.add(s);
  h.back('');
  assert.equal(h.back('c'), 'b');
  h.add('d'); // the feed: something typed in the terminal
  assert.equal(h.showing('b'), true);
  assert.equal(h.back('b'), 'a');
  h.add('a'); // the one showing moves to newest: the box is yours again
  assert.equal(h.showing('a'), false);
  assert.equal(h.back('a'), 'a', 'and ↑ starts from the newest, which it now is');
});

test('kept to its size, oldest first out, the place kept as they go', () => {
  const h = new PromptHistory(3);
  for (const s of ['a', 'b', 'c']) h.add(s);
  h.back('');
  assert.equal(h.back('c'), 'b');
  h.add('d');
  assert.deepEqual(h.list, ['b', 'c', 'd']);
  assert.equal(h.showing('b'), true);
  assert.equal(h.back('b'), null, 'a went');
  h.add('e'); // b, the one showing, goes too
  assert.deepEqual(h.list, ['c', 'd', 'e']);
  assert.equal(h.showing('b'), false);
});

test('done and clear: the next ↑ starts over', () => {
  const h = new PromptHistory();
  for (const s of ['a', 'b']) h.add(s);
  h.back('draft');
  h.done();
  assert.equal(h.forward(), null);
  assert.equal(h.back(''), 'b');
  h.clear();
  assert.equal(h.back(''), null);
});
