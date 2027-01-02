// The console: the bar along the bottom when a chat's picked out (the park's own art, as SVG).
// (Moved out of themes/park.js as it was: see its head for the whole park.)
import { iso, hash2, ellipse, poly } from '../../../draw.js';
import { rideAt, SLEEP_GREY } from './buildings.js';
import { S, ensure, sprite } from './sprites.js';
import { HIDE_ITEMS } from './items.js';
import { tileKey, index, walkSquares } from './walkways.js';
import { rideFrame, ENTS, drawStation, stationDepth, stallsOf } from './rides.js';
import { dirOf } from './agents.js';
import { CROWDS } from './crowd.js';
import { bandOf } from './carry.js';
import { HALLS, hallFrame } from './grounds.js';
import { groundIn } from './seasons.js';
import { PALETTE } from './palette.js';
import { daylit } from './night.js';
import { fieldGuide } from './art.js';
import { drawGuestFigure } from './people.js';

// ---------- the console: the bar along the bottom when a chat's picked out ----------

const svg = (body, w, h) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${w} ${h}'>${body}</svg>`)}`;
// Its parts, in the art's own units (1600 x 442): headroom for the tents' peaks, then the minimap, the ride's portrait
// and the state under it, who the chat is, and the twelve slots of the command card, over a boardwalk.
const T = 62; // (where the awning's rail runs: above it only the tents' peaks)
const y = (v) => T + v; // (each part's top and bottom, from the rail)
const C = {
  w: 1600, h: y(380),
  minimap: [24, y(56), 300, y(354)], portrait: [326, y(56), 624, y(300)], bars: [326, y(306), 624, y(354)], info: [650, y(56), 1144, y(354)],
  cols: [[1170, 1266], [1274, 1370], [1378, 1474], [1482, 1578]], rows: [[y(56), y(148)], [y(156), y(248)], [y(256), y(348)]],
};
// The frame itself was painted in Blender, its parts where C puts them, into park/console.webp, which the stylesheet
// sets behind this. Drawn here, over it: what moves.
// the marquee's bulbs lit, in three sets in turn, so the light runs along the rail (the painted bulbs show between)
const bulbs = (set) => Array.from({ length: 17 }, (_, i) => i * 3 + set).filter((k) => k < 50).map((k) => {
  const x = 16 + k * 32;
  return `<circle cx='${x}' cy='${T}' r='14' fill='url(#glow)'/><circle cx='${x}' cy='${T}' r='4.5' fill='#fffbe6'/>`;
}).join('');
// a pennant on a pole over each tent's ball, fluttering (flag: its colour)
const pennant = (cx, flag, cls) => `<rect x='${cx - 1.2}' y='2' width='2.4' height='16' fill='#5a3d08'/>
  <path class='${cls}' d='M${cx + 1} 3 L${cx + 30} 9 L${cx + 1} 16 Z' fill='${flag}' stroke='#2b1d05' stroke-width='1'/>`;
