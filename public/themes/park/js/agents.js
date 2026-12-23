// The agents: no figure of their own (the chat is its buildings), but its subagents are guests.
// (Moved out of themes/park.js as it was: see its head for the whole park.)
import { iso, clamp, ellipse, alpha, bubble, thought, zzz, tag, trunc } from '../../../draw.js';
import { dim } from '../../../fieldguide/dim.js';
import { rideOf, rideAt, OPEN, buildings, SLEEP_GREY } from './buildings.js';
import { S, ensure, sprite } from './sprites.js';
import { rideFrame, ENTS } from './rides.js';
import { GUEST_COLORS } from './crowd.js';
import { bandOf } from './carry.js';
import { fieldGuide } from './art.js';
import { drawSubagentFigure } from './people.js';
import { fieldFloat, particle as floatOf } from './floats.js';

/** Each harness: its colours, its glyph and its name (park.js: what it runs here is a ride). */
const HARNESS = {
  claude: { body: '#d97a55', shade: '#a9573a', light: '#f2a382', glyph: '✳', label: 'Claude Code', unit: 'robot' },
  omp: { body: '#6f8cff', shade: '#4b62c7', light: '#a3b5ff', glyph: 'π', label: 'omp', unit: 'robot' },
  pi: { body: '#3dbfa8', shade: '#2a8878', light: '#7fdccb', glyph: 'π', label: 'pi', unit: 'robot' },
  hermes: { body: '#e3b34c', shade: '#ae8425', light: '#f5d686', glyph: '☤', label: 'Hermes', unit: 'robot' },
  opencode: { body: '#b4bac6', shade: '#7c8290', light: '#e4e7ee', glyph: '▣', label: 'opencode', unit: 'robot' },
  grok: { body: '#c45c26', shade: '#8a3d16', light: '#f0a06a', glyph: '✦', label: 'Grok', unit: 'robot' },
};

/** Each state a chat can be in: its colour and its word. */
const STATE = {
  thinking: { color: '#b892ff', label: 'Thinking' },
  tool: { color: '#4fd3ff', label: 'Working' },
  responding: { color: '#7ee2a0', label: 'Replying' },
  blocked: { color: '#ff8a3d', label: 'Needs you' },
  done: { color: '#ffd34d', label: 'Finished' },
  idle: { color: '#8a93a6', label: 'Idle' },
  error: { color: '#ff5f6d', label: 'Error' },
  asleep: { color: '#5d6782', label: 'Asleep' },
  rested: { color: '#7d8aa3', label: 'At rest' }, // (done with: its building stands, in a theme that keeps it)
};

/** Each kind of tool call's icon, in a working chat's bubble. */
const TOOL_ICON = {
  shell: '💻', edit: '✏️', read: '📖', search: '🔍', web: '🌐', agent: '🤖', plan: '📋', ask: '❓', other: '🔧',
};

/** A subagent's band when its chat has none of its own (the world's minionBand): drawn as a guest in a guest's colours. */
const MINION_BAND = '#f4f1ea';
/** How a figure is cut out against the ground (the world's cutout): its line, the line's width, and its rim. */
const CUTOUT = { line: 'rgba(8,10,22,0.92)', width: 1.4, rim: 'rgba(255,236,205,0.55)' };

// ---------- the agents: no figure of their own (the chat is its buildings), but its subagents are guests ----------

// facing, as the strips are rendered: 0 toward +gx (screen right-down), 1 toward -gy (right-up), 2 toward -gx, 3 +gy
function dirOf(heading) {
  const [hx, hy] = heading || [0, 1];
  if (Math.abs(hx) >= Math.abs(hy)) return hx >= 0 ? 0 : 2;
  return hy >= 0 ? 3 : 1;
}

function drawAgent(ctx, x, y, o) {
  if (!ensure()) return;
  // the chat's own picture (the panel's avatar, which says whose): its ride, as it stands, small
  const e = o.agent && ENTS.get(o.agent.id);
  if (e) {
    const { ride, frame } = rideFrame(e, o.vs, o.t || 0);
    const m = S.meta[ride.kind];
    const k = Math.min(62 / m.w, 64 / m.h);
    sprite(ctx, ride.kind, frame, x - (m.w / 2 - m.ax) * k, y - (m.h - m.ay) * k, o.vs === 'asleep' ? SLEEP_GREY : bandOf(e), k, { group: ride.kind, seed: e.seed });
    return;
  }
  if (!o.minion) return;
  const t = o.t || 0;
  const seed = o.seed || 0;
  if (fieldGuide()) return drawSubagentFigure(ctx, x, y, { t, seed, band: o.band === MINION_BAND ? GUEST_COLORS[Math.floor(seed * 3) % 6] : o.band });
  sprite(ctx, 'guest', `walk3_${Math.floor(t * 6 + seed) % 4}`, x, y, o.band === MINION_BAND ? GUEST_COLORS[Math.floor(seed * 3) % 6] : o.band, 1);
}

