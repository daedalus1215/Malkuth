// Japan's Build menu (docs/specs/japan-theme.md §5.5): each era's pieces, each a City piece in another look and name.
// Prices are City's; each keeps its City piece's size, facing (R turns it), stops and behaviour: only its look and its
// name change. A piece is kept as the kind it was built as, with its sheet ('japan.edo:soba'); in another sheet it's
// that sheet's counterpart, or kept, not drawn. Rows: Edo Buildings · Trades · Aqueduct; Sengoku Buildings · Trades.
// Names: the Japanese with its gloss leading where English has no plain word (Words: English, the English only).
import { iso, hash, ellipse, poly, glow, alpha, faceCols, quadOnY, quadOnX } from '../../draw.js';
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

/** Legacy Edo/Sengoku keep their 'japan.*' sheet ids; new Asia eras use 'asia.*' (eras.md §3.1). */
const sheetIdOf = (era) => (era === 'edo' || era === 'sengoku' ? `japan.${era}` : `asia.${era}`);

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
    gyunabe: { own: { price: 110, size: 2, turns: true }, guest: 'meiji', title: 'Chaya · garden teahouse', plain: 'Garden teahouse' },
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
  meiji: {
    omnibusstand: { city: 'busstop', title: 'Noriai-basha · omnibus stand', plain: 'Omnibus stand', row: 'Buildings' },
    kiosk: { city: 'shop', title: 'Tobacco and newspaper kiosk', row: 'Buildings' },
    coffeehouse: { city: 'cafe', title: 'Kahiichakan · coffee house', plain: 'Coffee house', row: 'Buildings' },
    flowergarden: { city: 'pocket', title: 'Flower-bed garden', row: 'Buildings' },
    cranefountain: { city: 'fountain', title: 'Crane fountain', row: 'Buildings' },
    ironbridge: { city: 'bridge', title: 'Iron footbridge', row: 'Buildings' },
    gyunabe: { own: { price: 110, size: 2, turns: true }, title: 'Gyūnabe-ya · beef-hotpot restaurant', plain: 'Beef-hotpot restaurant', row: 'Buildings' },
    firewatch: { city: 'mast', title: 'Hanshō · iron fire-watch tower', plain: 'Iron fire-watch tower', row: 'Buildings' },
    railstation: { city: 'station', title: 'Giyōfū · railway station', plain: 'Railway station', row: 'Buildings' },
    kokugikan: { city: 'stadium', title: 'Kokugikan · sumo hall', plain: 'Domed sumo hall', row: 'Buildings' },
    dyeworks: { city: 'watertower', title: 'Aniline dye works', row: 'Trades' },
    bricklayers: { city: 'site', title: "Bricklayers' site", row: 'Trades' },
    gasholder: { city: 'gasholder', title: 'Gasholder', row: 'Trades' },
    goodsyard: { city: 'yard', title: 'Goods yard', row: 'Trades' },
    narrowgauge: {
      city: 'track', title: 'Narrow-gauge line', row: 'Railway',
      tip: ' a square · drag to lay a 3′6″ line · a tank-engine train runs on one of six squares or more',
      how: 'Drag across the lawns to lay narrow-gauge track · straight over a street for a level crossing with a keeper\'s hut · a line of six or more gets a tank-engine train · Ctrl-drag to take some up · Esc to stop',
    },
    electricpole: { city: 'pylon', title: 'Electric pole', row: 'Electric' },
    arclamp: { city: 'turbine', title: 'Arc lamp tower', row: 'Electric' },
    transformer: { city: 'substation', title: 'Brick transformer house', row: 'Electric' },
    coalplant: { city: 'nuclear', title: 'Coal power station', row: 'Electric' },
    bathhouse: { own: { price: 110, size: 2, turns: true }, guest: 'edo', title: 'Sentō · brick-chimney bathhouse', plain: 'Public bathhouse' },
    noh: { own: { price: 130, size: 2, turns: true }, guest: 'sengoku', title: 'Noh stage' },
  },
};
// a piece turned for its colour: the colours its four sides give (the ward's band), the same place as City's water tower's
const TURNS = {
  edo: { buckets: ['#a8332a', '#2e4a7a', '#6f9a3a', '#d6b43c'] },
  sengoku: { poles: ['#c8422c', '#2e4a7a', '#3f7a4a', '#d9b43c'] },
  meiji: { dyeworks: ['#d12c38', '#9b3b8c', '#1d4e89', '#1e8c5a'] },
};
const ROWS = {
  edo: ['Buildings', 'Trades', 'Aqueduct'],
  sengoku: ['Buildings', 'Trades'],
  meiji: ['Buildings', 'Trades', 'Railway', 'Electric'],
};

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
    if (P.guest) (direct[sheetIdOf(P.guest)] ||= {})[own] = own;
  }
  if (era === 'edo' || era === 'meiji') (direct['city.roman'] ||= {})['thermae'] = 'bathhouse'; // (a bath stays a bath across City/Asia)
  return { kinds, counterparts, direct, turnColours: TURNS[era] };
}
/** The gasholder's level (industry.js: 0.08 with nobody at work, toward 1 the more there are) as a bathhouse's steam, 0 to 1. */
const steamOf = (lv) => Math.max(0, Math.min(1, (lv - 0.1) / 0.8));
/** The level past which the Noh stage's actor dances: one agent at work and a little settling in (the site's is the same). */
const DANCES = 0.15;
/** The era's own pieces (no City piece), as City's build rules take them (addKinds): 'japan.edo:bathhouse' / 'asia.meiji:gyunabe' -> its rules. */
const ownKinds = (era) => Object.fromEntries(Object.entries(PIECES[era]).filter(([, P]) => P.own).map(([k, P]) => [`${sheetIdOf(era)}:${k}`, { title: P.title, ...P.own, tall: 40 }]));

