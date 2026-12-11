// Human's three palettes (docs/specs/warcraft-town.md §11), behind the Palette setting: Japan's shape (Japan spec §5.1).
// A palette is the ground's colours (a remap of City's ground, by what each colour is: grass, streets, fields, the
// river, the island's rim), a remap of the named materials the models are baked in (stone, plinth, dark stone, timber,
// plaster, beam, shingle, thatch, and the castle's ward), the night's tint (and the dusk's), the sky (day, dusk,
// night) and the colour of its lights. Team and project colours are never in it (§11.2).
//
//   A  Field guide Lordaeron (the default): City's ground, white stone, honey timber, pale shingle; City's night and sky.
//   B  The game's Lordaeron: Lordaeron's own ground (GROUND, below: wc3town.js hands it in), warmer grey stone, darker
//      timber; Lordaeron's night and dusk tints.
//   C  Silverpine: cool mossy greens, slate-blue stone, grey thatch, mist in the country; the darkest, coldest night.
//
// The night is one multiply over the whole map (Town flow's nightBy 'multiply'), the lights painted on top.
import { rgb } from '../../../draw.js';

const CITY_SKY = { day: ['#7dbde6', '#b8def2', '#e8f4f9'], dusk: ['#233062', '#8a5480', '#f2a160'], night: ['#050915', '#0c1430', '#1a2550'] };

// Palette B's Human night, Warcraft Town's own: the night (what white is multiplied to at its darkest) and dusk (its
// warm colour) Lordaeron falls to, and its lamplit windows' colour. test/wc3town-palettes.test.js holds these values.
export const OLD_HUMAN = Object.freeze({ night: [70, 86, 150], dusk: [255, 196, 150], glow: [255, 190, 100] });
/** Palette B's ground, Warcraft Town's own: Lordaeron's grass, yards, decks, paths and plazas (wc3town.js hands it in). */
export const GROUND = Object.freeze({
  grass: ['#4b7a2d', '#507f31', '#46732a', '#537d34'],
  yard: ['#587f33', '#5b8436', '#557b30'],
  deck: ['#8a6a3c', '#80623a'],
  path: ['#9a7b4d', '#92744a', '#a0804f'],
  plaza: ['#8d8a80', '#848178', '#949186'],
});

/**
 * Lordaeron's night (rgb 0–255: what white is multiplied to at its darkest, 0.85 of the way) and dusk (its warm
 * colour, 0.45 of the way at the dusk's warmest, less as it darkens), as Field guide's tints: [night, dusk], each a
 * share of each channel kept. Its dusk at its warmest is half dark, so the dusk tint is its colour then.
 */
export function oldTints({ night, dusk }) {
  const n = night.map((c) => 1 - (1 - c / 255) * 0.85);
  const half = night.map((c) => 255 + (c - 255) * 0.5 * 0.85), warm = 0.45 * (1 - 0.5 * 0.6);
  const d = half.map((c, i) => (c + (dusk[i] - c) * warm) / 255);
  const r3 = (v) => Math.round(v * 1000) / 1000;
  return [n.map(r3), d.map(r3)];
}
const [B_NIGHT, B_DUSK] = oldTints(OLD_HUMAN);
const hex = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');

/**
 * Each palette. ground: by what each of City's ground colours is (wc3town.js has City's side), its colours here, in
 * the same order (a list shorter than City's goes round again); none for City's own. materials: the models' named
 * materials remapped (none: each model's own, palette A's). old: B's ground (GROUND, handed in by wc3town.js).
 */
