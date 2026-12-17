// The Library (lib/prompts.js): saved prompts in prompts.json, beside memory.json and orders.json.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Prompts, NAME_MAX, TEXT_MAX } from '../lib/prompts.js';

const tmp = () => path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-prompts-')), 'prompts.json');

test('a saved prompt keeps its name, text, project and origin, and outlasts a restart', () => {
  const file = tmp();
  const lib = new Prompts(file);
  const p = lib.add({ name: '  Review pass ', text: 'Review the diff\nfor bugs', project: '/p/malkuth', origin: 'typed' }, 1000);
  assert.deepEqual({ ...p, id: 'x' }, { id: 'x', name: 'Review pass', text: 'Review the diff\nfor bugs', project: '/p/malkuth', origin: 'typed', at: 1000, usedAt: 0 });
  assert.deepEqual(new Prompts(file).list(), [p]);
});

test('no name: its first six words; an unknown origin is typed; no project is null', () => {
  const lib = new Prompts(tmp());
  const p = lib.add({ text: '  please   review the diff for bugs and style issues  ', origin: 'nonsense' });
  assert.equal(p.name, 'please review the diff for bugs');
  assert.equal(p.origin, 'typed');
  assert.equal(p.project, null);
});

test('refused: nothing to save, too long, and the same text twice (naming the one it already is)', () => {
  const lib = new Prompts(tmp());
  assert.throws(() => lib.add({ text: '   ' }), /Nothing to save/);
  assert.throws(() => lib.add({ text: 'x'.repeat(TEXT_MAX + 1) }), /too long/);
  lib.add({ name: 'Ship it', text: 'ship it' });
  assert.throws(() => lib.add({ name: 'again', text: '  ship it ' }), /Already saved as Ship it/);
  assert.equal(lib.add({ name: 'n'.repeat(NAME_MAX + 20), text: 'other' }).name.length, NAME_MAX);
});

test('edit and rename; an edit onto another prompt\'s text is refused', () => {
  const lib = new Prompts(tmp());
  const a = lib.add({ name: 'A', text: 'alpha' });
  lib.add({ name: 'B', text: 'beta' });
  assert.equal(lib.edit(a.id, { name: 'Alpha' }).name, 'Alpha');
  assert.equal(lib.edit(a.id, { text: 'alpha two', project: null }).text, 'alpha two');
  assert.throws(() => lib.edit(a.id, { text: 'beta' }), /Already saved as B/);
  assert.equal(lib.edit(a.id, { text: 'alpha two' }).text, 'alpha two', 'its own text is no clash');
  assert.throws(() => lib.edit('nope', { name: 'x' }), /gone/);
  assert.throws(() => lib.edit(a.id, { name: '  ' }), /needs a name/);
});

test('delete gives back what went, and restore puts it back as it was (Undo)', () => {
  const file = tmp();
  const lib = new Prompts(file);
  const a = lib.add({ name: 'A', text: 'alpha' });
  lib.use(a.id, 5000);
  const gone = lib.remove(a.id);
  assert.equal(gone.usedAt, 5000);
  assert.deepEqual(lib.list(), []);
  assert.equal(lib.remove(a.id), null);
  lib.restore(gone);
  assert.deepEqual(new Prompts(file).list(), [gone]);
  assert.throws(() => lib.restore(gone), /Already saved/);
});

test('use marks when it was last used', () => {
  const lib = new Prompts(tmp());
  const a = lib.add({ text: 'alpha' }, 10);
  assert.equal(lib.use(a.id, 99).usedAt, 99);
  assert.equal(lib.use('nope'), null);
});

test('a broken or missing file is an empty Library', () => {
  const file = tmp();
  fs.writeFileSync(file, '{not json');
  assert.deepEqual(new Prompts(file).list(), []);
  fs.writeFileSync(file, JSON.stringify({ prompts: [{ id: 'a', text: 'ok', name: 'ok' }, { nope: 1 }, null] }));
  assert.deepEqual(new Prompts(file).list().map((p) => p.id), ['a']);
});
