// Human's agent building, the tower (docs/specs/warcraft-town.md §5): everything about it but its solids, so it
// can be worked out, tested and drawn as a stand-in without three.js. Its solids are tower.js's, baked through the
// shared bake cache and laid on the map; what moves is drawn here, live, over the bake (or, for the cannon, the
// crystal and the flames, baked as steps by tower.js and laid here).
//
// The ladder (§5.1) is a fixed step table in Town flow's ladder: built up in scaffold to 60K (a storey every
// 20K), a scout tower of 3 storeys at 60K, a storey more at 220K, 380K and 540K, each going up in scaffold above the
// battlements in sixths; at 700K the guard tower (keeping all 7 storeys); at 2M the top tier, Human's two Kinds: the
// cannon tower (keeping 7, its gun platform raised so it stands at least as high as the guard tower's apex) or the
// arcane tower (8). Past 2M nothing grows. Cannon or arcane goes by place on the block (Town flow's look rules, 1:1),
// so neighbours differ; Change look steps between them (§5.5).
//
// Crossing a tier while it's on the screen plays the upgrade moment (§5.4): about 5 s of a scaffold round the top, the
// new top rising out of it in the same sixths a storey goes up in, dust puffing, the agent's peasant up on the scaffold
// hammering; at about 4 s the scaffold comes off and "Upgrade complete" is cued. A tower seen first is just there.
//
// The prototype's tower line (prototype/race-agent, prototype-race-inked.html: inkedLook, solidTower, towerUp,
// cannonAim, signs). A first representation, to be tweaked.
import { iso, hash, glow, castShadow, faceCols, clamp, alpha } from '../../../draw.js';
import { inkPoly, stroke, box } from '../../../fieldguide/ink.js';
import { dim, darkness, overNight } from '../../../fieldguide/dim.js';
import { materialsOf, lightOf } from './palettes.js';

const K = 1e3, M = 1e6;
/** The tokens at each step (§5.1): 0, 20K, 40K, 60K (built), 220K, 380K, 540K, 700K (guard), 2M (the top). */
export const STEPS = Object.freeze([0, 20 * K, 40 * K, 60 * K, 220 * K, 380 * K, 540 * K, 700 * K, 2 * M]);
/** Human's ladder, as Town flow takes a sheet's (townflow/ladder.js): a step table. */
export const LADDER = Object.freeze({ steps: STEPS });
/**
 * Where tokens are on the ladder, as Town flow's stepOf works it out (townflow/ladder.js; the art reads no Town flow,
 * so it's walked here, and the tests hold the two the same): { n (1 at the first step), next (0–1 to the next) }.
 */
export function stepAt(tokens) {
  const t = Math.max(0, tokens || 0);
  let n = 1;
  while (n < STEPS.length && t >= STEPS[n]) n++;
  return n >= STEPS.length ? { n, next: 0 } : { n, next: (t - STEPS[n - 1]) / (STEPS[n] - STEPS[n - 1]) };
}
export const BUILT = STEPS[3], GUARD = STEPS[7], TOP = STEPS[8];
/** Human's two Kinds (§5.5), in Change look's order (the five works follow them when they come). */
export const KINDS = Object.freeze(['cannon', 'arcane']);
export const TITLES = Object.freeze({ cannon: 'cannon tower', arcane: 'arcane tower' });

export const PL = 4, SH = 15; // (the plinth's height, and each storey's, in map pixels)
export const SIXTHS = 6;      // (a storey goes up in sixths: each its own look)
export const MOMENT = 5, RISEN = 4; // (the upgrade moment's length, and when its scaffold comes off: seconds)

/**
 * Where tokens put a tower whose Kind is kind (cannon or arcane): { tier (0 scout, 1 guard, 2 the top), kind ('scout',
 * 'guard', 'cannon' or 'arcane'), storeys (its shaft's, built), part (sixths of the storey going up: 0–5), roofed
 * (built: 60K or more) }.
 */
