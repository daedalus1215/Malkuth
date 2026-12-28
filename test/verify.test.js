import { test } from 'node:test';
import assert from 'node:assert/strict';
import { finishedMarkerText, isFinishedUnacked, changesEmptyText } from '../public/app/verify.js';
import { Panel } from '../public/panel.js';

test('finishedMarkerText: the console count wording, and plain Finished while it lands (§8)', () => {
  assert.equal(finishedMarkerText(null), 'Finished');
  assert.equal(finishedMarkerText(undefined), 'Finished');
  assert.equal(finishedMarkerText(0), 'Finished · no uncommitted changes');
  assert.equal(finishedMarkerText(1), 'Finished · 1 file changed, not committed');
  assert.equal(finishedMarkerText(7), 'Finished · 7 files changed, not committed');
});

test('isFinishedUnacked: a done row lives until the Chat is opened, whatever the fresh window (§8)', () => {
  const idle = { state: 'idle' };
  assert.equal(isFinishedUnacked(idle, 100, 0), true);
  assert.equal(isFinishedUnacked(idle, 100, 99), true);
  assert.equal(isFinishedUnacked(idle, 100, 100), false, 'opened at/after the finish clears it');
  assert.equal(isFinishedUnacked(idle, 100, 200), false);
  assert.equal(isFinishedUnacked(idle, 0, 0), false, 'never finished (reload-clearing, page-local)');
  assert.equal(isFinishedUnacked({ state: 'tool' }, 100, 0), false, 'busy again is not done');
  assert.equal(isFinishedUnacked({ state: 'blocked' }, 100, 0), false, 'blocked wins as its own kind');
  assert.equal(isFinishedUnacked({ ...idle, asleep: true }, 100, 0), false);
  assert.equal(isFinishedUnacked(null, 100, 0), false);
});

test('Panel marker §8: shown for its own Chat at once, pended for another, cleared whole', () => {
  const panel = Object.create(Panel.prototype);
  panel.id = 'a';
  panel.finishedPending = new Set();
  const shown = [];
  panel.showFinishedMarker = (a) => shown.push(a.id);
  panel.noteFinished({ id: 'a' });
  panel.noteFinished({ id: 'b' });
  panel.noteFinished({ id: 'c' }); // a second pending finish keeps the first
  panel.noteFinished(null);
  assert.deepEqual(shown, ['a']);
  assert.deepEqual([...panel.finishedPending], ['b', 'c']);
  const el = { removed: false, remove() { this.removed = true; } };
  panel.finishedMarkerEl = el;
  panel._markerSeq = 3;
  panel.clearFinishedMarker();
  assert.equal(el.removed, true);
  assert.equal(panel.finishedMarkerEl, null);
  assert.equal(panel.finishedPending.size, 0);
  assert.equal(panel._markerSeq, 4, 'in-flight count fetches are invalidated');
});

test('Panel marker §8: shows Finished, then the uncommitted count from its Changes (scope=all)', async () => {
  const wasDoc = globalThis.document;
  const wasFetch = globalThis.fetch;
  const textEl = { textContent: '' };
  class FakeEl {
    constructor() { this.isConnected = false; this._html = ''; }
    set innerHTML(v) { this._html = v; }
    get innerHTML() { return this._html; }
    querySelector() { return textEl; }
    remove() { this.isConnected = false; }
  }
  try {
    globalThis.document = { createElement: () => new FakeEl() };
    const urls = [];
    globalThis.fetch = async (url) => { urls.push(url); return { json: async () => ({ ok: true, root: '/r', files: [{}, {}] }) }; };
    const panel = Object.create(Panel.prototype);
    panel.id = 'a';
    panel.stick = true;
    panel.finishedMarkerEl = null;
    panel.finishedPending = new Set(['a']);
    panel._markerSeq = 0;
    panel.feed = { appendChild(el) { el.isConnected = true; this.last = el; }, scrollHeight: 50, scrollTop: 0 };
    panel.showFinishedMarker({ id: 'a' });
    assert.equal(panel.finishedPending.has('a'), false, 'consumed on show');
    assert.equal(textEl.textContent, 'Finished');
    assert.match(panel.feed.last.innerHTML, /fm-review/);
    await new Promise((r) => setTimeout(r, 0));
    assert.deepEqual(urls, ['/api/agents/a/changes?scope=all']);
    assert.equal(textEl.textContent, 'Finished · 2 files changed, not committed');
  } finally {
    globalThis.document = wasDoc;
    globalThis.fetch = wasFetch;
  }
});

test('changesEmptyText: committed edits say so; the rest stays as it was (§8)', () => {
  assert.equal(changesEmptyText('mine', 0, 3), 'Its edits are committed.');
  assert.equal(changesEmptyText('mine', 5, 3), 'Its edits are committed.', 'even with others\' files uncommitted');
  assert.equal(changesEmptyText('mine', 2, 0), 'None of the 2 uncommitted files here came from its edit tools. Changes it made through the shell show under <b>All uncommitted</b>.');
  assert.equal(changesEmptyText('mine', 1, 0), 'None of the 1 uncommitted file here came from its edit tools. Changes it made through the shell show under <b>All uncommitted</b>.');
  assert.equal(changesEmptyText('mine', 0, 0), 'Nothing uncommitted in this repository.');
  assert.equal(changesEmptyText('all', 0, 3), 'Nothing uncommitted in this repository.');
});
