// Japan's Build menu (docs/specs/japan-theme.md §5.5): each era's pieces, each a City piece in another look and name.
// Prices are City's; each keeps its City piece's size, facing (R turns it), stops and behaviour: only its look and its
// name change. A piece is kept as the kind it was built as, with its sheet ('japan.edo:soba'); in another sheet it's
// that sheet's counterpart, or kept, not drawn. Rows: Edo Buildings · Trades · Aqueduct; Sengoku Buildings · Trades.
// Names: the Japanese with its gloss leading where English has no plain word (Words: English, the English only).
import { iso, hash, ellipse, poly, glow, alpha, faceCols } from '../../draw.js';
import { box } from '../../fieldguide/ink.js';
import { dim, darkness } from '../../fieldguide/dim.js';
import { figure } from '../../fieldguide/figure.js';
import { person } from './people.js';
import { mat, roof, walls, lattice, chochin, stoneLantern, noren, nobori, sorin } from '../../fieldguide/japan.js';
import { regulars } from '../city/js/cafe.js';
import { cheering } from '../city/js/build.js';
import { drawBoard } from '../city/js/board.js';
import { gasLevel } from '../city/js/industry.js';
import { grid } from '../city/js/infra.js';
import { footbridge } from './footbridge.js';
import { frame, scaffold, namakoSkirt, base as stoneBase } from '../../fieldguide/japan.js';

// each era's pieces: own kind -> { city (its City piece), title, plain (in English), row }, or a piece of its own
// (no City piece: its own rules, own: { price, size, turns }); or the other era's own piece in this one's form (guest:
// that era; shown when built there, never in this era's menu)
const PIECES = {
  edo: {
    kagostand: { city: 'busstop', title: 'Kago stand', plain: 'Palanquin stand', row: 'Buildings' },
    soba: { city: 'shop', title: 'Soba stall', row: 'Buildings' },
    chaya: { city: 'cafe', title: 'Teahouse', row: 'Buildings' },
    garden: { city: 'pocket', title: 'Garden', row: 'Buildings' },
    inari: { city: 'fountain', title: 'Inari shrine', row: 'Buildings' },
    bathhouse: { own: { price: 110, size: 2, turns: true }, title: 'Sentō · bathhouse', plain: 'Public bathhouse', row: 'Buildings' },
    taikobashi: { city: 'bridge', title: 'Taiko-bashi · humped footbridge', plain: 'Humped footbridge', row: 'Buildings' },
    hinomi: { city: 'mast', title: 'Fire-watch tower', row: 'Buildings' },
    toiyaba: { city: 'station', title: 'Post-station office', row: 'Buildings' },
    sumo: { city: 'stadium', title: 'Sumo ring', row: 'Buildings' },
    buckets: { city: 'watertower', title: 'Tensui-oke · fire buckets', plain: 'Fire buckets', row: 'Trades' },
    ricestore: { city: 'gasholder', title: 'Rice store', row: 'Trades' },
    carters: { city: 'yard', title: "Carters' yard", row: 'Trades' },
    wellhead: { city: 'pylon', title: 'Well-head', row: 'Aqueduct' },
    wellsweep: { city: 'turbine', title: 'Hanetsurube · well-sweep', plain: 'Well-sweep', row: 'Aqueduct' },
    raising: { city: 'site', title: "Carpenters' raising", row: 'Aqueduct' },
    chamber: { city: 'substation', title: 'Mizu-masu · water chamber', plain: 'Water chamber', row: 'Aqueduct' },
    watergate: { city: 'nuclear', title: 'Tamagawa water gate', row: 'Aqueduct' },
    noh: { own: { price: 130, size: 2, turns: true }, guest: 'sengoku', title: 'Noh stage' },
  },
  sengoku: {
    kagostand: { city: 'busstop', title: 'Kago · palanquin stand', plain: 'Palanquin stand', row: 'Buildings' },
    mochi: { city: 'shop', title: 'Rice-cake stall', row: 'Buildings' },
    teahouse: { city: 'cafe', title: 'Teahouse', row: 'Buildings' },
    rockgarden: { city: 'pocket', title: 'Rock garden', row: 'Buildings' },
    hachiman: { city: 'fountain', title: 'Hachiman shrine', row: 'Buildings' },
    plankbridge: { city: 'bridge', title: 'Plank footbridge', row: 'Buildings' },
    drumtower: { city: 'mast', title: 'Drum tower', row: 'Buildings' },
    noh: { own: { price: 130, size: 2, turns: true }, title: 'Noh stage', row: 'Buildings' },
    inn: { city: 'station', title: 'Inn', row: 'Buildings' },
    sumo: { city: 'stadium', title: 'Sumo ground', row: 'Buildings' },
    poles: { city: 'watertower', title: "Dyer's drying poles", row: 'Trades' },
    ricestore: { city: 'gasholder', title: 'Rice store', row: 'Trades' },
    forwarders: { city: 'yard', title: "Forwarders' yard", row: 'Trades' },
    stonewall: { city: 'site', title: 'Stone-wall works', row: 'Trades' },
    bathhouse: { own: { price: 110, size: 2, turns: true }, guest: 'edo', title: 'Furo-ya · bathhouse', plain: 'Bathhouse' },
  },
};
// a piece turned for its colour: the colours its four sides give (the ward's band), the same place as City's water tower's
const TURNS = { edo: { buckets: ['#a8332a', '#2e4a7a', '#6f9a3a', '#d6b43c'] }, sengoku: { poles: ['#c8422c', '#2e4a7a', '#3f7a4a', '#d9b43c'] } };
const ROWS = { edo: ['Buildings', 'Trades', 'Aqueduct'], sengoku: ['Buildings', 'Trades'] };