// where a chat's subagents stand round it, in squares from its feet: as the world's own (world.js MINION_OFF)
const MINION_OFF = [[0.8, -0.55], [0.8, 0.55], [1.2, 0]];

/**
 * A chat's subagents, under Field guide (the theme's drawMinions then; under Blender renders the world draws them,
 * with drawAgent): each a guest in its chat's band colour (people.js), where the world would have them, and how many
 * more there are past those.
 */
function drawMinions(ctx, e, { t, band, subs = [] }) {
  const [fx, fy] = e.pos || [e.gx + 0.5, e.gy + 0.5];
  subs.slice(0, MINION_OFF.length).forEach((s, i) => {
    const [mx, my] = iso(fx + MINION_OFF[i][0], fy + MINION_OFF[i][1]);
    drawSubagentFigure(ctx, mx, my, { t: t * 1.4, seed: (e.seed || 0) + i * 2.1, band: band || bandOf(e) });
  });
  if (subs.length > MINION_OFF.length) {
    const [mx, my] = iso(fx + 1.2, fy);
    ctx.font = '700 10px sans-serif';
    ctx.fillStyle = '#f4f1ea';
    ctx.fillText(`+${subs.length - MINION_OFF.length}`, mx + 10, my - 10);
  }
}

const drawFootprint = () => {}; // (no shadow: nothing stands there; its rings go round its ride: drawRings)

// Its status is on its ride: the bubble just over the top of it, its name at its front edge, its rings round its base.
// (The world hands these the station's point, in front of the gate; they work from the ride's middle instead.)
function rideTop(e, vs) {
  const [cx, cy] = rideAt(e);
  const [x, y] = iso(cx, cy);
  const m = S.meta?.[rideOf(e)?.kind];
  const built = buildings(e, vs).ride === OPEN;
  return { x, y, top: m && built ? y - m.ay + 6 : y - 46 };
}

/** A tool call's float (floats.js): up off the ride's top, beside its bubble, not its gate. */
function particle(e, cat) {
  const p = floatOf(e, cat);
  const { x, top } = rideTop(e, e.a?.vs || e.a?.state);
  const at = { ...p, x: x + 34, y: top + 16 };
  return fieldGuide() ? fieldFloat(at) : at; // (under Field guide: a token, floats.js)
}

/** What a chat's still keeping an eye on: its subagents working, and the commands it left running in the background. */
const crewOf = (a) => ({ subs: a?.subagents?.length || 0, jobs: a?.background?.length || 0 });

/**
 * A chat's crew at work, as a little sign hung beside its bubble: a robot for each subagent, a turning gear for each
 * background command, with how many. Its turn may be over, but it hasn't let go.
 */
