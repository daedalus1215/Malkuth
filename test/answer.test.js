import { test } from 'node:test';
import assert from 'node:assert/strict';
import { menuFallback, uploadPictures, sendToMany } from '../public/app/answer.js';

const deferred = () => {
  let resolve;
  const promise = new Promise((r) => { resolve = r; });
  return { promise, resolve };
};

test('menuFallback: blocked in tmux with nothing parsed offers its terminal (§7.1)', () => {
  const blocked = { control: true, state: 'blocked' };
  assert.equal(menuFallback(blocked, null), true);
  assert.equal(menuFallback({ control: true, vs: 'blocked' }, null), true, 'vs counts too');
  assert.equal(menuFallback(blocked, { options: [] }), false, 'a parsed Menu shows buttons instead');
  assert.equal(menuFallback({ ...blocked, menu: { options: [] } }, null), false, 'the snapshot menu counts');
  assert.equal(menuFallback({ ...blocked, form: { id: 'f' } }, null), false, 'a Form card owns the box');
  assert.equal(menuFallback({ ...blocked, permission: { id: 'p' } }, null), false, 'a permission card owns the box');
  assert.equal(menuFallback({ control: true, state: 'idle' }, null), false, 'not waiting on you');
  assert.equal(menuFallback({ control: null, state: 'blocked' }, null), false, 'no terminal to type in');
  assert.equal(menuFallback({ ...blocked, asleep: true }, null), false);
  assert.equal(menuFallback(null, null), false);
});

test('uploadPictures: uploads start together, paths keep picture order, cache is per box (§7.4)', async () => {
  const pics = [{ id: 'a' }, { id: 'b', paths: { '': '/cached-b' } }, { id: 'c' }];
  const started = [];
  const gates = new Map();
  const up = uploadPictures(pics, '', (p) => {
    started.push(p.id);
    const d = deferred();
    gates.set(p.id, d);
    return d.promise;
  });
  // every uncached upload is already in flight before any of them lands
  assert.deepEqual(started, ['a', 'c']);
  gates.get('c').resolve({ ok: true, path: '/c' }); // lands out of order
  gates.get('a').resolve({ ok: true, path: '/a' });
  const r = await up;
  assert.equal(r.error, null);
  assert.deepEqual(r.paths, ['/a', '/cached-b', '/c']);
  assert.equal(pics[0].paths[''], '/a');
  assert.equal(pics[2].paths[''], '/c');
});

test('uploadPictures: the first failure by picture order is reported, successes stay cached (§7.4)', async () => {
  const pics = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  const r = await uploadPictures(pics, 'box1', async (p) => (
    p.id === 'a' ? { ok: true, path: '/a' }
      : p.id === 'b' ? { ok: false, error: 'b broke' }
        : { ok: false, error: 'c broke' }));
  assert.equal(r.error, 'b broke');
  assert.equal(pics[0].paths.box1, '/a', "a retry doesn't upload it again");
  assert.equal(pics[1].paths.box1, undefined);
});

test('uploadPictures: a thrown upload is a failure, not a crash', async () => {
  const r = await uploadPictures([{ id: 'a' }], '', async () => { throw new Error('down'); });
  assert.equal(r.error, 'down');
  assert.deepEqual(await uploadPictures([], '', async () => { throw new Error('unused'); }), { paths: [], error: null });
});

test('sendToMany: sends start together, results keep order, misses are counted (§7.4)', async () => {
  const started = [];
  const gates = new Map();
  const sent = sendToMany(['a', 'b', 'c'], (item) => {
    started.push(item);
    const d = deferred();
    gates.set(item, d);
    return d.promise;
  });
  assert.deepEqual(started, ['a', 'b', 'c'], 'all in flight before any lands');
  gates.get('c').resolve({ ok: false, error: 'refused c' });
  gates.get('a').resolve({ ok: true });
  gates.get('b').resolve({ ok: false, error: 'refused b' });
  const r = await sent;
  assert.equal(r.missed, 2);
  assert.deepEqual(r.results.map((x) => x.ok), [true, false, false]);
  assert.equal(r.results[1].error, 'refused b');
});

test('sendToMany: a thrown send counts as one miss, an empty group misses none', async () => {
  const r = await sendToMany(['a', 'b'], async (item) => {
    if (item === 'a') throw new Error('boom');
    return { ok: true };
  });
  assert.equal(r.missed, 1);
  assert.equal(r.results[0].error, 'boom');
  assert.deepEqual(await sendToMany([], async () => ({ ok: true })), { results: [], missed: 0 });
});
