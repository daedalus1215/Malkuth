// Where each ride stands: a slot round its area's hall, or where you put it.
// (Moved out of themes/park.js as it was: see its head for the whole park.)
import { iso } from '../../../draw.js';
import { RIDES, SLOTS, rideOf, rideAt } from './buildings.js';
import { ensure, sprite } from './sprites.js';
import { titleOf, itemSiteAt, drawItemGhost } from './items.js';
import { railway, onRail } from './railway.js';
import { clash } from './walkways.js';
import { onGate, GATE_WHY } from './gate.js';
import { BOUND_WHY, onBoundary } from './boundary.js';
import { bandOf } from './carry.js';

// ---------- where each ride stands: a slot round its area's kiosk, or where you put it ----------
//
// A chat done with (closed, put to rest, asleep a week: lib/state.js rested) leaves its ride standing where it stood:
// it's put down there, as one you've moved (PLACED), so the park builds up over the days; the chats after it take the
// slots clear of it, and past those go round the area's outside.

// The top corner of each chat's ride where you've put it (Move ride, or placing a new chat's), by its session key, in
// tiles on the map — with a third 1 when it was put there on purpose outside its group's garden, as a town site's
// free (it stands there even in a group with a garden, until it walks in). Kept on the server with the town
// (lib/towns.js: rides), so every page has the same park, and in the browser for a page that opens before the server's is in.
const PLACED_STORE = 'malkuth.park.rides';
const PLACED = new Map((() => { try { return Object.entries(JSON.parse(localStorage.getItem(PLACED_STORE)) || {}); } catch { return []; } })());
const keepPlaced = () => { try { localStorage.setItem(PLACED_STORE, JSON.stringify(Object.fromEntries(PLACED))); } catch { /* no storage */ } };
// Which attraction each chat's ride is, where you've changed it (Change ride), by its session key: kept the same way.
const KINDS_STORE = 'malkuth.park.kinds';
const KINDS = new Map((() => { try { return Object.entries(JSON.parse(localStorage.getItem(KINDS_STORE)) || {}); } catch { return []; } })());
const keepKinds = () => { try { localStorage.setItem(KINDS_STORE, JSON.stringify(Object.fromEntries(KINDS))); } catch { /* no storage */ } };
let RIDE_SINK = null; // (the app's: posts to the server)
/** Takes the server's map (all of it, as every page's word) into mine; the first time, keeps any only this browser has. */
function adopt(mine, theirs, ok) {
  const before = JSON.stringify(Object.fromEntries(mine));
  const had = new Map(mine);
  mine.clear();
  for (const [k, v] of Object.entries(theirs || {})) if (ok(v)) mine.set(k, v);
  if (!RIDE_SINK) for (const [k, v] of had) if (!mine.has(k)) mine.set(k, v);
  return JSON.stringify(Object.fromEntries(mine)) !== before;
}
/** Where the rides stand ({ key: [x, y] }) and which each is ({ key: kind }) as the server has them. */
function adoptRides(rides, kinds) {
  if (!rides || typeof rides !== 'object') return false;
  const moved = adopt(PLACED, rides, (v) => Array.isArray(v) && (v.length === 2 || (v.length === 3 && v[2] === 1)));
  const swapped = adopt(KINDS, kinds, (v) => typeof v === 'string');
  keepPlaced();
  keepKinds();
  return moved || swapped;
}
/** From now on, each ride put down or changed goes to sink; any only this browser has go now. */
function syncRides(sink, rides, kinds) {
  RIDE_SINK = sink;
  const only = (m, theirs) => Object.fromEntries([...m].filter(([k]) => !(theirs && k in theirs)));
  const body = { rides: only(PLACED, rides), kinds: only(KINDS, kinds) };
  if (Object.keys(body.rides).length || Object.keys(body.kinds).length) sink(body);
}

