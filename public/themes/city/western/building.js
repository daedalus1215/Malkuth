// Western's building hooks (Town flow's building feature): an agent's false-front frontier building that grows on
// City's token curve through seven frontier tiers (a one-storey store, a wider storefront, a second storey and balcony,
// a side wing, a third storey/attic, warehouse extensions: W4 — low, wide and stepped, never a tower), or its white
// clapboard church on a fixed four-step ladder; its subagents as a pony with saddlebags; its swallowtail guidon.
import { SANS, iso, hash, hash2, ellipse, poly, rr, glow, alpha, castShadow, softShadow, faceCols, quadOnY, quadOnX } from '../../../draw.js';
import { box, stroke } from '../../../fieldguide/ink.js';
import { dim, darkness } from '../../../fieldguide/dim.js';
import { mat, roof, scaffold } from '../../../fieldguide/japan.js';
import { lookRules } from '../../../townflow/looks.js';
import { siteOf, chosenLook, chooseLook } from '../../../townflow/stores.js';
import { stepOf } from '../../../townflow/ladder.js';
import { storeysFor } from '../js/tower.js';
import { FOOT, AT } from '../js/sites.js';
import { STATE, HARNESS, BUSY } from '../js/palette.js';

const T = (name) => dim(mat(name));
const lit = () => darkness() > 0.3;
const CHURCH_LADDER = { steps: [0, 30e3, 70e3, 160e3] }; // hall, porch, bell tower, steeple

function westernLooks(sheet) {
  const places = new Map();
  const rules = lookRules({
    kindsOn: () => sheet.kindsOf,
    kinds: sheet.kindsOf,
    crowns: sheet.crownsOf,
    weights: sheet.weights,
    titles: sheet.titles || {},
    bare: (kind) => kind === 'church',
    hash,
    places,
    siteOf,
    chosenLook: (key) => chosenLook(sheet.id, key),
    chooseLook: (key, look) => chooseLook(sheet.id, key, look),
  });
  return { ...rules, places };
}

function materialFor(kind) {
  switch (kind) {
    case 'painted': return 'clapboard';
    case 'adobe': return 'adobe';
    case 'stone': return 'sandstone';
    case 'brick': return 'brickFront';
    default: return 'clapboardDark'; // raw clapboard, weathered
  }
}
function trimFor(kind) { return kind === 'painted' ? 'plaster' : kind === 'adobe' ? 'adobeDark' : 'timber'; }

// W4's growth on City's curve (storeysFor n is 3..24): seven frontier tiers, wider before taller, low silhouettes.
const TIERS = [
  { w: 1.32, d: 1.05, h: 18, storeys: 1, wing: false, ext: false },
  { w: 1.52, d: 1.10, h: 19, storeys: 1, wing: false, ext: false },
  { w: 1.62, d: 1.14, h: 28, storeys: 2, wing: false, ext: false },
  { w: 1.66, d: 1.18, h: 30, storeys: 2, wing: true, ext: false },
  { w: 1.70, d: 1.20, h: 39, storeys: 3, wing: true, ext: false },
  { w: 1.72, d: 1.22, h: 41, storeys: 3, wing: true, ext: true },
  { w: 1.74, d: 1.24, h: 44, storeys: 3, wing: true, ext: true },
];
const tierOf = (n) => (n < 5 ? 0 : n < 7 ? 1 : n < 9 ? 2 : n < 12 ? 3 : n < 15 ? 4 : n < 19 ? 5 : 6);
const specFor = (tokens) => TIERS[tierOf(storeysFor(tokens).n)];
const unitHeight = (h) => h + 11; // body plus false-front parapet and its cornice cap

