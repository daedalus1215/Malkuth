// Warcraft Town's celebration (docs/specs/warcraft-town.md §15.5), shared by every race: the moment a landmark's
// earned, the Celebration setting's show is drawn over the town. Level-up light: golden rings swirling up round the new
// landmark (round the keep at 120 h), gold motes rising, for about 4 s, while every flag and banner on the castle flies
// out full (fullAt). Fireworks: City's 9 rockets, here launched from the castle's walls, in gold, white and the castle
// colour only (City's drawShows copied, so each show has its own colours and launch points). Silent: the tournament
// lists' cheer is City's, as it stands. Which show a race plays is its setting; where the landmark and castle stand,
// the theme hands in.
import { iso, glow, clamp } from '../../../draw.js';

export const SHOWS = []; // (each show up: { kind: 'light' | 'fireworks', key, t0, ... })
export const LIGHT_S = 4; // (Level-up light: about 4 s)
const RISE = 1.1, BURST = 1.8; // (a rocket's seconds going up, and its burst's: City's)
const WHITE = '#ffffff', GOLD = '#e6b53e';
/** A seeded random number from 0 to 1, a new one each call (City's). */
function rng(seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => { s = (s + 0x6d2b79f5) | 0; let x = Math.imul(s ^ (s >>> 15), 1 | s); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
}
/** Whether the viewer asks for less motion (no show then: §15.5). */
export const reduceMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
/** The colours a Fireworks show's sparks take: gold, white and the castle colour, only. */
export const sparksOf = (team) => [GOLD, WHITE, team];

/**
 * Starts the celebration of a landmark just earned, at now (s): kind 'light' or 'fireworks' (the Celebration setting).
 * at: { key (the block's), team, spot: [gx, gy] (the new landmark's middle; the keep's at 120 h), z0, z1 (its foot and
 * top, px), r (squares round it), castle: [gx, gy] (the castle's middle), R (its walls' half-width, squares) }. None
 * under reduced motion. Returns how many shows it started (0 or 1).
 */
export function launch(kind, at, now, seed = 1) {
  if (reduceMotion()) return 0;
  if (kind === 'fireworks') {
    const r = rng(seed), [cx, cy] = at.castle, R = at.R || 1.22, [tx, ty] = iso(cx, cy), rockets = [];
    for (let i = 0; i < 9; i++) { // (City's 9, from along the castle's four walls)
      const u = (r() * 2 - 1) * R, side = Math.floor(r() * 4), [wx, wy] = [[u, -R], [R, u], [u, R], [-R, u]][side];
      rockets.push({ from: iso(cx + wx, cy + wy, 20), to: [tx + (r() - 0.5) * 240, ty - 220 - r() * 120], t0: now + i * 0.42 + r() * 0.2, seed: seed + i * 97 });
    }
    SHOWS.push({ kind, key: at.key, t0: now, rockets, sparks: sparksOf(at.team) });
  } else SHOWS.push({ kind: 'light', key: at.key, t0: now, spot: at.spot, z0: at.z0 || 0, z1: at.z1 || 60, r: at.r || 0.5, seed });
  return 1;
}
/** How far the castle on block key flies its flags and banners out full at now (0–1): while its Level-up light is up. */
export function fullAt(key, now) {
  let f = 0;
  for (const s of SHOWS) if (s.kind === 'light' && s.key === key) { const a = now - s.t0; if (a >= 0 && a < LIGHT_S) f = Math.max(f, clamp(a / 0.4, 0, 1) * clamp((LIGHT_S - a) / 0.6, 0, 1)); }
  return f;
}
/** Whether any show is up at now (the world kept drawing smoothly meanwhile). */
export const showing = (now) => SHOWS.some((s) => now - s.t0 < (s.kind === 'light' ? LIGHT_S : 4.4 + RISE + BURST));

/** Level-up light at now: golden rings swirling up round its spot, gold motes rising, a glow at its foot. */
function drawLight(ctx, s, now) {
  const a = now - s.t0;
  if (a < 0) return;
  const k = clamp(a / 0.3, 0, 1) * clamp((LIGHT_S - a) / 0.8, 0, 1), [gx, gy] = s.spot, rx = s.r * 32 * Math.SQRT2 + 8;
  const [bx, by] = iso(gx, gy, s.z0);
  ctx.save();
  glow(ctx, bx, by, rx * 1.4, `rgba(255,214,110,${0.35 * k})`, 0.6);
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) { // (three rings, one after another, each swirling up from its foot past its top)
    const u = ((a * 0.55 + i / 3) % 1), z = s.z0 + (s.z1 - s.z0 + 20) * u, [x, y] = iso(gx, gy, z), w = rx * (1 - u * 0.35);
    ctx.globalAlpha = k * (1 - u * 0.7);
    ctx.strokeStyle = '#ffd45a'; ctx.lineWidth = 2.2;
    ctx.setLineDash?.([w * 0.9, w * 0.35]); ctx.lineDashOffset = -a * 60 - i * 20; // (its arcs going round)
    ctx.beginPath(); ctx.ellipse(x, y, w, w / 2, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#fff6c8'; ctx.lineWidth = 0.8; ctx.stroke();
  }
  ctx.setLineDash?.([]);
  const r = rng(s.seed);
  ctx.fillStyle = '#ffe48a';
  for (let i = 0; i < 26; i++) { // (gold motes rising, wavering)
    const ph = r(), ang = r() * Math.PI * 2, rr = r() * 0.9, u = (a * (0.35 + r() * 0.2) + ph) % 1;
    const [x, y] = iso(gx + Math.cos(ang) * s.r * rr, gy + Math.sin(ang) * s.r * rr, s.z0 + u * (s.z1 - s.z0 + 40));
    ctx.globalAlpha = k * Math.sin(u * Math.PI);
    ctx.fillRect(x + Math.sin(a * 3 + ph * 9) * 2 - 1, y - 1, 2, 2);
  }
  ctx.restore();
}
/** '#rrggbb' at opacity a, as rgba(). */
const alphaOf = (c, a) => `rgba(${parseInt(c.slice(1, 3), 16)},${parseInt(c.slice(3, 5), 16)},${parseInt(c.slice(5, 7), 16)},${a})`;
/** One rocket of a Fireworks show at now, going up, then its burst falling and fading (City's drawShows, its colours the show's). */
function drawRocket(ctx, s, sparks, now) {
  const age = now - s.t0;
  if (age < 0 || age > RISE + BURST) return;
  const r = rng(s.seed), c1 = sparks[Math.floor(r() * sparks.length)], c2 = sparks[Math.floor(r() * sparks.length)];
  if (age < RISE) {
    for (let k = 0; k < 6; k++) {
      const u = clamp(age / RISE - k * 0.035, 0, 1), x = s.from[0] + (s.to[0] - s.from[0]) * u, y = s.from[1] + (s.to[1] - s.from[1]) * (1 - (1 - u) ** 2);
      ctx.globalAlpha = 1; ctx.fillStyle = k ? `rgba(255,244,214,${0.5 - k * 0.08})` : '#fff6d0'; // (white, warm)
      ctx.fillRect(x - 1, y - 1, k ? 2 : 3, k ? 2 : 3);
    }
    return;
  }
  const b = age - RISE, fade = 1 - b / BURST, speed = 120 + r() * 60;
  const at = (a, v, tt) => { const d = (v * (1 - Math.exp(-tt * 2.2))) / 2.2; return [s.to[0] + Math.cos(a) * d, s.to[1] + Math.sin(a) * d * 0.85 + 20 * tt * tt]; };
  glow(ctx, s.to[0], s.to[1] + 10 * b * b, speed * 0.42 * (1 - Math.exp(-b * 2.2)) + 10, alphaOf(c1, 0.3 * fade));
  for (let k = 0; k < 44; k++) {
    if (fade < 0.35 && (k + Math.floor(b * 20)) % 3 === 0) continue;
    const inner = k % 3 === 0, a = (k / 44) * Math.PI * 2 + r() * 0.15, v = speed * (inner ? 0.5 : 0.82 + 0.18 * Math.sin(k * 7.3));
    const [x, y] = at(a, v, b), [px, py] = at(a, v, Math.max(0, b - 0.14)), c = inner ? c2 : c1;
    ctx.globalAlpha = Math.max(0, fade) * 0.8; ctx.strokeStyle = c; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(x, y); ctx.stroke();
    ctx.globalAlpha = Math.max(0, fade); ctx.fillStyle = fade > 0.85 ? '#fffbe8' : c; ctx.fillRect(x - 2, y - 2, 4, 4);
  }
  ctx.globalAlpha = 1;
  if (b < 0.12) { ctx.globalAlpha = 1 - b / 0.12; ctx.fillStyle = '#fff8e0'; ctx.beginPath(); ctx.arc(s.to[0], s.to[1], 14, 0, Math.PI * 2); ctx.fill(); }
}
/** What's in the air at now (the world's drawAir, over all that stands): each show up; those over, cleared. */
export function drawShows(ctx, now) {
  for (let i = SHOWS.length - 1; i >= 0; i--) {
    const s = SHOWS[i];
    if (s.kind === 'light') { if (now - s.t0 > LIGHT_S) { SHOWS.splice(i, 1); continue; } drawLight(ctx, s, now); continue; }
    if (s.rockets.every((q) => now - q.t0 > RISE + BURST)) { SHOWS.splice(i, 1); continue; }
    ctx.save(); ctx.lineCap = 'round';
    for (const q of s.rockets) drawRocket(ctx, q, s.sparks, now);
    ctx.restore();
  }
}
