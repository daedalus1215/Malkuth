// Walkways (PARK.md: Walkways): paving you lay a square at a time, that guests walk faster on.
// (Moved out of themes/park.js as it was: see its head for the whole park.)
import { iso, hash2, tag } from '../../../draw.js';
import { GROUND, GROUND_GEN } from './map.js';
import { rideAt } from './buildings.js';
import { takes, overlaps } from './placement.js';
import { SCENERY, titleOf, priceOf, itemBox, ITEMS, ITEMS_V, STORE, tickets, pinRides, itemInfo, HIDE_ITEMS } from './items.js';
import { railway, onRail } from './railway.js';
import { GATE, gateway, onGate, GATE_WHY } from './gate.js';

// ---------- walkways: paving you lay a square at a time, that guests walk faster on (PARK.md: Walkways) ----------
//
// A walkway is an item a square (kind 'walkway', kept with the rest), laid by dragging across the grass: every square
// the pointer passes over, edge to edge, that can take one, as far as the tickets go. It's laid on the ground with the
// railway, in the backdrop, a kerb where it meets the grass. Guests walk faster on paving (yours, the park's paths and
// the square: PAVED_PACE), and take their way over it when that's quicker (routeFor); now and then they stroll along it.

const WALK = 'walkway';
const PAVED_PACE = 1.6; // how much faster a guest walks on paving than on the grass
let INDEX = null; // (what's built, sorted for looking up, as of ITEMS_V: index)
let WALK_V = 0; // (the walkways' version: one more each time a square of one is laid or taken up)
/** A square's key, as a number (quicker to look up than a string, every guest, every frame); and back. */
const tileKey = (x, y) => (x + 32768) * 65536 + (y + 32768);
const keyTile = (k) => [Math.floor(k / 65536) - 32768, (k % 65536) - 32768];

/** What's built, sorted for looking up: walks (each walkway square's key -> its id) and others ([id, it]: the rest). */
function index() {
  if (INDEX?.v === ITEMS_V) return INDEX;
  const walks = new Map();
  const others = [];
  for (const [id, it] of ITEMS) {
    if (it.kind === WALK) walks.set(tileKey(it.at[0], it.at[1]), id);
    else others.push([id, it]);
  }
  const was = INDEX?.walks;
  if (!was || was.size !== walks.size || [...walks.keys()].some((k) => !was.has(k))) WALK_V++;
  return (INDEX = { v: ITEMS_V, walks, others });
}

/** The first thing of yours on box (tiles), but the one with id but (being moved): the item, or null. */
function clash(box, but = null) {
  const { walks, others } = index();
  for (const [id, it] of others) if (id !== but && overlaps(box, itemBox(it))) return it;
  if (!walks.size) return null;
  for (let x = Math.floor(box[0]); x < Math.ceil(box[2]); x++) {
    for (let y = Math.floor(box[1]); y < Math.ceil(box[3]); y++) {
      const id = walks.get(tileKey(x, y));
      if (id && id !== but && overlaps(box, [x, y, x + 1, y + 1])) return ITEMS.get(id);
    }
  }
  return null;
}

let SEQ = 0;
/** A new item's id: the time, a random pair and a count, so a run of them laid in the same moment can't share one. */
const newId = () => `item:${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36).padStart(2, '0')}${(SEQ++ % 1296).toString(36).padStart(2, '0')}`;

/** Why square (x, y) can't take a walkway: a reason, true if it's paving already (the park's, or a walkway), or null. */
function walkBlocked(x, y, { plots, ground }, rail, moving) {
  const g = ground(x, y);
  if (!g) return 'Off the edge of the park';
  if (g === 'path' || g === 'plaza') return true;
  const gate = onGate([x, y, x + 1, y + 1]);
  if (gate === 'avenue') return true;
  if (gate) return GATE_WHY[gate];
  if (g === 'deck') return "That's a chat's ride"; // (its boardwalk, under its stalls)
  if (g !== 'grass' && g !== 'yard') return 'Only on the grass';
  const sq = [x, y, x + 1, y + 1];
  for (const p of plots.values()) {
    if (overlaps(sq, [p.ox + 1, p.oy + 1, p.ox + 4, p.oy + 5])) return "That's the kiosk";
    for (const o of p.ents || []) {
      if (o.gx == null || o.gone != null || o.station == null) continue;
      const [cx, cy] = rideAt(o);
      if (overlaps(sq, takes([cx - 1.5, cy - 1.5]))) return "That's a chat's ride";
    }
  }
  const walk = index().walks.get(tileKey(x, y));
  if (walk && walk !== moving) return true;
  const there = clash(sq, moving);
  if (there) return `Your ${titleOf(there.kind).toLowerCase()} is there`;
  if (rail && onRail(rail, sq)) return "That's the railway";
  return null;
}

