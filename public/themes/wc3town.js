// Warcraft Town: Warcraft's races on Town flow (docs/specs/warcraft-town.md §1, §9). One theme with a sheet for each
// race, Human first; the Race setting (kept as malkuth.wc3town.race, ?race= for one visit, Human unless it says) wears
// the whole sheet live, through Town flow's wear, with no reload, as Japan's Era does. Its colours are its own, and its
// sounds synthesized.
//
// Out of the picker (?theme=wc3town) till Human is drawn; Human starts on City's drawing hooks, each slice
// replacing one.
//
// The races' sheets (the Town-flow adapter: City's hooks, Town flow's data) are here; themes/wc3town/ holds the art
// (three.js, the renderer's pieces, the figures), which reads no theme (test/wc3town-solid.test.js).
import { townTheme } from '../townflow/theme.js';
import { lookRules } from '../townflow/looks.js';
import { siteOf, chosenLook, chooseLook, zoneOf } from '../townflow/stores.js';
import { cue } from '../townflow/sound.js';
import { SHEET as CITY } from './city.js';
import { HQ } from './city/js/tower.js';
import { AT, FOOT } from './city/js/sites.js';
import { STATE, BUSY, HARNESS, GROUND as CITY_GROUND } from './city/js/palette.js';
import { groundOf, isStreet } from './city/js/streets.js';
import { fieldAt } from './city/js/country.js';
import { drawRim, ring } from '../fieldguide/rim.js';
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
import { iso, hash, clamp, tag, trunc } from '../draw.js';
import { RACE, setting, keep, load, save } from './wc3town/keys.js';
import * as TR from './wc3town/js/trades-plan.js';
import * as BU from './wc3town/js/buildings-plan.js';
import { humanDoes } from './wc3town/js/does.js';
import { humanKey } from './wc3town/js/key.js';
import { LOOKS as FOR_LOOKS } from '../townflow/does.js';
import { stopSays, yardSays, working } from './city/js/does.js';
import { COIN } from './wc3town/js/coin.js';
import { PLAYER, BANDS, modelBand, castleColour } from './wc3town/js/players.js';
import { variantOf, specOf, geomOf, massOf, drawMass, drawShadow, drawLive, drawYard, coloursIn as castleColoursIn } from './wc3town/js/castle-plan.js';
import * as T from './wc3town/js/tower-plan.js';
import { drawSigns } from './wc3town/js/signs.js';
import { momentOf } from './wc3town/js/ladder.js';
import { SHOWS, launch, fullAt, showing, drawShows } from './wc3town/js/shows.js';
import * as W from './wc3town/js/works-plan.js';
import HOMES from './wc3town/js/homes-plan.js';
import TRADE from './wc3town/js/trade-plan.js';
import HARBOUR from './wc3town/js/harbour-plan.js';
import CIVIC from './wc3town/js/civic-plan.js';
import * as EST from './wc3town/js/estate-plan.js';
import { PALETTES, GROUND as B_GROUND, paletteOf, lookOf, groundMapIn, recoloured, swapOf } from './wc3town/js/palettes.js';
import { SEASONS, seasonNow, snowFalls } from '../townflow/seasons.js';
import { drawWeather, specksOf } from './wc3town/js/weather.js';
import { useSeason } from './wc3town/js/season.js';
import * as WY from './wc3town/js/ways-plan.js';
import * as CY from './wc3town/js/country-plan.js';
import { voicesOf, ambienceOf } from './wc3town/js/sound.js';
import { note, noise, filter, place, LOUD, SIREN_LEN, VOICES as CITY_VOICES } from './city/js/sound.js';
import { useRoster, busAt, ALONG_X } from '../townflow/traffic.js';
import { humanRoster } from './wc3town/js/traffic-plan.js';
import { earnedOf, landmarksIn, crossings } from '../townflow/ladder.js';
import { onWear } from '../townflow/wear.js';
import { SHOWS as CITY_SHOWS } from './city/js/landmarks.js';
import { RING_HOURS } from './wc3town/js/castle-plan.js';
import * as LM from './wc3town/js/landmarks-plan.js';

