// Warcraft Town: Warcraft's races on Town flow (docs/specs/warcraft-town.md §1, §2, §9). One theme with a sheet for
// each race, Human first; the Race setting (kept as malkuth.wc3town.race, ?race= for one visit, Human unless it says)
// wears the whole sheet live, through Town flow's wear, with no reload, as Japan's Era does. Its colours are its own,
// and its sounds synthesized.
//
// Out of the picker (?theme=wc3town) till Human is drawn; Human starts on City's drawing hooks, each slice
// replacing one.
//
// A race's sheet is its own file (wc3town/human.js): its words, zones, landmarks, settings and music, and its modules,
// what it's drawn with. Here, raceTown builds a race's town from them: the Town-flow adapter (City's hooks, Town flow's
// data), the same for every race. What every race shares (the flame, the signs, the upgrade moment, the shows, the
// player colours, the figure rig, the weather and seasons, the bake cache) is in themes/wc3town/js/, which reads no
// theme (test/wc3town-solid.test.js).
import { townTheme } from '../townflow/theme.js';
import { lookRules } from '../townflow/looks.js';
import { siteOf, chosenLook, chooseLook, zoneOf } from '../townflow/stores.js';
import { cue } from '../townflow/sound.js';
import { SHEET as CITY } from './city.js';
import { HQ } from './city/js/tower.js';
import { towersOf } from './city/js/block.js';
import { AT, FOOT } from './city/js/sites.js';
import { STATE, BUSY, HARNESS, GROUND as CITY_GROUND } from './city/js/palette.js';
import { groundOf, isStreet } from './city/js/streets.js';
import { fieldAt } from './city/js/country.js';
import { drawRim, ring } from '../fieldguide/rim.js';
import { dim } from '../fieldguide/dim.js';
import { box, inkPoly, stroke } from '../fieldguide/ink.js';
import { useBridges } from './city/js/bridges.js';
import { HALF, WET, DIP, centreAt, riverIn, waterAt } from './city/js/river.js';
import { advanceBoats, BOATS, placeOf, SHORT } from '../townflow/boats.js';
import { landKnown, builtAt, townAt, worksAt, laneAt } from '../townflow/country.js';
import { CROPS } from './city/js/country.js';
import { LAYERS, RIM as CITY_RIM } from './city/js/island.js';
import { useLook, hourNow as lightHour, darkNow } from '../townflow/light.js';
import { useItemArt, reshow, underItem, addKinds, cheering, ITEMS, footOf } from './city/js/build.js';
import { regulars } from './city/js/cafe.js';
import { gasLevel, YARD_CALLS } from './city/js/industry.js';
import { workAt } from './city/js/infra.js';
import { iso, hash, clamp, tag, trunc, hslHex, faceCols } from '../draw.js';
import { RACE, setting, keep, load, save, raceKeys } from './wc3town/keys.js';
import { LOOKS as FOR_LOOKS } from '../townflow/does.js';
import { stopSays, yardSays, working } from './city/js/does.js';
import { PLAYER, BANDS, modelBand, castleColour } from './wc3town/js/players.js';
import { drawSigns } from './wc3town/js/signs.js';
import { momentOf } from './wc3town/js/ladder.js';
import { SHOWS, launch, fullAt, showing, drawShows } from './wc3town/js/shows.js';
import { SEASONS, seasonNow, snowFalls } from '../townflow/seasons.js';
import { drawWeather, specksOf } from './wc3town/js/weather.js';
import { useSeason } from './wc3town/js/season.js';
import { useRace } from './wc3town/js/worn.js';
import { note, noise, filter, place, LOUD, SIREN_LEN, VOICES as CITY_VOICES } from './city/js/sound.js';
import { useRoster, busAt, ALONG_X } from '../townflow/traffic.js';
import { earnedOf, landmarksIn, crossings } from '../townflow/ladder.js';
import { onWear } from '../townflow/wear.js';
import { SHOWS as CITY_SHOWS } from './city/js/landmarks.js';
import { HUMAN as HUMAN_SHEET } from './wc3town/human.js';

// Warcraft Town's area centrepiece: a pavilion tent with a banner standard and gilt finial on the hall's squares, in
// the group's hue; its edge and sign are City's (the lot's kerb, the green board).
function drawAreaCentre(ctx, a, o) {
  const cx = a.ox + 2.5, cy = a.oy + 2.5;
  const hue = dim(hslHex(a.hue, 62, 46));
  const [x0, y0, x1, y1] = [cx - 1.05, cy - 1.05, cx + 1.05, cy + 1.05];
  inkPoly(ctx, [iso(x0, y0), iso(x1, y0), iso(x1, y1), iso(x0, y1)], dim('#d8c9a8'), dim('#b7a782'));
  box(ctx, cx - 0.85, cy - 0.85, 1.7, 1.7, 15, faceCols(dim('#efe4c8')), 0);
  inkPoly(ctx, [iso(cx - 0.28, cy + 0.86, 0), iso(cx + 0.28, cy + 0.86, 0), iso(cx + 0.28, cy + 0.86, 11), iso(cx - 0.28, cy + 0.86, 11)], dim('#3b2f25'));
  const [T, R, B, L, A] = [iso(cx - 0.98, cy - 0.98, 15), iso(cx + 0.98, cy - 0.98, 15), iso(cx + 0.98, cy + 0.98, 15), iso(cx - 0.98, cy + 0.98, 15), iso(cx, cy, 34)];
  inkPoly(ctx, [T, R, A], faceCols(hue).top, hue);
  inkPoly(ctx, [L, T, A], faceCols(hue).top, hue);
  inkPoly(ctx, [R, B, A], faceCols(hue).right, hue);
  inkPoly(ctx, [B, L, A], faceCols(hue).left, hue);
  const [fx, fy] = iso(cx, cy, 34);
  ctx.fillStyle = dim('#e6b53e');
  ctx.beginPath(); ctx.arc(fx, fy - 4, 3, 0, Math.PI * 2); ctx.fill();
  const [sx, sy] = iso(cx - 1.2, cy + 0.3, 0);
  ctx.strokeStyle = dim('#4a3a2c');
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx, sy - 51); ctx.stroke();
  const wave = Math.sin((o.t || 0) * 2.2 + cx) * 2;
  inkPoly(ctx, [[sx, sy - 50], [sx + 22, sy - 46 + wave], [sx + 15, sy - 42 + wave * 0.6], [sx + 22, sy - 39 + wave], [sx, sy - 36]], hue, hue);
  inkPoly(ctx, [[sx, sy - 48], [sx + 5, sy - 47], [sx + 5, sy - 38], [sx, sy - 38]], dim('#efe6d2'), hue);
  stroke(ctx, dim('#3b2f25'), 0.4);
  return { x0: fx - 45, y0: Math.min(fy - 62, sy - 62), x1: fx + 45, y1: iso(cx + 1, cy + 1)[1] + 22 };
}
const drawWarcraftArea = (ctx, a, o) => (o.part === 'centre' ? drawAreaCentre(ctx, a, o) : CITY.features.area.drawArea(ctx, a, o));

// A race's 3D modules (its sheet's art), each loaded the first time it's drawn, so nothing loads three.js until Warcraft
// Town is worn (test/wc3town-solid.test.js); till then, and with no WebGL, their flat massing stands in
const lazy = (load, what) => {
  let m = null, asked = false;
  return () => {
    if (!m && !asked && typeof document !== 'undefined') { asked = true; load().then((x) => { m = x; }, (e) => console.warn(`Warcraft Town: no 3D ${what}`, e)); }
    return m;
  };
};

/** City's car park on a block (block.js plotScenery): its bays, and a car or a lorry in each. No race shows it. */
const CAR_PARK = new Set(['bays', 'car', 'lorry']);

// ---------- what's the page's, whichever race is worn ----------

const HOUR_MS = 3.6e6;
const hourNow = () => { const d = new Date(); return d.getHours() + d.getMinutes() / 60; };

/** Where map point (gx, gy) falls on ctx's canvas, and whether that's on it (with room for a tower over it). */
function onCanvas(ctx, gx, gy) {
  const m = ctx.getTransform?.(), W = ctx.canvas?.width, H = ctx.canvas?.height;
  if (!m || !W || !H) return { seen: false, pan: 0 };
  const [x, y] = iso(gx, gy), sx = m.a * x + m.c * y + m.e, sy = m.b * x + m.d * y + m.f;
  return { seen: sx > -60 && sx < W + 60 && sy > -40 && sy < H + 300, pan: clamp((sx / W) * 2 - 1, -1, 1) * 0.6 };
}