function crownOn(ctx, crown, cx, cy, z, band, t, seed) {
  switch (crown) {
    case 'tank': { // rooftop water tank on trestle legs
      const [px, py] = iso(cx, cy, z);
      ctx.strokeStyle = T('darkwood'); ctx.lineWidth = 1.4; ctx.beginPath();
      for (const dx of [-4.5, 4.5]) { ctx.moveTo(px + dx, py + 4); ctx.lineTo(px + dx * 0.8, py - 3); }
      ctx.stroke();
      rr(ctx, px - 7, py - 14, 14, 11, 2.5, T('timber'));
      ellipse(ctx, px, py - 14, 7, 2.8, dim(band));
      ctx.strokeStyle = T('darkwood'); ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(px, py - 10, 6.8, 2.4, 0, 0, Math.PI * 2); ctx.stroke();
      return 16;
    }
    case 'billboard': { // painted roof billboard
      const [px, py] = iso(cx, cy, z);
      ctx.strokeStyle = T('darkwood'); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(px - 7, py + 2); ctx.lineTo(px - 7, py - 14); ctx.moveTo(px + 7, py + 2); ctx.lineTo(px + 7, py - 14); ctx.stroke();
      rr(ctx, px - 11, py - 23, 22, 11, 1, dim(band));
      ctx.strokeStyle = T('plaster'); ctx.lineWidth = 0.9; ctx.strokeRect(px - 11, py - 23, 22, 11);
      return 25;
    }
    case 'cupola': { // bell cupola
      box(ctx, cx - 0.24, cy - 0.24, 0.48, 0.48, 11, faceCols(T('boardwalk')), z);
      const [px, py] = iso(cx, cy, z + 8);
      ellipse(ctx, px, py, 2.4, 2.6, T('gold'));
      poly(ctx, [[px - 7, py - 5], [px, py - 13], [px + 7, py - 5]], dim(band));
      return 24;
    }
    case 'weathervane': { // gilded weather vane
      const [px, py] = iso(cx, cy, z);
      ctx.strokeStyle = T('iron'); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, py - 22); ctx.stroke();
      ctx.strokeStyle = T('gold'); ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(px - 6, py - 17); ctx.lineTo(px + 6, py - 17); ctx.stroke();
      poly(ctx, [[px + 6, py - 17], [px + 11, py - 19], [px + 11, py - 15]], T('gold'));
      glow(ctx, px, py - 16, 8, alpha(mat('gold'), lit() ? 0.25 : 0.12));
      return 24;
    }
    case 'walk': { // railed widow's walk/lookout
      box(ctx, cx - 0.32, cy - 0.28, 0.64, 0.56, 2.5, faceCols(T('boardwalk')), z);
      const [px, py] = iso(cx, cy, z + 2.5);
      ctx.strokeStyle = T('darkwood'); ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(px - 10, py); ctx.lineTo(px + 10, py); ctx.moveTo(px - 10, py - 6); ctx.lineTo(px + 10, py - 6);
      for (let i = -4; i <= 4; i++) { ctx.moveTo(px + i * 2.5, py - 6); ctx.lineTo(px + i * 2.5, py); }
      ctx.stroke();
      return 12;
    }
    default: return 0; // plain false-front parapet
  }
}

/** A kerosene lantern hanging on the front corner post (W12): its flame is the state colour, blinks when held up. */
function lanternOn(ctx, x, y, z, vs, o, t) {
  const [px, py] = iso(x, y, z);
  const st = STATE[vs] || STATE.idle;
  const col = st.color || '#ffd08a';
  const off = o.asleep || o.rested || vs === 'asleep' || vs === 'rested';
  const blink = (o.waiting || vs === 'blocked') && !off ? (Math.sin(t * 6) > -0.2 ? 1 : 0.2) : 1;
  const on = off ? 0.08 : (vs === 'idle' || vs === 'done' ? 0.55 : 1) * blink;
  ctx.strokeStyle = T('iron'); ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(px, py + 3); ctx.lineTo(px, py); ctx.stroke();
  ctx.fillStyle = dim('#3a3530'); ctx.fillRect(px - 2.2, py - 3.6, 4.4, 6.2);
  if (on > 0.15) {
    glow(ctx, px, py - 0.5, 13, alpha(col, 0.55 * on));
    ellipse(ctx, px, py - 0.5, 1.5, 2.2, alpha(col, Math.min(1, on + 0.2)));
    ellipse(ctx, px, py, 0.8, 1.2, alpha('#fff4d8', on));
  } else {
    ellipse(ctx, px, py - 0.5, 1.2, 1.6, dim('#5a4e40'));
  }
  ctx.fillStyle = dim('#2e2a26'); ctx.fillRect(px - 2.4, py - 4.4, 4.8, 1.1); // cap
}

function siding(ctx, x0, y0, w, d, h) {
  ctx.beginPath();
  for (let z = 3; z < h - 1; z += 3) {
    ctx.moveTo(...iso(x0, y0 + d, z)); ctx.lineTo(...iso(x0 + w, y0 + d, z));
    ctx.moveTo(...iso(x0 + w, y0, z)); ctx.lineTo(...iso(x0 + w, y0 + d, z));
  }
  ctx.strokeStyle = alpha(dim('#3a2a1c'), 0.16);
  ctx.lineWidth = 0.6;
  ctx.stroke();
}

