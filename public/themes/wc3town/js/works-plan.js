// Human's works (docs/specs/warcraft-town.md §16): what an agent is on an industrial block in place of a tower,
// or anywhere Change look makes it one. Everything about a works but its solids, so it can be worked out, tested and
// drawn as a stand-in without three.js. Its solids are works.js's, baked through the shared bake cache and laid on the
// map; what moves is drawn here, live, over the bake.
//
// Five works, each its City counterpart's (§16.2):
//   foundry     a stone casting house, its tall brick chimney; moulds and a cast barrel in the yard   (factory)
//   workshop    a timber hall, a brass steam boiler and its flue; a mortar on the apron                (power station)
//   brewery     copper vats by a louvred malt house, its malt kiln and cowl; barrels stacked          (refinery)
//   windmill    a stone mill tower, its sails; a timber granary at its foot                           (grain mill)
//   storehouse  a storehouse, its floors; a treadwheel crane, its timber jib; crates, sacks, barrels  (depot)
//
// Each grows up the race's ladder (§16.3, §5.1), the tower's steps: its yard built up in scaffold to 60K (thirds, each
// going up in sixths), then its rising part (the chimney, the flue, the kiln under its cowl, the mill tower, the
// storehouse's floors and the crane's mast) a step more at 220K, 380K, 540K and 700K, each going up in a scaffold in
// sixths. At 700K and 2M it gains an annex (§16.3's table), with the tower's upgrade moment (§5.4: tower-plan.js
// momentOf; the annex rising out of its scaffold in sixths, the agent's peasant up on it) and "Upgrade complete" behind
// Tier sound. Its tallest part tops out near the guard tower's apex (about 156), always under the castle's keep (§12).
//
// While its agent works, its motion is drawn live over the bake: the foundry's furnace glow, sparks and smoke; the
// workshop's steam and flywheel; the brewery's cowl steaming and a cart of barrels; the windmill's sails turning; the
// crane swinging and lifting. Its signs are the race's (§16.4: tower-plan.js drawSigns, the shared flames, the peasant
// hammering at its foot), and its model's player colour is on its banner or awning (§11.2). A first representation.
import { iso, hash, glow, castShadow, faceCols, clamp } from '../../../draw.js';
import { inkPoly, stroke, box } from '../../../fieldguide/ink.js';
import { dim, darkness, overNight } from '../../../fieldguide/dim.js';
import { materialsOf, lightOf } from './palettes.js';
import { stepAt, tierOf, peasantAt, flameFlat, errorSmoke, GUARD_APEX, SIXTHS, RISEN, TOP } from './tower-plan.js';

/** The five works (§16.2), in Change look's order after the two tower Kinds (§5.5). */
export const WORKS = Object.freeze(['foundry', 'workshop', 'brewery', 'windmill', 'storehouse']);
export const TITLES = Object.freeze({ foundry: 'foundry', workshop: 'workshop', brewery: 'brewery', windmill: 'windmill', storehouse: 'storehouse' });
/** Each works' annexes (§16.3), at 700K and at 2M. */
export const ANNEXES = Object.freeze({
  foundry: ['a second furnace', 'a great bell'],
  workshop: ['a second boiler', 'a gyrocopter pad'],
  brewery: ['a second vat house', 'a tasting tavern sign'],
  windmill: ['a second pair of sails', 'a stone granary'],
  storehouse: ['a second crane', 'a covered wharf'],
});
/** Whether a look's kind is a works (not one of the tower Kinds). */
export const isWorks = (kind) => WORKS.includes(kind);
export { tierOf };

/** The castle's keep stands at 195 (castle-plan.js KEEPS): a works never reaches it (§12, §16.3). */
export const MARGIN = 6; // (how far over the guard tower's apex a works may reach: "near" it)

/**
 * Where tokens put a works: { works, tier (0, 1 at 700K, 2 at 2M), built (60K or more), floors (its yard's thirds
 * built, going up: 0–2), rise (its rising part's steps: 0 at 60K to 4 at 700K), annex (0, 1 at 700K, 2 at 2M), part
 * (sixths of what's going up: 0–5) }.
 */