export const PALETTES = Object.freeze({
  A: Object.freeze({
    name: 'Field guide Lordaeron',
    ground: {},
    materials: {},
    night: [0.34, 0.4, 0.6], dusk: null, sky: CITY_SKY,
    light: '#ffcd78',
  }),
  B: Object.freeze({
    name: "The game's Lordaeron",
    ground: { // (grass, yard, deck, path and plaza: GROUND's, handed in by wc3town.js; the rest to go with them)
      concrete: ['#7e7a70', '#79756b', '#837f75'], apron: ['#6a675f', '#6f6c64'],
      kerb: ['#8d8578'], line: ['#a88a5a'], zebra: ['#a88a5a'], tarmac: ['#7f6644'], hedge: ['#2f5a22', '#3f6e2c'],
      farmyard: ['#8a7048', '#856b44'],
      wheat: ['#c9a650', '#c4a14b', '#a88a3e'], barley: ['#bfb56f', '#b9af69', '#a39a58'], rape: ['#c8b43a', '#c3af35', '#a8962c'],
      plough: ['#7a5a38', '#745434', '#5e442a'], pasture: ['#4f7f30', '#548434'], meadow: ['#6e9440', '#69903b'],
      river: ['#3e6424', '#5e4c30', '#5b8a34', '#2f6f80', '#285f70', '#8fb8b8', '#9cc4c2'],
      rim: ['#4b7a2d', '#4a3826', '#6b5638', '#5c4730', '#665136', '#4a3826', '#3a5f22'],
    },
    materials: {
      stone: '#d6cdbd', plinth: '#a89e8c', darkstone: '#7e7a74', timber: '#7a5232', plaster: '#e0d6c2', beam: '#5e3e26',
      shingle: '#8f8478', thatch: '#c09a4e', yard: '#9a8a66', turf: '#4b7a2d',
    },
    night: B_NIGHT, dusk: B_DUSK,
    sky: { day: ['#5f8fbf', '#a3c3da', '#dde6e2'], dusk: ['#1e2238', '#6e4a50', '#d08a5a'], night: ['#04050a', '#0a0c16', '#16182a'] },
    light: hex(OLD_HUMAN.glow),
  }),
  C: Object.freeze({
    name: 'Silverpine',
    ground: {
      grass: ['#5d7a55', '#61805a', '#58744f', '#5f7d57'], yard: ['#7f8a84', '#848f89', '#7a857f'], deck: ['#737b7c', '#6e7677'],
      path: ['#666d6c', '#6b7271', '#626968'], plaza: ['#a0a8ab', '#9aa2a5', '#a6aeb1'],
      concrete: ['#8b9395', '#868e90', '#90989a'], apron: ['#6e7577', '#73797b'],
      kerb: ['#b4bcc0'], line: ['#8a9290'], zebra: ['#8a9290'], tarmac: ['#5a5f5c'], hedge: ['#2f4a34', '#3e5c42'],
      farmyard: ['#7d7560', '#78705b'],
      wheat: ['#a9a273', '#a49d6e', '#8b8558'], barley: ['#9fa37a', '#9a9e75', '#838760'], rape: ['#a8a95a', '#a3a455', '#8a8b46'],
      plough: ['#5f5446', '#5a4f41', '#463d33'], pasture: ['#4f6e4c', '#547351'], meadow: ['#6a8462', '#657f5d'],
      river: ['#3d5a44', '#4f4a40', '#5f7d5a', '#3e6a78', '#335d6b', '#a9c3c8', '#b6cdd1'],
      rim: ['#5d7a55', '#4a463e', '#8f9498', '#6f7478', '#858a8e', '#5e6266', '#3f5a3e'],
    },
    materials: {
      stone: '#c3ccd4', plinth: '#929ca6', darkstone: '#6a717c', timber: '#7f6c58', plaster: '#d9dde0', beam: '#4f4a44',
      shingle: '#6e7a86', thatch: '#9a9682', yard: '#8f948c', turf: '#5d7a55',
    },
    night: [0.2, 0.25, 0.42], dusk: [0.6, 0.58, 0.72],
    sky: { day: ['#8ea2ae', '#b9c7ce', '#dde4e6'], dusk: ['#1a2030', '#4e4a62', '#9a8890'], night: ['#020306', '#05090f', '#0b1420'] },
    light: '#ffcf8a',
    mist: 'rgba(222,230,236,0.28)', // (over the country's fields and lanes)
  }),
});

/** Palette id ('A', 'B', 'C'), or A. */
export const paletteOf = (id) => PALETTES[id] || PALETTES.A;
/** Its lights' colour, at alpha a ('rgba()'). */
export const lightOf = (id, a = 1) => `rgba(${rgb(paletteOf(id).light).join(',')},${a})`;
/** Its remap of the models' materials (a model's own colours where it says none). */
export const materialsOf = (id) => paletteOf(id).materials;
/**
 * As Town flow's look (townflow/light.js useLook): its night, put on as one multiply, its dusk, sky and lights, and its
 * snow's colour (lying only in winter: Town flow's seasons.js).
 */
export const lookOf = (id) => { const p = paletteOf(id); return { night: p.night, dusk: p.dusk, snow: swapOf(id, 'winter').snow, sky: p.sky, lights: p.light, nightBy: 'multiply' }; };