/** One false-front building unit: body, siding, windows, roof deck, false front and cornice, boardwalk porch and awning. */
function drawUnit(ctx, x0, y0, w, d, h, storeys, band, kind, o) {
  const matName = materialFor(kind);
  const trim = trimFor(kind);
  const para = 8.5;
  castShadow(ctx, x0, y0, w, d, h, 0.2);
  const W = faceCols(T(matName), 1, 0.9, 0.74);
  box(ctx, x0, y0, w, d, h, W, 0);
  siding(ctx, x0, y0, w, d, h);

  // door and windows on both near faces (on the faces' planes via quadOnY/quadOnX)
  const glass = (i) => (lit() && hash2(o.seed || 0, i + 11) > 0.3 ? alpha(mat('shoji'), 0.92) : dim('#3a2a20'));
  const cols = Math.max(2, Math.floor(w / 0.5));
  for (let s = 0; s < storeys; s++) {
    const z0 = s === 0 ? 4 : 16 + ((s - 1) * (h - 18.5)) / (storeys - 1) + 1.2;
    const z1 = s === 0 ? 11 : 16 + (s * (h - 18.5)) / (storeys - 1) - 1.2;
    // front face (toward +y): a door in the middle storey row 0, windows across
    for (let i = 0; i < cols; i++) {
      const a = x0 + 0.14 + (i * (w - 0.28)) / cols, b = x0 + 0.14 + ((i + 1) * (w - 0.28)) / cols - 0.08;
      if (s === 0 && i === Math.floor(cols / 2)) quadOnY(ctx, y0 + d, a + 0.02, b - 0.02, 2, 11.5, dim('#3a2418'));
      else quadOnY(ctx, y0 + d, a, b, z0, z1, glass(s * 7 + i));
    }
    // side face (toward +x)
    const sc = Math.max(1, Math.floor(d / 0.5));
    for (let j = 0; j < sc; j++) {
      const a = y0 + 0.14 + (j * (d - 0.28)) / sc, b = y0 + 0.14 + ((j + 1) * (d - 0.28)) / sc - 0.08;
      quadOnX(ctx, x0 + w, a, b, z0, z1, glass(s * 13 + j + 3));
    }
  }

  // low flat shed roof behind the false front, then the false front itself (drawn after the roof so it stands tall)
  poly(ctx, [iso(x0, y0, h), iso(x0 + w, y0, h), iso(x0 + w, y0 + d, h), iso(x0, y0 + d, h)], T('tile'));
  box(ctx, x0 - 0.02, y0 + d - 0.1, w + 0.04, 0.1, para, faceCols(T(matName), 1, 0.96, 0.8), h);
  // cornice ledge and step trim on top of the false front
  box(ctx, x0 - 0.06, y0 + d - 0.14, w + 0.12, 0.16, 1.8, faceCols(T('darkwood')), h + para);
  // fascia board in the model's colour across the false front (W9)
  quadOnY(ctx, y0 + d + 0.005, x0 + 0.05, x0 + w - 0.05, h + 1.8, h + para - 1.2, dim(band));
  ctx.strokeStyle = alpha('#f4e8cc', 0.65); ctx.lineWidth = 0.5; ctx.beginPath();
  ctx.moveTo(...iso(x0 + 0.05, y0 + d + 0.01, h + 1.8)); ctx.lineTo(...iso(x0 + w - 0.05, y0 + d + 0.01, h + 1.8));
  ctx.moveTo(...iso(x0 + 0.05, y0 + d + 0.01, h + para - 1.2)); ctx.lineTo(...iso(x0 + w - 0.05, y0 + d + 0.01, h + para - 1.2));
  ctx.stroke();

  // boardwalk porch, its shed awning on timber posts, and a balcony rail above it on two-storey fronts
  const pz = storeys === 1 ? Math.min(h - 2.5, 12.5) : 12;
  box(ctx, x0 - 0.04, y0 + d, w + 0.08, 0.42, 2, faceCols(T('boardwalk')), 0);
  const awning = [iso(x0 - 0.04, y0 + d, pz + 3.5), iso(x0 + w + 0.04, y0 + d, pz + 3.5), iso(x0 + w + 0.04, y0 + d + 0.44, pz), iso(x0 - 0.04, y0 + d + 0.44, pz)];
  poly(ctx, awning, T('tile'));
  ctx.strokeStyle = T('darkwood'); ctx.lineWidth = 0.7; ctx.beginPath();
  ctx.moveTo(...awning[3]); ctx.lineTo(...awning[2]);
  ctx.stroke();
  quadOnY(ctx, y0 + d + 0.44, x0 - 0.04, x0 + w + 0.04, pz - 1.4, pz, T('darkwood'));
  ctx.strokeStyle = T('timber'); ctx.lineWidth = 1.7; ctx.beginPath();
  const posts = w > 1.3 ? [x0 + 0.06, x0 + w / 2, x0 + w - 0.06] : [x0 + 0.06, x0 + w - 0.06];
  for (const u of posts) { ctx.moveTo(...iso(u, y0 + d + 0.38, 2)); ctx.lineTo(...iso(u, y0 + d + 0.38, pz)); }
  ctx.stroke();
  if (storeys >= 2) { // balcony railing on the porch roof
    ctx.strokeStyle = T('darkwood'); ctx.lineWidth = 0.9; ctx.beginPath();
    const by = y0 + d + 0.4, bz = pz + 2;
    ctx.moveTo(...iso(x0, by, bz + 5)); ctx.lineTo(...iso(x0 + w, by, bz + 5));
    for (let i = 0; i <= 8; i++) { const u = x0 + (w * i) / 8; ctx.moveTo(...iso(u, by, bz)); ctx.lineTo(...iso(u, by, bz + 5)); }
    ctx.stroke();
  }
  return { pz, para };
}