export function stageOf(tokens, works = 'foundry') {
  const w = isWorks(works) ? works : 'foundry';
  const { n, next } = stepAt(tokens);
  const part = Math.min(SIXTHS - 1, Math.floor(next * SIXTHS));
  if (n <= 3) return { works: w, tier: 0, built: false, floors: n - 1, rise: 0, annex: 0, part };
  if (n <= 7) return { works: w, tier: 0, built: true, floors: 3, rise: n - 4, annex: 0, part };
  return { works: w, tier: n === 8 ? 1 : 2, built: true, floors: 3, rise: 4, annex: n === 8 ? 1 : 2, part: 0 };
}

/** What it's called on its card (§10): its name, going up while it's in scaffold. */
export const worksName = (st) => (st.built ? TITLES[st.works] : `${TITLES[st.works]} going up`);
/** Its card's line (§10, the towers' style): its name, and below 2M what's coming: "Foundry · a second furnace at 700K". */
export function worksLine(tokens, works) {
  const st = stageOf(tokens, works), name = worksName(st), cap = name[0].toUpperCase() + name.slice(1);
  if (st.annex >= 2) return cap;
  return `${cap} · ${ANNEXES[st.works][st.annex]} at ${st.annex ? '2M' : '700K'}`;
}

// ---------- where everything is ----------

const RISE = 21; // (pixels a rising part gains each step: 60K → 700K is four)
/**
 * Each works' layout (squares round its middle, +x and +y toward you; pixels up): its hall (x0, y0, w, d, h, and its
 * roof's height), its rising part ({ x, y, r: half its width; z0: its foot; lo: its top at 60K }), its yard's piece
 * at 60K, and its two annexes ({ x, y, w, d, h }), each where it stands.
 */
const LAYOUT = Object.freeze({
  foundry: { hall: { x0: -0.82, y0: -0.78, w: 1.18, d: 1.1, h: 24, roof: 14 }, riser: { x: 0.56, y: -0.6, r: 0.15, z0: 0, lo: 60 },
    door: [-0.28, 0.32, 0], yard: { x: 0.55, y: 0.6 },
    annex: [{ x: 0.42, y: -0.12, w: 0.44, d: 0.44, h: 44 }, { x: -0.78, y: 0.42, w: 0.5, d: 0.42, h: 30 }] },
  workshop: { hall: { x0: -0.84, y0: -0.72, w: 1.12, d: 1.0, h: 22, roof: 16 }, riser: { x: 0.6, y: -0.42, r: 0.09, z0: 18, lo: 56 },
    door: [-0.3, 0.28, 0], yard: { x: 0.52, y: 0.6 },
    annex: [{ x: 0.36, y: -0.88, w: 0.5, d: 0.3, h: 22 }, { x: -0.86, y: 0.36, w: 0.56, d: 0.52, h: 22 }] },
  brewery: { hall: { x0: -0.84, y0: -0.66, w: 0.9, d: 1.0, h: 24, roof: 14 }, riser: { x: 0.36, y: -0.52, r: 0.23, z0: 0, lo: 40 },
    door: [-0.4, 0.34, 0], yard: { x: 0.52, y: 0.32 },
    annex: [{ x: -0.86, y: 0.44, w: 0.46, d: 0.44, h: 28 }, { x: 0.62, y: 0.7, w: 0.2, d: 0.2, h: 30 }] },
  windmill: { hall: { x0: -0.86, y0: 0.08, w: 0.78, d: 0.62, h: 16, roof: 12 }, riser: { x: 0.22, y: -0.28, r: 0.42, z0: 0, lo: 40 },
    door: [0.22, 0.16, 0], yard: { x: 0.62, y: 0.62 },
    annex: [{ x: 0.22, y: -0.28, w: 0, d: 0, h: 0 }, { x: -0.82, y: -0.86, w: 0.5, d: 0.5, h: 42 }] },
  storehouse: { hall: { x0: -0.84, y0: -0.8, w: 1.0, d: 1.0, h: 28, roof: 12 }, riser: { x: 0.55, y: 0.45, r: 0.07, z0: 0, lo: 60 },
    door: [-0.34, 0.2, 0], yard: { x: -0.5, y: 0.62 },
    annex: [{ x: 0.6, y: -0.55, w: 0.2, d: 0.2, h: 70 }, { x: -0.9, y: 0.36, w: 1.0, d: 0.52, h: 26 }] },
});
export const layoutOf = (works) => LAYOUT[works] || LAYOUT.foundry;