// Human's castle, towers, works, Trades and Buildings pieces in 3D (wc3town/js/castle.js, tower.js, works.js, trades.js, buildings.js), each loaded the first time it's drawn, so nothing
// loads three.js until Warcraft Town is worn (test/wc3town-solid.test.js); till then, and with no WebGL, their flat
// massing stands in
const lazy = (load, what) => {
  let m = null, asked = false;
  return () => {
    if (!m && !asked && typeof document !== 'undefined') { asked = true; load().then((x) => { m = x; }, (e) => console.warn(`Warcraft Town: no 3D ${what}`, e)); }
    return m;
  };
};
const castle3d = lazy(() => import('./wc3town/js/castle.js'), 'castle');
const tower3d = lazy(() => import('./wc3town/js/tower.js'), 'tower');
const works3d = lazy(() => import('./wc3town/js/works.js'), 'works');
const quarters3d = lazy(() => import('./wc3town/js/quarters.js'), 'quarters');
const estate3d = lazy(() => import('./wc3town/js/estate.js'), 'estate');
const trades3d = lazy(() => import('./wc3town/js/trades.js'), 'Trades pieces');
const ways3d = lazy(() => import('./wc3town/js/ways.js'), 'ways');
const country3d = lazy(() => import('./wc3town/js/country.js'), 'suburbs and country');
const buildings3d = lazy(() => import('./wc3town/js/buildings.js'), 'Buildings pieces');
const folk3d = lazy(() => import('./wc3town/js/folk.js'), 'figures on the roads');
const landmarks3d = lazy(() => import('./wc3town/js/landmarks.js'), 'landmarks');
const HOUR_MS = 3.6e6;
const hourNow = () => { const d = new Date(); return d.getHours() + d.getMinutes() / 60; };

/**
 * Human's headquarters (§12): the castle on City's 3×3 headquarters squares, on every block whatever its zone. hall:
 * the Hall setting ('whole', the same every day, seeded; 'rings', ring by ring at the landmark hours); colour: the
 * Castle colour setting (§11.2). On an industrial block (§16.5) its ward and yard are packed earth and cinders, and a
 * wagon yard stands outside its gate.
 */
/**
 * A block's scenery, City's (its trees, its car park, its lamps); on an industrial block its car park's lorries and
 * bays left out, the castle's wagon yard by its gate standing for City's lorry yard (§16.5).
 */
const yardScenery = (p, lot) => { const s = CITY.features.headquarters.plotScenery(p, lot); return zoneOf(p.key) === 'industry' ? s.filter((x) => x.kind !== 'lorry' && x.kind !== 'bays') : s; };
function castleHooks({ hall, colour, palette }, towers) {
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
    plotScenery: yardScenery,
    drawPlotShadow(ctx, p, o) { const [cx, cy] = at(p), c = castleOf(p, o?.lot); if (c.o.works) drawYard(ctx, p.ox, p.oy, palette); drawShadow(ctx, cx, cy, c.g); towers.shadows(ctx, p); }, // (an industrial block's yard; the castle's shadow, and each agent's tower's)
  };
}

