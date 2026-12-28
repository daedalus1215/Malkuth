import test from 'node:test';
import assert from 'node:assert/strict';
import { attentionKind, attentionList, attentionWhy } from '../public/app/attention.js';

test('attentionKind: blocked, stuck, error, done — and nothing else', () => {
  assert.equal(attentionKind({ vs: 'blocked' }), 'blocked');
  assert.equal(attentionKind({ vs: 'error' }), 'error');
  assert.equal(attentionKind({ vs: 'done' }), 'done');
  assert.equal(attentionKind({ vs: 'tool', stuck: { kind: 'errors', since: 1 } }), 'stuck');
  assert.equal(attentionKind({ vs: 'idle' }), null);
  assert.equal(attentionKind({ vs: 'tool' }), null);
  assert.equal(attentionKind(null), null);
});

test('attentionKind: blocked wins over stuck; stuck is only when not blocked/error/done', () => {
  // blocked is checked first
  assert.equal(attentionKind({ vs: 'blocked', stuck: { kind: 'errors', since: 1 } }), 'blocked');
  // error is a vs state, stuck() would not be set for non-busy but be defensive
  assert.equal(attentionKind({ vs: 'error', stuck: { kind: 'errors', since: 1 } }), 'stuck');
});

test('attentionKind: conflict is not an attention category', () => {
  // conflicts are pairwise ⚡, not a drawer row kind (§6.1)
  assert.equal(attentionKind({ vs: 'tool', conflicts: [{ id: 'other', kind: 'file' }] }), null);
  assert.equal(attentionKind({ vs: 'idle', conflicts: [{ id: 'other', kind: 'file' }] }), null);
});

test('attentionList: filters to the set and orders blocked → stuck → error → done', () => {
  const agents = [
    { id: 'done1', vs: 'done', stateSince: 10 },
    { id: 'err1', vs: 'error', stateSince: 10 },
    { id: 'idle1', vs: 'idle', stateSince: 10 },
    { id: 'stuck1', vs: 'tool', stuck: { kind: 'long', since: 5 }, stateSince: 10 },
    { id: 'blocked1', vs: 'blocked', stateSince: 10 },
    { id: 'working1', vs: 'thinking', stateSince: 10 },
  ];
  assert.deepEqual(attentionList(agents).map((a) => a.id), ['blocked1', 'stuck1', 'err1', 'done1']);
});

test('attentionList: stable within a kind by recency (newer stateSince first)', () => {
  const agents = [
    { id: 'b-old', vs: 'blocked', stateSince: 100 },
    { id: 'b-new', vs: 'blocked', stateSince: 200 },
    { id: 'd-old', vs: 'done', stateSince: 100 },
  ];
  assert.deepEqual(attentionList(agents).map((a) => a.id), ['b-new', 'b-old', 'd-old']);
});

test('attentionKind §8: done is finished && !acked (supplied), not the fresh-window vs', () => {
  // the caller (needs.js) says this Chat finished and was never opened since:
  assert.equal(attentionKind({ vs: 'idle', state: 'idle' }, true), 'done', 'long past the fresh window, still unopened');
  // vs says done (shouting) but the caller says it was opened / never finished here:
  assert.equal(attentionKind({ vs: 'done', state: 'idle' }, false), null);
  // omitted, the pure fallback is the shouting state, as before:
  assert.equal(attentionKind({ vs: 'done' }), 'done');
  // blocked/stuck/error still outrank done:
  assert.equal(attentionKind({ vs: 'blocked' }, true), 'blocked');
  assert.equal(attentionKind({ vs: 'error' }, true), 'error');
  assert.equal(attentionKind({ vs: 'tool', stuck: { kind: 'long' } }, true), 'stuck');
});

test('attentionList §8: the doneOf predicate decides the done rows', () => {
  const agents = [
    { id: 'opened', vs: 'done', stateSince: 300 },
    { id: 'unopened', vs: 'idle', stateSince: 100 },
    { id: 'blocked1', vs: 'blocked', stateSince: 50 },
  ];
  const doneOf = (a) => a.id === 'unopened';
  assert.deepEqual(attentionList(agents, doneOf).map((a) => a.id), ['blocked1', 'unopened']);
  assert.equal(attentionWhy({ vs: 'idle', state: 'idle' }, true), 'Finished');
  assert.equal(attentionWhy({ vs: 'done', state: 'idle' }, false), '');
});

test('attentionWhy: compact reason labels', () => {
  assert.equal(attentionWhy({ vs: 'blocked' }), 'Needs you');
  assert.equal(attentionWhy({ vs: 'blocked', question: { text: 'x' } }), 'Has a question');
  assert.equal(attentionWhy({ vs: 'tool', stuck: { kind: 'repeat' } }), 'Stuck');
  assert.equal(attentionWhy({ vs: 'error' }), 'Error');
  assert.equal(attentionWhy({ vs: 'done' }), 'Finished');
  assert.equal(attentionWhy({ vs: 'idle' }), '');
});