const HUES = new Map(); // (each block's project hue, as its castle was last drawn: City's free hue, for a tower away from its block)
const PLACES = new Map(); // (each agent's block and station, as its tower was last drawn: for its picture in its panel)
const SEEN = new Map(); // (each agent's tier as last seen, and its upgrade moment: ladder.js momentOf)
let WORK = 0; // (the agents at work, as the town's last frame had them: the church's candles)
let WORLD = null; // (the world as the pulse last saw it, for Ambience: where its sounds are heard from)
const seen = () => WORLD;
/** Counts the agents at work this frame (w: the world, as the pulse hears it), and keeps the world as seen. */
function seeWork(w) {
  WORLD = { w, ctx: { hour: lightHour(), dark: darkNow(), zoom: w?.cam?.z ?? 1 } };
  let n = 0;
  for (const e of w?.ents?.values?.() || []) if (e.gone == null && e.a && e.station != null && BUSY.has(e.a.vs || e.a.state)) n++;
  WORK = n;
}
/**
 * City's ground colours by what each is (§11: a palette remaps them): its GROUND; the streets' kerbs, markings, the
 * lanes' tarmac and the hedges (city/js/streets.js); the farmyards and each crop's ground and furrows (country.js); the
 * river's banks and water (river.js); the island's rim, its layers and its turf's edge (island.js). Those City keeps to
 * itself are written out here as it has them (test/wc3town-palettes.test.js holds them to its files).
 */
const CITY_SIDE = {
  ...Object.fromEntries(Object.entries(CITY_GROUND)),
  kerb: ['#e6e3da'], line: ['#f4f2ea'], zebra: ['#eeebe2'], tarmac: ['#5d5f63'], hedge: ['#3f7434', '#5a9442'],
  farmyard: ['#cdb98f', '#c8b48a'],
  ...Object.fromEntries(Object.entries(CROPS).map(([k, c]) => [k, [...c.ground, ...(c.furrow ? [c.furrow] : [])]])),
  river: ['#6c983a', '#7d6c48', '#93c95c', '#3e9fa8', '#34909b', '#c2e7e2', '#c6ebe6'],
  rim: [...LAYERS.map((l) => l.c), '#4e7f2c'],
};
/** Whether row y of the river is in town (a block or a built suburb beside it): its banks a stone quay there. */
function quayAt(y) {
  if (!landKnown()) return true; // (no land known: all of it town)
  const x = centreAt(y + 0.5);
  return [-1, 1].some((side) => townAt(x + side * 12, y) || builtAt(x + side * 12, y) != null);
}
const RIVER = { HALF, WET, DIP, centreAt, riverIn };

/** Whether square (x, y) is open country: past the suburbs, off the lanes, out of the river and the estates, no farmyard. */
const openCountry = (x, y) => builtAt(x, y) == null && !isStreet(x, y) && !waterAt(x, y) && !worksAt(x, y) && !fieldAt(x, y)?.yard;

const lane = (v) => ((v % 12) + 12) % 12; // (6 or 7 on a street, its two lanes)
const acrossRim = (v) => lane(v) === 6 || lane(v) === 7;
const BLOCK_CELL = 12; // (a town's block and its streets: blocks from 12k - 4, ten squares a side, the street's two lanes after)
const blockOf = (v) => Math.floor((v + 4) / BLOCK_CELL);
/** The view's middle on the map, as last seen (for what's heard only close up, about you), or null. */
function hereNow() {
  const w = WORLD?.w;
  if (!w?.screenToWorld || !w.W) return null;
  const [gx, gy] = w.screenToWorld(w.W / 2, w.H / 2);
  return { gx, gy };
}
/** City's sound kit, for a race's synthesized sounds (its sound module reads no theme): its status chimes are the race's, its crowd is the lists'. */
const KIT = {
  chimes: { start: CITY_VOICES.start, done: CITY_VOICES.done, blocked: CITY_VOICES.blocked },
  note, noise, filter, place, LOUD, SIREN_LEN, cheer: (a, t0, d) => CITY_VOICES.cheer.play(a, t0, d),
};

const LM_SEEN = new Map(); // (each town's landmarks as last seen on this page: one first seen just has them)
let LM_NOW = 0; // (the shows' clock: the world's, as the pulse last had it)
/**
 * What's in the air (the world's drawAir, before the night's multiply): the season's petals, leaves or falling snow
 * (§17.3), and Warcraft Town's shows; City's rockets, set off by its own watch under every sheet, never drawn here.
 */
function drawAir(ctx) {
  CITY_SHOWS.length = 0;
  drawWeather(ctx, seasonNow(), LM_NOW, { falls: snowFalls() });
  drawShows(ctx, LM_NOW);
}
/** Whether anything's drifting in the air this season (the map kept moving while it is). */
const drifting = () => specksOf(seasonNow(), 0, 1600, 1000, { falls: snowFalls() }).length > 0;
onWear(() => { LM_SEEN.clear(); SHOWS.length = 0; LM_NOW = 0; }); // (worn again: as on a fresh page; no show up)


// ---------- a race's town ----------

/**
 * A race's town (R: its sheet, wc3town/human.js's for Human): Warcraft Town's hooks built from its modules, and its
 * sheet as Town flow wears it ({ sheet }), with what its tests read (its towers' hooks, its Build menu, its pieces as
 * drawn, its roster, its landmarks). The same for every race: what's a race's own is in its sheet.
 */