export function stageOf(tokens, kind = 'cannon') {
  const { n, next } = stepAt(tokens);
  const part = Math.min(SIXTHS - 1, Math.floor(next * SIXTHS));
  if (n <= 3) return { tier: 0, kind: 'scout', storeys: n - 1, part, roofed: false };
  if (n <= 7) return { tier: 0, kind: 'scout', storeys: n - 1, part, roofed: true };
  if (n === 8) return { tier: 1, kind: 'guard', storeys: 7, part: 0, roofed: true };
  const k = KINDS.includes(kind) ? kind : 'cannon';
  return { tier: 2, kind: k, storeys: k === 'arcane' ? 8 : 7, part: 0, roofed: true };
}
/** The tier tokens reach: 0 (scout, or going up), 1 (guard), 2 (the top). */
export const tierOf = (tokens) => ((tokens || 0) >= TOP ? 2 : (tokens || 0) >= GUARD ? 1 : 0);

/** What it's called (its card; §10): the tower going up, scout, guard, cannon or arcane tower. */
export function towerName(st) {
  if (!st.roofed) return 'tower going up';
  return st.kind === 'scout' ? 'scout tower' : st.kind === 'guard' ? 'guard tower' : TITLES[st.kind];
}
/** Its card's line (§5.5): what it is, and below 2M what it becomes: "Guard tower · becomes an arcane tower at 2M". */
export function towerLine(tokens, kind) {
  const st = stageOf(tokens, kind), name = towerName(st);
  const cap = name[0].toUpperCase() + name.slice(1);
  return st.tier < 2 ? `${cap} · becomes ${kind === 'arcane' ? 'an arcane' : 'a cannon'} tower at 2M` : cap;
}

/**
 * Where everything is (squares round its middle, pixels up): r0, r1 (its shaft's radius at its foot and top), rAt(z),
 * zb (its shaft's top, built), zWall (its finished wall's top), dark (the cannon's dark stone), deck (the cannon's gun
 * platform's top), apex (its highest point, live parts and all), top (where its flag or crystal sits).
 */
export function geomOf(st) {
  const [r0, r1] = st.kind === 'cannon' ? [0.64, 0.56] : st.kind === 'arcane' ? [0.5, 0.36] : [0.56, 0.43];
  const H = PL + (st.roofed ? st.storeys : 3) * SH;
  const rAt = (z) => r0 + (r1 - r0) * clamp((z - PL) / (H - PL), 0, 1);
  const zb = PL + st.storeys * SH, zWall = zb;
  const g = { r0, r1, rAt, zb, zWall, dark: st.kind === 'cannon', H };
  if (!st.roofed) return { ...g, apex: zb + SH + 6, top: zb + SH + 6 };
  if (st.kind === 'scout') { const crest = zb + 9; return { ...g, crest, apex: Math.max(crest + 39, st.part ? crest + SH + 6 : 0), top: crest }; }
  if (st.kind === 'guard') return { ...g, apex: zb + 17 + 30 + 3.3, top: zb + 17 + 30 + 3 };
  if (st.kind === 'cannon') { const deck = GUARD_APEX - 12; return { ...g, deck, apex: deck + 24, top: deck }; } // (the cannon over the deck: about 24 up)
  return { ...g, apex: zb + 36, top: zb + 7 };
}
/** The guard tower's apex (§5.1: about 156): the cannon tower's gun platform is raised to stand at least as high. */
export const GUARD_APEX = PL + 7 * SH + 17 + 30 + 3.3;

