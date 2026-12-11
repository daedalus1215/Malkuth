// The bench for Field guide's Japan part (japan-bench.html): each part at City's zooms, by day and at night.
import { iso, poly, faceCols } from '../draw.js';
import { inkZoom } from './ink.js';
import { setDarkness, setTint, dim } from './dim.js';
import { setMaterials } from './japan.js';
import { PALETTES, materialsOf } from '../themes/japan/palettes.js';
import { drawPagoda } from '../themes/japan/pagoda.js';
import { drawMachiya, LADDER as EDO_LADDER } from '../themes/japan/edo/machiya.js';
import { drawYagura, LADDER as YAGURA_LADDER } from '../themes/japan/sengoku/yagura.js';
import { drawWorks } from '../themes/japan/works.js';
import { landmarkScenery, earned } from '../themes/japan/landmarks.js';
import { drawKeep } from '../themes/japan/keep.js';
import { PIECES, artOf } from '../themes/japan/build.js';
import { KINDS as CITY_KINDS } from '../themes/city/js/build.js';
import { roof, skirt, walls, namakoSkirt, lattice, latticeX, base, chochin, stoneLantern, andon, frame, scaffold, noren, nobori } from './japan.js';

const NIGHT = [0.34, 0.4, 0.6]; // (City's night, till a palette has its own)
const ZOOMS = [0.5, 1, 2];
const LOOKS = [['day', 0], ['night', 1]];
const ground = (ctx) => poly(ctx, [iso(-0.6, -0.6), iso(2.6, -0.6), iso(2.6, 2.6), iso(-0.6, 2.6)], dim('#8fbf6a'));
const house = (ctx, kind, wall = 'plaster') => { walls(ctx, 0.2, 0.2, 1.6, 1.2, 0, 14, wall); roof(ctx, [0.2, 0.2, 1.8, 1.4], 14, 12, 0.22, kind); };

