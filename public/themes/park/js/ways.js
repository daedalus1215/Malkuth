// A guest's way along your walkways: the quickest over the area's squares, paving the quicker going.
// (Moved out of themes/park.js as it was: see its head for the whole park.)
import { GROUND_GEN } from './map.js';
import { ITEMS_V, HIDE_ITEMS } from './items.js';
import { PAVED_PACE, paved } from './walkways.js';
import { walkable } from './crowd.js';

// ---------- a guest's way along your walkways: the quickest over the area's squares, paving the quicker going ----------

/** A small binary heap of indices by priority, least first (for findWay). */
class Heap {
  constructor() { this.p = []; this.v = []; }
  get size() { return this.v.length; }
  push(p, v) {
    const { p: P, v: V } = this;
    let i = V.length;
    P.push(p);
    V.push(v);
    while (i > 0) {
      const up = (i - 1) >> 1;
      if (P[up] <= p) break;
      P[i] = P[up]; V[i] = V[up]; i = up;
    }
    P[i] = p; V[i] = v;
  }
  pop() {
    const { p: P, v: V } = this;
    const top = V[0];
    const p = P.pop();
    const v = V.pop();
    if (V.length) {
      let i = 0;
      for (;;) {
        let k = 2 * i + 1;
        if (k >= V.length) break;
        if (k + 1 < V.length && P[k + 1] < P[k]) k++;
        if (P[k] >= p) break;
        P[i] = P[k]; V[i] = V[k]; i = k;
      }
      P[i] = p; V[i] = v;
    }
    return top;
  }
}

const GRIDS = new Map(); // by area key: its squares' going ({ k, x0, y0, w, h, cost }), till its ground changes
/** An area's squares (its box, and the walkways out of it), for findWay: what each costs to cross (1 on grass, less on paving, 0: it can't be walked). */
function gridOf(key, A) {
  const k = `${ITEMS_V}|${HIDE_ITEMS}|${GROUND_GEN}|${A.box.join()}|${A.blocks.map((b) => b.join()).join(';')}`;
  const was = GRIDS.get(key);
  if (was?.k === k) return was;
  const all = A.bounds || A.box;
  const x0 = Math.floor(all[0]);
  const y0 = Math.floor(all[1]);
  const w = Math.max(1, Math.ceil(all[2]) - x0);
  const h = Math.max(1, Math.ceil(all[3]) - y0);
  const cost = new Float32Array(w * h);
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const x = x0 + i + 0.5;
      const y = y0 + j + 0.5;
      cost[j * w + i] = walkable(A, x, y) ? (paved(x, y) ? 1 / PAVED_PACE : 1) : 0;
    }
  }
  const G = { k, x0, y0, w, h, cost };
  GRIDS.set(key, G);
  return G;
}

/**
 * The quickest way over grid G from square a to square b (A*: each step to one of the eight round it, never cutting
 * the corner of a square that can't be walked; b itself can be one, a counter at a deck's edge): its squares, a to b,
 * or null if there's none.
 */
function findWay(G, a, b) {
  const { x0, y0, w, h, cost } = G;
  const at = ([x, y]) => (x >= x0 && x < x0 + w && y >= y0 && y < y0 + h ? (y - y0) * w + (x - x0) : -1);
  const s = at(a);
  const t = at(b);
  if (s < 0 || t < 0) return null;
  const tx = t % w;
  const ty = (t / w) | 0;
  const est = (i) => { // (as the crow flies, all on paving: never more than it is)
    const dx = Math.abs((i % w) - tx);
    const dy = Math.abs(((i / w) | 0) - ty);
    return (Math.max(dx, dy) + (Math.SQRT2 - 1) * Math.min(dx, dy)) / PAVED_PACE;
  };
  const far = new Float64Array(w * h).fill(Infinity);
  const from = new Int32Array(w * h).fill(-1);
  const done = new Uint8Array(w * h);
  const heap = new Heap();
  far[s] = 0;
  heap.push(est(s), s);
  while (heap.size) {
    const i = heap.pop();
    if (i === t) break;
    if (done[i]) continue;
    done[i] = 1;
    const x = i % w;
    const y = (i / w) | 0;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx;
        const ny = y + dy;
        if ((!dx && !dy) || nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const j = ny * w + nx;
        const c = j === t ? cost[j] || 1 : cost[j];
        if (!c || done[j]) continue;
        if (dx && dy && (!cost[y * w + nx] || !cost[ny * w + x])) continue; // (not round a corner)
        const d = far[i] + c * (dx && dy ? Math.SQRT2 : 1);
        if (d < far[j]) { far[j] = d; from[j] = i; heap.push(d + est(j), j); }
      }
    }
  }
  if (s !== t && from[t] < 0) return null;
  const out = [];
  for (let i = t; i >= 0; i = i === s ? -1 : from[i]) out.push([x0 + (i % w), y0 + ((i / w) | 0)]);
  out.reverse();
  out.cost = far[t]; // (what it costs: a tile on grass is 1)
  return out;
}

/** Whether the straight line a to b is clear to walk (and, onPaving, stays on the paving all the way). */
function clearLine(A, a, b, onPaving) {
  const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.2);
  for (let k = 1; k < n; k++) {
    const x = a[0] + ((b[0] - a[0]) * k) / n;
    const y = a[1] + ((b[1] - a[1]) * k) / n;
    if (!walkable(A, x, y) || (onPaving && !paved(x, y))) return false;
  }
  return true;
}

/**
 * A way's squares as points to walk to: pulled straight wherever a straight line keeps to the same going (on the
 * paving it stays on it; off it, it's clear of what can't be walked), with a point where it steps on to the paving.
 */
function wayPoints(A, squares) {
  const pts = squares.map(([x, y]) => [x + 0.5, y + 0.5]);
  const on = pts.map(([x, y]) => paved(x, y));
  const out = [];
  for (let i = 0; i < pts.length - 1;) {
    let j = i + 1;
    while (j + 1 < pts.length && (on[i] ? on[j + 1] : !on[j]) && clearLine(A, pts[i], pts[j + 1], on[i])) j++;
    out.push(pts[j]);
    i = j;
  }
  return out;
}

/**
 * The way a guest takes to target where your walkways are: the quickest over the area's squares (findWay), as points
 * to walk to (the last of them before target), if it goes on paving at all; null: straight there, round what's in the
 * way, as ever. Worked out again when the square it's going to changes.
 */
function routeFor(c, A, g, target) {
  const to = `${Math.floor(target[0])},${Math.floor(target[1])}`;
  if (g.routeTo === to) return g.route;
  g.routeTo = to;
  g.route = null;
  g.ri = 0;
  if (Math.hypot(target[0] - g.x, target[1] - g.y) < 2) return null; // (near enough to go straight there)
  const squares = findWay(gridOf(c.key, A), [Math.floor(g.x), Math.floor(g.y)], [Math.floor(target[0]), Math.floor(target[1])]);
  if (!squares?.some(([x, y]) => paved(x + 0.5, y + 0.5))) return null; // (none of it on paving: as it always went)
  g.route = wayPoints(A, squares).slice(0, -1);
  return g.route;
}

export { Heap, gridOf, findWay, routeFor };
