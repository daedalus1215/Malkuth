// Matter's placeholder sheets (#170, scaffolding): one per scale, so the theme stands up — selectable, testable, in
// its own chrome — before the real era sheets land (#171 Dust, #172 Cells, #173 Atoms). Each placeholder draws the
// least the seam asks for and keeps the rest, as a sheet keeps what it has no counterpart for (docs/specs/eras.md
// §3.4): the scale's medium is the ground's tiles (the palette's colours, laid by the world's own fallback), each
// agent a mote at its anchor — its state's colour at the core, its harness's halo, its model's band — and a tool
// call's float rises off it while it works. Headquarters, ways' traffic, river, zoning, country and rim stand in the
// town and take no drawing here. The rails each real sheet is built inside are settled in #176: particles are the
// idiom, anchors are the law; the ground is the medium; growth reads in steps; zoomed out, motes condense.
import { iso, hash2, clamp, MONO, trunc } from '../../draw.js';
import { HARNESS, STATE, TOOL_ICON, BANDS, GROUND, FLOAT } from './js/palette.js';
import { tickMote, drawMote, motePlaying } from './js/motes.js';
import { makeMood } from './js/mood.js';

const TAU = Math.PI * 2;
const noop = () => {};

/** The agent's mote, at its anchor: its state's colour at the core, its harness's halo, its model's band — and, the
 * Particles setting allowing (level), its light round them: glow, trail, dust, sparks, glint (js/motes.js). */
function drawAgent(ctx, x, y, o, level = 'full') {
  const a0 = ctx.globalAlpha;
  const st = STATE[o.vs] || STATE.idle;
  const h = HARNESS[o.harness] || HARNESS.omp;
  const s = o.scale || 1;
  const cy = y - 9 * s; // (the mote hangs over its anchor's shadow)
  const lit = level !== 'off';
  if (lit) drawMote(ctx, x, cy + 9 * s, cy, o, { core: st.color, halo: h.body }, 'under');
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
  ctx.globalAlpha = a0 * 0.95; // the core: its state's colour (idle, it breathes: slow, small)
  ctx.fillStyle = st.color;
  ctx.beginPath();
  const breath = lit && o.vs === 'idle' ? 1 + 0.1 * Math.sin((o.t || 0) * 1.6 + (o.seed || 0)) : 1;
  ctx.arc(x, cy, 2.7 * s * breath, 0, TAU);
  ctx.fill();
  ctx.restore();
  if (lit) drawMote(ctx, x, cy + 9 * s, cy, o, { core: st.color, halo: h.body }, 'over');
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
  const fx = { level: 'full' }; // (this scale's Particles setting, put in by the theme's dress: matter.js)
  const mood = makeMood(fx); // (the ground as air, the beam, the dust in it, the bloom: js/mood.js)
  return {
    fx,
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
      { key: 'particles', label: 'Particles', choices: [['full', 'Full — glow, trails, dust, sparks, glint'], ['light', 'Light — shorter trails, half the particles'], ['off', 'Off — the rings alone']], default: 'full' },
      // the flock's scales (#180): each multiplies its force in roam, read live as the slider moves (1 = as tuned)
      { key: 'separation', label: 'Separation', hint: 'how hard motes push apart when close', range: [0, 3, 0.1], default: 1 },
      { key: 'cohesion', label: 'Cohesion', hint: "how hard a lot's or group's motes pull together", range: [0, 3, 0.1], default: 1 },
      { key: 'alignment', label: 'Alignment', hint: 'how closely motes match their neighbours\' motion', range: [0, 3, 0.1], default: 1 },
      { key: 'groupSpacing', label: 'Group spacing', hint: 'how far apart groups keep (0: they may overlap)', range: [0, 3, 0.1], default: 1 },
      { key: 'circulation', label: 'Circulation', hint: "how fast a lot's motes go round each other", range: [0, 3, 0.1], default: 1 },
    ],
    roofColor: (hue) => [hue, 60, 62],
    voices: {}, // (silent, until an era's build brings its voices)
    ambience: [],
    features: {
      // the agent's mote, at its anchor: a sprite of light, no ink round it
      building: {
        drawStation,
        drawAgent: (ctx, x, y, o) => drawAgent(ctx, x, y, o, fx.level),
        tick: (e, dt, o) => tickMote(e, dt, o, fx.level), // (each mote's effects, every frame: js/motes.js)
        playing: (e) => fx.level !== 'off' && motePlaying(e), // (sparks or dust still in the air: keep the frame going)
        noCutout: () => true,
        keepsRested: true,
      }, // (a session done with leaves its mote where it was left, as City and Park leave theirs)
      // what it shows: a tool call's float, the rings, and a picked-out mote's name (no state badges: the state lives in the mote)
      shows: { particle, drawOverlay, drawRings },
      flag: {}, // (a group's mark: kept, not drawn, until an era draws it)
      area: {},
      headquarters: { drawBuilding: noop, drawSign: noop }, // (kept, not drawn)
      responders: {},
      build: {},
      pulse: {},
      landmarks: {},
      time: { drawSky, drawLight: mood.drawLight, drawLow: mood.drawLow, drawAir: mood.drawAir }, // (the beam and its dust, the bloom)
      cues: {},
      ways: { decorAt, drawDecor, drawLamp: noop, drawCenter: noop, drawGround: mood.drawGround }, // (the ground: one dark medium, each lot a pool of light)
      traffic: {},
      river: {},
      zoning: {},
      country: {},
      rim: { drawEdges: noop },
    },
  };
}