const SHEET_ID = 'wc3town.human';
// Its zones in its words (§10, §16.7): the town's own six (shared by every sheet: Town flow's), as its block's card says them
const ZONES = [
  { id: 'downtown', label: 'Market quarter', title: "Its agents are towers, rising with the tokens they've used", says: 'its agents are towers again' },
  { id: 'industry', label: 'Works quarter', title: "Its agents are works (foundries, workshops, breweries, windmills and storehouses) rising with the tokens they've used, at work while they work", says: 'its agents are works now' },
  { id: 'residential', label: 'Cottage quarter', title: "Its agents are homes (cottages, townhouses, tenements, almshouses and manors) rising with the tokens they've used", says: 'its agents are homes now' },
  { id: 'commercial', label: 'Merchant quarter', title: "Its agents are trade (inns, market halls, guildhalls, counting houses and merchants' shops) rising with the tokens they've used", says: 'its agents are trade now' },
  { id: 'harbor', label: 'Harbour', title: "Its agents are the harbour (wharf stores, lighthouses, shipwrights, customs houses and fish markets) busy while they work", says: 'its agents are the harbour now' },
  { id: 'civic', label: 'Temple quarter', title: "Its agents are the town's own buildings (chapels, scriptoriums, academies, infirmaries and courthouses) rising with the tokens they've used", says: "its agents are the town's own buildings now" },
];
/** Its quarters (quarters-plan.js): each zone's own set of buildings, as each lands. */
const QUARTERS = { residential: HOMES, commercial: TRADE, harbor: HARBOUR, civic: CIVIC };
const quarterOf = (kind) => Object.values(QUARTERS).find((q) => q.has(kind)) || null;
const QUARTER_KINDS = Object.values(QUARTERS).flatMap((q) => q.NAMES);
/** What each zone's block hands its agents: a zone not here (the market quarter, or one with no set yet) gives towers. */
const ZONE_KINDS = { industry: W.WORKS, ...Object.fromEntries(Object.entries(QUARTERS).map(([z, q]) => [z, q.NAMES])) };
const kindsOn = (plotKey) => ZONE_KINDS[zoneOf(plotKey)] || T.KINDS;
const HUES = new Map(); // (each block's project hue, as its castle was last drawn: City's free hue, for a tower away from its block)
const PLACES = new Map(); // (each agent's block and station, as its tower was last drawn: for its picture in its panel)
const SEEN = new Map(); // (each agent's tier as last seen, and its upgrade moment: ladder.js momentOf)
// Human's look rules (§5.5, §16.2): its two Kinds by place on the block, 1:1, so neighbours differ; on an industrial
// block its five works, handed out in turn by place; Change look through all seven; no crowns to choose
const LOOKS = lookRules({
  kindsOn, kinds: [...T.KINDS, ...W.WORKS, ...QUARTER_KINDS], crowns: ['plain'],
  weights: { kind: { cannon: 1, arcane: 1 }, crown: null }, titles: { ...T.TITLES, ...W.TITLES, ...Object.assign({}, ...Object.values(QUARTERS).map((q) => q.TITLES)) },
  bare: () => true, hash, places: PLACES, siteOf, chosenLook: (key) => chosenLook(SHEET_ID, key), chooseLook: (key, look) => chooseLook(SHEET_ID, key, look),
});

/** Where map point (gx, gy) falls on ctx's canvas, and whether that's on it (with room for a tower over it). */
function onCanvas(ctx, gx, gy) {
  const m = ctx.getTransform?.(), W = ctx.canvas?.width, H = ctx.canvas?.height;
  if (!m || !W || !H) return { seen: false, pan: 0 };
  const [x, y] = iso(gx, gy), sx = m.a * x + m.c * y + m.e, sy = m.b * x + m.d * y + m.f;
  return { seen: sx > -60 && sx < W + 60 && sy > -40 && sy < H + 300, pan: clamp((sx / W) * 2 - 1, -1, 1) * 0.6 };
}

/**
 * Human's agent building (§5): each agent's tower on City's placement, up its ladder, cannon or arcane at the top by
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
      const kind = lookNow(e).kind, r = building(ctx, cx, cy, a, vs, t, teamOf(plotOf(e), e.plot?.roof), kind, { place: e.id, moment });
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
      const key = PLACES.get(a.id)?.[1] ?? a.key; // (its block, as its building was last drawn)
      building(ctx, 0, 0, { tokensUsed: T.TOP }, a.vs || a.state || 'idle', o.t || 0, key ? teamOf(key) : o.band, kind, { place: `panel|${a.id}`, panel: true });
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
    /** Its signs over it (§5.2) and its name under it; no bubbles: the game's signs say it. */
    drawOverlay(ctx, e, { vs, t, a, selected, hovered, zoom }) {
      const [cx, cy] = middle(e), [x, y] = iso(cx, cy), top = e.towerTop ?? y - 120;
      drawSigns(ctx, vs, x, top, t, e.seed || 0, e.spark, T.thinkingSpark);
      if (zoom >= (vs === 'rested' ? 1.2 : 0.5) || selected || hovered) {
        tag(ctx, x, y + FOOT * 16 + 6, clamp(1 / zoom, 1, 1.7), trunc(a.title || a.name || a.id, 26), (STATE[vs] || STATE.idle).color, selected, { selBorder: '#f6c343' });
      }
    },
  };
}