/** The era's Build menu, from City's (its entries as City has them: afford and all): its pieces, named, in its rows, cheapest first. */
function catalogOf(era, cityCatalog, english, have) {
  const byCity = new Map(cityCatalog().map((c) => [c.kind, c]));
  const sheetId = sheetIdOf(era);
  const out = [];
  for (const [own, P] of Object.entries(PIECES[era])) {
    if (P.guest) continue; // (the other era's: shown, never built here)
    const c = P.city ? byCity.get(P.city) : null;
    if (P.city && !c) continue;
    const price = c ? c.price : P.own.price;
    const title = english && P.plain ? P.plain : P.title;
    out.push({
      ...(c || { ride: false, laid: false }),
      kind: `${sheetId}:${own}`,
      title,
      price,
      afford: c ? c.afford : price <= have,
      group: P.row === 'Buildings' ? null : P.row,
      ...(P.tip ? { tip: P.tip } : {}),
      ...(P.how ? { how: P.how } : {}),
    });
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
  const meiji = era === 'meiji';
  const art = (ctx, kind, at, t, { id = '', n = 1, side = 0, floor: withFloor = true, part } = {}) => {
    const own = kind.split(':')[1];
    if (own === 'taikobashi' || own === 'plankbridge' || own === 'ironbridge') return footbridge(ctx, era, at, side, part); // (over the river only: a square at a time)
    const [gx, gy] = mid(at, n);
    const [x0, y0] = at;
    const seed = hash(String(id)) % 97;
    if (withFloor) floor(ctx, at, n);
    if (meiji) {
      const win = night() ? mat('shoji') : dim(mat('glass'));
      switch (own) {
        case 'omnibusstand': { // (M25a: bench under a corrugated tin-roofed shelter with a timetable board)
          box(ctx, x0 + 0.2, y0 + 0.68, 0.56, 0.14, 3.2, faceCols(dim(mat('timber'))));
          ctx.strokeStyle = dim(mat('iron')); ctx.lineWidth = 1.4; ctx.beginPath();
          for (const [u, v] of [[0.16, 0.22], [0.8, 0.22], [0.16, 0.78], [0.8, 0.78]]) {
            ctx.moveTo(...iso(x0 + u, y0 + v, 0)); ctx.lineTo(...iso(x0 + u, y0 + v, 14));
          }
          ctx.stroke();
          poly(ctx, [iso(x0 + 0.12, y0 + 0.18, 15.5), iso(x0 + 0.84, y0 + 0.18, 15.5), iso(x0 + 0.84, y0 + 0.82, 13.5), iso(x0 + 0.12, y0 + 0.82, 13.5)], dim('#68727c'));
          // timetable post by the kerb
          box(ctx, x0 + 0.86, y0 + 0.72, 0.05, 0.05, 16, faceCols(dim(mat('iron'))));
          box(ctx, x0 + 0.82, y0 + 0.7, 0.13, 0.09, 5, faceCols(dim('#f4efe2')), 11);
          return hit(at, n, 30);
        }
        case 'kiosk': { // (M25b: tobacco and newspaper kiosk with red metal cap, racks of papers & gas lamp)
          walls(ctx, x0 + 0.18, y0 + 0.2, 0.64, 0.6, 0, 14, 'brick', { posts: false });
          quadOnY(ctx, y0 + 0.805, x0 + 0.26, x0 + 0.74, 4.5, 11.5, night() ? '#ffe6a3' : dim('#f4efe2'));
          // newspaper racks out front + red kiosk roof
          for (const u of [0.28, 0.56]) box(ctx, x0 + u, y0 + 0.82, 0.18, 0.05, 5, faceCols(dim('#efeae0')), 0);
          roof(ctx, [x0 + 0.15, y0 + 0.17, x0 + 0.85, y0 + 0.83], 14, 6.5, 0.08, 'vermilion');
          if (night()) glow(ctx, ...iso(x0 + 0.5, y0 + 0.84, 9), 16, alpha(mat('lampLight'), 0.45 * darkness()));
          return hit(at, n, 34);
        }
        case 'coffeehouse': { // (M25c: Kahiichakan coffee house, Tokyo 1888 — two-storey Western café, figures per agent at work)
          walls(ctx, x0 + 0.1, y0 + 0.1, 0.8, 0.56, 0, 18, 'stucco', { posts: false });
          box(ctx, x0 + 0.08, y0 + 0.08, 0.84, 0.6, 1.3, faceCols(dim(mat('mortar'))), 10);
          quadOnY(ctx, y0 + 0.665, x0 + 0.2, x0 + 0.78, 2, 8.8, win);
          quadOnY(ctx, y0 + 0.665, x0 + 0.24, x0 + 0.74, 12, 16.5, win);
          roof(ctx, [x0 + 0.1, y0 + 0.1, x0 + 0.9, y0 + 0.66], 18, 6, 0.09, 'copper');
          // striped blue-and-white awning & outdoor marble-topped coffee table
          for (let i = 0; i < 4; i++) {
            const a = x0 + 0.14 + i * 0.18, b = a + 0.18;
            poly(ctx, [iso(a, y0 + 0.67, 10), iso(b, y0 + 0.67, 10), iso(b, y0 + 0.82, 7.6), iso(a, y0 + 0.82, 7.6)], dim(i % 2 ? '#f4f0e4' : '#1d4e89'));
          }
          const [tx, ty] = iso(gx, y0 + 0.84, 4);
          ellipse(ctx, tx, ty, 4.5, 2.2, dim('#f4f1ea'));
          const k = Math.min(4, regulars(id, Date.now()).length);
          people(ctx, [gx, gy + 0.22], k, 'meiji', seed);
          return hit(at, n, 30);
        }
        case 'flowergarden': { // (M25d: geometric Western flower-bed garden with cast-iron bench and willow)
          poly(ctx, [iso(x0 + 0.08, y0 + 0.08), iso(x0 + 1.92, y0 + 0.08), iso(x0 + 1.92, y0 + 1.92), iso(x0 + 0.08, y0 + 1.92)], dim('#68a056'));
          poly(ctx, [iso(x0 + 0.86, y0 + 0.08), iso(x0 + 1.14, y0 + 0.08), iso(x0 + 1.14, y0 + 1.92), iso(x0 + 0.86, y0 + 1.92)], dim('#dcd4c2'));
          poly(ctx, [iso(x0 + 0.08, y0 + 0.86), iso(x0 + 1.92, y0 + 0.86), iso(x0 + 1.92, y0 + 1.14), iso(x0 + 0.08, y0 + 1.14)], dim('#dcd4c2'));
          const blooms = ['#d12c38', '#e6b800', '#f4f1ea', '#9b3b8c'];
          for (const [i, [u, v]] of [[0.46, 0.46], [1.54, 0.46], [0.46, 1.54], [1.54, 1.54]].entries()) {
            const [bx, by] = iso(x0 + u, y0 + v);
            ellipse(ctx, bx, by, 7, 3.8, dim('#4c7d3e'));
            for (const [dx, dy] of [[-3, -1], [0, 1], [3, -0.5]]) ellipse(ctx, bx + dx, by + dy, 1.6, 1.2, dim(blooms[(i + dx + 3) % 4]));
          }
          // cast-iron bench
          box(ctx, x0 + 0.35, y0 + 1.16, 0.45, 0.12, 3.2, faceCols(dim(mat('iron'))));
          return hit(at, n, 36);
        }
        case 'cranefountain': { // (M25e: bronze crane fountain, Hibiya Park 1905 — spouting water skyward from rockwork)
          const [cx, cy] = iso(gx, gy);
          ellipse(ctx, cx, cy, 34, 18, dim(mat('cutStone')));
          ellipse(ctx, cx, cy - 2, 29, 15, dim(night() ? '#2f5d80' : '#4d8cb5'));
          // rockwork pedestal & bronze crane with outstretched wings, neck raised skyward
          ellipse(ctx, cx, cy - 4, 8, 5, dim(mat('roughStone')));
          ellipse(ctx, cx, cy - 9, 4.5, 2.8, dim('#4e6b58')); // verdigris-bronze crane body
          poly(ctx, [[cx - 8, cy - 11], [cx, cy - 8], [cx + 8, cy - 11], [cx, cy - 10]], dim('#587864')); // wings
          ctx.strokeStyle = dim('#4e6b58'); ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(cx, cy - 10); ctx.lineTo(cx, cy - 17); ctx.stroke(); // vertical beak
          // water jet spouting straight up from the crane's beak and falling in droplets
          const h = 16 + Math.sin(t * 3.4) * 2.5;
          ctx.strokeStyle = night() ? 'rgba(200,232,255,0.72)' : 'rgba(238,250,255,0.88)';
          ctx.lineWidth = 1.3;
          for (const k of [-0.8, -0.35, 0.35, 0.8]) {
            ctx.beginPath();
            ctx.moveTo(cx, cy - 17);
            ctx.quadraticCurveTo(cx + k * 8, cy - 17 - h, cx + k * 17, cy - 3);
            ctx.stroke();
          }
          return hit(at, n, 40);
        }
        case 'gyunabe': { // (M27: Meiji's own piece — Gyūnabe-ya beef-hotpot restaurant, 2×2, steaming while agents work)
          walls(ctx, x0 + 0.12, y0 + 0.14, 1.76, 1.48, 0, 13, 'brick', { posts: false });
          walls(ctx, x0 + 0.16, y0 + 0.18, 1.68, 1.36, 13, 11, 'timber', { n: 5, post: 'darkwood' });
          for (let i = 0; i < 4; i++) lattice(ctx, y0 + 1.54, x0 + 0.24 + i * 0.4, x0 + 0.5 + i * 0.4, 14.5, 22, true);
          noren(ctx, y0 + 1.62, x0 + 0.65, x0 + 1.35, 11, 5.5, '#a82828');
          roof(ctx, [x0 + 0.1, y0 + 0.12, x0 + 1.9, y0 + 1.66], 13, 2.5, 0.1, 'tile');
          roof(ctx, [x0 + 0.16, y0 + 0.18, x0 + 1.84, y0 + 1.54], 24, 9, 0.14, 'tile');
          // red gyūnabe banner & kitchen flue steaming while agents work
          nobori(ctx, x0 + 1.82, y0 + 1.75, 36, '#d12c38', t, seed);
          box(ctx, x0 + 0.24, y0 + 0.22, 0.2, 0.2, 37, faceCols(dim(mat('brick'))));
          const steam = steamOf(gasLevel(id || 'ghost', t));
          const [sx, sy] = iso(x0 + 0.34, y0 + 0.32, 38);
          if (steam > 0) {
            for (let i = 0; i < 4; i++) {
              const r = (t * 0.45 + i / 4) % 1;
              ellipse(ctx, sx + r * 8, sy - r * (12 + 18 * steam), (3 + r * 5) * (0.6 + 0.6 * steam), (2 + r * 3) * (0.6 + 0.6 * steam), `rgba(244,242,236,${0.58 * steam * (1 - r)})`);
            }
          }
          return hit(at, n, 56);
        }
        case 'firewatch': { // (M25g: tall riveted iron lattice fire-watch tower with hexagonal platform & hanshō bell)
          ctx.strokeStyle = dim(mat('iron'));
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          for (const [u, v] of [[0.22, 0.22], [0.78, 0.22], [0.22, 0.78], [0.78, 0.78]]) {
            ctx.moveTo(...iso(x0 + u, y0 + v, 0));
            ctx.lineTo(...iso(x0 + 0.5 + (u - 0.5) * 0.45, y0 + 0.5 + (v - 0.5) * 0.45, 112));
          }
          ctx.stroke();
          ctx.lineWidth = 0.85;
          ctx.beginPath();
          for (let z = 0; z < 104; z += 16) {
            const k0 = 1 - (z / 112) * 0.55, k1 = 1 - ((z + 16) / 112) * 0.55;
            const p = (u, v, k) => iso(x0 + 0.5 + (u - 0.5) * k, y0 + 0.5 + (v - 0.5) * k, k === k0 ? z : z + 16);
            ctx.moveTo(...p(0.22, 0.78, k0)); ctx.lineTo(...p(0.78, 0.78, k1));
            ctx.moveTo(...p(0.78, 0.78, k0)); ctx.lineTo(...p(0.22, 0.78, k1));
            ctx.moveTo(...p(0.78, 0.22, k0)); ctx.lineTo(...p(0.78, 0.78, k1));
          }
          ctx.stroke();
          box(ctx, x0 + 0.3, y0 + 0.3, 0.4, 0.4, 2.2, faceCols(dim(mat('iron'))), 112);
          const [px, py] = iso(x0 + 0.5, y0 + 0.5, 122);
          poly(ctx, [[px - 9, py + 1], [px, py - 6], [px + 9, py + 1]], dim(mat('copper')));
          const [bx, by] = iso(x0 + 0.5, y0 + 0.5, 117.5);
          ellipse(ctx, bx, by, 2.4, 3, dim(mat('brass')));
          return hit(at, n, 134);
        }
        case 'railstation': { // (M25h: Shimbashi-1872 giyōfū stone-and-stucco railway station; omnibus stop + agent board)
          walls(ctx, x0 + 0.1, y0 + 0.12, 1.8, 1.24, 0, 20, 'stucco', { posts: false });
          box(ctx, x0 + 0.08, y0 + 0.1, 1.84, 1.28, 1.4, faceCols(dim(mat('mortar'))), 20);
          // arched windows & central station portico with clock gable
          for (const u of [0.22, 0.54, 1.24, 1.56]) quadOnY(ctx, y0 + 1.365, x0 + u, x0 + u + 0.2, 3.5, 14.5, win);
          quadOnY(ctx, y0 + 1.365, x0 + 0.86, x0 + 1.14, 0, 13, dim(mat('darkwood')));
          roof(ctx, [x0 + 0.1, y0 + 0.12, x0 + 1.9, y0 + 1.36], 21.4, 8, 0.12, 'tile');
          box(ctx, x0 + 0.8, y0 + 1.05, 0.4, 0.34, 8, faceCols(dim(mat('stucco'))), 21.4);
          const [cx, cy] = iso(x0 + 1, y0 + 1.4, 25.5);
          ellipse(ctx, cx, cy, 3.4, 3.4, dim(mat('brass')));
          ellipse(ctx, cx, cy, 2.4, 2.4, night() ? '#fff6d6' : dim('#f7f3e6'));
          // departure board of running agents out front
          const [bx, by] = iso(x0 + 1.48, y0 + 1.62, 4);
          box(ctx, x0 + 1.32, y0 + 1.52, 0.52, 0.06, 18, faceCols(dim(mat('iron'))));
          drawBoard(ctx, bx - 14, by - 26, 26, 20, 0.5);
          return hit(at, n, 48);
        }
        case 'kokugikan': { // (M25i: Ryōgoku Kokugikan, 1909 — circular red-brick amphitheatre with ribbed iron-and-glass dome)
          const [cx, cy] = iso(gx, gy);
          // red-brick drum wall with white stone belt courses
          ellipse(ctx, cx, cy, 68, 35, dim(mat('brickDark')));
          ctx.fillStyle = dim(mat('brick'));
          ctx.fillRect(cx - 68, cy - 22, 136, 22);
          ellipse(ctx, cx, cy - 22, 68, 35, dim(mat('mortar')));
          // great umbrella-ribbed iron-and-glass dome (1909 Kokugikan's signature silhouette)
          const domeCol = night() ? dim('#5a6e7c') : dim('#6d8392');
          ellipse(ctx, cx, cy - 24, 64, 32, domeCol);
          poly(ctx, [[cx - 63, cy - 24], [cx - 42, cy - 46], [cx, cy - 54], [cx + 42, cy - 46], [cx + 63, cy - 24]], domeCol);
          ctx.strokeStyle = dim(mat('iron'));
          ctx.lineWidth = 1;
          ctx.beginPath();
          for (const k of [-0.75, -0.45, -0.15, 0.15, 0.45, 0.75]) {
            ctx.moveTo(cx, cy - 54);
            ctx.quadraticCurveTo(cx + k * 46, cy - 42, cx + k * 63, cy - 24);
          }
          ctx.stroke();
          // lantern cupola crown at apex & cheering banners when an agent finishes
          ellipse(ctx, cx, cy - 55, 11, 5.5, night() ? '#ffe89e' : dim(mat('glass')));
          poly(ctx, [[cx - 12, cy - 56], [cx, cy - 63], [cx + 12, cy - 56]], dim(mat('copper')));
          const cheer = cheering();
          for (const [i, u] of [-1.1, -0.7, 0.7, 1.1].entries()) {
            nobori(ctx, gx + u, gy + 1.35, cheer ? 42 : 36, ['#d12c38', '#1d4e89', '#9b3b8c', '#1e8c5a'][i], t * (cheer ? 3 : 1), i);
          }
          if (cheer || night()) glow(ctx, cx, cy - 54, cheer ? 54 : 34, alpha('#ffe89e', cheer ? 0.65 * cheer.k : 0.4 * darkness()));
          return hit(at, n, 88);
        }
        case 'dyeworks': { // (M25j: aniline dye works — brick vat shed & vivid aniline-dyed cloth on poles; turns for colour)
          const col = TURNS.meiji.dyeworks[(side ?? 0) % 4];
          walls(ctx, x0 + 0.12, y0 + 0.14, 0.44, 0.42, 0, 10, 'brick', { posts: false });
          roof(ctx, [x0 + 0.12, y0 + 0.14, x0 + 0.56, y0 + 0.56], 10, 4.5, 0.06, 'tile');
          for (const u of [0.24, 0.84]) {
            const [px, py] = iso(x0 + u, y0 + 0.72, 0);
            ctx.fillStyle = dim(mat('pole')); ctx.fillRect(px - 0.8, py - 34, 1.6, 34);
          }
          const [a, b] = [iso(x0 + 0.24, y0 + 0.72, 32), iso(x0 + 0.84, y0 + 0.72, 32)];
          poly(ctx, [a, b, [b[0], b[1] + 23 + Math.sin(t * 1.4) * 2], [a[0], a[1] + 23]], dim(col));
          return hit(at, n, 40);
        }
        case 'gasholder': { // (M25k: small Yokohama-1872 gasholder — iron bell rising inside red-brick guide piers)
          const lv = gasLevel(id || 'ghost', t);
          const bellH = 8 + lv * 22;
          const [cx, cy] = iso(gx, gy, 0);
          ellipse(ctx, cx, cy, 34, 17, dim(mat('brickDark')));
          // rising dark-iron gas bell
          ctx.fillStyle = dim('#3a424c');
          ctx.fillRect(cx - 28, cy - bellH, 56, bellH);
          ellipse(ctx, cx, cy - bellH, 28, 14, dim('#525c68'));
          // six red-brick guide columns round the tank linked by iron lattice girders at top
          const piers = [];
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2;
            const [ux, uy] = [gx + Math.cos(a) * 0.78, gy + Math.sin(a) * 0.78];
            box(ctx, ux - 0.08, uy - 0.08, 0.16, 0.16, 34, faceCols(dim(mat('brick'))), 0);
            piers.push(iso(ux, uy, 34));
          }
          ctx.strokeStyle = dim(mat('iron'));
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          piers.forEach(([px, py], i) => ctx[i ? 'lineTo' : 'moveTo'](px, py));
          ctx.closePath();
          ctx.stroke();
          return hit(at, n, 52);
        }
        case 'goodsyard': { // (M25l: red-brick goods sheds with stone loading deck where horse wagons call)
          walls(ctx, x0 + 0.12, y0 + 0.12, 1.32, 0.76, 0, 15, 'brick', { posts: false });
          roof(ctx, [x0 + 0.12, y0 + 0.12, x0 + 1.44, y0 + 0.88], 15, 7, 0.1, 'tile');
          box(ctx, x0 + 0.12, y0 + 0.88, 1.32, 0.24, 3, faceCols(dim(mat('cutStone'))));
          for (const [u, v] of [[1.35, 1.2], [1.62, 0.65], [0.4, 1.32]]) {
            box(ctx, x0 + u, y0 + v, 0.26, 0.24, 4.2, faceCols(dim('#c69c68')));
          }
          return hit(at, n, 34);
        }
        case 'bricklayers': { // (M25m: bricklayers' site — rising red-brick walls in bamboo scaffolding)
          const lv = gasLevel(id || 'ghost', t);
          const busy = lv > 0.15;
          const h = Math.round(8 + 16 * Math.min(1, lv));
          walls(ctx, x0 + 0.3, y0 + 0.3, 1.2, 0.95, 0, h, 'brick', { posts: false });
          scaffold(ctx, [x0 + 0.3, y0 + 0.3, x0 + 1.5, y0 + 1.25], 0, h + 6, t, seed);
          for (const u of [0.35, 0.75]) box(ctx, x0 + u, y0 + 1.45, 0.26, 0.18, 3.2, faceCols(dim(mat('brick'))));
          people(ctx, [x0 + 1.35, y0 + 1.35], busy ? 3 : 1, 'meiji', seed, 'walk');
          return hit(at, n, 50);
        }
        case 'electricpole': { // (M25o: wooden electric pole with double cross-arms and glass insulators)
          const [px, py] = iso(x0 + 0.5, y0 + 0.5, 0);
          ctx.strokeStyle = dim(mat('pole'));
          ctx.lineWidth = 2.6;
          ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, py - 52); ctx.stroke();
          ctx.strokeStyle = dim(mat('darkwood'));
          ctx.lineWidth = 1.6;
          for (const dy of [48, 41]) {
            ctx.beginPath(); ctx.moveTo(px - 8, py - dy); ctx.lineTo(px + 8, py - dy); ctx.stroke();
            for (const dx of [-6.5, -2.2, 2.2, 6.5]) ellipse(ctx, px + dx, py - dy - 1.2, 1.2, 1.4, dim('#7ec8d9')); // turquoise glass insulators
          }
          return hit(at, n, 60);
        }
        case 'arclamp': { // (M25p: Ginza-1882 tall iron arc lamp tower — brighter with more agents at work)
          const lv = gasLevel(id || 'ghost', t);
          const [px, py] = iso(x0 + 0.5, y0 + 0.5, 0);
          ctx.strokeStyle = dim(mat('iron'));
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          for (const dx of [-4, 4]) { ctx.moveTo(px + dx, py); ctx.lineTo(px + dx * 0.25, py - 74); }
          for (let y = 14; y < 72; y += 14) { ctx.moveTo(px - 3, py - y); ctx.lineTo(px + 3, py - y); }
          ctx.stroke();
          poly(ctx, [[px - 6, py - 76], [px, py - 81], [px + 6, py - 76]], dim(mat('iron')));
          const bright = Math.max(night() ? 0.35 : 0.15, Math.min(1, lv * 1.25));
          ellipse(ctx, px, py - 74, 2.8, 3.2, lv > 0.1 || night() ? '#eef7ff' : dim(mat('glass')));
          if (lv > 0.1 || night()) glow(ctx, px, py - 74, 22 + 28 * bright, `rgba(220,240,255,${(0.28 + 0.45 * bright) * (0.45 + 0.55 * darkness())})`);
          return hit(at, n, 92);
        }
        case 'transformer': { // (M25q: red-brick transformer house with stone quoins & roof insulator gantry)
          walls(ctx, x0 + 0.25, y0 + 0.28, 1.5, 1.36, 0, 18, 'brick', { posts: false });
          box(ctx, x0 + 0.22, y0 + 0.25, 1.56, 1.42, 1.4, faceCols(dim(mat('mortar'))), 18);
          quadOnY(ctx, y0 + 1.645, x0 + 0.82, x0 + 1.18, 0, 12, dim(mat('iron')));
          for (const u of [0.42, 1.34]) quadOnY(ctx, y0 + 1.645, x0 + u, x0 + u + 0.22, 6, 14, dim(mat('iron')));
          roof(ctx, [x0 + 0.25, y0 + 0.28, x0 + 1.75, y0 + 1.64], 19.4, 7, 0.1, 'tile');
          // roof insulator bushing rack where overhead wires tie in
          const [rx, ry] = iso(x0 + 1, y0 + 1.45, 25);
          ctx.strokeStyle = dim(mat('iron')); ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.moveTo(rx - 10, ry); ctx.lineTo(rx + 10, ry); ctx.stroke();
          for (const dx of [-8, -3, 3, 8]) ellipse(ctx, rx + dx, ry - 1.5, 1.3, 1.6, dim('#7ec8d9'));
          return hit(at, n, 38);
        }
        case 'coalplant': { // (M25r: Asakusa-1895 brick coal power station — twin tall brick chimneys smoking with agents at work)
          walls(ctx, x0 + 0.18, y0 + 0.35, 2.35, 1.95, 0, 24, 'brick', { posts: false });
          box(ctx, x0 + 0.15, y0 + 0.32, 2.41, 2.01, 1.6, faceCols(dim(mat('mortar'))), 24);
          for (let i = 0; i < 4; i++) {
            const u = x0 + 0.36 + i * 0.54;
            quadOnY(ctx, y0 + 2.305, u, u + 0.32, 4, 19, night() ? '#ffe6a3' : dim(mat('glass')));
          }
          roof(ctx, [x0 + 0.18, y0 + 0.35, x0 + 2.53, y0 + 2.3], 25.6, 10, 0.12, 'tile');
          // coal heap in yard
          const [hx, hy] = iso(x0 + 2.68, y0 + 1.1);
          poly(ctx, [[hx - 12, hy + 2], [hx - 3, hy - 8], [hx + 5, hy - 7], [hx + 12, hy + 2]], dim('#23252a'));
          // twin tall red-brick chimneys with white stone bands, smoking harder with more agents at work
          const lv = gasLevel(id || 'ghost', t);
          for (const [k, u] of [0.68, 1.78].entries()) {
            box(ctx, x0 + u, y0 + 0.12, 0.36, 0.36, 76, faceCols(dim(mat('brick'))), 0);
            box(ctx, x0 + u - 0.03, y0 + 0.09, 0.42, 0.42, 2.4, faceCols(dim(mat('mortar'))), 74);
            const [sx, sy] = iso(x0 + u + 0.18, y0 + 0.3, 77);
            for (let i = 0; i < 5; i++) {
              const r = (t * (0.45 + 0.35 * lv) + i / 5 + k * 0.5) % 1;
              const sz = (3.5 + r * 7) * (0.55 + 0.75 * lv);
              ellipse(ctx, sx + r * (10 + 10 * lv), sy - r * (18 + 26 * lv), sz, sz * 0.7, `rgba(170,174,180,${(0.32 + 0.38 * lv) * (1 - r)})`);
            }
          }
          return hit(at, n, 98);
        }
        case 'bathhouse': { // (M26: Edo's bathhouse drawn in Meiji as a sentō with a tall red-brick chimney)
          walls(ctx, x0 + 0.1, y0 + 0.1, 1.8, 1.6, 0, 16, 'plaster', { n: 4 });
          lattice(ctx, y0 + 1.7, x0 + 0.3, x0 + 1.0, 2, 12, night());
          noren(ctx, y0 + 1.7, x0 + 1.1, x0 + 1.7, 13, 6, '#1d4e89');
          roof(ctx, [x0 + 0.1, y0 + 0.1, x0 + 1.9, y0 + 1.7], 16, 12, 0.16, 'tile');
          box(ctx, x0 + 0.2, y0 + 0.2, 0.22, 0.22, 44, faceCols(dim(mat('brick'))));
          box(ctx, x0 + 0.18, y0 + 0.18, 0.26, 0.26, 1.6, faceCols(dim(mat('mortar'))), 43);
          const steam = steamOf(gasLevel(id || 'ghost', t));
          const [sx, sy] = iso(x0 + 0.31, y0 + 0.31, 46);
          if (steam > 0) for (let i = 0; i < 4; i++) { const r = (t * 0.4 + i / 4) % 1; ellipse(ctx, sx + r * 8, sy - r * (12 + 18 * steam), (3 + r * 5) * (0.6 + 0.6 * steam), (2 + r * 3) * (0.6 + 0.6 * steam), `rgba(240,240,236,${0.55 * steam * (1 - r)})`); }
          return hit(at, n, 64);
        }
        case 'noh': { // (M26: Sengoku's Noh stage revived under Meiji patronage)
          poly(ctx, [iso(x0 + 0.05, y0 + 1.55), iso(x0 + 1.95, y0 + 1.55), iso(x0 + 1.95, y0 + 1.95), iso(x0 + 0.05, y0 + 1.95)], dim('#e8e4da'));
          box(ctx, x0 + 0.2, y0 + 0.2, 1.3, 1.3, 4, faceCols(dim('#dcc092')));
          ctx.strokeStyle = dim(mat('timber')); ctx.lineWidth = 2; ctx.beginPath();
          for (const [u, v] of [[0.25, 0.25], [1.45, 0.25], [0.25, 1.45], [1.45, 1.45]]) { ctx.moveTo(...iso(x0 + u, y0 + v, 4)); ctx.lineTo(...iso(x0 + u, y0 + v, 30)); }
          ctx.stroke();
          roof(ctx, [x0 + 0.15, y0 + 0.15, x0 + 1.55, y0 + 1.55], 30, 14, 0.18, 'tile');
          box(ctx, x0 + 1.5, y0 + 0.6, 0.45, 0.25, 4, faceCols(dim('#dcc092')));
          const [ax, ay] = iso(x0 + 0.85, y0 + 0.85, 4);
          const dancing = gasLevel(id || 'ghost', t) > DANCES;
          figure(ctx, ax, ay, { who: 'noh', kit: { top: '#d9b43c' }, height: 12, pose: dancing ? 'walk' : 'stand', phase: dancing ? t * 2 : 0, renderer: 'flat' });
          return hit(at, n, 52);
        }
        default: return null;
      }
    }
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
      case 'gyunabe': { // (Meiji's 2×2 gyūnabe-ya shown in Edo as a 2×2 garden teahouse by direct pair, M27)
        stall(ctx, x0 + 0.2, y0 + 0.2, 1.2, 0.9, 13, 'tile', 'timber');
        box(ctx, x0 + 0.3, y0 + 1.35, 1.0, 0.18, 3.5, faceCols(dim('#c8412c')));
        const [px, py] = iso(x0 + 1.55, y0 + 1.35, 0);
        ctx.fillStyle = dim(mat('darkwood')); ctx.fillRect(px - 0.7, py - 22, 1.4, 22);
        poly(ctx, [[px - 12, py - 18], [px, py - 25], [px + 12, py - 18]], dim('#c8412c'));
        stoneLantern(ctx, x0 + 1.65, y0 + 0.45, 14);
        const k = Math.min(4, regulars(id, Date.now()).length);
        people(ctx, [gx, gy + 0.45], k, era, seed);
        return hit(at, n, 34);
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
  if (meiji) art.cables = meijiWires; // (Meiji's electric grid: sagging overhead wires from wooden pole to pole)
  return art;
}

/** Meiji's overhead electric wires (M25o, M45): pairs of dark copper wires sagging between wooden poles, arc lamps, transformers and coal plants. */
function meijiWires() {
  const net = grid();
  const zOf = (n) => (n.kind === 'pylon' ? 45 : n.kind === 'turbine' ? 32 : n.kind === 'substation' ? 25 : 28);
  const out = [];
  for (const [i, j] of net.links) {
    const [na, nb] = [net.nodes[i], net.nodes[j]];
    const [a, b] = [na.c, nb.c];
    const [za, zb] = [zOf(na), zOf(nb)];
    out.push({
      d: Math.max(a[0] + a[1], b[0] + b[1]) + 0.3,
      draw: (ctx) => {
        ctx.strokeStyle = dim('#23272e');
        ctx.lineWidth = 0.95;
        for (const off of [-2.4, 2.4]) {
          const [ax, ay] = iso(a[0], a[1], za);
          const [bx, by] = iso(b[0], b[1], zb);
          const [mx, my] = [(ax + bx) / 2, (ay + by) / 2 + 5.5];
          ctx.beginPath();
          ctx.moveTo(ax + off, ay);
          ctx.quadraticCurveTo(mx + off, my, bx + off, by);
          ctx.stroke();
        }
        return null;
      },
    });
  }
  return out;
}

/** A cast-iron carbon-arc street lamp at a fed Meiji ward's door (M45), shining bright white-blue when live! */
function arcLampAtDoor(ctx, gx, gy, live = false) {
  const [px, py] = iso(gx, gy, 0);
  const on = live && night();
  if (on) glow(ctx, px, py + 2, 52, alpha('#e6f4ff', 0.25 * darkness()), 0.52);
  ctx.strokeStyle = dim(mat('iron'));
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(px, py); ctx.lineTo(px, py - 44);
  ctx.quadraticCurveTo(px, py - 50, px + 7, py - 50);
  ctx.stroke();
  poly(ctx, [[px + 3, py - 50], [px + 11, py - 50], [px + 7, py - 53.5]], dim(mat('iron')));
  ellipse(ctx, px + 7, py - 47.5, 2.6, 3, on ? '#f2faff' : dim(mat('glass')));
  if (on) glow(ctx, px + 7, py - 47.5, 32, alpha('#dff2ff', 0.65 * darkness()));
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

export { well, arcLampAtDoor, sheetIdOf, PIECES, ROWS, tablesOf, ownKinds, catalogOf, artOf };