/** The windmill's sails: their length (pixels) and where their hub is on the mill's cap. */
export const SAIL = 30;
/** The crane's jib: its reach (squares) out from its mast. */
export const JIB = 0.62;

/**
 * Where everything is: { L (its layout), hall (its hall's height built so far), roofed (its hall's roof on), riserTop
 * (its rising part's top, built), going (what's going up: { z0, z1 } of the next step in its scaffold, or null), apex
 * (its highest point, live parts and all), r0 (round its foot, for its peasant), vent (where its smoke or steam
 * comes out: [x, y, z]), hub (the windmill's sails' hub), mast (the crane's mast's top), storeys (the storehouse's) }.
 */
export function geomOf(st) {
  const L = layoutOf(st.works), { hall, riser } = L;
  const frac = st.built ? 1 : clamp((st.floors + st.part / SIXTHS) / 3, 0, 1);
  const hallH = st.works === 'storehouse' ? 14 * (2 + st.rise) : hall.h;
  const builtH = hallH * frac;
  const riserTop = st.built ? riser.lo + RISE * st.rise : riser.z0 + (riser.lo - riser.z0) * frac;
  const going = st.built && st.tier === 0 && st.part > 0 ? { z0: riserTop, z1: riserTop + RISE * (st.part / SIXTHS) } : null;
  const g = { L, frac, hall: builtH, roofed: st.built, riserTop, going, r0: 0.78, storeys: st.works === 'storehouse' ? 2 + st.rise : 0 };
  const roofTop = st.built ? hallH + hall.roof : builtH;
  let top = Math.max(roofTop, riserTop);
  if (st.works === 'foundry') { g.vent = [riser.x, riser.y, riserTop + 3]; top = Math.max(top, riserTop + 3); }
  if (st.works === 'workshop') { g.vent = [riser.x, riser.y, riserTop + 4]; top = Math.max(top, riserTop + 4); }
  if (st.works === 'brewery') { const cowl = riserTop + (st.built ? 24 : 0); g.vent = [riser.x, riser.y, cowl]; top = Math.max(top, cowl + 2); }
  if (st.works === 'windmill') {
    const cap = riserTop + (st.built ? 12 : 0);
    g.vent = null; g.cap = cap;
    g.hub = [riser.x + 0.3, riser.y + 0.3, riserTop + 5];
    if (st.built) top = Math.max(top, cap, g.hub[2] + SAIL);
  }
  if (st.works === 'storehouse') {
    g.vent = null; g.mast = [riser.x, riser.y, riserTop];
    if (st.built) top = Math.max(top, riserTop + 6);
    g.roofTop = roofTop;
  }
  if (going) top = Math.max(top, going.z1 + 8); // (its scaffold's top)
  g.apex = top;
  return g;
}

/** Where an annex stands (n: 1 at 700K, 2 at 2M), and its top. */
export const annexAt = (st, n) => layoutOf(st.works).annex[n - 1];

// ---------- its colours ----------