/**
 * The era's sheet data for Town flow's counterparts, over City's kinds: { kinds (title, size, price), counterparts
 * (City's -> own), direct (the other era's own pieces -> their form here) }.
 */
function tablesOf(era, cityKinds) {
  const kinds = {};
  const counterparts = {};
  const direct = {};
  for (const [own, P] of Object.entries(PIECES[era])) {
    const K = P.own || cityKinds[P.city];
    kinds[own] = { title: P.title, size: K.size, price: K.price };
    if (P.city) counterparts[P.city] = own;
    if (P.guest) (direct[`japan.${P.guest}`] ||= {})[own] = own;
  }
  if (era === 'edo') (direct['city.roman'] ||= {})['thermae'] = 'bathhouse'; // (a bath stays a bath across City/Asia)
  return { kinds, counterparts, direct, turnColours: TURNS[era] };
}
/** The gasholder's level (industry.js: 0.08 with nobody at work, toward 1 the more there are) as a bathhouse's steam, 0 to 1. */
const steamOf = (lv) => Math.max(0, Math.min(1, (lv - 0.1) / 0.8));
/** The level past which the Noh stage's actor dances: one agent at work and a little settling in (the site's is the same). */
const DANCES = 0.15;
/** The era's own pieces (no City piece), as City's build rules take them (addKinds): 'japan.edo:bathhouse' -> its rules. */
const ownKinds = (era) => Object.fromEntries(Object.entries(PIECES[era]).filter(([, P]) => P.own).map(([k, P]) => [`japan.${era}:${k}`, { title: P.title, ...P.own, tall: 40 }]));

/** The era's Build menu, from City's (its entries as City has them: afford and all): its pieces, named, in its rows, cheapest first. */
function catalogOf(era, cityCatalog, english, have) {
  const byCity = new Map(cityCatalog().map((c) => [c.kind, c]));
  const out = [];
  for (const [own, P] of Object.entries(PIECES[era])) {
    if (P.guest) continue; // (the other era's: shown, never built here)
    const c = P.city ? byCity.get(P.city) : null;
    if (P.city && !c) continue;
    const price = c ? c.price : P.own.price;
    const title = english && P.plain ? P.plain : P.title;
    out.push({ ...(c || { ride: false, laid: false }), kind: `japan.${era}:${own}`, title, price, afford: c ? c.afford : price <= have, group: P.row === 'Buildings' ? null : P.row });
  }
  const rows = ROWS[era];
  return out.sort((a, b) => rows.indexOf(a.group || 'Buildings') - rows.indexOf(b.group || 'Buildings') || a.price - b.price);
}

// ---------- the pieces' art ----------

