// Isometric map renderer. Canvas 2D, no dependencies.
// Each project (cwd) is a plot around a central square; each agent is a sprite at a station on it.
// Busy sprites face their station; finished or blocked ones turn around to face you.
// What everything looks like comes from the current theme (themes/); this file owns layout, camera, input and order.
// World's methods are in world/, a part per file (news, layout, camera, input, loop, placing, drawing, pieces, groups,
// lift), each as the class had them; this file keeps the class's constructor and what's above it, and puts the parts'
// methods on its prototype.
import {
  TW, TH, iso, hash, hash2, shade, hslHex, ellipse, cutout, softShadow,
} from './draw.js';
import { themeById, DEFAULT_THEME } from './themes/index.js';
import { news } from './world/news.js';
import { layout } from './world/layout.js';
import { camera } from './world/camera.js';
import { input } from './world/input.js';
import { loop } from './world/loop.js';
import { placing } from './world/placing.js';
import { drawing } from './world/drawing.js';
import { pieces } from './world/pieces.js';
import { groups } from './world/groups.js';
import { lift } from './world/lift.js';

export { TW, TH, iso, hash, shade };

/** A round warning badge (stuck, or a clash), unless the theme draws its own (theme.drawWarning). */
function drawWarning(ctx, x, y, k, t, { glyph, color }) {
  const r = 9 + Math.sin(t * 5) * 1.2;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  ctx.shadowColor = color;
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.stroke();
  ctx.fillStyle = '#1a0d00';
  ctx.font = '900 13px ui-sans-serif, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(glyph, 0, 1);
  ctx.restore();
}

const CELL = 12; // tiles between plot origins (a theme's plotCell, if it wants more room: the park's rides spread)
const cellOf = () => theme.plotCell || CELL;
const PLOT = 10; // plot footprint
const PER_ROW = 4; // stations per row
const LIVE_MS = 30; // between frames while anything moves
const IDLE_MS = 100; // and while nothing moves at all
// while the window's in view but not in use (you're in a terminal beside it, as most of the day): the same, slower
const AWAY_LIVE_MS = 66;
const AWAY_AMBIENT_MS = 100;
const WAKE_MS = 1500; // how long input or news keeps it smooth

// Live views of the current theme's vocabulary. They're mutated in place when the theme changes, so every module
// that imported them sees the new colours and labels without re-importing.
export const HARNESS = {};
export const STATE = {};
export const TOOL_ICON = {};
export const BUSY = new Set(['thinking', 'tool', 'responding']);

let theme = themeById(DEFAULT_THEME);
const listeners = new Set();

function replace(target, src) {
  for (const k of Object.keys(target)) delete target[k];
  Object.assign(target, src);
}

export function getTheme() {
  return theme;
}

export function setTheme(id) {
  theme = themeById(id);
  theme.activate?.(); // a theme that shares its code with others takes it over (Town flow puts its sheet on)
  replace(HARNESS, theme.harness);
  replace(STATE, theme.state);
  replace(TOOL_ICON, theme.toolIcon);
  for (const fn of listeners) fn(theme);
  return theme;
}

/** Called with the theme whenever it changes (and once on subscribe). */
export function onTheme(fn) {
  listeners.add(fn);
  fn(theme);
  return () => listeners.delete(fn);
}

setTheme(DEFAULT_THEME);

export const modelColor = (m) => (m ? theme.modelBand?.(m) ?? theme.bands[hash(m) % theme.bands.length] : theme.defaultBand);

/**
 * An agent's figure standing at (x, y), as the map, the panel's avatar and /sprites.html all draw it: its shadow and
 * whatever the theme marks on the ground under it (rings, drawn by rings()), then the figure itself, cut out from
 * what's behind it with the theme's outline and rim light. o: { harness, vs, facing, t, seed, scale, band, ... }.
 */
export function drawSprite(ctx, x, y, o, rings) {
  const s = o.scale || 1;
  const fp = theme.drawFootprint ? theme.drawFootprint(ctx, x, y, o) : softShadow(ctx, x, y, 15 * s, 6 * s);
  if (fp === false) return; // nothing there to draw
  rings?.();
  figure(ctx, x, y, o);
}

/** drawSprite's figure, cut out with the theme's outline and rim light (or, a sprite of light, as it is). */
function figure(ctx, x, y, o) {
  const s = o.scale || 1;
  const look = theme.cutout || {};
  const k = Math.max(1, s);
  if (theme.noCutout?.(o)) {
    // a figure the theme draws as it is (City's tower or van, Park's ride): no ink line round it, and not greyed
    // asleep here, since it dims itself
    theme.drawAgent(ctx, x, y, { ...o, bare: true });
    return;
  }
  if (o.vs === 'asleep') ctx.filter = 'grayscale(0.85) brightness(0.62)';
  cutout(ctx, [x - 64 * k, y - 104 * k, x + 64 * k, y + 14 * k], (g) => theme.drawAgent(g, x, y, { ...o, bare: true }), {
    line: look.line, width: (look.width ?? 1.3) * (o.minion ? 0.8 : 1), rim: o.vs === 'asleep' ? null : look.rim,
  });
  ctx.filter = 'none';
}