// ---------- the seasons (§17): each palette's swap, Park's shape ----------
//
// Summer is each palette as it stands (no swap). Spring: fresher, lighter greens, blossom on the oaks. Autumn: lawns
// golden, the strip fields to stubble, the oaks russet and gold, the pines gold and orange in clumps (needles: a clump's
// pick). Winter: snow on the ground (the palette's snow), the oaks bare, the pines darker, cobbles and tracks dark,
// the river open. Silverpine's winter is greyer, its snow bluer. Team and project colours are never in a swap (§11.2).
// Applied before the night's multiply, so the snow darkens with everything else (§11.1, §17.6).
const SWAPS = Object.freeze({
  A: Object.freeze({
    spring: { grass: '#97d25c', leaf: '#8ccf58', leafl: '#a8dd72', needle: '#4d8a46', blossom: '#f6d3df' },
    autumn: { grass: '#c8b65c', leaf: '#c4622a', leafl: '#d98a2c', needles: ['#3f6f3a', '#e2b244', '#d98a2c', '#c4622a'], ground: '#d9c48c' },
    winter: { grass: '#eef2f5', leaf: '#8a7a62', leafl: '#9c8c72', needle: '#355e38', snow: '#f4f7fa' },
  }),
  B: Object.freeze({
    spring: { grass: '#62a23a', leaf: '#5f9e3a', leafl: '#77b04a', needle: '#36662a', blossom: '#f2cfd9' },
    autumn: { grass: '#a8923e', leaf: '#a8452a', leafl: '#c4622a', needles: ['#2f5a22', '#e2b244', '#d98a2c', '#a8452a'], ground: '#b8a468' },
    winter: { grass: '#e6e8e2', leaf: '#6e604c', leafl: '#7e705a', needle: '#28482a', snow: '#eceee9' },
  }),
  C: Object.freeze({
    spring: { grass: '#6b8c5e', leaf: '#6f8f60', leafl: '#84a274', needle: '#46664a', blossom: '#e9dde6' },
    autumn: { grass: '#9a9462', leaf: '#9a5a34', leafl: '#b0803e', needles: ['#3e5c42', '#c4a85a', '#b07a44', '#9a5a34'], ground: '#a89e78' },
    winter: { grass: '#d8e0e8', leaf: '#6c6a66', leafl: '#7a7874', needle: '#3c4e48', snow: '#e2eaf4' },
  }),
});
/** Palette id's swap for season ({ grass, leaf, leafl, needle(s), blossom, ground, snow }; summer's is empty). */
export const swapOf = (id, season) => (SWAPS[id] || SWAPS.A)[season] || {};

const ch = (c) => rgb(c);
const avg = (list) => [0, 1, 2].map((i) => list.reduce((s, c) => s + ch(c)[i], 0) / list.length);
/** list's colours moved to target (their middle on it), each keeping k of how far it was from the middle. */
const toward = (list, target, k = 0.6) => { const m = avg(list), t = ch(target); return list.map((c) => hex(ch(c).map((v, i) => Math.max(0, Math.min(255, t[i] + (v - m[i]) * k))))); };
const mixHex = (a, b, k) => hex(ch(a).map((v, i) => v + (ch(b)[i] - v) * k));
const shadeAll = (list, f) => list.map((c) => SHADE(c, f));
const GREENS = ['grass', 'pasture', 'meadow'], CROPS = ['wheat', 'barley', 'rape'];

/**
 * Its ground in season as a remap of City's (as groundMap: city, old): the palette's colours, or City's own where it
 * has none, turned for the season. The river's water is never touched (it never freezes), nor the streets' markings.
 */
export function groundMapIn(id, season, city, old = null) {
  const sw = swapOf(id, season);
  if (!Object.keys(sw).length) return groundMap(id, city, old);
  const p = paletteOf(id);
  const own = id === 'B' && old ? { ...p.ground, grass: old.grass, yard: old.yard, deck: old.deck, path: old.path, plaza: old.plaza } : p.ground;
  const want = Object.fromEntries(Object.entries(city).map(([role, from]) => [role, own[role]?.length ? from.map((_, i) => own[role][i % own[role].length]) : from]));
  const set = (role, f) => { if (want[role]) want[role] = f(want[role]); };
  const at = (role, idx, f) => { if (want[role]) { const l = [...want[role]]; for (const i of idx) if (l[i]) l[i] = f(l[i]); want[role] = l; } };
  if (season === 'spring' || season === 'autumn') {
    for (const r of GREENS) set(r, (l) => toward(l, sw.grass));
    set('hedge', (l) => toward(l, SHADE(sw.leaf, season === 'spring' ? 0.62 : 0.8)));
    at('river', [0, 2], (c) => toward([c], sw.grass)[0]);
    at('rim', [0, city.rim.length - 1], (c) => toward([c], sw.grass)[0]);
    if (season === 'autumn') for (const r of CROPS) set(r, (l) => toward(l, sw.ground, 0.5));
  } else if (season === 'winter') {
    const snow = (l) => toward(l, sw.grass, 0.25);
    for (const r of [...GREENS, ...CROPS, 'plough', 'farmyard']) set(r, snow);
    set('hedge', (l) => l.map((c) => mixHex(c, sw.snow, 0.45)));
    set('yard', (l) => l.map((c) => mixHex(c, sw.snow, 0.55)));
    for (const r of ['path', 'tarmac', 'plaza', 'deck', 'concrete', 'apron']) set(r, (l) => shadeAll(l, 0.8)); // (cobbles and tracks dark: trodden, wet)
    at('river', [0, 2], (c) => mixHex(c, sw.snow, 0.85)); // (its banks white; its water open)
    at('rim', [0, city.rim.length - 1], (c) => mixHex(c, sw.snow, 0.85));
  }
  const out = new Map();
  for (const [role, from] of Object.entries(city)) from.forEach((c, i) => { if (want[role][i] !== c) out.set(c.toLowerCase(), want[role][i]); });
  return out;
}