/**
 * Where a walkway would go laid along stroke (squares, in order, as the pointer passed over them): each square's say,
 * { at, ok, why } or { at, paved } (paving already, that it joins), the ones past what the tickets run to not ok.
 * { spot (the last square), ok (any to lay), why, tiles, n (to lay), cost }. up (a Ctrl-drag): the squares of walkway
 * it passes over to take up instead, each { at, ok, id } (or { at, skip }: no walkway there), cost what comes back.
 */
function walkSiteAt(stroke, ctx, moving = null, up = false) {
  const price = priceOf(WALK);
  if (up) {
    const { walks } = index();
    const seen = new Set();
    const tiles = [];
    for (const [x, y] of stroke) {
      const k = tileKey(x, y);
      if (seen.has(k)) continue;
      seen.add(k);
      tiles.push(walks.has(k) ? { at: [x, y], ok: true, id: walks.get(k) } : { at: [x, y], skip: true });
    }
    const n = tiles.filter((t) => t.ok).length;
    return { spot: tiles[tiles.length - 1].at, ok: n > 0, why: n ? null : 'No walkway there to take up', tiles, n, cost: -n * price, up: true };
  }
  const have = moving ? Infinity : tickets().have;
  const rail = railway();
  const seen = new Set();
  const tiles = [];
  let cost = 0;
  for (const [x, y] of stroke) {
    const k = tileKey(x, y);
    if (seen.has(k)) continue;
    seen.add(k);
    const why = walkBlocked(x, y, ctx, rail, moving);
    if (why === true) tiles.push({ at: [x, y], paved: true });
    else if (why) tiles.push({ at: [x, y], ok: false, why });
    else if (cost + price > have) tiles.push({ at: [x, y], ok: false, why: `Out of tickets (${price} 🎟 a square)` });
    else { cost += price; tiles.push({ at: [x, y], ok: true }); }
  }
  const n = tiles.filter((t) => t.ok).length;
  const why = n ? null : tiles.find((t) => t.why)?.why || 'Paved already';
  return { spot: tiles[tiles.length - 1]?.at || stroke[stroke.length - 1], ok: n > 0, why, tiles, n, cost };
}

/**
 * Lays item (a walkway) on each of tiles that can take one (walkSiteAt's), as far as the tickets go: the new ids. up:
 * takes up the squares of it tiles found instead (a Ctrl-drag's): their ids.
 */
function layItems(item, tiles, { up = false } = {}) {
  if (!SCENERY[item?.kind]?.laid) return [];
  if (up) {
    const ids = (tiles || []).filter((t) => t.ok && t.id && ITEMS.get(t.id)?.kind === item.kind).map((t) => t.id);
    return ids.length && removeItems(ids) ? ids : [];
  }
  const todo = (tiles || []).filter((t) => t.ok && !index().walks.has(tileKey(t.at[0], t.at[1])));
  if (!todo.length || tickets().have < priceOf(item.kind)) return [];
  pinRides(); // (as building anything does: no chat's ride is pushed on to the next slot)
  return STORE.lay(item.kind, todo.map((t) => t.at)); // (as far as the tickets go: public/items.js)
}

/**
 * Takes items ids down at once (a whole walkway), each one's tickets back. What they'd taken in is kept, whole: their
 * fractions add up, the extra tickets going to the first of them, so a walkway taken up in squares loses none.
 */