// Ring 1 in a hand-picked order that keeps the first few plots balanced on screen.
const SLOTS = (() => {
  const out = [[1, 0], [0, 1], [1, 1], [-1, 0], [0, -1], [1, -1], [-1, 1], [-1, -1]];
  for (let r = 2; r <= 8; r++) {
    const ring = [];
    for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) if (Math.max(Math.abs(i), Math.abs(j)) === r) ring.push([i, j]);
    ring.sort((a, b) => Math.hypot(a[0] - 0.7, a[1] - 0.7) - Math.hypot(b[0] - 0.7, b[1] - 0.7));
    out.push(...ring);
  }
  return out;
})();
const PING_SECS = 4; // how long a ping spreads
const MINION_OFF = [[0.8, -0.55], [0.8, 0.55], [1.2, 0]];

function hoursMinutes(ms) {
  const m = Math.round(ms / 60e3);
  return m < 60 ? `${m}m` : `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`;
}
function loadJSON(k, d) {
  try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; }
}
function saveJSON(k, v) {
  try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ }
}

// ---------- the world ----------

export class World {
  constructor(canvas, hooks = {}) {
    this.cv = canvas;
    this.ctx = canvas.getContext('2d');
    this.hooks = hooks;
    this.cam = { x: 0, y: 0, z: 1 };
    this.goal = null;
    this.ents = new Map();
    this.plots = new Map();
    this.tileList = [];
    this.edgeRight = [];
    this.edgeLeft = [];
    this.decor = [];
    this.lamps = [];
    this.bounds = { minX: -3, maxX: 3, minY: -3, maxY: 3 };
    this.selected = null;
    this.hovered = null;
    this.groupOfKey = new Map(); // (each chat's group by its session key: world/groups.js)
    this.holding = null; // (a press held on a building, till it lifts: world/lift.js)
    this.lift = null; // (a building lifted, and the selection on its lot with it)
    this.lifts = 0; // (how many times one has been)
    this.groupsOnMap = 'always';
    this.litGroup = null;
    this.hits = [];
    this.insets = { left: 0, right: 0, top: 0, bottom: 0 };
    this.t = 0;
    this.lastTs = 0;
    this.lastDraw = 0;
    this.userMoved = false;
    this.fitted = false;
    this.stars = Array.from({ length: 150 }, (_, i) => ({
      x: hash2(i, 7), y: hash2(i, 13) * 0.8, r: 0.4 + hash2(i, 3) * 1.1, p: hash2(i, 5) * 6.28,
    }));
    this.prefs = loadJSON('malkuth.plots', {});
    // rally points, by lot: where a new agent's worker begins its first building (as near as there's room)
    this.rally = loadJSON('malkuth.rally', {});
    this.resize();
    addEventListener('resize', () => this.resize()); // the app refits once it has re-measured its panels
    this.bindInput();
    onTheme(() => this.retheme());
    requestAnimationFrame((ts) => this.frame(ts));
  }

  /** The theme changed: recolour the plots and regrow the ground. */
  retheme() {
    this.wake();
    for (const p of this.plots.values()) p.roof = this.roofFor(p.key);
    this.buildGround();
  }

  roofFor(key) {
    return hslHex(...theme.roofColor(hash(key) % 360));
  }

  resize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.W = innerWidth;
    this.H = innerHeight;
    this.cv.width = Math.round(this.W * this.dpr);
    this.cv.height = Math.round(this.H * this.dpr);
    this.wake(); // resizing cleared the canvas
  }

  setInsets(ins) {
    this.insets = { ...this.insets, ...ins };
  }
}

// World's methods, by part, from world/ (each as the class had it): on its prototype, not enumerable, as a class's are
for (const part of [news, layout, camera, input, loop, placing, drawing, pieces, groups, lift]) {
  for (const [k, d] of Object.entries(Object.getOwnPropertyDescriptors(part))) Object.defineProperty(World.prototype, k, { ...d, enumerable: false });
}

// (what world/'s parts use of what's here)
export { theme, saveJSON, cellOf, PLOT, PER_ROW, SLOTS, PING_SECS, LIVE_MS, IDLE_MS, AWAY_LIVE_MS, AWAY_AMBIENT_MS,
  WAKE_MS, drawWarning, MINION_OFF, hoursMinutes };