function raceTown(R) {
  const SHEET_ID = R.id;
  const { tower: T, works: W, quarters: QUARTERS, hall: C, palettes: P, ways: WY, country: CY, estate: EST, landmarks: LM, art } = R.modules;
  const { buildings: BU, trades: TR } = R.modules.pieces;
  const { variantOf, specOf, geomOf, massOf, drawMass, drawShadow, drawLive, drawYard, coloursIn: castleColoursIn, RING_HOURS } = C;
  const { PALETTES, GROUND: B_GROUND, paletteOf, lookOf, groundMapIn, recoloured, swapOf } = P;
  raceKeys(raceOf(R), R.settings); // (its settings, kept per race: wc3town/keys.js)

  const castle3d = lazy(art.castle, 'castle');
  const tower3d = lazy(art.tower, 'tower');
  const works3d = lazy(art.works, 'works');
  const quarters3d = lazy(art.quarters, 'quarters');
  const estate3d = lazy(art.estate, 'estate');
  const trades3d = lazy(art.trades, 'Trades pieces');
  const ways3d = lazy(art.ways, 'ways');
  const country3d = lazy(art.country, 'suburbs and country');
  const buildings3d = lazy(art.buildings, 'Buildings pieces');
  const folk3d = lazy(art.folk, 'figures on the roads');
  const landmarks3d = lazy(art.landmarks, 'landmarks');
  const carpark3d = art.carpark ? lazy(art.carpark, 'hitching rail') : () => null;

  const CP = R.modules.carpark; // (what it has for City's car park: Human's hitching rail; none, nothing)
  /**
   * A block's scenery: City's (its trees, its lamps), never its car park (bays, cars or lorries: nothing out of the
   * race's world, §14.6). In the car park's place, the race's own (CP: Human's hitching rail, a horse for each car City
   * would park, §12.1), unless its setting (carpark) says none; on an industrial block, nothing, the castle's wagon yard
   * by its gate standing for City's lorry yard (§16.5).
   */
  function yardScenery(p, lot, { palette, carpark }) {
    const city = CITY.features.headquarters.plotScenery(p, lot), out = city.filter((x) => !CAR_PARK.has(x.kind));
    if (!CP || carpark === 'none') return out;
    for (const pc of CP.piecesOf(p, city, zoneOf(p.key) === 'industry')) out.push({ kind: pc.kind, d: CP.depthOf(pc), draw: (ctx) => CP.drawCarpark(ctx, pc, palette, carpark3d()) });
    return out;
  }

  /**
   * Its headquarters (§12): the castle on City's 3×3 headquarters squares, on every block whatever its zone. hall:
   * the Hall setting ('whole', the same every day, seeded; 'rings', ring by ring at the landmark hours); colour: the
   * Castle colour setting (§11.2); carpark: what stands in City's car park (§12.1). On an industrial block (§16.5) its
   * ward and yard are packed earth and cinders, and a wagon yard stands outside its gate.
   */
  function castleHooks({ hall, colour, palette, carpark }, towers) {
    const at = (p) => [p.ox + HQ[0] + HQ[2] / 2, p.oy + HQ[1] + HQ[3] / 2];
    const castleOf = (p, lot) => { const o = { ...specOf(hall, (lot?.allTimeMs || 0) / HOUR_MS, variantOf(p.key)), works: zoneOf(p.key) === 'industry' }; return { o, g: geomOf(o) }; };
    return {
      drawBuilding(ctx, p, { t = 0, lot, active = false } = {}) {
        const [cx, cy] = at(p), { o, g } = castleOf(p, lot), team = castleColour(colour, p.key, p.roof);
        if (p.roof) HUES.set(p.key, p.roof); // (its project's hue: for its towers' pictures in their panels)
        const m = castle3d(), crowned = earnedOf(TIERS, lot?.allTimeMs) >= 4; // (the Royal crown: its own piece over the keep, §15)
        if (!m || m.drawCastle(ctx, cx, cy, o, g, team, p.key, palette) === false) drawMass(ctx, cx, cy, massOf(o, g), { ...castleColoursIn(palette), team });
        drawLive(ctx, cx, cy, o, g, team, { t, busy: active, hour: hourNow(), key: p.key, palette, full: fullAt(p.key, LM_NOW), crowned });
        if (crowned) LM.drawCrown(ctx, cx, cy, o, g, team, { palette, t, place: p.key }, landmarks3d());
        const [hx, hy] = iso(cx, cy), [, ty] = iso(cx, cy, (crowned ? LM.crownTop(g) : g.apex) + 22);
        return { x0: hx - 100, y0: ty, x1: hx + 100, y1: hy + 50 };
      },
      plotScenery: (p, lot) => [...yardScenery(p, lot, { palette, carpark }), ...basinScenery(p, palette)], // (and on a harbour block, its basin's pieces: §16.8)
      drawPlotShadow(ctx, p, o) { const [cx, cy] = at(p), c = castleOf(p, o?.lot); if (c.o.works) drawYard(ctx, p.ox, p.oy, palette); drawShadow(ctx, cx, cy, c.g); towers.shadows(ctx, p); }, // (an industrial block's yard; the castle's shadow, and each agent's tower's)
    };
  }


  // Its zones in its words (§10, §16.7): the town's own six (shared by every sheet: Town flow's), as its block's card says them
  const ZONES = R.zones;
  // (its quarters, QUARTERS: each zone's own set of buildings, as each lands)
  const quarterOf = (kind) => Object.values(QUARTERS).find((q) => q.has(kind)) || null;
  const QUARTER_KINDS = Object.values(QUARTERS).flatMap((q) => q.NAMES);
  /** What each zone's block hands its agents: a zone not here (the market quarter, or one with no set yet) gives towers. */
  const ZONE_KINDS = { industry: W.WORKS, ...Object.fromEntries(Object.entries(QUARTERS).map(([z, q]) => [z, q.NAMES])) };
  const kindsOn = (plotKey) => ZONE_KINDS[zoneOf(plotKey)] || T.KINDS;

  // A harbour block's basin (§16.8): the race's own (BS: its sheet's basin module, Human's basin-plan.js); a race with
  // none has none. Each block's is worked out from what stands on it, kept till that changes, and laid with the ground.
  const BS = R.modules.basin || null;
  const BASINS = new Map(); // (each block's, by its key)
  let GROUND_BASINS = []; // (those laid with the ground: as the world was when its backdrop's key was last asked)
  /** Whether block p hands out the harbour's buildings (it's zoned harbor) and the race digs it a basin. */
  const onBasin = (p) => !!BS && !!QUARTERS.harbor && kindsOn(p.key) === QUARTERS.harbor.NAMES;
  /** What stands on block p and keeps its ground: its agents' buildings (on the block), the Build pieces on it (on the map). */
  function standingOn(p) {
    const items = [];
    for (const it of ITEMS.values()) {
      const [w, d] = footOf(it.kind, it.side), r = [it.at[0], it.at[1], it.at[0] + w, it.at[1] + d];
      if (r[2] > p.ox && r[0] < p.ox + 10 && r[3] > p.oy && r[1] < p.oy + 10) items.push(r);
    }
    return { towers: towersOf(p), items };
  }
  /** Block p's basin (basin-plan.js basinOf), worked out again only when what stands on it changes. */
  function basinFor(p) {
    const s = standingOn(p), sig = BS.sigOf(p, s);
    let b = BASINS.get(p.key);
    if (!b || b.sig !== sig) {
      if (BASINS.size > 64) BASINS.clear();
      b = { sig, ...BS.basinOf(p, BS.keptOf(p, { ...s, landmarks: Object.values(LM.PLACES) })) };
      BASINS.set(p.key, b);
    }
    return b;
  }
  /** Which look of its kind a building wears (the art pass, #24): picked by its place, its block and its station there. */
  const variantAt = (plotKey, station) => (station == null ? 0 : hash(`${plotKey || ''}|${station}`));
  /** How agent e's building stands, if it's one of the harbour's on a basin's block: { turn, strip: false } (else {}). */
  function sitingOf(e, kind) {
    const p = e.plot;
    if (!p || !BS || !QUARTERS.harbor || quarterOf(kind) !== QUARTERS.harbor || !onBasin(p)) return {};
    const x0 = e.gx - AT[0] - p.ox, y0 = e.gy - AT[1] - p.oy;
    return { turn: BS.faceOf(basinFor(p), [x0, y0, x0 + FOOT, y0 + FOOT]) ?? 0, strip: false };
  }
  /** The basins on world w's blocks, kept for the ground to lay: their shapes, for the backdrop's key. */
  function watchBasins(w) {
    if (!BS) return '';
    GROUND_BASINS = [];
    for (const p of w.plots?.values?.() || []) if (onBasin(p)) GROUND_BASINS.push({ p, b: basinFor(p) });
    return GROUND_BASINS.map(({ p, b }) => `${p.key}:${p.ox},${p.oy}:${b.key}`).join('/'); // (laid again when one's water changes, not when anything else on its block does)
  }
  /** A basin's colours in palette: its water as the river's (City's, through the palette's ground map in the season), its stone as the river's quay. */
  function basinColours(palette) {
    const maps = GROUND_MAPS[palette] || GROUND_MAPS.A, map = maps[seasonNow()] || maps.summer, W = WY.waysOf(palette);
    const r = CITY_SIDE.river.map((c) => map.get(c) ?? c);
    return { water: r[3], glint: r[5], face: W.quayFace, quay: W.quay, joint: W.quayJoint };
  }
  /** A basin's pieces on block p (the ways' own, baked as theirs are): its two moored barges, its lock and its harbour light. */
  function basinScenery(p, palette) {
    if (!onBasin(p)) return [];
    return BS.piecesOf(p, basinFor(p)).map((pc) => {
      if (pc.kind === 'barge') {
        const o = { ...WY.bargeOf(pc.n), facing: WY.facingOf(pc.ux, pc.uy) }, at = { cx: pc.gx, cy: pc.gy, ux: pc.ux, uy: pc.uy };
        return { kind: 'boat', d: pc.gx + pc.gy, draw: (ctx, t) => { piece(ctx, 'barge', pc.gx, pc.gy, palette, o, `moored|${p.key}|${pc.n}`, -BS.DIP); WY.drawStern(ctx, at, t || 0, palette); } };
      }
      if (pc.kind === 'lock') return { kind: 'lock', d: pc.gx + pc.gy + pc.half, draw: (ctx) => piece(ctx, 'lock', pc.gx, pc.gy, palette, {}, `lock|${p.key}`, -BS.DIP) };
      return { kind: 'harbourlight', d: pc.gx + pc.gy, draw: (ctx, t) => { WY.drawShadow(ctx, pc.gx, pc.gy, 8); piece(ctx, 'harbourlight', pc.gx, pc.gy, palette, {}, `light|${p.key}`); WY.drawHarbourLight(ctx, pc.gx, pc.gy, t || 0, palette); } };
    });
  }
  // Its look rules (§5.5, §16.2): Human's two Kinds by place on the block, 1:1, so neighbours differ; on an industrial
  // block its five works, handed out in turn by place; Change look through all seven; no crowns to choose
  const LOOKS = lookRules({
    kindsOn, kinds: [...T.KINDS, ...W.WORKS, ...QUARTER_KINDS], crowns: ['plain'],
    weights: { kind: Object.fromEntries(T.KINDS.map((k) => [k, 1])), crown: null }, titles: { ...T.TITLES, ...W.TITLES, ...Object.assign({}, ...Object.values(QUARTERS).map((q) => q.TITLES)) },
    bare: () => true, hash, places: PLACES, siteOf, chosenLook: (key) => chosenLook(SHEET_ID, key), chooseLook: (key, look) => chooseLook(SHEET_ID, key, look),
  });


  /**
   * Its agent building (§5; Human's here): each agent's tower on City's placement, up its ladder, cannon or arcane at the top by
   * place; on an industrial block a works instead (§16: foundry, workshop, brewery, windmill or storehouse, by place),
   * growing up the same ladder, its annexes at 700K and 2M; its state signs (§5.2), its moving parts, its upgrade moment
   * (§5.4); its picture in its panel at its top tier; Change look through the two Kinds and the five works (no Change
   * crown). palette: the Palette setting (§11); colour: the Castle colour setting (§11.2): each tower or works in its
   * block's castle colour, as the game's buildings are in their player's.
   */
  function towerHooks({ palette, colour = 'project' }) {
    const middle = (e) => [e.gx - AT[0] + FOOT / 2, e.gy - AT[1] + FOOT / 2];
    const plotOf = (e) => e.plotKey ?? e.plot?.key;
    const lookNow = (e) => LOOKS.lookOf(e.id, e.station, plotOf(e), e.a?.key);
    /** The castle colour of block key (roof: its project's hue, if it's to hand). */
    const teamOf = (key, roof) => castleColour(colour, key, roof || HUES.get(key));
    /** Agent a's tower at map point (cx, cy) in Kind kind: everything on and round it (tower-plan.js drawAgentTower). */
    const tower = (ctx, cx, cy, a, vs, t, team, kind, o) => T.drawAgentTower(ctx, cx, cy, { tokens: a.tokensUsed, vs, t, team: team || PLAYER.blue, kind, palette, ...o }, tower3d());
    /** Agent a's works (kind: which of the five) at (cx, cy): everything on and round it (works-plan.js drawAgentWorks). */
    const works = (ctx, cx, cy, a, vs, t, team, kind, o) => W.drawAgentWorks(ctx, cx, cy, { tokens: a.tokensUsed, vs, t, team: team || PLAYER.blue, works: kind, palette, ...o }, works3d());
    /** Agent a's building in one of its quarters (kind: its kind there) at (cx, cy) (quarters-plan.js drawAgent). */
    const quartered = (q) => (ctx, cx, cy, a, vs, t, team, kind, o) => q.drawAgent(ctx, cx, cy, { tokens: a.tokensUsed, vs, t, team: team || PLAYER.blue, kind, palette, ...o }, quarters3d());
    /** Its tower, or its works or its quarter's building if its look's one (§16.2). */
    const building = (ctx, cx, cy, a, vs, t, team, kind, o) => { const q = quarterOf(kind); return (q ? quartered(q) : W.isWorks(kind) ? works : tower)(ctx, cx, cy, a, vs, t, team, kind, o); };
    /** Its building's geometry at tokens, as Kind, works kind or quarter has it (for its shadow and its picture's scale). */
    const geomAt = (tokens, kind) => { const q = quarterOf(kind); return q ? q.geomOf(q.stageOf(tokens, kind)) : W.isWorks(kind) ? W.geomOf(W.stageOf(tokens, kind)) : T.geomOf(T.stageOf(tokens, kind)); };
    return {
      /** The agent's tower or works, where its station is (the world's drawStation): where it's to be clicked. */
      drawStation(ctx, e, { vs, t }) {
        const [cx, cy] = middle(e);
        if (e.station != null) PLACES.set(e.id, [e.station, plotOf(e)]);
        const seen = onCanvas(ctx, cx, cy), a = e.a || {};
        const moment = momentOf(SEEN, e.id, T.tierOf(a.tokensUsed), t, seen.seen);
        if (moment?.cue && seen.seen && setting(null, 'tierSound')) cue('upgraded', { pan: seen.pan, near: 1 }, hash(e.id) % 97); // (at the end, as in the game: §5.4)
        const kind = lookNow(e).kind, r = building(ctx, cx, cy, a, vs, t, teamOf(plotOf(e), e.plot?.roof), kind, { place: e.id, moment, variant: variantAt(plotOf(e), e.station), ...sitingOf(e, kind) }); // (its look of its kind, by its place; a harbour building by its basin: turned to it, no strip of its own)
        e.towerTop = r.top; // (for what floats over it this frame)
        e.works = W.isWorks(kind); // (and for the traffic: a works at work sends its wagons out)
        e.spark = r.spark;
        const [mx, my] = iso(cx, cy);
        return { x0: mx - FOOT * 22, y0: r.top - 10, x1: mx + FOOT * 22, y1: my + FOOT * 12 };
      },
      /** On the map, nothing (its building's its station) but its subagents; in its panel, its tower or works at its top tier, small (§5.5). */
      drawAgent(ctx, x, y, o) {
        if (o.minion || !o.agent) return CITY.features.building.drawAgent(ctx, x, y, o);
        const a = o.agent, kind = LOOKS.lookOf(a.id, null, null, a.key).kind, g = geomAt(T.TOP, kind);
        const k = Math.min(0.5, 58 / (g.apex + 60));
        ctx.save(); ctx.translate(x, y + 16 * k); ctx.scale(k, k);
        const [station, key = a.key] = PLACES.get(a.id) || []; // (its block and its place there, as its building was last drawn)
        building(ctx, 0, 0, { tokensUsed: T.TOP }, a.vs || a.state || 'idle', o.t || 0, key ? teamOf(key) : o.band, kind, { place: `panel|${a.id}`, panel: true, variant: variantAt(key, station) });
        ctx.restore();
      },
      /** The shadows of a block's towers and works, on its ground before anything stands. */
      shadows(ctx, p) {
        for (const e of p.ents || []) {
          if (e.gone != null || e.gx == null) continue;
          const [cx, cy] = middle(e), kind = lookNow(e).kind;
          (quarterOf(kind)?.drawShadow || (W.isWorks(kind) ? W.drawShadow : T.drawShadow))(ctx, cx, cy, geomAt(e.a?.tokensUsed, kind));
        }
      },
      changeLook(e, part, step) {
        const r = LOOKS.changeLook(e, part, step);
        if (!r) return r;
        const { bare, ...rest } = r;
        return { ...rest, works: W.isWorks(r.name) || !!quarterOf(r.name) };
      },
      lookHas: LOOKS.lookHas,
      /** For its card (Town flow's key.js): a tower climbs Human's ladder, a works none; both wear the state signs. */
      growthOf: (e) => ({ ladder: W.isWorks(lookNow(e).kind) ? null : T.LADDER, sign: true }),
      /** Its Kind, as drawn where it stands (for its tests). */
      kindOf: (e) => lookNow(e).kind,
      /** Its team colour, as drawn where it stands: its block's castle colour (for its tests). */
      teamOf: (e) => teamOf(plotOf(e), e.plot?.roof),
      /**
       * Its card's line (§5.5, §10): its tier by name, and below 2M what it becomes: "Guard tower · becomes an arcane tower
       * at 2M"; a works' name, and below 2M its next annex: "Foundry · a second furnace at 700K" (§16.2).
       */
      buildingLine: (e) => { const kind = lookNow(e).kind, q = quarterOf(kind); return q ? q.line(e.a?.tokensUsed, kind) : W.isWorks(kind) ? W.worksLine(e.a?.tokensUsed, kind) : T.towerLine(e.a?.tokensUsed, kind); },
      /**
       * Its group's flag (Town flow's flag): a long swallow-tailed pennant on a staff of its own off its top, a gilt
       * finial on the staff and a pale band at the hoist, so it's never taken for the tower's own little pennants in
       * its castle colour; in the group's colour (color), streaming. No name on it: that's in its tag.
       */
      drawFlag(ctx, e, { t, color }) {
        const [cx, cy] = middle(e), [x, y] = iso(cx, cy), top = e.towerTop ?? y - 120;
        const [px, foot, tip] = [x - 16, top + 14, top - 26];
        const wave = Math.sin(t * 3 + (e.seed || 0)) * 2;
        ctx.beginPath();
        ctx.moveTo(px, foot);
        ctx.lineTo(px, tip - 3);
        ctx.strokeStyle = dim('#3b2f25');
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(px, tip - 4, 2.4, 0, Math.PI * 2);
        ctx.fillStyle = dim('#e8c35a');
        ctx.fill();
        inkPoly(ctx, [[px, tip], [px + 28, tip + 1 + wave], [px + 19, tip + 7 + wave * 0.6], [px + 28, tip + 13 + wave], [px, tip + 13]], dim(color));
        inkPoly(ctx, [[px, tip], [px + 4, tip + 0.2 + wave * 0.15], [px + 4, tip + 13 + wave * 0.15], [px, tip + 13]], dim('#efe6d2'), dim(color));
      },
      /** Its signs over it (§5.2) and its name under it; no bubbles: the game's signs say it. */
      drawOverlay(ctx, e, { vs, t, a, selected, hovered, zoom, chip }) {
        const [cx, cy] = middle(e), [x, y] = iso(cx, cy), top = e.towerTop ?? y - 120;
        drawSigns(ctx, vs, x, top, t, e.seed || 0, e.spark, R.modules.signs.thinking);
        if (zoom >= (vs === 'rested' ? 1.2 : 0.5) || selected || hovered) {
          tag(ctx, x, y + FOOT * 16 + 6, clamp(1 / zoom, 1, 1.7), trunc(a.title || a.name || a.id, 26), (STATE[vs] || STATE.idle).color, selected, { selBorder: '#f6c343', chip });
        }
      },
    };
  }


  /**
   * Its Build menu (§7; Human's here): its Buildings row, each but the church its City Buildings piece's counterpart, and
   * its Trades row, each its City industry piece's (Town flow's tables: the pair's squares and price, turned for
   * colour where the water tower is). The church is Human's own, with no City piece: City's build rules take it
   * (addKinds), at its own price and squares, and it's kept, not drawn, under every other sheet.
   */
  const OWN_KINDS = Object.fromEntries(Object.entries(BU.BUILDINGS).filter(([, P]) => P.own).map(([own, P]) => [`${SHEET_ID}:${own}`, { title: P.title, ...P.own, tall: BU.APEX[own] }]));
  addKinds(OWN_KINDS);
  const PIECES = { ...BU.BUILDINGS, ...TR.TRADES };
  const TABLES = {
    kinds: Object.fromEntries(Object.entries(PIECES).map(([own, P]) => { const K = P.own || CITY.kinds[P.city]; return [own, { title: P.title, size: K.size, price: K.price }]; })),
    counterparts: Object.fromEntries(Object.entries(PIECES).filter(([, P]) => P.city).map(([own, P]) => [P.city, own])),
    turnColours: { bannerpole: TR.BANNERS }, // (red, blue, teal, purple where the water tower's red, blue, green, gold)
  };
  /** Its Build menu, from City's (its entries as City has them: afford and all): the Buildings row, then Trades, each cheapest first. */
  function piecesCatalog(cityCatalog, have) {
    const byCity = new Map(cityCatalog().map((c) => [c.kind, c]));
    const row = (pieces, group) => Object.entries(pieces).map(([own, P]) => {
      const c = P.city ? byCity.get(P.city) : null;
      if (P.city && !c) return null;
      const price = c ? c.price : P.own.price;
      return { ...(c || { ride: false, laid: false }), kind: `${SHEET_ID}:${own}`, title: P.title, price, afford: c ? c.afford : price <= have, group };
    }).filter(Boolean).sort((a, b) => a.price - b.price);
    return [...row(BU.BUILDINGS, null), ...row(TR.TRADES, 'Trades')];
  }


  /**
   * Its pieces as drawn (City's useItemArt): kind its own ('wc3town.human:farm'), at its corner square, n squares a side;
   * each behaves as its City pair: the farm's stooks with the gasholder's level, the mill's sawdust while a cart's at
   * it, the smithy at work as the construction site is. Null for a kind it doesn't draw (City's draws it).
   */
  function tradesArt(ctx, kind, at, t, { id = '', side = 0, n = 1 } = {}, palette = 'A') {
    const [from, own] = String(kind).split(':');
    if (from !== SHEET_ID || !TR.TRADES[own]) return null; // (its own only: another race's farm is that race's to draw)
    const key = id || 'ghost', cx = at[0] + n / 2, cy = at[1] + n / 2;
    const stooks = own === 'farm' ? TR.stooksOf(gasLevel(key, t)) : 1;
    const busy = own === 'blacksmith' && workAt(key, t).v > 0.5;
    const m = trades3d();
    TR.drawShadow(ctx, own, cx, cy, n);
    if (!m || m.drawTrade(ctx, own, cx, cy, { side, stooks, place: key, palette }) === false) TR.drawMass(ctx, cx, cy, TR.massOf(own, { side, stooks }), TR.bannerOf(side), palette);
    else if (busy) m.drawSmith(ctx, cx, cy, t, (hash(key) % 97) / 97);
    TR.drawLive(ctx, own, cx, cy, { t, busy, loading: own === 'lumbermill' && YARD_CALLS.has(id), side, id: key, palette });
    return TR.hitOf(own, cx, cy, n);
  }


  /**
   * The castle colour (colour: the Castle colour setting, §11.2) of the castle nearest map point (cx, cy), among plots
   * (the world's, as the pulse last saw them): a Buildings piece is its nearest town's. No castle: the setting's one
   * colour, else the Alliance's blue.
   */
  function teamNear(cx, cy, colour, plots = WORLD?.w?.plots) {
    let best = null, bd = Infinity;
    for (const p of plots?.values?.() || []) {
      const dx = p.ox + HQ[0] + HQ[2] / 2 - cx, dy = p.oy + HQ[1] + HQ[3] / 2 - cy, d = dx * dx + dy * dy;
      if (d < bd || (d === bd && p.key < best.key)) { bd = d; best = p; }
    }
    return best ? castleColour(colour, best.key, best.roof) : PLAYER[colour] || BU.ALLIANCE;
  }


  /**
   * Its Buildings pieces as drawn (City's useItemArt), as tradesArt: each behaves as its City pair: the tavern's regulars
   * at its door as the café's at its tables, the lists' crowd cheering as the stadium's does, the waystone and the
   * barracks where the cart stops (City's rules: traffic.js); and the church a candle for each agent at work. The
   * footbridge (over the river only) is drawn whole with its nearest square (part 3), the others only clicked. Null for
   * a kind it doesn't draw.
   */
  function buildingsArt(ctx, kind, at, t, { id = '', side = 0, part } = {}, palette = 'A', colour = 'project') {
    const [from, own] = String(kind).split(':');
    if (from !== SHEET_ID || !BU.BUILDINGS[own]) return null; // (its own only)
    const key = id || 'ghost', [w, d] = BU.footOf(own, side), cx = at[0] + w / 2, cy = at[1] + d / 2;
    if (part != null) { // (the footbridge, a square at a time: its hit box there; drawn with the last)
      const along = side % 2 === 1, [px, py] = along ? [at[0] + part + 0.5, at[1] + 0.5] : [at[0] + 0.5, at[1] + part + 0.5], [x, y] = iso(px, py);
      if (part !== 3) return { x0: x - 32, y0: y - 16 - BU.APEX[own], x1: x + 32, y1: y + 16 };
    }
    const m = buildings3d(), team = teamNear(cx, cy, colour);
    BU.drawShadow(ctx, own, cx, cy, side);
    if (!m || m.drawBuilding(ctx, own, cx, cy, { side, place: key, palette, team }) === false) BU.drawMass(ctx, cx, cy, BU.massOf(own, { side }), palette, team);
    if (own === 'tavern' && id) { // (its regulars, one for each agent at work: City's café's)
      const who = regulars(id, Date.now()), spots = BU.drinkersAt(cx, cy, BU.facingOf(own, side), who.length);
      const folk = spots.map((s, i) => ({ ...s, k: who[i].k, team: (HARNESS[who[i].harness] || HARNESS.claude).body }));
      if (!m || m.drawRegulars(ctx, folk, t) === false) for (const p of folk) BU.drawDrinker(ctx, p.wx, p.wy, p.team);
    }
    BU.drawLive(ctx, own, cx, cy, { t, side, id: key, palette, team, work: WORK, cheer: own === 'lists' ? cheering() : null });
    if (part === 3) { const [x, y] = iso(at[0] + (side % 2 === 1 ? 3.5 : 0.5), at[1] + (side % 2 === 1 ? 0.5 : 3.5)); return { x0: x - 32, y0: y - 16 - BU.APEX[own], x1: x + 32, y1: y + 16 }; }
    return BU.hitOf(own, cx, cy, side);
  }
  /** Every piece of its own as drawn: the Buildings row's, else the Trades row's, else null (City's). */
  const piecesArt = (palette, colour) => (c, kind, at, t, o) => buildingsArt(c, kind, at, t, o, palette, colour) || tradesArt(c, kind, at, t, o, palette);


  /** Each palette's ground as a remap of City's, each season (B's own ground: palettes.js GROUND). */
  const GROUND_MAPS = Object.fromEntries(Object.keys(PALETTES).map((id) => [id, Object.fromEntries(SEASONS.map((s) => [s, groundMapIn(id, s, CITY_SIDE, B_GROUND)]))])); // (each palette's, each season: §17)


  /**
   * Its palette (§11): the Palette setting's, worn over City's ground and rim, which are drawn as City draws them in
   * the palette's colours (recoloured), with Silverpine's mist over the country.
   */
  function paletteHooks(palette, f) {
    const P = paletteOf(palette), maps = GROUND_MAPS[palette] || GROUND_MAPS.A, map = () => maps[seasonNow()] || maps.summer; // (the season's: Town flow lays the ground again when it turns)
    const mist = (g, tiles) => {
      if (!P.mist) return;
      const p = new Path2D();
      for (const t of tiles) {
        const [kind] = groundOf(t);
        if (kind !== 'field' && kind !== 'farmyard' && kind !== 'lane') continue;
        const q = [iso(t.x, t.y), iso(t.x + 1, t.y), iso(t.x + 1, t.y + 1), iso(t.x, t.y + 1)];
        p.moveTo(...q[0]); for (const v of q.slice(1)) p.lineTo(...v); p.closePath();
      }
      g.fillStyle = P.mist;
      g.fill(p);
    };
    return {
      pulse: { ...f.pulse, backdropKey: (w) => { seeWork(w); return `${f.pulse.backdropKey(w)}|${palette}`; } }, // (the ground kept as one picture: again when the palette changes; the agents at work counted)
      ways: { ...f.ways, drawGround: (g, tiles, bounds, o) => { const r = f.ways.drawGround(recoloured(g, map()), tiles, bounds, o); mist(g, tiles); return r; } },
      rim: { ...f.rim, drawEdges: (g, ...a) => f.rim.drawEdges(recoloured(g, map()), ...a) },
    };
  }


  // ---------- its ways and river (§14.1, §14.3) ----------

  /** Its piece kind at map point (cx, cy), baked (its ways' 3D), else its flat massing. */
  function piece(ctx, kind, cx, cy, palette, o = {}, place = '', z = 0) {
    const m = ways3d();
    if (!m || m.drawPiece(ctx, kind, cx, cy, { o, place, palette, z }) === false) WY.drawMass(ctx, cx, cy, WY.massOf(kind, o), palette);
  }
  /**
   * Its ways (§14.1), over City's (Town flow's: where each is): its ground laid as City lays it in the palette's
   * colours, then the cobbled roads, the tracks, the flagstones and the quay over it; braziers for street lights; the
   * market square in the middle. w: the ways hooks as the palette has them.
   */
  function waysHooks(palette, w) {
    const kindOf = (t) => groundOf(t)[0];
    return {
      ...w,
      drawGround(g, tiles, bounds, o) {
        const r = w.drawGround(g, tiles, bounds, o);
        EST.drawGround(g, tiles, kindOf, palette); // (an estate's hardstanding: packed earth, §16.6)
        WY.drawWays(g, WY.paintOf(tiles, kindOf), palette, seasonNow() === 'winter' ? swapOf(palette, 'winter').snow : null); // (winter: dark wet setts, slush at the edges)
        WY.drawQuay(g, bounds, RIVER, quayAt, palette);
        if (GROUND_BASINS.length) { const C = basinColours(palette); for (const { p, b } of GROUND_BASINS) BS.drawBasin(g, p, b, C); } // (each harbour block's basin: §16.8)
        return r;
      },
      drawLamp(ctx, l, t) { // (a brazier by each junction; where you've built, it gives way)
        if (underItem(l.gx, l.gy)) return;
        WY.drawShadow(ctx, l.gx, l.gy, 8);
        piece(ctx, 'brazier', l.gx, l.gy, palette);
        WY.drawBrazierFire(ctx, l.gx, l.gy, t, hash(`${l.gx},${l.gy}`) % 13, palette);
      },
      drawCenter(ctx) { // (the market square: its oaks, its well, its cross, back to front)
        for (const p of WY.MARKET) {
          WY.drawShadow(ctx, p.at[0], p.at[1], p.kind === 'oak' ? 18 : 12);
          piece(ctx, p.kind, p.at[0], p.at[1], palette, { seed: p.seed || 0 });
        }
      },
    };
  }

  /** Its river (§14.3): City's bridges and boats (useBridges) as stone arch bridges and barges. */
  function riverStyle(palette) {
    return {
      glints: () => {}, // (no girders to glint: the lanterns' light in the water is the near side's)
      deck: (ctx, B) => WY.drawDeck(ctx, B, palette),
      far: (ctx, B) => { const a = WY.bridgeAt(B).far; piece(ctx, 'bridgeFar', a[0], a[1], palette); WY.drawLanterns(ctx, a, 0, palette, false); },
      near: (ctx, B) => { const a = WY.bridgeAt(B).near; piece(ctx, 'bridgeNear', a[0], a[1], palette); WY.drawLanterns(ctx, a, 0, palette); },
      boats(ctx, t, b, busy, v, inView) {
        advanceBoats(t, b, busy, (bt) => bt); // (Town flow moves them on)
        const turnAt = b.maxY - SHORT;
        const list = BOATS.list.map((bt) => [bt, placeOf(bt, turnAt)]).filter(([, P]) => inView(v, P.cx, P.cy)).sort((p, q) => p[1].cx + p[1].cy - (q[1].cx + q[1].cy));
        for (const [bt, P] of list) {
          const fade = Math.max(0, Math.min(1, (P.cy - b.minY) / 1.2));
          if (fade <= 0) continue;
          const o = { ...WY.bargeOf(bt.n), facing: WY.facingOf(P.ux, P.uy) };
          ctx.save();
          ctx.globalAlpha *= fade;
          piece(ctx, 'barge', P.cx, P.cy, palette, o, `barge${bt.n}`, -3);
          if (!o.sail) WY.drawPole(ctx, P, t, bt.n);
          WY.drawStern(ctx, P, t, palette);
          ctx.restore();
        }
      },
    };
  }


  // ---------- its suburbs, country and rim (§14.4–§14.6) ----------

  /** Its country piece kind at map point (cx, cy), baked (its country's 3D), else its flat massing. */
  function homestead(ctx, kind, cx, cy, palette, o = {}) {
    const m = country3d();
    if (!m || m.drawCountry(ctx, kind, cx, cy, { o, palette }) === false) CY.drawMass(ctx, cx, cy, CY.massOf(kind, o), palette);
  }
  /**
   * Its suburbs and country (§14.4, §14.5; Human's here), where City's decor stands: its houses as cottages (four kinds, reused),
   * its trees and the park's palms as pines and oaks, its farms as farmsteads, its beasts as sheep and cattle; out in the
   * country, stands of trees thickening toward the rim, and the gold mine far out; a cell zoned industrial, a wagon yard
   * (§16.6: City's estate's pieces one for one). w: the ways hooks as it has them.
   */
  function countryHooks(palette, w) {
    let MINE = null; // (the gold mine's square, for the map's bounds and its land as last laid)
    const mineOf = (b) => {
      if (!b) return null;
      const key = `${b.minX},${b.maxX},${b.minY},${b.maxY}|${landKnown()}`;
      const at = MINE?.at;
      if (MINE?.key !== key || (at && !openCountry(...at))) MINE = { key, at: CY.mineSquare(b, openCountry) }; // (again when the suburbs have reached it)
      return MINE.at;
    };
    return {
      decorAt(x, y, clear, b) {
        const m = mineOf(b);
        if (m && x >= m[0] - 1 && x <= m[0] + 2 && y >= m[1] - 1 && y <= m[1] + 2) return x === m[0] && y === m[1] ? { type: 'goldmine', dx: 1, dy: 1 } : x >= m[0] && x <= m[0] + 1 && y >= m[1] && y <= m[1] + 1 ? null : w.decorAt(x, y, clear, b); // (a clearing round it: no stand)
        const d = w.decorAt(x, y, clear, b);
        if (d || !clear || !b || !openCountry(x, y)) return d;
        return CY.standAt(x, y, b); // (a stand of pine and oak, the nearer the rim the thicker)
      },
      drawDecor(ctx, d, t) {
        if (underItem(d.gx, d.gy)) return; // (where you've built: it gives way)
        if (d.type === 'house') {
          const kind = CY.cottageAt(d.gx, d.gy);
          CY.drawShadow(ctx, d.gx, d.gy, 16);
          homestead(ctx, 'cottage', d.gx, d.gy, palette, { kind, fx: d.fenceX !== false, fy: d.fenceY !== false });
          CY.drawCottageLights(ctx, d.gx, d.gy, kind, d.lit, palette);
        } else if (d.type === 'tree' || d.type === 'palm') {
          const tr = CY.treeAt(d.gx, d.gy, d.s);
          CY.drawShadow(ctx, d.gx, d.gy, 12 * tr.k);
          homestead(ctx, tr.kind, d.gx, d.gy, palette, tr);
        } else if (d.type === 'farm') {
          homestead(ctx, 'farmstead', d.gx, d.gy, palette);
          CY.drawFarmLights(ctx, d.gx, d.gy, d.lit, palette);
        } else if (d.type === 'cow' || d.type === 'sheep') {
          CY.drawShadow(ctx, d.gx, d.gy, 5);
          homestead(ctx, d.type, d.gx, d.gy, palette, { turn: d.turn });
        } else if (d.type === 'goldmine') {
          homestead(ctx, 'goldmine', d.gx, d.gy, palette);
          CY.drawMineLights(ctx, d.gx, d.gy, t, palette);
        } else if (EST.FROM_CITY[d.type]) EST.drawEstate(ctx, d, t, palette, estate3d()); // (an estate: a wagon yard, §16.6)
        else w.drawDecor(ctx, d, t); // (shrubs and flowers, City's)
      },
    };
  }


  /**
   * Its rim (§14.6): City's layers in the palette's colours (recoloured), and under each road running off the edge
   * its setts (or a track's dirt) on a bed of packed stone, with nothing modern buried under it: at most a stone drain.
   * The river's mouth and the cloud bank are City's.
   */
  function rimOf(palette) {
    const W = WY.waysOf(palette), maps = GROUND_MAPS[palette] || GROUND_MAPS.A;
    const sheet = {
      ...CITY_RIM,
      cut(f, u, depth) {
        const [x, y] = f.sq(u);
        if (!isStreet(x, y)) return null;
        const off = acrossRim(u) && !acrossRim(f.perp);
        return { beds: [[laneAt(x, y) ? W.dirt : W.setts[0], 0, 3], [W.edgeFace, 3, depth(1, u)]], off, end: off && lane(u) === 6 };
      },
      under(rings, f, u) { // (a stone drain under the road, in its middle)
        rings.add(W.edge, true, (p) => ring(p, f, u + 1, 12, 4.5));
        rings.add('#2f2b27', false, (p) => ring(p, f, u + 1, 12, 3));
      },
    };
    return { drawEdges: (g, right, left) => drawRim(recoloured(g, maps[seasonNow()] || maps.summer), right, left, sheet) }; // (its turf in the season's colours)
  }


  // ---------- its traffic and responders (§6, §14.2) ----------

  /**
   * Where along its lane (stop: Town flow's kerb spot) a responder to agent a ({ kind, gx, gy }) sets out (§6), within
   * map b: the repair party from the castle gate of the agent's town; the footman from the nearest barracks you've
   * built on that town or a neighbour's, else the gate. Abreast of it on the lane.
   */
  function setOut(a, stop, b) {
    const [kx, ky] = [blockOf(a.gx), blockOf(a.gy)];
    let p = [BLOCK_CELL * kx - 4 + HQ[0] + HQ[2] / 2, BLOCK_CELL * ky - 4 + HQ[1] + HQ[3] / 2]; // (the castle's middle: its gate)
    if (a.kind === 'police') {
      let best = Infinity;
      for (const it of ITEMS.values()) {
        if ((it.art || it.kind) !== `${SHEET_ID}:barracks`) continue;
        const [w, d] = footOf(it.kind, it.side), q = [it.at[0] + w / 2, it.at[1] + d / 2];
        if (Math.abs(blockOf(q[0]) - kx) > 1 || Math.abs(blockOf(q[1]) - ky) > 1) continue; // (its town or a neighbour's)
        const dd = (q[0] - a.gx) ** 2 + (q[1] - a.gy) ** 2;
        if (dd < best) { best = dd; p = q; }
      }
    }
    const along = ALONG_X[stop.dir];
    return clamp(along ? p[0] : p[1], (along ? b.minX : b.minY) - 1, (along ? b.maxX : b.maxY) + 2);
  }
  /** Its figures drawn baked (its folk's 3D), once it's loaded; false till then, and with no WebGL (the flat stand-in). */
  const folk = (ctx, list, t) => { const m = folk3d(); return !!m && m.drawFolk(ctx, list, t) !== false; };
  /** Its roster over City's (Human's: wc3town/js/traffic-plan.js): peasants on foot carrying loads, the handcart, supply runs, the lumber run; the repair party and the footman. */
  const ROSTER = R.modules.roster(CITY.roster, { folk, busAt, from: setOut });


  // ---------- its words and sounds (§10, §13) ----------

  /** The word for a lot's hall (§10), as its Hall setting has it (lot: its info, with allTimeMs). */
  const hallWordOf = R.hallWordOf;
  /** Where a built piece of its own kind is (its middle on the map), the nearest the view's middle; or null. */
  function builtAtNow(own) {
    const kind = `${SHEET_ID}:${own}`, here = hereNow();
    let best = null, bd = Infinity;
    for (const it of ITEMS.values()) {
      if ((it.art || it.kind) !== kind) continue;
      const [w, d] = footOf(it.kind, it.side), p = { gx: it.at[0] + w / 2, gy: it.at[1] + d / 2 };
      const dd = here ? (p.gx - here.gx) ** 2 + (p.gy - here.gy) ** 2 : 0;
      if (dd < bd) { best = p; bd = dd; }
    }
    return best;
  }

  // ---------- its landmarks and their celebration (§15) ----------

  /** Its four (§10, §15.1), at City's hours: Town flow's timing (ladder.js), the art its landmarks module's. */
  const TIERS = R.landmarks;
  /** What each of the castle's rings brings under Ring by ring (castle-plan.js specOf), by ring: for the lot card (§15.6). */
  const RING_WORDS = R.ringWords;
  /** The tiers as the card names them: under Ring by ring, a landmark that lands with a ring names both (Paladin statue · walls and gatehouse). */
  const tiersIn = (hall) => (hall !== 'rings' ? TIERS : TIERS.map((t) => { const r = RING_HOURS.indexOf(t.hours); return r > 0 ? { ...t, name: `${t.name} · ${RING_WORDS[r]}` } : t; }));
  /** What a town's earned and what's next, for its card (the world's landmarksOf). */
  const landmarksOf = (hall) => (key, lot) => landmarksIn(tiersIn(hall), lot?.allTimeMs || 0);
  const CITY_LANDMARKS = new Set(LM.IDS.map((l) => l.city)); // (City's on the ground, each given way to its own: one for one, none hidden)


  /**
   * A town's landmarks on the ground (the world's plotScenery adds them), each at its depth in City's place: the statue,
   * the arch with the project's arms, the fountain, as many as its all-time agent time has earned (the crown is the
   * castle's: castleHooks). colour: the Castle colour setting.
   */
  function landmarkScenery(p, lot, { colour, palette }) {
    const n = Math.min(3, earnedOf(TIERS, lot?.allTimeMs)), o = p.ox + p.oy, team = castleColour(colour, p.key, p.roof), charge = LM.chargeOf(p.key);
    return LM.IDS.slice(0, n).map(({ id }) => {
      const [x0, , x1, y1] = LM.PLACES[id], [gx, gy] = LM.middleOf(p, id);
      return { kind: id, d: o + (x0 + x1) / 2 + y1 - (id === 'fountain' ? 0.4 : 0), draw: (ctx, t) => LM.drawLandmark(ctx, id, gx, gy, { team, palette, charge, t: t || 0, place: p.key }, landmarks3d()) };
    });
  }

  /** The headquarters' block scenery (hq: its hooks, the castle's in) with its landmarks in place of City's. */
  const groundLandmarks = (hq, o) => ({ plotScenery: (p, lot) => [...hq.plotScenery(p, lot).filter((x) => !CITY_LANDMARKS.has(x.kind)), ...landmarkScenery(p, lot, o)] });


  /** Where landmark n (1–4) of town p stands, for its celebration, and its castle (lot: its info; hall, colour: settings). */
  function landmarkAt(p, n, lot, { hall, colour }) {
    const castle = [p.ox + HQ[0] + HQ[2] / 2, p.oy + HQ[1] + HQ[3] / 2], team = castleColour(colour, p.key, p.roof);
    const g = geomOf(specOf(hall, (lot?.allTimeMs || 0) / HOUR_MS, variantOf(p.key)));
    if (n >= 4) return { key: p.key, team, castle, R: g.R, spot: [castle[0] + g.kc[0], castle[1] + g.kc[1]], z0: g.kz, z1: LM.crownTop(g), r: 0.6 }; // (round the keep)
    const { id } = LM.IDS[n - 1];
    return { key: p.key, team, castle, R: g.R, spot: LM.middleOf(p, id), z0: 0, z1: LM.HEIGHTS[id], r: id === 'fountain' ? 0.8 : 0.5 };
  }
  /**
   * Each frame (the pulse): each town's landmarks as the world has its all-time agent time now; one just earned (the
   * threshold crossed with the page open) starts its celebration (the Celebration setting's), one only, even where a
   * castle's ring lands with it under Ring by ring: the ring simply stands. Heard only as City's crowd cheers it (the
   * lists', §13): no cue here. Returns how many started.
   */
  function watchLandmarks(w, { celebration, hall, colour }) {
    LM_NOW = w?.t ?? LM_NOW;
    useSeason(seasonNow()); // (the models' season, for their next bake: Town flow's, turned this frame)
    if (showing(LM_NOW) || drifting()) w?.wake?.(); // (smooth while one's up, or while the season's drifting down)
    if (!w?.date || !w.plots) return 0; // (nothing till the day's in from the server)
    let started = 0;
    for (const { p, n } of crossings(TIERS, LM_SEEN, w.plots, (k) => w.lotInfo(k))) started += launch(celebration, landmarkAt(p, n, w.lotInfo(p.key), { hall, colour }), LM_NOW, hash(`${p.key}:${n}`));
    return started;
  }

  // ---------- its sheet, as Town flow wears it ----------

  // Its own (its castle, its agents' buildings, its palettes, its Build menu, its ways, river, suburbs, country and rim,
  // its words, sounds and Ambience, its traffic and responders, its landmarks and their celebration) over City's drawing
  // hooks, which stand in for the rest.
  const SHEET = {
    ...CITY,
    id: SHEET_ID,
    label: R.label,
    race: R.race, // (the Race setting's choice, and its hint: §9.2)
    description: R.description,
    keeps: R.keeps, // (Town flow's optional features it keeps)
    seasons: R.seasons,
    music: R.music, // (its tracks, played by Warcraft Town's ♫ while it's worn)
    roster: ROSTER, // (its traffic and responders: §6, §14.2)
    bands: BANDS, // (the game's eight player colours, Warcraft Town's own: §11.2)
    modelBand, // (an agent's model's player colour, on its map dot and its subagents: Opus red, Sonnet blue, Haiku teal, Fable purple; others yellow, orange, green or pink. Its tower or works is in its castle's colour. Warcraft Town's own: players.js)
    defaultBand: PLAYER.blue, // (no model: the Alliance's blue)
    ladder: T.LADDER, // (its towers' steps: §5.1)
    ...TABLES, // (its pieces, and City's pieces' counterparts here)
    does: R.modules.does({ LOOKS: FOR_LOOKS, stopSays, yardSays, working }), // (what each of its pieces does, on its card and its Build menu button)
    mapKey: R.modules.key(CITY.mapKey), // (each signal on the map and what it means, Shift+K: its state signs for City's beacon)
    words: R.words, // (its words, §10)
    labels: R.labels,
    voices: R.modules.voices({ kit: KIT }), // (its status chimes, map cues and Ambience: its sound module)
    ambience: R.modules.ambience({ at: builtAtNow, here: hereNow }),
    /** Each time it's put on, undressed (dress wears it in its settings): City's, then palette A's look, its pieces as it draws them. */
    wear(ctx) {
      CITY.wear.call(this, ctx);
      useRace(SHEET_ID); // (the bake cache keeps only the race worn: wc3town/js/worn.js)
      useRoster(ROSTER);
      useLook(lookOf('A'));
      useBridges(riverStyle('A'));
      useItemArt(piecesArt('A'), { streetFootbridges: false }); // (its footbridges over the river only)
      reshow();
    },
    settings: R.settings, // (the race section's, worded by the sheet: wc3town/keys.js keeps them)
    /** The sheet as worn, its settings in (setting(key): as kept for the race). */
    dress: (sheet, setting) => {
      const palette = setting('palette');
      const towers = towerHooks({ palette, colour: setting('castleColour') });
      const painted = paletteHooks(palette, sheet.features);
      const { shadows, drawOverlay, drawFlag, kindOf, teamOf, ...building } = towers;
      const hall = setting('hall');
      const carpark = R.settings.some((x) => x.key === 'carpark') ? setting('carpark') : null; // (none: its own, if it has one)
      return {
        ...sheet,
        hallWord: (lot) => hallWordOf(hall, lot),
        mapKey: R.modules.key(CITY.mapKey, { carpark }), // (what stands in City's car park, as its setting has it)
        /** Each time it's put on: City's, then its palette's night (one multiply), sky and lights, and its pieces in it. */
        wear(ctx) {
          CITY.wear.call(this, ctx);
          useRace(SHEET_ID); // (the bake cache keeps only the race worn: wc3town/js/worn.js)
          useRoster(ROSTER); // (its walkers, cart, wagons and responders)
          useLook(lookOf(palette));
          useBridges(riverStyle(palette)); // (its stone arch bridges and barges)
          useItemArt(piecesArt(palette, setting('castleColour')), { streetFootbridges: false });
          reshow();
        },
        features: {
          ...sheet.features,
          ...painted,
          ways: (() => { const w = waysHooks(palette, painted.ways); return { ...w, ...countryHooks(palette, w) }; })(),
          rim: { ...painted.rim, ...rimOf(palette) },
          building: { ...sheet.features.building, ...building, buildingWord: (e) => (e?.works ? 'works' : 'tower') }, // (its word in the chat menu: a works on an industrial lot, §13)
          shows: { ...sheet.features.shows, drawOverlay },
          flag: { drawFlag }, // (a group's mark: a swallow-tailed pennant off each of its chats' towers)
          area: { ...sheet.features.area, drawArea: drawWarcraftArea }, // (the pavilion tent and its banner standard; City's kerb and sign)
          headquarters: (() => { const hq = { ...sheet.features.headquarters, ...castleHooks({ hall, colour: setting('castleColour'), palette, carpark }, towers) }; return { ...hq, ...groundLandmarks(hq, { colour: setting('castleColour'), palette }) }; })(), // (its landmarks over the castle's block scenery: an industrial block's yard and all)
          zoning: { ...sheet.features.zoning, zones: ZONES }, // (its zones in its words: §10, §16.7)
          pulse: { ...painted.pulse, backdropKey: (w) => { const k = painted.pulse.backdropKey(w); watchLandmarks(w, { celebration: setting('celebration'), hall, colour: setting('castleColour') }); const bs = watchBasins(w); return bs ? `${k}|${bs}` : k; } }, // (the ground laid again when a harbour block's basin changes)
          landmarks: { landmarksOf: landmarksOf(hall), drawAir }, // (its four, City's hours; the moment one's earned, its celebration)
          build: { ...sheet.features.build, catalog: () => piecesCatalog(sheet.features.build.catalog, sheet.features.build.tickets().have) },
        },
      };
    },
  };

  return {
    sheet: SHEET,
    QUARTERS, quarterOf, towerHooks, piecesCatalog, tradesArt, buildingsArt, ROSTER, setOut, teamNear,
    TIERS, tiersIn, watchLandmarks, landmarkScenery, landmarkAt,
  };
}

