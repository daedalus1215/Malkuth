// Japan's landmarks (docs/specs/japan-theme.md §5.6): each era's four, earned with all the agent time spent on a
// project, at City's hours (10, 25, 60, 120) and in City's places on the ward. None copies a Build-menu piece.
//   Edo: the Time bell (a bell house, its beam swinging at each strike, every two hours); the Lantern gate (one great
//     chōchin in the project's colour, lit after dark); the Weeping cherry (on a stone-edged mound, a red-felted bench,
//     always in blossom, paper lanterns at night); Shachi · gilded keep (gilded shachi and gable ends on the keep, on
//     its corner turret under Base only).
//   Sengoku: the Temple bell (a sturdy belfry, its great bonshō struck at dawn and dusk); Jinmaku · war curtain (the
//     camp curtain along a plain gate's lintel, the project's colour, a white mon, stirring); Chashitsu · tea hut (a
//     thatched hut, its crawl-in door, stepping stones in moss, a stone basin, charcoal smoke while agents work); the
//     Azuchi crown (an octagonal vermilion storey and a gold-walled one above, on the keep).
// The moment one's earned: Edo's river-opening fireworks, orange and gold only; Sengoku's Celebration setting, Azuchi
// lighting or Gion floats. All silent.
import { iso, hash, hash2, ellipse, poly, glow, alpha, faceCols } from '../../draw.js';
import { box } from '../../fieldguide/ink.js';
import { dim, darkness } from '../../fieldguide/dim.js';
import { figure } from '../../fieldguide/figure.js';
import { mat, roof, walls, chochin, stoneLantern } from '../../fieldguide/japan.js';
import { earnedOf, landmarksIn } from '../../townflow/ladder.js';
import { hourNow } from '../../townflow/light.js';
import { SHOWS, showsNow } from '../city/js/landmarks.js';

const TIERS = {
  edo: [{ id: 'bell', name: 'Time bell', hours: 10 }, { id: 'gate', name: 'Lantern gate', hours: 25 }, { id: 'cherry', name: 'Weeping cherry', hours: 60 },
    { id: 'crown', name: 'Shachi · gilded keep', plain: 'Gilded keep', hours: 120 }],
  sengoku: [{ id: 'bell', name: 'Temple bell', hours: 10 }, { id: 'gate', name: 'Jinmaku · war curtain', plain: 'War curtain', hours: 25 },
    { id: 'hut', name: 'Chashitsu · tea hut', plain: 'Tea hut', hours: 60 }, { id: 'crown', name: 'Azuchi crown', hours: 120 }],
  meiji: [
    { id: 'gun', name: 'Don · noon gun', plain: 'Noon gun', hours: 10 },
    { id: 'arch', name: 'Ryokumon · green arch', plain: 'Green arch', hours: 25 },
    { id: 'bandstand', name: 'Ongakudō · bandstand', plain: 'Bandstand', hours: 60 },
    { id: 'crown', name: 'Tokeidai · clock tower', plain: 'Clock tower', hours: 120 },
  ],
};
// (City's places, from the ward's corner: [x0, y0, x1, y1])
const PLACES = { garden: [0.15, 8.3, 1.65, 9.8], arch: [1.95, 9.05, 3.25, 9.45], statue: [3.48, 8.82, 4.16, 9.5] };
const night = () => darkness() > 0.3;
/** The era's tiers, named as its Words setting has them (english: the plain English). */
const tiersOf = (era, english = false) => TIERS[era].map((t) => ({ ...t, name: english && t.plain ? t.plain : t.name }));
/** How many a ward with all-time agent time ms has earned (0 to 4). */
const earned = (era, ms) => earnedOf(TIERS[era], ms || 0);
/** Whether the bell's being struck (or Meiji's noon gun firing at 12:00) now, for its first minute. */
function striking(era) {
  const h = hourNow();
  const m = (h % 1) * 60;
  if (m > 1) return false;
  if (era === 'meiji') return Math.floor(h) === 12; // (M29: the noon gun fires once at 12:00)
  return era === 'edo' ? Math.floor(h) % 2 === 0 : Math.floor(h) === 6 || Math.floor(h) === 18;
}

