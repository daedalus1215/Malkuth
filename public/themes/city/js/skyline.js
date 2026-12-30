// Every agent's own tower, on its project's block: the agent is the building, with no figure of its own. It rises with
// the tokens the agent's used (tower.js: storeysFor, at its tallest by two million), with a crane on the roof while
// the agent's at work and it has storeys still to go. No two alike: its kind and its crown by the agent, its band in
// its model's colour, its harness's sign on its face (✳, π, ☤), and a beacon on top in its state's colour; or the kind
// and crown you've chosen for it (its panel's Change look and Change crown: looks.js). On a block zoned industrial
// (zones.js) it's a works instead (works.js: a factory, a power station, a refinery, a grain mill or a depot), its
// stacks rising with its tokens as a tower's storeys do; and any agent's can be one, chosen (Change look goes on through
// the five works after the five towers). Its subagents are delivery vans at its door. The same building, small, is the
// agent's picture in its panel.
//
// A session done with (closed, put to rest, asleep a week: lib/state.js rested) leaves its tower standing, as it was
// left, where it stood (sites.js), its windows lit of an evening; so the city builds up over the days. Once a block's
// ten places are taken, its towers go up on the lawns round it, nearest first.
import { MONO, SANS, EMOJI, iso, hash, clamp, alpha, poly, rr, ellipse, glow, faceCols, quadOnX, quadOnY, castShadow, softShadow, bubble, thought, zzz, tag, trunc } from '../../../draw.js';
import { box, inkPoly, stroke } from '../../../fieldguide/ink.js';
import { DARK, mix } from './light.js';
import { dim } from '../../../fieldguide/dim.js';
import { HARNESS, STATE, BUSY, TOOL_ICON, CAT_COLOR, CAT_GLYPHS } from './palette.js';
import { KIND_NAMES, TALL, storeysFor, zOf, drawTower, drawCrane, drawPlant, line, floodlight } from './tower.js';
import { chosenLook, chooseLook } from './looks.js';
import { FOOT, AT, siteOf, keepSite, forgetSite, siteBoxes, allSites } from './sites.js';
import { ITEMS, boxOf, lotClear as itemsClear, hiddenGround } from './build.js';
import { CELL } from './streets.js';
import { riverCell } from './river.js';
import { WORKS, WORKS_NAMES, isWorks, drawWorks, worksTop, worksShadow } from './works.js';
import HOMES from './homes.js';
import SHOPS from './shops.js';
import DOCKS from './docks.js';
import CIVIC from './civic.js';
import { zoneOf } from './zones.js';
import { powered } from './power.js';
import { placement } from '../../../townflow/placement.js';
import { stackOffsets } from '../../../townflow/stack.js';
import { lookRules } from '../../../townflow/looks.js';
import { onWear } from '../../../townflow/wear.js';

// where agents' towers go on a block (each one's top corner, in the block's squares), in the order they're taken: the
// right half, back to front, then in front of the headquarters (where a tall one would hide it and its sign)
const SLOTS = [[5.3, 0.7], [7.8, 0.7], [5.3, 3.2], [7.8, 3.2], [5.3, 5.7], [7.8, 5.7], [5.3, 8.1], [7.8, 8.1], [0.7, 6.4], [3.0, 6.4]];
const LAWN = [0.35, 2.85, 5.35, 7.85]; // (a lawn's places, each way from its cell's corner: sixteen towers, apart)
const RINGS = 8; // (how far out round a block its towers go, in cells)
// ---------- where each tower goes: Town flow's placement, with City's slots, footprint, sites and river ----------
const PLACE = placement({
  slots: SLOTS, foot: FOOT, at: AT, cell: CELL, lawn: LAWN, rings: RINGS, siteOf, keepSite, siteBoxes, allSites,
  itemBoxes: () => [...[...ITEMS.values()].map(boxOf), ...hiddenGround()], itemsClear, riverCell, lookOf: (...a) => lookOf(...a),
});
const { slotOf, freeSpot, stationAt, cornerOf, middleOf, stationDepth } = PLACE;
const placesFor = PLACE.placesFor;
const CLEAR_WORDS = { river: 'The river runs there', built: "You've built there", sites: 'Towers stand there', lawns: "Its towers out on the lawns wouldn't fit there" };
/**
 * Whether block key can go up with its corner at (ox, oy) (the world's lotClear, a new block or one moved): true, or
 * why not. Not on a cell the river runs through (river.js), where you've built, nor where another block's towers
 * stand; and its own out on the lawns, that go with it, not onto another block or the park in the middle.
 */
const blockClear = (ox, oy, key, plots) => PLACE.blockClear(ox, oy, key, plots, CLEAR_WORDS);
const MOVE_WORDS = { nokey: 'It can be moved once it has a session (after its first prompt)', far: 'Not on a lot, or the lawns round one',
  here: 'It stands there already', taken: 'Something stands there' };