const PARTS = [
  ['roof: tile', (ctx) => house(ctx, 'tile')],
  ['roof: board', (ctx) => house(ctx, 'board')],
  ['roof: stone-weighted board', (ctx) => house(ctx, 'stoneBoard')],
  ['roof: thatch', (ctx) => house(ctx, 'thatch')],
  ['skirts: a three-tier pagoda', (ctx) => {
    let fp = [0.3, 0.3, 1.7, 1.7];
    let z = 0;
    for (let i = 0; i < 3; i++) {
      const s = 0.12 * i;
      const [x0, y0, x1, y1] = [fp[0] + s, fp[1] + s, fp[2] - s, fp[3] - s];
      walls(ctx, x0, y0, x1 - x0, y1 - y0, z, 11, 'plaster', { n: 2 });
      skirt(ctx, [x0, y0, x1, y1], [x0 + 0.12, y0 + 0.12, x1 - 0.12, y1 - 0.12], z + 10, z + 15, 0.28, 'tile');
      z += 15;
    }
    roof(ctx, [0.66, 0.66, 1.34, 1.34], z - 1, 10, 0.24, 'tile'); // (its top roof)
  }],
  ['walls: plaster, lattice front', (ctx) => { walls(ctx, 0.2, 0.2, 1.6, 1.2, 0, 18, 'plaster'); lattice(ctx, 1.4, 0.4, 1.6, 1, 9); latticeX(ctx, 1.8, 0.4, 1.2, 10, 16); }],
  ['walls: black board', (ctx) => walls(ctx, 0.2, 0.2, 1.6, 1.2, 0, 20, 'blackBoard')],
  ['walls: namako', (ctx) => walls(ctx, 0.2, 0.2, 1.6, 1.2, 0, 20, 'namako')],
  ['a kura: plaster over a namako skirt', (ctx) => { walls(ctx, 0.4, 0.3, 1.2, 1.2, 0, 26, 'plaster', { posts: false }); namakoSkirt(ctx, 0.4, 0.3, 1.2, 1.2, 0, 9); roof(ctx, [0.4, 0.3, 1.6, 1.5], 26, 10, 0.16, 'tile'); }],
  ['base: cut stone', (ctx) => { const top = base(ctx, [0, 0, 2, 2], 0, 14, 'cut'); walls(ctx, top[0] + 0.2, top[1] + 0.2, 1.3, 1.3, 14, 8, 'plaster'); }],
  ['base: rough stone', (ctx) => { const top = base(ctx, [0, 0, 2, 2], 0, 14, 'rough', 0.18); walls(ctx, top[0] + 0.2, top[1] + 0.2, 1.3, 1.3, 14, 8, 'blackBoard'); }],
  ['lanterns: chōchin, stone, andon', (ctx, t) => {
    stoneLantern(ctx, 0.4, 1.4, 18);
    andon(ctx, 1.6, 0.5, { glyph: '✳', ink: '#d97a4a' });
    const [px, py] = iso(1.5, 1.6, 26);
    ctx.fillStyle = dim('#4e3a2a'); ctx.fillRect(px - 0.6, py - 2, 1.2, 4);
    chochin(ctx, px, py + 2, { col: '#b8402e', on: undefined });
  }],
  ['a timber frame going up, scaffolding', (ctx, t) => { frame(ctx, [0.2, 0.2, 1.0, 1.2], 0, 16, 1); walls(ctx, 1.1, 0.4, 0.8, 1.2, 0, 12, 'plaster'); scaffold(ctx, [1.1, 0.4, 1.9, 1.6], 12, 26, t, 3); }],
  ['noren, nobori', (ctx, t) => {
    walls(ctx, 0.2, 0.2, 1.4, 1.0, 0, 16, 'plaster');
    lattice(ctx, 1.2, 0.3, 1.5, 1, 10);
    noren(ctx, 1.2, 0.35, 0.95, 11, 6, '#2e4a7a');
    nobori(ctx, 1.9, 1.6, 46, '#b8402e', t, 1);
    nobori(ctx, 2.2, 1.0, 46, '#2e4a7a', t, 2);
  }],
];

const CELL = 220; // (a cell's width at zoom 1: a part's ground and all)
const cv = document.getElementById('bench');
const widths = ZOOMS.map((z) => Math.max(110, CELL * z));
const colW = [...LOOKS.flatMap(() => widths)];
const rowH = PARTS.map(() => 175 * Math.max(...ZOOMS));
const LABEL = 190;
cv.width = LABEL + colW.reduce((a, b) => a + b, 0);
cv.height = 24 + rowH.reduce((a, b) => a + b, 0);
const ctx = cv.getContext('2d');
ctx.fillStyle = '#1a1612';
ctx.fillRect(0, 0, cv.width, cv.height);
ctx.font = '12px system-ui, sans-serif';
ctx.fillStyle = '#ccc';
let x = LABEL;
for (const [look] of LOOKS) for (const z of ZOOMS) { ctx.fillText(`${look} · zoom ${z}`, x + 6, 16); x += widths[ZOOMS.indexOf(z)]; }
let y = 24;
PARTS.forEach(([name, draw], r) => {
  ctx.fillStyle = '#ddd';
  ctx.fillText(name, 10, y + rowH[r] / 2);
  let cx = LABEL;
  for (const [, dark] of LOOKS) {
    setTint(NIGHT);
    setDarkness(dark);
    for (const z of ZOOMS) {
      const w = widths[ZOOMS.indexOf(z)];
      ctx.save();
      ctx.beginPath(); ctx.rect(cx, y, w, rowH[r]); ctx.clip();
      ctx.fillStyle = dark ? '#101624' : '#cfe6f3';
      ctx.fillRect(cx, y, w, rowH[r]);
      ctx.translate(cx + w / 2, y + rowH[r] / 2);
      ctx.scale(z, z);
      ctx.translate(0, -2); // (the ground's middle, a little up: what stands on it has room)
      inkZoom(z);
      ground(ctx);
      draw(ctx, 2);
      ctx.restore();
      cx += w;
    }
  }
  y += rowH[r];
});
setDarkness(0);

