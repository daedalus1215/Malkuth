// Matter's sheets, one per scale (#171 Dust, #172 Cells, #173 Atoms; scaffolded in #170): Dust is drawn here, and
// Cells and Atoms swap in their own look over it (js/cells.js, js/atoms.js). A sheet keeps what it has no
// counterpart for (docs/specs/eras.md §3.4): the scale's medium is the ground's tiles (the palette's colours, laid by
// the world's own fallback, under the mood's air: js/mood.js), each agent a mote at its anchor — its state's colour
// at the core, its harness's halo, its model's band — and a tool call's float rises off it while it works. Each
// lot's headquarters is its core (js/core.js, #204); ways' traffic, the river, zoning and country are left out on
// purpose, and the rim is the medium's feather into the dark (#202). The rails the sheets are built inside are
// settled in #176: particles are the idiom, anchors are the law; the ground is the medium; growth reads in steps;
// zoomed out, motes condense.
import { iso, hash2, clamp, MONO, trunc } from '../../draw.js';
import { HARNESS, STATE, TOOL_ICON, BANDS, GROUND, FLOAT } from './js/palette.js';
import { tickMote, drawMote, motePlaying, drawArrival, drawFloat, colourOf, bobOf, rgba } from './js/motes.js';
import { makeMood } from './js/mood.js';
import { makeGroups } from './js/groups.js';
import { cellsLook } from './js/cells.js';
import { atomsLook } from './js/atoms.js';
import { register, blend, morph, wear, gliding } from './js/glide.js';
import { tablesOf, catalogOf, pieceArt, drawPiece, drawLinks, stirFrom, stirring } from './js/pieces.js';
import { siteAt } from './js/site.js';
import { makeCore } from './js/core.js';
import { VOICES } from './js/sound.js';
import { STORE, ITEMS, tickets, cantBuild, placeItem, removeItem, turnItem, turns, itemInfo, showItems, hiddenItems, removeHidden, lotClear, useItemArt, reshow, sizeOf, ruleOf } from '../city/js/build.js';

const TAU = Math.PI * 2;
const noop = () => {};

const BUSY_VS = new Set(['thinking', 'tool', 'responding']);

/** The agent's mote (#171's second look, on the #180 prototype): a speck of light, not a target. Its core a soft
 * point, white at its heart, in its state's colour (faded from the last: js/motes.js); its harness's light the haze
 * round it; its model a thin arc orbiting it, as a ring seen edge-on, quicker at work; it bobs, slowly, its pool of
 * light on the ground under it widening as it rises (drawPool). New, it condenses out of dust; gone, it disperses.
 * In the beam (beam: 0–1, js/mood.js) it brightens. Particles Off: the plain rings. */