/** The tower's own colours (palette A's): a palette remaps them (palettes.js, §11), the team its own. */
const OWN = Object.freeze({ stone: '#e7e4dd', plinth: '#bdb8ad', darkstone: '#8e9096', timber: '#b07a45' });
const shadeHex = (h, k) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(h.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
const FIXED = { slit: '#2c2826', door: '#b07b40', gold: '#e6b53e', copper: '#bf7d3c', steel: '#dfe3e8', wood: '#8a5a32', crystal: '#9fe3ff', iron: '#575b63' };
const COLS = new Map();
/** Every colour a tower's solids are in, palette p's, team's. */
export function coloursOf(p, team) {
  const id = `${p}|${team}`;
  let c = COLS.get(id);
  if (!c) {
    const r = materialsOf(p), m = Object.fromEntries(Object.entries(OWN).map(([k, v]) => [k, r[k] || v]));
    if (COLS.size > 64) COLS.clear();
    c = Object.freeze({ ...FIXED, ...m, course: shadeHex(m.stone, 0.93), darkcourse: shadeHex(m.darkstone, 0.88), team });
    COLS.set(id, c);
  }
  return c;
}

/** A look's name for the bake key: what tells one tower's solids from another's (rise: the upgrade's sixths up). */
export const lookName = (st, p = 'A', rise = null) => `${p}.${st.kind}${st.storeys}${st.roofed ? 'r' : ''}${st.part}${rise == null ? '' : 'u' + rise}`;
/** The tower's square, for the bake: ±B map pixels round a point cy above its foot. */
export const SQUARE = Object.freeze({ B: 100, cy: -78 });

/**
 * Its massing, as a few boxes (squares round its middle, pixels up): the bake's flat silhouette while a look bakes, and
 * the stand-in with no WebGL. material: a coloursOf name.
 */
export function massOf(st, g) {
  const b = (r, z, h, material) => ({ x: -r, y: -r, w: 2 * r, d: 2 * r, z, h, material });
  const out = [b(g.r0 + 0.06, 0, PL, 'plinth')];
  if (g.zb > PL) out.push(b((g.r0 + g.r1) / 2, PL, g.zb - PL, g.dark ? 'darkstone' : 'stone'));
  if (!st.roofed) return out;
  const r = g.rAt(g.zb);
  if (st.kind === 'scout') out.push(b(r + 0.06, g.zb, 9, 'stone'));
  else if (st.kind === 'guard') out.push(b(r + 0.1, g.zb, 17, 'stone'), b(r * 0.7, g.zb + 17, 22, 'team'));
  else if (st.kind === 'cannon') out.push(b(r * 0.86, g.zb, g.deck - g.zb, 'darkstone'));
  else out.push(b(r + 0.1, g.zb, 7, 'gold'));
  return out;
}
/** The stand-in with no WebGL: its massing, flat, inked, at (cx, cy) on the map, in colours (coloursOf). */
export function drawMass(ctx, cx, cy, mass, colours, k = 1) {
  for (const m of mass) box(ctx, cx + m.x, cy + m.y, m.w, m.d, m.h, faceCols(dim(shadeHex(colours[m.material], k))), m.z);
}
/** Its shadow on its block, long by day and faint at night. */
export function drawShadow(ctx, cx, cy, g) {
  castShadow(ctx, cx - g.r0, cy - g.r0, g.r0 * 2, g.r0 * 2, g.apex - 20, 0.24 * (1 - darkness() * 0.75));
}

// ---------- the upgrade moment (§5.4) ----------

/**
 * Each tower's tier as it was last seen, and its upgrade moment if one's playing: seen (a Map, its key → { tier, at }).
 * A tower first seen just stands at its tier. One crossing a tier while on the screen (onScreen) starts its moment at
 * t (seconds); off the screen it just stands at the new one. A jump across both tiers is one moment, to the tier
 * reached. Returns { since (seconds into it), rise (the new top's sixths up, 0–5; null once it's risen), cue (true the
 * one frame the scaffold comes off) } while it plays, else null.
 */
export function momentOf(seen, key, tier, t, onScreen = true) {
  const m = seen.get(key);
  if (!m) { seen.set(key, { tier, at: null, cued: false }); return null; }
  if (tier > m.tier) { m.at = onScreen ? t : null; m.cued = false; }
  m.tier = tier;
  if (m.at == null) return null;
  const since = t - m.at;
  if (since < 0 || since >= MOMENT) { m.at = null; return null; }
  const risen = since >= RISEN, cue = risen && !m.cued;
  if (cue) m.cued = true;
  return { since, rise: risen ? null : Math.min(SIXTHS - 1, Math.floor((since / RISEN) * SIXTHS)), cue };
}

// ---------- the peasant (§5.2: busy; §5.4: up on the scaffold) ----------

/**
 * Where the agent's busy peasant is at t (seconds; seed: its own phase), round the tower g at (cx, cy): hammering at
 * one front side, then walking round the front to the other, and back. In the upgrade moment (moment), climbing to the
 * scaffold and hammering there. { wx, wy, z, pose, facing } (facing: the way it looks, an angle on the map).
 */
export function peasantAt(cx, cy, g, t, seed = 0, moment = null) {
  const A = [Math.PI / 2 - 0.45, 0.45]; // (the two front sides: toward +y and toward +x, both toward you)
  const tt = t + (seed % 97) * 0.37, cyc = tt % 12;
  let ang, pose;
  if (cyc < 5) { ang = A[0]; pose = 'hammer'; } else if (cyc < 6) { ang = A[0] + (A[1] - A[0]) * (cyc - 5); pose = 'walk'; }
  else if (cyc < 11) { ang = A[1]; pose = 'hammer'; } else { ang = A[1] + (A[0] - A[1]) * (cyc - 11); pose = 'walk'; }
  let r = g.r0 + 0.22, z = 0;
  if (moment) { // (up on the scaffold: climbing for its first second, then hammering at the top; down again once it's off)
    const s = moment.since, up = s < 1 ? s : s < RISEN ? 1 : Math.max(0, 1 - (s - RISEN));
    z = up * g.zb; r = g.rAt(g.zb) + 0.2; ang = Math.PI / 4; pose = s > 1 && s < RISEN ? 'hammer' : 'walk';
  }
  return { wx: cx + Math.cos(ang) * r, wy: cy + Math.sin(ang) * r, z, pose, facing: ang + Math.PI };
}

// ---------- what moves, live over the bake ----------

/** The cannon's aim at t (§4): traversing slowly; while its agent works, holding still to fire every 7.5 s. */
export function cannonAim(t, seed = 0, busy = false) {
  const P = 7.5, SHOT = 2.8, tt = t + seed * 1.9, n = Math.floor(tt / P), age = tt - n * P;
  const te = busy ? tt - n * SHOT - Math.min(age, SHOT) : t + seed * 1.9; // (the traverse's clock, stopped while it fires)
  const psi = 0.5 + seed * 1.3 + 0.8 * Math.sin(te * 0.22) + 0.25 * Math.sin(te * 0.53);
  return { psi, firing: busy, age, n, SHOT };
}
/** The cannon's facing as one of steps baked steps (its turntable's). */
export const facingStep = (psi, steps = 16) => ((Math.round((psi / (2 * Math.PI)) * steps) % steps) + steps) % steps;

const POLE = '#6b4a2e', DUST = '#e4dccb', SMOKE = '#8d8a86';
/** A flag on a pole from (x, y) on the screen, h high, stirring (id: its own phase). */
export function flag(ctx, x, y, h, team, t, id) {
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - h); stroke(ctx, dim(POLE), 1.3);
  const w = Math.sin(t * 5 + id) * 1.6;
  inkPoly(ctx, [[x, y - h + 1], [x + 14, y - h + 3 + w], [x + 10.5, y - h + 6 + w * 0.6], [x + 14, y - h + 9 + w], [x, y - h + 9]], team, team, 0.8);
}
/** A puff (dust, smoke) at (x, y), radius r, opacity a. */
function puff(ctx, x, y, r, col, a) {
  const was = ctx.globalAlpha;
  ctx.globalAlpha = was * a; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = col; ctx.fill(); stroke(ctx, col, 0.6);
  ctx.globalAlpha = was;
}
/** A star (the gold glint). */
function star(ctx, x, y, r, fill) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, rr = i % 2 ? r * 0.3 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); stroke(ctx, '#d9a400', 0.7);
}