// ---------- the pagoda: its five tiers, in each era's three palettes, day and night ----------
{
  const pv = document.getElementById('pagoda');
  const rows = Object.entries(PALETTES).flatMap(([era, ps]) => Object.entries(ps).map(([id, p]) => [era, id, p]));
  const TIERS = [0, 30e3, 70e3, 130e3, 250e3];
  const [cw, ch] = [175, 250];
  pv.width = LABEL + cw * TIERS.length * 2;
  pv.height = 24 + ch * rows.length;
  const g = pv.getContext('2d');
  g.fillStyle = '#1a1612'; g.fillRect(0, 0, pv.width, pv.height);
  g.font = '12px system-ui, sans-serif';
  rows.forEach(([era, id, p], r) => {
    g.fillStyle = '#ddd';
    g.fillText(`${era} ${id} · ${p.name}`, 10, 24 + r * ch + ch / 2);
    setMaterials(materialsOf(p));
    [0, 1].forEach((dark, half) => {
      setTint(p.night);
      setDarkness(dark);
      TIERS.forEach((tokens, i) => {
        const x = LABEL + (half * TIERS.length + i) * cw;
        const y = 24 + r * ch;
        g.save();
        g.beginPath(); g.rect(x, y, cw, ch); g.clip();
        g.fillStyle = dark ? p.sky.night[1] : p.sky.day[1];
        g.fillRect(x, y, cw, ch);
        g.translate(x + cw / 2, y + ch * 0.8);
        inkZoom(1);
        poly(g, [iso(-0.2, -0.2), iso(2, -0.2), iso(2, 2), iso(-0.2, 2)], dim(p.ground.yard[0]));
        g.translate(0, -iso(0.9, 0.9)[1]);
        drawPagoda(g, 0, 0, { tokens, band: '#b8402e', busy: i === 2, t: 2, seed: 1 });
        g.restore();
      });
    });
  });
  setMaterials();
  setDarkness(0);
}
// ---------- each era's agent: every step by its kinds, and its crowns, under each of its palettes ----------
function eraGrid(id, era, draw, steps, kinds, crowns, band) {
  const mv = document.getElementById(id);
  const [cw, ch] = [150, 170];
  const pals = Object.entries(PALETTES[era]);
  const cols = kinds.length + 2; // (and the crowns, day and night)
  mv.width = LABEL + cw * cols * pals.length;
  mv.height = 24 + ch * steps.length;
  const g = mv.getContext('2d');
  g.fillStyle = '#1a1612'; g.fillRect(0, 0, mv.width, mv.height);
  g.font = '12px system-ui, sans-serif';
  steps.forEach((tk, r) => { g.fillStyle = '#ddd'; g.fillText(`step ${r + 1} (${tk / 1000}K) · crown: ${crowns[r % crowns.length]}`, 10, 24 + r * ch + ch / 2); });
  pals.forEach(([pid, p], pi) => {
    setMaterials(materialsOf(p));
    g.fillStyle = '#ccc';
    g.fillText(`${era} ${pid} · ${p.name}`, LABEL + pi * cols * cw + 6, 16);
    for (let r = 0; r < steps.length; r++) {
      for (let c = 0; c < cols; c++) {
        const night = c === cols - 1;
        setTint(p.night);
        setDarkness(night ? 1 : 0);
        const x = LABEL + (pi * cols + c) * cw;
        const y = 24 + r * ch;
        g.save();
        g.beginPath(); g.rect(x, y, cw, ch); g.clip();
        g.fillStyle = night ? p.sky.night[1] : p.sky.day[1];
        g.fillRect(x, y, cw, ch);
        g.translate(x + cw / 2, y + ch * 0.8);
        inkZoom(1);
        poly(g, [iso(-0.1, -0.1), iso(1.9, -0.1), iso(1.9, 1.9), iso(-0.1, 1.9)], dim(p.ground.yard[0]));
        g.translate(0, -iso(0.9, 0.9)[1]);
        const crown = c >= kinds.length ? crowns[r % crowns.length] : crowns[0];
        const kind = c < kinds.length ? kinds[c] : kinds[r % kinds.length];
        draw(g, 0, 0, { tokens: steps[r], kind, crown, vs: r % 3 === 0 ? 'tool' : r % 3 === 1 ? 'done' : 'idle', t: 2, band, harness: { glyph: '✳', shade: '#b4552e', light: '#ffa77d' }, seed: r });
        g.restore();
      }
    }
  });
  setMaterials();
  setDarkness(0);
}
eraGrid('machiya', 'edo', drawMachiya, EDO_LADDER.steps, ['sake', 'rice', 'tea', 'timber', 'pottery'], ['plain', 'buckets', 'ladder', 'deck', 'firewalls', 'shrine'], '#2e4a7a');
eraGrid('yagura', 'sengoku', drawYagura, YAGURA_LADDER.steps, ['turret', 'plaster', 'namako', 'timber'], ['sorin', 'shachi', 'bell', 'lantern', 'pine'], '#c8422c');
// ---------- each era's five works ----------
{
  const wv = document.getElementById('works');
  const rows = [['edo', ['dyers', 'kiln', 'brewery', 'mill', 'timber']], ['sengoku', ['smithy', 'kiln', 'brewery', 'mill', 'stables']]];
  const [cw, ch] = [200, 170];
  wv.width = LABEL + cw * 5 * 2;
  wv.height = 24 + ch * rows.length;
  const g = wv.getContext('2d');
  g.fillStyle = '#1a1612'; g.fillRect(0, 0, wv.width, wv.height);
  g.font = '12px system-ui, sans-serif';
  rows.forEach(([era, kinds], r) => {
    const p = PALETTES[era].A;
    setMaterials(materialsOf(p));
    g.fillStyle = '#ddd'; g.fillText(`${era} · ${kinds.join(', ')}`, 10, 24 + r * ch + ch / 2);
    [0, 1].forEach((dark, half) => {
      setTint(p.night); setDarkness(dark);
      kinds.forEach((kind, i) => {
        const x = LABEL + (half * 5 + i) * cw;
        const y = 24 + r * ch;
        g.save(); g.beginPath(); g.rect(x, y, cw, ch); g.clip();
        g.fillStyle = dark ? p.sky.night[1] : p.sky.day[1]; g.fillRect(x, y, cw, ch);
        g.translate(x + cw / 2, y + ch * 0.62);
        inkZoom(1);
        poly(g, [iso(-0.3, -0.3), iso(2.3, -0.3), iso(2.3, 2), iso(-0.3, 2)], dim(p.ground.yard[0]));
        g.translate(0, -iso(1, 0.85)[1]);
        drawWorks(g, 0, 0, kind, era, 2, 1);
        g.restore();
      });
    });
  });
  setMaterials(); setDarkness(0);
}
// ---------- a ward's landmarks at 0, 10, 25, 60 and 120 hours ----------
{
  const lv = document.getElementById('landmarks');
  const rows = [['edo', false], ['edo', true], ['sengoku', false]];
  const HOURS = [0, 10, 25, 60, 120];
  const [cw, ch] = [300, 300];
  lv.width = LABEL + cw * HOURS.length;
  lv.height = 24 + ch * rows.length;
  const g = lv.getContext('2d');
  g.fillStyle = '#1a1612'; g.fillRect(0, 0, lv.width, lv.height);
  g.font = '12px system-ui, sans-serif';
  rows.forEach(([era, base], r) => {
    const p = PALETTES[era].A;
    setMaterials(materialsOf(p)); setTint(p.night); setDarkness(0);
    g.fillStyle = '#ddd'; g.fillText(`${era}${era === 'edo' ? (base ? ' · Base only' : ' · Standing') : ''}`, 10, 24 + r * ch + ch / 2);
    HOURS.forEach((h, i) => {
      const x = LABEL + i * cw;
      const y = 24 + r * ch;
      const n = earned(era, h * 3600e3);
      g.save(); g.beginPath(); g.rect(x, y, cw, ch); g.clip();
      g.fillStyle = p.sky.day[1]; g.fillRect(x, y, cw, ch);
      g.fillStyle = '#333'; g.fillText(`${h} h: ${n} earned`, x + 6, y + 14);
      g.translate(x + cw / 2, y + ch * 0.62);
      g.scale(0.75, 0.75);
      g.translate(-iso(3, 7)[0], -iso(3, 7)[1]); // (the ward's front: the keep behind, its landmarks before it)
      inkZoom(1);
      poly(g, [iso(0, 0), iso(10, 0), iso(10, 10), iso(0, 10)], dim(p.ground.yard[0]));
      const ward = { key: `/bench/${era}`, ox: 0, oy: 0, roof: '#a8332a' };
      drawKeep(g, ward, { era, base, crowned: n >= 4 });
      for (const it of landmarkScenery(ward, n, era, { busy: true }).sort((a, b) => a.d - b.d)) it.draw(g, 2);
      g.restore();
    });
  });
  setMaterials();
}
// ---------- each era's Build menu: its Buildings row, day and night ----------
{
  const bv = document.getElementById('build');
  const eras = ['edo', 'sengoku'];
  const rows = eras.map((era) => [era, Object.entries(PIECES[era]).filter(([, P]) => P.row === 'Buildings' || P.guest)]);
  const cols = Math.max(...rows.map(([, l]) => l.length));
  const [cw, ch] = [190, 200];
  bv.width = LABEL + cw * cols;
  bv.height = 24 + ch * rows.length * 2;
  const g = bv.getContext('2d');
  g.fillStyle = '#1a1612'; g.fillRect(0, 0, bv.width, bv.height);
  g.font = '12px system-ui, sans-serif';
  let r = 0;
  for (const [era, list] of rows) {
    const p = PALETTES[era].A;
    setMaterials(materialsOf(p));
    const art = artOf(era);
    for (const dark of [0, 1]) {
      setTint(p.night); setDarkness(dark);
      g.fillStyle = '#ddd'; g.fillText(`${era} · Buildings${dark ? ' · night' : ''}`, 10, 24 + r * ch + ch / 2);
      list.forEach(([own, P], i) => {
        const n = (P.own || CITY_KINDS[P.city]).size;
        const x = LABEL + i * cw;
        const y = 24 + r * ch;
        g.save(); g.beginPath(); g.rect(x, y, cw, ch); g.clip();
        g.fillStyle = dark ? p.sky.night[1] : p.sky.day[1]; g.fillRect(x, y, cw, ch);
        g.fillStyle = dark ? '#ccc' : '#333'; g.fillText(P.title, x + 6, y + 14);
        g.translate(x + cw / 2, y + ch * 0.68);
        const k = Math.min(1, 1.9 / n); g.scale(k, k);
        g.translate(-iso(n / 2, n / 2)[0], -iso(n / 2, n / 2)[1]);
        inkZoom(1);
        poly(g, [iso(-0.2, -0.2), iso(n + 0.2, -0.2), iso(n + 0.2, n + 0.2), iso(-0.2, n + 0.2)], dim(p.ground.lawn[0]));
        art(g, `japan.${era}:${own}`, [0, 0], 2, { id: `bench-${own}`, n });
        g.restore();
      });
      r++;
    }
  }
  setMaterials(); setDarkness(0);
}
window.__benchDone = true;