/**
 * Human's Build menu (§7): its Buildings row, each but the church its City Buildings piece's counterpart, and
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
export function tradesArt(ctx, kind, at, t, { id = '', side = 0, n = 1 } = {}, palette = 'A') {
  const own = String(kind).split(':')[1];
  if (!TR.TRADES[own]) return null;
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
export function buildingsArt(ctx, kind, at, t, { id = '', side = 0, part } = {}, palette = 'A', colour = 'project') {
  const own = String(kind).split(':')[1];
  if (!BU.BUILDINGS[own]) return null;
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
/** Every Human piece as drawn: the Buildings row's, else the Trades row's, else null (City's). */
const piecesArt = (palette, colour) => (c, kind, at, t, o) => buildingsArt(c, kind, at, t, o, palette, colour) || tradesArt(c, kind, at, t, o, palette);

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
/** Each palette's ground as a remap of City's, each season (B's own ground: palettes.js GROUND). */
const GROUND_MAPS = Object.fromEntries(Object.keys(PALETTES).map((id) => [id, Object.fromEntries(SEASONS.map((s) => [s, groundMapIn(id, s, CITY_SIDE, B_GROUND)]))])); // (each palette's, each season: §17)

/**
 * Human's palette (§11): the Palette setting's, worn over City's ground and rim, which are drawn as City draws them in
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

// ---------- Human's ways and river (§14.1, §14.3) ----------

/** Human's piece kind at map point (cx, cy), baked (ways.js), else its flat massing. */
function piece(ctx, kind, cx, cy, palette, o = {}, place = '', z = 0) {
  const m = ways3d();
  if (!m || m.drawPiece(ctx, kind, cx, cy, { o, place, palette, z }) === false) WY.drawMass(ctx, cx, cy, WY.massOf(kind, o), palette);
}
/** Whether row y of the river is in town (a block or a built suburb beside it): its banks a stone quay there. */
function quayAt(y) {
  if (!landKnown()) return true; // (no land known: all of it town)
  const x = centreAt(y + 0.5);
  return [-1, 1].some((side) => townAt(x + side * 12, y) || builtAt(x + side * 12, y) != null);
}
const RIVER = { HALF, WET, DIP, centreAt, riverIn };

/**
 * Human's ways (§14.1), over City's (Town flow's: where each is): its ground laid as City lays it in the palette's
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

/** Human's river (§14.3): City's bridges and boats (useBridges) as stone arch bridges and barges. */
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

// ---------- Human's suburbs, country and rim (§14.4–§14.6) ----------

/** Human's country piece kind at map point (cx, cy), baked (country.js), else its flat massing. */
function homestead(ctx, kind, cx, cy, palette, o = {}) {
  const m = country3d();
  if (!m || m.drawCountry(ctx, kind, cx, cy, { o, palette }) === false) CY.drawMass(ctx, cx, cy, CY.massOf(kind, o), palette);
}
/** Whether square (x, y) is open country: past the suburbs, off the lanes, out of the river and the estates, no farmyard. */
const openCountry = (x, y) => builtAt(x, y) == null && !isStreet(x, y) && !waterAt(x, y) && !worksAt(x, y) && !fieldAt(x, y)?.yard;

/**
 * Human's suburbs and country (§14.4, §14.5), where City's decor stands: its houses as cottages (four kinds, reused),
 * its trees and the park's palms as pines and oaks, its farms as farmsteads, its beasts as sheep and cattle; out in the
 * country, stands of trees thickening toward the rim, and the gold mine far out; a cell zoned industrial, a wagon yard
 * (§16.6: City's estate's pieces one for one). w: the ways hooks as Human has them.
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

const lane = (v) => ((v % 12) + 12) % 12; // (6 or 7 on a street, its two lanes)
const acrossRim = (v) => lane(v) === 6 || lane(v) === 7;
/**
 * Human's rim (§14.6): City's layers in the palette's colours (recoloured), and under each road running off the edge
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

// ---------- Human's traffic and responders (§6, §14.2) ----------

const BLOCK_CELL = 12; // (a town's block and its streets: blocks from 12k - 4, ten squares a side, the street's two lanes after)
const blockOf = (v) => Math.floor((v + 4) / BLOCK_CELL);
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
/** Human's figures drawn baked (folk.js), once it's loaded; false till then, and with no WebGL (the flat stand-in). */
const folk = (ctx, list, t) => { const m = folk3d(); return !!m && m.drawFolk(ctx, list, t) !== false; };
/** Human's roster over City's (wc3town/js/traffic-plan.js): peasants on foot carrying loads, the handcart, supply runs, the lumber run; the repair party and the footman. */
const ROSTER = humanRoster(CITY.roster, { folk, busAt, from: setOut });

// ---------- Human's words and sounds (§10, §13) ----------