const night = () => darkness() > 0.3;
const mid = (at, n) => [at[0] + n / 2, at[1] + n / 2];
const hit = (at, n, tall) => { const [x, y] = iso(...mid(at, n)); return { x0: x - n * 32, y0: y - n * 16 - tall, x1: x + n * 32, y1: y + n * 16 }; };
/** Its ground: the yard's earth under it. */
const floor = (ctx, at, n) => poly(ctx, [iso(at[0], at[1]), iso(at[0] + n, at[1]), iso(at[0] + n, at[1] + n), iso(at[0], at[1] + n)], dim(mat('cutStone'), 0.9));
/** Figures sat or stood about a piece (n of them), at its front. */
function people(ctx, [gx, gy], n, era, seed = 0, pose = 'sit') {
  for (let i = 0; i < n; i++) {
    const [px, py] = iso(gx - 0.3 + (i % 3) * 0.3, gy + 0.35 + Math.floor(i / 3) * 0.15);
    person(ctx, px, py, { who: `${era}:${seed}:${i}`, kit: { top: ['#2e4a7a', '#7a5a3a', '#a8332a', '#4a4a4c'][(seed + i) % 4] }, height: 10, pose: i % 2 ? 'stand' : pose, renderer: 'flat' });
  }
}
/** A small roofed stall or shed over [x0, y0, x0 + w, y0 + d]: posts, a counter, its roof. */
function stall(ctx, x0, y0, w, d, h, roofKind, wall = 'timber') {
  walls(ctx, x0, y0, w, d, 0, 4, wall, { posts: false });
  ctx.strokeStyle = dim(mat('darkwood')); ctx.lineWidth = 1.2; ctx.beginPath();
  for (const [u, v] of [[0, 0], [w, 0], [0, d], [w, d]]) { ctx.moveTo(...iso(x0 + u, y0 + v, 4)); ctx.lineTo(...iso(x0 + u, y0 + v, h)); }
  ctx.stroke();
  return roof(ctx, [x0, y0, x0 + w, y0 + d], h, 5, 0.12, roofKind);
}

