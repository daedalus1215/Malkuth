// The freight railway's goods trains (the track, its lines and the way along them: rail.js), and what stands by the
// line: a goods shed at each end of a line long enough for a train, buffer stops at the end of one too short, and
// at each level crossing its barriers and lights, one either side of the line across the lane coming to it.
//
// Each line of six squares or more has its own train: a diesel and its wagons (containers on flats, tanks, hoppers,
// vans). It waits in the shed at one end, then comes out, gets up to speed and runs the line into the shed at the far
// end; the next time, back the other way. A loop has no ends: its train stands at a halt on it and goes once round.
// Every 80 s, or 35 s while agents are at work, and the more at work the longer the train (two wagons and one for
// each, up to eight). A crossing's barriers come down as a train comes near and lift once it's by; the cars, buses
// and lorries coming to it wait at the line (traffic.js).
import { iso, hash, clamp, ellipse, glow, shade, softShadow } from '../../../draw.js';
import { stroke, inkOf, lineWidth } from '../../../fieldguide/ink.js';
import { DARK } from './light.js';
import { dim } from '../../../fieldguide/dim.js';
import { fbox, onFace, frameOf } from './frame.js';
import { CONTAINERS } from './works.js';
import { lines, routeAt, MIN_TRAIN } from './rail.js';
import { onWear } from '../../../townflow/wear.js';

const SPEED = 1.5;     // squares a second, at speed
const PICKUP = 3;      // squares it takes to get up to speed, from standing (and a loop's train to stop)
const DOOR = 0.82;     // how far into a line's end square its shed's door is, from the line's very end
const FIRST = 4;       // seconds from a line being laid (or changed) to its first train
const GAP = [80, 35];  // seconds from one train in to the next out: with nobody at work, and with someone
const APPROACH = 4;    // squares ahead of a train its crossings' barriers come down
const CLEAR = 0.4;     // and past its last wagon they lift
const ARM_S = 1.3;     // seconds a barrier takes to come down, or go up
const MOST_WAGONS = 8;
const LOCO = 1.0;      // a diesel's length, in squares
const WAGON = 0.84;    // a wagon's
const COUPLE = 0.08;   // between them
const BOGIE = 0.3;     // its bogies, from its middle: it's set on the way along the line by them, so it follows a curve
/** How many wagons a train has, with busy agents at work. */
const wagonsFor = (busy) => clamp(2 + busy, 2, MOST_WAGONS);
/** How long from one train going in to the next coming out, with busy agents at work. */
const gapFor = (busy) => GAP[busy > 0 ? 1 : 0];
const LIVERY = ['#2f6b4f', '#b8432f', '#2e5f9e', '#d07a2a']; // (a line's diesels: green, red, blue, orange)
const liveryOf = (id) => LIVERY[hash(`line:${id}`) % LIVERY.length];

/** The make-up of the nth train on line id, with busy agents at work: [{ kind, len, at (its middle, back from the train's front), col, two }], and its length. */
function makeUp(id, n, busy, most = MOST_WAGONS) {
  const cars = [{ kind: 'loco', len: LOCO, col: liveryOf(id) }];
  for (let k = 0; k < Math.min(wagonsFor(busy), most); k++) {
    const h = hash(`${id}:${n}:${k}`);
    const r = h % 10;
    const kind = r < 5 ? 'flat' : r < 7 ? 'tank' : r < 9 ? 'hopper' : 'van';
    const col = kind === 'flat' ? CONTAINERS[(h >>> 4) % CONTAINERS.length] : kind === 'tank' ? ['#30343b', '#dcd7cc', '#4f7a5a'][(h >>> 4) % 3]
      : kind === 'hopper' ? '#6d5847' : '#8b3d2f';
    cars.push({ kind, len: WAGON, col, two: kind === 'flat' && (h >>> 8) % 3 === 0 ? CONTAINERS[(h >>> 11) % CONTAINERS.length] : null });
  }
  let s = 0;
  for (const c of cars) { c.at = s + c.len / 2; s += c.len + COUPLE; }
  return { cars, len: s - COUPLE };
}

