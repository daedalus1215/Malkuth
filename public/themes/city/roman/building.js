// Roman's building hooks (Town flow's building feature): an agent's domus that grows on City's token curve to 2M
// (courtyard house spreading and rising storeys by storeys), or its small temple on a fixed five-step ladder; its
// subagents as a mule with panniers; its vexillum flag; Change look and Change crown by Roman's own look rules.
import { SANS, iso, hash, ellipse, poly, rr, glow, alpha, castShadow, softShadow, faceCols, quadOnY } from '../../../draw.js';
import { box, inkPoly, stroke } from '../../../fieldguide/ink.js';
import { dim, darkness } from '../../../fieldguide/dim.js';
import { mat, roof, walls, base as stoneBase, frame, scaffold, lattice } from '../../../fieldguide/japan.js';
import { lookRules } from '../../../townflow/looks.js';
import { siteOf, chosenLook, chooseLook } from '../../../townflow/stores.js';
import { stepOf } from '../../../townflow/ladder.js';
import { LADDER, storeysFor } from '../js/tower.js';
import { FOOT, AT } from '../js/sites.js';
import { STATE, HARNESS, BUSY } from '../js/palette.js';
import { darkness as darkNow } from '../../../fieldguide/dim.js';

const T = (name) => dim(mat(name));
const lit = () => darkness() > 0.3;
const TEMPLE_LADDER = { steps: [0, 30e3, 70e3, 130e3, 250e3] };

// ---------- looks ----------
function romanLooks(sheet) {
  const places = new Map();
  const rules = lookRules({
    kindsOn: () => sheet.kindsOf,
    kinds: sheet.kindsOf,
    crowns: sheet.crownsOf,
    weights: sheet.weights,
    titles: sheet.titles || {},
    bare: (kind) => kind === 'temple',
    hash,
    places,
    siteOf,
    chosenLook: (key) => chosenLook(sheet.id, key),
    chooseLook: (key, look) => chooseLook(sheet.id, key, look),
  });
  return { ...rules, places };
}

// ---------- crowns ----------
function crownOn(ctx, crown, R1, R2, band, t, seed) {
  const [cx, cy, z] = [(R1[0] + R2[0]) / 2, (R1[1] + R2[1]) / 2, R1[2]];
  switch (crown) {
    case 'pergola': { // vine pergola over the ridge
      ctx.strokeStyle = T('darkwood');
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (const u of [-0.28, 0.28]) { ctx.moveTo(...iso(cx + u, cy, z)); ctx.lineTo(...iso(cx + u, cy, z + 10)); }
      for (const v of [-0.18, 0.18]) { ctx.moveTo(...iso(cx - 0.32, cy + v, z + 10)); ctx.lineTo(...iso(cx + 0.32, cy + v, z + 10)); }
      ctx.stroke();
      for (let i = 0; i < 5; i++) {
        const [px, py] = iso(cx - 0.28 + i * 0.14, cy, z + 12);
        ellipse(ctx, px, py, 4, 2.6, dim(mat('leaf')));
      }
      return 14;
    }
    case 'dovecote': { // columbarium: a little round tower with holes
      const [px, py] = iso(cx, cy, z);
      rr(ctx, px - 4.5, py - 16, 9, 16, 1.5, T('stuccoWhite'));
      for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) ellipse(ctx, px - 2.2 + j * 4.4, py - 12 + i * 4.2, 1.2, 1.4, dim('#3a2c24'));
      poly(ctx, [[px - 5.5, py - 16], [px, py - 22], [px + 5.5, py - 16]], T('terracotta'));
      return 24;
    }
    case 'acroterion': { // bronze statue acroterion
      const [px, py] = iso(cx, cy, z);
      rr(ctx, px - 3, py - 5, 6, 5, 1, T('travertine'));
      ellipse(ctx, px, py - 9, 2, 2.2, T('bronze'));
      poly(ctx, [[px - 2.6, py - 6], [px + 2.6, py - 6], [px + 1.6, py - 13], [px - 1.6, py - 13]], T('bronze'));
      ctx.strokeStyle = T('bronze');
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(px + 1.6, py - 11); ctx.lineTo(px + 5, py - 16); ctx.stroke();
      return 20;
    }
    case 'cistern': { // rooftop water cistern
      const [px, py] = iso(cx, cy, z);
      rr(ctx, px - 7, py - 10, 14, 10, 2.5, T('travertine'));
      ellipse(ctx, px, py - 10, 7, 2.6, T('stuccoWhite'));
      ctx.strokeStyle = T('bronze');
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(px, py - 10, 6, 2.2, 0, 0, Math.PI * 2); ctx.stroke();
      return 14;
    }
    case 'shrine': { // rooftop shrine niche
      const [px, py] = iso(cx, cy, z);
      rr(ctx, px - 5, py - 12, 10, 12, 1.5, T('marble'));
      rr(ctx, px - 3, py - 9, 6, 9, 1, dim('#3a2c24'));
      poly(ctx, [[px - 6.5, py - 12], [px, py - 17], [px + 6.5, py - 12]], T('terracotta'));
      ellipse(ctx, px, py - 5, 1.4, 1.8, dim('#d9a55c'));
      return 18;
    }
    default: return 3;
  }
}