/**
 * Where agent e's building would go, moved, with the pointer at map point at (the world's agentSiteAt): a free place
 * on any lot's block (any zone) or the lawns round any lot, or on an area's ground. { spot, ok, why, foot, box,
 * block }. o.block: the block to start from (its own lot for a free move, its area to rearrange inside it);
 * o.skip: the rest of a set lifted with it.
 */
const blockFor = (e, plots, block = null) => block || (e?.areaKey && plots?.get?.(e.areaKey)) || plots?.get?.(e?.plotKey);
const agentSiteAt = (e, at, plots, o = {}) => PLACE.moveSite(e, at, blockFor(e, plots, o.block), plots, MOVE_WORDS, o.skip);
/** Agent e's building moved to spot (from agentSiteAt), kept there for good: whether it was. o: moveTo's { member, free }. */
const moveAgent = (e, spot, plots, block = null, o = {}) => PLACE.moveTo(e, spot, blockFor(e, plots, block), o);
/** Whether e's building was put somewhere on purpose (a free site), standing there even in a group with an area. */
const agentFreeOf = (e) => siteOf(e?.a?.key)?.free === true;
/** Lets go of e's free site's hold (it joined a group with an area, or the group gained one: it walks in). */
function clearFreePlace(key) {
  const site = siteOf(key);
  if (!site?.free) return;
  const { free, ...rest } = site;
  keepSite(key, rest);
}
/** Where agent e's building stands now ({ spot, foot }: the dashed footprint a lifted one leaves). */
const agentFootprint = (e) => PLACE.footprintOf(e);
/** What keeps agent e's building where it is (its site, or null: its station), to put back with restoreAgentPlace. */
const agentPlaceOf = (e) => siteOf(e?.a?.key);
/** A move undone: agent e's building back on the site it had, or (none) its station again. */
function restoreAgentPlace(e, place) {
  const key = e?.a?.key;
  if (!key) return;
  if (place) keepSite(key, place);
  else forgetSite(key);
}

const CROWNS = ['spire', 'dome', 'antenna', 'helipad', 'pyramid', 'garden', 'stepped', 'tank'];
// (the zone sets: each zone's own buildings, sets.js; as each lands it goes here, and in ZONE_KINDS)
const SETS = { residential: HOMES, commercial: SHOPS, harbor: DOCKS, civic: CIVIC };
const setOf = (kind) => Object.values(SETS).find((s) => s.has(kind)) || null;
/** Whether a kind has no crown to choose: a works, or one of a zone set's. */
const isBare = (kind) => isWorks(kind) || !!setOf(kind);
const LOOK_KINDS = [...KIND_NAMES, ...WORKS_NAMES, ...Object.values(SETS).flatMap((s) => s.NAMES)]; // (what Change look steps through: the towers, the works, then each zone's)
const LOOK_WEIGHTS = { kind: null, crown: null }; // (City's sheet: every kind and crown as likely as the next)
const PLACES = new Map(); // (each agent's block and station, as its tower was last drawn: for its picture in its panel)
// (what each is called, as its panel says it)
const TITLES = {
  glass: 'glass', brick: 'brick', stone: 'stone', deco: 'art deco', modern: 'modern',
  spire: 'a spire', dome: 'a dome', antenna: 'an antenna', helipad: 'a helipad', pyramid: 'a pyramid', garden: 'a roof garden',
  stepped: 'a stepped top', tank: 'a water tank',
  ...Object.fromEntries(WORKS_NAMES.map((k) => [k, WORKS[k].title])),
  ...Object.assign({}, ...Object.values(SETS).map((s) => s.titles)),
};
/** What each zone's block hands its agents (zones.js): a zone not here (downtown, or one with no set yet) gives towers. */
const ZONE_KINDS = { industry: WORKS_NAMES, ...Object.fromEntries(Object.entries(SETS).map(([z, s]) => [z, s.NAMES])) };
const kindsOn = (plotKey) => ZONE_KINDS[zoneOf(plotKey)] || KIND_NAMES;
const LOOKS = lookRules({
  kindsOn, kinds: LOOK_KINDS, crowns: CROWNS,
  weights: LOOK_WEIGHTS, titles: TITLES, bare: isBare, hash, places: PLACES, siteOf, chosenLook, chooseLook,
});
const { blockLook, lookOf, lookHas } = LOOKS;
/**
 * Steps e's tower's kind (part 'kind') or its crown ('crown') on to the next (step -1: the one before), as chosen
 * from now on (Town flow's look rules). { part, name, title, chosen, works } (works: it's a works now, not a tower),
 * or null where it can't be kept: no session key yet.
 */
function changeLook(e, part, step) {
  const r = LOOKS.changeLook(e, part, step);
  if (!r) return r;
  const { bare, ...rest } = r;
  return { ...rest, works: bare };
}
/** How high agent a's building reaches (its look L's kind: a tower's roof, or a works' tallest part). */
function heightOf(a, L) {
  const { n } = storeysFor(a?.tokensUsed);
  const set = setOf(L?.kind);
  return set ? set.top(L.kind, n) : isWorks(L?.kind) ? worksTop(L.kind, n) : zOf(n);
}
/** Its look, as it was last drawn where it stands (or by the agent, before that). */
const lookNow = (e) => lookOf(e.id, e.station, e.plotKey ?? e.plot?.key, e.a?.key);

