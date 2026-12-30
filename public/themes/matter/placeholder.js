// Matter's placeholder sheets (#170, scaffolding): one per scale, so the theme stands up — selectable, testable, in
// its own chrome — before the real era sheets land (#171 Dust, #172 Cells, #173 Atoms). Each placeholder draws the
// least the seam asks for and keeps the rest, as a sheet keeps what it has no counterpart for (docs/specs/eras.md
// §3.4): the scale's medium is the ground's tiles (the palette's colours, laid by the world's own fallback), each
// agent a mote at its anchor — its state's colour at the core, its harness's halo, its model's band — and a tool
// call's float rises off it while it works. Headquarters, ways' traffic, river, zoning, country and rim stand in the
// town and take no drawing here. The rails each real sheet is built inside are settled in #176: particles are the
// idiom, anchors are the law; the ground is the medium; growth reads in steps; zoomed out, motes condense.
import { iso, hash2, MONO, trunc } from '../../draw.js';
import { HARNESS, STATE, TOOL_ICON, BANDS, GROUND, FLOAT } from './js/palette.js';

const TAU = Math.PI * 2;
const noop = () => {};

/** The agent's mote, at its anchor: its state's colour at the core, its harness's halo, its model's band. */
function drawAgent(ctx, x, y, o) {
  const a0 = ctx.globalAlpha;
  const st = STATE[o.vs] || STATE.idle;
  const h = HARNESS[o.harness] || HARNESS.omp;
  const s = o.scale || 1;
  const cy = y - 9 * s; // (the mote hangs over its anchor's shadow)
  ctx.save();
  ctx.globalAlpha = a0 * 0.22; // the halo: whose it is, in its harness's colour
  ctx.fillStyle = h.body;
  ctx.beginPath();
  ctx.arc(x, cy, 7 * s, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = a0 * 0.65; // the band: which model
  ctx.strokeStyle = o.band || BANDS[0];
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(x, cy, 4.6 * s, 0, TAU);
  ctx.stroke();
  ctx.globalAlpha = a0 * 0.95; // the core: its state's colour
  ctx.fillStyle = st.color;
  ctx.beginPath();
  ctx.arc(x, cy, 2.7 * s, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** Its anchor in the medium: a faint ring where the mote belongs (anchors are the law, #176), and where it's to be
 * clicked — the mote hangs a little above its anchor, so the box reaches up over it (the world pushes it as a hit). */
function drawStation(ctx, e) {
  if (e.gx == null && !e.pos) return;
  const [fx, fy] = e.pos || [e.gx + 0.5, e.gy + 0.5];
  const [x, y] = iso(fx, fy);
  const a0 = ctx.globalAlpha;
  ctx.save();
  ctx.globalAlpha = a0 * 0.35;
  ctx.strokeStyle = '#8fa3cc';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(x, y, 5.5, 2.75, 0, 0, TAU); // (a ring on the ground: the isometric squashes it)
  ctx.stroke();
  ctx.restore();
  return { x0: x - 13, y0: y - 20, x1: x + 13, y1: y + 5 };
}

/** A tool call's float: up off the mote (the loop emits it; the world's drawParticles draws it). */
function particle(e, cat) {
  const [fx, fy] = e.pos || [e.gx + 0.5, e.gy + 0.5];
  const [x, y] = iso(fx, fy);
  return { x, y: y - 24, g: TOOL_ICON[cat] || TOOL_ICON.other, c: FLOAT, font: `600 11px ${MONO}` };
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

/**
 * A placeholder sheet: the whole contract, the least drawing. id and label name the scale, hint its line in the
 * Options' Scale row, favicon the theme's mark (one for all three, until an era brings its own).
 */
export function matterSheet({ id, label, hint, favicon }) {
  return {
    id,
    label,
    era: { label, hint },
    favicon,
    words: {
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
    roofColor: (hue) => [hue, 60, 62],
    voices: {}, // (silent, until an era's build brings its voices)
    ambience: [],
    features: {
      // the agent's mote, at its anchor: a sprite of light, no ink round it
      building: { drawStation, drawAgent, noCutout: () => true, keepsRested: true }, // (a session done with leaves its mote where it was left, as City and Park leave theirs)
      // what it shows: a tool call's float, the rings, and a picked-out mote's name (no state badges: the state lives in the mote)
      shows: { particle, drawOverlay, drawRings },
      flag: {}, // (a group's mark: kept, not drawn, until an era draws it)
      area: {},
      headquarters: { drawBuilding: noop, drawSign: noop }, // (kept, not drawn)
      responders: {},
      build: {},
      pulse: {},
      landmarks: {},
      time: { drawSky },
      cues: {},
      ways: { decorAt, drawDecor, drawLamp: noop, drawCenter: noop }, // (the ground's tiles are the world's own fallback)
      traffic: {},
      river: {},
      zoning: {},
      country: {},
      rim: { drawEdges: noop },
    },
  };
}