// the motion: the bulbs' chase and the pennants' flutter, in steps (a few repaints a second, not every frame), and
// none at all for whoever has asked for less motion
const MOTION = `<style>
  .b { animation: chase 1.2s steps(1, end) infinite; }
  .b1 { animation-delay: -0.8s; } .b2 { animation-delay: -0.4s; }
  @keyframes chase { 0% { opacity: 1; } 33.3% { opacity: 0; } }
  .flag { transform-box: fill-box; transform-origin: left center; animation: flutter 0.9s steps(1, end) infinite; }
  .flag2 { animation-delay: -0.45s; }
  @keyframes flutter { 0% { transform: none; } 33.3% { transform: skewY(7deg) scaleX(0.92); } 66.6% { transform: skewY(-5deg) scaleX(0.96); } }
  @media (prefers-reduced-motion: reduce) { .b, .flag { animation: none; } }
</style>`;
const ART = svg(`
  <defs><radialGradient id='glow'><stop offset='0' stop-color='#fff3b0' stop-opacity='0.9'/><stop offset='1' stop-color='#ffd34d' stop-opacity='0'/></radialGradient></defs>
  ${MOTION}
  ${pennant(475, '#e6b422', 'flag')}
  ${pennant(1374, '#3f6fd8', 'flag flag2')}
  <g class='b b0'>${bulbs(0)}</g><g class='b b1'>${bulbs(1)}</g><g class='b b2'>${bulbs(2)}</g>
`, C.w, C.h);
// a command's button: a glossy candy-coloured tile, bevelled, a gold rim round it, its picture on it with a shadow
const icon = (glyph, bg) => svg(`
  <defs>
    <linearGradient id='g' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='${bg}'/><stop offset='0.55' stop-color='${bg}' stop-opacity='0.85'/><stop offset='1' stop-color='#141b36'/></linearGradient>
    <linearGradient id='rim' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#fff0a8'/><stop offset='0.5' stop-color='#e6b422'/><stop offset='1' stop-color='#8a5c08'/></linearGradient>
    <linearGradient id='gl' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#fff' stop-opacity='0.55'/><stop offset='1' stop-color='#fff' stop-opacity='0.04'/></linearGradient>
    <filter id='sh' x='-20%' y='-20%' width='140%' height='140%'><feDropShadow dx='0' dy='2.5' stdDeviation='1.6' flood-color='#000' flood-opacity='0.55'/></filter>
  </defs>
  <rect x='1.5' y='1.5' width='93' height='89' rx='13' fill='#1b1204'/>
  <rect x='3' y='3' width='90' height='86' rx='12' fill='url(#g)' stroke='url(#rim)' stroke-width='3.5'/>
  <rect x='6' y='80' width='84' height='6' rx='3' fill='#000' opacity='0.28'/>
  <path d='M9 8 H87 Q90 8 90 12 V30 Q48 40 6 30 V12 Q6 8 9 8 Z' fill='url(#gl)'/>
  <text x='48' y='50' font-size='44' text-anchor='middle' dominant-baseline='central' filter='url(#sh)' font-family='Noto Color Emoji, Apple Color Emoji, Segoe UI Emoji, sans-serif'>${glyph}</text>`, 96, 92); // (the card's cell's own shape: drawn to fill it, not cropped)