const removeItems = (ids) => STORE.removeMany(ids);

/** The walkway square id is part of: it and every square joined to it, edge to edge (their ids). */
function walkwayOf(id) {
  const it = ITEMS.get(id);
  if (!it) return [];
  if (it.kind !== WALK) return [id];
  const { walks } = index();
  const seen = new Set([tileKey(it.at[0], it.at[1])]);
  const todo = [it.at];
  const out = [];
  while (todo.length) {
    const [x, y] = todo.pop();
    out.push(walks.get(tileKey(x, y)));
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const k = tileKey(x + dx, y + dy);
      if (!seen.has(k) && walks.has(k)) { seen.add(k); todo.push([x + dx, y + dy]); }
    }
  }
  return out;
}

/** What of yours is laid on the ground at grid point at (a walkway's square), as the app shows it; or null. */
function groundItem(at) {
  if (HIDE_ITEMS || !at) return null;
  const id = index().walks.get(tileKey(Math.floor(at[0]), Math.floor(at[1])));
  return id ? itemInfo(id) : null;
}

let PAVED = null;
/** Every square of paving, by its key: the park's paths, the square and the avenue, and your walkways (unless they're hidden). */
function pavedSet() {
  const G = gateway();
  if (PAVED && PAVED.v === ITEMS_V && PAVED.gen === GROUND_GEN && PAVED.hide === HIDE_ITEMS && PAVED.gate === G) return PAVED.set;
  const set = new Set(G?.set);
  if (GROUND) {
    for (const [k, t] of GROUND) {
      if (t !== 'path' && t !== 'plaza') continue;
      const c = k.indexOf(',');
      set.add(tileKey(+k.slice(0, c), +k.slice(c + 1)));
    }
  }
  if (!HIDE_ITEMS) for (const k of index().walks.keys()) set.add(k);
  PAVED = { v: ITEMS_V, gen: GROUND_GEN, hide: HIDE_ITEMS, gate: G, set };
  return set;
}
/** Is (x, y) on paving? */
const paved = (x, y) => pavedSet().has(tileKey(Math.floor(x), Math.floor(y)));

const WALK_TONES = ['#d9ccae', '#d3c5a6', '#ddd1b5']; // (a pale stone, the square's, a little warmer)
const KERB = '#8f7b55';

/** A walkway's square at (x, y), laid: its slabs, and a kerb along each edge that meets the grass (open: none that way). */
const walkTile = (ctx, x, y, open = () => false) => walkSquares(ctx, [[x, y]], open);

/**
 * Walkway squares, laid: each one's slabs, and a kerb along each edge that meets the grass (open(x, y): paving it runs
 * on into that way, no kerb). Drawn a colour at a time, not a square at a time: a few paths for hundreds of squares.
 */
function walkSquares(ctx, squares, open = () => false, tones = WALK_TONES) {
  const tone = (x, y) => Math.floor(hash2(x * 3 + 1, y * 5 + 2) * tones.length) % tones.length;
  const diamond = (x, y) => [iso(x, y), iso(x + 1, y), iso(x + 1, y + 1), iso(x, y + 1)];
  tones.forEach((fill, k) => {
    ctx.beginPath();
    for (const [x, y] of squares) {
      if (tone(x, y) !== k) continue;
      const pts = diamond(x, y);
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < 4; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.closePath();
    }
    ctx.fillStyle = fill;
    ctx.fill();
  });
  // the slabs' joints, four slabs to a square
  ctx.beginPath();
  for (const [x, y] of squares) {
    for (const [p, q] of [[iso(x + 0.5, y), iso(x + 0.5, y + 1)], [iso(x, y + 0.5), iso(x + 1, y + 0.5)]]) { ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); }
  }
  ctx.strokeStyle = 'rgba(120,100,70,0.3)';
  ctx.lineWidth = 1;
  ctx.stroke();
  // the kerbs: each edge with grass the other side (its front two, toward you, a little heavier: their face shows)
  for (const front of [false, true]) {
    ctx.beginPath();
    for (const [x, y] of squares) {
      const [a, b, c, d] = diamond(x, y);
      for (const [p, q, dx, dy] of front ? [[b, c, 1, 0], [c, d, 0, 1]] : [[a, b, 0, -1], [d, a, -1, 0]]) {
        if (open(x + dx, y + dy)) continue;
        ctx.moveTo(p[0], p[1]);
        ctx.lineTo(q[0], q[1]);
      }
    }
    ctx.strokeStyle = KERB;
    ctx.lineWidth = front ? 2.5 : 1.5;
    ctx.stroke();
  }
}

