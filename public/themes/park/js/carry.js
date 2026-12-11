// What guests carry (PARK.md: What guests carry): what they bought at a stall.
// (Moved out of themes/park.js as it was: see its head for the whole park.)
import { iso, hash, clamp } from '../../../draw.js';
import { dim } from '../../../fieldguide/dim.js';
import { BUSY, SLEEP_GREY } from './buildings.js';
import { S } from './sprites.js';
import { isRideKind, ownOf } from './items.js';
import { railway, trainOf } from './railway.js';
import { NOW } from './tick.js';
import { stallsOf } from './rides.js';
import { CROWD_MAX, CROWDS, rng, areaOf, spotIn, guest, pickGoal, boardAndUnload, moveCrowd } from './crowd.js';
import { drawGuest } from './gate.js';

// ---------- what guests carry: what they bought at a stall (PARK.md: The crowd) ----------
//
// A guest that goes to an open stall's counter and stands there comes away with what it sells: an ice cream, a hot
// dog or a drink (eaten or drunk up over a minute or so), a map (looked at a while, then put away), a book, a prize
// from the games (a teddy), a hard hat from the workshop (worn all its visit) or a balloon from the balloon stall (held
// till it goes home; now and then one lets go, and the balloon floats off up over the park). The tickets, the info
// desk and the finder sell nothing to carry. Drawn in the page, small, on the side it faces (behind it, its back to
// you); its own random numbers (c.carry), so the crowd's own walks go as they did.
const CARRY = { // seconds it's carried: [least, most], or null for the rest of its visit
  icecream: [30, 50], hotdog: [25, 40], drinks: [40, 70], maps: [12, 20], books: [60, 120], games: null, workshop: null, balloons: null,
};
const LET_GO = 0.06; // the chance a guest lets go of its balloon, each time it sets off somewhere new
const BALLOON_COLORS = ['#e0623e', '#3f6fd8', '#e6b422', '#d0507a', '#4aa84a', '#9a4fd0', '#2aa39a', '#f2f2f2'];
const SCOOPS = ['#f6d6e0', '#fff3d6', '#8a5a3c', '#c9e8b0', '#f2b5a0'];
const LOOSE = []; // balloons let go of, floating up: { x, y (where it was, on the map's picture), t0, color, drift }
const LOOSE_SECS = 9;
/** A guest setting off somewhere new: what it bought at the counter it stood at, in its hand; what's done with, gone. */
function carryOn(c, g) {
  const r = c.carry || (c.carry = rng(hash(`${c.key}:carry`)));
  // what it had: eaten, drunk or put away in its time; a balloon, now and then, let go of
  if (g.holding?.until != null && NOW >= g.holding.until) g.holding = null;
  if (g.holding?.kind === 'balloons' && r() < LET_GO) { // off it goes
    const [x, y] = iso(g.x, g.y);
    LOOSE.push({ x: x + 6, y: y - 34, t0: NOW, color: g.holding.color, drift: (r() - 0.5) * 10 });
    if (LOOSE.length > 30) LOOSE.shift();
    g.holding = null;
  }
  // and what it's just bought, if it stood at the counter
  if (g.buying && g.mode === 'stay') {
    const secs = CARRY[g.buying];
    const colors = g.buying === 'icecream' ? SCOOPS : BALLOON_COLORS;
    g.holding = { kind: g.buying, at: NOW, until: secs ? NOW + secs[0] + r() * (secs[1] - secs[0]) : null, color: colors[Math.floor(r() * colors.length)] };
  }
  g.buying = null;
}
/**
 * What guest g carries, at (x, y) its feet (1x pixels), facing dir: part 'hand' (what's in its hand), 'over' (what's
 * over its head: a balloon, a hat), or 'all'. at: under Field guide, the Figure's hands and head on the screen and
 * the side it faces (people.js), which it's held by instead of the strips' fixed places; its hard hat is the Figure's
 * own, in its kit.
 */