function drawStorefront(ctx, x, y, o) {
  const { tokens = 0, kind = 'raw', crown = 'plain', vs = 'idle', t = 0, band = '#a44836' } = o;
  const spec = specFor(tokens);
  const w = spec.w, d = spec.d, h = spec.h;
  const x0 = x + (FOOT - w) / 2 - (spec.wing || spec.ext ? 0.2 : 0);
  const y0 = y + (FOOT - d) / 2 - 0.1;

  // side wing and warehouse extension on the -x side, laid first so the main false front stands in front
  if (spec.ext) drawUnit(ctx, x0 - 0.5, y0 + 0.1, 0.5, d - 0.28, Math.round(h * 0.56), 1, band, kind, { ...o, seed: (o.seed || 0) + 31 });
  if (spec.wing) drawUnit(ctx, x0 - 0.42, y0 + 0.05, 0.48, d - 0.16, Math.round(h * 0.7), 1, band, kind, { ...o, seed: (o.seed || 0) + 17 });

  const { pz, para } = drawUnit(ctx, x0, y0, w, d, h, spec.storeys, band, kind, o);

  // crown behind the false front on the roof slab
  const ccx = x0 + w * 0.56, ccy = y0 + d * 0.52;
  const crownH = crownOn(ctx, crown, ccx, ccy, h, band, t, o.seed || 0);

  // beacon lantern on the porch's right corner post, and the hanging harness shingle beside the door (W11, W12)
  lanternOn(ctx, x0 + w - 0.08, y0 + d + 0.46, pz - 0.4, vs, o, t);
  const H = HARNESS[o.harness] || HARNESS.claude || HARNESS.claude;
  const [sx, sy] = iso(x0 + 0.24, y0 + d + 0.47, pz - 1);
  ctx.strokeStyle = T('iron'); ctx.lineWidth = 0.9; ctx.beginPath();
  ctx.moveTo(sx, sy + 4); ctx.lineTo(sx, sy); ctx.lineTo(sx + 9, sy);
  ctx.moveTo(sx + 2, sy); ctx.lineTo(sx + 2, sy + 2); ctx.moveTo(sx + 8, sy); ctx.lineTo(sx + 8, sy + 2);
  ctx.stroke();
  rr(ctx, sx - 1, sy + 2, 12, 10, 1.2, T('boardwalk'));
  ctx.strokeStyle = T('darkwood'); ctx.lineWidth = 0.6; ctx.strokeRect(sx - 1, sy + 2, 12, 10);
  ctx.fillStyle = dim(H.body); ctx.font = `700 7px ${SANS}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(H.glyph, sx + 5, sy + 7.5);
  ctx.textAlign = 'start'; ctx.textBaseline = 'alphabetic';

  // working sign: timber scaffolding with windlass (W13) while busy with storeys left on the curve
  const st = storeysFor(tokens);
  if (BUSY.has(vs) && st.next > 0) {
    scaffold(ctx, [x0, y0, x0 + w, y0 + d], h, h + 9 + 8 * st.next, t, o.seed || 0);
  }

  const [tx, ty] = iso(ccx, ccy, h + Math.max(4, crownH));
  const topPara = iso(x0 + w / 2, y0 + d, h + para + 2)[1];
  const top = crown === 'plain' ? topPara : Math.min(topPara, ty - 2);
  softShadow(ctx, ...iso(x0 + w / 2, y0 + d / 2), w * 10, d * 7, 0.1);
  return { top, step: spec.storeys, next: st.next };
}

function drawChurch(ctx, x, y, o) {
  const { tokens = 0, t = 0, band = '#a44836', seed = 0 } = o;
  const n = stepOf(CHURCH_LADDER, tokens).n; // 0..4
  const w = 1.5, d = 1.1;
  const x0 = x + (FOOT - w) / 2, y0 = y + (FOOT - d) / 2;
  const h = 14 + n * 8;
  castShadow(ctx, x0, y0, w, d, 4, 0.2);
  box(ctx, x0, y0, w, d, h, faceCols(T('plaster')), 0);
  // porch
  if (n >= 1) { box(ctx, x0 + 0.35, y0 + d, 0.8, 0.28, 10, faceCols(T('boardwalk')), 0); for (const u of [x0 + 0.4, x0 + 1.1]) { ctx.strokeStyle = T('timber'); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(...iso(u, y0 + d + 0.24, 2)); ctx.lineTo(...iso(u, y0 + d + 0.24, 10)); ctx.stroke(); } }
  roof(ctx, [x0, y0, x0 + w, y0 + d], h, 8, 0.16, 'board');
  // bell tower
  if (n >= 2) {
    box(ctx, x0 + 0.55, y0 + 0.35, 0.4, 0.4, 16, faceCols(T('plaster')), h);
    const [bx, by] = iso(x0 + 0.75, y0 + 0.55, h + 10);
    ellipse(ctx, bx, by, 2.6, 2.8, T('gold'));
    if (n >= 3) {
      poly(ctx, [[...iso(x0 + 0.45, y0 + 0.45, h + 16)], [...iso(x0 + 1.05, y0 + 0.45, h + 16)], [...iso(x0 + 0.75, y0 + 0.55, h + 32)]], T('boardwalk'));
      ctx.strokeStyle = T('darkwood'); ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(...iso(x0 + 0.75, y0 + 0.55, h + 32)); ctx.lineTo(...iso(x0 + 0.75, y0 + 0.55, h + 38)); ctx.stroke();
      if (n >= 4) { glow(ctx, ...iso(x0 + 0.75, y0 + 0.55, h + 36), 10, alpha(mat('gold'), lit() ? 0.25 : 0.12)); }
      return { top: iso(x0 + 0.75, y0 + 0.55, h + 38)[1], step: n, next: stepOf(CHURCH_LADDER, tokens).next };
    }
    return { top: iso(x0 + 0.75, y0 + 0.55, h + 16)[1], step: n, next: stepOf(CHURCH_LADDER, tokens).next };
  }
  return { top: iso(x0 + w / 2, y0 + d, h + 8)[1], step: n, next: stepOf(CHURCH_LADDER, tokens).next };
}

function drawPony(ctx, x, y, o) {
  const s = (o.scale || 0.5) / 0.5;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  softShadow(ctx, 0, 0, 10, 5, 0.2);
  const body = dim(o.band || '#8a6040');
  box(ctx, -0.16, -0.1, 0.32, 0.2, 6, faceCols(dim('#7a5a3a')), 4); // body
  box(ctx, 0.1, -0.07, 0.12, 0.14, 4, faceCols(dim('#6a4e34')), 6); // head/neck
  for (const [u, v] of [[-0.12, -0.08], [0.08, -0.08], [-0.12, 0.08], [0.08, 0.08]]) { box(ctx, u, v, 0.04, 0.04, 4, faceCols(dim('#5a4028')), 0); }
  // saddlebags in agent band colour
  box(ctx, -0.18, -0.16, 0.1, 0.06, 3, faceCols(body), 5);
  box(ctx, -0.18, 0.1, 0.1, 0.06, 3, faceCols(body), 5);
  ctx.strokeStyle = dim('#5a4028'); ctx.lineWidth = 1; ctx.beginPath(); const [ex, ey] = iso(0.2, -0.02, 10); ctx.moveTo(ex, ey); ctx.lineTo(ex + 1, ey - 3); ctx.stroke();
  ctx.restore();
}

function eraBuilding(sheet, cityFeatures) {
  const L = westernLooks(sheet);
  const corner = (e) => [e.gx - AT[0], e.gy - AT[1]];
  const plotOf = (e) => e.plotKey ?? e.plot?.key;
  const lookNow = (e) => L.lookOf(e.id, e.station, plotOf(e), e.a?.key);
  const churchTop = (tokens) => { const n = stepOf(CHURCH_LADDER, tokens).n; return 18 + n * 12 + (n >= 3 ? 26 : 0); };
  function building(ctx, x, y, a, vs, t, band, K, extra = {}) {
    if (K.kind === 'church') return { top: drawChurch(ctx, x, y, { tokens: a.tokensUsed, t, band, seed: K.seed }).top };
    return drawStorefront(ctx, x, y, { tokens: a.tokensUsed, kind: K.kind, crown: K.crown, vs, t, band, harness: a.harness, seed: K.seed, ...extra });
  }
  const heightOf = (a, K) => (K.kind === 'church' ? churchTop(a?.tokensUsed) : unitHeight(specFor(a?.tokensUsed).h));
  return {
    drawStation(ctx, e, { vs, t, band }) {
      const [x, y] = corner(e);
      if (e.station != null) L.places.set(e.id, [e.station, plotOf(e)]);
      const a = e.a || {};
      const { top } = building(ctx, x, y, a, vs, t, band, lookNow(e), {
        asleep: !!a.asleep, rested: !!a.rested, waiting: vs === 'blocked' || !!a.question,
      });
      e.towerTop = top;
      e.works = false;
      const [mx, my] = iso(x + FOOT / 2, y + FOOT / 2);
      return { x0: mx - FOOT * 32, y0: top - 10, x1: mx + FOOT * 32, y1: my + FOOT * 16 };
    },
    growthOf: (e) => (lookNow(e).kind === 'church' ? { ladder: CHURCH_LADDER, sign: false } : { ladder: sheet.ladder, sign: true }),
    drawAgent(ctx, x, y, o) {
      if (o.minion) return drawPony(ctx, x, y, o);
      if (!o.agent) return;
      const a = o.agent;
      const K = L.lookOf(a.id, null, null, a.key);
      const h = heightOf(a, K);
      const k = Math.min(0.55, 56 / (h + 50));
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(k, k);
      ctx.translate(0, -(h * 0.3));
      building(ctx, -FOOT / 2, -FOOT / 2, a, a.vs || a.state || o.vs || 'idle', o.t || 0, o.band || sheet.defaultBand, K);
      ctx.restore();
    },
    changeLook(e, part, step) {
      const r = L.changeLook(e, part, step);
      if (!r) return r;
      const { bare, ...rest } = r;
      return { ...rest, works: false };
    },
    lookHas: (e, part) => L.lookHas(e, part),
    shadows(ctx, p) {
      const list = p.agents || p.ents || [];
      for (const e of list) {
        if (!e || e.gone != null || e.gx == null) continue;
        const look = lookNow(e);
        const [x, y] = corner(e);
        const h = heightOf(e.a || {}, look);
        const spec = specFor(e.a?.tokensUsed);
        const w = spec.w, d = spec.d;
        const x0 = x + (FOOT - w) / 2, y0 = y + (FOOT - d) / 2;
        castShadow(ctx, x0, y0, w, d, h * 0.8, 0.16);
      }
    },
    drawFlag(ctx, e, { t, color }) {
      const [x, y] = corner(e);
      const [px, py] = iso(x + FOOT / 2, y + FOOT / 2);
      const top = (e.towerTop ?? py - 40) - 16; // (towerTop is already an absolute screen Y)
      const pole = dim('#5a4632');
      ctx.strokeStyle = pole; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(px, top + 16); ctx.lineTo(px, top); ctx.stroke();
      // swallowtail guidon
      const wave = Math.sin(t * 2.4 + (e.seed || 0)) * 2;
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.moveTo(px, top); ctx.lineTo(px + 16 + wave, top + 3); ctx.lineTo(px + 11 + wave, top + 7); ctx.lineTo(px + 16 + wave, top + 11); ctx.lineTo(px, top + 12); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = pole; ctx.lineWidth = 0.8; ctx.stroke();
    },
  };
}

export { eraBuilding, drawStorefront, drawChurch, drawPony, westernLooks, CHURCH_LADDER };