/**
 * What moves on the tower st (geometry g) at (cx, cy), over its bake, before its 3D moving parts: its flag (the scout's
 * and guard's on top, the cannon's on its deck), the scaffold's dust while a storey goes up and the agent works, the
 * upgrade moment's dust, and after dark the lantern over its door.
 */
export function drawLive(ctx, cx, cy, st, g, team, { t = 0, busy = false, seed = 0, moment = null, asleep = false, palette = 'A' } = {}) {
  const tm = dim(team), dark = darkness();
  if (st.roofed && moment?.rise == null) { // (no flag while the new top's still rising)
    if (st.kind === 'scout') { const [x, y] = iso(cx, cy, g.crest); flag(ctx, x, y, 30, tm, t, seed); }
    else if (st.kind === 'guard') { const [x, y] = iso(cx, cy, g.top); flag(ctx, x, y, 14, tm, t, seed); }
    else if (st.kind === 'cannon') { const r = g.rAt(g.zb) * 0.86, [x, y] = iso(cx - r * 0.7, cy - r * 0.7, g.deck); flag(ctx, x, y, 24, tm, t, seed); }
  }
  const going = (!st.roofed || st.part > 0) && busy && st.tier === 0;
  if (going || moment?.rise != null) { // (dust off the courses being laid)
    const z0 = moment ? g.zb : st.roofed ? g.crest : g.zWall;
    for (let i = 0; i < 4; i++) {
      const k = (t * 0.45 + i / 4 + seed * 0.13) % 1, p = iso(cx + Math.cos(i * 2.4) * 0.6, cy + Math.sin(i * 2.4) * 0.6, z0 + k * 18);
      puff(ctx, p[0], p[1], 2.5 + k * 5, dim(DUST), 0.7 * (1 - k));
    }
  }
  if (dark > 0.05 && g.zb > PL && !asleep) { // (a lantern over its door)
    const a = Math.PI / 4, [lx, ly] = iso(cx + Math.cos(a) * (g.r0 + 0.06), cy + Math.sin(a) * (g.r0 + 0.06), PL + 13);
    ctx.fillStyle = '#3a3530'; ctx.fillRect(lx - 1.8, ly - 3.5, 3.6, 5);
    overNight(ctx, (c) => { glow(c, lx, ly, 22, lightOf(palette, (0.6 * dark).toFixed(3))); c.fillStyle = lightOf(palette); c.fillRect(lx - 1.1, ly - 2.6, 2.2, 3.2); }); // (lit over the night: §11.1)
  }
}