/** The works' own colours (palette A's): a palette remaps the named materials (palettes.js, §11), the team its own. */
const OWN = Object.freeze({ stone: '#e7e4dd', plinth: '#bdb8ad', darkstone: '#8e9096', timber: '#b07a45', plaster: '#efe9da', beam: '#8b5a36', shingle: '#d3d6dc', thatch: '#d9b46a' });
const shadeHex = (h, k) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(h.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
const FIXED = {
  brick: '#a8573d', copper: '#c27b3c', brass: '#d6a548', iron: '#575b63', wood: '#8a5a32', barrel: '#9a6a3c', slit: '#2c2826',
  door: '#7a4f2c', sail: '#efe6d2', lit: '#ffd77a', bronze: '#a87a3a', sack: '#d8c9a3', crate: '#b98f5a', glow: '#ff9a3a', canvas: '#e8dfc8',
};
const COLS = new Map();
/** Every colour a works' solids are in: palette p's, team's. */
export function coloursOf(p, team) {
  const id = `${p}|${team}`;
  let c = COLS.get(id);
  if (!c) {
    const r = materialsOf(p), m = Object.fromEntries(Object.entries(OWN).map(([k, v]) => [k, r[k] || v]));
    if (COLS.size > 64) COLS.clear();
    c = Object.freeze({ ...FIXED, ...m, course: shadeHex(m.stone, 0.93), team });
    COLS.set(id, c);
  }
  return c;
}

/**
 * A look's stage name for the bake key's parts (works.js passes { subject: 'works', band, stage, phase } to the bake's
 * keys(): never a key by hand). rise: the upgrade's sixths up, in its moment.
 */
export const lookName = (st, p = 'A', rise = null) => `${p}.${st.works}.${st.built ? `r${st.rise}` : `f${st.floors}`}p${st.part}a${st.annex}${rise == null ? '' : 'u' + rise}`;
/** A works' square, for the bake: ±B map pixels round a point cy above its foot. */
export const SQUARE = Object.freeze({ B: 100, cy: -78 });

// ---------- its massing: the silhouette while it bakes, and the stand-in with no WebGL ----------

/** Its massing, as a few boxes (squares round its middle, pixels up, back to front). material: a coloursOf name. */
export function massOf(st, g) {
  const b = (x, y, w, d, z, h, material) => ({ x, y, w, d, z, h, material });
  const { hall, riser } = g.L, out = [];
  const hallM = st.works === 'workshop' ? 'plaster' : st.works === 'windmill' || st.works === 'storehouse' ? 'timber' : 'stone';
  if (g.hall > 0.5) out.push(b(hall.x0, hall.y0, hall.w, hall.d, 0, g.hall, hallM));
  if (g.roofed) out.push(b(hall.x0 + 0.1, hall.y0 + 0.1, hall.w - 0.2, hall.d - 0.2, g.hall, hall.roof * 0.6, st.works === 'windmill' ? 'thatch' : 'shingle'));
  const rm = st.works === 'foundry' ? 'brick' : st.works === 'workshop' ? 'iron' : st.works === 'storehouse' ? 'wood' : 'stone';
  if (g.riserTop - riser.z0 > 0.5) out.push(b(riser.x - riser.r, riser.y - riser.r, riser.r * 2, riser.r * 2, riser.z0, g.riserTop - riser.z0, rm));
  if (st.works === 'workshop' && g.roofed) out.push(b(riser.x - 0.22, riser.y - 0.2, 0.44, 0.4, 0, 18, 'brass'));
  for (let n = 1; n <= st.annex; n++) { const a = annexAt(st, n); if (a.h > 0) out.push(b(a.x, a.y, a.w, a.d, 0, a.h * (n === 1 && st.works === 'storehouse' ? 1 : 0.8), n === 1 ? rm : 'timber')); }
  return out.sort((p, q) => p.x + p.y + p.w + p.d - (q.x + q.y + q.w + q.d));
}
/** The stand-in with no WebGL: its massing, flat, inked, at (cx, cy) on the map, in colours (coloursOf). */
export function drawMass(ctx, cx, cy, mass, colours, k = 1) {
  for (const m of mass) box(ctx, cx + m.x, cy + m.y, m.w, m.d, m.h, faceCols(dim(shadeHex(colours[m.material], k))), m.z);
}
/** Its shadow on its block, long by day and faint at night. */
export function drawShadow(ctx, cx, cy, g) {
  castShadow(ctx, cx - 0.85, cy - 0.85, 1.7, 1.7, Math.max(20, g.apex * 0.55 - 20), 0.22 * (1 - darkness() * 0.75));
}

// ---------- what moves, live over the bake ----------

const SMOKE = '#8d8a86', STEAM = '#f2efe8';
/** A puff (smoke, steam) at (x, y) on the screen, radius r, opacity a. */
function puff(ctx, x, y, r, col, a) {
  const was = ctx.globalAlpha;
  ctx.globalAlpha = was * a; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = col; ctx.fill(); stroke(ctx, col, 0.6);
  ctx.globalAlpha = was;
}
/** Smoke or steam rising from (x, y) on the screen: k its strength (a wisp when idle), its own phase ph. */
function plume(ctx, x, y, t, col, k = 1, ph = 0, rise = 30) {
  for (let i = 0; i < 4; i++) {
    const u = (t * 0.5 + i / 4 + ph * 0.13) % 1;
    puff(ctx, x + Math.sin(u * 5 + i) * 3 + u * 8, y - u * rise, (2 + u * 6) * (0.6 + 0.4 * k), dim(col), (0.25 + 0.45 * k) * (1 - u));
  }
}
/** Sparks thrown up from (x, y) on the screen (the foundry's chimney, its furnace), over the night. */
function sparks(ctx, x, y, t, ph = 0) {
  overNight(ctx, (c) => {
    for (let i = 0; i < 6; i++) {
      const u = (t * 0.9 + i / 6 + ph * 0.07) % 1, sx = x + Math.sin(i * 2.3 + ph) * 8 * u, sy = y - u * 22 + u * u * 6;
      c.fillStyle = `rgba(255,${180 + ((i * 13) % 60)},80,${(1 - u).toFixed(3)})`; c.fillRect(sx - 0.8, sy - 0.8, 1.6, 1.6);
    }
  });
}
/** A wheel at map point (wx, wy, z) on a face along x (its axle along y): radius r in pixels, spokes n, turned a. */
function wheel(ctx, wx, wy, z, r, a, n, col, w = 1) {
  const [x, y] = iso(wx, wy, z), rx = r * 0.89, ry = r; // (a circle on an x-z plane: squashed across, as the iso has it)
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry * 0.98, -0.46, 0, Math.PI * 2); stroke(ctx, col, 1.6 * w);
  for (let i = 0; i < n; i++) {
    const s = a + (i / n) * Math.PI * 2, u = Math.cos(s) * r, v = Math.sin(s) * r;
    const p = iso(wx + u / 45.25, wy, z + v); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(p[0], p[1]); stroke(ctx, col, 0.9 * w);
  }
}
/** The windmill's sails at hub (map point h), n of them (2, or 4 from 700K), turned a: each a lattice in its cloth. */
function sails(ctx, h, n, a, k = 1) {
  const [x, y] = iso(h[0], h[1], h[2]);
  for (let i = 0; i < n; i++) {
    const s = a + (i / n) * Math.PI * 2, ux = Math.cos(s), uy = Math.sin(s), px = -uy, py = ux; // (in the screen's plane: the mill faces you)
    const P = (along, side) => [x + ux * along * SAIL * k + px * side, y - uy * along * SAIL * k - py * side];
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(...P(1, 0)); stroke(ctx, dim('#5a3d24'), 1.6);
    inkPoly(ctx, [P(0.22, 0.6), P(1, 0.6), P(1, 6.2), P(0.22, 6.2)], dim(FIXED.sail), dim('#6b5236'), 0.7);
    for (const u of [0.42, 0.62, 0.82]) { ctx.beginPath(); ctx.moveTo(...P(u, 0.6)); ctx.lineTo(...P(u, 6.2)); stroke(ctx, dim('#8a6a46'), 0.5); }
  }
  ctx.beginPath(); ctx.arc(x, y, 2.2, 0, 7); ctx.fillStyle = dim('#4a3420'); ctx.fill();
}
/** The crane's jib from its mast top (map point m), swung psi, its hook down drop pixels with a crate on it. */
function jib(ctx, m, psi, drop, reach = JIB, crate = true) {
  const end = [m[0] + Math.cos(psi) * reach, m[1] + Math.sin(psi) * reach, m[2] - 2], back = [m[0] - Math.cos(psi) * reach * 0.3, m[1] - Math.sin(psi) * reach * 0.3, m[2] - 1];
  const A = iso(...back), B = iso(...end), T = iso(m[0], m[1], m[2] + 4);
  ctx.beginPath(); ctx.moveTo(...A); ctx.lineTo(...B); stroke(ctx, dim('#6b4a2e'), 2.4);
  ctx.beginPath(); ctx.moveTo(...T); ctx.lineTo(...B); ctx.moveTo(...T); ctx.lineTo(...A); stroke(ctx, dim('#4a3420'), 0.7);
  const H = iso(end[0], end[1], end[2] - drop);
  ctx.beginPath(); ctx.moveTo(...B); ctx.lineTo(...H); stroke(ctx, dim('#3a3530'), 0.6);
  if (crate) box(ctx, end[0] - 0.07, end[1] - 0.07, 0.14, 0.14, 6, faceCols(dim(FIXED.crate)), end[2] - drop - 6);
}