const CONSOLE = {
  w: C.w, h: C.h, art: ART,
  minimap: C.minimap, portrait: C.portrait, bars: C.bars, info: C.info,
  card: { cols: C.cols, rows: C.rows },
  crew: true, // (its info box says what subagents and background commands it's still keeping an eye on)
  commands: [
    { slot: 0, id: 'focus', panel: 'p-focus', icon: icon('🖥️', '#3f6fd8'), label: 'Focus terminal', key: 'F', about: 'Brings its terminal to the front.' },
    { slot: 1, id: 'stop', panel: 'p-stop', icon: icon('⏹️', '#c0392b'), label: 'Stop', about: 'Stops this agent and closes its chat. Its conversation stays in History, to resume.' },
    { slot: 2, id: 'reveal', icon: icon('🔍', '#2aa39a'), label: 'Find on the map', about: 'Brings the map round to its ride.' },
    { slot: 3, id: 'message', icon: icon('✉️', '#e6b422'), label: 'Send a prompt', key: '/', about: 'Writes it a message: its next stall goes up while it works on it.', when: () => document.getElementById('c-text')?.offsetParent != null },
    { slot: 4, id: 'new', panel: 'p-new-here', icon: icon('🎢', '#e0623e'), label: 'New ride here', about: 'Starts another agent in this folder; you put its ride down where you want it.' },
    { slot: 5, id: 'build', icon: icon('🏗️', '#e08a2a'), label: 'Move ride', key: 'B', about: 'Pick its ride up and put it down somewhere else: anywhere clear of paths and other rides.', when: (a) => !a.asleep },
    { slot: 5, id: 'demolish', panel: 'p-demolish', icon: icon('🚧', '#c0392b'), label: 'Take the ride down', about: "Its chat's done with: this takes its ride down for good. The chat stays in History, to reopen." },
    { slot: 6, id: 'terminal', panel: 'p-term-here', icon: icon('⌨️', '#4a5578'), label: 'Terminal here', key: 'O', about: 'Opens a terminal in this folder, with no agent.' },
    { slot: 7, id: 'files', panel: 'p-files-here', icon: icon('📁', '#9a4fd0'), label: 'Files here', key: 'L', about: 'Opens this folder in your file manager.' },
    { slot: 7, id: 'rest', panel: 'p-dismiss', icon: icon('💤', '#4a5578'), label: 'Close the ride', about: 'Done with it: off the list, its ride left standing in the park. It stays in History.' },
    { slot: 8, id: 'unread', panel: 'p-unread', icon: icon('🔔', '#e6b422'), label: 'Mark unread', key: 'U', about: 'Rings its bell again: its ! or ? comes back, and guests queue at its gate.' },
    { slot: 8, id: 'resume', panel: 'rb-resume', icon: icon('▶️', '#4aa84a'), label: 'Reopen', about: 'Picks its conversation back up, in a new tmux session.' },
    { slot: 9, id: 'rename', panel: 'p-rename', icon: icon('🏷️', '#d0507a'), label: 'Rename', key: 'F2', about: 'Gives its ride a name of your own, kept across restarts and resumes.' },
    { slot: 10, id: 'ride', icon: icon('🎠', '#2aa39a'), label: 'Change ride', about: 'Swaps its ride for the next attraction in the park (Shift-click: the one before). Kept across restarts.', when: (a) => !a.asleep },
    { slot: 11, id: 'close', icon: icon('✖️', '#6b7389'), label: 'Close', key: 'Esc', about: 'Closes its chat. The map pick-out stays; again to let it go.' },
  ],
};
// An area picked out by its hall: what you can do there, in the places a chat's card has the like (l: the console's
// lot, as console.js's showLot has it). (Its menu, a right-click on the hall, has the rest: joining it onto another.)
const HALL_ICON = {
  chats: icon('👥', '#3f6fd8'), reveal: icon('🔍', '#2aa39a'), new: icon('🎢', '#e0623e'), move: icon('🏗️', '#e08a2a'),
  terminal: icon('⌨️', '#4a5578'), files: icon('📁', '#9a4fd0'), rally: icon('🚩', '#c0392b'), clear: icon('🧹', '#6b7389'),
  more: icon('☰', '#d0507a'), close: icon('✖️', '#6b7389'),
};
CONSOLE.lotCommands = (l) => [
  l.live && { slot: 0, id: 'chats', icon: HALL_ICON.chats, label: 'Its chats', key: 'C', about: `Picks out the ${l.live === 1 ? 'chat' : `${l.live} chats`} here, the one that needs you most to the fore.` },
  { slot: 2, id: 'reveal', icon: HALL_ICON.reveal, label: 'Find on the map', about: 'Brings the map round to this hall.' },
  { slot: 4, id: 'new', icon: HALL_ICON.new, label: 'New agent here', key: 'A', about: 'Starts an agent in this folder; you put its ride down where you want it.' },
  { slot: 5, id: 'movelot', icon: HALL_ICON.move, label: 'Move hall', key: 'B', about: 'Picks the whole area up, hall, rides and all, to put it down somewhere else on the map.' },
  { slot: 6, id: 'terminal', icon: HALL_ICON.terminal, label: 'Terminal here', key: 'O', about: 'Opens a terminal in this folder, with no agent.' },
  { slot: 7, id: 'files', icon: HALL_ICON.files, label: 'Files here', key: 'L', about: 'Opens this folder in your file manager.' },
  { slot: 8, id: 'rally', icon: HALL_ICON.rally, label: l.rally ? 'Move rally point' : 'Rally point', about: 'Then click where new agents here should put their rides up. (Its menu clears it.)' },
  !l.live && !l.standing && { slot: 9, id: 'clear', icon: HALL_ICON.clear, label: 'Clear lot', about: 'Takes this area off the map. It comes back when an agent works in this folder again.' },
  l.standing && { slot: 9, id: 'demolish', icon: HALL_ICON.clear, label: `Take down ${l.standing} ride${l.standing === 1 ? '' : 's'}`, about: `Takes down the ${l.standing} ride${l.standing === 1 ? '' : 's'} of chats done with, standing here. They stay in History${l.live ? ', and the chats running here are not touched' : ''}.` },
  { slot: 10, id: 'more', icon: HALL_ICON.more, label: 'More', about: 'Its menu: joining it onto another area, clearing its rally point, and the rest.' },
  { slot: 11, id: 'close', icon: HALL_ICON.close, label: 'Close', key: 'Esc', about: 'Lets it go.' },
].filter(Boolean);