function crewSign(ctx, x, y, k, { subs, jobs }, t) {
  const parts = [subs && ['🤖', subs], jobs && ['⚙️', jobs]].filter(Boolean);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  ctx.font = `800 12px system-ui, sans-serif`;
  const EM = 15;
  const w = parts.reduce((s, [, n]) => s + EM + 2 + ctx.measureText(String(n)).width + 6, 6);
  const h = 22;
  ctx.shadowColor = 'rgba(0,0,0,0.4)';
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 2;
  ctx.beginPath();
  ctx.roundRect(-w, -h, w, h, 8);
  ctx.fillStyle = '#17203f';
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = alpha('#3fd0c0', 0.65 + 0.35 * Math.sin(t * 2.4));
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textBaseline = 'middle';
  let cx = -w + 6;
  for (const [glyph, n] of parts) {
    ctx.save();
    ctx.translate(cx + EM / 2, -h / 2 + 1);
    if (glyph === '⚙️') ctx.rotate(t * 1.8); // (its gear turning: it's running)
    ctx.font = `13px Noto Color Emoji, Apple Color Emoji, Segoe UI Emoji, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(glyph, 0, 0);
    ctx.restore();
    cx += EM + 2;
    ctx.fillStyle = '#ffd34d';
    ctx.textAlign = 'left';
    ctx.fillText(String(n), cx, -h / 2 + 1);
    cx += ctx.measureText(String(n)).width + 6;
  }
  ctx.restore();
}

function drawOverlay(ctx, e, { vs, t, k, a, selected, hovered, zoom, chip }) {
  if (!S.meta) return;
  const { x, y, top } = rideTop(e, vs);
  const bob = Math.sin(t * 3 + (e.seed || 0)) * 2;
  const by = top - 14;
  const icons = TOOL_ICON;
  if (vs === 'thinking') thought(ctx, x, by + bob * 0.5, k, t);
  else if (vs === 'tool') bubble(ctx, x, by + bob * 0.5, k, icons[a.tool?.cat] || icons.other);
  else if (vs === 'responding') bubble(ctx, x, by + bob * 0.5, k, '💬');
  else if (vs === 'blocked') bubble(ctx, x, by + bob, k, 'needs you', { bg: '#ff8a3d', fg: '#1f1006', emoji: false, size: 12 });
  else if (vs === 'done') bubble(ctx, x, by + bob * 1.4, k, a.question ? '?' : '!', { bg: '#ffd34d', fg: '#2a1f00', emoji: false, size: 16 });
  else if (vs === 'error') bubble(ctx, x, by + bob * 0.5, k, '✕', { bg: '#ff5f6d', fg: '#fff', emoji: false });
  const crew = vs === 'asleep' ? { subs: 0, jobs: 0 } : crewOf(a);
  const busyCrew = crew.subs + crew.jobs > 0;
  if (busyCrew) crewSign(ctx, x - 14 * k, by + (vs === 'idle' ? 10 : bob * 0.5), k, crew, t); // (idle: no zzz; it isn't sleeping)
  else if (vs === 'idle' || vs === 'asleep') zzz(ctx, x + 6, top - 4, k, t * (vs === 'asleep' ? 0.6 : 1), e.seed);
  if (zoom >= 0.5 || selected || hovered) {
    tag(ctx, x, y + 58, clamp(1 / zoom, 1, 1.7), trunc(a.title || a.name || a.id, 26), (STATE[vs] || STATE.idle).color, selected, { chip });
  }
}

/**
 * Its group's flag: a pennant on a mast off its ride's top, a gilt ball on the mast, in the group's colour (color),
 * dark at night as the ride is. No name on it: that's in its tag.
 */
function drawFlag(ctx, e, { vs, t, color }) {
  if (!S.meta) return;
  const { x, top } = rideTop(e, vs);
  const [px, foot, tip] = [x - 20, top + 14, top - 14];
  const wave = Math.sin(t * 3 + (e.seed || 0)) * 1.6;
  ctx.beginPath();
  ctx.moveTo(px, foot);
  ctx.lineTo(px, tip);
  ctx.strokeStyle = dim('#5b4a3a');
  ctx.lineWidth = 1.8;
  ctx.lineCap = 'round';
  ctx.stroke();
  ellipse(ctx, px, tip - 1.5, 2.2, 2.2, dim('#f2c94c'));
  ctx.beginPath();
  ctx.moveTo(px, tip + 1);
  ctx.lineTo(px + 20, tip + 6 + wave);
  ctx.lineTo(px, tip + 11);
  ctx.closePath();
  ctx.fillStyle = dim(color, 0.5); // (a signal: the night reaches it halfway)
  ctx.fill();
  ctx.strokeStyle = dim('#2b2f3a');
  ctx.lineWidth = 1;
  ctx.stroke();
}

/**
 * The rings round a chat's ride, on the ground: dark at night as the ground is (Field guide's dim); kin (a colour):
 * one of a lit group's, a lesser ring in its colour.
 */
function drawRings(ctx, e, { vs, t, selected, hovered, kin }) {
  if (!S.meta) return;
  const { x, y } = rideTop(e, vs);
  const crew = crewOf(e.a);
  if (vs !== 'asleep' && crew.subs + crew.jobs > 0) { // still keeping an eye on its crew: a slow dotted ring, going round
    const ph = 0.5 + 0.5 * Math.sin(t * 1.6);
    ellipse(ctx, x, y, 100, 50);
    ctx.setLineDash([3, 7]);
    ctx.lineDashOffset = t * 10;
    ctx.strokeStyle = alpha(dim('#3fd0c0'), 0.45 + 0.4 * ph);
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.setLineDash([]);
  }
  const color = (STATE[vs] || STATE.idle).color;
  if (vs === 'blocked' || vs === 'done') {
    for (const off of [0, 0.5]) {
      const ph = (t * 0.7 + off) % 1;
      ellipse(ctx, x, y, 92 + ph * 26, 46 + ph * 13);
      ctx.strokeStyle = alpha(dim(color), (1 - ph) * 0.8);
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  if (kin && !selected) {
    ellipse(ctx, x, y, 90, 45);
    ctx.strokeStyle = alpha(dim(kin), 0.9);
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  if (selected || hovered) {
    ellipse(ctx, x, y, 94, 47);
    if (selected) {
      ctx.setLineDash([8, 5]);
      ctx.lineDashOffset = -t * 14;
    }
    ctx.strokeStyle = dim(selected ? '#ffd34d' : 'rgba(255,255,255,0.5)');
    ctx.lineWidth = selected ? 2.5 : 1.5;
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

export { HARNESS, STATE, TOOL_ICON, MINION_BAND, CUTOUT, dirOf, drawAgent, MINION_OFF, drawMinions, drawFootprint, rideTop, particle, drawOverlay, drawRings, drawFlag };