// ---------- the domus ----------
function heightAt(tokens) {
  const { n } = storeysFor(tokens);
  const s = Math.min(6, Math.floor((n - 3) / 3));
  return 26 + s * 9 + (s >= 4 ? 10 : 0);
}

function drawDomus(ctx, x, y, o) {
  const { tokens = 0, kind = 'stucco', crown = 'plain', vs = 'idle', t = 0, band = '#8f3a2b', harness = { glyph: '✳', shade: '#b4552e' }, seed = 1 } = o;
  const asleep = vs === 'asleep';
  const busy = BUSY.has(vs);
  const { n, next } = storeysFor(tokens);
  const s = Math.min(6, Math.floor((n - 3) / 3));
  const wallKind = { stucco: 'stuccoWhite', brick: 'brick', retic: 'retic', marble: 'marble', timber: 'timberLight' }[kind] || 'stuccoWhite';
  const wallCol = wallKind === 'stuccoWhite' && kind === 'stucco' ? T('stuccoWhite') : T(wallKind);
  const [x0, y0] = [x + 0.16, y + 0.3];
  const w = s >= 2 ? 1.32 : 0.9;
  const d = 1.1;
  const x1 = x0 + w, y1 = y0 + d;
  let highest = null;
  // peristyle garden and back wing behind the house
  if (s >= 3) {
    const g = [x + 0.25, y + 0.02, x + 1.05, y + 0.26];
    poly(ctx, [iso(g[0], g[1]), iso(g[2], g[1]), iso(g[2], g[3]), iso(g[0], g[3])], dim('#7f9a4e'));
    ctx.strokeStyle = T('travertine');
    ctx.lineWidth = 1.1;
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(...iso(g[0] + 0.1 + i * 0.2, g[3], 0)); ctx.lineTo(...iso(g[0] + 0.1 + i * 0.2, g[1] + 0.06, 12)); ctx.stroke(); }
  }
  if (s >= 5) {
    const wing = [x + 0.16, y + 0.05, x + 0.62, y + 1.2];
    walls(ctx, wing[0], wing[1], wing[2] - wing[0], wing[3] - wing[1], 0, 15, 'stuccoWhite', { posts: false, n: 3, post: 'timber' });
    highest = roof(ctx, wing, 15, 6, 0.08, 'tile');
  }
  // main house
  const h = s >= 2 ? 27 : 16;
  walls(ctx, x0, y0, w, d, 0, h, wallKind === 'stuccoWhite' ? 'plaster' : wallKind, { posts: kind === 'timber', n: Math.max(2, s + 2), post: 'timber' });
  if (kind === 'stucco') { // (Pompeian painted bands on the stucco)
    quadOnY(ctx, y1, x0 + 0.28, x1 - 0.04, 4, 9, T('romanOchre'));
    quadOnY(ctx, y1, x0 + 0.04, x0 + 0.26, 4, 9, T('romanRed'));
  }
  if (kind === 'brick' || kind === 'retic') { // (courses / diamond stonework)
    ctx.strokeStyle = T('stoneJoint');
    ctx.lineWidth = 0.35;
    for (let z = 3; z < h; z += 3.4) {
      ctx.beginPath();
      ctx.moveTo(...iso(x0, y1, z)); ctx.lineTo(...iso(x1, y1, z));
      ctx.moveTo(...iso(x1, y0, z)); ctx.lineTo(...iso(x1, y1, z));
      ctx.stroke();
    }
  }
  // shop opening and its cloth awning in the agent's band colour
  const door = [x0 + w * 0.2, x0 + w * 0.62];
  quadOnY(ctx, y1, door[0], door[1], 0, 11, lit() && !asleep ? '#ffd58a' : dim('#35261d'));
  ctx.fillStyle = dim(band);
  const [a0x, a0y] = iso(door[0] - 0.04, y1 + 0.02, 13);
  const [a1x, a1y] = iso(door[1] + 0.04, y1 + 0.02, 13);
  poly(ctx, [[a0x, a0y], [a1x, a1y], [a1x + 3, a1y + 8], [a0x + 3, a0y + 8]], dim(band));
  ctx.strokeStyle = T('darkwood');
  ctx.lineWidth = 0.6;
  ctx.beginPath(); ctx.moveTo(a0x, a0y); ctx.lineTo(a1x, a1y); ctx.stroke();
  let z = h;
  if (s >= 2) { // (upper floor windows, shuttered)
    for (let b = 0; b < 2; b++) lattice(ctx, y1, x0 + 0.22 + b * 0.48, x0 + 0.46 + b * 0.48, 18, 24, !asleep);
    z = h;
  }
  if (s >= 4) { // corner tower room (turris)
    const tx0 = x + 0.82, ty0 = y + 0.18;
    walls(ctx, tx0, ty0, 0.62, 0.55, 0, 38, kind === 'marble' ? 'marble' : 'stuccoWhite', { posts: false });
    const tr = roof(ctx, [tx0, ty0, tx0 + 0.62, ty0 + 0.55], 38, 7, 0.08, 'tile');
    highest = tr;
  }
  const mainRoof = roof(ctx, [x0, y0, x1, y1], s >= 2 ? h : 16, 8, 0.12, 'tile');
  if (!highest || mainRoof.zr > highest.zr) highest = mainRoof;
  if (s >= 1 && s < 4) { // atrium compluvium opening in the roof
    const [cx, cy] = [(x0 + x1) / 2, (y0 + y1) / 2];
    const [px, py] = iso(cx, cy, topZ(mainRoof) + 1);
    poly(ctx, [[px - 9, py], [px, py - 4.5], [px + 9, py], [px, py + 4.5]], dim('#4d3a2a'));
    poly(ctx, [[px - 5, py], [px, py - 2.5], [px + 5, py], [px, py + 2.5]], dim('#6d9ab8'));
  }
  if (s >= 6) { // roof terrace with pergola
    const ty = y0 + 0.15;
    ctx.strokeStyle = T('timber');
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    for (const u of [0.18, 0.56, 0.92]) { ctx.moveTo(...iso(x0 + u, ty, h + 7)); ctx.lineTo(...iso(x0 + u, ty, h + 20)); }
    ctx.moveTo(...iso(x0 + 0.12, ty, h + 20)); ctx.lineTo(...iso(x0 + 0.98, ty, h + 20)); ctx.stroke();
    for (let i = 0; i < 4; i++) { const [px, py] = iso(x0 + 0.2 + i * 0.2, ty, h + 21); ellipse(ctx, px, py, 3.4, 2, dim(mat('leaf'))); }
  }
  const top = highest;
  const c = crownOn(ctx, crown, top.R1, top.R2, band, t, seed);
  // harness signboard over the door
  const [sx, sy] = iso((door[0] + door[1]) / 2, y1 + 0.03, 12.5);
  ctx.fillStyle = T('travertine');
  ctx.fillRect(sx - 6, sy - 5, 12, 9);
  ctx.strokeStyle = T('darkwood');
  ctx.lineWidth = 0.6;
  ctx.strokeRect(sx - 6, sy - 5, 12, 9);
  ctx.fillStyle = dim(harness.shade || '#6b3a24');
  ctx.font = `800 8px ${SANS}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(harness.glyph || '✳', sx, sy - 0.5);
  ctx.textAlign = 'start';
  // working sign: timber scaffolding and a treadwheel crane
  if (busy && s < 6) {
    scaffold(ctx, [x0, y0, x1, y1], 0, Math.max(22, h + 8), t, seed);
    const [wx, wy] = iso(x0 + 0.2, y0 + 0.2, h + 8);
    ctx.strokeStyle = T('timber');
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.ellipse(wx, wy, 6, 10, 0, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + t; ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(wx + Math.cos(a) * 6, wy + Math.sin(a) * 10); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(wx, wy - 14); ctx.lineTo(wx, wy + 12); ctx.stroke();
  }
  // bronze brazier beacon on tripod on the highest roof
  const [px, py] = iso(top.R1[0], top.R1[1], top.zr + c);
  const by = brazier(ctx, px + 4, py - 2, vs, t, seed);
  return { top: Math.min(by - 4, iso(top.R1[0], top.R1[1], top.zr + c + 20)[1]), step: s + 1, next: next };
}
const topZ = (r) => r.zr;

const BEACON_LIT = new Set(['thinking', 'tool', 'responding', 'blocked', 'done', 'error']);
function brazier(ctx, px, py, vs, t, seed) {
  ctx.strokeStyle = T('bronze');
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (const dx of [-4, 0, 4]) { ctx.moveTo(px + dx, py + 8); ctx.lineTo(px + dx * 0.25, py); }
  ctx.moveTo(px - 4, py + 5); ctx.lineTo(px + 4, py + 5);
  ctx.stroke();
  ellipse(ctx, px, py, 6, 2.6, T('bronze'));
  const blink = vs === 'blocked' ? Math.sin(t * 10 + seed) > 0 : true;
  const on = BEACON_LIT.has(vs) && blink;
  const col = STATE[vs]?.color || '#ffb04a';
  if (on) {
    const pulse = vs === 'done' ? 0.6 + 0.4 * Math.sin(t * 2.5 + seed) : BUSY.has(vs) ? 0.75 + 0.25 * Math.sin(t * 5 + seed) : 1;
    poly(ctx, [[px - 3, py], [px, py - 7], [px + 3, py]], col);
    ellipse(ctx, px, py - 2, 2.4, 3.2, col);
    glow(ctx, px, py - 4, 20, alpha(col, 0.55 * pulse));
    return py - 9;
  }
  ellipse(ctx, px, py - 1, 3, 1.8, dim('#3b2e26'));
  return py - 3;
}

// ---------- the small temple (aedes) ----------
function heightTemple(tokens) {
  const { n } = stepOf(TEMPLE_LADDER, tokens);
  return 10 + n * 12;
}
function drawTemple(ctx, x, y, o) {
  const { tokens = 0, band = '#8f3a2b', t = 0, seed = 0 } = o;
  const { n, next } = stepOf(TEMPLE_LADDER, tokens);
  const [x0, y0, x1, y1] = [x + 0.18, y + 0.28, x + FOOT - 0.18, y + FOOT - 0.18];
  let z = 0;
  stoneBase(ctx, [x0, y0, x1, y1], z, 9, 'cut', 0.1);
  z = 9;
  const w = x1 - x0, d = y1 - y0;
  if (n >= 2) {
    walls(ctx, x0 + 0.28, y0 + 0.28, w - 0.56, d - 0.56, z, 15, 'marble', { posts: false });
    quadOnY(ctx, y1 - 0.28, x0 + 0.5, x0 + 0.78, z, z + 12, dim('#3a2c24'));
    z += 15;
  }
  if (n >= 3) { // ring of columns on the podium
    ctx.strokeStyle = T('marble'); ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      const u = x0 + 0.1 + (i / 4) * (w - 0.2);
      ctx.beginPath(); ctx.moveTo(...iso(u, y1 - 0.06, 9)); ctx.lineTo(...iso(u, y1 - 0.06, z + 4)); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(...iso(x0 + 0.08, y0 + 0.2 + (i / 4) * (d - 0.4), 9)); ctx.lineTo(...iso(x0 + 0.08, y0 + 0.2 + (i / 4) * (d - 0.4), z + 4)); ctx.stroke();
    }
    z += 4;
  }
  let tip = iso(x0 + w / 2, y0 + d / 2, z + 10)[1];
  if (n >= 4) { // pediment and red tile roof
    const r = roof(ctx, [x0 + 0.12, y0 + 0.12, x1 - 0.12, y1 - 0.12], z, 10, 0.14, 'tile');
    const [px, py] = iso(x0 + w / 2, y1 - 0.1, z);
    inkPoly(ctx, [[...iso(x0 + 0.15, y1 - 0.1, z)], [...iso(x1 - 0.15, y1 - 0.1, z)], [...iso(x0 + w / 2, y1 - 0.1, z + 9)]], T('marble'));
    tip = Math.min(tip, iso(r.R1[0], r.R1[1], r.zr)[1]);
  } else {
    const [px, py] = iso(x0 + w / 2, y0 + d / 2, z);
    rr(ctx, px - 8, py - 4, 16, 8, 2, T('travertine'));
  }
  if (n >= 5) { // gilded acroteria
    const [gx, gy] = iso(x0 + w / 2, y0 + d / 2, z + 13);
    poly(ctx, [[gx - 4, gy + 4], [gx, gy - 5], [gx + 4, gy + 4]], T('gold'));
    glow(ctx, gx, gy, 12, alpha(mat('gold'), lit() ? 0.4 : 0.2));
    tip = Math.min(tip, gy - 6);
  }
  if (n < 5 && o.busy && next > 0) scaffold(ctx, [x0, y0, x1, y1], z, z + 12 * next, t, seed);
  // offering brazier at its step, in the agent's colour
  const [bx, by] = iso(x1 - 0.15, y1 + 0.08, 0);
  ellipse(ctx, bx, by - 2, 3, 2, dim(band));
  return { top: tip, step: n, next };
}

// ---------- the subagent's mule ----------
function drawMule(ctx, x, y, o) {
  const s = (o.scale || 0.5) / 0.5;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  softShadow(ctx, 2, 2, 14, 5, 0.3 * (1 - darkNow() * 0.5));
  const col = dim('#7a6044');
  box(ctx, -0.35, -0.14, 0.36, 0.24, 5, faceCols(col), 4);
  box(ctx, 0.02, -0.07, 0.12, 0.12, 5, faceCols(dim('#6a5238')), 7);
  for (const u of [-0.28, -0.22, 0.22, 0.28]) {
    const [lx, ly] = iso(-0.1 + u * 0.5, 0, 0);
    ctx.fillStyle = dim('#4e3a2a'); ctx.fillRect(lx - 0.7, ly - 4, 1.4, 4);
  }
  // saddle cloth in the agent's band colour, and panniers either side
  box(ctx, -0.14, -0.19, 0.22, 0.34, 1.2, faceCols(dim(o.band || '#8f3a2b')), 9);
  box(ctx, -0.10, -0.24, 0.16, 0.09, 4, faceCols(dim('#b08a58')), 6);
  box(ctx, -0.10, 0.14, 0.16, 0.09, 4, faceCols(dim('#b08a58')), 6);
  const H = HARNESS[o.harness] || HARNESS.claude;
  ctx.fillStyle = dim(H.body);
  ctx.font = `700 7px ${SANS}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const [gx, gy] = iso(0.05, 0, 11);
  ctx.fillText(H.glyph, gx, gy);
  ctx.textAlign = 'start';
  ctx.restore();
}