/** The word for a lot's hall (§10): castle; under Ring by ring, keep till 25 h (lot: its info, with allTimeMs). */
const hallWordOf = (hall, lot) => (hall === 'rings' && (lot?.allTimeMs || 0) / HOUR_MS < 25 ? 'keep' : 'castle');
/** Where a built piece of Human's own kind is (its middle on the map), the nearest the view's middle; or null. */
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
/** The view's middle on the map, as last seen (for what's heard only close up, about you), or null. */
function hereNow() {
  const w = WORLD?.w;
  if (!w?.screenToWorld || !w.W) return null;
  const [gx, gy] = w.screenToWorld(w.W / 2, w.H / 2);
  return { gx, gy };
}
/** City's sound kit, for Human's synthesized sounds (wc3town/js/sound.js reads no theme): its status chimes are Human's, its crowd is the lists'. */
const KIT = {
  chimes: { start: CITY_VOICES.start, done: CITY_VOICES.done, blocked: CITY_VOICES.blocked },
  note, noise, filter, place, LOUD, SIREN_LEN, cheer: (a, t0, d) => CITY_VOICES.cheer.play(a, t0, d),
};

// ---------- Human's landmarks and their celebration (§15) ----------

/** Human's four (§10, §15.1), at City's hours: Town flow's timing (ladder.js), the art landmarks-plan.js's. */
const TIERS = [
  { id: 'statue', name: 'Paladin statue', hours: 10 },
  { id: 'arch', name: "Herald's arch", hours: 25 },
  { id: 'fountain', name: 'Fountain of Health', hours: 60 },
  { id: 'crown', name: 'Royal crown', hours: 120 },
];
/** What each of the castle's rings brings under Ring by ring (castle-plan.js specOf), by ring: for the lot card (§15.6). */
const RING_WORDS = [null, 'walls and gatehouse', "corner towers and the keep's roof", 'great hall and clock tower'];
/** The tiers as the card names them: under Ring by ring, a landmark that lands with a ring names both (Paladin statue · walls and gatehouse). */
const tiersIn = (hall) => (hall !== 'rings' ? TIERS : TIERS.map((t) => { const r = RING_HOURS.indexOf(t.hours); return r > 0 ? { ...t, name: `${t.name} · ${RING_WORDS[r]}` } : t; }));
/** What a town's earned and what's next, for its card (the world's landmarksOf). */
const landmarksOf = (hall) => (key, lot) => landmarksIn(tiersIn(hall), lot?.allTimeMs || 0);
const CITY_LANDMARKS = new Set(LM.IDS.map((l) => l.city)); // (City's on the ground, each given way to Human's: one for one, none hidden)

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

/** The headquarters' block scenery (hq: its hooks, the castle's in) with Human's landmarks in place of City's. */
const groundLandmarks = (hq, o) => ({ plotScenery: (p, lot) => [...hq.plotScenery(p, lot).filter((x) => !CITY_LANDMARKS.has(x.kind)), ...landmarkScenery(p, lot, o)] });

const LM_SEEN = new Map(); // (each town's landmarks as last seen on this page: one first seen just has them)
let LM_NOW = 0; // (the shows' clock: the world's, as the pulse last had it)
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
/**
 * What's in the air (the world's drawAir, before the night's multiply): the season's petals, leaves or falling snow
 * (§17.3), and Human's shows; City's rockets, set off by its own watch under every sheet, never drawn here.
 */
function drawAir(ctx) {
  CITY_SHOWS.length = 0;
  drawWeather(ctx, seasonNow(), LM_NOW, { falls: snowFalls() });
  drawShows(ctx, LM_NOW);
}
/** Whether anything's drifting in the air this season (the map kept moving while it is). */
const drifting = () => specksOf(seasonNow(), 0, 1600, 1000, { falls: snowFalls() }).length > 0;
onWear(() => { LM_SEEN.clear(); SHOWS.length = 0; LM_NOW = 0; }); // (worn again: as on a fresh page; no show up)

