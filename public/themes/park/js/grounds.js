// The area, the square and the grounds; and what's laid flat on the ground, under everything (drawOnGround). Under
// Field guide the ground itself, what's laid on it, the sky and the rim are ground.js's (PARK.md: The ground).
// (Moved out of themes/park.js as it was: see its head for the whole park.)
import { SANS, iso, hash, hash2, clamp, ellipse, poly, rr } from '../../../draw.js';
import { setBounds } from './map.js';
import { rideAt } from './buildings.js';
import { S, ensure, sprite } from './sprites.js';
import { takes } from './placement.js';
import { underItem, HIDE_ITEMS } from './items.js';
import { onLine, railway, drawRail } from './railway.js';
import { drawWalks } from './walkways.js';
import { NOW } from './tick.js';
import { ENTS } from './rides.js';
import { byGate, drawAvenue, gateway, drawCrossing } from './gate.js';
import { SEASON, yuleOn, SKIES, RIMS, LEAVES } from './seasons.js';
import { RAIN, PUDDLES, drawPuddles } from './rain.js';
import { pool } from './night.js';
import { fieldGuide } from './art.js';
import { drawGround as drawnGround, drawOverGround, skyNow, drawIsland, drawAreaSign } from './ground.js';
import { dim } from '../../../fieldguide/dim.js';

// ---------- the area, the square and the grounds ----------

// each area's hall as last drawn (its colour, whether its chats are at work), by the area's key: for its portrait
const HALLS = new Map();
/** The frame of an area's hall at time t: its loop (flags waving; its bulbs chasing while its chats work), each area
 * at its own point in it. (A strip from before it moved: lit or not.) */
function hallFrame(key, active, t) {
  const m = S.meta.kiosk;
  return m?.run ? `${active ? 'on' : 'off'}${Math.floor(t * m.fps + hash(key) % m.run) % m.run}` : active ? 'lit1' : 'lit0';
}

function drawBuilding(ctx, p, { active, t = NOW, picked = false }) {
  if (!ensure()) return null;
  const [x, y] = iso(p.ox + 2.5, p.oy + 2.5);
  HALLS.set(p.key, { roof: p.roof, active });
  if (picked) { // picked out (a click on it): a chat's ring, round the hall's ground, going round (the hall stands in it)
    ellipse(ctx, x, y + 4, 124, 62);
    ctx.setLineDash([10, 6]);
    ctx.lineDashOffset = -t * 14;
    ctx.strokeStyle = dim('#ffd34d'); // (on the ground: dark at night as the ground is, under Field guide)
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.setLineDash([]);
  }
  const box = sprite(ctx, 'kiosk', hallFrame(p.key, active, t), x, y, p.roof);
  pool(ctx, x, y, 'lamp', active ? 1.4 : 0.7); // (after dark: its lamps by the steps, and its windows, lit while its chats work)
  return box || { x0: x - 100, y0: y - 120, x1: x + 100, y1: y + 20 };
}

/** An area's sign: under Field guide, drawn with the ground (ground.js); else a wooden board (boardSign). */
function drawSign(ctx, p, o) {
  return fieldGuide() ? drawAreaSign(ctx, p, o) : boardSign(ctx, p, o);
}

/** An area's sign under Blender renders: a wooden board on two posts, its name and its agent time today. Its hit box. */
function boardSign(ctx, p, { label, time }) {
  const [x, y] = iso(p.ox + 2.6, p.oy + 4.75);
  ctx.font = `700 12px ${SANS}`;
  const lw = ctx.measureText(label).width;
  ctx.font = `600 11px ${SANS}`;
  const tw = time ? ctx.measureText(time).width : 0;
  const w = clamp(lw + tw + 20, 60, 280);
  ctx.fillStyle = '#4a3424';
  ctx.fillRect(x - w / 2 + 8, y - 24, 3, 24);
  ctx.fillRect(x + w / 2 - 11, y - 24, 3, 24);
  rr(ctx, x - w / 2, y - 42, w, 21, 4, '#7a5a3c');
  ctx.strokeStyle = '#3e2b1c';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const tx = x - (lw + tw) / 2;
  ctx.font = `700 12px ${SANS}`;
  ctx.fillStyle = '#f6ead2';
  ctx.fillText(label, tx, y - 31);
  if (time) {
    ctx.font = `600 11px ${SANS}`;
    ctx.fillStyle = '#f0c879';
    ctx.fillText(time, tx + lw, y - 30.5);
  }
  ctx.textAlign = 'start';
  return { x0: x - w / 2, y0: y - 44, x1: x + w / 2, y1: y - 20 };
}

function drawCenter(ctx, t) {
  if (!ensure()) return;
  const [x, y] = iso(0.5, 0.5);
  if (yuleOn() && S.meta.yuletree) sprite(ctx, 'yuletree', Math.floor(t * S.meta.yuletree.fps) % 4, x, y); // (its lights twinkling)
  else sprite(ctx, 'fountain', Math.floor(t * 6) % 4, x, y);
}

