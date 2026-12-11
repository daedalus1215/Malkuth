// Docking: the chats on screen stand in columns, left to right, and a column can hold several chats stacked one above
// another (as VS Code's editor groups, or a tiling window manager's splits). Kept as one run of chats in screen order
// (left to right, top to bottom), each with `stack` (it sits under the one before it, in the same column) and `h` (its
// share of its column's height). Pure: no DOM, so it can be tested on plain objects.

/** The run, cut into its columns: [[top, …, bottom], …] left to right. */
function columns(seq) {
  const cols = [];
  for (const p of seq) {
    if (p.stack && cols.length) cols[cols.length - 1].push(p);
    else cols.push([p]);
  }
  return cols;
}

/** The columns, back into a run: each chat's `stack` set to say where it stands. */
function flatten(cols) {
  const seq = [];
  for (const col of cols) col.forEach((p, i) => { p.stack = i > 0; seq.push(p); });
  return seq;
}

/** The run without this chat; the one under it (if any) moves up into its place. */
function remove(seq, item) {
  return flatten(columns(seq).map((c) => c.filter((p) => p !== item)).filter((c) => c.length));
}

/**
 * Where a drop over a chat's box goes: its left or right quarter makes a new column on that side; its middle stacks
 * the chat above or below it, by which half the pointer's in. (x, y: the pointer; r: the box, as getBoundingClientRect.)
 */
function zoneAt(r, x, y) {
  const fx = (x - r.left) / r.width;
  if (fx < 0.25) return 'left';
  if (fx > 0.75) return 'right';
  return y < r.top + r.height / 2 ? 'above' : 'below';
}

/** The box a zone's drop would fill, within the target's box: shown while dragging, so you see where it lands. */
function zoneRect(r, zone) {
  const { left, top, width, height } = r;
  if (zone === 'left') return { left, top, width: width / 2, height };
  if (zone === 'right') return { left: left + width / 2, top, width: width / 2, height };
  if (zone === 'above') return { left, top, width, height: height / 2 };
  return { left, top: top + height / 2, width, height: height / 2 };
}

/**
 * The run with `item` moved to `zone` of `target`: 'left' | 'right' (a column of its own beside the target's) or
 * 'above' | 'below' (stacked in the target's column, taking half the target's height). Unchanged if it's dropped on
 * itself, or the target's gone.
 */
function place(seq, item, target, zone) {
  if (item === target || !seq.includes(target)) return seq;
  const cols = columns(remove(seq, item));
  const ci = cols.findIndex((c) => c.includes(target));
  if (ci < 0) return seq;
  if (zone === 'left' || zone === 'right') {
    item.h = 1;
    cols.splice(zone === 'left' ? ci : ci + 1, 0, [item]);
  } else {
    const col = cols[ci];
    const half = (target.h || 1) / 2;
    target.h = half;
    item.h = half;
    col.splice(col.indexOf(target) + (zone === 'below' ? 1 : 0), 0, item);
  }
  return flatten(cols);
}

/**
 * The heights of a column's chats, top to bottom, sharing `room` px by their `h` (less `gap` between each), none
 * under `min` px where there's room for that.
 */
function heights(col, room, gap = 8, min = 0) {
  const free = room - gap * (col.length - 1);
  const ws = col.map((p) => (p.h > 0 ? p.h : 1));
  const sum = ws.reduce((a, b) => a + b, 0);
  let hs = ws.map((w) => free * w / sum);
  if (min && free >= min * col.length) {
    // the short ones get their min; the rest share what's left by their weights
    const short = hs.map((h) => h < min);
    const left = free - min * short.filter(Boolean).length;
    const rest = ws.reduce((a, w, i) => a + (short[i] ? 0 : w), 0);
    hs = ws.map((w, i) => (short[i] ? min : left * w / rest));
  }
  return hs.map(Math.round);
}

export { columns, flatten, remove, zoneAt, zoneRect, place, heights };