/** The arcane crystal's light, over it (§11.1: lit at night, a faint glow by day). */
export function crystalGlow(ctx, cx, cy, g, t, seed = 0) {
  const pulse = 0.6 + 0.4 * Math.sin(t * 2.5 + seed), [x, y] = iso(cx, cy, g.top + 16);
  overNight(ctx, (c) => glow(c, x, y, (18 + 30 * darkness()) * pulse, `rgba(140,210,255,${(0.45 + 0.35 * darkness()).toFixed(3)})`));
}
/** The cannon's shot (muzzle on the screen at m): its flash, and the smoke rolling out and up, flat. */
export function cannonShot(ctx, m, A) {
  if (!A.firing || A.age >= A.SHOT) return;
  for (let i = 0; i < 8; i++) {
    const k = clamp((A.age - i * 0.05) / A.SHOT, 0, 1);
    if (k <= 0) continue;
    const h = (j) => ((hash(`${j}`) % 1000) / 1000);
    puff(ctx, m[0] + (h(i + A.n * 31) - 0.3) * 40 * Math.sqrt(k), m[1] - k * 26 - h(i * 7) * 8, 3 + 9 * Math.sqrt(k), i < 3 ? dim(SMOKE) : dim('#e8e4dc'), 0.85 * (1 - k));
  }
  if (A.age < 0.13) { const R = 13 * (1 - (A.age / 0.13) * 0.4); glow(ctx, m[0], m[1], R * 2.2, 'rgba(255,200,90,0.8)'); ctx.beginPath(); ctx.arc(m[0], m[1], R * 0.5, 0, 7); ctx.fillStyle = '#ffd35a'; ctx.fill(); }
}
/** The cannon drawn flat (with no WebGL): a barrel out of its turntable. Returns its muzzle on the screen. */
export function cannonFlat(ctx, cx, cy, z, psi) {
  box(ctx, cx - 0.2, cy - 0.2, 0.4, 0.4, 5, faceCols(dim('#575b63')), z);
  const a = iso(cx, cy, z + 10), b = iso(cx + Math.cos(psi) * 0.5, cy + Math.sin(psi) * 0.5, z + 16);
  ctx.lineCap = 'round'; ctx.lineWidth = 7; ctx.strokeStyle = dim('#3d4047'); ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke(); ctx.lineCap = 'butt';
  return b;
}
/** The crystal drawn flat (with no WebGL): a cut stone, hovering. */
export function crystalFlat(ctx, cx, cy, z, t) {
  const [x, y] = iso(cx, cy, z + 10 + Math.sin(t * 1.8) * 1.4);
  inkPoly(ctx, [[x, y - 9], [x + 5, y], [x, y + 7], [x - 5, y]], dim('#9fe3ff'), dim('#9fe3ff'), 0.8);
}
/** Flames (with no WebGL), at (x, y) on the screen. */
export function flameFlat(ctx, x, y, s, t, ph) {
  const fl = Math.sin(t * 13 + ph) * 2 + Math.sin(t * 7.3 + ph * 2) * 1.5;
  const path = (k) => { ctx.beginPath(); ctx.moveTo(x - s * 4 * k, y); ctx.quadraticCurveTo(x - s * 5.5 * k, y - s * 8 * k, x + fl * 0.4, y - s * 15 * k - fl); ctx.quadraticCurveTo(x + s * 5.5 * k, y - s * 8 * k, x + s * 4 * k, y); ctx.closePath(); };
  path(1); ctx.fillStyle = '#ff8a2a'; ctx.fill(); stroke(ctx, '#e0461e', 0.9);
  path(0.55); ctx.fillStyle = '#ffd35a'; ctx.fill();
}
/** Where the error's flames sit on the tower (§5.2): [the angle round it (π/4 faces you), fraction up its wall, size]. */
export const FLAMES = Object.freeze([[Math.PI / 4 + 0.6, 0.4, 1.1], [Math.PI / 4 - 0.55, 0.62, 0.9], [Math.PI / 4 + 0.1, 0.88, 0.8]]);
/** The error's smoke, rising off the top (y: its top on the screen). */
export function errorSmoke(ctx, x, y, t) {
  for (let i = 0; i < 3; i++) { const ph = (t * 0.6 + i / 3) % 1; puff(ctx, x + Math.sin(ph * 6 + i) * 6, y - ph * 40, 4 + ph * 8, dim(SMOKE), 0.55 * (1 - ph)); }
}