// each line's train, by its id: { sig (the line it's on, as it was), dir (a line's: 1, from its first end; -1, back),
// r (its front, how far along its run), run (on the move), due (seconds till it goes), n (its run's number), cars, len }
const TRAINS = new Map();
// each crossing's barriers, by its id: how far down they are (0 up, 1 down), and whether they're coming down
const ARMS = new Map();
let AT_WORK = 0;
let NOW = 0; // (the frame's time, for the lights' flashing)

/** A loop's train's place to stand, its front this far round from the line's start: clear of every crossing on it. */
function haltOf(line, len) {
  for (let s = len + 0.3; s < line.L + len; s += 0.5) {
    if (line.crossings.every((c) => [-1, 0, 1].every((k) => s + 0.5 < c.s0 + k * line.L || s - len - 0.5 > c.s1 + k * line.L))) return s;
  }
  return len + 0.3;
}
/** A new train for line (its first, or the line's changed): a line's in its shed, its first out in a moment; a loop's standing at its halt. */
function trainFor(line, busy, was) {
  const T = { sig: line.sig, dir: 1, r: 0, run: false, due: FIRST, n: was?.n ?? 0, cars: [], len: 0 };
  if (line.loop) {
    const fit = Math.max(0, Math.floor((line.L - LOCO - 1.2) / (WAGON + COUPLE)));
    Object.assign(T, makeUp(line.id, T.n, busy, fit));
    T.r = T.halt = haltOf(line, T.len);
  }
  return T;
}
/** Where a train's run ends: a line's, its last wagon into the far shed; a loop's, once round to its halt again. */
const endOf = (T, line) => (line.loop ? T.halt + line.L : line.L - DOOR + T.len + 0.05);
/** Where on line a train's run is r along it: how far along the line (a line's run back the other way, from its far end). */
const sOf = (T, line, r) => (line.loop || T.dir > 0 ? r : line.L - r);

/**
 * The trains on dt seconds, with busy agents at work: each line long enough has one; it waits its time (sooner if
 * agents start work), comes out, runs, and goes in (a loop's, once round); its crossings' barriers come down ahead of
 * it, and go up behind.
 */
function stepTrains(dt, busy, t = NOW + dt) {
  NOW = t;
  AT_WORK = busy;
  const live = lines().filter((l) => l.squares.length >= MIN_TRAIN);
  const ids = new Set(live.map((l) => l.id));
  for (const id of [...TRAINS.keys()]) if (!ids.has(id)) TRAINS.delete(id);
  const shut = new Set();
  for (const line of live) {
    let T = TRAINS.get(line.id);
    if (!T || T.sig !== line.sig) TRAINS.set(line.id, (T = trainFor(line, busy, T)));
    if (!T.run) {
      T.due = Math.min(T.due - dt, gapFor(busy));
      if (T.due <= 0) { // (off it goes: a line's made up afresh in its shed, as many wagons as there are agents at work)
        T.run = true;
        T.n++;
        if (!line.loop) { Object.assign(T, makeUp(line.id, T.n, busy)); T.r = DOOR; }
      }
    }
    if (T.run) {
      const from = line.loop ? T.halt : DOOR;
      const end = endOf(T, line);
      let v = SPEED * clamp(0.3 + (0.7 * (T.r - from)) / PICKUP, 0.3, 1);
      if (line.loop) v *= clamp(0.2 + (0.8 * (end - T.r)) / PICKUP, 0.2, 1);
      T.r = Math.min(end, T.r + v * dt);
      if (T.r >= end) {
        T.run = false;
        T.due = gapFor(busy);
        if (line.loop) T.r = T.halt;
        else T.dir = -T.dir;
      }
    }
    // its crossings: shut from a little before its front gets to one till its last wagon's by
    for (const c of line.crossings) {
      const [c0, c1] = line.loop || T.dir > 0 ? [c.s0, c.s1] : [line.L - c.s1, line.L - c.s0];
      const reps = line.loop ? [-1, 0, 1, 2].map((k) => k * line.L) : [0];
      const head = T.run ? APPROACH : 0;
      const on = (T.run || line.loop) && reps.some((o) => T.r + head > c0 + o && T.r - T.len - CLEAR < c1 + o);
      if (on) shut.add(c.id);
    }
  }
  // the barriers, toward down or up
  const all = new Set();
  for (const line of lines()) {
    for (const c of line.crossings) {
      all.add(c.id);
      const was = ARMS.get(c.id) ?? 0;
      const want = shut.has(c.id) ? 1 : 0;
      ARMS.set(c.id, want ? Math.min(1, was + dt / ARM_S) : Math.max(0, was - dt / ARM_S));
    }
  }
  for (const id of [...ARMS.keys()]) if (!all.has(id)) ARMS.delete(id);
  for (const id of shut) SHUT.add(id);
  for (const id of [...SHUT]) if (!shut.has(id)) SHUT.delete(id);
}
const SHUT = new Set(); // (the crossings a train's at or coming to, as of the last step)
/** How far down crossing id's barriers are: 0 up, 1 down. */
const armOf = (id) => ARMS.get(id) ?? 0;
/** Whether a crossing's closed to the road: a train's at it or coming, or its barriers aren't up yet. */
const closed = (id) => SHUT.has(id) || armOf(id) > 0.3;
/** The crossings closed to the road now, for the traffic: [{ axis, k, a0 }] (rail.js lineOf's). */
const closedCrossings = () => lines().flatMap((l) => l.crossings.filter((c) => closed(c.id)));