/** Whether square (x, y) is paving a walkway runs on into, so no kerb between: a walkway's, or the park's path or square. */
function walkOpen(x, y) {
  if (index().walks.has(tileKey(x, y)) || (GATE?.at && GATE.set.has(tileKey(x, y)))) return true; // (and the avenue's: gateway)
  const t = GROUND?.get(`${x},${y}`);
  return t === 'path' || t === 'plaza';
}

/** Your walkways, laid on the ground (only the squares on screen: visible, given each one's middle). */
function drawWalks(ctx, visible) {
  const { walks } = index();
  if (!walks.size) return;
  const seen = [];
  for (const k of walks.keys()) {
    const [x, y] = keyTile(k);
    const [cx, cy] = iso(x + 0.5, y + 0.5);
    if (visible(cx, cy)) seen.push([x, y]);
  }
  walkSquares(ctx, seen, walkOpen);
}

/** While laying a walkway: the squares it'd go on, green, red where it can't, and what it costs (or why not) by the last. */
function drawWalkGhost(ctx, res) {
  const tiles = res.tiles || [];
  if (!tiles.length) return;
  ctx.save();
  if (!res.up) { ctx.globalAlpha = 0.8; walkSquares(ctx, tiles.filter((t) => t.ok).map((t) => t.at), () => true); ctx.globalAlpha = 1; }
  // (laying: green, red where it can't; taking up, a Ctrl-drag: orange on the squares that'd come up)
  const look = (t) => (res.up ? (t.ok ? ['rgba(245,150,60,0.4)', 'rgba(245,150,60,0.95)'] : ['rgba(255,255,255,0.06)', 'rgba(255,255,255,0.4)'])
    : t.paved ? ['rgba(255,255,255,0.12)', 'rgba(255,255,255,0.55)'] : t.ok ? ['rgba(110,230,120,0.25)', 'rgba(110,230,120,0.95)'] : ['rgba(240,90,80,0.3)', 'rgba(240,90,80,0.95)']);
  for (const t of tiles) {
    const [x, y] = t.at;
    ctx.beginPath();
    [iso(x, y), iso(x + 1, y), iso(x + 1, y + 1), iso(x, y + 1)].forEach(([a, b], i) => ctx[i ? 'lineTo' : 'moveTo'](a, b));
    ctx.closePath();
    [ctx.fillStyle, ctx.strokeStyle] = look(t);
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  const last = tiles[tiles.length - 1];
  const lone = tiles.length === 1;
  if (!lone || res.up || (!last.ok && !last.paved)) {
    const [x, y] = iso(last.at[0] + 0.5, last.at[1] + 0.5);
    const off = tiles.filter((t) => !t.ok && !t.paved).length;
    const text = res.up ? (res.n ? `Take up ${res.n} · +${-res.cost} 🎟` : res.why)
      : res.n ? `${res.n} × ${priceOf(WALK)} 🎟 = ${res.cost}${off ? ` · ${off} can't` : ''}` : res.why || "Can't";
    tag(ctx, x, y - 34, 1, text, res.up ? '#f5963c' : res.n ? '#6ee678' : '#f05a50');
  }
  ctx.restore();
}

/** What's laid since the backdrop was last kept (the walkways' version), for backdropKey. */
const walkVersion = () => { index(); return WALK_V; };

export { PAVED_PACE, tileKey, keyTile, index, clash, newId, walkSiteAt, layItems, removeItems, walkwayOf, groundItem,
  pavedSet, paved, walkTile, walkSquares, walkOpen, drawWalks, drawWalkGhost, walkVersion };