/**
 * The signs over it (§5.2), at x on the screen over its top (top): needs you, a gold "!" bobbing; done, a gold glint;
 * asleep, a "z"; thinking, a faint arcane spark by its peasant (spark: where, on the screen). Idle: nothing.
 */
export function drawSigns(ctx, vs, x, top, t, seed = 0, spark = null) {
  if (vs === 'blocked') {
    const bb = Math.sin(t * 4 + seed) * 3;
    ctx.font = '900 26px Georgia, serif'; ctx.textAlign = 'center'; ctx.lineJoin = 'round';
    ctx.lineWidth = 2.4; ctx.strokeStyle = '#7a5a00'; ctx.strokeText('!', x, top - 8 + bb);
    ctx.fillStyle = '#ffd13a'; ctx.fillText('!', x, top - 8 + bb); ctx.textAlign = 'left';
  } else if (vs === 'done') {
    const was = ctx.globalAlpha; ctx.globalAlpha = was * (0.5 + 0.5 * Math.sin(t * 3 + seed));
    star(ctx, x + 10, top + 2, 7, '#ffe680'); ctx.globalAlpha = was;
  } else if (vs === 'asleep') {
    ctx.font = 'italic 700 12px Georgia, serif'; ctx.fillStyle = '#c9c2b0'; const k = (t * 6) % 10;
    ctx.fillText('z', x + 8, top - 2 - k); ctx.fillText('z', x + 15, top - 10 - k);
  } else if (vs === 'thinking' && spark) {
    const k = (t * 0.8 + seed * 0.1) % 1;
    ctx.font = '12px serif'; ctx.textAlign = 'center'; ctx.fillStyle = alpha('#b48cff', 0.85 * (1 - k));
    ctx.fillText('✦', spark[0] + 4, spark[1] - 30 - k * 14); ctx.textAlign = 'left';
  }
}
/** An asleep tower's darkening (§5.2), one multiply over the night's. */
export const ASLEEP = '#8a8f99';