/** Swaps e's ride for the next attraction (step -1: the one before), from those the sprites have. Returns its kind. */
function changeRide(e, step = 1) {
  if (!e?.a?.key || !ensure()) return null;
  const have = RIDES();
  if (have.length < 2) return null;
  const at = have.findIndex((r) => r.kind === rideOf(e).kind);
  const kind = have[(at + step + have.length) % have.length].kind;
  KINDS.set(e.a.key, kind);
  keepKinds();
  RIDE_SINK?.({ kinds: { [e.a.key]: kind } });
  return kind;
}
// A ride put down before its chat has a session key (a fresh launch: Claude Code has none till its first prompt),
// by the agent's id (its harness and pid, the same as long as it runs), in this page only, till the key turns up
const HELD = new Map();
/** Where e's ride was put, if anywhere. A held spot goes under its session key once it has one, and to the server. */
function placedOf(e) {
  if (!e?.a) return null;
  const held = HELD.get(e.id);
  if (held && e.a.key) {
    HELD.delete(e.id);
    if (!PLACED.has(e.a.key)) {
      PLACED.set(e.a.key, held);
      keepPlaced();
      RIDE_SINK?.({ rides: { [e.a.key]: held } });
    }
  }
  return e.a.key ? PLACED.get(e.a.key) : held || null;
}

const PITCH = 8; // tiles between neighbouring slots (a ride's takes, 7, and a tile)
const AREA_CELL = 25; // tiles an area's eight slots take (the theme's plotCell: the next area's that far on)
const SQUARE = [-4, -4, 5, 5]; // the square in the middle of the map, and a tile round it
const built = (box) => !!clash(box);
/** The ground of each ride that stands where it was put, other than e's, in plots (all the areas): its box, by takes. */
function placedRides(e, plots) {
  const out = [];
  for (const q of plots?.values?.() || []) {
    if (q.area) continue; // (a ride standing in a garden: its old put-down place is empty ground here)
    for (const o of q.ents || []) {
      if (o === e || o.station == null || o.gone != null) continue;
      const put = o.a?.key ? PLACED.get(o.a.key) : HELD.get(o.id);
      if (put) out.push(takes(put));
    }
  }
  return out;
}
/**
 * The i-th of an area's slots that nothing you've built stands on, nor a ride that was put there (a chat's ride that
 * wasn't put anywhere goes there); past the eight in the area (nine chats in one project), round its outside
 * (overflowSlot). plots: all the areas.
 */
function freeSlot(i, p, plots, e = null) {
  const put = p ? placedRides(e, plots) : [];
  const free = p ? SLOTS.filter(([x, y]) => { const b = takes([p.ox + x, p.oy + y]); return !built(b) && !put.some((q) => overlaps(b, q)); }) : SLOTS;
  if (i < free.length) return free[i];
  return overflowSlot(i - free.length, p || { key: null, ox: 0, oy: 0 }, plots);
}

/**
 * Where the n-th ride past an area's own slots goes: round the area's outside, on its two sides away from the square
 * (nothing's laid out toward it there: its path in, the square), ring by ring of 8-tile cells, nearest first, in the
 * first cells clear of every other area, the square, every other ride and everything you've built. In the area's
 * tiles, as a slot is. (Areas don't move to make room: rides you've put down and what you've built stay where they
 * are on the map.)
 */
function overflowSlot(n, p, plots = new Map()) {
  const sx = p.ox + AREA_CELL / 2 >= 0 ? 1 : -1; // (which way is away from the square)
  const sy = p.oy + AREA_CELL / 2 >= 0 ? 1 : -1;
  const others = [...plots.values()].filter((q) => q.key !== p.key);
  // (the rides standing now: every other area's, and this one's that were put somewhere; its own others are in its
  // slots, or are the ones being placed round it here)
  const ride = (o) => o.gx != null && o.gone == null && o.station != null;
  const rides = [...others.flatMap((q) => (q.ents || []).filter(ride)), ...(p.ents || []).filter((o) => ride(o) && placedOf(o))];
  const clear = (box) => !overlaps(box, SQUARE) && !built(box)
    && !others.some((q) => overlaps(box, [q.ox - 1, q.oy - 1, q.ox + AREA_CELL, q.oy + AREA_CELL]))
    && !rides.some((o) => { const [cx, cy] = rideAt(o); return overlaps(box, takes([cx - 1.5, cy - 1.5])); });
  let k = 0;
  for (let r = 1; r <= 6; r++) {
    // this ring's far column and far row of cells (the area's own are cells 0..2 each way)
    const fi = sx > 0 ? 2 + r : -r;
    const fj = sy > 0 ? 2 + r : -r;
    const cells = new Map();
    for (let j = Math.min(0, fj); j <= Math.max(2, fj); j++) cells.set(`${fi},${j}`, [fi, j]);
    for (let i = Math.min(0, fi); i <= Math.max(2, fi); i++) cells.set(`${i},${fj}`, [i, fj]);
    const ring = [...cells.values()].map(([i, j]) => [1 + PITCH * i, 1 + PITCH * j])
      .sort((a, b) => Math.hypot(a[0] - 10, a[1] - 10) - Math.hypot(b[0] - 10, b[1] - 10) || a[0] - b[0] || a[1] - b[1]);
    for (const [x, y] of ring) {
      if (!clear(takes([p.ox + x, p.oy + y]))) continue;
      if (k++ === n) return [x, y];
    }
  }
  return [1 + PITCH * (sx > 0 ? 9 : -7), 1 + PITCH * n]; // (nowhere near was clear: far out, in a row)
}

