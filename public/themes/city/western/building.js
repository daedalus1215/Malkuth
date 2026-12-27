// Western's building hooks (Town flow's building feature): an agent's false-front frontier building that grows wider
// and taller on City's token curve (storefront spreading, gaining storeys, balcony, wing and livery extension), or its
// white clapboard church on a fixed four-step ladder; its subagents as a pony with saddlebags; its swallowtail guidon;
// Change look and Change crown by Western's own look rules.
import { SANS, iso, hash, ellipse, poly, rr, glow, alpha, castShadow, softShadow, faceCols, quadOnY } from '../../../draw.js';
import { box, inkPoly, stroke } from '../../../fieldguide/ink.js';
import { dim, darkness } from '../../../fieldguide/dim.js';
import { mat, roof, walls, scaffold } from '../../../fieldguide/japan.js';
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
    default: return 'clapboardDark'; // raw
  }
}
function trimFor(kind) { return kind === 'painted' ? 'plaster' : kind === 'adobe' ? 'adobeDark' : 'timber'; }

function crownOn(ctx, crown, cx, cy, z, band, t, seed) {
  switch (crown) {
    case 'tank': { // rooftop water tank
      const [px, py] = iso(cx, cy, z);
      rr(ctx, px - 7, py - 10, 14, 10, 2.5, T('timber'));
      ellipse(ctx, px, py - 10, 7, 2.6, dim(band));
      ctx.strokeStyle = T('darkwood'); ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(px, py - 10, 6, 2.2, 0, 0, Math.PI * 2); ctx.stroke();
      return 14;
    }
    case 'billboard': { // painted roof billboard
      const [px, py] = iso(cx, cy, z);
      ctx.strokeStyle = T('darkwood'); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(px - 7, py); ctx.lineTo(px - 7, py - 16); ctx.moveTo(px + 7, py); ctx.lineTo(px + 7, py - 16); ctx.stroke();
      rr(ctx, px - 10, py - 24, 20, 10, 1, dim(band));
      ctx.strokeStyle = T('plaster'); ctx.lineWidth = 0.8; ctx.strokeRect(px - 10, py - 24, 20, 10);
      return 26;
    }
    case 'cupola': { // bell cupola
      const [px, py] = iso(cx, cy, z);
      rr(ctx, px - 5, py - 12, 10, 12, 1.5, T('boardwalk'));
      ellipse(ctx, px, py - 9, 2.4, 2.6, T('gold'));
      poly(ctx, [[px - 6, py - 12], [px, py - 18], [px + 6, py - 12]], dim(band));
      return 20;
    }
    case 'weathervane': { // gilded weather vane
      const [px, py] = iso(cx, cy, z);
      ctx.strokeStyle = T('iron'); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, py - 18); ctx.stroke();
      ctx.strokeStyle = T('gold'); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(px - 6, py - 16); ctx.lineTo(px + 6, py - 16); ctx.stroke();
      poly(ctx, [[px + 6, py - 16], [px + 10, py - 18], [px + 10, py - 14]], T('gold'));
      glow(ctx, px, py - 14, 8, alpha(mat('gold'), lit() ? 0.2 : 0.1));
      return 20;
    }
    case 'walk': { // railed widow's walk/lookout
      const [px, py] = iso(cx, cy, z);
      rr(ctx, px - 8, py - 6, 16, 6, 1, T('boardwalk'));
      ctx.strokeStyle = T('timber'); ctx.lineWidth = 1; ctx.strokeRect(px - 9, py - 7, 18, 7);
      for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(px + i * 2.4, py - 7); ctx.lineTo(px + i * 2.4, py - 11); ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(px - 8, py - 11); ctx.lineTo(px + 8, py - 11); ctx.stroke();
      return 12;
    }
    default: // plain false-front parapet
      return 3;
  }
}