/** Line's train as its card tells it: { running, due (whole seconds), wagons } or null (too short for one). */
function trainOf(line) {
  const T = line && TRAINS.get(line.id);
  if (!T) return null;
  return { running: T.run, due: T.run ? 0 : Math.max(0, Math.ceil(T.due)), wagons: T.run || line.loop ? T.cars.length - 1 : wagonsFor(AT_WORK), loop: line.loop };
}
// ---------- drawing a train: each car a box set along the line by its bogies ----------

/**
 * A box turned along heading (ux, uy) round map point (cx, cy): from u0 to u1 along it, w either side, z0 to z1 up;
 * its faces toward you shaded by the way they face (as box() does its two), outlined.
 */
function obox(ctx, P, u0, u1, w, z0, z1, col) {
  if (u1 - u0 < 0.005) return;
  const { cx, cy, ux, uy } = P;
  const at = (u, v) => [cx + ux * u - uy * v, cy + uy * u + ux * v];
  const C = [at(u0, -w), at(u1, -w), at(u1, w), at(u0, w)];
  const out = [[uy, -ux], [ux, uy], [-uy, ux], [-ux, -uy]]; // (each side's way out: C[i] to C[i + 1])
  for (let i = 0; i < 4; i++) {
    const [nx, ny] = out[i];
    if (nx + ny <= 1e-6) continue;
    const f = clamp(0.66 + (0.18 * ny) / (nx + ny), 0.6, 0.88);
    const [a, b] = [C[i], C[(i + 1) % 4]];
    face(ctx, [iso(...a, z0), iso(...b, z0), iso(...b, z1), iso(...a, z1)], shade(col, f), col);
  }
  face(ctx, C.map((p) => iso(...p, z1)), col, col);
}
function face(ctx, pts, fill, ink) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  stroke(ctx, ink, 0.8);
}
/** The side of a car toward you (+1: its left, w out; -1: its right), or 0 end on. */
const nearSide = ({ ux, uy }) => (-uy + ux > 0.05 ? 1 : uy - ux > 0.05 ? -1 : 0);
/** A quad on the side of a car toward you, from u0 to u1 along it, z0 to z1 up (w: how far out its side is). */
function oside(ctx, P, w, u0, u1, z0, z1, fill) {
  const s = nearSide(P);
  if (!s || u1 - u0 < 0.005) return;
  const { cx, cy, ux, uy } = P;
  const at = (u) => [cx + ux * u - uy * w * s, cy + uy * u + ux * w * s];
  const [a, b] = [at(u0), at(u1)];
  ctx.beginPath();
  [iso(...a, z0), iso(...b, z0), iso(...b, z1), iso(...a, z1)].forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

/**
 * Car c of a train, its middle at P ({ cx, cy, ux, uy }: on the line, heading the way it goes), only what of it is
 * between lo and hi along it (from its middle: a shed's door cuts it off as it goes in or comes out). Its hit box.
 */
function drawCar(ctx, c, P, lo, hi, t, moving) {
  const h = c.len / 2;
  const cut = (u0, u1) => [Math.max(u0, lo), Math.min(u1, hi)];
  const box = (u0, u1, w, z0, z1, col) => { const [a, b] = cut(u0, u1); if (b > a) obox(ctx, P, a, b, w, z0, z1, col); };
  const [sx, sy] = iso(P.cx, P.cy);
  const [a0, a1] = cut(-h, h);
  if (a1 <= a0) return null;
  softShadow(ctx, sx + 3, sy + 2, 12 + 10 * (a1 - a0), 8, 0.26 * (1 - DARK * 0.5));
  const dark = dim('#3a3f48');
  box(-h + 0.04, h - 0.04, 0.13, 0.6, 2.2, dim('#24272d')); // (its bogies, wheels and all)
  box(-h, h, 0.15, 2.2, 3.6, dark); // (its frame)
  const col = dim(c.col);
  if (c.kind === 'loco') {
    const glass = DARK > 0.5 ? dim('#2b3a4c') : dim('#7fa6c2');
    box(-h + 0.03, h - 0.22, 0.12, 3.6, 11, col); // (its long hood)
    box(h - 0.22, h - 0.03, 0.155, 3.6, 14, col); // (its cab)
    box(h - 0.235, h - 0.015, 0.165, 14, 15.2, dim('#5d6470')); // (and its roof)
    box(h - 0.03, h, 0.1, 3.6, 8, dim('#f2c94c')); // (its nose, warning yellow)
    const [g0, g1] = cut(h - 0.19, h - 0.06);
    oside(ctx, P, 0.155, g0, g1, 9, 12.5, glass);
    const [s0, s1] = cut(-h + 0.05, h - 0.24);
    oside(ctx, P, 0.12, s0, s1, 5.2, 6.4, dim('#f2c94c')); // (its stripe)
    if (hi >= h) { // (its headlamp, at its front)
      const [lx, ly] = iso(P.cx + P.ux * h, P.cy + P.uy * h, 6);
      ellipse(ctx, lx, ly, 1.4, 1.4, DARK > 0.35 ? '#fff4c8' : dim('#f1f1ea'));
      if (DARK > 0.35) glow(ctx, ...iso(P.cx + P.ux * (h + 0.9), P.cy + P.uy * (h + 0.9), 2), 34, `rgba(255,236,180,${0.5 * DARK})`, 0.55);
    }
    if (moving && lo <= -0.1 && hi >= -0.1) { // (a puff of exhaust off its hood, at work)
      const [ex, ey] = iso(P.cx - P.ux * 0.1, P.cy - P.uy * 0.1, 11);
      for (let i = 0; i < 3; i++) {
        const k = (t * 1.6 + i / 3) % 1;
        ellipse(ctx, ex - k * 6, ey - 3 - k * 14, 2 + k * 4, 1.6 + k * 3, `rgba(${DARK > 0.5 ? '120,124,132' : '210,212,214'},${0.5 * (1 - k)})`);
      }
    }
  } else if (c.kind === 'flat') { // (a container on it, or two short ones)
    if (c.two) { box(-h + 0.03, -0.015, 0.15, 3.6, 11.4, col); box(0.015, h - 0.03, 0.15, 3.6, 11.4, dim(c.two)); }
    else box(-h + 0.03, h - 0.03, 0.15, 3.6, 11.4, col);
    ctx.strokeStyle = inkOf(shade(col, 0.84));
    ctx.lineWidth = lineWidth(0.6);
    const s = nearSide(P);
    if (s) { // (its ribs, down the side toward you)
      ctx.beginPath();
      for (let u = -h + 0.1; u < h - 0.06; u += 0.09) {
        if (u < lo || u > hi) continue;
        const [gx, gy] = [P.cx + P.ux * u - P.uy * 0.15 * s, P.cy + P.uy * u + P.ux * 0.15 * s];
        ctx.moveTo(...iso(gx, gy, 4.6));
        ctx.lineTo(...iso(gx, gy, 10.4));
      }
      ctx.stroke();
    }
  } else if (c.kind === 'tank') { // (a tank lying along it: a round-ended bar, lit along its top; its dome)
    const [u0, u1] = cut(-h + 0.1, h - 0.1);
    if (u1 > u0) {
      const end = (u) => iso(P.cx + P.ux * u, P.cy + P.uy * u, 8);
      ctx.beginPath();
      ctx.moveTo(...end(u0));
      ctx.lineTo(...end(u1));
      ctx.lineCap = 'round';
      ctx.lineWidth = 9.5 + 2 * lineWidth(0.7);
      ctx.strokeStyle = inkOf(col);
      ctx.stroke();
      ctx.lineWidth = 9.5;
      ctx.strokeStyle = shade(col, 0.82);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(...end(u0).map((v, i) => v - (i ? 2.6 : 0)));
      ctx.lineTo(...end(u1).map((v, i) => v - (i ? 2.6 : 0)));
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = shade(col, 1.12);
      ctx.stroke();
      if (lo <= 0 && hi >= 0) ellipse(ctx, ...iso(P.cx, P.cy, 13), 2.6, 1.6, shade(col, 0.95));
    }
  } else if (c.kind === 'hopper') { // (its sides, its load heaped in it)
    box(-h + 0.02, h - 0.02, 0.15, 3.6, 10.6, col);
    box(-h + 0.08, h - 0.08, 0.11, 10.6, 11.8, dim('#3b3632'));
  } else { // (a van: its body, its roof, its doors)
    box(-h + 0.02, h - 0.02, 0.155, 3.6, 11.6, col);
    box(-h + 0.01, h - 0.01, 0.165, 11.6, 12.4, dim('#c9c4b8'));
    const [d0, d1] = cut(-0.12, 0.12);
    oside(ctx, P, 0.156, d0, d1, 4.2, 11, shade(col, 0.72));
  }
  return { x0: sx - 26, y0: sy - 24, x1: sx + 26, y1: sy + 12 };
}

let TRAIN_STYLE = null; // (an era sheet's train, shed, buffers and crossing art; null: City's)
const useTrainArt = (style = null) => { TRAIN_STYLE = style; };

/** The trains on the lines, as things for the world to draw at their depth: [{ d, line, draw(ctx, t) -> hit }]. */
function trainItems() {
  const carFn = TRAIN_STYLE?.car || drawCar;
  const out = [];
  for (const line of lines()) {
    const T = TRAINS.get(line.id);
    if (!T || !T.cars.length || (!T.run && !line.loop)) continue;
    const [lo, hi] = line.loop ? [-Infinity, Infinity] : [DOOR, line.L - DOOR]; // (out of its sheds)
    for (const c of T.cars) {
      const rc = T.r - c.at; // (its middle, along its run)
      if (rc + c.len / 2 < lo || rc - c.len / 2 > hi) continue;
      const back = routeAt(line, sOf(T, line, rc - BOGIE));
      const front = routeAt(line, sOf(T, line, rc + BOGIE));
      const [cx, cy] = [(back[0] + front[0]) / 2, (back[1] + front[1]) / 2];
      const m = Math.hypot(front[0] - back[0], front[1] - back[1]) || 1;
      const P = { cx, cy, ux: (front[0] - back[0]) / m, uy: (front[1] - back[1]) / m };
      out.push({ d: cx + cy, line, draw: (ctx, t) => carFn(ctx, c, P, lo - rc, hi - rc, t, T.run) });
    }
  }
  return out;
}

// ---------- by the line: its sheds, its buffer stops, its crossings' barriers ----------

/** A goods shed over square at, its door on its front (toward the line, side): brick walls, a slate gable roof, the track in through its door. */
function drawShed(ctx, at, side) {
  const f = frameOf(at, 1, side);
  const brick = dim('#b7674f');
  const H = 19;
  const RIDGE = 29;
  fbox(ctx, f, 0.06, 0.08, 0.94, 0.97, H, { top: dim('#5d6b7a'), left: shade(brick, 0.84), right: shade(brick, 0.66) });
  const gable = (v) => face(ctx, [iso(...f(0.06, v), H), iso(...f(0.94, v), H), iso(...f(0.5, v), RIDGE)], shade(brick, side < 2 ? 0.84 : 0.72), brick);
  const slope = (u) => face(ctx, [iso(...f(u, 0.03), H - 0.5), iso(...f(u, 1), H - 0.5), iso(...f(0.5, 1), RIDGE + 0.5), iso(...f(0.5, 0.03), RIDGE + 0.5)],
    shade(dim('#5d6b7a'), u < 0.5 === (side === 0 || side === 3) ? 0.82 : 1.0), dim('#5d6b7a'));
  if (side < 2) gable(0.08); else gable(0.97);
  // its roof, the far slope first
  const near = (u) => { const [gx, gy] = f(u, 0.5); return gx + gy; };
  const us = [0.0, 1.0].sort((a, b) => near(a) - near(b));
  for (const u of us) slope(u);
  // its door, the track going in (on its front, toward you or not)
  onFace(ctx, f, side, 0.08, 0.24, 0.76, 0, 14, dim('#2a2522'));
  onFace(ctx, f, side, 0.08, 0.22, 0.78, 14, 15.5, shade(brick, 0.6));
  if (side < 2 && DARK > 0.3) glow(ctx, ...iso(...f(0.5, 0.02), 17), 22, `rgba(255,214,140,${0.35 * DARK})`);
}
/** Buffer stops at the end of square at, the line coming to them from its side: a red beam on its posts, its two buffers. */
function drawBuffers(ctx, at, side) {
  const f = frameOf(at, 1, side);
  const red = { top: dim('#d4513f'), left: dim('#b8432f'), right: dim('#93352a') };
  for (const u of [0.28, 0.72]) fbox(ctx, f, u - 0.04, 0.76, u + 0.04, 0.84, 5, { top: dim('#5d6470'), left: dim('#4f565f'), right: dim('#3d434e') });
  fbox(ctx, f, 0.2, 0.74, 0.8, 0.8, 3.5, red, 4.5);
  for (const u of [0.32, 0.68]) fbox(ctx, f, u - 0.05, 0.66, u + 0.05, 0.74, 2.2, { top: dim('#e8e4da'), left: dim('#cfc9bd'), right: dim('#b1aa9d') }, 5.2);
}

/**
 * Crossing c's barrier and lights on the near side of lane dir (of its street): its post on the kerb, its striped arm
 * across the lane coming to it (down by k: 0 up, 1 across), its red lamps flashing turn about while it's closed.
 */
function barrierOf(c) {
  const base = c.k * 12; // (its street's: its lanes the squares base + 6 and + 7 across)
  const L = 0.88; // (its arm, across a lane)
  if (c.axis === 'x') { // (a street along x; the line over it along y, from a0 to a0 + 1)
    return [
      { post: [c.a0 - 0.14, base + 8.04], arm: [0, -1] }, // (coming east, the lane y base + 7: before the line, its arm out from the far kerb)
      { post: [c.a0 + 1.14, base + 5.96], arm: [0, 1] }, // (coming west, the lane y base + 6)
    ].map((b) => ({ ...b, L }));
  }
  return [
    { post: [base + 5.96, c.a0 - 0.14], arm: [1, 0] }, // (coming south, the lane x base + 6)
    { post: [base + 8.04, c.a0 + 1.14], arm: [-1, 0] }, // (coming north, the lane x base + 7)
  ].map((b) => ({ ...b, L }));
}
function drawBarrier(ctx, b, k, on, t) {
  const [px, py] = b.post;
  const [x, y] = iso(px, py);
  const steel = dim('#5d6470');
  ctx.lineCap = 'round';
  ctx.strokeStyle = inkOf(steel);
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - 15);
  ctx.stroke();
  ctx.strokeStyle = steel;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // its arm, on its pivot: from standing up to across the lane
  const th = (Math.PI / 2) * (1 - k);
  const z = 8;
  const reach = b.L * Math.cos(th);
  const [ex, ey] = iso(px + b.arm[0] * reach, py + b.arm[1] * reach, z + b.L * 30 * Math.sin(th));
  const [qx, qy] = [x, y - z];
  ctx.lineWidth = 3.2;
  ctx.strokeStyle = inkOf('#e8e4da');
  ctx.beginPath();
  ctx.moveTo(qx, qy);
  ctx.lineTo(ex, ey);
  ctx.stroke();
  for (let i = 0; i < 5; i++) { // (striped red and white)
    ctx.strokeStyle = i % 2 ? dim('#f4f1ea') : dim('#c0392b');
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(qx + ((ex - qx) * i) / 5, qy + ((ey - qy) * i) / 5);
    ctx.lineTo(qx + ((ex - qx) * (i + 1)) / 5, qy + ((ey - qy) * (i + 1)) / 5);
    ctx.stroke();
  }
  // its lamps, side by side under a white cross
  rrect(ctx, x - 5, y - 13.5, 10, 4, dim('#2a2e36'));
  const flash = Math.floor(t * 2.6) % 2;
  for (const [i, dx] of [[0, -2.6], [1, 2.6]]) {
    const lit = on && flash === i;
    ellipse(ctx, x + dx, y - 11.5, 1.5, 1.5, lit ? '#ff4a3a' : dim('#6b2a24'));
    if (lit) glow(ctx, x + dx, y - 11.5, 12, `rgba(255,74,58,${0.35 + 0.4 * DARK})`);
  }
  ctx.strokeStyle = dim('#f4f1ea');
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x - 3.5, y - 19.5);
  ctx.lineTo(x + 3.5, y - 15.5);
  ctx.moveTo(x + 3.5, y - 19.5);
  ctx.lineTo(x - 3.5, y - 15.5);
  ctx.stroke();
}
function rrect(ctx, x, y, w, h, fill) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 1.5);
  ctx.fillStyle = fill;
  ctx.fill();
}