/** A race's id, from its sheet's ('wc3town.human' → 'human'). */
const raceOf = (sheet) => sheet.id.split('.')[1];

const HUMAN = raceTown(HUMAN_SHEET);
const RACES = [HUMAN.sheet]; // (built, in the game's order: Human, Orc, Undead, Night Elf; only built races are listed, §9.2)
const DEFAULT_RACE = 'human';
const known = (id) => RACES.some((s) => raceOf(s) === id);
const sheetOf = (race) => RACES.find((s) => raceOf(s) === race);

const asked = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('race') : null;
let RACE_NOW = known(asked) ? asked : known(load(RACE)) ? load(RACE) : DEFAULT_RACE; // (an unknown or unbuilt one: Human)

const THEMES = new Map(); // (each race's theme as Town flow puts it together, made again when its settings change)
/** A race's sheet as worn, its settings in (its own, as kept for it). */
const dressed = (own) => { const race = raceOf(own), { dress, ...sheet } = own; return dress ? dress(sheet, (k) => setting(race, k)) : sheet; };
const themeOf = (race) => {
  if (!THEMES.has(race)) THEMES.set(race, townTheme(dressed(sheetOf(race)), { ambienceOn: () => setting(null, 'ambience'), seen }));
  return THEMES.get(race);
};
for (const s of RACES) themeOf(raceOf(s)); // (each known to Town flow from the first: its looks come and go with the town)

