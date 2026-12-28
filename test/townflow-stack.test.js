// Pure box-stacking for map bubbles (public/townflow/stack.js, fast-loop §6.3): closest free spot to each bubble's
// own tower, nobody overlapping, priority order respected, and the same answer whatever order items arrive in.
import test from 'node:test';
import assert from 'node:assert/strict';
import { stackOffsets } from '../public/townflow/stack.js';

const boxOf = (it, [dx, dy]) => [it.x + it.l + dx, it.y + it.t + dy, it.x + it.r + dx, it.y + it.b + dy];
const overlap = (a, b) => a[0] < b[2] - 1e-6 && b[0] < a[2] - 1e-6 && a[1] < b[3] - 1e-6 && b[1] < a[3] - 1e-6;

function assertNoOverlaps(items, pos) {
  const boxes = items.map((it) => boxOf(it, pos.get(it.key) || [0, 0]));
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      assert.ok(!overlap(boxes[i], boxes[j]), `${items[i].key} overlaps ${items[j].key}: ${JSON.stringify(boxes[i])} vs ${JSON.stringify(boxes[j])}`);
    }
  }
}

const item = (key, x, y, { pri = 0, w = 40, h = 30 } = {}) => ({ key, pri, x, y, l: -w / 2, t: -h, r: w / 2, b: 4 });

test('stack: nothing to stack gives an empty map', () => {
  assert.equal(stackOffsets([]).size, 0);
  assert.equal(stackOffsets(null).size, 0);
});

test('stack: bubbles that do not collide stay right at their own tower', () => {
  const items = [item('a', 0, 0), item('b', 200, 0), item('c', 0, -200), item('d', 200, -200)];
  const pos = stackOffsets(items, { stepX: 30, stepY: 32 });
  for (const it of items) assert.deepEqual(pos.get(it.key), [0, 0], `${it.key} unmoved`);
});

test('stack: six overlapping bubbles on one cluster all fit and never overlap', () => {
  // close anchors (a tight group of towers of similar heights at low zoom), wide and narrow bubbles mixed
  const items = [
    item('blocked-1', 0, 0, { pri: 0, w: 68 }),
    item('blocked-2', 24, 12, { pri: 0, w: 68 }),
    item('error-1', -20, 10, { pri: 1, w: 30 }),
    item('done-1', 30, -6, { pri: 2, w: 30 }),
    item('tool-1', -10, -4, { pri: 4, w: 34 }),
    item('thinking-1', 12, 6, { pri: 3, w: 38 }),
  ];
  for (const [stepX, stepY] of [[30, 32], [54, 58], [19, 20]]) {
    const pos = stackOffsets(items, { stepX, stepY });
    assert.equal(pos.size, items.length);
    for (const it of items) {
      const [dx, dy] = pos.get(it.key);
      assert.ok(Number.isFinite(dx) && Number.isFinite(dy));
      assert.ok(dy <= 0, `${it.key} never pushed down below its natural anchor (dy=${dy})`);
    }
    assertNoOverlaps(items, pos);
  }
});

test('stack: the higher-priority bubble keeps the contested spot (needs-you over a working bubble)', () => {
  const blocked = item('chat-z-blocked', 10, 10, { pri: 0, w: 68 });
  const tool = item('chat-a-tool', 10, 10, { pri: 4, w: 34 });
  const pos = stackOffsets([tool, blocked], { stepX: 30, stepY: 32 });
  assert.deepEqual(pos.get(blocked.key), [0, 0], 'needs-you keeps its natural spot');
  assert.notDeepEqual(pos.get(tool.key), [0, 0], 'tool bubble moves aside');
  assertNoOverlaps([tool, blocked], pos);
});

test('stack: placement is deterministic whatever order items arrive in', () => {
  const items = Array.from({ length: 24 }, (_, i) =>
    item(`agent-${(i * 7) % 24}`, (i % 5) * 28, Math.floor(i / 5) * 18, {
      pri: i % 6, w: i % 3 === 0 ? 66 : 32,
    }));
  const ref = stackOffsets(items, { stepX: 30, stepY: 32 });
  const orders = [
    items.slice().reverse(),
    [...items.slice(7), ...items.slice(0, 7)],
    items.slice().sort((a, b) => a.x - b.x || a.y - b.y),
    items.slice().sort((a, b) => (a.key < b.key ? 1 : -1)),
  ];
  for (const order of orders) {
    const got = stackOffsets(order, { stepX: 30, stepY: 32 });
    assertNoOverlaps(order, got);
    for (const it of items) assert.deepEqual(got.get(it.key), ref.get(it.key), `${it.key} same offset in any input order`);
  }
});

test('stack: a pile of thirty bubbles on one exact point still all fit without overlap', () => {
  const items = Array.from({ length: 30 }, (_, i) => item(`pile-${i}`, 5, -5, { pri: i % 4, w: 60 }));
  const pos = stackOffsets(items, { stepX: 20, stepY: 20, maxRing: 2 }); // (tiny maxRing forces the column fallback too)
  assert.equal(pos.size, 30);
  assertNoOverlaps(items, pos);
});