/** The crane's swing at t (seconds; seed its own): its jib's heading and how far its hook's down. */
export function craneAt(t, seed = 0, busy = false) {
  if (!busy) return { psi: 0.6 + seed * 0.4, drop: 18 };
  const c = (t * 0.18 + seed * 0.11) % 1, swing = 0.6 + seed * 0.4 + Math.sin(c * Math.PI * 2) * 1.1;
  return { psi: swing, drop: 18 + 22 * (0.5 + 0.5 * Math.cos(c * Math.PI * 4)) };
}
/** The windmill's sails' turn at t: slowly round while its agent works, still while it doesn't. */
export const sailsAt = (t, seed = 0, busy = false) => (busy ? t * 0.9 : 0) + seed * 0.7;

/**
 * What moves on works st (geometry g) at (cx, cy), over its bake: its motion while its agent works (busy) and a wisp
 * while idle, nothing asleep; dust off its scaffold while something goes up; and after dark the lamp by its door and
 * the foundry's furnace, lit over the night (§11.1). moment: momentOf's, while it plays (the new annex not yet in use).
 */
export function drawLive(ctx, cx, cy, st, g, team, { t = 0, busy = false, seed = 0, moment = null, asleep = false, palette = 'A', panel = false } = {}) {
  const dark = darkness(), L = g.L, w = st.works, k = busy ? 1 : 0.25;
  const annex = moment?.rise != null ? st.annex - 1 : st.annex; // (the new annex comes into use once its scaffold's off)
  if (g.roofed && !asleep) {
    if (w === 'foundry') {
      const [vx, vy, vz] = g.vent, [x, y] = iso(cx + vx, cy + vy, vz);
      plume(ctx, x, y, t, SMOKE, k, seed, 34);
      if (busy) sparks(ctx, x, y, t, seed);
      const glowAt = (gx, gy, z, r) => { const [px, py] = iso(cx + gx, cy + gy, z); overNight(ctx, (c) => glow(c, px, py, r, `rgba(255,140,50,${((busy ? 0.55 : 0.2) * (0.6 + 0.4 * dark) * (0.85 + 0.15 * Math.sin(t * 9 + seed))).toFixed(3)})`)); };
      glowAt(L.door[0] + 0.12, L.door[1] + 0.02, 6, busy ? 20 : 10); // (the furnace's glow at its door)
      if (annex >= 1) { const a = L.annex[0]; glowAt(a.x + a.w / 2, a.y + a.d + 0.02, 6, busy ? 14 : 7); if (busy) sparks(ctx, ...iso(cx + a.x + a.w / 2, cy + a.y + a.d / 2, a.h), t, seed + 3); }
    } else if (w === 'workshop') {
      const [vx, vy, vz] = g.vent, [x, y] = iso(cx + vx, cy + vy, vz);
      if (busy || Math.floor(t * 0.5 + seed) % 3 === 0) plume(ctx, x, y, t * 1.4, STEAM, k, seed, 26);
      wheel(ctx, cx + L.riser.x, cy + L.riser.y + 0.24, 12, 9, busy ? t * 3 : seed, 6, dim('#3d4047'), 1); // (its flywheel, beside the boiler)
      if (annex >= 1) { const a = L.annex[0], [ax, ay] = iso(cx + a.x + a.w * 0.7, cy + a.y + a.d / 2, a.h + 22); if (busy) plume(ctx, ax, ay, t * 1.4 + 0.5, STEAM, k, seed + 2, 20); }
    } else if (w === 'brewery') {
      const [vx, vy, vz] = g.vent, [x, y] = iso(cx + vx, cy + vy, vz);
      plume(ctx, x, y, t * 0.8, STEAM, k, seed, 26);
      if (busy && !panel) { // (a cart of barrels, out and back along its front)
        const u = 0.5 + 0.5 * Math.sin(t * 0.5 + seed), bx = cx - 0.55 + u * 1.0, by = cy + 0.86;
        box(ctx, bx - 0.14, by - 0.08, 0.28, 0.16, 3, faceCols(dim('#8a5a32')), 3);
        for (const dx of [-0.07, 0.07]) box(ctx, bx + dx - 0.05, by - 0.05, 0.1, 0.1, 7, faceCols(dim(FIXED.barrel)), 6);
        for (const dx of [-0.1, 0.1]) { const [wx, wy] = iso(bx + dx, by + 0.08, 3); ctx.beginPath(); ctx.arc(wx, wy, 2.6, 0, 7); stroke(ctx, dim('#4a3420'), 1); }
      }
    } else if (w === 'windmill') {
      sails(ctx, [cx + g.hub[0], cy + g.hub[1], g.hub[2]], annex >= 1 ? 4 : 2, sailsAt(t, seed, busy));
    } else if (w === 'storehouse') {
      const A = craneAt(t, seed, busy && !panel);
      jib(ctx, [cx + g.mast[0], cy + g.mast[1], g.mast[2]], A.psi, A.drop);
      if (annex >= 1) { const a = L.annex[0], B = craneAt(t + 3.1, seed + 5, busy && !panel); jib(ctx, [cx + a.x + a.w / 2, cy + a.y + a.d / 2, a.h], B.psi + Math.PI, B.drop * 0.7, JIB * 0.7); }
    }
  }
  if (g.roofed && !asleep) { // (a banner in its model's colour stirring over its door: §11.2; the awning's baked)
    const [x, y] = iso(cx + L.door[0] + 0.24, cy + L.door[1] + 0.05, Math.min(g.hall, 24) + 2), s = Math.sin(t * 2 + seed) * 1.2;
    inkPoly(ctx, [[x, y], [x + 7, y + 3.5], [x + 7, y + 13 + s], [x + 3.5, y + 10 + s], [x, y + 9.5]], dim(team), dim(team), 0.6);
  }
  const going = (!st.built || g.going) && busy && st.tier === 0;
  if (going || moment?.rise != null) { // (dust off what's going up)
    const at = moment?.rise != null ? annexTop(st, g, cx, cy) : !st.built ? [cx + L.hall.x0 + L.hall.w / 2, cy + L.hall.y0 + L.hall.d / 2, g.hall] : [cx + L.riser.x, cy + L.riser.y, g.going.z1];
    for (let i = 0; i < 4; i++) {
      const u = (t * 0.45 + i / 4 + seed * 0.13) % 1, p = iso(at[0] + Math.cos(i * 2.4) * 0.4, at[1] + Math.sin(i * 2.4) * 0.4, at[2] + u * 16);
      puff(ctx, p[0], p[1], 2.5 + u * 4, dim('#e4dccb'), 0.7 * (1 - u));
    }
  }
  if (dark > 0.05 && g.hall > 6 && !asleep) { // (a lantern by its door, lit over the night: §11.1)
    const [lx, ly] = iso(cx + L.door[0] - 0.1, cy + L.door[1] + 0.03, Math.min(g.hall - 2, 14));
    ctx.fillStyle = '#3a3530'; ctx.fillRect(lx - 1.6, ly - 3.2, 3.2, 4.6);
    overNight(ctx, (c) => { glow(c, lx, ly, 20, lightOf(palette, (0.6 * dark).toFixed(3))); c.fillStyle = lightOf(palette); c.fillRect(lx - 1, ly - 2.4, 2, 3); });
  }
}
/** The top of the annex going up in the upgrade moment (map point). */
function annexTop(st, g, cx, cy) {
  const a = annexAt(st, st.annex);
  if (st.works === 'windmill' && st.annex === 1) return [cx + a.x, cy + a.y, g.cap];
  return [cx + a.x + a.w / 2, cy + a.y + a.d / 2, a.h];
}