// Human, the Alliance (§1, §2.2). Its castle, its agents' towers, its palettes, its Build
// menu's two rows, Buildings and Trades, paid in gold, and its ways, river, suburbs, country and rim,
// its words, sounds and Ambience, its traffic and responders, and its landmarks and their celebration are its own; the rest is still City's drawing hooks as
// placeholders, so Human's own slices can land one by one. City's pieces with no Human counterpart (its infrastructure, the
// freight railway, a footbridge over a street) are kept, not drawn, under Human.
// What it keeps is its own already: Human drops both of Town flow's optional features, the railway and the supply network.
const HUMAN = {
  ...CITY,
  id: SHEET_ID,
  label: 'Human',
  race: { label: 'Human', faction: 'the Alliance' }, // (the Race setting's choice, and its hint: §9.2)
  description: "A Warcraft town that rises with the day's work",
  keeps: { railway: false, supply: false, seasons: true }, // (Town flow's third optional feature: Human's lands have all four, §17)
  seasons: ['spring', 'summer', 'autumn', 'winter'],
  roster: ROSTER, // (its traffic and responders: §6, §14.2)
  bands: BANDS, // (the game's eight player colours, Warcraft Town's own: §11.2)
  modelBand, // (an agent's model's player colour, on its map dot and its subagents: Opus red, Sonnet blue, Haiku teal, Fable purple; others yellow, orange, green or pink. Its tower or works is in its castle's colour. Warcraft Town's own: castle-plan.js)
  defaultBand: PLAYER.blue, // (no model: the Alliance's blue)
  ladder: T.LADDER, // (its towers' steps: §5.1)
  ...TABLES, // (its pieces, and City's pieces' counterparts here)
  does: humanDoes({ LOOKS: FOR_LOOKS, stopSays, yardSays, working }), // (what each of its pieces does, on its card and its Build menu button)
  mapKey: humanKey(CITY.mapKey), // (each signal on the map and what it means, Shift+K: its state signs for City's beacon)
  // its words (§10): the town, its castle, its towers by tier (the card's line: buildingLine), the game's states
  words: {
    emptyTitle: 'All quiet in Lordaeron', // (City's sentence under it; the brand stays Malkuth)
    canvasLabel: 'Isometric Human town of running agents',
    lot: 'town',
    hall: 'castle', // (keep under Ring by ring till 25 h: hallWord)
    agent: 'tower',
    ticketName: 'gold', ticketIcon: 'gold', ticketMark: COIN, // (tickets are gold, its icon an inked gold coin: §7, §10)
    // the news ticker's (townflow/news.js): its tower up each step of its ladder (§5.1: tower-plan.js), in scaffold to
    // 60K, a scout tower, a storey taller at each step to 6, the guard tower, then the top tier
    news: {
      needs: 'An agent on {town} awaits orders', // (its blocked label's words: Awaiting orders)
      needsMany: '{count} agents on {town} await orders',
      steps: {
        2: 'A tower goes up on {town}, a storey high', 3: "{town}'s tower goes up to 2 storeys", 4: "{town}'s scout tower is finished",
        5: "{town}'s scout tower rises to 4 storeys", 6: "{town}'s scout tower rises to 5 storeys", 7: "{town}'s scout tower rises to 6 storeys",
        8: "{town}'s scout tower becomes a guard tower", 9: "{town}'s guard tower reaches its top tier",
      },
    },
    short: { working: 'gathering', needs: 'await orders', idle: 'idle', error: 'burning' }, // (the counts bar)
    traffic: { // (the Traffic card's: a peasant, the cart or a supply run clicked)
      car: ['peasant', 'peasants'], bus: ['cart', 'carts'], lorry: ['supply run', 'supply runs'], ways: 'a road',
      stop: 'waystone or barracks', stopA: 'a waystone or a barracks',
      yard: ['lumber mill', 'lumber mills'], yardCall: ['peasant on the lumber run', 'peasants on the lumber run'],
      industrial: 'a town zoned industrial', fire: ['repair party', 'repair parties'], police: ['footman', 'footmen'],
      night: 'Half as many are about after dark.',
    },
    viewTrouble: 'Alarms', viewWell: 'all clear', // (the map views' (V): trouble, as a town's alarm)
  },
  labels: {
    thinking: 'Pondering', tool: 'Gathering', responding: 'Reporting', blocked: 'Awaiting orders', done: "Job's done",
    idle: 'Idle', error: 'Burning', asleep: 'Asleep', rested: 'At rest',
  },
  voices: voicesOf({ kit: KIT }), // (its status chimes, map cues and Ambience: wc3town/js/sound.js)
  ambience: ambienceOf({ at: builtAtNow, here: hereNow }),
  /** Each time it's put on, undressed (dress wears it in its settings): City's, then palette A's look, its pieces as it draws them. */
  wear(ctx) {
    CITY.wear.call(this, ctx);
    useRoster(ROSTER);
    useLook(lookOf('A'));
    useBridges(riverStyle('A'));
    useItemArt(piecesArt('A'), { streetFootbridges: false }); // (its footbridges over the river only)
    reshow();
  },
  settings: [ // (the race section's, worded by the sheet, as each slice gives one its behaviour: wc3town/keys.js)
    { key: 'palette', label: 'Palette', choices: Object.entries(PALETTES).map(([id, p]) => [id, p.name]) }, // (§11)
    { key: 'castleColour', label: 'Castle colour', choices: [
      ['project', 'By project'],
      { group: 'One colour for all your towns', choices: Object.keys(PLAYER).map((c) => [c, c[0].toUpperCase() + c.slice(1)]) },
      ['hue', "City's free hue"],
    ] },
    { key: 'hall', label: 'Castle', choices: [['whole', 'Whole'], ['rings', 'Ring by ring']] }, // (the Hall setting, in Human's word)
    { key: 'celebration', label: 'Celebration', choices: [['light', 'Level-up light'], ['fireworks', 'Fireworks']] }, // (§15.5)
  ],
  /** The sheet as worn, its settings in (setting(key): as kept for the race). */
  dress: (sheet, setting) => {
    const palette = setting('palette');
    const towers = towerHooks({ palette, colour: setting('castleColour') });
    const painted = paletteHooks(palette, sheet.features);
    const { shadows, drawOverlay, kindOf, teamOf, ...building } = towers;
    const hall = setting('hall');
    return {
      ...sheet,
      hallWord: (lot) => hallWordOf(hall, lot),
      /** Each time it's put on: City's, then its palette's night (one multiply), sky and lights, and its pieces in it. */
      wear(ctx) {
        CITY.wear.call(this, ctx);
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
        building: { ...sheet.features.building, ...building },
        shows: { ...sheet.features.shows, drawOverlay },
        headquarters: (() => { const hq = { ...sheet.features.headquarters, ...castleHooks({ hall, colour: setting('castleColour'), palette }, towers) }; return { ...hq, ...groundLandmarks(hq, { colour: setting('castleColour'), palette }) }; })(), // (its landmarks over the castle's block scenery: an industrial block's yard and all)
        zoning: { ...sheet.features.zoning, zones: ZONES }, // (its zones in its words: §10, §16.7)
        pulse: { ...painted.pulse, backdropKey: (w) => { const k = painted.pulse.backdropKey(w); watchLandmarks(w, { celebration: setting('celebration'), hall, colour: setting('castleColour') }); return k; } },
        landmarks: { landmarksOf: landmarksOf(hall), drawAir }, // (its four, City's hours; the moment one's earned, its celebration)
        build: { ...sheet.features.build, catalog: () => piecesCatalog(sheet.features.build.catalog, sheet.features.build.tickets().have) },
      },
    };
  },
};