function drawLamp(ctx, l) {
  if (!ensure()) return;
  // (a lamp where a ride or its arcade stands gives way to it)
  for (const e of ENTS.values()) {
    if (e.gone != null || e.gx == null) continue;
    const [cx, cy] = rideAt(e);
    const [x0, y0, x1, y1] = takes([cx - 1.5, cy - 1.5]);
    if (l.gx >= x0 && l.gx <= x1 && l.gy >= y0 && l.gy <= y1) return;
  }
  if (underItem(l.gx, l.gy) || onLine(l.gx, l.gy) || byGate(l.gx, l.gy)) return;
  const [x, y] = iso(l.gx, l.gy);
  sprite(ctx, 'lamp', 'lit0', x, y);
  pool(ctx, x, y, 'lamp');
}

function decorAt(x, y, clear) {
  const h = hash2(x, y);
  if (clear && h < 0.07) return { type: 'tree', kind: hash2(x + 9, y) < 0.4 ? 'pine' : 'oak' };
  if (clear && h < 0.1) return { type: 'bush' };
  if (h > 0.9) return { type: 'flowers', c: ['#ff6f91', '#ffd34d', '#ffffff', '#b892ff'][Math.floor(hash2(y, x + 3) * 4)] };
  return null;
}

function drawDecor(ctx, d) {
  if (!ensure() || underItem(d.gx, d.gy) || onLine(d.gx, d.gy) || byGate(d.gx, d.gy)) return;
  const [x, y] = iso(d.gx, d.gy);
  if (d.type === 'tree') sprite(ctx, 'tree', d.kind, x, y);
  else if (d.type === 'bush') sprite(ctx, 'bush', 'bush', x, y);
  else {
    if (SEASON === 'winter') return; // (the wild flowers: under the snow in winter, fallen leaves in autumn)
    ctx.fillStyle = dim(SEASON === 'autumn' ? LEAVES[Math.floor(hash2(d.gx * 3, d.gy) * LEAVES.length)] : d.c);
    for (let i = 0; i < 4; i++) ctx.fillRect(Math.round(x - 9 + i * 5), Math.round(y - 2 + ((i * 5) % 3)), 2, 2);
  }
}

function drawSky(ctx, W, H) {
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  const [top, bottom] = fieldGuide() ? skyNow() : SKIES[SEASON] || SKIES.summer; // (under Field guide: as dark as it is)
  sky.addColorStop(0, top);
  sky.addColorStop(1, bottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
}

/**
 * The map's rim: under Field guide, the island's cut-away (ground.js), unless Options' Rim says plain; else (and under
 * Blender renders) the plain one, its earth and its turf in the season, dimmed under Field guide as the rest is.
 */
function drawEdges(ctx, right, left) {
  if (fieldGuide() && drawIsland(ctx, right, left)) return;
  const D = 22;
  const [turfR, turfL] = (RIMS[SEASON] || RIMS.summer).map((c) => dim(c)); // (the grass along the map's rim, in the season)
  const [earthR, earthL] = [dim('#8a6a44'), dim('#a07c50')];
  for (const { x, y } of right) {
    poly(ctx, [iso(x + 1, y), iso(x + 1, y + 1), iso(x + 1, y + 1, -D), iso(x + 1, y, -D)], earthR);
    poly(ctx, [iso(x + 1, y), iso(x + 1, y + 1), iso(x + 1, y + 1, -4), iso(x + 1, y, -4)], turfR);
  }
  for (const { x, y } of left) {
    poly(ctx, [iso(x, y + 1), iso(x + 1, y + 1), iso(x + 1, y + 1, -D), iso(x, y + 1, -D)], earthL);
    poly(ctx, [iso(x, y + 1), iso(x + 1, y + 1), iso(x + 1, y + 1, -4), iso(x, y + 1, -4)], turfL);
  }
}

/** The ground: under Field guide, drawn as City's is (ground.js: true); under Blender renders, the world's tiles (false). */
const drawGround = (g, tiles) => drawnGround(g, tiles, fieldGuide());

/** What the park lays on its ground, under everything: the avenue from the gate, your walkways, and the railway line
 * if there's a station (with a crossing where the avenue meets it). Under Field guide the avenue and the walkways are
 * the ground's own (drawGround), and the line, the crossing and the puddles are drawn as City's (ground.js). */
function drawOnGround(ctx, bounds, visible = () => true) {
  setBounds(bounds);
  if (fieldGuide()) return drawOverGround(ctx, railway(), visible);
  drawAvenue(ctx, visible); // (the park's own, not yours: shown when what you've built is hidden)
  if (RAIN > PUDDLES) drawPuddles(ctx, visible);
  if (HIDE_ITEMS) return;
  drawWalks(ctx, visible);
  const rail = railway();
  if (rail) {
    drawRail(ctx, rail);
    const G = gateway();
    if (G) drawCrossing(ctx, G, rail);
  }
}

export { HALLS, hallFrame, drawBuilding, drawSign, boardSign, drawCenter, drawLamp, decorAt, drawDecor, drawSky, drawEdges,
  drawGround, drawOnGround };