/** What stands by the lines, for the world to draw at its depth: [{ d, line, draw(ctx, t) -> hit (a shed's) or null }]. */
function lineItems() {
  const shedFn = TRAIN_STYLE?.shed || drawShed;
  const bufFn = TRAIN_STYLE?.buffers || drawBuffers;
  const barFn = TRAIN_STYLE?.barrier || drawBarrier;
  const out = [];
  for (const line of lines()) {
    const { squares, segs } = line;
    if (!line.loop && squares.length) {
      const ends = [[squares[0], segs[0].b], [squares[squares.length - 1], segs[segs.length - 1].a]];
      if (squares.length === 1) ends.pop();
      const big = squares.length >= MIN_TRAIN;
      for (const [at, side] of ends) {
        out.push({ d: at[0] + at[1] + 1, line, draw: (ctx) => {
          if (big) shedFn(ctx, at, side); else bufFn(ctx, at, side);
          const [x, y] = iso(at[0] + 0.5, at[1] + 0.5);
          return big ? { x0: x - 32, y0: y - 16 - 30, x1: x + 32, y1: y + 16 } : null;
        } });
      }
    }
    for (const c of line.crossings) {
      const bars = barrierOf(c);
      bars.forEach((b, idx) => out.push({ d: b.post[0] + b.post[1], line, draw: (ctx, t) => { barFn(ctx, b, armOf(c.id), closed(c.id), t, idx); return null; } }));
    }
  }
  return out;
}

// (for the tests)
const resetTrains = () => { TRAINS.clear(); ARMS.clear(); SHUT.clear(); };

export { SPEED, PICKUP, DOOR, FIRST, GAP, APPROACH, CLEAR, ARM_S, MOST_WAGONS, LOCO, WAGON, COUPLE, wagonsFor, gapFor, makeUp, TRAINS, ARMS,
  stepTrains, armOf, closed, closedCrossings, trainOf, obox, oside, trainItems, lineItems, barrierOf, drawShed, drawBuffers, resetTrains, useTrainArt };

onWear(() => { TRAINS.clear(); ARMS.clear(); SHUT.clear(); AT_WORK = 0; NOW = 0; }); // (worn again: no trains out, every barrier up)