function lanternOn(ctx, x, y, state, o, t) {
  // kerosene lantern hanging on porch post: flame is state colour, blinks when waiting
  const [px, py] = iso(x, y, 10);
  const col = state?.col || '#ffd08a';
  ctx.strokeStyle = T('iron'); ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(px, py + 2); ctx.lineTo(px, py - 2); ctx.stroke();
  ctx.fillStyle = dim('#4a443e'); ctx.fillRect(px - 2.2, py - 2, 4.4, 5.2);
  const on = o?.asleep ? 0.08 : o?.rested ? 0.12 : 1;
  const blink = o?.waiting ? (Math.sin(t * 6) > 0 ? 1 : 0.15) : 1;
  const a = (lit() ? 0.75 : 0.35) * on * blink;
  if (a > 0.02) { glow(ctx, px, py, 10, alpha(col, a * 0.5)); ellipse(ctx, px, py + 0.2, 1.5, 2.2, alpha(col, a)); }
}

function drawFront(ctx, x0, y0, w, d, h, z, band, kind, o, t, seed) {
  const matName = materialFor(kind);
  const trim = trimFor(kind);
  const S = faceCols(T(matName));
  box(ctx, x0, y0, w, d, h, S, z);
  // false-front parapet rising above roof line at street-facing edge
  const para = 6;
  const [a, b, c1, d1] = [iso(x0, y0 + d, z + h), iso(x0 + w, y0 + d, z + h), iso(x0 + w, y0 + d, z + h + para), iso(x0, y0 + d, z + h + para)];
  poly(ctx, [a, b, c1, d1], dim(kind === 'painted' ? band : mat(matName)));
  stroke(ctx, dim(kind === 'painted' ? band : mat(matName)), 0.8);
  // fascia band (model colour)
  const [f0, f1, f2, f3] = [iso(x0 + 0.05, y0 + d + 0.02, z + h - 3), iso(x0 + w - 0.05, y0 + d + 0.02, z + h - 3), iso(x0 + w - 0.05, y0 + d + 0.02, z + h - 1), iso(x0 + 0.05, y0 + d + 0.02, z + h - 1)];
  poly(ctx, [f0, f1, f2, f3], dim(band));
  // boardwalk porch at front
  const pz = z;
  box(ctx, x0 - 0.05, y0 + d, w + 0.1, 0.35, 2, faceCols(T('boardwalk')), pz);
  for (const u of [x0 + 0.08, x0 + w - 0.08]) {
    ctx.strokeStyle = T('darkwood'); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(...iso(u, y0 + d + 0.3, pz + 2)); ctx.lineTo(...iso(u, y0 + d + 0.3, z + h - 1)); ctx.stroke();
  }
  // door/window on front
  const doorX = x0 + w * 0.35;
  const [dx, dy] = iso(doorX, y0 + d + 0.02, z + 2);
  ctx.fillStyle = dim('#3a2a20'); ctx.fillRect(dx - 2.5, dy - 8, 5, 8);
  // windows
  for (let i = 0; i < Math.max(1, Math.floor(w / 0.55)); i++) {
    const wx = x0 + 0.18 + i * 0.55;
    if (wx > x0 + w - 0.18) break;
    const [wxp, wyp] = iso(wx, y0 + d + 0.02, z + h - 7);
    const litWin = lit() && hash2(seed, i + 9) > 0.35;
    ctx.fillStyle = litWin ? alpha(mat('shoji'), 0.9) : dim('#3a2a20');
    ctx.fillRect(wxp - 2, wyp - 3, 4, 4);
    ctx.strokeStyle = T(trim); ctx.lineWidth = 0.6; ctx.strokeRect(wxp - 2, wyp - 3, 4, 4);
  }
  return { paraTop: z + h + para };
}
function hash2(a, b) { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); }

