// The station's departures board, under its canopy: a row for each running agent, a bar in its state's colour, with
// its name and its state on it once you're zoomed in close enough to read them. Those that need you come first, then
// those at work, then the rest; "+N more" when they don't all fit. build.js posts the agents to it each frame (hear)
// and draws it with each station (PARTS.station).
import { SANS, trunc, rr } from '../../../draw.js';
import { DARK } from './light.js';
import { STATE, BUSY } from './palette.js';

const ROWS = 4;        // (a board's rows: the last says "+N more" when there are more than this)
const READ_ZOOM = 2; // (zoomed in this far, the names and states are drawn: further out they'd be too small to read)
const RANK = (vs) => (vs === 'blocked' ? 0 : BUSY.has(vs) ? 1 : vs === 'done' ? 2 : vs === 'error' ? 3 : vs === 'idle' ? 4 : 5);

let LIST = []; // (the running agents, in the board's order: [{ id, name, vs }])
let ZOOM = 1;

/** The running agents ([{ id, name, vs }]) and how far the camera's zoomed in, as the world has them this frame. */
function post(agents, zoom = 1) {
  LIST = agents.slice().sort((a, b) => RANK(a.vs) - RANK(b.vs) || a.name.localeCompare(b.name) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  ZOOM = zoom;
}
/** What a board shows: { rows (the agents with a row), more (how many more there are: the last row says so) }. */
function rowsOf(list = LIST, n = ROWS) {
  if (list.length <= n) return { rows: list, more: 0 };
  return { rows: list.slice(0, n - 1), more: list.length - (n - 1) };
}

/**
 * The board's face toward you, its top left at screen point (x, y), w wide and h high, along a face that runs
 * across the screen at slope (0.5 or -0.5): its rows, as now.
 */
function drawBoard(ctx, x, y, w, h, slope) {
  const { rows, more } = rowsOf();
  const read = ZOOM >= READ_ZOOM;
  ctx.save();
  ctx.translate(x, y);
  ctx.transform(1, slope, 0, 1, 0, 0); // (the face's plane: across it, and down it)
  const pad = 0.8;
  const gap = 0.35;
  const rh = (h - 2 * pad - gap * (ROWS - 1)) / ROWS;
  const fs = rh * 0.9;
  ctx.font = `700 ${fs}px ${SANS}`;
  ctx.textBaseline = 'middle';
  const line = (i) => pad + i * (rh + gap);
  rows.forEach((a, i) => {
    const st = STATE[a.vs] || STATE.idle;
    rr(ctx, pad, line(i), w - 2 * pad, rh, 0.6, st.color); // (a bar in its state's colour: lit, day and night)
    if (!read) return;
    ctx.fillStyle = '#1a1d24';
    ctx.textAlign = 'right';
    const label = st.label;
    ctx.fillText(label, w - pad - 1, line(i) + rh / 2 + 0.2);
    const room = w - 2 * pad - 2 - ctx.measureText(label).width - fs * 0.8;
    ctx.textAlign = 'left';
    ctx.fillText(fit(ctx, a.name, room), pad + 1, line(i) + rh / 2 + 0.2);
  });
  if (more) {
    const yy = line(ROWS - 1) + rh / 2;
    ctx.fillStyle = DARK > 0.3 ? '#e8e4da' : '#c9cdd4';
    if (read) {
      ctx.textAlign = 'center';
      ctx.fillText(`+${more} more`, w / 2, yy + 0.2);
    } else for (const k of [-1, 0, 1]) ctx.fillRect(w / 2 + k * 2.4 - 0.6, yy - 0.6, 1.2, 1.2); // (too far to read: …)
  }
  ctx.restore();
}
const FITS = new Map(); // (names cut to fit, by font and room: worked out once)
/** Name, cut short with … to fit in room (the context's font). */
function fit(ctx, name, room) {
  const key = `${ctx.font}|${room.toFixed(1)}|${name}`;
  let s = FITS.get(key);
  if (s == null) {
    let n = name.length;
    while (n > 1 && ctx.measureText(trunc(name, n)).width > room) n--;
    s = trunc(name, n);
    if (FITS.size > 500) FITS.clear();
    FITS.set(key, s);
  }
  return s;
}

/** (for the tests: what's on the boards) */
const listed = () => LIST;

export { ROWS, READ_ZOOM, RANK, post, rowsOf, drawBoard, listed };