function drawCarry(ctx, g, x, y, dir, moving, part, at = null) {
  const h = g.holding;
  const side = at ? at.side : dir === 0 || dir === 1 ? 1 : -1; // (the screen side it's facing)
  const bob = at ? 0 : moving ? Math.sin(g.ph * Math.PI) * 0.6 : 0;
  // (its hand: the strips', or the Figure's on the side it faces)
  const held = at && ((at.handR[0] - at.handL[0]) * side >= 0 ? at.handR : at.handL);
  const hx = held ? held[0] : x + side * 5;
  const hy = held ? held[1] : y - 10 + bob;
  const top = at ? at.head[1] : y - 24; // (the top of its head)
  if (at && h.kind === 'workshop') return; // (its hard hat: the Figure wears it)
  const hand = part !== 'over';
  const over = part !== 'hand';
  const left = h.until == null ? 1 : clamp((h.until - NOW) / Math.max(1, h.until - h.at), 0, 1); // (how much is left)
  ctx.save();
  if (h.kind === 'balloons' && over) {
    const sway = Math.sin(NOW * 1.3 + g.ph) * 1.5;
    const [bx, by] = at ? [hx + side + sway, top - 7] : [x + side * 6 + sway, y - 33 + bob * 0.5];
    ctx.strokeStyle = dim('rgba(60,60,60,0.8)');
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.quadraticCurveTo(hx + sway * 0.5, (hy + by) / 2, bx, by + 4.5);
    ctx.stroke();
    balloon(ctx, bx, by, h.color);
  } else if (h.kind === 'workshop' && over) { // a hard hat
    ctx.fillStyle = dim('#f2c230');
    ctx.beginPath();
    ctx.ellipse(x, y - 23.2, 3.4, 2.2, 0, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(x - 4.2, y - 23.4, 8.4, 0.9);
  } else if (hand) {
    if (h.kind === 'icecream') {
      ctx.fillStyle = dim('#d9a55b');
      ctx.beginPath();
      ctx.moveTo(hx - 1.3, hy - 1);
      ctx.lineTo(hx + 1.3, hy - 1);
      ctx.lineTo(hx, hy + 2.6);
      ctx.fill();
      if (left > 0.15) { ctx.fillStyle = dim(h.color); ctx.beginPath(); ctx.arc(hx, hy - 1.4, 0.7 + 1.0 * left, 0, Math.PI * 2); ctx.fill(); }
    } else if (h.kind === 'hotdog') {
      ctx.fillStyle = dim('#e0b170');
      ctx.fillRect(hx - 2.4 * Math.max(0.4, left), hy - 1, 4.8 * Math.max(0.4, left), 1.8);
      ctx.fillStyle = dim('#a8432c');
      ctx.fillRect(hx - 2.8 * Math.max(0.4, left), hy - 1.2, 5.6 * Math.max(0.4, left), 0.9);
    } else if (h.kind === 'drinks') {
      ctx.fillStyle = dim('#f4f1ea');
      ctx.fillRect(hx - 1.1, hy - 2, 2.2, 3);
      ctx.fillStyle = dim('#d8453a');
      ctx.fillRect(hx - 1.1, hy - 1, 2.2, 0.8);
      ctx.strokeStyle = dim('#d8453a');
      ctx.lineWidth = 0.5;
      ctx.beginPath(); ctx.moveTo(hx + 0.3, hy - 2); ctx.lineTo(hx + 0.9, hy - 3.6); ctx.stroke();
    } else if (h.kind === 'maps') { // held open before it
      const my = at ? top + 12.5 : y - 14 + bob; // (before its chest)
      ctx.fillStyle = dim('#efe4c2');
      ctx.fillRect(x + side * 1.5 - 3, my, 6, 4);
      ctx.fillStyle = dim('#7aa35a');
      ctx.fillRect(x + side * 1.5 - 2, my + 1, 2, 1.5);
      ctx.fillStyle = dim('#5b8fc9');
      ctx.fillRect(x + side * 1.5 + 0.5, my + 1.8, 1.6, 1.2);
    } else if (h.kind === 'books') {
      ctx.fillStyle = dim('#8a3b2e');
      ctx.fillRect(hx - 1.2, hy - 1.6, 2.4, 3.2);
      ctx.fillStyle = dim('#efe4c2');
      ctx.fillRect(hx - 1.2, hy - 1.6, 0.6, 3.2);
    } else if (h.kind === 'games') { // a teddy
      ctx.fillStyle = dim('#a0683c');
      for (const [ex, ey, r] of [[-1.3, -3.1, 0.8], [1.3, -3.1, 0.8], [0, -2, 1.6], [0, 0.6, 2]]) { ctx.beginPath(); ctx.arc(hx + ex, hy + ey, r, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = dim('#e6c49a');
      ctx.beginPath(); ctx.arc(hx, hy - 1.6, 0.7, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}
/** A balloon at (x, y) its middle: colour, a highlight, its knot. */
function balloon(ctx, x, y, color) {
  ctx.fillStyle = dim(color);
  ctx.beginPath();
  ctx.ellipse(x, y, 3.2, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x - 0.8, y + 4.6);
  ctx.lineTo(x + 0.8, y + 4.6);
  ctx.lineTo(x, y + 3.6);
  ctx.fill();
  ctx.fillStyle = dim('rgba(255,255,255,0.55)');
  ctx.beginPath();
  ctx.ellipse(x - 1.1, y - 1.5, 0.9, 1.3, -0.4, 0, Math.PI * 2);
  ctx.fill();
}
/** The balloons let go of, rising and drifting off over the park, smaller as they go, gone in LOOSE_SECS. */
function drawLoose(ctx) {
  for (let i = LOOSE.length - 1; i >= 0; i--) {
    const b = LOOSE[i];
    const age = NOW - b.t0;
    if (age > LOOSE_SECS || age < 0) { LOOSE.splice(i, 1); continue; }
    const k = 1 - (age / LOOSE_SECS) * 0.6;
    ctx.save();
    ctx.globalAlpha *= clamp((LOOSE_SECS - age) / 2, 0, 1);
    ctx.translate(b.x + b.drift * age + Math.sin(age * 1.7) * 2, b.y - age * 16);
    ctx.scale(k, k);
    ctx.strokeStyle = dim('rgba(60,60,60,0.6)');
    ctx.lineWidth = 0.6;
    ctx.beginPath(); ctx.moveTo(0, 4.5); ctx.quadraticCurveTo(1.5, 9, -0.5, 13); ctx.stroke();
    balloon(ctx, 0, 0, b.color);
    ctx.restore();
  }
}

/**
 * An area's crowd a step on, to the world's clock (NOW): made the first time, with a few guests about (two for the
 * place, two more for each ride running), and from then on as its rides load and unload.
 */
function stepCrowd(p) {
  const A = areaOf(p);
  // the rides of yours on its ground, that its guests ride (one on two areas' is the first's to have it)
  A.own = [];
  for (const it of A.items) {
    if (!isRideKind(it.kind)) continue;
    const o = ownOf(it.id, it);
    if (o.crowd !== p.key && o.seen != null && NOW - o.seen <= 1) continue;
    o.crowd = p.key;
    o.seen = NOW;
    A.own.push(o);
  }
  // the railway station on its ground: its guests ride the train (on two areas', the first to step it keeps it)
  A.train = null;
  const st = A.items.find((it) => it.kind === 'station');
  if (st && railway()) {
    const o = trainOf(st.id, st);
    if (o.crowd === p.key || o.seen == null || NOW - o.seen > 1) { o.crowd = p.key; o.seen = NOW; A.train = o; }
  }
  let c = CROWDS.get(p.key);
  if (!c) {
    c = { key: p.key, guests: [], t: NOW, rand: rng(hash(p.key)), rides: new Map() };
    CROWDS.set(p.key, c);
    const running = A.rides.filter((e) => BUSY.has(e.a?.vs || e.a?.state)).length;
    for (let i = 0, n = Math.min(CROWD_MAX, 4 + 2 * running + 3 * A.rides.length + 2 * A.own.length); i < n; i++) {
      const g = guest(c, spotIn(c, A), 'roam');
      g.born -= c.rand() * g.stay * 0.8; // (not all going home at once)
      pickGoal(c, A, g);
      c.guests.push(g);
    }
  }
  c.A = A; // (its ground as it is now, and its door: where visitors from another area come in)
  const dt = clamp(NOW - c.t, 0, 0.1);
  c.t = NOW;
  if (dt > 0) {
    boardAndUnload(c, A, dt);
    moveCrowd(c, A, dt);
  }
  return c;
}

/** An area's stalls and its crowd, each at its own depth. */
function plotScenery(p) {
  if (S.state !== 'ready' || !p.ents?.length) return [];
  const out = [];
  for (const e of p.ents) if (e.gx != null) out.push(...stallsOf(e, e.a.vs === 'asleep' ? SLEEP_GREY : bandOf(e)));
  for (const g of stepCrowd(p).guests) out.push({ d: g.x + g.y + 0.05, draw: (ctx) => drawGuest(ctx, g) });
  return out;
}

// the chat's model colour, worked out as the world's modelColor does it from this theme's bands (no modelBand here)
const BAND_LIST = ['#e0623e', '#3f6fd8', '#2aa39a', '#9a4fd0', '#e6b422', '#d0507a', '#4aa84a', '#e08a2a'];
const DEFAULT_BAND = '#8a8f9a';
const bandOf = (e) => (e.a?.model ? BAND_LIST[hash(e.a.model) % BAND_LIST.length] : DEFAULT_BAND);

export { CARRY, LET_GO, LOOSE, carryOn, drawCarry, drawLoose, stepCrowd, plotScenery, BAND_LIST, DEFAULT_BAND, bandOf };