// ---------- the crowns ----------

/** A point on the roof's plane (gx, gy) at height z, as a path of the circle of radius r round it. */
function ring(ctx, gx, gy, z, r, n = 20) {
  ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const [px, py] = iso(gx + Math.cos(a) * r, gy + Math.sin(a) * r, z);
    if (i) ctx.lineTo(px, py);
    else ctx.moveTo(px, py);
  }
  ctx.closePath();
}

/** A tower's crown on its roof (fp, at height z), in col: how high over the roof it reaches. */
function drawCrown(ctx, crown, [x0, y0, x1, y1], z, col, t, seed) {
  const [cx, cy] = [(x0 + x1) / 2, (y0 + y1) / 2];
  const [w, d] = [x1 - x0, y1 - y0];
  const C = faceCols(col);
  switch (crown) {
    case 'spire': {
      box(ctx, cx - 0.22, cy - 0.22, 0.44, 0.44, 9, C, z);
      const [sx, sy] = iso(cx, cy, z + 9);
      inkPoly(ctx, [[sx - 5, sy], [sx, sy + 2.5], [sx, sy - 40]], C.left);
      inkPoly(ctx, [[sx, sy + 2.5], [sx + 5, sy], [sx, sy - 40]], C.right, C.left);
      return 49;
    }
    case 'dome': {
      box(ctx, cx - w * 0.3, cy - d * 0.3, w * 0.6, d * 0.6, 5, faceCols(dim('#d8ccb4')), z);
      const [dx, dy] = iso(cx, cy, z + 5);
      const r = (w + d) * 32 * 0.3;
      const g = ctx.createLinearGradient(dx - r, 0, dx + r, 0);
      g.addColorStop(0, C.top);
      g.addColorStop(0.6, C.left);
      g.addColorStop(1, C.right);
      ctx.beginPath();
      ctx.ellipse(dx, dy, r, r * 0.9, 0, Math.PI, 0);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(dx, dy, r, r * 0.9, 0, Math.PI, 0);
      ctx.ellipse(dx, dy, r, r * 0.3, 0, 0, Math.PI);
      stroke(ctx, C.left);
      ctx.beginPath(); // (its ribs)
      for (const k of [-0.5, 0, 0.5]) { ctx.moveTo(dx + r * k, dy + r * 0.3 * Math.sqrt(1 - k * k)); ctx.quadraticCurveTo(dx + r * k * 0.9, dy - r * 0.8, dx, dy - r * 0.9); }
      stroke(ctx, C.left, 0.5);
      rr(ctx, dx - 2, dy - r * 0.9 - 7, 4, 8, 1, dim('#c9a23c'));
      return r * 0.9 + 13;
    }
    case 'antenna': {
      box(ctx, cx - 0.3, cy - 0.25, 0.6, 0.5, 6, faceCols(dim('#8d949e')), z);
      ctx.strokeStyle = dim('#4a505b');
      ctx.lineWidth = 1.6;
      line(ctx, [cx - 0.15, cy, z + 6], [cx - 0.15, cy, z + 42]);
      ctx.lineWidth = 1.2;
      line(ctx, [cx + 0.25, cy + 0.15, z + 6], [cx + 0.25, cy + 0.15, z + 28]);
      ctx.lineWidth = 0.7;
      for (const k of [16, 26, 34]) line(ctx, [cx - 0.3, cy, z + k], [cx, cy, z + k]);
      const [tx, ty] = iso(cx + 0.25, cy + 0.15, z + 29);
      ellipse(ctx, tx, ty, 1.5, 1.5, DARK > 0.3 && Math.sin(t * 2.6 + seed) > 0 ? '#ff4a3a' : dim('#a33a30'));
      return 44;
    }
    case 'helipad': {
      ring(ctx, cx, cy, z + 1, Math.min(w, d) * 0.4);
      ctx.fillStyle = dim('#3d434e');
      ctx.fill();
      ctx.strokeStyle = dim('#f6c343', 0.6);
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.strokeStyle = dim('#f4f1ea', 0.6);
      ctx.lineWidth = 1.6;
      const s = Math.min(w, d) * 0.16;
      line(ctx, [cx - s, cy - s * 1.2, z + 1], [cx - s, cy + s * 1.2, z + 1]);
      line(ctx, [cx + s, cy - s * 1.2, z + 1], [cx + s, cy + s * 1.2, z + 1]);
      line(ctx, [cx - s, cy, z + 1], [cx + s, cy, z + 1]);
      return 4;
    }
    case 'pyramid': {
      const [T, R, B, L, A] = [iso(x0, y0, z), iso(x1, y0, z), iso(x1, y1, z), iso(x0, y1, z), iso(cx, cy, z + 26)];
      inkPoly(ctx, [T, R, A], C.top, C.left);
      inkPoly(ctx, [L, T, A], C.top, C.left);
      inkPoly(ctx, [R, B, A], C.right, C.left);
      inkPoly(ctx, [B, L, A], C.left);
      return 26;
    }
    case 'garden': {
      box(ctx, x0 + 0.08, y0 + 0.08, w - 0.16, d - 0.16, 2.5, faceCols(dim('#7a5a3c')), z);
      poly(ctx, [iso(x0 + 0.14, y0 + 0.14, z + 2.5), iso(x1 - 0.14, y0 + 0.14, z + 2.5), iso(x1 - 0.14, y1 - 0.14, z + 2.5), iso(x0 + 0.14, y1 - 0.14, z + 2.5)], dim('#5c9a4c'));
      for (const [px, py, s] of [[0.3, 0.3, 1], [0.7, 0.35, 0.8], [0.4, 0.72, 0.9], [0.75, 0.75, 0.7]]) {
        const [tx, ty] = iso(x0 + w * px, y0 + d * py, z + 2.5);
        ellipse(ctx, tx, ty - 7 * s, 6 * s, 5.5 * s, dim('#3f7d3a'));
        ellipse(ctx, tx - 1.5 * s, ty - 9 * s, 3 * s, 2.5 * s, dim('#68ad58'));
      }
      return 14;
    }
    case 'stepped': {
      let h = 0;
      for (const [i, k] of [[0.12, 7], [0.3, 7], [0.48, 9]]) {
        box(ctx, x0 + w * i, y0 + d * i, w * (1 - 2 * i), d * (1 - 2 * i), k, C, z + h);
        h += k;
      }
      ctx.strokeStyle = dim('#c9a23c');
      ctx.lineWidth = 1.4;
      line(ctx, [cx, cy, z + h], [cx, cy, z + h + 10]);
      return h + 10;
    }
    default: { // (the tank: a wooden water tank on its legs)
      ctx.strokeStyle = dim('#4a3a2c');
      ctx.lineWidth = 1.3;
      for (const [lx, ly] of [[-0.18, -0.18], [0.18, -0.18], [0.18, 0.18], [-0.18, 0.18]]) line(ctx, [cx + lx, cy + ly, z], [cx + lx, cy + ly, z + 9]);
      const [tx, ty] = iso(cx, cy, z + 9);
      const wood = dim('#a07a55');
      rr(ctx, tx - 10, ty - 15, 20, 15, 2, wood);
      ellipse(ctx, tx, ty, 10, 3.6, faceCols(wood).right);
      rr(ctx, tx - 10, ty - 15, 20, 15, 2);
      stroke(ctx, wood);
      rr(ctx, tx - 10, ty - 9, 20, 2, 1, col);
      inkPoly(ctx, [[tx - 11, ty - 15], [tx, ty - 23], [tx + 11, ty - 15]], dim('#7a5e48'));
      return 25;
    }
  }
}