/** Where the error's flames sit (§5.2: the shared flames): on its hall's two front walls, [x, y, z] round its middle. */
export function flamesOf(st, g) {
  const { hall } = g.L, zh = Math.max(4, g.hall);
  return [[hall.x0 + hall.w * 0.3, hall.y0 + hall.d + 0.02, zh * 0.4, 1.1], [hall.x0 + hall.w + 0.02, hall.y0 + hall.d * 0.5, zh * 0.65, 0.9], [hall.x0 + hall.w * 0.75, hall.y0 + hall.d + 0.02, zh * 0.9, 0.8]];
}

/**
 * Where the agent's busy peasant is (§5.2, §5.4): hammering at its foot as a tower's does; in the upgrade moment,
 * climbing the new annex's scaffold and hammering on it. { wx, wy, z, pose, facing }.
 */
export function peasantOf(cx, cy, st, g, t, seed = 0, moment = null) {
  if (!moment) return peasantAt(cx, cy, { r0: g.r0, rAt: () => g.r0, zb: 0 }, t, seed);
  const [ax, ay, az] = annexTop(st, g, cx, cy), s = moment.since, up = s < 1 ? s : s < RISEN ? 1 : Math.max(0, 1 - (s - RISEN));
  return { wx: ax + 0.3, wy: ay + 0.3, z: up * az, pose: s > 1 && s < RISEN ? 'hammer' : 'walk', facing: Math.PI * 1.25 };
}