function drawAgent(ctx, x, y, o, level = 'full', beam = 0) {
  const a0 = ctx.globalAlpha;
  const h = HARNESS[o.harness] || HARNESS.omp;
  const s = o.scale || 1;
  const lit = level !== 'off';
  const col = colourOf(o);
  const core = rgba(col);
  if (!lit) return drawPlain(ctx, x, y - 9 * s, o, h, core, s);
  const t = o.t || 0;
  const cy = y - (9 + bobOf(o)) * s; // (it hangs over its pool, bobbing)
  drawMote(ctx, x, y, cy, { ...o, beam }, { core, halo: h.body }, 'under');
  drawArrival(ctx, x, cy, o, col);
  const glow = 1 + 0.6 * beam;
  const breath = o.vs === 'idle' ? 1 + 0.12 * Math.sin(t * 1.6 + (o.seed || 0)) : 1;
  const dim = o.vs === 'asleep' || o.vs === 'rested' ? 0.55 : 1;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  // the haze: its harness's light, soft, no edge
  const hr = 11 * s; // (wide and faint, so the core's colour holds its middle)
  const haze = ctx.createRadialGradient(x, cy, 0, x, cy, hr);
  haze.addColorStop(0, h.body);
  haze.addColorStop(0.3, h.body);
  haze.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = a0 * 0.16 * dim * glow;
  ctx.fillStyle = haze;
  ctx.beginPath();
  ctx.arc(x, cy, hr, 0, TAU);
  ctx.fill();
  // the model's arc: a ring seen edge-on, its near side bright, its far side faint, turning
  const spin = BUSY_VS.has(o.vs) ? 1.7 : dim < 1 ? 0.15 : 0.55;
  const a = t * spin + (o.seed || 0) * 2.3;
  const rx = 6.2 * s;
  const ry = 2.3 * s;
  const tilt = -0.32;
  ctx.strokeStyle = o.band || BANDS[0];
  ctx.lineWidth = Math.max(1, 1.2 * s);
  ctx.lineCap = 'round';
  const SEG = 7;
  const span = 2.2; // (radians of the ring lit: an arc, not a hoop)
  for (let i = 0; i < SEG; i++) {
    const u0 = a + (span * i) / SEG;
    const u1 = a + (span * (i + 1)) / SEG;
    const near = 0.5 + 0.5 * Math.sin((u0 + u1) / 2); // (its lower half nearer the eye)
    const along = Math.sin((Math.PI * (i + 0.5)) / SEG); // (its ends fade)
    ctx.globalAlpha = a0 * (0.15 + 0.7 * near) * along * dim;
    ctx.beginPath();
    ctx.ellipse(x, cy, rx, ry, tilt, u0, u1);
    ctx.stroke();
  }
  // the core: a soft point, white at its heart
  const cr = 4.4 * s * breath;
  const point = ctx.createRadialGradient(x, cy, 0, x, cy, cr);
  point.addColorStop(0, `rgba(255,255,255,${(0.7 * dim).toFixed(3)})`); // (a pinpoint of white; the rest its state's colour, which says what it's doing)
  point.addColorStop(0.16, rgba(col, dim));
  point.addColorStop(0.55, rgba(col, 0.55 * dim));
  point.addColorStop(1, rgba(col, 0));
  ctx.globalAlpha = a0 * 0.85 * Math.min(1, glow);
  ctx.fillStyle = point;
  ctx.beginPath();
  ctx.arc(x, cy, cr, 0, TAU);
  ctx.fill();
  ctx.restore();
  drawMote(ctx, x, y, cy, { ...o, beam }, { core, halo: h.body }, 'over');
}