function stationAt(i, e, p, plots) {
  if (p?.area) { // (an area's rides stand where its group keeps them, or take its free slots in start order)
    const key = e?.a?.key;
    p.sites ||= {};
    let local = key ? p.sites[key] : null;
    if (!local) {
      const used = Object.values(p.sites).map((v) => `${v[0]},${v[1]}`);
      const free = SLOTS.filter(([x, y]) => {
        const b = takes([p.ox + x, p.oy + y]);
        if (built(b) || used.includes(`${x},${y}`)) return false;
        for (const q of plots?.values?.() || []) {
          if (q.key === p.key) continue;
          if (!q.area && overlaps(b, [q.ox + 1, q.oy + 1, q.ox + 4, q.oy + 5])) return false;
          for (const o of q.ents || []) {
            if (o.gx == null || o.gone != null || o.station == null) continue;
            const [cx, cy] = rideAt(o);
            if (overlaps(b, takes([cx - 1.5, cy - 1.5]))) return false;
          }
        }
        return true;
      });
      const spot = free[0] || overflowSlot(0, p, plots);
      local = [spot[0], spot[1]];
      if (key) { p.sites[key] = local; (p.newSites ||= {})[key] = local; }
    }
    return { at: [local[0] + 1, local[1] + 2.6], deck: [local[0] - 1, local[1] - 1, local[0] + 4, local[1] + 3] };
  }
  let put = placedOf(e);
  if (!put && p && e?.a?.rested && e.a.key && e.gone == null) { // (done with: its ride stays standing where it stood, put down there for good; not one on its way out)
    const [x, y] = e.gx != null ? [e.gx - 1, e.gy - 2.6] : (([fx, fy]) => [p.ox + fx, p.oy + fy])(freeSlot(slotIndex(i, e, p), p, plots, e));
    put = [Math.round(x), Math.round(y)];
    placeSite(e, put);
  }
  const [x, y] = put && p ? [put[0] - p.ox, put[1] - p.oy] : freeSlot(slotIndex(i, e, p), p, plots, e);
  // (its deck runs on round its sides and back, a boardwalk under its arcade of stalls)
  return { at: [x + 1, y + 2.6], deck: [x - 1, y - 1, x + 4, y + 3] };
}

/**
 * Which of the area's free slots station i takes: its station, less those before it of chats done with, whose rides
 * stand where they stood (so the chats after them fill in from the first slot clear of them).
 */
const slotIndex = (i, e, p) => i - (p?.ents || []).filter((o) => o !== e && o.a?.rested && o.station != null && o.station < i).length;

/**
 * The ground a ride and its stalls take, from its top corner: its 3 x 3, the stalls' ring round it and its front, and a
 * tile of grass all round (so two rides side by side have two tiles between their stalls, to walk). 7 x 7.
 */
const takes = ([x, y]) => [x - 2, y - 2, x + 5, y + 5];
const overlaps = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

/**
 * Where agent e's ride would go if put down at grid point at (its middle there, snapped to the tiles): { spot: its
 * top corner, ok, why }. Not on a path or the square, nor off the map, nor over another ride, its stalls, or a kiosk.
 */