/**
 * The console's portrait: a window onto the park round the chat's ride, as it stands now. Its deck and the grass round
 * it, its arcade of stalls, the guests about it (queueing, boarding, strolling: the same ones as on the map), the ride
 * itself, and behind them hills, clouds going over and a string of bunting. close: the ride alone, as big as fits (the
 * group's small icons).
 */
// the park's ground, each kind of square in a few tones (the world's, and the console portrait's)
const THEME_GROUND = PALETTE.ground; // (the park's ground: its palette's, palette.js)

/** Draws the portrait, always by day (daylit): whatever the hour, Field guide draws it as by day. */
const drawPortrait = (ctx, w, h, o = {}) => daylit(() => portrait(ctx, w, h, o));
function portrait(ctx, w, h, { t = 0, agent, close = false, ground = null, hall = null } = {}) {
  const horizon = Math.round(h * (close ? 0.62 : 0.4));
  portraitBackdrop(ctx, w, h, t, horizon, !close);
  // picked out by its hall: the hall, on its lawn, flags waving (and lit, while its chats work)
  if (hall && HALLS.has(hall) && ensure() && S.meta.kiosk) {
    const { roof, active } = HALLS.get(hall);
    const m = S.meta.kiosk;
    ctx.fillStyle = '#5f9a3c';
    ctx.fillRect(0, horizon, w, h - horizon);
    const k = Math.min((w * 0.86) / m.w, (h * 0.9) / m.h);
    sprite(ctx, 'kiosk', hallFrame(hall, active, t), w / 2 - (m.w / 2 - m.ax) * k, h * 0.97 - (m.h - m.ay) * k, roof, k);
    return;
  }
  const e = agent && ENTS.get(agent.id);
  if (!e || !ensure()) {
    ctx.fillStyle = '#5f9a3c';
    ctx.fillRect(0, horizon, w, h - horizon);
    return;
  }
  const vs = agent.vs || agent.state;
  const asleep = vs === 'asleep';
  const band = asleep ? SLEEP_GREY : bandOf(e);
  const { ride } = rideFrame(e, vs, t);
  const m = S.meta[ride.kind];
  const [cx, cy] = rideAt(e);
  if (close) {
    ctx.fillStyle = '#5f9a3c';
    ctx.beginPath();
    ctx.ellipse(w / 2, h * 0.9, w * 0.48, h * 0.17, 0, 0, Math.PI * 2);
    ctx.fill();
    const k = Math.min((w * 0.94) / m.w, (h * 0.92) / m.h);
    const { frame } = rideFrame(e, vs, t);
    sprite(ctx, ride.kind, frame, w / 2 - (m.w / 2 - m.ax) * k, h * 0.97 - (m.h - m.ay) * k, band, k, { group: ride.kind, seed: e.seed });
    return;
  }
  // the scale: the ride and its arcade across, its top under the bunting, the front of its deck in
  const k = Math.min(w / (4.3 * 64), (h * 0.86) / (m.ay + 2.6 * 32));
  const [ax, ay] = iso(cx, cy);
  const ox = Math.round(w / 2 - ax * k);
  const oy = Math.round(h * 0.1 + m.ay * k - ay * k);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, horizon, w, h - horizon);
  ctx.clip();
  ctx.fillStyle = '#5f9a3c';
  ctx.fillRect(0, horizon, w, h - horizon);
  ctx.transform(k, 0, 0, k, ox, oy); // (the ride's corner of the map, at its scale; the clip stays where it was set)
  // the ground: the map's own round the ride (its deck, the paths, the square, the neighbours' decks), as the world
  // lays it (ground: the app's); without it, grass, the ride's deck and a path up to its gate
  const [c0, c1] = [Math.round(cx - 1.5), Math.round(cy - 1.5)];
  const G = groundIn();
  const made = (gx, gy) => {
    const deck = gx >= c0 - 1 && gx < c0 + 4 && gy >= c1 - 1 && gy < c1 + 3;
    return deck ? 'deck' : gx >= c0 && gx < c0 + 3 && gy >= c1 + 3 && gy < c1 + 7 ? 'path' : 'grass';
  };
  const walks = ground && !HIDE_ITEMS ? index().walks : null; // (your walkways, on the map's own ground)
  const laid = [];
  for (let gx = c0 - 7; gx <= c0 + 10; gx++) {
    for (let gy = c1 - 7; gy <= c1 + 10; gy++) {
      if (walks?.has(tileKey(gx, gy))) { laid.push([gx, gy]); continue; }
      const type = ground ? ground(gx, gy) || 'grass' : made(gx, gy);
      const tones = G[type] || G.grass;
      const fill = tones[Math.floor(hash2(gx, gy) * tones.length) % tones.length];
      poly(ctx, [iso(gx, gy), iso(gx + 1, gy), iso(gx + 1, gy + 1), iso(gx, gy + 1)], fill);
    }
  }
  // (after the rest: a kerb lies over the grass beside it)
  const open = (x, y) => walks.has(tileKey(x, y)) || ['path', 'plaza'].includes(ground(x, y));
  if (laid.length) walkSquares(ctx, laid, open);
  ctx.restore();
  // a haze where the grass meets the hills (under what stands there)
  const haze = ctx.createLinearGradient(0, horizon - 2, 0, horizon + h * 0.12);
  haze.addColorStop(0, 'rgba(214,236,248,0.55)');
  haze.addColorStop(1, 'rgba(214,236,248,0)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, horizon - 2, w, h * 0.12 + 2);
  ctx.save();
  ctx.transform(k, 0, 0, k, ox, oy);
  // (what stands behind the hills' line is out of the picture: only its feet on the grass we can see)
  const seen = (gx, gy) => oy + iso(gx, gy)[1] * k > horizon + 2;
  // what stands there, back to front: the stalls, two lamps at the front of its deck, the guests near it, the ride
  const items = stallsOf(e, band).map((s) => ({ d: s.d, draw: () => s.draw(ctx) }));
  for (const [lx, ly] of [[c0 - 1, c1 + 3], [c0 + 4, c1 + 3]]) {
    if (seen(lx, ly)) items.push({ d: lx + ly, draw: () => { const [x, y] = iso(lx, ly); sprite(ctx, 'lamp', 'lit0', x, y); } });
  }
  const crowd = CROWDS.get(e.plot?.key || e.plotKey);
  for (const g of crowd?.guests || []) {
    if (g.gone || g.x < c0 - 4 || g.x > c0 + 8 || g.y < c1 - 4 || g.y > c1 + 9 || !seen(g.x, g.y)) continue;
    items.push({
      d: g.x + g.y + 0.05,
      draw: () => {
        const [x, y] = iso(g.x, g.y);
        ellipse(ctx, x, y, 5, 2, 'rgba(0,0,0,0.22)');
        if (fieldGuide()) drawGuestFigure(ctx, g, x, y); // (under Field guide: the Figure, people.js)
        else sprite(ctx, 'guest', g.moving ? `walk${dirOf([g.hx, g.hy])}_${Math.floor(g.ph) % 4}` : `stand${dirOf([g.hx, g.hy])}`, x, y, g.color);
      },
    });
  }
  items.push({ d: stationDepth(e), draw: () => drawStation(ctx, e, { vs, t, band: bandOf(e) }) });
  items.sort((a, b) => a.d - b.d);
  for (const it of items) it.draw();
  ctx.restore();
  // the corners shaded, as a picture's are
  const vig = ctx.createRadialGradient(w / 2, h * 0.55, Math.min(w, h) * 0.35, w / 2, h * 0.55, Math.max(w, h) * 0.75);
  vig.addColorStop(0, 'rgba(10,16,40,0)');
  vig.addColorStop(1, 'rgba(10,16,40,0.35)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);
}

/** Behind a portrait: the sky, clouds drifting over, two rows of hills, and (bunting) a string of flags across the top. */
function portraitBackdrop(ctx, w, h, t, horizon, bunting) {
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, '#4f9fe0');
  sky.addColorStop(1, '#cfeaf7');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, horizon + 2);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 3; i++) {
    const span = w * 1.5;
    const x = ((t * w * 0.012 * (1 + i * 0.4) + i * w * 0.55) % span) - w * 0.25;
    const y = h * (0.1 + 0.08 * i);
    const r = w * (0.05 + 0.015 * i);
    for (const [dx, dy, f] of [[0, 0, 1], [r * 0.9, r * 0.15, 0.75], [-r * 0.9, r * 0.2, 0.7], [r * 0.3, -r * 0.35, 0.7]]) {
      ctx.beginPath();
      ctx.ellipse(x + dx, y + dy, r * f * 1.3, r * f * 0.8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  for (const [amp, base, fill, ph] of [[0.07, 0.03, '#8cbf73', 0.3], [0.045, 0, '#73ad5a', 2.1]]) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(0, horizon + 2);
    for (let x = 0; x <= w; x += Math.max(2, w / 48)) {
      ctx.lineTo(x, horizon - h * base - h * amp * (0.6 + 0.4 * Math.sin(x / w * 5.1 + ph)) * (0.7 + 0.3 * Math.sin(x / w * 11.3 + ph * 2)));
    }
    ctx.lineTo(w, horizon + 2);
    ctx.closePath();
    ctx.fill();
  }
  if (!bunting) return;
  // the string sags between the corners; its flags red, cream, gold and blue, each swaying a little
  const sag = (x) => h * 0.03 + h * 0.06 * (1 - ((2 * x) / w - 1) ** 2);
  ctx.strokeStyle = '#5a3d08';
  ctx.lineWidth = Math.max(1, w / 300);
  ctx.beginPath();
  // (by count, not by x += w / 40: a portrait 0 wide, the console squeezed out by a chat across the window, never ended)
  for (let i = 0; i <= 40; i++) ctx[i ? 'lineTo' : 'moveTo']((w * i) / 40, sag((w * i) / 40));
  ctx.stroke();
  const n = 11;
  const fw = w / n * 0.6;
  for (let i = 0; i < n; i++) {
    const x = (i + 0.5) * (w / n);
    const y = sag(x);
    const sway = Math.sin(t * 2.2 + i * 1.3) * fw * 0.12;
    ctx.fillStyle = ['#d9502e', '#f6eedc', '#e6b422', '#3f6fd8'][i % 4];
    ctx.beginPath();
    ctx.moveTo(x - fw / 2, y);
    ctx.lineTo(x + fw / 2, y);
    ctx.lineTo(x + sway, y + fw * 1.1);
    ctx.closePath();
    ctx.fill();
  }
}

// A chat in a group picked out, as the console shows it: its portrait, small (made once per ride, colour and sleep,
// not every frame). Until the sprites are in: nothing, the tile's colour shows.
const UNIT_ICONS = new Map();
const NO_ICON = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
function unitIcon(a) {
  const e = a && ENTS.get(a.id);
  if (!e || typeof document === 'undefined' || !ensure()) return NO_ICON;
  const vs = a.vs || a.state;
  const key = `${a.id}|${rideFrame(e, vs, 0).ride.kind}|${vs === 'asleep'}|${bandOf(e)}`;
  let url = UNIT_ICONS.get(key);
  if (!url) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 96;
    drawPortrait(cv.getContext('2d'), 96, 96, { agent: a, close: true });
    url = cv.toDataURL();
    if (UNIT_ICONS.size > 200) UNIT_ICONS.clear();
    UNIT_ICONS.set(key, url);
  }
  return url;
}
CONSOLE.unitIcon = unitIcon;

export { CONSOLE, THEME_GROUND, drawPortrait };