/**
 * A tree's colours in season (colours: its palette's, with leaf, leafl, pine and pinel): the swap's leaves and
 * needles, an autumn pine's in its clump's pick (clump: 0–3), blossom over a spring oak's light leaves. Summer's: as they are.
 */
export function treeColoursIn(colours, id, season, clump = 0) {
  const sw = swapOf(id, season);
  if (!Object.keys(sw).length) return colours;
  const needle = sw.needles ? sw.needles[clump % sw.needles.length] : sw.needle;
  return { ...colours, leaf: sw.leaf, leafl: sw.blossom || sw.leafl, pine: needle, pinel: hex(ch(needle).map((v) => Math.min(255, v * 1.18))) };
}

/**
 * Its ground as a remap of City's (city: what each of City's ground colours is, { role: [colours] }; old: palette B's
 * ground, GROUND's { grass, yard, deck, path, plaza }, for B): a Map from City's colour to the palette's. Empty
 * for A.
 */
export function groundMap(id, city, old = null) {
  const p = paletteOf(id), out = new Map();
  const want = id === 'B' && old ? { ...p.ground, grass: old.grass, yard: old.yard, deck: old.deck, path: old.path, plaza: old.plaza } : p.ground;
  for (const [role, from] of Object.entries(city)) {
    const to = want[role];
    if (!to?.length) continue;
    from.forEach((c, i) => out.set(c.toLowerCase(), to[i % to.length]));
  }
  return out;
}

const RECOLOURED = new WeakMap(); // (each canvas context's recolouring, by its map)
/**
 * Context g, every colour it's given to fill or stroke in (a '#rrggbb' of City's) as map has it (groundMap): what
 * City's ground and rim are drawn on, to come out in the palette's colours. g itself with an empty map.
 */
export function recoloured(g, map) {
  if (!map.size) return g;
  let by = RECOLOURED.get(g);
  if (!by) RECOLOURED.set(g, (by = new Map()));
  let p = by.get(map);
  if (p) return p;
  const bound = new Map();
  p = new Proxy(g, {
    get(t, k) {
      const v = t[k];
      if (typeof v !== 'function') return v;
      let f = bound.get(k);
      if (!f) bound.set(k, (f = v.bind(t)));
      return f;
    },
    set(t, k, v) {
      t[k] = (k === 'fillStyle' || k === 'strokeStyle') && typeof v === 'string' ? map.get(v.toLowerCase()) ?? v : v;
      return true;
    },
  });
  if (by.size > 8) by.clear();
  by.set(map, p);
  return p;
}

const SHADE = (h, k) => hex(rgb(h).map((v) => v * k));
const REMAPPED = new Map();
/**
 * A model's own colours (own: { material: '#rrggbb' }, palette A's) under palette id: each named material it has
 * remapped as the palette says, and its stone courses (course) a shade under its stone.
 */
export function remapped(own, id) {
  const r = materialsOf(id);
  if (!Object.keys(r).length) return own;
  let by = REMAPPED.get(own);
  if (!by) REMAPPED.set(own, (by = new Map()));
  let c = by.get(id);
  if (!c) {
    c = Object.fromEntries(Object.entries(own).map(([k, v]) => [k, r[k] || v]));
    if ('course' in own && r.stone) c.course = SHADE(r.stone, 0.93);
    by.set(id, (c = Object.freeze(c)));
  }
  return c;
}