function siteAt(e, at, ctx) {
  if (ctx.item) return itemSiteAt(at, ctx);
  const { plots, ground } = ctx;
  const spot = [Math.round(at[0] - 1.5), Math.round(at[1] - 1.5)];
  const mine = takes(spot);
  for (let x = spot[0]; x < spot[0] + 3; x++) {
    for (let y = spot[1]; y < spot[1] + 4; y++) { // (and the row in front, for its gate)
      const g = ground(x, y);
      if (!g) return { spot, ok: false, why: 'Off the edge of the park' };
      if (g === 'path' || g === 'plaza') return { spot, ok: false, why: 'Not on a path' };
    }
  }
  for (const p of plots.values()) {
    if (overlaps(mine, [p.ox + 1, p.oy + 1, p.ox + 4, p.oy + 5])) return { spot, ok: false, why: "That's the kiosk" };
    for (const o of p.ents || []) {
      if (o === e || ctx.skip?.has(o) || o.gx == null || o.gone != null || o.station == null) continue; // (rides only: no subagent; none lifted with it)
      const [cx, cy] = rideAt(o);
      if (overlaps(mine, takes([cx - 1.5, cy - 1.5]))) return { spot, ok: false, why: 'Too close to another ride' };
    }
  }
  const there = clash(mine);
  if (there) return { spot, ok: false, why: `That's your ${titleOf(there.kind).toLowerCase()}` };
  const gate = onGate(mine);
  if (gate) return { spot, ok: false, why: GATE_WHY[gate] };
  if (railway() && onRail(railway(), mine)) return { spot, ok: false, why: "That's the railway" };
  if (onBoundary([spot[0], spot[1], spot[0] + 3, spot[1] + 4])) return { spot, ok: false, why: BOUND_WHY }; // (the squares it stands on)
  return { spot, ok: true };
}

/** Puts e's ride at spot (its top corner), free (on purpose outside its garden) if o.free; the world lays the park out again. */
function placeSite(e, spot, o = {}) {
  if (!e?.a) return false;
  if (!e.a.key) { HELD.set(e.id, spot); return true; } // (no session yet: held, by the agent, till there is)
  const put = o?.free === true ? [spot[0], spot[1], 1] : [spot[0], spot[1]];
  PLACED.set(e.a.key, put);
  keepPlaced();
  RIDE_SINK?.({ rides: { [e.a.key]: put } });
  return true;
}
/** Whether e's ride was put somewhere on purpose (a free place), standing there even in a group with a garden. */
const agentFreeOf = (e) => placedOf(e)?.[2] === 1;
/** Lets go of a ride's free hold (it joined a group with a garden, or the group gained one: it walks in, its old place kept). */
function clearFreePlace(key) {
  const put = key && PLACED.get(key);
  if (!put || put[2] !== 1) return;
  const spot = [put[0], put[1]];
  PLACED.set(key, spot);
  keepPlaced();
  RIDE_SINK?.({ rides: { [key]: spot } });
}

// ---------- the building drag (docs/specs/chat-list.md §9.3): the chat's ride moved, kept here as a ride put down is ----------

/** Where e's ride stands now, as its footprint: { spot (its top corner), foot }. */
const agentFootprint = (e) => { const [cx, cy] = rideAt(e); return { spot: [cx - 1.5, cy - 1.5], foot: 3 }; };
/**
 * Where e's ride would go, lifted and let go at grid point at (the world's agentSiteAt, as siteAt has it): { spot, ok,
 * why, foot, box (the ground it takes), here (where it stands already) }. o: { ground (what each square is), skip (the
 * rest of a set lifted with it) }.
 */