/** The era's art for its pieces (City's useItemArt): null for one it doesn't draw yet (City's, meanwhile). */
function artOf(era) {
  const edo = era === 'edo';
  const art = (ctx, kind, at, t, { id = '', n = 1, side = 0, floor: withFloor = true, part } = {}) => {
    const own = kind.split(':')[1];
    if (own === 'taikobashi' || own === 'plankbridge') return footbridge(ctx, era, at, side, part); // (over the river only: a square at a time)
    const [gx, gy] = mid(at, n);
    const [x0, y0] = at;
    const seed = hash(String(id)) % 97;
    if (withFloor) floor(ctx, at, n);
    switch (own) {
      case 'kagostand': { // (a bench under eaves, and its tea kettle; Sengoku's a plank bench under a thatched lean-to)
        stall(ctx, x0 + 0.15, y0 + 0.2, 0.7, 0.5, 12, edo ? 'tile' : 'thatch');
        box(ctx, x0 + 0.2, y0 + 0.75, 0.6, 0.12, 3, faceCols(dim(edo ? '#c8412c' : mat('board'))));
        if (edo) { const [kx, ky] = iso(x0 + 0.75, y0 + 0.3, 5); ellipse(ctx, kx, ky, 2.6, 2.2, dim('#2e2a26')); }
        return hit(at, n, 30);
      }
      case 'soba': case 'mochi': { // (a stall with its lantern and noren; or rice cakes and sandals under a board awning)
        stall(ctx, x0 + 0.15, y0 + 0.2, 0.7, 0.55, 12, edo ? 'board' : 'stoneBoard');
        if (edo) { noren(ctx, y0 + 0.75, x0 + 0.2, x0 + 0.8, 11, 4, '#2e4a7a'); const [lx, ly] = iso(x0 + 0.85, y0 + 0.8, 14); chochin(ctx, lx, ly, { col: mat('lanternRed'), on: night(), k: 0.6 }); }
        else for (const u of [0.3, 0.5, 0.7]) { const [px, py] = iso(x0 + u, y0 + 0.7, 5); ellipse(ctx, px, py, 2.4, 1.6, dim('#f4efe2')); }
        return hit(at, n, 34);
      }
      case 'chaya': case 'teahouse': { // (benches under a straw awning, a figure per agent at work)
        stall(ctx, x0 + 0.1, y0 + 0.1, 0.8, 0.6, 11, 'thatch');
        box(ctx, x0 + 0.15, y0 + 0.75, 0.7, 0.12, 3, faceCols(dim(edo ? '#c8412c' : mat('board'))));
        const k = Math.min(4, regulars(id, Date.now()).length);
        people(ctx, [gx, gy + 0.2], k, era, seed);
        if (edo) { const [px, py] = iso(x0 + 0.95, y0 + 0.8, 0); ctx.fillStyle = dim(mat('darkwood')); ctx.fillRect(px - 0.6, py - 18, 1.2, 18); poly(ctx, [[px - 10, py - 15], [px, py - 21], [px + 10, py - 15]], dim('#c8412c')); }
        return hit(at, n, 24);
      }
      case 'garden': { // (a pine, a stone lantern, raked gravel)
        for (let k = 0.2; k < 2; k += 0.25) { ctx.strokeStyle = dim(mat('stoneJoint')); ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(...iso(x0 + 0.1, y0 + k)); ctx.lineTo(...iso(x0 + 1.9, y0 + k)); ctx.stroke(); }
        stoneLantern(ctx, x0 + 1.4, y0 + 1.4, 16);
        const [tx, ty] = iso(x0 + 0.6, y0 + 0.7);
        ctx.fillStyle = dim(mat('trunk')); ctx.fillRect(tx - 1.5, ty - 16, 3, 16);
        for (const [dx, dy, r] of [[-5, 14, 12], [5, 21, 10], [-2, 27, 7]]) ellipse(ctx, tx + dx, ty - dy, r, 4, dim(mat('leaf')));
        return hit(at, n, 40);
      }
      case 'rockgarden': { // (raked gravel and set stones behind a clay wall)
        for (let k = 0.2; k < 2; k += 0.2) { ctx.strokeStyle = dim(mat('stoneJoint')); ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(...iso(x0 + 0.1, y0 + k)); ctx.lineTo(...iso(x0 + 1.9, y0 + k)); ctx.stroke(); }
        for (const [u, v, s] of [[0.6, 0.7, 1], [1.3, 1.1, 0.7], [0.9, 1.5, 0.5]]) { const [px, py] = iso(x0 + u, y0 + v); ellipse(ctx, px, py - 3 * s, 7 * s, 5 * s, dim(mat('roughStone'))); }
        walls(ctx, x0, y0, 2, 0.1, 0, 9, 'plaster', { posts: false });
        walls(ctx, x0, y0, 0.1, 2, 0, 9, 'plaster', { posts: false });
        return hit(at, n, 30);
      }
      case 'inari': case 'hachiman': { // (a torii, vermilion with fox statues and an offering lantern; or plain, offered nobori along the path)
        const red = own === 'inari';
        ctx.strokeStyle = dim(red ? mat('vermilion') : mat('timber')); ctx.lineWidth = 2.6; ctx.beginPath();
        for (const u of [0.6, 1.4]) { ctx.moveTo(...iso(x0 + u, y0 + 1.5, 0)); ctx.lineTo(...iso(x0 + u, y0 + 1.5, 26)); }
        ctx.moveTo(...iso(x0 + 0.45, y0 + 1.5, 26)); ctx.lineTo(...iso(x0 + 1.55, y0 + 1.5, 26));
        ctx.moveTo(...iso(x0 + 0.55, y0 + 1.5, 21)); ctx.lineTo(...iso(x0 + 1.45, y0 + 1.5, 21));
        ctx.stroke();
        walls(ctx, x0 + 0.6, y0 + 0.2, 0.8, 0.6, 0, 10, red ? 'vermilion' : 'timber', { posts: false });
        roof(ctx, [x0 + 0.6, y0 + 0.2, x0 + 1.4, y0 + 0.8], 10, 8, 0.14, red ? 'tile' : 'board');
        if (red) { for (const u of [0.4, 1.6]) { const [px, py] = iso(x0 + u, y0 + 1.7); ellipse(ctx, px, py - 4, 2, 3.5, dim('#efeae0')); } stoneLantern(ctx, x0 + 1.75, y0 + 1.2, 12); }
        else for (const v of [0.4, 0.9]) nobori(ctx, x0 + 1.8, y0 + v, 30, '#efeae0', t, v * 10);
        return hit(at, n, 40);
      }
      case 'bathhouse': { // (a sentō: its broad roof, its noren, its chimney steaming with agents at work; Sengoku's a
        //   rougher furo-ya: board walls, a thatched roof, a straw curtain, a rough-stone flue)
        walls(ctx, x0 + 0.1, y0 + 0.1, 1.8, 1.6, 0, edo ? 16 : 13, edo ? 'plaster' : 'board', edo ? { n: 4 } : { n: 4, post: 'darkwood' });
        if (edo) lattice(ctx, y0 + 1.7, x0 + 0.3, x0 + 1.0, 2, 12, night());
        noren(ctx, y0 + 1.7, x0 + 1.1, x0 + 1.7, edo ? 13 : 11, edo ? 6 : 5, edo ? '#2e4a7a' : '#b9a27a');
        roof(ctx, [x0 + 0.1, y0 + 0.1, x0 + 1.9, y0 + 1.7], edo ? 16 : 13, edo ? 12 : 14, 0.16, edo ? 'tile' : 'thatch');
        box(ctx, x0 + 0.2, y0 + 0.2, 0.2, 0.2, edo ? 40 : 34, faceCols(dim(mat(edo ? 'cutStone' : 'roughStone'))));
        if (!edo) for (const u of [0.6, 1.4]) box(ctx, x0 + 2.0, y0 + u, 0.16, 0.24, 4, faceCols(dim(mat('board')))); // (firewood stacked by the wall)
        // its steam: none with nobody at work, thicker and higher the more agents are (the gasholder's level, eased)
        const steam = steamOf(gasLevel(id || 'ghost', t));
        const [sx, sy] = iso(x0 + 0.3, y0 + 0.3, edo ? 42 : 36);
        if (steam > 0) for (let i = 0; i < 4; i++) { const r = (t * 0.4 + i / 4) % 1; ellipse(ctx, sx + r * 8, sy - r * (12 + 18 * steam), (3 + r * 5) * (0.6 + 0.6 * steam), (2 + r * 3) * (0.6 + 0.6 * steam), `rgba(240,240,236,${0.55 * steam * (1 - r)})`); }
        return hit(at, n, 60);
      }
      case 'hinomi': { // (the fire-watch tower: a tall frame, a ladder, its platform and hanshō bell)
        ctx.strokeStyle = dim(mat('timber')); ctx.lineWidth = 1.8; ctx.beginPath();
        for (const [u, v] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) { ctx.moveTo(...iso(x0 + u, y0 + v, 0)); ctx.lineTo(...iso(x0 + 0.5 + (u - 0.5) * 0.6, y0 + 0.5 + (v - 0.5) * 0.6, 110)); }
        for (let z = 20; z < 110; z += 18) { ctx.moveTo(...iso(x0 + 0.27, y0 + 0.75, z)); ctx.lineTo(...iso(x0 + 0.73, y0 + 0.75, z)); }
        ctx.stroke();
        box(ctx, x0 + 0.3, y0 + 0.3, 0.4, 0.4, 2, faceCols(dim(mat('timber'))), 110);
        roof(ctx, [x0 + 0.3, y0 + 0.3, x0 + 0.7, y0 + 0.7], 120, 7, 0.08, 'board');
        const [bx, by] = iso(x0 + 0.5, y0 + 0.5, 116); ellipse(ctx, bx, by, 2.4, 3, dim('#8a6a3a'));
        return hit(at, n, 132);
      }
      case 'drumtower': { // (an open frame with a ladder and a war drum, no walls or tiered roofs)
        ctx.strokeStyle = dim(mat('timber')); ctx.lineWidth = 2; ctx.beginPath();
        for (const [u, v] of [[0.2, 0.2], [0.8, 0.2], [0.2, 0.8], [0.8, 0.8]]) { ctx.moveTo(...iso(x0 + u, y0 + v, 0)); ctx.lineTo(...iso(x0 + u, y0 + v, 60)); }
        for (let z = 10; z < 60; z += 10) { ctx.moveTo(...iso(x0 + 0.3, y0 + 0.8, z)); ctx.lineTo(...iso(x0 + 0.7, y0 + 0.8, z)); }
        ctx.stroke();
        box(ctx, x0 + 0.15, y0 + 0.15, 0.7, 0.7, 2, faceCols(dim(mat('board'))), 60);
        const [dx, dy] = iso(x0 + 0.5, y0 + 0.5, 68); ellipse(ctx, dx, dy, 7, 5, dim('#8a3a2a')); ellipse(ctx, dx - 2, dy, 4, 4, dim('#d8c4a0'));
        return hit(at, n, 80);
      }
      case 'noh': { // (a Noh stage: its roof on four posts, the bridgeway, a masked actor dancing while agents work, still while none do; Edo's
        //   in pale hinoki under a tiled roof, white gravel before it)
        const deck = edo ? '#dcc092' : '#c9a070';
        if (edo) poly(ctx, [iso(x0 + 0.05, y0 + 1.55), iso(x0 + 1.95, y0 + 1.55), iso(x0 + 1.95, y0 + 1.95), iso(x0 + 0.05, y0 + 1.95)], dim('#e8e4da'));
        box(ctx, x0 + 0.2, y0 + 0.2, 1.3, 1.3, 4, faceCols(dim(deck)));
        ctx.strokeStyle = dim(mat('timber')); ctx.lineWidth = 2; ctx.beginPath();
        for (const [u, v] of [[0.25, 0.25], [1.45, 0.25], [0.25, 1.45], [1.45, 1.45]]) { ctx.moveTo(...iso(x0 + u, y0 + v, 4)); ctx.lineTo(...iso(x0 + u, y0 + v, 30)); }
        ctx.stroke();
        roof(ctx, [x0 + 0.15, y0 + 0.15, x0 + 1.55, y0 + 1.55], 30, 14, 0.18, edo ? 'tile' : 'board');
        box(ctx, x0 + 1.5, y0 + 0.6, 0.45, 0.25, 4, faceCols(dim(deck)));
        const [ax, ay] = iso(x0 + 0.85, y0 + 0.85, 4);
        const dancing = gasLevel(id || 'ghost', t) > DANCES; // (the actor dances while agents work; with none, stands still)
        figure(ctx, ax, ay, { who: 'noh', kit: { top: '#d9b43c' }, height: 12, pose: dancing ? 'walk' : 'stand', phase: dancing ? t * 2 : 0, renderer: 'flat' });
        return hit(at, n, 52);
      }
      case 'toiyaba': case 'inn': { // (the post-station office, or the inn: the kago stops here; its tag board of the running agents)
        walls(ctx, x0 + 0.1, y0 + 0.1, 1.8, 1.3, 0, 18, edo ? 'plaster' : 'timber', { n: 4, post: 'darkwood' });
        lattice(ctx, y0 + 1.4, x0 + 0.2, x0 + 1.2, 2, 13, night());
        roof(ctx, [x0 + 0.1, y0 + 0.1, x0 + 1.9, y0 + 1.4], 18, 11, 0.15, edo ? 'tile' : 'stoneBoard');
        const [bx, by] = iso(x0 + 1.45, y0 + 1.6, 4);
        box(ctx, x0 + 1.3, y0 + 1.5, 0.5, 0.06, 18, faceCols(dim(mat('darkwood'))));
        drawBoard(ctx, bx - 14, by - 26, 26, 20, 0.5);
        if (night()) { const [lx, ly] = iso(x0 + 0.4, y0 + 1.5, 16); chochin(ctx, lx, ly, { col: mat('lanternRed'), on: true, k: 0.6 }); }
        return hit(at, n, 46);
      }
      case 'sumo': { // (the ring: roofed in a ring of stands (Edo), or open on earth banks (Sengoku); the crowd cheers when one finishes)
        const [cx, cy] = iso(gx, gy);
        ellipse(ctx, cx, cy, 70, 36, dim(edo ? mat('timber') : '#8a7a52'));
        ellipse(ctx, cx, cy, 44, 22, dim('#c9b48a'));
        ctx.strokeStyle = dim('#6a5a3a'); ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(cx, cy, 20, 10, 0, 0, Math.PI * 2); ctx.stroke();
        const cheer = cheering();
        for (let i = 0; i < 40; i++) { // (the crowd round it)
          const a = (i / 40) * Math.PI * 2;
          const up = cheer ? Math.abs(Math.sin(t * 9 + i)) * 3 * cheer.k : 0;
          ellipse(ctx, cx + Math.cos(a) * 58, cy + Math.sin(a) * 29 - 4 - up, 1.8, 2.4, dim(['#2e4a7a', '#7a5a3a', '#a8332a', '#4a4a4c'][i % 4]));
        }
        for (const dx of [-6, 6]) { const [fx, fy] = [cx + dx, cy + 2]; figure(ctx, fx, fy, { who: `rikishi${dx}`, kit: { top: '#e2b58e' }, height: 12, pose: 'stand', facing: dx < 0 ? 0 : Math.PI, renderer: 'flat' }); }
        if (edo) { // (its roof, hung over the ring on four posts)
          ctx.strokeStyle = dim(mat('timber')); ctx.lineWidth = 2; ctx.beginPath();
          for (const [u, v] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) { ctx.moveTo(...iso(gx + u, gy + v, 0)); ctx.lineTo(...iso(gx + u, gy + v, 34)); }
          ctx.stroke();
          roof(ctx, [gx - 0.6, gy - 0.6, gx + 0.6, gy + 0.6], 34, 12, 0.12, 'board');
        }
        return hit(at, n, 70);
      }
      case 'buckets': { // (fire buckets stacked on a stand, in the colour it's turned to)
        const col = TURNS.edo.buckets[(side ?? 0) % 4];
        box(ctx, x0 + 0.25, y0 + 0.25, 0.5, 0.5, 10, faceCols(dim(mat('timber'))));
        const [px, py] = iso(x0 + 0.5, y0 + 0.5, 10);
        for (const [dx, dy] of [[-4, 0], [0, 0], [4, 0], [-2, -4], [2, -4], [0, -8]]) { ctx.fillStyle = dim(col); ctx.fillRect(px + dx - 2, py + dy - 4, 4, 4); }
        return hit(at, n, 26);
      }
      case 'poles': { // (dyer's drying poles, the cloth in the colour it's turned to)
        const col = TURNS.sengoku.poles[(side ?? 0) % 4];
        for (const u of [0.2, 0.8]) { const [px, py] = iso(x0 + u, y0 + 0.5, 0); ctx.fillStyle = dim(mat('bamboo')); ctx.fillRect(px - 0.7, py - 34, 1.4, 34); }
        const [a, b] = [iso(x0 + 0.2, y0 + 0.5, 32), iso(x0 + 0.8, y0 + 0.5, 32)];
        poly(ctx, [a, b, [b[0], b[1] + 24 + Math.sin(t) * 2], [a[0], a[1] + 24]], dim(col));
        return hit(at, n, 40);
      }
      case 'ricestore': { // (an open-fronted store, its bales piled higher with each agent at work)
        walls(ctx, x0 + 0.1, y0 + 0.1, 1.8, 0.4, 0, 18, edo ? 'plaster' : 'board', { posts: false });
        walls(ctx, x0 + 0.1, y0 + 0.1, 0.4, 1.8, 0, 18, edo ? 'plaster' : 'board', { posts: false });
        const lv = gasLevel(id || 'ghost', t);
        const rows = 1 + Math.round(lv * 4);
        for (let r = 0; r < rows; r++) for (let i = 0; i < 4 - (r >> 1); i++) box(ctx, x0 + 0.6 + i * 0.3, y0 + 0.6 + (r % 2) * 0.15, 0.26, 0.4, 4, faceCols(dim('#d8c48a')), r * 4);
        roof(ctx, [x0 + 0.1, y0 + 0.1, x0 + 1.9, y0 + 1.9], 18, 9, 0.12, edo ? 'tile' : 'stoneBoard');
        return hit(at, n, 40);
      }
      case 'carters': case 'forwarders': { // (a yard in its fence: carts (Edo) or ponies (Sengoku) call to load)
        ctx.strokeStyle = dim(mat('timber')); ctx.lineWidth = 1.2; ctx.beginPath();
        for (let u = 0; u <= 2; u += 0.25) { ctx.moveTo(...iso(x0 + u, y0, 0)); ctx.lineTo(...iso(x0 + u, y0, 8)); ctx.moveTo(...iso(x0, y0 + u, 0)); ctx.lineTo(...iso(x0, y0 + u, 8)); }
        ctx.stroke();
        stall(ctx, x0 + 0.1, y0 + 0.1, 1.0, 0.6, 12, edo ? 'board' : 'thatch');
        for (const [u, v] of [[1.3, 0.6], [1.5, 1.3]]) box(ctx, x0 + u, y0 + v, 0.26, 0.26, 4, faceCols(dim('#d8c48a')));
        return hit(at, n, 30);
      }
      case 'raising': case 'stonewall': { // (Edo: a frame in scaffolding, men hauling beams; Sengoku: a gang sledging a great stone to a half-built wall)
        const busy = gasLevel(id || 'ghost', t) > 0.15;
        if (edo) { frame(ctx, [x0 + 0.3, y0 + 0.3, x0 + 1.5, y0 + 1.3], 0, 30, 0.6 + 0.4 * Math.min(1, gasLevel(id || 'ghost', t))); scaffold(ctx, [x0 + 0.3, y0 + 0.3, x0 + 1.5, y0 + 1.3], 0, 22, t, seed); }
        else { stoneBase(ctx, [x0 + 0.1, y0 + 0.1, x0 + 1.4, y0 + 0.8], 0, 12, 'rough', 0.15); const [sx, sy] = iso(x0 + 1.3 + (busy ? (t * 0.05) % 0.3 : 0), y0 + 1.4); ellipse(ctx, sx, sy - 6, 10, 7, dim(mat('roughStone'))); }
        people(ctx, [x0 + 1.3, y0 + 1.3], busy ? 3 : 1, era, seed, 'walk');
        return hit(at, n, 50);
      }
      case 'wellhead': { // (a boxed well-head where the wooden mains meet)
        box(ctx, x0 + 0.3, y0 + 0.3, 0.4, 0.4, 7, faceCols(dim(mat('timber'))));
        poly(ctx, [iso(x0 + 0.25, y0 + 0.25, 8), iso(x0 + 0.75, y0 + 0.25, 8), iso(x0 + 0.75, y0 + 0.75, 8), iso(x0 + 0.25, y0 + 0.75, 8)], dim(mat('darkwood')));
        return hit(at, n, 16);
      }
      case 'wellsweep': { // (a hanetsurube: its long pole dipping while agents work)
        const dip = Math.sin(t * 1.4) * 8 * Math.min(1, gasLevel(id || 'ghost', t) * 2);
        const [px, py] = iso(x0 + 0.5, y0 + 0.5, 0);
        ctx.fillStyle = dim(mat('timber')); ctx.fillRect(px - 1, py - 24, 2, 24);
        ctx.strokeStyle = dim(mat('bamboo')); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(px - 18, py - 30 - dip); ctx.lineTo(px + 18, py - 18 + dip); ctx.stroke();
        ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(px + 18, py - 18 + dip); ctx.lineTo(px + 18, py - 4 + dip); ctx.stroke();
        box(ctx, x0 + 0.75, y0 + 0.6, 0.2, 0.2, 5, faceCols(dim(mat('cutStone'))));
        return hit(at, n, 40);
      }
      case 'chamber': { // (a mizu-masu: a boxed cistern where the mains branch)
        box(ctx, x0 + 0.3, y0 + 0.3, 1.4, 1.4, 10, faceCols(dim(mat('timber'))));
        poly(ctx, [iso(x0 + 0.4, y0 + 0.4, 10), iso(x0 + 1.6, y0 + 0.4, 10), iso(x0 + 1.6, y0 + 1.6, 10), iso(x0 + 0.4, y0 + 1.6, 10)], dim('#3e9fa8'));
        roof(ctx, [x0 + 0.3, y0 + 0.3, x0 + 1.7, y0 + 1.7], 16, 6, 0.1, 'board');
        return hit(at, n, 30);
      }
      case 'watergate': { // (the Tamagawa water gate: a stone sluice and weir, its spray rising with more agents at work)
        stoneBase(ctx, [x0 + 0.1, y0 + 0.2, x0 + 2.9, y0 + 1.0], 0, 16, 'cut', 0.1);
        poly(ctx, [iso(x0 + 0.1, y0 + 1.1), iso(x0 + 2.9, y0 + 1.1), iso(x0 + 2.9, y0 + 2.9), iso(x0 + 0.1, y0 + 2.9)], dim('#3e9fa8'));
        for (const u of [0.7, 1.5, 2.3]) box(ctx, x0 + u, y0 + 0.9, 0.3, 0.3, 22, faceCols(dim(mat('timber'))));
        const lv = gasLevel(id || 'ghost', t);
        for (let i = 0; i < 10; i++) { const [px, py] = iso(x0 + 0.3 + i * 0.25, y0 + 1.3, 2); ellipse(ctx, px, py - lv * 8 - Math.abs(Math.sin(t * 3 + i)) * 4 * lv, 3, 2, 'rgba(240,248,250,0.7)'); }
        return hit(at, n, 40);
      }
      default: return null; // (City's look, for one it doesn't draw)
    }
  };
  if (edo) art.cables = mains; // (Edo's supply network: wooden mains along the ground, not cables)
  return art;
}