/** Particles Off: the plain rings — halo, band, core — with no gradient, glow or motion. */
function drawPlain(ctx, x, cy, o, h, core, s) {
  const a0 = ctx.globalAlpha;
  ctx.save();
  ctx.globalAlpha = a0 * 0.22;
  ctx.fillStyle = h.body;
  ctx.beginPath();
  ctx.arc(x, cy, 7 * s, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = a0 * 0.65;
  ctx.strokeStyle = o.band || BANDS[0];
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(x, cy, 4.6 * s, 0, TAU);
  ctx.stroke();
  ctx.globalAlpha = a0 * 0.95;
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(x, cy, 2.7 * s, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** Under the mote, its light on the ground (the world's footprint): a soft pool in its harness's colour, wider and
 * fainter the higher it bobs. Particles Off: a plain dark shadow, as before. */
function drawPool(ctx, x, y, o, level) {
  const s = o.scale || 1;
  const h = HARNESS[o.harness] || HARNESS.omp;
  const a0 = ctx.globalAlpha;
  ctx.save();
  if (level === 'off') {
    ctx.globalAlpha = a0 * 0.35;
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.ellipse(x, y, 9 * s, 4 * s, 0, 0, TAU);
    ctx.fill();
  } else {
    const b = bobOf(o); // (−1.8 … 1.8: higher, wider and fainter)
    const dim = o.vs === 'asleep' || o.vs === 'rested' ? 0.5 : 1;
    const r = (11 + b * 1.2) * s;
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(x, y);
    ctx.scale(1, 0.45);
    const pool = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    pool.addColorStop(0, h.body);
    pool.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = a0 * (0.2 - b * 0.03) * dim;
    ctx.fillStyle = pool;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/** Its anchor in the medium: a faint ring where the mote belongs — its identity, and the far view's condense target
 * (#180: the mote is no longer bound to it, but it is still where the mote is of). The drawn mote is what's clicked
 * (the world pushes drawAgent's box round its feet); a tether, fainter the further it stretches, shows the anchor's
 * pull while the mote is away from it. */
function drawStation(ctx, e) {
  if (e.gx == null) return;
  const [ax, ay] = iso(e.gx + 0.5, e.gy + 0.5);
  const away = e.pos && (Math.abs(e.pos[0] - e.gx - 0.5) > 0.08 || Math.abs(e.pos[1] - e.gy - 0.5) > 0.08);
  const a0 = ctx.globalAlpha;
  ctx.save();
  ctx.strokeStyle = '#8fa3cc';
  ctx.lineWidth = 1;
  ctx.globalAlpha = a0 * (away ? 0.2 : 0.35);
  ctx.beginPath();
  ctx.ellipse(ax, ay, 5.5, 2.75, 0, 0, TAU); // (a ring on the ground: the isometric squashes it)
  ctx.stroke();
  if (away) {
    const [mx, my] = iso(e.pos[0], e.pos[1]);
    const d = Math.hypot(mx - ax, my - ay);
    ctx.globalAlpha = a0 * clamp(0.28 - d / 300, 0.05, 0.28);
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(mx, my - 6); // (to the mote, which hangs a little above its position)
    ctx.stroke();
  }
  ctx.restore();
}

/** A tool call's float: up off the mote (the loop emits it; the world's drawParticles draws it). */
function particle(e, cat) {
  const [fx, fy] = e.pos || [e.gx + 0.5, e.gy + 0.5];
  const [x, y] = iso(fx, fy);
  return { x, y: y - 24, g: TOOL_ICON[cat] || TOOL_ICON.other, c: FLOAT, font: `600 11px ${MONO}`, cat: TOOL_ICON[cat] ? cat : 'other', draw: drawFloat }; // (drawn as a glyph of light: js/motes.js)
}

/** Its name, picked out or under the pointer: two motes of one harness and model are told apart by this alone. */
function drawOverlay(ctx, e, { x, y, vs, a, selected, hovered }) {
  if (!selected && !hovered) return;
  const name = trunc(a.title || a.name || a.id, 26);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = `600 10px ${MONO}`;
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(6, 8, 16, 0.85)'; // (a dark ground for the name, over the medium)
  ctx.strokeText(name, x, y + 14);
  ctx.fillStyle = (STATE[vs] || STATE.idle).color;
  ctx.fillText(name, x, y + 14);
  ctx.restore();
}

/** Selection, hover and a lit group's rings, round the mote. */
function drawRings(ctx, e, { x, y, selected, hovered, kin, scale }) {
  const a0 = ctx.globalAlpha;
  const cy = y - 9 * (scale || 1); // (the mote's pop-in: the rings rise with it, as drawAgent's mote does)
  ctx.save();
  if (kin) { // (a lit group: a ring in its colour)
    ctx.globalAlpha = a0 * 0.55;
    ctx.strokeStyle = kin;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(x, cy, 11, 0, TAU);
    ctx.stroke();
  }
  if (selected || hovered) {
    ctx.globalAlpha = a0 * (selected ? 0.9 : 0.4);
    ctx.strokeStyle = selected ? '#dfe8ff' : '#9fb0d6';
    ctx.lineWidth = selected ? 1.6 : 1.1;
    ctx.beginPath();
    ctx.arc(x, cy, selected ? 13 : 11, 0, TAU);
    ctx.stroke();
  }
  ctx.restore();
}

/** The dark above the medium: one still gradient (the scales have no sky's turn). */
function drawSky(ctx, W, H) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#060810');
  g.addColorStop(0.55, '#0a0e1c');
  g.addColorStop(1, '#0f1424');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

/** What lies on the medium: grit, and the odd spark that catches the light — two kinds, sparsely. */
function decorAt(x, y) {
  const h = hash2(x, y);
  if (h < 0.05) return { type: 'grit', dx: 0.3 + 0.4 * hash2(x + 13, y + 7), dy: 0.3 + 0.4 * hash2(x + 7, y + 13) };
  if (h < 0.075) return { type: 'spark', dx: 0.3 + 0.4 * hash2(x + 29, y + 3), dy: 0.3 + 0.4 * hash2(x + 3, y + 29) };
  return null;
}

function drawDecor(ctx, d, t) {
  const [x, y] = iso(d.gx, d.gy);
  const a0 = ctx.globalAlpha;
  ctx.save();
  if (d.type === 'spark') { // (a caught light: breathing, faintly)
    ctx.globalAlpha = a0 * (0.42 + 0.28 * Math.sin(t * 1.7 + d.gx * 3.1 + d.gy * 1.7));
    ctx.fillStyle = '#a9bede';
    ctx.fillRect(x - 0.9, y - 0.9, 1.8, 1.8);
  } else { // (grit: the medium's own grain)
    ctx.globalAlpha = a0 * 0.5;
    ctx.fillStyle = '#39415c';
    ctx.fillRect(x - 1, y - 0.6, 2, 1.2);
  }
  ctx.restore();
}

// ---------- what you build (#179: each scale its own eight pieces, on City's build machinery: js/pieces.js; where they settle: js/site.js) ----------

/** What's built, as this scale draws it, for the world to draw among the rest: [{ d, draw(ctx, t) -> hit }]. */
function matterItems() {
  const out = [];
  for (const [id, it] of ITEMS) {
    if (!it.art?.startsWith('matter.')) continue;
    const n = sizeOf(it.kind);
    out.push({ d: it.at[0] + it.at[1] + n, draw: (ctx, t) => { const hit = drawPiece(ctx, it.art, it.at, t, { born: STORE.sinceOf(it) }); return hit ? { ...hit, item: itemInfo(id) } : null; } });
  }
  return out;
}

/** While placing one: its squares, green where it can go, and it, faint. */
function drawGhost(ctx, e, spot, ok, o = {}) {
  const item = o.item;
  if (!item || !spot) return;
  const moving = item.id ? ITEMS.get(item.id) : null;
  const kind = moving?.art || item.kind;
  const n = sizeOf(moving?.kind || ruleOf(item.kind) || item.kind);
  ctx.save();
  ctx.beginPath();
  [iso(spot[0], spot[1]), iso(spot[0] + n, spot[1]), iso(spot[0] + n, spot[1] + n), iso(spot[0], spot[1] + n)].forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fillStyle = ok ? 'rgba(120,230,200,0.14)' : 'rgba(255,95,111,0.16)';
  ctx.fill();
  ctx.setLineDash([6, 5]);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = ok ? 'rgba(140,240,210,0.85)' : 'rgba(255,95,111,0.85)';
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha *= ok ? 0.75 : 0.4;
  drawPiece(ctx, kind, spot, performance.now() / 1000, { ghost: true });
  ctx.restore();
}

/**
 * A scale's sheet: the whole contract. id and label name the scale, hint its line in the
 * Options' Scale row, favicon the theme's mark (one for all three, until an era brings its own).
 */
export function matterSheet({ id, label, hint, favicon, look = null }) {
  const fx = { level: 'full' }; // (this scale's Particles setting, put in by the theme's dress: matter.js)
  const L = look === 'cells' ? cellsLook() : look === 'atoms' ? atomsLook() : null; // (a scale's own look over Dust's: js/cells.js, js/atoms.js)
  const mood = makeMood(fx, L?.mood);
  const groups = makeGroups(fx, L?.groups); // (an Area a nebula, groupmates threaded: js/groups.js) // (the ground as air, the beam, the dust in it, the bloom: js/mood.js)
  // the scale's own hooks, as drawn on their own; the sheet wears them blended with the last scale's while it glides
  // into this one (js/glide.js)
  const raw = {
    drawAgent: L ? (ctx, x, y, o) => L.drawAgent(ctx, x, y, o, fx.level) : (ctx, x, y, o) => drawAgent(ctx, x, y, o, fx.level, fx.level === 'off' ? 0 : mood.beamAt(x, y - 9)),
    drawPlotShadow: mood.drawLotGlow,
    drawFlag: groups.drawFlag,
    drawArea: groups.drawArea,
    drawSky: L?.drawSky || drawSky,
    drawLow: mood.drawLow,
    drawAir: (ctx) => { drawLinks(ctx, performance.now() / 1000); groups.drawThreads(ctx); mood.drawAir(ctx); }, // (the pieces' links: js/pieces.js)
    drawGround: mood.drawGround,
  };
  const scale = id.slice(id.indexOf('.') + 1); // (dust, cells or atoms)
  raw.drawBuilding = makeCore(fx, scale, { cool: L?.mood?.cool || [110, 140, 230], warm: L?.mood?.warm || [255, 186, 104] }); // (each lot's core: js/core.js; its colours the lot glow's, mood.js COOL and WARM for Dust)
  const sheet = {
    fx,
    id,
    label,
    ...tablesOf(scale), // (its eight pieces: kinds, their counterparts at the other two scales (direct), what each does)
    /** Each time it's put on: its pieces drawn as this scale has them, and what's built shown again that way. */
    wear() {
      useItemArt(pieceArt, { streetFootbridges: false });
      reshow();
    },
    era: { label, hint },
    keeps: { railway: false, supply: false }, // (no track, trains or power grid at these scales; what City built of them kept, undrawn: Town flow sets them on wear, #181)
    favicon,
    words: look === 'atoms' ? {
      brand: 'Malkuth',
      emptyTitle: 'The lattice is still',
      canvasLabel: 'Isometric crystal of matter, agents as atoms',
      agent: 'atom',
      standing: 'its atom stays where it was left',
    } : L ? {
      brand: 'Malkuth',
      emptyTitle: 'The tissue is still',
      canvasLabel: 'Isometric living tissue, agents as cells',
      agent: 'cell',
      standing: 'its cell stays where it was left',
    } : {
      brand: 'Malkuth',
      emptyTitle: 'The field is still',
      canvasLabel: 'Isometric field of matter, agents adrift',
      agent: 'mote',
      standing: 'its mote stays where it was left',
    },
    states: STATE,
    harness: HARNESS,
    toolIcon: TOOL_ICON,
    bands: BANDS,
    defaultBand: BANDS[0],
    ground: GROUND,
    // the free-movement prototype (#180): the mote roams world-free — drawn-only, its identity on the grid — under
    // the flow's roam capability (world/roam.js), which this config drives. State lives in the physics: busy swirls,
    // waiting orbits, error scatters, idle settles, a group coheres. Zoomed out, the anchor's pull wins and the mote
    // condenses into its anchor's drift. Motion: Anchored (Options' Scale section) takes the config away — the mote
    // keeps to its anchor, as #176 settled it.
    roam: {
      flock: { groupWeight: 4, align: 0.7, alignRadius: 4 }, // the flock is the lot: lotmates answer to each other's centre, and match the motion of the ones within alignRadius; groupmates count from any lot and weigh groupWeight — a group gathers across lots
      circulate: 2, // the flock's motes go round their centre, all one way (the busy's swirl adds to it)
      lotMargin: 3, // grid squares past its anchors' spread: a lot's region, its motes held inside by a soft wall
      lotWall: 3, // how hard the wall pulls a mote back in, per square outside
      groupSpacing: 10, // grid squares: groups' centres closer than this push apart, so each group hovers in a place of its own (one with an Area hovers over it)
      groupRepel: 10, // how hard, at no distance (easing to nothing at groupSpacing)
      sepRadius: 2.2, // grid squares: groupmates closer than this lean apart (flockmates bump before they merge)
      sepStranger: 3.4, // motes of other lots and groups keep a wider berth, so a lot's or a group's flock stands apart
      sepForce: 7,
      springMax: 2, // the cap on the centre's pull: a far flockmate leans gently, never slingshots
      anchorPull: 0.15, // homesickness: even in the flock's arms, each mote leans weakly to its own anchor
      groupCohesion: 1.6, // a group's motes lean to its centre
      states: {
        busy: { spring: 0.8, swirl: 1.6, damp: 1.2 }, // (thinking, tool, responding: a swirl round its centre)
        wait: { spring: 0.9, swirl: 1.5, damp: 0.8 }, // (blocked, waiting on you: a steady orbit)
        error: { spring: 0.12, swirl: 0, damp: 0.8, jitter: 26, burst: 8 }, // (a scatter: the burst on the turn, the jitter while)
        idle: { spring: 1.5, swirl: 0, damp: 3.5 }, // (done, idle: settles — at its anchor when alone, into the flock when near one)
        rest: { spring: 0.3, swirl: 0, damp: 2.5 }, // (asleep, at rest: no flock — it drifts slowly home, so a flung sleeper never strands)
      },
      far: { spring: 9, swirl: 0.4, damp: 3.5 }, // (condensed: the anchor's drift)
      condenseFrom: 0.8, // the zoom the condense starts at
      condenseTo: 0.35, // the zoom it's complete at
      flingMax: 17, // the fastest a hand-fling leaves the hand
      bounds: 2, // the soft wall past the map's rim
      // Motion: Free (the default): no home — no pull to the cell, no zone wall, no anchor ring or tether, and the
      // far view's condense only once zoomed well out (the fitted town sits below 0.8, so the Zoned range would
      // pull motes home at the everyday view). Zoned keeps the config above as it is.
      free: { home: 'none', condenseFrom: 0.3, condenseTo: 0.15 },
      // Motion: Zoned (the default): no home cell either, but a zone — its lot, its group's Area, or one it's been
      // dragged into — holds it by a soft wall at the zone's ground; anywhere inside is its own
      zoned: { home: 'none', contain: 'zone', condenseFrom: 0.3, condenseTo: 0.15 },
      hoverFollow: 0.6, // with no home: how fast a lone mote's hover point trails it (per second)
    },
    settings: [
      { key: 'motion', label: 'Motion', choices: [['zoned', 'In its lot — each mote anywhere in its lot or Area; drag one into another'], ['free', 'Free — no home: motes flock and roam where they are'], ['anchored', 'Anchored — motes keep to their anchor']], default: 'zoned' },
      { key: 'particles', label: 'Particles', choices: [['auto', 'Auto — Full with a GPU, Light without'], ['full', 'Full — bloom, glow, trails, dust, sparks, glint'], ['light', 'Light — no bloom, fewer particles: for a machine without a GPU'], ['off', 'Off — the plain rings, no dust']], default: 'auto' },
      // the flock's scales (#180): each multiplies its force in roam, read live as the slider moves (1 = as tuned)
      { key: 'separation', label: 'Separation', hint: 'how hard motes push apart when close', range: [0, 3, 0.1], default: 1 },
      { key: 'cohesion', label: 'Cohesion', hint: "how hard a lot's or group's motes pull together", range: [0, 3, 0.1], default: 1 },
      { key: 'alignment', label: 'Alignment', hint: 'how closely motes match their neighbours\' motion', range: [0, 3, 0.1], default: 1 },
      { key: 'groupSpacing', label: 'Group spacing', hint: 'how far apart groups keep (0: they may overlap)', range: [0, 3, 0.1], default: 1 },
      { key: 'circulation', label: 'Circulation', hint: "how fast a lot's motes go round each other", range: [0, 3, 0.1], default: 1 },
    ],
    roofColor: (hue) => [hue, 60, 62],
    voices: VOICES[scale] || {}, // (its four status cues, in its scale's texture: js/sound.js, #205)
    ambience: [],
    features: {
      // the agent's mote, at its anchor: a sprite of light, no ink round it
      building: {
        drawStation,
        drawAgent: morph(id, raw.drawAgent), // (morphing out of the last scale's form while gliding: js/glide.js)
        drawFootprint: (ctx, x, y, o) => drawPool(ctx, x, y, o, fx.level),
        tick: (e, dt, o) => tickMote(e, dt, o, fx.level), // (each mote's effects, every frame: js/motes.js)
        playing: (e) => fx.level !== 'off' && motePlaying(e), // (sparks or dust still in the air: keep the frame going)
        drawPlotShadow: blend(id, 'drawPlotShadow', raw.drawPlotShadow), // (each lot's glow by its day's work: js/mood.js)
        noCutout: () => true,
        keepsRested: true,
        restedPerLot: 3, // (only each lot's latest three: a mote each, hundreds only crowd it — the rest are in History)
        lotClear, // (a lot that would land on what you've built: not there)
      }, // (a session done with leaves its mote where it was left, as City and Park leave theirs)
      // what it shows: a tool call's float, the rings, and a picked-out mote's name (no state badges: the state lives in the mote)
      shows: { particle, drawOverlay, drawRings },
      flag: { drawFlag: blend(id, 'drawFlag', raw.drawFlag) }, // (no flag: each member noted for its group's threads, drawn over the motes)
      area: { drawArea: blend(id, 'drawArea', raw.drawArea) }, // (a nebula in the group's colour; its name, the group's menu)
      // each lot's core (#204): a knot of light, a nucleus, a heavy nucleus. No sign painted on: a hover brings the lot's card, with its name
      headquarters: { drawBuilding: blend(id, 'drawBuilding', raw.drawBuilding), drawSign: noop },
      responders: { lively: () => gliding(id) != null || stirring() }, // (a glide between scales, or a piece warming or cooling: drawn smoothly meanwhile)
      // what you build (Build, B): its eight pieces, on City's build rules, kept with the town as its city
      build: {
        builtIn: 'city',
        catalog: () => catalogOf(scale, tickets().have),
        tickets,
        cantBuild,
        siteAt, // (anywhere in the open medium, off the lots: js/site.js)
        drawGhost,
        placeItem,
        removeItem,
        turnItem,
        turns,
        itemInfo,
        showItems,
        hiddenItems, // (what's kept but not drawn at this scale: City's and Asia's pieces; the Build menu lists them)
        removeHidden,
      },
      pulse: {},
      landmarks: {},
      time: { drawSky: blend(id, 'drawSky', raw.drawSky, 'cover'), drawLight: mood.drawLight, drawLow: blend(id, 'drawLow', raw.drawLow), drawAir: blend(id, 'drawAir', raw.drawAir) }, // (the beam and its dust, the bloom — one bloom, the new scale's, over both while gliding)
      cues: {},
      // (the ground: one dark medium, each lot a pool of light.) Sky and ground keep still between layings: the world
      // keeps them as one picture while the camera's still — but not while gliding, when they're drawn every frame
      ways: { decorAt, drawDecor, drawLamp: noop, drawCenter: noop, drawGround: blend(id, 'drawGround', raw.drawGround, 'cover'), backdropKey: (w) => { wear(id); stirFrom(w, BUSY_VS, fx.level); return gliding(id) != null ? null : `${id}|${w.groundGen}`; } },
      traffic: { parkItems: matterItems }, // (what you've built, each at its depth)
      // left out on purpose (#202): a channel, zoned land and countryside have no counterpart at these scales, and
      // traffic would be more motion competing with the motes', which carry the meaning. The rim is the medium's
      // feather into the dark (mood.js drawGround), so it draws no edge of its own.
      river: {},
      zoning: {},
      country: {},
      rim: { drawEdges: noop },
    },
  };
  register(id, raw, look ? 1 : 0.45); // (for the glide from this scale to the next: Dust's mote a speck beside a cell or an atom)
  if (L?.roam) sheet.roam = { ...sheet.roam, ...L.roam }; // (a scale's own motion: Atoms' molecules held closer)
  return sheet;
}