// ---------- the bell ----------

function bell(ctx, ox, oy, era, t) {
  const [x0, y0, x1, y1] = PLACES.statue;
  const [gx, gy] = [ox + (x0 + x1) / 2, oy + (y0 + y1) / 2];
  const edo = era === 'edo';
  const w = edo ? 0.5 : 0.62;
  box(ctx, gx - w / 2 - 0.05, gy - w / 2 - 0.05, w + 0.1, w + 0.1, 3, faceCols(dim(mat(edo ? 'cutStone' : 'roughStone'))), 0);
  ctx.strokeStyle = dim(mat('timber'));
  ctx.lineWidth = edo ? 1.6 : 2.4;
  ctx.beginPath();
  for (const [u, v] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { ctx.moveTo(...iso(gx + (u * w) / 2, gy + (v * w) / 2, 3)); ctx.lineTo(...iso(gx + (u * w) / 2, gy + (v * w) / 2, 24)); }
  ctx.stroke();
  const [bx, by] = iso(gx, gy, 20);
  ellipse(ctx, bx, by + 3, edo ? 3.4 : 4.6, edo ? 5 : 6.4, dim('#6a5a2a'));
  ellipse(ctx, bx - 1, by + 1, edo ? 1.6 : 2.2, edo ? 2.6 : 3.4, dim('#8a7a3a'));
  const swing = striking(era) ? Math.sin(t * 5) * 5 : 0; // (the beam, swung back to strike)
  ctx.strokeStyle = dim(mat('darkwood')); ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(bx + 6 + swing, by - 1); ctx.lineTo(bx + 16 + swing, by - 2); ctx.stroke();
  roof(ctx, [gx - w / 2, gy - w / 2, gx + w / 2, gy + w / 2], 24, edo ? 8 : 6, 0.12, edo ? 'tile' : 'board');
}

// ---------- the gate ----------

function gate(ctx, ox, oy, era, accent, t) {
  const [x0, y0, x1, y1] = PLACES.arch;
  const gy = oy + (y0 + y1) / 2;
  const [a, b] = [ox + x0, ox + x1];
  ctx.strokeStyle = dim(mat('timber')); ctx.lineWidth = 2.6;
  ctx.beginPath();
  for (const x of [a, b]) { ctx.moveTo(...iso(x, gy, 0)); ctx.lineTo(...iso(x, gy, 26)); }
  ctx.moveTo(...iso(a - 0.1, gy, 24)); ctx.lineTo(...iso(b + 0.1, gy, 24));
  ctx.stroke();
  if (era === 'edo') { // (its roof, and one great chōchin in its opening)
    roof(ctx, [a - 0.12, gy - 0.18, b + 0.12, gy + 0.18], 26, 6, 0.1, 'tile');
    const [lx, ly] = iso((a + b) / 2, gy, 22);
    chochin(ctx, lx, ly, { col: accent, on: night(), k: 1.8 });
  } else { // (the camp curtain along its lintel, stirring, a white mon on it)
    const n = 8;
    for (let i = 0; i < n; i++) {
      const u0 = a + ((b - a) * i) / n;
      const u1 = a + ((b - a) * (i + 1)) / n;
      const s = Math.sin(t * 1.6 + i) * 0.6;
      poly(ctx, [iso(u0, gy, 23), iso(u1, gy, 23), iso(u1, gy + 0.02, 13 + s), iso(u0, gy + 0.02, 13 - s)], dim(i % 2 ? accent : '#f4efe2'));
    }
    const [mx, my] = iso((a + b) / 2, gy + 0.03, 18);
    ellipse(ctx, mx, my, 3.2, 3.2, dim('#f4efe2'));
    ellipse(ctx, mx, my, 1.8, 1.8, dim(accent));
  }
}

// ---------- the garden's place ----------

function cherry(ctx, ox, oy) {
  const [x0, y0, x1, y1] = PLACES.garden;
  const [gx, gy] = [ox + (x0 + x1) / 2, oy + (y0 + y1) / 2];
  box(ctx, gx - 0.6, gy - 0.6, 1.2, 1.2, 3, faceCols(dim(mat('cutStone'))), 0); // (its stone-edged mound)
  ctx.fillStyle = dim(mat('trunk')); const [tx, ty] = iso(gx, gy, 3); ctx.fillRect(tx - 2, ty - 22, 4, 22);
  for (let i = 0; i < 9; i++) { // (its weeping branches in blossom)
    const a = (i / 9) * Math.PI * 2;
    const [px, py] = [tx + Math.cos(a) * 14, ty - 26 + Math.sin(a) * 6];
    ellipse(ctx, px, py, 7, 5, dim('#f4c6d4'));
    ctx.fillStyle = dim('#f8dde6'); ctx.fillRect(px - 1, py, 2, 10);
  }
  ellipse(ctx, tx, ty - 30, 12, 8, dim('#f8d4df'));
  box(ctx, gx + 0.25, gy + 0.3, 0.45, 0.14, 3, faceCols(dim('#c8412c')), 3); // (a red-felted bench)
  if (night()) for (const u of [-0.45, 0.45]) { const [lx, ly] = iso(gx + u, gy + 0.55, 10); chochin(ctx, lx, ly, { col: mat('paper'), on: true, k: 0.5 }); }
}
function teaHut(ctx, ox, oy, busy, t) {
  const [x0, y0, x1, y1] = PLACES.garden;
  const [gx, gy] = [ox + (x0 + x1) / 2, oy + (y0 + y1) / 2];
  poly(ctx, [iso(gx - 0.7, gy - 0.7), iso(gx + 0.7, gy - 0.7), iso(gx + 0.7, gy + 0.7), iso(gx - 0.7, gy + 0.7)], dim('#5f7a3a')); // (moss)
  for (const [u, v] of [[0.5, 0.55], [0.3, 0.4], [0.1, 0.3]]) { const [sx, sy] = iso(gx + u, gy + v); ellipse(ctx, sx, sy, 3, 1.6, dim(mat('cutStone'))); } // (the roji)
  walls(ctx, gx - 0.45, gy - 0.45, 0.6, 0.55, 0, 9, 'board', { n: 2, post: 'darkwood' });
  const [dx, dy] = iso(gx - 0.05, gy + 0.1, 1); ctx.fillStyle = dim('#2d241d'); ctx.fillRect(dx - 2, dy - 4, 4, 4); // (its crawl-in door)
  roof(ctx, [gx - 0.45, gy - 0.45, gx + 0.15, gy + 0.1], 9, 9, 0.12, 'thatch');
  box(ctx, gx + 0.35, gy - 0.2, 0.18, 0.18, 4, faceCols(dim(mat('roughStone'))), 0); // (its stone basin)
  if (busy) for (let i = 0; i < 3; i++) { const r = (t * 0.4 + i / 3) % 1; const [sx, sy] = iso(gx - 0.2, gy - 0.2, 20 + r * 20); ellipse(ctx, sx + r * 4, sy, 2 + r * 3, 1.6 + r * 2, `rgba(200,200,196,${0.4 * (1 - r)})`); }
}

// ---------- Meiji's landmarks (M29–M31): Don noon gun, Ryokumon green arch, Ongakudō bandstand ----------

/** M29 (10 h): Don · noon gun (Tokyo 1871) — brass cannon on a stone platform; fires a puff of smoke at 12:00. */
function noonGun(ctx, ox, oy, t) {
  const [x0, y0, x1, y1] = PLACES.statue;
  const [gx, gy] = [ox + (x0 + x1) / 2, oy + (y0 + y1) / 2];
  // dressed cut-stone platform with low corner iron bollards
  box(ctx, gx - 0.34, gy - 0.34, 0.68, 0.68, 4, faceCols(dim(mat('cutStone'))), 0);
  box(ctx, gx - 0.36, gy - 0.36, 0.72, 0.72, 0.9, faceCols(dim(mat('mortar'))), 4);
  // wooden garrison carriage & iron wheels
  box(ctx, gx - 0.16, gy - 0.12, 0.32, 0.24, 3.6, faceCols(dim(mat('darkwood'))), 4.9);
  for (const v of [-0.14, 0.14]) {
    const [wx, wy] = iso(gx + 0.04, gy + v, 6.2);
    ellipse(ctx, wx, wy, 2.5, 3, dim(mat('iron')));
  }
  // gleaming tapered brass cannon barrel aimed forward-right (+x, +y)
  const [b0x, b0y] = iso(gx - 0.16, gy - 0.04, 9.2);
  const [b1x, b1y] = iso(gx + 0.28, gy + 0.18, 11.4);
  ctx.strokeStyle = dim(mat('brass'));
  ctx.lineCap = 'round';
  ctx.lineWidth = 4.4;
  ctx.beginPath(); ctx.moveTo(b0x, b0y); ctx.lineTo(b1x, b1y); ctx.stroke();
  ellipse(ctx, b0x - 1, b0y + 0.4, 2, 2, dim(mat('brass'))); // cascabel knob
  // small stack of iron cannonballs beside the carriage
  for (const [dx, dy] of [[-4, 2], [-1.5, 2], [-2.7, 0]]) ellipse(ctx, b0x + dx, b0y + 6 + dy, 1.4, 1.4, dim(mat('iron')));
  // puff of white gunsmoke at 12:00 (even with Ambience off, as Edo's bell beam swings silently)
  if (striking('meiji')) {
    for (let i = 0; i < 4; i++) {
      const r = ((t * 0.7 + i * 0.25) % 1 + 1) % 1;
      ellipse(ctx, b1x + 3 + r * 14, b1y - 1 - r * 7, 3.2 + r * 5.5, 2.4 + r * 4, `rgba(244,244,240,${0.7 * (1 - r)})`);
    }
  }
}

/** M30 (25 h): Ryokumon · green arch — evergreen-boughed celebration gate with project-colour bunting and night bulbs. */
function greenArch(ctx, ox, oy, accent, t) {
  const [x0, y0, x1, y1] = PLACES.arch;
  const gy = oy + (y0 + y1) / 2;
  const [a, b] = [ox + x0, ox + x1];
  const xm = (a + b) / 2;
  // stone plinths & thick evergreen-wrapped piers
  for (const x of [a, b]) {
    box(ctx, x - 0.14, gy - 0.14, 0.28, 0.28, 3, faceCols(dim(mat('cutStone'))), 0);
    for (let z = 3; z < 23; z += 3.2) {
      const [px, py] = iso(x, gy, z + 1.5);
      ellipse(ctx, px, py, 4.4, 3.2, dim(z % 6 < 3 ? mat('leaf') : mat('leafLight')));
    }
  }
  // evergreen arch crown curving over the way in
  const N = 11;
  for (let i = 0; i <= N; i++) {
    const k = i / N;
    const ux = a + (b - a) * k;
    const uz = 22 + Math.sin(k * Math.PI) * 8.5;
    const [px, py] = iso(ux, gy, uz);
    ellipse(ctx, px, py, 4.8, 3.5, dim(i % 2 ? mat('leafLight') : mat('leaf')));
  }
  // bunting swags in the project's colour & cream, plus central gilt rosette
  for (let i = 0; i < 6; i++) {
    const k0 = (i + 0.5) / 6;
    const ux = a + (b - a) * k0;
    const uz = 20.5 + Math.sin(k0 * Math.PI) * 7.5 + Math.sin(t * 1.8 + i) * 0.3;
    const [px, py] = iso(ux, gy + 0.04, uz);
    poly(ctx, [[px - 2.6, py - 1], [px + 2.6, py - 1], [px, py + 4.2]], dim(i % 2 ? '#f6f1e4' : accent));
  }
  const [rx, ry] = iso(xm, gy + 0.05, 31);
  ellipse(ctx, rx, ry, 3.6, 3.6, dim(mat('brass')));
  ellipse(ctx, rx, ry, 2.2, 2.2, dim(accent));
  // electric bulbs / gas jets glowing along the evergreen arch after dark
  if (night()) {
    for (let i = 1; i < N; i += 2) {
      const k = i / N;
      const [lx, ly] = iso(a + (b - a) * k, gy + 0.05, 22 + Math.sin(k * Math.PI) * 8.2);
      ellipse(ctx, lx, ly, 1.4, 1.4, '#fff4c4');
      glow(ctx, lx, ly, 11, alpha('#ffe89e', 0.5 * darkness()));
    }
  }
}

/** M31 (60 h): Ongakudō · bandstand (Hibiya 1905) — octagonal bandstand in a lawn; a silent tiny brass band plays while working. */
function bandstand(ctx, ox, oy, busy, t) {
  const [x0, y0, x1, y1] = PLACES.garden;
  const [gx, gy] = [ox + (x0 + x1) / 2, oy + (y0 + y1) / 2];
  // neat circular lawn & brick-and-stone octagonal podium
  const [cx, cy] = iso(gx, gy, 0);
  ellipse(ctx, cx, cy, 28, 15, dim('#5b944e'));
  box(ctx, gx - 0.52, gy - 0.52, 1.04, 1.04, 4.5, faceCols(dim(mat('brick'))), 0);
  box(ctx, gx - 0.55, gy - 0.55, 1.1, 1.1, 1.1, faceCols(dim(mat('mortar'))), 4.5);
  // wrought-iron balustrade & slender iron columns up to the ogee copper dome
  ctx.strokeStyle = dim(mat('iron'));
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  for (const [u, v] of [[-0.46, -0.46], [0.46, -0.46], [-0.46, 0.46], [0.46, 0.46], [0, 0.5], [0.5, 0]]) {
    ctx.moveTo(...iso(gx + u, gy + v, 5.6));
    ctx.lineTo(...iso(gx + u, gy + v, 21));
  }
  ctx.moveTo(...iso(gx - 0.46, gy + 0.46, 9)); ctx.lineTo(...iso(gx + 0.46, gy + 0.46, 9));
  ctx.moveTo(...iso(gx + 0.46, gy - 0.46, 9)); ctx.lineTo(...iso(gx + 0.46, gy + 0.46, 9));
  ctx.stroke();
  // silent tiny uniformed brass band playing inside while agents work
  if (busy) {
    for (const [i, [u, v]] of [[-0.2, -0.05], [0.05, 0.16], [0.22, -0.1]].entries()) {
      const [fx, fy] = iso(gx + u, gy + v, 5.6);
      const sway = Math.sin(t * 3.2 + i) * 0.6;
      figure(ctx, fx + sway, fy, { who: `band:${i}`, kit: { top: i === 1 ? '#8f2828' : '#1e283b', hat: '#1e283b' }, height: 9.5, pose: 'stand', renderer: 'flat' });
      ellipse(ctx, fx + 2.5 + sway, fy - 6.5, 1.6, 1.2, dim(mat('brass'))); // gleaming brass horn bell
    }
  }
  // ogee verdigris copper canopy roof & brass lyre finial
  const [rx, ry] = iso(gx, gy, 21);
  ellipse(ctx, rx, ry, 21, 11, dim(mat('copper')));
  poly(ctx, [[rx - 20, ry - 0.5], [rx - 10, ry - 9], [rx, ry - 14], [rx + 10, ry - 9], [rx + 20, ry - 0.5]], dim(mat('copper')));
  ctx.strokeStyle = dim(mat('brass'));
  ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(rx, ry - 14); ctx.lineTo(rx, ry - 19); ctx.stroke();
  if (night()) glow(ctx, ...iso(gx, gy, 15), 24, alpha(mat('lampLight'), 0.5 * darkness()));
}

// ---------- the scenery, the card, the crown ----------

/** A ward's landmarks as scenery (the world's plotScenery adds them): n earned, its colour accent. */
function landmarkScenery(p, n, era, { busy = false } = {}) {
  const out = [];
  const o = p.ox + p.oy;
  const accent = p.roof || '#c0563a';
  const at = (id) => { const [x0, , x1, y1] = PLACES[id]; return o + (x0 + x1) / 2 + y1; };
  if (era === 'meiji') {
    if (n >= 1) out.push({ kind: 'gun', d: at('statue'), draw: (ctx, t) => noonGun(ctx, p.ox, p.oy, t || 0) });
    if (n >= 2) out.push({ kind: 'arch', d: at('arch'), draw: (ctx, t) => greenArch(ctx, p.ox, p.oy, accent, t || 0) });
    if (n >= 3) out.push({ kind: 'bandstand', d: at('garden') - 0.4, draw: (ctx, t) => bandstand(ctx, p.ox, p.oy, busy, t || 0) });
    return out;
  }
  if (n >= 1) out.push({ kind: 'bell', d: at('statue'), draw: (ctx, t) => bell(ctx, p.ox, p.oy, era, t || 0) });
  if (n >= 2) out.push({ kind: 'gate', d: at('arch'), draw: (ctx, t) => gate(ctx, p.ox, p.oy, era, accent, t || 0) });
  if (n >= 3) out.push({ kind: era === 'edo' ? 'cherry' : 'hut', d: at('garden') - 0.4, draw: (ctx, t) => (era === 'edo' ? cherry(ctx, p.ox, p.oy) : teaHut(ctx, p.ox, p.oy, busy, t || 0)) });
  return out;
}
/** What a ward's earned and what's next, for its card (the world's landmarksOf). */
const landmarksOf = (era, english) => (key, lot) => landmarksIn(tiersOf(era, english), lot?.allTimeMs || 0);

// ---------- the celebrations ----------

const EDO_SPARKS = ['#ffb24a', '#ffd34d', '#ff8a3a', '#f2c14e', '#fff0b0']; // (orange and gold only)
const MEIJI_SPARKS = ['#ff3b4e', '#2ee67a', '#3da5ff', '#ffd34d', '#d966ff', '#fff2cc']; // (M32: Meiji imported-chemical full-colour fireworks)

/**
 * Sengoku's celebration, while a show's up (City's fireworks' list: the moment a landmark's earned): Azuchi lighting
 * (the town dims, lanterns ring the keep, torch-bearers along the ways) or Gion floats (a hoko rolling along the main
 * way). Drawn over the town; the show's rockets cleared as they'd have burnt out.
 */
function celebrate(kind) {
  return (ctx) => {
    if (!SHOWS.length) return;
    const now = showsNow();
    const live = SHOWS.filter((s) => now - s.t0 < 6);
    for (let i = SHOWS.length - 1; i >= 0; i--) if (now - SHOWS[i].t0 > 6) SHOWS.splice(i, 1);
    if (!live.length) return;
    const [fx, fy] = live[0].from;
    const k = Math.min(1, (now - live[0].t0) / 1.5) * Math.min(1, (6 - (now - live[0].t0)) / 1.5);
    ctx.save();
    if (kind === 'gion') { // (a hoko: a tall wheeled float, its spire and its hangings, rolling on)
      const u = (now - live[0].t0) * 18;
      const [x, y] = [fx - 80 + u, fy + u * 0.5];
      ctx.globalAlpha = k;
      poly(ctx, [[x - 10, y], [x + 10, y], [x + 10, y - 26], [x - 10, y - 26]], dim('#c8422c'));
      poly(ctx, [[x - 12, y - 26], [x + 12, y - 26], [x, y - 34]], dim('#2e2a26'));
      ctx.fillStyle = dim('#d9b43c'); ctx.fillRect(x - 0.8, y - 70, 1.6, 36);
      for (const dx of [-7, 7]) ellipse(ctx, x + dx, y + 1, 4, 5, dim('#3a2a20'));
      poly(ctx, [[x - 10, y - 20], [x + 10, y - 20], [x + 10, y - 8], [x - 10, y - 8]], dim('#2e4a7a'));
    } else { // (Azuchi lighting: lanterns in a ring round the keep, glowing)
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        const [lx, ly] = [fx + Math.cos(a) * 70, fy - 20 + Math.sin(a) * 34];
        glow(ctx, lx, ly, 16, alpha('#ffb24a', 0.55 * k));
        ellipse(ctx, lx, ly, 2, 2.6, `rgba(255,214,150,${k})`);
      }
    }
    ctx.restore();
  };
}

export { TIERS, PLACES, tiersOf, earned, striking, landmarkScenery, landmarksOf, EDO_SPARKS, MEIJI_SPARKS, celebrate, bell, gate, cherry, teaHut, noonGun, greenArch, bandstand };