/** Edo's mains: covered wooden troughs along the ground from each well-head to the next, each its own piece at its depth. */
function mains() {
  const net = grid();
  const out = [];
  for (const [i, j] of net.links) {
    const [a, b] = [net.nodes[i].c, net.nodes[j].c];
    out.push({ d: Math.min(a[0] + a[1], b[0] + b[1]) + 0.2, draw: (ctx) => {
      const [ux, uy] = [b[0] - a[0], b[1] - a[1]];
      const L = Math.hypot(ux, uy) || 1;
      const [nx, ny] = [(-uy / L) * 0.08, (ux / L) * 0.08];
      poly(ctx, [iso(a[0] + nx, a[1] + ny, 3), iso(b[0] + nx, b[1] + ny, 3), iso(b[0] - nx, b[1] - ny, 3), iso(a[0] - nx, a[1] - ny, 3)], dim(mat('timber')));
      ctx.strokeStyle = dim(mat('darkwood')); ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.moveTo(...iso(a[0] - nx, a[1] - ny, 3)); ctx.lineTo(...iso(b[0] - nx, b[1] - ny, 3)); ctx.stroke();
      return null;
    } });
  }
  return out;
}

/** A well and its bucket at a fed ward's door (Edo's aqueduct reaches it), at map point (gx, gy). */
function well(ctx, gx, gy) {
  box(ctx, gx - 0.15, gy - 0.15, 0.3, 0.3, 5, faceCols(dim(mat('timber'))));
  poly(ctx, [iso(gx - 0.12, gy - 0.12, 5), iso(gx + 0.12, gy - 0.12, 5), iso(gx + 0.12, gy + 0.12, 5), iso(gx - 0.12, gy + 0.12, 5)], dim('#3e7f88'));
  ctx.strokeStyle = dim(mat('darkwood')); ctx.lineWidth = 1; ctx.beginPath();
  for (const u of [-0.15, 0.15]) { ctx.moveTo(...iso(gx + u, gy, 5)); ctx.lineTo(...iso(gx + u, gy, 16)); }
  ctx.moveTo(...iso(gx - 0.18, gy, 16)); ctx.lineTo(...iso(gx + 0.18, gy, 16)); ctx.stroke();
  const [bx, by] = iso(gx + 0.25, gy + 0.15, 2); ctx.fillStyle = dim('#8b5a2b'); ctx.fillRect(bx - 2, by - 3, 4, 3);
}

export { well, PIECES, ROWS, tablesOf, ownKinds, catalogOf, artOf };