// ---------- an agent's works, everything on and round it ----------

const BUSY = new Set(['thinking', 'tool', 'responding']);
/**
 * Draws an agent's works at map point (cx, cy), its foot there: tokens (its ladder), vs (its state), t (seconds), team,
 * works (which of the five), palette, place (its own key: its last look stays up there while a new one bakes), moment
 * (momentOf's, while it plays), panel (its picture in its panel: no peasant, nothing at work). m: the 3D module
 * (works.js) once it's loaded; till then, and with no WebGL, its massing stands in. Returns { st, g, top (its apex on
 * the screen), spark (its peasant's, for the thinking sign) }.
 */
export function drawAgentWorks(ctx, cx, cy, { tokens = 0, vs = 'idle', t = 0, team, works, palette = 'A', place = '', moment = null, panel = false }, m = null) {
  const st = stageOf(tokens, works), g = geomOf(st), busy = BUSY.has(vs), asleep = vs === 'asleep', seed = hash(String(place)) % 97;
  if (!m || m.drawWorks(ctx, cx, cy, st, g, { palette, team, rise: moment?.rise ?? null, place, asleep }) === false) {
    drawMass(ctx, cx, cy, massOf(st, g), coloursOf(palette, team), asleep ? 0.6 : 1);
  }
  drawLive(ctx, cx, cy, st, g, team, { t, busy: busy && !panel, seed, moment, asleep, palette, panel });
  if (vs === 'error') { // (the shared 3D flames on it, and smoke off its top)
    flamesOf(st, g).forEach(([x, y, z, s], i) => {
      overNight(ctx, (c) => { if (!m || m.drawFlame(c, cx + x, cy + y, z, t, i * 3) === false) flameFlat(c, ...iso(cx + x, cy + y, z), s, t, i * 2); });
    });
    errorSmoke(ctx, ...iso(cx, cy, Math.max(g.hall, 20) + 10), t);
  }
  let spark = null;
  if ((busy || moment) && !panel) { // (its peasant hammering at its foot; in the moment, up on the annex's scaffold)
    const fig = peasantOf(cx, cy, st, g, t, seed, moment);
    if (m) m.drawPeasant(ctx, fig, team, t, seed);
    spark = iso(fig.wx, fig.wy, fig.z);
  }
  return { st, g, top: iso(cx, cy, g.apex)[1], spark };
}

/** Its apex at the top (2M) under the guard tower's plus MARGIN: the tests hold every works and stage to it. */
export const APEX_CAP = GUARD_APEX + MARGIN;
export { TOP };