// Human's favicon (§9.1): the castle's keep in Field guide's flat ink, white stone with two turrets under cones in the
// game's Human blue, a gold crown and flag, on a deep Lordaeron-blue square in a thin gold rim. Fixed: it doesn't
// follow the Castle colour.
const FAVICON = "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'>"
  + "<rect x='3' y='3' width='58' height='58' rx='10' fill='%23142a5c' stroke='%23d9a53c' stroke-width='2.5'/>"
  + "<g stroke-width='1.6' stroke-linejoin='round'>"
  + "<rect x='13' y='31' width='9' height='23' fill='%23f2efe6' stroke='%238c8c89'/><rect x='42' y='31' width='9' height='23' fill='%23f2efe6' stroke='%238c8c89'/>"
  + "<path d='M11 31L17.5 16L24 31z' fill='%232a5cff' stroke='%231c3a97'/><path d='M40 31L46.5 16L53 31z' fill='%232a5cff' stroke='%231c3a97'/>"
  + "<rect x='22' y='22' width='20' height='32' fill='%23f2efe6' stroke='%238c8c89'/>"
  + "<path d='M24 22V14l4 3.5L32 11l4 6.5L40 14v8z' fill='%23e6b53e' stroke='%239a7420'/>"
  + "<path d='M32 11V5' stroke='%239a7420'/><path d='M32 5l8 2.2L32 9.4z' fill='%23e6b53e' stroke='%239a7420'/>"
  + "</g><rect x='30.5' y='28' width='3' height='6' fill='%232c2826'/><path d='M28 54v-7a4 4 0 0 1 8 0v7z' fill='%23142a5c'/>"
  + '</svg>';