const RACES = [HUMAN]; // (built, in the game's order: Human, Orc, Undead, Night Elf; only built races are listed, §9.2)
const DEFAULT_RACE = 'human';
const raceOf = (sheet) => sheet.id.split('.')[1];
const known = (id) => RACES.some((s) => raceOf(s) === id);
const sheetOf = (race) => RACES.find((s) => raceOf(s) === race);

const asked = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('race') : null;
let RACE_NOW = known(asked) ? asked : known(load(RACE)) ? load(RACE) : DEFAULT_RACE; // (an unknown or unbuilt one: Human)

const THEMES = new Map(); // (each race's theme as Town flow puts it together, made again when its settings change)
const dressed = (race) => { const { dress, ...sheet } = sheetOf(race); return dress ? dress(sheet, (k) => setting(race, k)) : sheet; };
const themeOf = (race) => {
  if (!THEMES.has(race)) THEMES.set(race, townTheme(dressed(race), { ambienceOn: () => setting(null, 'ambience'), seen }));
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
export { QUARTERS, quarterOf };
export { towerHooks, CITY_SIDE, piecesCatalog, seeWork, ROSTER, setOut, teamNear }; // (Human's towers' hooks, and City's ground colours as its palettes remap them: for its tests)
export { TIERS, tiersIn, watchLandmarks, landmarkScenery, landmarkAt }; // (Human's landmarks: for their tests)