// ---------- an agent's tower, everything on and round it ----------

const BUSY = new Set(['thinking', 'tool', 'responding']);
/**
 * Draws an agent's tower at map point (cx, cy), its foot there: tokens (its ladder), vs (its state), t (seconds),
 * team, kind (its Kind: cannon or arcane), palette, place (its own key: its last look stays up there while a new one
 * bakes), moment (momentOf's, while it plays), panel (its picture in its panel: no peasant, the cannon not firing).
 * m: the 3D module (tower.js) once it's loaded; till then, and with no WebGL, its massing and flat parts stand in.
 * Returns { st, g, top (its apex on the screen), spark (its peasant's, for the thinking sign) }.
 */
export function drawAgentTower(ctx, cx, cy, { tokens = 0, vs = 'idle', t = 0, team, kind, palette = 'A', place = '', moment = null, panel = false }, m = null) {
  const st = stageOf(tokens, kind), g = geomOf(st), busy = BUSY.has(vs), asleep = vs === 'asleep', seed = hash(String(place)) % 97;
  if (!m || m.drawTower(ctx, cx, cy, st, g, { palette, team, rise: moment?.rise ?? null, place, asleep }) === false) {
    drawMass(ctx, cx, cy, massOf(st, g), coloursOf(palette, team), asleep ? 0.6 : 1);
  }
  drawLive(ctx, cx, cy, st, g, team, { t, busy, seed, moment, asleep, palette });
  if (st.roofed && moment?.rise == null) { // (its moving parts: the cannon traversing and firing, the crystal turning)
    if (st.kind === 'cannon') {
      const A = cannonAim(t, seed, busy && !panel), mz = (m && m.drawCannon(ctx, cx, cy, g.deck, A.psi)) || cannonFlat(ctx, cx, cy, g.deck, A.psi);
      cannonShot(ctx, mz, A);
    } else if (st.kind === 'arcane') {
      crystalGlow(ctx, cx, cy, g, t, seed);
      if (!m || m.drawCrystal(ctx, cx, cy, g.top, t, seed) === false) crystalFlat(ctx, cx, cy, g.top, t);
    }
  }
  if (vs === 'error') { // (the shared 3D flames on it, and smoke off its top)
    FLAMES.forEach(([ang, up, s], i) => {
      const z = PL + up * (g.zb - PL), r = g.rAt(z) + 0.02, x = cx + Math.cos(ang) * r, y = cy + Math.sin(ang) * r;
      overNight(ctx, (c) => { if (!m || m.drawFlame(c, x, y, z, t, i * 3) === false) flameFlat(c, ...iso(x, y, z), s, t, i * 2); }); // (alight: over the night)
    });
    errorSmoke(ctx, ...iso(cx, cy, g.apex), t);
  }
  let spark = null;
  if ((busy || moment) && !panel) { // (its peasant hammering at its foot; in the moment, up on the scaffold)
    const fig = peasantAt(cx, cy, g, t, seed, moment);
    if (m) m.drawPeasant(ctx, fig, team, t, seed);
    spark = iso(fig.wx, fig.wy, fig.z);
  }
  return { st, g, top: iso(cx, cy, g.apex)[1], spark };
}