/** The harness's sign near the top of the tower's face toward you: its glyph in its colour, on a disc, lit at night. */
function drawLogo(ctx, H, [x0, , x1, y1], z, asleep) {
  const [sx, sy] = iso((x0 + x1) / 2, y1, z - STOREY_MID);
  const lit = DARK > 0.3 && !asleep;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.transform(1, 0.5, 0, 1, 0, 0); // (the face's plane: along it, and up)
  ellipse(ctx, 0, 0, 6.5, 6.5, lit ? '#fffaf0' : dim('#f4f1ea', 0.6));
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = asleep ? dim('#8a8f99') : dim(H.shade, 0.4);
  ctx.stroke();
  ctx.fillStyle = asleep ? dim('#8a8f99') : H.body;
  ctx.font = `800 9px ${SANS}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(H.glyph, 0, 0.5);
  ctx.restore();
  if (lit) glow(ctx, sx, sy, 16, alpha(H.body, 0.35 * DARK));
}
const STOREY_MID = 7; // (how far under the roof the sign hangs: the top storey's middle)

const BEACON_R = 4; // (its radius: big enough to read at overview zoom too — fast-loop §6.3, #153)
const BEACON_LINE = 'rgba(16,20,30,0.9)'; // (a thin dark outline so the colour dot reads on bright roofs by day and at night)

/** The beacon on the very top: the agent's state, lit, blinking when it wants you; dark when it's idle, asleep or done with. */
function drawBeacon(ctx, x, y, vs, t, seed) {
  const st = STATE[vs] || STATE.idle;
  const blink = vs === 'blocked' ? Math.sin(t * 10 + seed) > 0 : true;
  const on = vs !== 'asleep' && vs !== 'idle' && vs !== 'rested' && blink;
  const k = vs === 'done' ? 0.6 + 0.4 * Math.sin(t * 2.5 + seed) : BUSY.has(vs) ? 0.75 + 0.25 * Math.sin(t * 5 + seed) : 1;
  if (on) glow(ctx, x, y, 16, alpha(st.color, 0.6 * k)); // (the glow under the dot, so its outline stays crisp)
  ellipse(ctx, x, y, BEACON_R, BEACON_R, on ? st.color : dim('#5d6470'));
  ctx.strokeStyle = BEACON_LINE;
  ctx.lineWidth = 1;
  ctx.stroke();
}

const SITE = { board: '#eeeae0', rail: '#f08a24', cabin: '#f39a2b', cone: '#f26b1d' };
/**
 * A building site round a tower going up (its footprint from (x, y), FOOT each way), the parts in front of it: the
 * hoarding along its two near sides, white boards with a signal-orange rail, a site cabin up on a gantry over its
 * corner, its windows lit after dark, and cones out along its side.
 */
function drawSite(ctx, x, y, seed) {
  const [m, H] = [0.1, 7];
  const [x1, y1] = [x + FOOT + m, y + FOOT + m];
  const board = faceCols(dim(SITE.board));
  box(ctx, x - m, y1 - 0.04, FOOT + 2 * m, 0.04, H, board); // (along the face toward you, lower left)
  box(ctx, x1 - 0.04, y - m, 0.04, FOOT + 2 * m - 0.04, H, board); // (and lower right)
  ctx.beginPath(); // (its boards' joints)
  for (let u = x - m + 0.3; u < x1 - 0.1; u += 0.3) { ctx.moveTo(...iso(u, y1, 0)); ctx.lineTo(...iso(u, y1, H - 1.6)); }
  for (let v = y - m + 0.3; v < y1 - 0.1; v += 0.3) { ctx.moveTo(...iso(x1, v, 0)); ctx.lineTo(...iso(x1, v, H - 1.6)); }
  stroke(ctx, board.left, 0.45);
  box(ctx, x - m, y1 - 0.05, FOOT + 2 * m, 0.05, 1.6, faceCols(dim(SITE.rail, 0.7)), H - 1.6);
  box(ctx, x1 - 0.05, y - m, 0.05, FOOT + 2 * m - 0.05, 1.6, faceCols(dim(SITE.rail, 0.7)), H - 1.6);
  // the cabin, over the near corner on its gantry's legs
  const [cx, cy, cw, cd, cz] = [x + FOOT - 0.66, y + FOOT - 0.3, 0.62, 0.34, H + 1];
  ctx.beginPath();
  for (const [lx, ly] of [[cx + 0.04, cy + cd], [cx + cw, cy + cd], [cx + cw, cy + 0.04]]) { ctx.moveTo(...iso(lx, ly, H)); ctx.lineTo(...iso(lx, ly, cz)); }
  stroke(ctx, dim('#8a929b'), 1.2);
  box(ctx, cx, cy, cw, cd, 8, faceCols(dim(SITE.cabin, 0.7)), cz);
  const win = DARK > 0.3 ? '#ffd98a' : dim('#b4d8ee');
  quadOnY(ctx, cy + cd, cx + 0.1, cx + 0.28, cz + 3, cz + 6, win);
  quadOnY(ctx, cy + cd, cx + 0.36, cx + 0.54, cz + 3, cz + 6, win);
  quadOnX(ctx, cx + cw, cy + 0.08, cy + 0.26, cz + 3, cz + 6, win);
  // the cones
  for (const [u, v] of [[x1 + 0.16, y + 0.3 + (seed % 3) * 0.1], [x1 + 0.16, y + 0.9], [x + 0.35, y1 + 0.16]]) {
    const [px, py] = iso(u, v);
    poly(ctx, [[px - 2.6, py], [px + 2.6, py], [px, py - 7]], dim(SITE.cone, 0.7));
    poly(ctx, [[px - 1.7, py - 2.6], [px + 1.7, py - 2.6], [px + 1.1, py - 4.2], [px - 1.1, py - 4.2]], dim('#ffffff', 0.7));
    ctx.fillStyle = dim('#2e3440');
    ctx.fillRect(px - 3.2, py - 0.4, 6.4, 1.2);
  }
}

/**
 * An agent's tower with its corner at (x, y): returns its roof and crown's top, as the overlay wants them. power: its
 * block's on the grid (power.js): after dark more of its windows are lit, its lobby, and floodlights up its crown.
 */
function drawAgentTower(ctx, x, y, a, id, vs, t, band, L = lookOf(id, null, null, a.key), power = false) {
  const H = HARNESS[a.harness] || HARNESS.claude;
  const asleep = vs === 'asleep';
  const busy = BUSY.has(vs);
  const { n } = storeysFor(a.tokensUsed);
  const accent = band || '#f6c343';
  // (how many of its windows are lit after dark: one done with, as an office block's, some; on the grid, more)
  const own = busy ? 0.85 : vs === 'blocked' || vs === 'done' ? 0.6 : vs === 'idle' ? 0.35 : vs === 'rested' ? 0.3 : 0.15;
  const lit = power ? 1 - (1 - own) * 0.45 : own;
  const flood = power && !asleep;
  if (isWorks(L.kind)) { // (a works: its sign on its hall, its beacon on its stack)
    const w = drawWorks(ctx, { x, y, kind: L.kind, n, accent, seed: L.seed, lit, asleep, busy, vs, t });
    if (flood) floodlight(ctx, w.face, w.faceZ, 0, w.faceZ * 0.8); // (its hall, up to its sign)
    drawLogo(ctx, H, w.face, w.faceZ, asleep);
    drawBeacon(ctx, w.beacon[0], w.beacon[1], vs, t, L.seed);
    return { z: worksTop(L.kind, n), crown: 0, top: w.beacon[1] };
  }
  const set = setOf(L.kind);
  if (set) { // (one of a zone's own: its sign on its face, its beacon on its top)
    const w = set.draw(ctx, { x, y, kind: L.kind, n, accent, seed: L.seed, lit, asleep, busy, vs, t });
    if (flood) floodlight(ctx, w.face, w.faceZ, 0, w.faceZ * 0.8);
    drawLogo(ctx, H, w.face, w.faceZ, asleep);
    drawBeacon(ctx, w.beacon[0], w.beacon[1], vs, t, L.seed);
    return { z: set.top(L.kind, n), crown: 0, top: w.beacon[1] };
  }
  const { z, fp } = drawTower(ctx, { x, y, w: FOOT, d: FOOT, kind: L.kind, n, accent, seed: L.seed, lit, asleep, power: flood });
  drawLogo(ctx, H, fp, z, asleep);
  const col = dim(asleep ? mix(accent, '#7d838d', 0.55) : accent);
  drawPlant(ctx, L.crown, fp, z, L.seed, asleep ? (c) => mix(c, '#7d838d', 0.55) : (c) => c);
  const crown = drawCrown(ctx, L.crown, fp, z, col, t, L.seed);
  if (flood) floodlight(ctx, fp, z, crown);
  const going = busy && n < TALL; // (going up: a crane on its roof, a building site round its foot)
  if (going) drawCrane(ctx, fp[0] + 0.1, fp[1] + 0.1, z, t, L.seed, 1.9);
  if (going) drawSite(ctx, x, y, L.seed);
  const [bx, by] = iso((fp[0] + fp[2]) / 2, (fp[1] + fp[3]) / 2, z + crown + 3);
  drawBeacon(ctx, bx, by, vs, t, L.seed);
  return { z, crown, top: by };
}

// ---------- what the world asks of an agent ----------

/** The agent's tower, where its station is (the world's drawStation): returns where it's to be clicked. */
function drawStation(ctx, e, { vs, t, band }) {
  const [x, y] = cornerOf(e);
  if (e.station != null) PLACES.set(e.id, [e.station, e.plotKey ?? e.plot?.key]);
  const L = lookNow(e);
  const { top } = drawAgentTower(ctx, x, y, e.a || {}, e.id, vs, t, band, L, powered(e.plotKey ?? e.plot?.key));
  e.towerTop = top; // (for what floats over it this frame: placeOf)
  e.works = isWorks(L.kind); // (and for the traffic: a works at work sends lorries out, traffic.js)
  const [mx, my] = iso(x + FOOT / 2, y + FOOT / 2);
  return { x0: mx - FOOT * 32, y0: top - 10, x1: mx + FOOT * 32, y1: my + FOOT * 16 };
}

/** The shadows of the block's towers (its headquarters' and each agent's), on its ground before anything stands. */
function drawTowerShadows(ctx, p) {
  for (const e of p.ents || []) {
    if (e.gone != null || e.gx == null) continue;
    const [x, y] = cornerOf(e);
    const L = lookNow(e);
    const a = 0.26 * (1 - DARK * 0.75);
    const set = setOf(L.kind);
    if (set) set.shadow(ctx, L.kind, x, y, storeysFor(e.a?.tokensUsed).n, a);
    else if (isWorks(L.kind)) worksShadow(ctx, L.kind, x, y, storeysFor(e.a?.tokensUsed).n, a);
    else castShadow(ctx, x + 0.1, y + 0.1, FOOT - 0.2, FOOT - 0.2, heightOf(e.a, L), a);
  }
}

/** A subagent's delivery van, parked at the door (o.scale: the world's half size, as it grows in); white, its stripe. */
function drawVan(ctx, x, y, o) {
  const s = (o.scale || 0.5) / 0.5;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  softShadow(ctx, 3, 2, 16, 7, 0.35 * (1 - DARK * 0.5));
  const body = dim(o.band || '#f4f1ea', 0.6);
  const [w, d] = [0.32, 0.62];
  box(ctx, -w / 2, -d / 2, w, d * 0.68, 11, faceCols(body), 1.5); // (the box at the back)
  box(ctx, -w / 2, -d / 2 + d * 0.68, w, d * 0.32, 7, faceCols(body), 1.5); // (the cab)
  const glass = DARK > 0.5 ? dim('#2b3a4c') : dim('#7fa6c2');
  poly(ctx, [iso(-w / 2 + 0.04, d / 2, 4), iso(w / 2 - 0.04, d / 2, 4), iso(w / 2 - 0.04, d / 2, 8), iso(-w / 2 + 0.04, d / 2, 8)], glass);
  const H = HARNESS[o.harness] || HARNESS.claude;
  poly(ctx, [iso(w / 2, -d / 2 + 0.05, 6), iso(w / 2, -d / 2 + d * 0.66, 6), iso(w / 2, -d / 2 + d * 0.66, 8.5), iso(w / 2, -d / 2 + 0.05, 8.5)], dim(H.body, 0.6));
  for (const [wx, wy] of [[w / 2, -d / 2 + 0.12], [w / 2, d / 2 - 0.1]]) ellipse(ctx, ...iso(wx, wy, 1.6), 2.4, 2.2, dim('#1d1f24'));
  ctx.restore();
}

/** The agent: on the map, nothing (its tower's its station) but its subagents' vans; in its panel, its tower, small. */
function drawAgent(ctx, x, y, o) {
  if (o.minion) return drawVan(ctx, x, y, o);
  if (!o.agent) return;
  const a = o.agent;
  const vs = a.vs || a.state || 'idle';
  const L = lookOf(a.id, null, null, a.key);
  const tall = heightOf(a, L) + 60;
  const k = Math.min(0.5, 58 / tall);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  drawAgentTower(ctx, -FOOT / 2, -FOOT / 2, a, a.id, vs, o.t || 0, o.band, L);
  ctx.restore();
}
const drawFootprint = () => {}; // (no shadow of a figure: the tower casts its own, drawTowerShadows)
const noCutout = () => true; // (a tower or a van: no ink line round it)

/** Its tower's top and its foot on the screen, for what floats over it and the rings round it. */
function placeOf(e) {
  const [cx, cy] = middleOf(e);
  const [x, y] = iso(cx, cy);
  return { x, y, top: (e.towerTop ?? y - heightOf(e.a, lookNow(e)) - 30) - 6 };
}

/** A tool call's float: up off the top of its tower. */
function particle(e, cat) {
  const glyphs = CAT_GLYPHS[cat] || CAT_GLYPHS.other;
  const { x, top } = placeOf(e);
  return { x: x + 26, y: top + 14, g: glyphs[(Math.random() * glyphs.length) | 0], c: CAT_COLOR[cat] || CAT_COLOR.other, font: `600 10px ${MONO}` };
}

const BADGE_PRI = { blocked: 0, error: 1, done: 2, thinking: 3, tool: 4, responding: 5 }; // (who gets the nearest free spot first)
const BADGE_BOB = { thinking: 0.5, tool: 0.5, responding: 0.5, blocked: 1, done: 1.4, error: 0.5 };

/** What floats over a tower's top for its state: a thought cloud, its state's bubble, or zzz; null when none floats. */
function badgeFor(vs, a) {
  if (vs === 'thinking') return { kind: 'thought' };
  if (vs === 'tool') return { kind: 'bubble', text: TOOL_ICON[a.tool?.cat] || TOOL_ICON.other, o: {} };
  if (vs === 'responding') return { kind: 'bubble', text: '💬', o: {} };
  if (vs === 'blocked') return { kind: 'bubble', text: 'needs you', o: { bg: '#ff8a3d', fg: '#1f1006', emoji: false, size: 12 } };
  if (vs === 'done') return { kind: 'bubble', text: a.question ? '?' : '!', o: { bg: '#ffd34d', fg: '#2a1f00', emoji: false, size: 16 } };
  if (vs === 'error') return { kind: 'bubble', text: '✕', o: { bg: '#ff5f6d', fg: '#fff', emoji: false } };
  if (vs === 'idle' || vs === 'asleep') return { kind: 'zzz' };
  return null;
}

let BADGE_POS = new Map(); // (this frame's bubble/thought offsets from (x, by): layoutOverlays fills it before the overlays draw)

/** The box around a badge's anchor in world units (including its tail or trailing dots), padded past what bob can add. */
function badgeBox(ctx, badge, k, pad) {
  if (badge.kind === 'thought') return { l: -12 * k - pad, t: -24 * k - pad, r: 28 * k + pad, b: 11 * k + pad };
  const o = badge.o || {};
  const emoji = o.emoji !== false && /\p{Extended_Pictographic}/u.test(badge.text);
  ctx.save();
  ctx.font = emoji ? `16px ${EMOJI}` : `800 ${o.size || 13}px ${o.font || SANS}`;
  const w = Math.max(28, ctx.measureText(badge.text).width + 16);
  ctx.restore();
  return { l: -10 * k - pad, t: -26 * k - pad, r: (w - 10) * k + pad, b: 7 * k + pad };
}

/**
 * Called by the world just before it draws the frame's overlays: stack/offset every agent's bubble (or thought cloud)
 * so no bubble hides another's glyph at density, each as near its own tower's top as it can sit. Needs-you first, then
 * error, done, then working states; ties by entity id, so bubbles never swap places as depth order or zoom changes.
 * Fading-out towers and zzz keep their natural spot above their own tower.
 */
function layoutOverlays(ents, ctx, zoom = 1) {
  const z = zoom || 1;
  const k = clamp(1 / z, 0.9, 1.9);
  const pad = Math.max(3.5, 2 / z); // (each side's margin: two boxes leave ≥ 2×pad between bodies, more than bob's reach)
  const items = [];
  for (const e of ents || []) {
    if (!e || e.gone != null || !e.a || e.gx == null) continue;
    const vs = e.a.vs || e.a.state || 'idle';
    const badge = badgeFor(vs, e.a);
    if (!badge || badge.kind === 'zzz') continue;
    const { x, top } = placeOf(e);
    items.push({ key: e.id, pri: BADGE_PRI[vs] ?? 9, x, y: top - 6, ...badgeBox(ctx, badge, k, pad) });
  }
  BADGE_POS = stackOffsets(items, { stepX: 30 * k, stepY: 32 * k });
}

function drawOverlay(ctx, e, { vs, t, k, a, selected, hovered, zoom, chip }) {
  const { x, y, top } = placeOf(e);
  const bob = Math.sin(t * 3 + (e.seed || 0)) * 2;
  const [dx, dy] = BADGE_POS.get(e.id) || [0, 0];
  const bx = x + dx, by = top - 6 + dy;
  const badge = badgeFor(vs, a);
  if (badge?.kind === 'thought') thought(ctx, bx, by + bob * 0.5, k, t);
  else if (badge?.kind === 'bubble') bubble(ctx, bx, by + bob * BADGE_BOB[vs], k, badge.text, badge.o);
  else if (badge?.kind === 'zzz') zzz(ctx, x + 6, top + 4, k, t * (vs === 'asleep' ? 0.6 : 1), e.seed || 0);
  // its name under it, zoomed in; one done with only close up (as the city builds up, they'd crowd the map), or picked out
  if (zoom >= (vs === 'rested' ? 1.2 : 0.5) || selected || hovered) {
    tag(ctx, x, y + FOOT * 16 + 6, clamp(1 / zoom, 1, 1.7), trunc(a.title || a.name || a.id, 26), (STATE[vs] || STATE.idle).color, selected, { selBorder: '#f6c343', chip });
  }
}

/**
 * Its group's flag (Town flow's flag): a pennant on a mast off its roof, beside its beacon, in the group's colour
 * (color), flying in the wind. No name on it: that's in its tag.
 */
function drawFlag(ctx, e, { t, color }) {
  const { x, top } = placeOf(e);
  const px = x - FOOT * 12;
  const [foot, tip] = [top + 18, top - 12];
  const wave = Math.sin(t * 3.2 + (e.seed || 0)) * 1.6;
  ctx.beginPath();
  ctx.moveTo(px, foot);
  ctx.lineTo(px, tip - 2);
  ctx.strokeStyle = dim('#4a505a');
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  ctx.stroke();
  inkPoly(ctx, [[px, tip], [px + 19, tip + 5 + wave], [px, tip + 10]], dim(color, 0.5)); // (a signal, as its beacon is: the night reaches it halfway)
}

/**
 * Rings round the tower's foot: pulsing when it wants you, safety yellow when it's picked out; kin (a colour): one of
 * a lit group's, a lesser ring in its colour.
 */
function drawRings(ctx, e, { vs, t, selected, hovered, kin }) {
  const { x, y } = placeOf(e);
  const [rx, ry] = [FOOT * 32 + 14, FOOT * 16 + 7];
  if (vs === 'blocked' || vs === 'done') {
    // one ring per building (not two overlapping pulses), tighter to its foot and quieter, so a block's don't blob (§6.3)
    const ph = (t * 0.7) % 1;
    ellipse(ctx, x, y, rx + ph * 8, ry + ph * 4);
    ctx.strokeStyle = alpha(STATE[vs].color, (1 - ph) * 0.5);
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  if (selected) {
    ellipse(ctx, x, y, rx, ry);
    ctx.setLineDash([8, 6]);
    ctx.lineDashOffset = -t * 12;
    ctx.strokeStyle = '#f6c343';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.setLineDash([]);
    return;
  }
  if (kin) {
    ellipse(ctx, x, y, rx - 4, ry - 2);
    ctx.strokeStyle = alpha(kin, 0.9);
    ctx.lineWidth = 1.75;
    ctx.stroke();
  }
  if (hovered) {
    ellipse(ctx, x, y, rx - 2, ry - 1);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

export {
  FOOT, SLOTS, CROWNS, LOOK_KINDS, SETS, setOf, slotOf, placesFor, freeSpot, stationAt, blockClear, agentSiteAt, moveAgent, agentFootprint, agentPlaceOf, restoreAgentPlace, agentFreeOf, clearFreePlace, stationDepth, blockLook, lookOf, changeLook, lookHas, heightOf, drawStation,
  drawTowerShadows, drawAgent, drawFootprint, noCutout, particle, drawBeacon, drawOverlay, drawRings, drawFlag, layoutOverlays,
};

onWear(() => PLACES.clear()); // (worn again: where each was last drawn, forgotten)
