// Benches you can turn (PARK.md: Your park): R while placing it, Turn in its menu; guests sit on the side it faces.
import test from 'node:test';
import assert from 'node:assert/strict';
import park from '../public/themes/park.js';
import { itemGoal } from '../public/themes/park/js/crowd.js';
import { ITEMS, adoptItems, syncItems, turnItem, itemInfo, placeItem, setTickets } from '../public/themes/park/js/items.js';


test('bench: Turn turns it a quarter round, kept with the town; moving it keeps the way it faces', () => {
  const sent = [];
  syncItems((patch) => sent.push(patch));
  adoptItems({ opened: '2026-11-21', items: { 'item:b': { kind: 'bench', at: [5, 5], rev: 1 } } });
  assert.deepEqual([itemInfo('item:b').turns, itemInfo('item:b').side], [true, 0], 'an old bench faces the front');
  for (const want of [1, 2, 3, 0]) {
    assert.equal(turnItem('item:b'), true);
    assert.equal(ITEMS.get('item:b').side, want);
  }
  assert.deepEqual(sent.map((p) => p.park.items['item:b'].side), [1, 2, 3, 0], 'each turn kept with the town');
  turnItem('item:b');
  placeItem({ id: 'item:b' }, [7, 7]);
  assert.deepEqual([ITEMS.get('item:b').at, ITEMS.get('item:b').side], [[7, 7], 1], 'moved, still facing the same way');
  placeItem({ id: 'item:b', side: 3 }, [8, 8]);
  assert.equal(ITEMS.get('item:b').side, 3, 'turned (R) while it was moved');
  adoptItems({ opened: '2026-11-21', items: { 'item:f': { kind: 'fountain', at: [1, 1], rev: 1 } } });
  assert.equal(turnItem('item:f'), false, "a fountain doesn't turn");
  assert.equal(itemInfo('item:f').turns, undefined);
  syncItems(null);
});

test('bench: a new one faces the way it was turned to while placing it', () => {
  setTickets({ prompts: 0, tools: 1000 });
  adoptItems({ opened: '2026-11-21', items: {} });
  const id = placeItem({ kind: 'bench', side: 2 }, [3, 3]);
  assert.ok(id);
  assert.equal(ITEMS.get(id).side, 2);
});

test('bench: guests sit on the side it faces, looking out that way', () => {
  const c = { rand: () => 0.5 };
  for (const [side, at, face] of [[0, [5.5, 6.15], [0, 1]], [1, [6.15, 5.5], [1, 0]], [2, [5.5, 4.85], [0, -1]], [3, [4.85, 5.5], [-1, 0]]]) {
    const [to, linger, f] = itemGoal(c, { kind: 'bench', at: [5, 5], side });
    assert.ok(Math.abs(to[0] - at[0]) < 1e-9 && Math.abs(to[1] - at[1]) < 1e-9, `side ${side}: at ${to}`);
    assert.deepEqual(f, face);
    assert.ok(linger >= 10);
  }
});