const OWN = {
  id: 'wc3town',
  label: 'Warcraft Town',
  description: "A Warcraft town that rises with the day's work", // (the picker's hint, the same for every race)
  family: 'city', // (City's light-panel rule)
  get sheet() { return themeOf(RACE_NOW) && sheetOf(RACE_NOW).id; },
  favicon: FAVICON,
  /** The worn race's tracks (app/music.js): ♫ shows only for a race with some. */
  get music() { return sheetOf(RACE_NOW).music; },
  /** The word for lot's hall (its info, with allTimeMs): castle, or keep under Ring by ring till 25 h ("Move castle"). */
  hallWord: (lot) => themeOf(RACE_NOW).hallWord?.(lot) ?? 'castle',
  // the Sound section's two of its own (§9.3), one for all of Warcraft Town
  ambience: () => setting(null, 'ambience'),
  setAmbience(on) { keep(null, 'ambience', !!on); },
  ambienceHint: 'now and then a sound of the town: the church bell at dawn and dusk, the beacon and the tavern at night',
  tierSound: () => setting(null, 'tierSound'),
  setTierSound(on) { keep(null, 'tierSound', !!on); },
  /** The races built, in the game's order: [{ id, label, hint }] (hint: its faction). */
  races: () => RACES.map((s) => ({ id: raceOf(s), label: s.race.label, hint: s.race.faction })),
  race: () => RACE_NOW,
  /** Wears race id (kept; one not built: as it was). The app puts the theme on again: Town flow wears the sheet. */
  setRace(id) {
    if (!known(id)) return false;
    RACE_NOW = id;
    save(RACE, id);
    return true;
  },
  /** The race's own settings, worded by its sheet, as kept: { legend: its name, list: [{ key, label, choices, value }] }. */
  raceSettings: () => ({ legend: sheetOf(RACE_NOW).race.label, list: sheetOf(RACE_NOW).settings.map((s) => ({ ...s, value: setting(RACE_NOW, s.key) })) }),
  setRaceSetting(key, value) {
    keep(RACE_NOW, key, value);
    THEMES.delete(RACE_NOW); // (its sheet may dress differently: put together again)
  },
  // the Options' sheet row and section (Japan's Era control, relabelled Race: §9.2)
  sheetChoice: { label: 'Race', aria: "Race: which of Warcraft's races builds the town" },
  eras() { return this.races(); },
  era() { return this.race(); },
  setEra(id) { return this.setRace(id); },
  eraSettings() { return this.raceSettings(); },
  setEraSetting(key, value) { this.setRaceSetting(key, value); },
};

// the theme the world wears: Warcraft Town's own, and for everything else, the race's (Town flow's, from its sheet)
const wc3town = new Proxy(OWN, {
  get: (o, k, r) => (k in o ? Reflect.get(o, k, r) : themeOf(RACE_NOW)[k]),
  has: (o, k) => k in o || k in themeOf(RACE_NOW),
});

export default wc3town;
// Human's town, for its tests: its towers' hooks, its quarters, its Build menu and pieces, its roster, its landmarks
export const { QUARTERS, quarterOf, towerHooks, piecesCatalog, tradesArt, buildingsArt, ROSTER, setOut, teamNear, TIERS, tiersIn, watchLandmarks, landmarkScenery, landmarkAt } = HUMAN;
export { CITY_SIDE, seeWork, raceTown, dressed }; // (City's ground colours as the palettes remap them; the page's agents at work; a race's town, built and worn)