// ---------- the building hooks ----------
function eraBuilding(sheet, cityFeatures) {
  const L = romanLooks(sheet);
  const corner = (e) => [e.gx - AT[0], e.gy - AT[1]];
  const plotOf = (e) => e.plotKey ?? e.plot?.key;
  const lookNow = (e) => L.lookOf(e.id, e.station, plotOf(e), e.a?.key);
  const templeTop = (tokens) => stepOf(TEMPLE_LADDER, tokens).n * 18 + 22;
  function building(ctx, x, y, a, vs, t, band, K) {
    if (K.kind === 'temple') return { top: drawTemple(ctx, x, y, { tokens: a.tokensUsed, band, busy: BUSY.has(vs), t, seed: K.seed }).top };
    return drawDomus(ctx, x, y, { tokens: a.tokensUsed, kind: K.kind, crown: K.crown, vs, t, band, harness: HARNESS[a.harness] || HARNESS.claude, seed: K.seed });
  }
  const heightOf = (a, K) => (K.kind === 'temple' ? templeTop(a?.tokensUsed) : heightAt(a?.tokensUsed));
  return {
    drawStation(ctx, e, { vs, t, band }) {
      const [x, y] = corner(e);
      if (e.station != null) L.places.set(e.id, [e.station, plotOf(e)]);
      const { top } = building(ctx, x, y, e.a || {}, vs, t, band, lookNow(e));
      e.towerTop = top;
      e.works = false;
      const [mx, my] = iso(x + FOOT / 2, y + FOOT / 2);
      return { x0: mx - FOOT * 32, y0: top - 10, x1: mx + FOOT * 32, y1: my + FOOT * 16 };
    },
    growthOf: (e) => (lookNow(e).kind === 'temple' ? { ladder: TEMPLE_LADDER, sign: false } : { ladder: sheet.ladder, sign: true }),
    drawAgent(ctx, x, y, o) {
      if (o.minion) return drawMule(ctx, x, y, o);
      if (!o.agent) return;
      const a = o.agent;
      const K = L.lookOf(a.id, null, null, a.key);
      const k = Math.min(0.5, 58 / (heightOf(a, K) + 60));
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(k, k);
      building(ctx, -FOOT / 2, -FOOT / 2, a, a.vs || a.state || 'idle', o.t || 0, o.band, K);
      ctx.restore();
    },
    shadows(ctx, p) {
      for (const e of p.ents || []) {
        if (e.gone != null || e.gx == null) continue;
        const [x, y] = corner(e);
        castShadow(ctx, x + 0.1, y + 0.1, FOOT - 0.2, FOOT - 0.2, heightOf(e.a, lookNow(e)), 0.26 * (1 - darkNow() * 0.75));
      }
    },
    changeLook(e, part, step) {
      const r = L.changeLook(e, part, step);
      if (!r) return r;
      const { bare, ...rest } = r;
      return { ...rest, works: false };
    },
    lookHas: L.lookHas,
    lookOf: L.lookOf,
    /** Its group's flag: a vexillum, a square cloth hung from a crossbar on a pole, in the group's colour. */
    drawFlag(ctx, e, { t, color }) {
      const [x, y] = corner(e);
      const [px, py] = iso(x + 0.08, y + FOOT + 0.18);
      const tip = py - 48;
      ctx.strokeStyle = T('darkwood');
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px, tip);
      ctx.moveTo(px - 8, tip + 3);
      ctx.lineTo(px + 8, tip + 3);
      ctx.stroke();
      const sway = Math.sin(t * 2 + (e.seed || 0)) * 1.2;
      inkPoly(ctx, [[px - 8, tip + 4], [px + 8, tip + 4], [px + 8 + sway, tip + 26], [px - 8 + sway, tip + 26]], dim(color, 0.55));
      ellipse(ctx, px, tip - 1, 2.2, 2.2, T('gold'));
    },
  };
}

export { eraBuilding, drawDomus, drawTemple, drawMule, heightAt, TEMPLE_LADDER };