function drawStorefront(ctx, x, y, o) {
  const { tokens = 0, kind = 'raw', crown = 'plain', vs, t = 0, band = '#a44836', harness, seed = 0 } = o;
  const busy = BUSY.has(vs);
  const st = storeysFor(tokens);
  const n = st.n;
  const z = 0;
  // footprint grows wider/taller by step
  const w = 1.2 + Math.min(n, 3) * 0.35 + (n >= 5 ? 0.3 : 0);
  const d = 1.0 + Math.min(n, 2) * 0.2;
  const h = 12 + n * 7;
  const x0 = x + (FOOT - w) / 2;
  const y0 = y + (FOOT - d) / 2;
  castShadow(ctx, x0, y0, w, d, 4, 0.2);

  const { paraTop } = drawFront(ctx, x0, y0, w, d, h, z, band, kind, o, t, seed);
  // second-storey balcony hint at n>=3
  if (n >= 3) {
    box(ctx, x0 - 0.08, y0 + d, w + 0.16, 0.28, 1.6, faceCols(T('boardwalk')), z + Math.floor(h * 0.55));
    ctx.strokeStyle = T('darkwood'); ctx.lineWidth = 0.8;
    const bz = z + Math.floor(h * 0.55) + 1.6;
    for (let i = 0; i < 6; i++) {
      const u = x0 + 0.05 + i * ((w + 0.06) / 5);
      ctx.beginPath(); ctx.moveTo(...iso(u, y0 + d + 0.24, bz)); ctx.lineTo(...iso(u, y0 + d + 0.24, bz + 4)); ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(...iso(x0 - 0.06, y0 + d + 0.24, bz + 4)); ctx.lineTo(...iso(x0 + w + 0.06, y0 + d + 0.24, bz + 4)); ctx.stroke();
  }
  // side wing at n>=4
  if (n >= 4) {
    const ww = 0.7, dd = 0.75, hh = Math.floor(h * 0.7);
    box(ctx, x0 - ww + 0.05, y0 + 0.1, ww, dd, hh, faceCols(T(materialFor(kind))), z);
    roof(ctx, [x0 - ww + 0.05, y0 + 0.1, x0 + 0.05, y0 + 0.1 + dd], hh, 5, 0.1, 'board');
  }
  // livery/warehouse extension at n>=6
  if (n >= 6) {
    box(ctx, x0 + w - 0.05, y0 - 0.25, 0.55, 0.7, Math.floor(h * 0.55), faceCols(T('boardwalk')), z);
    roof(ctx, [x0 + w - 0.05, y0 - 0.25, x0 + w + 0.5, y0 + 0.45], Math.floor(h * 0.55), 5, 0.1, 'board');
  }
  // roof (simple shed/false-front top)
  const ridZ = z + h;
  roof(ctx, [x0, y0, x0 + w, y0 + d], ridZ, 5, 0.12, 'board');
  const crownH = crownOn(ctx, crown, x0 + w / 2, y0 + d / 2, ridZ + 5, band, t, seed);
  const top = iso(x0 + w / 2, y0 + d / 2, ridZ + 5 + crownH)[1];

  // porch lantern beacon (state)
  const state = STATE[vs] || STATE.idle;
  lanternOn(ctx, x0 + w - 0.1, y0 + d + 0.28, state, o, t);

  // harness hanging shingle on iron bracket beside the door
  const H = HARNESS[o.harness] || harness || HARNESS.claude;
  const [sx, sy] = iso(x0 + w * 0.62, y0 + d + 0.02, z + 9);
  ctx.strokeStyle = T('iron'); ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(sx - 2, sy - 5); ctx.lineTo(sx + 4, sy - 5); ctx.lineTo(sx + 4, sy - 1); ctx.stroke();
  rr(ctx, sx + 1, sy - 5, 10, 10, 1, T('boardwalk'));
  ctx.fillStyle = dim(H.body); ctx.font = `700 7px ${SANS}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(H.glyph, sx + 6, sy); ctx.textAlign = 'start';

  // working sign: timber scaffolding with sawhorses and hand-cranked windlass/hoist
  if (busy && st.next > 0) {
    scaffold(ctx, [x0, y0, x0 + w, y0 + d], ridZ, ridZ + 14 * st.next, t, seed);
    // windlass/hoist hint
    const [wx, wy] = iso(x0 + w + 0.05, y0 + d / 2, ridZ + 6);
    ctx.strokeStyle = T('darkwood'); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(wx, wy + 6); ctx.lineTo(wx, wy - 10); ctx.stroke();
    ctx.strokeStyle = T('iron'); ctx.lineWidth = 1; ctx.beginPath();
    const ang = t * 2;
    ctx.ellipse(wx, wy - 10, 4, 3, 0, ang, ang + Math.PI * 1.5); ctx.stroke();
  }

  // dust at base
  softShadow(ctx, ...iso(x0 + w / 2, y0 + d / 2), w * 10, d * 7, 0.12);

  return { top, step: n, next: st.next };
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
  // ear flick
  ctx.strokeStyle = dim('#5a4028'); ctx.lineWidth = 1; ctx.beginPath(); const [ex, ey] = iso(0.2, -0.02, 10); ctx.moveTo(ex, ey); ctx.lineTo(ex + 1, ey - 3); ctx.stroke();
  ctx.restore();
}

function eraBuilding(sheet, cityFeatures) {
  const L = westernLooks(sheet);
  const corner = (e) => [e.gx - AT[0], e.gy - AT[1]];
  const plotOf = (e) => e.plotKey ?? e.plot?.key;
  const lookNow = (e) => L.lookOf(e.id, e.station, plotOf(e), e.a?.key);
  const churchTop = (tokens) => { const n = stepOf(CHURCH_LADDER, tokens).n; return 18 + n * 12 + (n >= 3 ? 26 : 0); };
  function building(ctx, x, y, a, vs, t, band, K) {
    if (K.kind === 'church') return { top: drawChurch(ctx, x, y, { tokens: a.tokensUsed, t, band, seed: K.seed }).top };
    return drawStorefront(ctx, x, y, { tokens: a.tokensUsed, kind: K.kind, crown: K.crown, vs, t, band, harness: HARNESS[a.harness] || HARNESS.claude, seed: K.seed });
  }
  const heightOf = (a, K) => (K.kind === 'church' ? churchTop(a?.tokensUsed) : 30 + storeysFor(a?.tokensUsed).n * 10);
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
    growthOf: (e) => (lookNow(e).kind === 'church' ? { ladder: CHURCH_LADDER, sign: false } : { ladder: sheet.ladder, sign: true }),
    drawAgent(ctx, x, y, o) {
      if (o.minion) return drawPony(ctx, x, y, o);
      if (!o.agent) return;
      const a = o.agent;
      const K = L.lookOf(a.id, null, null, a.key);
      const h = heightOf(a, K);
      const k = Math.min(0.5, 58 / (h + 60));
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(k, k);
      ctx.translate(0, -(h * 0.15));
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
        const n = storeysFor(e.a?.tokensUsed).n;
        const w = 1.2 + Math.min(n, 3) * 0.35 + (n >= 5 ? 0.3 : 0);
        const d = 1.0 + Math.min(n, 2) * 0.2;
        const x0 = x + (FOOT - w) / 2, y0 = y + (FOOT - d) / 2;
        castShadow(ctx, x0, y0, w, d, Math.max(4, h * 0.35), 0.16);
      }
    },
    drawFlag(ctx, e, { t, color }) {
      const [x, y] = corner(e);
      const [px, py] = iso(x + FOOT / 2, y + FOOT / 2);
      const top = (e.towerTop ?? py - 60) - 18; // (towerTop is already an absolute screen Y: don't add py to it)
      const pole = dim('#5a4632');
      ctx.strokeStyle = pole; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(px, top + 18); ctx.lineTo(px, top); ctx.stroke();
      // swallowtail guidon
      const wave = Math.sin(t * 2.4 + (e.seed || 0)) * 2;
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.moveTo(px, top); ctx.lineTo(px + 16 + wave, top + 3); ctx.lineTo(px + 11 + wave, top + 7); ctx.lineTo(px + 16 + wave, top + 11); ctx.lineTo(px, top + 12); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = pole; ctx.lineWidth = 0.8; ctx.stroke();
    },
  };
}

export { eraBuilding, drawStorefront, drawChurch, drawPony, westernLooks, CHURCH_LADDER };