function agentSiteAt(e, at, plots, o = {}) {
  if (o.block?.area) { // (a ride dragged within its area's ground, its own garden passed as the block)
    const p = o.block?.area ? o.block : plots.get(e.areaKey);
    const spot = [Math.round(at[0] - 1.5), Math.round(at[1] - 1.5)];
    if (!p) return { spot, ok: false, why: 'Too far from its area', foot: 3 };
    const [x, y] = agentFootprint(e).spot;
    const here = Math.hypot(spot[0] - x, spot[1] - y) < 1;
    const hit = slotForArea(p, spot, plots, o.skip);
    if (hit) return { spot, ok: false, why: hit, foot: 3, box: takes(spot) };
    if (here) return { spot, ok: false, why: 'It stands there already', foot: 3, box: takes(spot), here: true };
    const [cx, cy] = [spot[0] + 1.5, spot[1] + 1.5];
    const groundAt = o.ground || (() => null);
    if (!groundAt(Math.floor(cx), Math.floor(cy))) return { spot, ok: false, why: 'Off the edge of the park', foot: 3 };
    return { spot, ok: true, why: null, foot: 3, box: takes(spot), at: [spot[0] - p.ox, spot[1] - p.oy] };
  }
  const r = siteAt(e, at, { plots, ground: o.ground || (() => null), skip: o.skip });
  const [x, y] = agentFootprint(e).spot;
  const here = r.ok && Math.hypot(r.spot[0] - x, r.spot[1] - y) < 1; // (a ride on its slot stands between the tiles)
  return { ...r, ...(here ? { ok: false, why: 'It stands there already', here } : {}), foot: 3, box: takes(r.spot) };
}
/** What keeps e's ride where it is (where it was put, marker and all, or null: its slot), to put back with restoreAgentPlace. */
const agentPlaceOf = (e) => (e?.a?.key && PLACED.get(e.a.key)?.slice()) || null;
/** A move undone: e's ride back where it was put, or (none) on its slot again. */
function restoreAgentPlace(e, place) {
  const key = e?.a?.key;
  if (!key || e.areaKey) return;
  if (place) PLACED.set(key, place);
  else PLACED.delete(key);
  keepPlaced();
  RIDE_SINK?.({ rides: { [key]: place || null } });
}
/** Where a ride of area p moved to spot would sit, or why not: its area's slots/block and the fields round it. */
function slotForArea(p, spot, plots, skip) {
  const box = takes(spot);
  for (const q of plots?.values?.() || []) {
    if (q.key === p.key) continue;
    if (overlaps(box, [q.ox, q.oy, q.ox + 10, q.oy + 10])) return `That's another project's ${p.area ? q.name : 'area'}`;
  }
  if (overlaps(box, [-4, -4, 5, 5])) return 'That\'s the square';
  for (const o of p.ents || []) {
    if (skip?.has(o) || o.gone != null || o.station == null) continue;
    const [cx, cy] = rideAt(o);
    if (overlaps(box, takes([cx - 1.5, cy - 1.5]))) return 'Too close to another ride';
  }
  const d = [spot[0] - p.ox, spot[1] - p.oy];
  const near = SLOTS.some(([x, y]) => Math.abs(x - d[0]) < 1 && Math.abs(y - d[1]) < 1);
  const [cx, cy] = [spot[0] + 1.5, spot[1] + 1.5];
  const areaBox = [p.ox - 10, p.oy - 10, p.ox + 20, p.oy + 20];
  if (!near && !(cx >= areaBox[0] && cx <= areaBox[2] && cy >= areaBox[1] && cy <= areaBox[3])) return 'Too far from its area';
  const there = clash(box);
  if (there) return `Your ${titleOf(there.kind).toLowerCase()} is there`;
  return null;
}
/** Where an area's ride moved to spot (absolute top corner): kept on its area, not the town's rides. */
function moveAgentToArea(e, corner, p) {
  const key = e?.a?.key;
  if (!key || !p?.area) return false;
  p.sites ||= {};
  const local = [corner[0] - p.ox, corner[1] - p.oy];
  p.sites[key] = local;
  (p.newSites ||= {})[key] = local;
  clearFreePlace(key); // (back in the garden: a free ride place no longer holds it out)
  return true;
}

/** While choosing where a ride goes: its ground outlined, and the ride itself, faint, green where it can go. */
function drawGhost(ctx, e, spot, ok, o = {}) {
  if (o.item) return drawItemGhost(ctx, o.item, spot, ok, o.res);
  if (!ensure() || !e) return;
  const [x, y] = spot;
  const corners = [iso(x, y), iso(x + 3, y), iso(x + 3, y + 3), iso(x, y + 3)];
  ctx.save();
  ctx.beginPath();
  corners.forEach(([a, b], i) => ctx[i ? 'lineTo' : 'moveTo'](a, b));
  ctx.closePath();
  ctx.fillStyle = ok ? 'rgba(110,230,120,0.22)' : 'rgba(240,90,80,0.22)';
  ctx.fill();
  ctx.setLineDash([8, 5]);
  ctx.lineWidth = 2;
  ctx.strokeStyle = ok ? 'rgba(110,230,120,0.95)' : 'rgba(240,90,80,0.95)';
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha *= 0.55;
  const [sx, sy] = iso(x + 1.5, y + 1.5);
  sprite(ctx, rideOf(e).kind, 'idle', sx, sy, ok ? bandOf(e) : '#c04040', 1, { group: rideOf(e).kind });
  ctx.restore();
}

export { PLACED, keepPlaced, KINDS, RIDE_SINK, adoptRides, syncRides, changeRide, HELD, placedOf, AREA_CELL, freeSlot,
  stationAt, takes, overlaps, siteAt, placeSite, drawGhost, agentFootprint, agentSiteAt, agentPlaceOf, restoreAgentPlace, agentFreeOf, clearFreePlace, moveAgentToArea };
