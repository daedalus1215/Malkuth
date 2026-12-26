// What you've built in the city (Build, B), that no chat stands for: a bus stop, a corner shop, a café, a pocket park,
// a fountain plaza, a footbridge, a radio mast, a station and a stadium, paid for in tickets (public/tickets.js: one
// balance with the park's, earned by the same work; what you've built takes tickets in as it stands, as the park's does).
//
// They stand on the lawns, out in the suburbs or in the park round the civic square: never on a street (the cars keep
// their lanes), the park's footpaths, the square, or a project's block; and a new project's block goes up on a cell
// you haven't built on (the world asks lotClear), so nothing you've built ever ends up under one. A footbridge is the
// one over a street: it snaps across the one you point at, its stairs on the lawn either side, and the cars pass
// under it; or over the river (river.js), where it's two squares across, the boats under it. Nothing else stands on
// the river. The houses, trees and street lights where you build give way. A bus stop, a shop, a café or a station
// faces the street it's by (R turns it); buses come along that street and stop at a stop or a station (traffic.js),
// and a stadium's crowd cheers when an agent finishes (hear), heard too (sound.js). A café has a figure at its tables
// for each agent at work (cafe.js), and a station a departures board of the running agents (board.js). And, in a row
// of their own, the industrial pieces (industry.js): a water tower, a gasholder whose bell rises with the agents at
// work, a container yard where lorries call (traffic.js) to be loaded, and a freight railway laid a square at a time
// across the lawns, as the park's walkways are (rail.js), with a goods train now and then (train.js). And in a row
// of their own again, the infrastructure (infra.js): pylons that string themselves together with cables, a wind
// turbine whose blades turn while agents work, a construction site whose crane and digger work while they do, a
// substation the lines come in to, and a nuclear plant whose towers steam the harder the more agents work. Kept on
// the server with the town (lib/towns.js: city), so every page has the same city. What each does, its card and its
// Build menu button both say, from the one table (does.js: Town flow's, City's lines its defaults).
import { SANS, iso, hash, trunc, poly, rr, ellipse, glow, faceCols, quadOnY, quadOnX, softShadow, castShadow } from '../../../draw.js';
import { frameOf, fbox, onFace, fslab, fline } from './frame.js';
import { DARK } from './light.js';
import { dim } from '../../../fieldguide/dim.js';
import { BUSY } from './palette.js';
import { CELL, isStreet, isFootpath, inPark } from './streets.js';
import { cellAt, cellKey, worksAt, builtAt, farmOf } from './country.js';
import { riverOn, centreAt, channelAt, waterAt, riverCell } from './river.js';
import { landWhy } from './zoning.js';
import { chooseZone, zonesHeard } from './zones.js';
import { towerBox } from './sites.js';
import { takingsOf as takenBy, rateOf as rateBy } from '../../../tickets.js';
import { itemStore } from '../../../items.js';
import { shownBy, worn } from '../../../townflow/index.js';
import { CITY, sheetOfKind } from '../../../townflow/stores.js';
import { cue, heardAt } from './sound.js';
import { seat, regulars, atTable, inWindow, TABLES } from './cafe.js';
import { post, drawBoard, listed } from './board.js';
import { INDUSTRY, PARTS as INDUSTRY_PARTS, industryFloor, atWork, yardGap, YARD_WAIT, YARD_CALLS } from './industry.js';
import { adoptTrack, railSiteAt, trackAt, partnerOf, lineAt, drawRailGhost } from './rail.js';
import { lineItems, trainOf } from './train.js';
import { watch as watchLandmarks } from './landmarks.js';
import { townPulse } from '../../../townflow/pulse.js';
import { onWear } from '../../../townflow/wear.js';
import { INFRA, GRID, PARTS as INFRA_PARTS, infraFloor, hearWork, stirring, adoptGrid, cablePieces, drawGhostGrid, linksOf } from './infra.js';
import { powerState } from '../../../townflow/power.js';

// each kind: what it's called, what it costs, its squares a side, whether it has a front (it faces a street; R turns
// it), what stops at it (stop: buses, or lorries), and for the footbridge, how long it is (over a street, its stairs
// either side); the industrial pieces (industry.js) also their own row of the menu (group), and one turned for its
// colour, not to face a street (paint)
const KINDS = {
  busstop: { title: 'Bus stop', price: 10, size: 1, turns: true, stop: 'bus' },
  shop: { title: 'Corner shop', price: 40, size: 1, turns: true },
  cafe: { title: 'Café', price: 50, size: 1, turns: true },
  pocket: { title: 'Pocket park', price: 60, size: 2 },
  fountain: { title: 'Fountain plaza', price: 80, size: 2 },
  bridge: { title: 'Footbridge', price: 100, size: 1, length: 4 },
  mast: { title: 'Radio mast', price: 120, size: 1 },
  station: { title: 'Station', price: 150, size: 2, turns: true, stop: 'bus' },
  stadium: { title: 'Stadium', price: 300, size: 3 },
  ...INDUSTRY,
  ...INFRA,
};
const BLOCK = 10; // (a project's block: the world's lot, its squares a side, from its corner)
/**
 * The kind whose rules (price, size, facing, stops, behaviour) a kind keeps: City's own; another sheet's, its City
 * counterpart's (a sheet's pieces keep their City piece's), or its own where it's one of a sheet's own (addKinds).
 */
const ruleOf = (kind) => (KINDS[kind] ? kind : shownBy().kindIn(kind, CITY) || null);
/** A sheet's own pieces, with no City piece to keep the rules of: { 'japan.edo:bathhouse': { title, price, size, ... } } (never in City's menu). */
function addKinds(own) { for (const [k, v] of Object.entries(own)) KINDS[k] = { ...v, sheet: k.split(':')[0] }; }
const titleOf = (kind) => KINDS[kind]?.title || kind;
const priceOf = (kind) => KINDS[kind]?.price ?? 0;
const sizeOf = (kind) => KINDS[kind]?.size || 1;
/** The squares one of kind takes, [along x, along y]: n by n; a footbridge its length along the way it runs (side 1: along x). */
const footOf = (kind, side) => { const n = sizeOf(kind); const L = KINDS[kind]?.length; return !L ? [n, n] : side === 1 ? [L, n] : [n, L]; };
/** The squares it takes: [x0, y0, x1, y1]. */
const boxOf = (it) => { const [w, d] = footOf(it.kind, it.side); return [it.at[0], it.at[1], it.at[0] + w, it.at[1] + d]; };
const overlaps = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

// what stands, by id ({ kind, at: [x, y] (its top corner, whole squares), built, side (one with a front: which way it
// faces, 0 to 3: +y, +x, -y, -x), rev }), as the server has it; what each taken down took in, kept
// Town flow's store of built items (public/items.js, below the flows: the park keeps its own the same way)
let SINK = null; // (the app's: posts to the server)
let HIDE = false;
let wall = () => Date.now();
const newId = () => { let id; do id = `item:${Math.random().toString(36).slice(2, 12)}`; while (STORE.items.has(id)); return id; };
// Town flow's store of built items, every sheet's (kept with the town as its city): City's kinds, and the other
// sheets' (a kind with its sheet: 'japan.edo:sake'), each priced as its own, so it takes in as it stands
const STORE = itemStore({
  key: 'city', priceOf: (k) => (KINDS[k] ? priceOf(k) : shownBy().priceOf(k)), newId, clock: () => wall(),
  keeps: (it) => Array.isArray(it?.at) && (!!KINDS[it?.kind] || sheetOfKind(it?.kind) !== CITY), onChange: () => changed(),
});
// what City draws of it (Town flow's counterparts): its own as they are, another sheet's as its counterpart here; one
// with none here, or not on the same squares, is kept, not drawn (HIDDEN), but still takes up its ground
const ITEMS = new Map();
const HIDDEN = new Map();
function shown() {
  ITEMS.clear();
  HIDDEN.clear();
  const W = worn()?.id || CITY; // (the sheet worn: City's, or one on City's build rules)
  for (const [id, it] of STORE.items) {
    if (W === CITY && KINDS[it.kind] && !KINDS[it.kind].sheet) { ITEMS.set(id, it); continue; }
    const s = shownBy().show(it, W);
    let rule = s.hidden ? null : ruleOf(s.kind);
    if (rule && KINDS[rule].length && !STREET_FOOT && overStreet(s)) rule = null; // (a footbridge over a street, under a sheet whose cross only the river)
    if (!rule) HIDDEN.set(id, it);
    else ITEMS.set(id, s.kind === it.kind && rule === it.kind && !KINDS[rule].sheet ? it : { ...s, kind: rule, art: s.kind }); // (art: what the worn sheet draws it as: a City piece under an era, its counterpart there; a sheet's own, always its art)
  }
}
/** What's built, seen again as the worn sheet shows it (a sheet's put on). */
const reshow = () => changed();
const TAKEN = STORE.taken;
const laid = (kind) => !!KINDS[ruleOf(kind)]?.laid; // (laid a square at a time, not put up: the railway's track, or an era's counterpart)
/** Whether item ({ kind } or { id }) is laid by dragging, a run of squares (the world's laysItem). */
const laysItem = (item) => laid(item?.id ? ITEMS.get(item.id)?.kind : item?.kind);

// every square something of yours stands on (its key -> its id), as of the last change to what's built: so a house
// asks whether it gives way, and a square of track what's there, without going through it all (a railway's hundreds)
let OCC = null;
const sq = (x, y) => (x + 32768) * 65536 + (y + 32768);
function occupied() {
  if (OCC) return OCC;
  OCC = new Map();
  for (const [id, it] of ITEMS) {
    const b = boxOf(it);
    for (let x = b[0]; x < b[2]; x++) for (let y = b[1]; y < b[3]; y++) OCC.set(sq(x, y), id);
  }
  return OCC;
}
/** The ground what's kept but not drawn here takes up: [x0, y0, x1, y1] each (still taken, for every placement). */
const hiddenGround = () => shownBy().groundOf(HIDDEN);
/**
 * What one kept but not drawn here is called: its own name with the note ("Pylon · not drawn in Sengoku"), a footbridge
 * over a street too, though it has a counterpart here (the worn sheet's cross only the river).
 */
function hiddenName(it) {
  const W = worn()?.id || CITY;
  const F = shownBy();
  return F.show(it, W).hidden ? F.nameOf(it, W) : `${F.nameOf(it, sheetOfKind(it.kind))} · not drawn in ${worn()?.label || W}`;
}
/** What's kept but not drawn here on square (x, y): its name, or null. */
function hiddenAt(x, y) {
  for (const [id, it] of HIDDEN) {
    const [b] = shownBy().groundOf(new Map([[id, it]]));
    if (x >= b[0] && x < b[2] && y >= b[1] && y < b[3]) return hiddenName(it);
  }
  return null;
}
/** What's kept but not drawn here, for the Build menu's list to take down: [{ id, name, does }]. */
const hiddenItems = () => {
  const W = worn()?.id || CITY;
  const F = shownBy();
  return [...F.hiddenIn(HIDDEN, W), ...[...HIDDEN].filter(([, it]) => !F.show(it, W).hidden) // (and a footbridge over a street, where they cross only the river)
    .map(([id, it]) => ({ id, name: hiddenName(it) }))]
    .map((h) => { const L = F.doesOf(HIDDEN.get(h.id), sheetOfKind(HIDDEN.get(h.id).kind)); return L ? { ...h, does: L.does } : h; }); // (what it does: its own sheet's line, as its name)
};
/** Takes down one kept but not drawn here (from the Build menu's list): its tickets back, what it took in kept. */
const removeHidden = (id) => HIDDEN.has(id) && STORE.remove(id);
/** What's built's changed: the squares it stands on again, the track (rail.js) as it's laid now, and how the pylons are strung (infra.js). */
function changed() {
  shown();
  OCC = null;
  adoptTrack(HIDE ? [] : [...ITEMS].filter(([, it]) => laid(it.kind)).map(([id, it]) => [id, it.at]));
  adoptGrid(HIDE ? [] : [...ITEMS]);
}

/** What the server has (the town's city: { items, takings }; and the town, for the day you first built). True if anything changed. */
const adoptItems = (city, doc) => STORE.adopt(city, doc);
/** From now on, each building put up, moved, turned or taken down goes to sink. */
function syncItems(sink) { SINK = sink; STORE.sync(sink); }

const sinceOf = STORE.sinceOf;
/** The tickets to spend (public/tickets.js), city and park together. */
const tickets = () => STORE.tickets();

/**
 * What you can build, cheapest first, the downtown buildings and then each row of the menu (group) of its own, each
 * with whether you can afford it: [{ kind, title, price, ride, laid, afford, group, tip, how }] (tip and how: what the
 * menu says of one laid, the railway's track, in its button's tooltip and as you pick it).
 */
function catalog() {
  const { have } = tickets();
  const groups = [null, ...new Set(Object.values(KINDS).map((k) => k.group).filter(Boolean))];
  return Object.entries(KINDS).filter(([, k]) => !k.sheet).sort((a, b) => groups.indexOf(a[1].group || null) - groups.indexOf(b[1].group || null) || a[1].price - b[1].price)
    .map(([kind, k]) => ({ kind, title: k.title, price: k.price, ride: false, laid: !!k.laid, afford: k.price <= have, group: k.group || null,
      ...(k.tip ? { tip: k.tip } : {}), ...(k.how ? { how: k.how } : {}) }));
}
/** Why item can't be built, if it's the tickets. */
function cantBuild(item) {
  const kind = item.id ? ITEMS.get(item.id)?.kind : ruleOf(item.kind);
  const { have } = tickets();
  return kind && priceOf(kind) > have ? `${titleOf(kind)} costs ${priceOf(kind)} 🎟 · you have ${have}` : "Can't put it there";
}

// the sides, as a step out from them: +y, +x, -y, -x (the first two are the faces toward you)
const SIDES = [[0, 1], [1, 0], [0, -1], [-1, 0]];
/** Which side of n squares from spot is by a street (one toward you first), else toward you on the left: 0 to 3. */
function streetSide([x, y], n) {
  for (const s of [0, 1, 2, 3]) {
    const [dx, dy] = SIDES[s];
    for (let i = 0; i < n; i++) {
      const sx = dx > 0 ? x + n : dx < 0 ? x - 1 : x + i;
      const sy = dy > 0 ? y + n : dy < 0 ? y - 1 : y + i;
      if (isStreet(sx, sy)) return s;
    }
  }
  return 0;
}
/** Which way a footbridge with its top corner at spot runs: over a street along x it runs along y (0), else along x (1). */
const bridgeSide = ([x, y]) => (isStreet(x, y + 1) && isStreet(x, y + 2) ? 0 : 1);
/**
 * Which way one of kind at spot faces: as you've turned it, else to the street. A footbridge, the way it runs: as
 * siteAt found it (it puts that on the item being placed), else across the street by it. One turned for its colour
 * (a water tower): as you turned it, as it was (was: moved), else the first. Nothing for one with no front.
 */
const facing = (kind, spot, side, was) => (KINDS[kind]?.length ? { side: side ?? bridgeSide(spot) }
  : KINDS[kind]?.paint ? { side: side ?? was ?? 0 }
    : KINDS[kind]?.turns ? { side: side ?? streetSide(spot, sizeOf(kind)) } : {});

/**
 * Where item ({ kind } new, or { id } moved) would go with its middle at map point at: { spot, ok, why }. The world
 * asks it of a chat's tower too (it has none to place: they go up on their block by themselves).
 */
function siteAt(e, at, ctx) {
  if (!ctx?.item) return { why: 'Towers go up by themselves, on their project\'s block' };
  const { plots, ground, item } = ctx;
  const moving = item.id ? ITEMS.get(item.id) : null;
  const kind = moving?.kind || ruleOf(item.kind);
  if (!kind) return { why: "Can't build that here" };
  if (laid(kind)) { // (track: the squares a drag's passed over, stroke, or the one pointed at)
    const stroke = ctx.stroke?.length ? ctx.stroke : [[Math.floor(at[0]), Math.floor(at[1])]];
    const free = (x, y) => { const id = occupied().get(sq(x, y)); if (id && !laid(ITEMS.get(id)?.kind)) return `Your ${titleOf(ITEMS.get(id).kind).toLowerCase()} is there`; const h = HIDDEN.size ? hiddenAt(x, y) : null; return h ? `Your ${h} is kept there` : clash([x, y, x + 1, y + 1], plots); };
    return railSiteAt(stroke, { ground, free, price: priceOf(kind), have: tickets().have, up: !!ctx.up });
  }
  const n = sizeOf(kind);
  let spot = [Math.round(at[0] - n / 2), Math.round(at[1] - n / 2)];
  const no = (why) => ({ spot, ok: false, why });
  if (!KINDS[kind]) return no("Can't build that here");
  // a footbridge: across the street nearest the pointer (its middle line, CELL k + 7 across), square on to it there;
  // or the river, if that's nearer, across it along the row pointed at
  let over = 0; // (the squares along it that are the street's, not its stairs': its middle two)
  let river = false;
  if (KINDS[kind].length) {
    const near = (v) => { const k = Math.round((v - 7) / CELL); return [k, Math.abs(v - (CELL * k + 7))]; };
    const [ky, dy] = near(at[1]);
    const [kx, dx] = near(at[0]);
    const dr = riverOn() ? Math.abs(at[0] - centreAt(at[1])) : Infinity;
    if ((STREET_FOOT ? dr < Math.min(dx, dy) : true) && dr <= 3) {
      const ry = Math.floor(at[1]);
      const [a, b] = channelAt(ry);
      spot = [a - 1, ry];
      item.side = 1;
      if (isStreet(a, ry)) return no("That's the street's bridge over the river");
      if (b - a !== 1) return no('A footbridge crosses the river where it runs straight, two squares across');
      river = true;
    } else if (!STREET_FOOT) return no('A footbridge here crosses the river: point at it');
    else {
      spot = dy <= dx ? [Math.floor(at[0]), CELL * ky + 5] : [CELL * kx + 5, Math.floor(at[1])];
      item.side = dy <= dx ? 0 : 1; // (the way it runs, for placeItem and the ghost: the spot alone can't say, by a junction)
      if (Math.min(dx, dy) > 3) return no('A footbridge goes over a street: point at one');
    }
    over = 2;
  }
  const side = KINDS[kind].length ? item.side : 0;
  const [w, d] = footOf(kind, side);
  const mine = [spot[0], spot[1], spot[0] + w, spot[1] + d];
  for (let x = mine[0]; x < mine[2]; x++) {
    for (let y = mine[1]; y < mine[3]; y++) {
      const g = ground(x, y);
      const along = side === 1 ? x - mine[0] : y - mine[1]; // (how far along a footbridge: its stairs at 0 and 3)
      if (!g) return no('Off the edge of the map');
      if (over && along >= 1 && along <= 2) { // (the street it goes over: a straight stretch of it, not a junction; or the river)
        if (river ? !waterAt(x, y) || isStreet(x, y) : !isStreet(x, y)) return no(river ? 'A footbridge crosses the river where it runs straight, two squares across' : 'A footbridge goes over a street: point at one');
        continue;
      }
      if (waterAt(x, y)) return no(over ? 'Its stairs would be in the river' : "That's the river: nothing stands on the water");
      if (isStreet(x, y)) return no(over ? 'Not over a junction: its stairs would be in the street' : "That's the street: the cars keep to it");
      if (isFootpath(x, y)) return no("That's the park's footpath");
      if (g !== 'grass' && g !== 'path') return no('Only on the lawns'); // (the square, a block's paving)
    }
  }
  const blocked = clash(mine, plots);
  if (blocked) return no(blocked);
  for (const [id, it] of ITEMS) if (id !== item.id && overlaps(mine, boxOf(it))) return no(`Your ${titleOf(it.kind).toLowerCase()} is there`);
  for (const [id, it] of HIDDEN) if (id !== item.id && overlaps(mine, shownBy().groundOf(new Map([[id, it]]))[0])) return no(`Your ${hiddenName(it)} is kept there`); // (not drawn here: its ground's still taken)
  const land = landWhy(kind, titleOf(kind), mine, plots, housesOf(ctx.decor)); // (the land it's on: zoning.js)
  if (land) return no(land);
  if (!moving && priceOf(kind) > tickets().have) return no(cantBuild(item));
  return { spot, ok: true };
}

// ---------- zoning: a cell's card, and what may stand where ----------

let WORLD = null; // (the world as hear() last saw it: its lots, its land and what stands about, for a cell's card)
const RULES = 'malkuth.city.rules'; // (this browser's note that it's taken down what stood where the rules now say it mayn't)
let SWEPT = (() => { try { return localStorage.getItem(RULES) === '1'; } catch { return false; } })();
let READY_AT = null;
/** The squares a house stands on now, of what stands about (the world's decor): not one where you've built. */
const housesOf = (decor) => (decor || []).filter((d) => d.type === 'house' && !underItem(d.gx, d.gy)).map((d) => [Math.floor(d.gx), Math.floor(d.gy)]);
/** Why it (a building as kept) mayn't stand where it is, the land as it is (or with a cell zoned over: { key, zone }); or null. */
const standsWhy = (it, plots, houses, over = null) => (laid(it.kind) ? null : landWhy(it.kind, titleOf(it.kind), boxOf(it), plots, houses, over));
/** Cell (ci, cj)'s lawn, its ten squares a side: [x0, y0, x1, y1]. */
const lawnOf = (ci, cj) => [ci * CELL - 4, cj * CELL - 4, ci * CELL + 6, cj * CELL + 6];
const COUNTS = ['', '', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
/** "your café, two pylons and a bus stop": a few buildings' titles, run together, each kind once and counted. */
const titled = (list) => {
  const n = new Map();
  for (const [, it] of list) n.set(it.kind, (n.get(it.kind) || 0) + 1);
  const t = [...n].map(([kind, k]) => (k > 1 ? `${COUNTS[k] || k} ${titleOf(kind).toLowerCase().replace(/y$/, 'ie')}s` : titleOf(kind).toLowerCase()));
  return `your ${t.length > 1 ? `${t.slice(0, -1).join(', ')} and ${t[t.length - 1]}` : t[0]}`;
};

/**
 * The card for the cell at map point at, where nothing's built to click (the world asks theme.groundItem): a suburb's,
 * the country's or an industrial estate's, with its Zone row; { cell: its zone's key, title, says, zones: [{ id, label,
 * on, down: what zoning it so takes down ({ what, back: tickets }) or null }] }. null on a street, in the park, on a
 * block (its own card has its Zone row) or off the land.
 */
function cellInfo(at) {
  const w = WORLD;
  if (!at || !w?.land || HIDE) return null;
  const [x, y] = [Math.floor(at[0]), Math.floor(at[1])];
  if (isStreet(x, y) || inPark(x, y) || !w.tiles?.get(`${x},${y}`)) return null;
  for (const p of w.plots?.values?.() || []) if (x >= p.ox && x < p.ox + BLOCK && y >= p.oy && y < p.oy + BLOCK) return null;
  const [ci, cj] = cellAt(x, y);
  const key = cellKey(ci, cj);
  const works = worksAt(x, y);
  const built = builtAt(x, y, { key, zone: 'downtown' }); // (what it'd be, not zoned industrial)
  const lawn = lawnOf(ci, cj);
  const here = [...ITEMS].filter(([, it]) => !laid(it.kind) && overlaps(boxOf(it), lawn));
  const houses = housesOf(w.decor);
  const down = (zone) => {
    const near = zone === 'industry' ? houses.filter(([hx, hy]) => !overlaps([hx, hy, hx + 1, hy + 1], lawn)) : houses; // (its own go)
    const gone = here.filter(([, it]) => standsWhy(it, w.plots, near, { key, zone }));
    return gone.length ? { what: titled(gone), back: gone.reduce((n, [, it]) => n + priceOf(it.kind), 0) } : null;
  };
  const title = works ? 'Industrial estate' : built == null ? 'Country' : 'Suburb';
  const wet = riverCell(ci); // (the river runs through it: never an estate)
  const says = (works ? 'Fenced hardstanding with lorries in its bays: room for heavy industry (a nuclear plant, gasholders, container yards, substations, turbines)'
    : built == null ? `Fields${farmOf(ci, cj) ? ' and a farm' : ''}, out past the suburbs`
      : built < 1 ? `Its houses going up: ${Math.round(built * 100)}% built` : 'Houses along its streets')
    + (wet ? '; the river runs through it, so never an industrial estate' : '');
  return {
    cell: key, title, says,
    zones: [
      { id: 'downtown', label: built == null ? 'Country' : 'Residential', on: !works, down: works ? down('downtown') : null },
      ...(wet ? [] : [{ id: 'industry', label: 'Industrial', on: works, down: works ? null : down('industry') }]),
    ],
  };
}

/**
 * Zones the cell kept as key ('cell:ci,cj') for zone ('downtown': back to its houses or fields; 'industry': an estate),
 * and takes down what you'd built there that mayn't stand on it now (its tickets back). Returns what to tell you, or
 * null if nothing changed.
 */
function zoneCell(key, zone) {
  const m = /^cell:(-?\d+),(-?\d+)$/.exec(key || '');
  if (!m || !WORLD?.land) return null;
  const [ci, cj] = [Number(m[1]), Number(m[2])];
  const card = cellInfo([ci * CELL + 0.5, cj * CELL + 0.5]);
  if (!card?.zones.some((z) => z.id === zone) || !chooseZone(key, zone)) return null; // (one it can be zoned: not an estate on the river)
  const lawn = lawnOf(ci, cj);
  const houses = zone === 'industry' ? housesOf(WORLD.decor).filter(([hx, hy]) => !overlaps([hx, hy, hx + 1, hy + 1], lawn)) : housesOf(WORLD.decor);
  const gone = [...ITEMS].filter(([, it]) => !laid(it.kind) && overlaps(boxOf(it), lawn) && standsWhy(it, WORLD.plots, houses));
  if (gone.length) removeItems(gone.map(([id]) => id));
  const country = card.zones[0].label === 'Country';
  const said = zone === 'industry' ? `Zoned industrial: an industrial estate goes up in place of its ${country ? 'fields' : 'houses'}`
    : country ? 'Back to country: its fields come back' : 'Zoned residential again: its houses come back';
  return gone.length ? `${said}. Took down ${titled(gone)} (+${gone.reduce((n, [, it]) => n + priceOf(it.kind), 0)} 🎟)` : said;
}

/**
 * Once in this browser, as the rules come in: what you'd built where they say it mayn't stand comes down, its tickets
 * back. Only once the world knows it all (every page's buildings and zones, the lots, the day's hours, and the land
 * laid from them) and a few seconds on, so never on a guess. After that only zoning a cell takes anything down: the
 * suburbs growing out over a wind turbine leave it be.
 */
function sweepOnce(w) {
  if (SWEPT) return;
  if (!SINK || !zonesHeard() || w.date == null || !w.land || w.lots == null) { READY_AT = null; return; }
  if (READY_AT == null) READY_AT = (w.t || 0) + 5;
  if ((w.t || 0) < READY_AT) return;
  SWEPT = true;
  try { localStorage.setItem(RULES, '1'); } catch { /* no storage: again next time */ }
  const houses = housesOf(w.decor);
  const gone = [...ITEMS].filter(([, it]) => standsWhy(it, w.plots, houses)).map(([id]) => id);
  if (gone.length) removeItems(gone);
}

/** Why squares box can't be built on for the agents' sake: a project's block there, or a tower out on the lawns; or null. */
function clash(box, plots) {
  for (const p of plots.values()) if (overlaps(box, [p.ox, p.oy, p.ox + BLOCK, p.oy + BLOCK])) return `That's ${p.name}'s block`;
  for (const p of plots.values()) { // (and a tower out on the lawns: one gone up past its block's ten, or left standing there)
    for (const o of p.ents || []) {
      if (o.gx != null && o.station != null && overlaps(box, towerBox(o))) { const n = o.a?.title || o.a?.name; return n ? `That's ${trunc(n, 30)}'s tower` : "That's a tower"; }
    }
  }
  return null;
}

/** Whether a project's block can go up with its corner at (ox, oy): not where you've built. */
function lotClear(ox, oy) {
  const occ = occupied();
  for (let x = ox; x < ox + BLOCK; x++) for (let y = oy; y < oy + BLOCK; y++) if (occ.has(sq(x, y))) return false;
  const block = [ox, oy, ox + BLOCK, oy + BLOCK]; // (and what's kept but not drawn here: its ground's still taken)
  return !hiddenGround().some((b) => overlaps(b, block));
}

/** Puts up item ({ kind }) at spot, or moves it ({ id }) there (facing the street there, unless turned on the way). Returns its id, or null. */
function placeItem(item, spot) {
  if (item.id) {
    const it = ITEMS.get(item.id);
    if (!it) return null;
    if (laid(it.kind)) return null; // (track isn't moved: it's taken up and laid again)
    STORE.set(item.id, { kind: STORE.items.get(item.id).kind, at: [spot[0], spot[1]], built: sinceOf(it), ...facing(it.kind, spot, item.side, it.side), rev: wall() }); // (kept as the kind it was built as)
    return item.id;
  }
  const rule = ruleOf(item.kind); // (a sheet's piece: its City piece's rules, kept as the kind it's built as)
  if (!rule) return null;
  if (laid(rule)) return layItems(item, [{ at: spot, ok: true }])[0] || null;
  if (priceOf(rule) > tickets().have) return null;
  return STORE.put({ kind: item.kind, at: [spot[0], spot[1]], ...facing(rule, spot, item.side) }); // (the tickets count from the first build: here or the park's)
}
/** Turns one with a front a quarter round (its menu: Turn): whether it did. */
function turnItem(id) {
  const it = ITEMS.get(id);
  if (!it || !KINDS[it.kind]?.turns) return false;
  STORE.set(id, { ...STORE.items.get(id), side: ((it.side ?? 0) + 1) % 4, rev: wall() }); // (kept as the kind it was built as)
  return true;
}
/**
 * Takes building id down: its tickets come back, and what it took in is kept. A square of track on a street comes up
 * with the rest of its crossing (no line ends in the road).
 */
function removeItem(id) {
  const it = ITEMS.get(id);
  if (!it) return false;
  if (laid(it.kind)) { const p = partnerOf(...it.at); if (p && trackAt(...p)) return removeItems([id, trackAt(...p)]); }
  return STORE.remove(id);
}
/**
 * Takes ids down at once (a whole line of track, or a run of it taken up), each one's tickets back. What they'd
 * taken in is kept, whole: their fractions add up, the extra going to the first, so track taken up a square at a
 * time loses none.
 */
const removeItems = (ids) => STORE.removeMany(ids);
/**
 * Lays item (track) on each of tiles that can take it (siteAt's, for a drag), as far as the tickets go: the new ids.
 * up: takes up the squares of it tiles found instead (a Ctrl-drag's): their ids.
 */
function layItems(item, tiles, { up = false } = {}) {
  const rule = ruleOf(item?.kind);
  if (!laid(rule)) return [];
  if (up) {
    const ids = (tiles || []).filter((t) => t.ok && t.id && ITEMS.get(t.id)?.kind === rule).map((t) => t.id);
    return ids.length && removeItems(ids) ? ids : [];
  }
  const todo = (tiles || []).filter((t) => t.ok && !occupied().has(sq(t.at[0], t.at[1])));
  return STORE.lay(item.kind, todo.map((t) => t.at)); // (as far as the tickets go: public/items.js)
}
/** The squares of track id is a square of: its whole line (their ids); anything else, itself. */
const walkwayOf = (id) => { const it = ITEMS.get(id); if (!it) return []; if (!laid(it.kind)) return [id]; return lineAt(...it.at)?.ids.filter(Boolean) || [id]; };
/** What of yours is laid on the ground at map point at (a square of track), as the app shows it; or null. */
function groundItem(at) {
  if (HIDE || !at) return null;
  const id = trackAt(Math.floor(at[0]), Math.floor(at[1]));
  return id ? itemInfo(id) : null;
}
// what the lines of what it does (does.js) read of what it shows now: who's at work and finished (the town pulse, as
// the stadium has it), who's sat at a café, a station's board, the stops, the yards' lorries, the grid, the railway
const LIVE = {
  busy: () => SCORE[0],
  done: () => SCORE[1],
  seated: (id) => regulars(id, wall()).filter((r) => !r.leaving),
  board: () => listed(),
  stop: (id) => { const what = KINDS[ITEMS.get(id)?.kind]?.stop; return what ? stopsFor(what).findIndex((s) => s.id === id) : -1; },
  loading: (id) => YARD_CALLS.has(id),
  links: (id) => linksOf(id).length,
  line: (id) => powerState().lines.get(id),
  fed: (id) => (powerState().sources.get(id) || []).length,
  train: (id) => { const it = ITEMS.get(id); const line = it ? lineAt(...it.at) : null; return { line, train: line ? trainOf(line) : null }; },
};
/**
 * A building as the app shows it: { id, kind, title, price, ride, takings (whole tickets so far), rate (an hour, now),
 * turns, side, turnTip (what Turn does to it), does (what it does: the worn sheet's line, does.js), says (what it shows
 * now, its card's live line) }.
 */
function itemInfo(id) {
  const it = ITEMS.get(id);
  if (!it) return null;
  const now = wall();
  const K = KINDS[it.kind];
  const said = shownBy().doesOf(STORE.items.get(id), worn()?.id || CITY); // (what it does, and what it shows now)
  const does = said ? { does: said.does } : {};
  if (K.laid) { // (a square of track: and the line it's on, every square of it, end to end; what its card says of its train)
    const run = (lineAt(...it.at)?.ids || [id]).map((w) => ITEMS.get(w)).filter(Boolean);
    const price = priceOf(it.kind);
    const title = it.art ? shownBy().nameOf(STORE.items.get(id), worn()?.id || CITY) : titleOf(it.kind);
    return { id, kind: it.kind, title, price, ride: false, takings: Math.floor(takenBy(price, sinceOf(it), now)), rate: rateBy(price, sinceOf(it), now),
      laid: true, ...does, says: said?.now?.(id, LIVE) || '', run: { n: run.length, price: run.length * price, takings: Math.floor(run.reduce((n, w) => n + takenBy(price, sinceOf(w), now), 0)),
        rate: run.reduce((n, w) => n + rateBy(price, sinceOf(w), now), 0) } };
  }
  const title = it.art ? shownBy().nameOf(STORE.items.get(id), worn()?.id || CITY) : titleOf(it.kind); // (a sheet's piece: its name there)
  const says = said?.now?.(id, LIVE) || '';
  return { id, kind: it.kind, title, price: priceOf(it.kind), ride: false, takings: Math.floor(takenBy(priceOf(it.kind), sinceOf(it), now)),
    rate: rateBy(priceOf(it.kind), sinceOf(it), now),
    ...(K.turns ? { turns: true, side: it.side ?? 0, turnTip: K.paint ? 'A quarter round: its band in the next colour' : 'A quarter round: to face another way' } : {}),
    ...does,
    ...(says ? { says } : {}) };
}
const turns = (kind) => !!KINDS[ruleOf(kind)]?.turns;
/** Shows what you've built, or hides it for a view of the work alone. */
function showItems(on) { if (HIDE === !on) return; HIDE = !on; changed(); }
/** Whether a house, tree or street light at (gx, gy) stands where you've built (it gives way). */
const underItem = (gx, gy) => !HIDE && occupied().has(sq(Math.floor(gx), Math.floor(gy)));

// ---------- drawing them (each in its own frame: frame.js) ----------

const lit = () => DARK > 0.3;
const GLASS = () => (lit() ? '#ffd98a' : dim('#7fa6c2'));
const PAINTS = ['#c0392b', '#2e6fbf', '#5a8f4e', '#d9a13b', '#7d4f9e'];
const WALLS = ['#a65e44', '#d8ccb4', '#c9d4dc', '#8c6f5a', '#e2c7b8'];
const paintOf = (id, list, k = 0) => list[(hash(String(id)) >>> k) % list.length];

/** A tree (its middle at u, v in the frame): a trunk and a round crown, swaying a little. */
function tree(ctx, f, u, v, s, t) {
  const [x, y] = iso(...f(u, v));
  softShadow(ctx, x + 4 * s, y, 14 * s, 6 * s, 0.32 * (1 - DARK * 0.6));
  rr(ctx, x - 2 * s, y - 13 * s, 4 * s, 13 * s, 1.5 * s, dim('#6b4a33'));
  const sway = Math.sin(t * 0.8 + u * 3 + v) * 0.6;
  ellipse(ctx, x + sway * 0.5, y - 22 * s, 12 * s, 11 * s, dim('#3f7d3a'));
  ellipse(ctx, x - 4 * s + sway, y - 26 * s, 8 * s, 7 * s, dim('#4f9446'));
  ellipse(ctx, x + 3 * s + sway, y - 29 * s, 6 * s, 5 * s, dim('#68ad58'));
}
/** A bench in the frame, its seat along u from u0 to u1 at v, its back toward +v. */
function bench(ctx, f, u0, u1, v) {
  fbox(ctx, f, u0, v, u1, v + 0.08, 3.5, faceCols(dim('#8a5a3a')));
  fbox(ctx, f, u0, v + 0.08, u1, v + 0.11, 7, faceCols(dim('#6f4a30')));
}

/** The parts of one, each [how far back it stands (v), draw]: drawn the far ones first, as it faces. */
const PARTS = {
  busstop(ctx, f, side, t, id) {
    const glass = lit() ? 'rgba(255,236,190,0.45)' : 'rgba(170,205,225,0.45)';
    const steel = dim('#5d6470');
    return [
      [0.4, () => { fbox(ctx, f, 0.18, 0.36, 0.82, 0.39, 15, { top: glass, left: glass, right: glass }); }], // (its glass back)
      [0.3, () => bench(ctx, f, 0.28, 0.72, 0.24)],
      [0.2, () => {
        ctx.strokeStyle = steel;
        ctx.lineWidth = 1.6;
        for (const u of [0.18, 0.82]) for (const v of [0.1, 0.38]) fline(ctx, f, [u, v, 0], [u, v, 15]);
        fbox(ctx, f, 0.14, 0.06, 0.86, 0.42, 2, faceCols(dim('#e8e4da')), 15); // (the roof)
        if (lit()) glow(ctx, ...iso(...f(0.5, 0.24), 12), 22, `rgba(255,220,150,${0.35 * DARK})`);
      }],
      [0.05, () => { // (the stop's sign on its pole by the kerb: a blue plate, a white B on it)
        ctx.strokeStyle = steel;
        ctx.lineWidth = 1.6;
        fline(ctx, f, [0.93, 0.08, 0], [0.93, 0.08, 25]);
        const [sx, sy] = iso(...f(0.93, 0.08), 30);
        rr(ctx, sx - 5, sy - 6, 10, 11, 2, dim('#2e6fbf'));
        rr(ctx, sx - 5, sy - 6, 10, 3, [2, 2, 0, 0], dim('#f6c343'));
        ctx.fillStyle = dim('#ffffff');
        ctx.font = `800 7px ${SANS}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('B', sx, sy + 1.5);
      }],
    ];
  },
  shop(ctx, f, side, t, id) {
    const C = faceCols(dim(paintOf(id, WALLS)));
    const sign = dim(paintOf(id, PAINTS, 5));
    return [
      [0.5, () => {
        fbox(ctx, f, 0.1, 0.12, 0.9, 0.9, 30, C);
        fbox(ctx, f, 0.08, 0.1, 0.92, 0.92, 2.5, faceCols(dim('#6b6f78')), 30); // (the parapet)
        // its upper windows, on the faces toward you
        const [a, b] = [f(0.1, 0.12), f(0.9, 0.9)];
        const [x1, y1] = [Math.max(a[0], b[0]), Math.max(a[1], b[1])];
        const [x0, y0] = [Math.min(a[0], b[0]), Math.min(a[1], b[1])];
        for (const k of [0.25, 0.6]) {
          quadOnY(ctx, y1, x0 + (x1 - x0) * k, x0 + (x1 - x0) * (k + 0.18), 20, 27, GLASS());
          quadOnX(ctx, x1, y0 + (y1 - y0) * k, y0 + (y1 - y0) * (k + 0.18), 20, 27, GLASS());
        }
        // its front: the shop window, the door, its sign over them
        onFace(ctx, f, side, 0.12, 0.18, 0.62, 3, 13, GLASS());
        onFace(ctx, f, side, 0.12, 0.68, 0.84, 0, 12, dim('#4a3a2c'));
        onFace(ctx, f, side, 0.12, 0.14, 0.86, 14.5, 18.5, sign);
        if (side < 2) { // (and its awning, striped, out over the pavement)
          for (let i = 0; i < 6; i++) {
            const [u0, u1] = [0.16 + i * 0.113, 0.16 + (i + 1) * 0.113];
            poly(ctx, [iso(...f(u0, 0.12), 14), iso(...f(u1, 0.12), 14), iso(...f(u1, -0.06), 9.5), iso(...f(u0, -0.06), 9.5)], i % 2 ? dim('#f4f1ea') : sign);
          }
          if (lit()) glow(ctx, ...iso(...f(0.4, 0.05), 6), 26, `rgba(255,210,130,${0.3 * DARK})`);
        }
      }],
    ];
  },
  cafe(ctx, f, side, t, id) {
    const C = faceCols(dim(paintOf(id, ['#e8dcc4', '#c9d4dc', '#d6dcc6', '#e2c7b8'])));
    const awning = dim(paintOf(id, PAINTS, 3));
    const who = regulars(id, wall()); // (a figure for each agent at work: cafe.js)
    const table = (i) => () => {
      const [u, v] = TABLES[i];
      const [gx, gy] = f(u, v);
      const [x, y] = iso(gx, gy);
      softShadow(ctx, x + 2, y, 10, 4, 0.3 * (1 - DARK * 0.6));
      const near = atTable(ctx, f, i, who); // (its chairs, either side, and who's sat in them or on the way)
      near.push([gx + gy, () => {
        ctx.strokeStyle = dim('#3d434e');
        ctx.lineWidth = 1.2;
        fline(ctx, f, [u, v, 0], [u, v, 20]);
        ellipse(ctx, x, y - 6, 5, 2.2, dim('#e8e4da')); // (the table)
      }]);
      near.sort((a, b) => a[0] - b[0]);
      for (const [, draw] of near) draw();
      const [px, py] = iso(...f(u, v), 20);
      poly(ctx, [[px - 11, py + 4], [px, py - 3], [px + 11, py + 4]], awning); // (its parasol, over their heads)
      poly(ctx, [[px - 11, py + 4], [px, py + 6], [px + 11, py + 4]], faceCols(awning).right);
    };
    return [
      [0.65, () => {
        fbox(ctx, f, 0.1, 0.42, 0.9, 0.92, 19, C);
        fbox(ctx, f, 0.08, 0.4, 0.92, 0.94, 2, faceCols(dim('#7d4f3a')), 19);
        onFace(ctx, f, side, 0.42, 0.16, 0.84, 2, 13, GLASS());
        if (side < 2) inWindow(ctx, f, 0.42, 2, who); // (two more in the window, behind the glass)
        onFace(ctx, f, side, 0.42, 0.16, 0.84, 2, 3.2, dim('#7d4f3a')); // (its sill)
        for (const u of [0.38, 0.62]) onFace(ctx, f, side, 0.42, u - 0.012, u + 0.012, 2, 13, dim('#3d434e')); // (its mullions)
        if (side < 2) {
          poly(ctx, [iso(...f(0.12, 0.42), 15), iso(...f(0.88, 0.42), 15), iso(...f(0.88, 0.3), 12), iso(...f(0.12, 0.3), 12)], awning);
          if (lit()) glow(ctx, ...iso(...f(0.5, 0.35), 8), 30, `rgba(255,214,140,${0.3 * DARK})`);
        }
      }],
      [0.2, table(0)],
      [0.18, table(1)],
    ];
  },
  pocket(ctx, f, side, t, id) {
    const hedge = faceCols(dim('#3f7d3a'));
    return [
      [1.9, () => { fbox(ctx, f, 0.05, 1.88, 1.95, 1.95, 5, hedge); fbox(ctx, f, 1.88, 0.05, 1.95, 1.88, 5, hedge); }], // (its hedge's back)
      [1.4, () => tree(ctx, f, 0.5, 1.45, 1.0, t)],
      [1.35, () => tree(ctx, f, 1.5, 1.4, 0.85, t)],
      [0.9, () => bench(ctx, f, 0.25, 0.75, 0.9)],
      [0.55, () => tree(ctx, f, 1.45, 0.5, 0.95, t)],
      [0.1, () => { // (its hedge's front, open at the middle of each side toward you)
        fbox(ctx, f, 0.05, 0.05, 0.8, 0.12, 5, hedge);
        fbox(ctx, f, 1.2, 0.05, 1.95, 0.12, 5, hedge);
        fbox(ctx, f, 0.05, 0.12, 0.12, 0.8, 5, hedge);
        fbox(ctx, f, 0.05, 1.2, 0.12, 1.88, 5, hedge);
      }],
    ];
  },
  fountain(ctx, f, side, t, id) {
    const [cx, cy] = f(1, 1);
    return [
      [1.75, () => { for (const [u, v] of [[0.25, 1.75], [1.75, 1.75]]) planter(ctx, f, u, v); }],
      [1.0, () => {
        ring(ctx, cx, cy, 0, 0.62, dim('#b9b2a2'));
        ring(ctx, cx, cy, 3, 0.62, dim('#cfc8b8'));
        ring(ctx, cx, cy, 3, 0.52, dim(lit() ? '#3a6f9a' : '#5aa0cf'));
        // the jet in the middle, rising and falling back
        const [jx, jy] = iso(cx, cy, 3);
        rr(ctx, jx - 2, jy - 10, 4, 10, 1.5, dim('#b9b2a2'));
        const h = 22 + Math.sin(t * 3) * 3;
        ctx.strokeStyle = lit() ? 'rgba(200,230,255,0.75)' : 'rgba(235,248,255,0.85)';
        ctx.lineWidth = 1.4;
        for (const k of [-1, -0.5, 0.5, 1]) {
          ctx.beginPath();
          ctx.moveTo(jx, jy - 10);
          ctx.quadraticCurveTo(jx + k * 10, jy - 10 - h, jx + k * 22, jy - 2 + Math.abs(k) * 2);
          ctx.stroke();
        }
        if (lit()) glow(ctx, jx, jy - 8, 34, `rgba(140,200,255,${0.3 * DARK})`);
      }],
      [0.25, () => { for (const [u, v] of [[0.25, 0.25], [1.75, 0.25]]) planter(ctx, f, u, v); }],
    ];
  },
  station(ctx, f, side, t, id) {
    const C = faceCols(dim('#e2d6bf'));
    const roof = faceCols(dim('#5d6b7a'));
    const line = dim(paintOf(id, PAINTS)); // (its line's colour: the band along its front, its canopy's edge)
    const glass = lit() ? 'rgba(255,236,190,0.5)' : 'rgba(170,205,225,0.5)';
    return [
      [1.4, () => {
        fbox(ctx, f, 0.15, 0.85, 1.85, 1.85, 24, C);
        fbox(ctx, f, 0.1, 0.8, 1.9, 1.9, 3, roof, 24);
        // its windows all round, on the faces toward you, and its front: tall windows, the doors, its line's band
        const [a, b] = [f(0.15, 0.85), f(1.85, 1.85)];
        const [x0, y0, x1, y1] = [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])];
        for (const k of [0.15, 0.45, 0.75]) {
          quadOnY(ctx, y1, x0 + (x1 - x0) * k, x0 + (x1 - x0) * (k + 0.12), 6, 17, GLASS());
          quadOnX(ctx, x1, y0 + (y1 - y0) * k, y0 + (y1 - y0) * (k + 0.12), 6, 17, GLASS());
        }
        for (const u of [0.3, 0.55, 1.3, 1.55]) onFace(ctx, f, side, 0.85, u, u + 0.15, 4, 18, GLASS());
        onFace(ctx, f, side, 0.85, 0.85, 1.15, 0, 14, dim('#4a3a2c'));
        onFace(ctx, f, side, 0.85, 0.15, 1.85, 19, 22, line);
        // the clock turret over its doors
        fbox(ctx, f, 0.8, 1.0, 1.2, 1.4, 16, C, 27);
        fbox(ctx, f, 0.76, 0.96, 1.24, 1.44, 3, roof, 43);
        clock(ctx, f, side, 1.0, 1.0, 35);
        if (lit()) glow(ctx, ...iso(...f(1, 0.9), 10), 40, `rgba(255,214,140,${0.3 * DARK})`);
      }],
      [0.45, () => { // (its canopy over the pavement in front, on its posts, where the buses stop; the departures board between them)
        ctx.strokeStyle = dim('#5d6470');
        ctx.lineWidth = 1.6;
        for (const u of [0.3, 1.0, 1.7]) fline(ctx, f, [u, 0.18, 0], [u, 0.18, CANOPY]);
        departures(ctx, f, side);
        fbox(ctx, f, 0.2, 0.12, 1.8, 0.85, 1.5, { top: glass, left: line, right: line }, CANOPY);
        if (lit()) glow(ctx, ...iso(...f(1, 0.5), 12), 34, `rgba(255,220,150,${0.3 * DARK})`);
      }],
    ];
  },
  stadium(ctx, f, side, t, id) { return [[1.5, () => drawStadium(ctx, f(1.5, 1.5), t, id)]]; },
  ...INDUSTRY_PARTS,
  ...INFRA_PARTS,
  mast(ctx, f, side, t, id) {
    const H = 150;
    return [
      [0.5, () => {
        fbox(ctx, f, 0.12, 0.12, 0.88, 0.88, 3, faceCols(dim('#a9a59b')));
        fbox(ctx, f, 0.55, 0.6, 0.85, 0.85, 10, faceCols(dim('#d8d4ca')), 3); // (its hut)
        ctx.strokeStyle = dim('#c0392b');
        ctx.lineWidth = 1.3;
        const legs = [[0.25, 0.25], [0.75, 0.25], [0.75, 0.75], [0.25, 0.75]];
        const top = (u, v) => [0.5 + (u - 0.5) * 0.15, 0.5 + (v - 0.5) * 0.15];
        for (const [u, v] of legs) fline(ctx, f, [u, v, 3], [...top(u, v), H]);
        // its braces, red and white by turns, zigzag up the two faces toward you
        ctx.lineWidth = 0.8;
        for (let z = 3, i = 0; z < H - 8; z += 14, i++) {
          const k0 = 1 - (z - 3) / (H - 3) * 0.85;
          const k1 = 1 - (z + 14 - 3) / (H - 3) * 0.85;
          const p = (u, v, k) => [0.5 + (u - 0.5) * k, 0.5 + (v - 0.5) * k];
          ctx.strokeStyle = dim(i % 2 ? '#f4f1ea' : '#c0392b');
          fline(ctx, f, [...p(0.25, 0.25, k0), z], [...p(0.75, 0.25, k1), z + 14]);
          fline(ctx, f, [...p(0.25, 0.75, k0), z], [...p(0.25, 0.25, k1), z + 14]);
        }
        for (const z of [70, 100]) { const [dx, dy] = iso(...f(0.5, 0.42), z); ellipse(ctx, dx, dy, 4.5, 5.5, dim('#e8e4da')); } // (its dishes)
        const [tx, ty] = iso(...f(0.5, 0.5), H + 3);
        const on = Math.sin(t * 2.2 + (hash(String(id)) % 7)) > -0.2;
        ellipse(ctx, tx, ty, 2.2, 2.2, on ? '#ff4a3a' : dim('#a33a30'));
        if (on && DARK > 0.2) glow(ctx, tx, ty, 18, `rgba(255,74,58,${0.55 * DARK})`);
      }],
    ];
  },
};
const CANOPY = 20; // (a station's canopy's height: room under it for its departures board)
/**
 * A station's departures board, in its frame f, on its canopy's front posts: its case, and on its face toward
 * you (the front's, or with the station turned away, the back's: it's two-sided) the running agents (board.js).
 */
function departures(ctx, f, side) {
  const [u0, u1, v0, v1, z0, z1] = [0.24, 1.76, 0.165, 0.195, 2.5, CANOPY - 0.5]; // (its posts hold it: they're in it)
  fbox(ctx, f, u0, v0, u1, v1, z1 - z0, faceCols(dim('#2a2e36')), z0);
  const [x, y] = iso(...f(side < 2 ? u0 : u1, side < 2 ? v0 : v1), z1); // (its face's top left, as you see it)
  drawBoard(ctx, x, y, (u1 - u0) * 32, z1 - z0, side % 2 ? -0.5 : 0.5);
}

/** A clock face on its face v back from its front (its middle at u, z), where that face is toward you: the time now. */
function clock(ctx, f, side, v, u, z, r = 5) {
  if (side > 1) return;
  const [x, y] = iso(...f(u, v), z);
  ctx.save();
  ctx.translate(x, y);
  ctx.transform(1, side === 0 ? 0.5 : -0.5, 0, 1, 0, 0); // (the face's plane: along it, and up)
  ellipse(ctx, 0, 0, r, r, lit() ? '#fff4d8' : dim('#f4f1ea'));
  ctx.lineWidth = 1;
  ctx.strokeStyle = dim('#3d434e');
  ctx.stroke();
  const d = new Date(wall());
  const hand = (turns, len) => { const a = turns * Math.PI * 2 - Math.PI / 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len); ctx.stroke(); };
  hand(((d.getHours() % 12) + d.getMinutes() / 60) / 12, r * 0.55);
  hand(d.getMinutes() / 60, r * 0.8);
  ctx.restore();
}

/** A ring in the plane at height z round (gx, gy), filled. */
function ring(ctx, gx, gy, z, r, fill) {
  ctx.beginPath();
  for (let i = 0; i <= 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const [px, py] = iso(gx + Math.cos(a) * r, gy + Math.sin(a) * r, z);
    if (i) ctx.lineTo(px, py);
    else ctx.moveTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}
function planter(ctx, f, u, v) {
  fbox(ctx, f, u - 0.16, v - 0.16, u + 0.16, v + 0.16, 6, faceCols(dim('#b9b2a2')));
  const [x, y] = iso(...f(u, v), 6);
  ellipse(ctx, x, y - 4, 9, 6, dim('#447f3c'));
  ellipse(ctx, x - 2, y - 6, 5, 3.5, dim('#5c9a4c'));
}

/** Its ground, flat (a pocket park's lawn and path, a plaza's paving), before anything stands on it. */
function drawFloor(ctx, kind, f) {
  if (industryFloor(ctx, kind, f) || infraFloor(ctx, kind, f)) return;
  if (kind === 'pocket') {
    fslab(ctx, f, 0.04, 0.04, 1.96, 1.96, dim('#6fae5a'));
    fslab(ctx, f, 0.85, 0.04, 1.15, 1.96, dim('#d9d4c8'));
    fslab(ctx, f, 0.04, 0.85, 1.96, 1.15, dim('#d9d4c8'));
  } else if (kind === 'fountain') {
    fslab(ctx, f, 0.04, 0.04, 1.96, 1.96, dim('#d9d4c8'));
    ctx.strokeStyle = 'rgba(0,0,0,0.12)';
    ctx.lineWidth = 1;
    for (let k = 0.5; k < 2; k += 0.5) { fline(ctx, f, [k, 0.04, 0], [k, 1.96, 0]); fline(ctx, f, [0.04, k, 0], [1.96, k, 0]); }
  } else if (kind === 'shop' || kind === 'cafe' || kind === 'busstop') {
    fslab(ctx, f, 0.02, -0.02, 0.98, kind === 'busstop' ? 0.5 : 0.98, dim('#c9c4b8')); // (its pavement)
  } else if (kind === 'mast') fslab(ctx, f, 0.06, 0.06, 0.94, 0.94, dim('#b9b2a2'));
  else if (kind === 'station' || kind === 'stadium') {
    const n = sizeOf(kind);
    fslab(ctx, f, 0.03, -0.02, n - 0.03, n - 0.03, dim('#d0cabd'));
    ctx.strokeStyle = 'rgba(0,0,0,0.1)';
    ctx.lineWidth = 1;
    for (let k = 0.5; k < n; k += 0.5) { fline(ctx, f, [k, 0, 0], [k, n - 0.03, 0]); fline(ctx, f, [0.03, k, 0], [n - 0.03, k, 0]); }
  }
}

// ---------- the stadium: its bowl of stands round the pitch, floodlights at its corners, its scoreboard ----------

// what its crowd watches: Town flow's town pulse, each frame (hear); one that's just finished, a cheer; and a block
// that's just earned a landmark (landmarks.js), a cheer with a star
let PULSE = townPulse({ busy: BUSY, watch: watchLandmarks });
let CHEER = null; // { name, at, mark }: the last to finish (or the project that's earned a landmark), and when
let SCORE = [0, 0]; // (its scoreboard: at work, and finished)
const CHEER_MS = 12e3;
const ROAR_MS = 4e3; // (a cheer heard: not again for a while, as several finish together)
let heardCheer = -Infinity;
/**
 * What the world has each frame (the theme's backdropKey hears it): its agents' states, for the stadium's crowd; one
 * that's just finished, and a stadium standing, its cheer heard (from the nearest on the screen, else the first). And
 * each block's all-time agent time: a landmark just earned sets off fireworks over it, and the crowd cheers that too.
 */
function hear(w) {
  WORLD = w;
  sweepOnce(w);
  const was0 = CHEER;
  const { busy, done, agents, finished, landmarks } = PULSE(w); // (Town flow's town pulse: City's reactions below)
  for (const f of finished) CHEER = { name: f.name, at: wall() };
  for (const l of landmarks) CHEER = { name: l.name, at: wall(), mark: '★' };
  SCORE = [busy, done];
  atWork(busy); // (for the gasholders' bells, and how often lorries call at the yards)
  hearWork(busy); // (for the turbines' blades, the sites' cranes, the plants' steam)
  if (stirring(w.t)) w.wake?.(300); // (a rotor still slowing down once they've stopped: smooth till it's still)
  seat(agents, [...ITEMS].filter(([, it]) => it.kind === 'cafe').sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([id, it]) => ({ id, built: sinceOf(it) })), wall());
  post(agents, w.cam?.z ?? 1);
  if (CHEER === was0 || HIDE || CHEER.at - heardCheer < ROAR_MS) return;
  const stadiums = [...ITEMS.entries()].filter(([, it]) => it.kind === 'stadium')
    .map(([id, it]) => ({ id, ...heardAt(w, it.at[0] + 1.5, it.at[1] + 1.5) }));
  const s = stadiums.find((x) => x.seen) || stadiums[0];
  if (!s) return;
  heardCheer = CHEER.at;
  cue('cheer', s.seen ? s : { ...s, near: s.near * 0.5 }, hash(`${s.id}:${CHEER.at}`) % 9973); // (one off the screen: further off)
}
/**
 * The cheer going up now, if an agent's just finished (or a block's earned a landmark): { name, mark (✓, or ★ for a
 * landmark), k (1 as it starts, to 0 as it dies away) }, or null.
 */
const cheering = () => { const age = CHEER ? wall() - CHEER.at : Infinity; return age < CHEER_MS ? { name: CHEER.name, mark: CHEER.mark || '✓', k: 1 - age / CHEER_MS } : null; };

/** A stadium round map point (cx, cy): its floodlights, its scoreboard, its bowl, the pitch, the crowd. */
function drawStadium(ctx, [cx, cy], t, id) {
  const H = 26; // (its walls' height)
  const [R, r] = [1.4, 0.76]; // (its outer wall's radius, and its stands' inner rim's, in squares)
  const ell = (z, rad) => { const [x, y] = iso(cx, cy, z); return [x, y, rad * 32 * Math.SQRT2, rad * 16 * Math.SQRT2]; };
  const cheer = cheering();
  const on = lit() || !!cheer; // (its floodlights: on after dark, and for a cheer)
  const team = dim(paintOf(id, PAINTS));
  const light = ([gx, gy]) => {
    const [x, y] = iso(gx, gy);
    ctx.strokeStyle = dim('#5d6470');
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y - 92);
    ctx.stroke();
    rr(ctx, x - 8, y - 101, 16, 9, 1.5, dim('#3d434e'));
    for (const k of [-4.5, 0, 4.5]) ellipse(ctx, x + k, y - 96.5, 1.8, 1.8, on ? '#fffbe8' : dim('#c9cdd4'));
    if (on) glow(ctx, x, y - 96, 50, `rgba(255,250,225,${cheer ? 0.55 : 0.4 * DARK})`);
  };
  // its floodlights at its two side corners, either side of the bowl (at the back and front they'd stand in front of it)
  for (const c of [[cx - 1.35, cy + 1.35], [cx + 1.35, cy - 1.35]]) light(c);
  // the scoreboard at the back, over the stands: at work to finished, or who's just finished
  {
    const [x, y] = iso(cx - 0.75, cy - 0.75, H + 6);
    ctx.strokeStyle = dim('#5d6470');
    ctx.lineWidth = 2;
    for (const k of [-14, 14]) { ctx.beginPath(); ctx.moveTo(x + k, y + 22); ctx.lineTo(x + k, y); ctx.stroke(); }
    rr(ctx, x - 24, y - 16, 48, 18, 2, dim('#1d1f24'));
    ctx.fillStyle = cheer ? (Math.floor(t * 4) % 2 ? '#ffd34d' : '#fff4c8') : '#f6c343';
    ctx.font = `700 ${cheer ? 7 : 10}px ${SANS}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(cheer ? `${cheer.mark} ${trunc(cheer.name, 11)}` : `${SCORE[0]} – ${SCORE[1]}`, x, y - 6.5);
  }
  // the bowl: its outer wall, the front half (the back's behind it)
  const [ox, oy, orx, ory] = ell(0, R);
  ctx.beginPath();
  ctx.ellipse(ox, oy, orx, ory, 0, 0, Math.PI);
  ctx.lineTo(ox - orx, oy - H);
  ctx.ellipse(ox, oy - H, orx, ory, 0, Math.PI, 0, true);
  ctx.closePath();
  const g = ctx.createLinearGradient(ox - orx, 0, ox + orx, 0);
  g.addColorStop(0, dim('#e2ddd2'));
  g.addColorStop(1, dim('#a9a59b'));
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.12)';
  ctx.lineWidth = 1;
  for (let a = 0.15; a < Math.PI; a += 0.26) { // (its piers, round the wall)
    const px = ox + Math.cos(a) * orx;
    const py = oy + Math.sin(a) * ory;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px, py - H);
    ctx.stroke();
  }
  // its stands, round the top: tiers of seats in its colours, out from the rim of the opening down to the pitch
  const [tx, ty, trx, tr] = ell(H, R);
  ellipse(ctx, tx, ty, trx, tr, dim('#b9b2a2'));
  const tiers = 6;
  for (let i = 0; i < tiers; i++) {
    const k = 0.96 - (i * (0.96 - r / R)) / tiers;
    ellipse(ctx, tx, ty, trx * k, tr * k, i % 2 ? dim(team, 0.85) : faceCols(team).left);
  }
  const [ix, iy, irx, iry] = ell(H, r);
  ctx.save();
  ellipse(ctx, ix, iy, irx, iry, faceCols(team).right); // (the opening: the far stands, raked down to the pitch)
  ctx.clip();
  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 5; i++) { // (their tiers, stepping down)
    const [sx, sy, srx, sry] = ell(H - (i * (H - 4)) / 5, r * (1 - i * 0.04));
    ellipse(ctx, sx, sy, srx, sry);
    ctx.stroke();
  }
  const [px, py, prx, pry] = ell(4, r * 1.02);
  ellipse(ctx, px, py, prx, pry, dim(on && DARK > 0.3 ? '#6fbf5f' : '#5c9a4c'));
  for (let i = -3; i <= 3; i += 2) { // (its mown stripes)
    poly(ctx, [iso(cx + i * 0.12, cy - 1, 4), iso(cx + (i + 1) * 0.12, cy - 1, 4), iso(cx + (i + 1) * 0.12, cy + 1, 4), iso(cx + i * 0.12, cy + 1, 4)], 'rgba(255,255,255,0.07)');
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 1.2;
  poly(ctx, [iso(cx - 0.55, cy - 0.35, 4), iso(cx + 0.55, cy - 0.35, 4), iso(cx + 0.55, cy + 0.35, 4), iso(cx - 0.55, cy + 0.35, 4)]);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(...iso(cx, cy - 0.35, 4));
  ctx.lineTo(...iso(cx, cy + 0.35, 4));
  ctx.stroke();
  ctx.restore();
  // the crowd in the stands: a dot each, by its seat; on their feet, waving and flashing, for a cheer
  for (let i = 0; i < 90; i++) {
    const h = hash(`${id}:${i}`);
    const a = (h % 360) * (Math.PI / 180);
    const k = r / R + 0.04 + (((h >>> 9) % 100) / 100) * (0.9 - r / R);
    const jump = cheer && Math.sin(t * 9 + i) > 0 ? 2 * cheer.k : 0;
    const x = tx + Math.cos(a) * trx * k;
    const y = ty + Math.sin(a) * tr * k - jump;
    const flash = cheer && (h + Math.floor(t * 6)) % 17 === 0;
    ctx.fillStyle = flash ? '#ffffff' : dim(PAINTS[(h >>> 4) % PAINTS.length], 0.7);
    ctx.fillRect(Math.round(x - 1), Math.round(y - 2), 2, 2);
  }
  if (on && DARK > 0.2) glow(ctx, px, py, prx * 1.1, `rgba(255,250,220,${0.18 * DARK})`, 0.5);
}

// ---------- the footbridge: its stairs on the lawn either side, its deck over the street, the cars under it ----------

const DECK = 24; // (its deck's height: a van's twice, and some)
/** The frame along a footbridge: map point u across it (0 to 1) and v along it (0 to 4, its far end to its near one). */
const bridgeFrame = ([x, y], side) => (side === 1 ? (u, v) => [x + v, y + u] : (u, v) => [x + u, y + v]);
/**
 * Square j of a footbridge at, running side's way (0 and 3 its stairs, 1 and 2 its deck over the street): each is drawn
 * at its own depth, so a car under the deck is drawn before it and one past it after. Its hit box.
 */
function drawBridgePart(ctx, at, side, j, id) {
  const P = bridgeFrame(at, side);
  const q = (pts, fill) => poly(ctx, pts.map(([u, v, z]) => iso(...P(u, v), z)), fill);
  const [u0, u1] = [0.2, 0.8];
  const C = faceCols(dim('#b9b2a2'));
  const [long, end] = side === 1 ? [C.left, C.right] : [C.right, C.left]; // (its side toward you, and its ends' faces)
  const paint = dim(paintOf(id, PAINTS));
  const railing = (u, from, to) => { // (along u, from v (at z) to v (at z): posts and two rails)
    ctx.strokeStyle = paint;
    ctx.lineWidth = 1.2;
    for (let k = 0; k <= 2; k++) {
      const v = from[0] + ((to[0] - from[0]) * k) / 2;
      const z = from[1] + ((to[1] - from[1]) * k) / 2;
      fline(ctx, P, [u, v, z], [u, v, z + 7]);
    }
    fline(ctx, P, [u, from[0], from[1] + 7], [u, to[0], to[1] + 7]);
    ctx.lineWidth = 0.8;
    fline(ctx, P, [u, from[0], from[1] + 3.5], [u, to[0], to[1] + 3.5]);
  };
  if (j === 0) { // (the far stairs, up toward you: you see their side, and the wall at their top)
    railing(u0, [0, 0], [1, DECK]);
    q([[u1, 0, 0], [u1, 1, 0], [u1, 1, DECK]], long);
    q([[u0, 1, 0], [u1, 1, 0], [u1, 1, DECK], [u0, 1, DECK]], end);
    railing(u1, [0, 0], [1, DECK]);
  } else if (j === 3) { // (the near stairs, down toward you: their treads)
    railing(u0, [3, DECK], [4, 0]);
    q([[u0, 3, DECK], [u1, 3, DECK], [u1, 4, 0], [u0, 4, 0]], C.top);
    ctx.strokeStyle = 'rgba(0,0,0,0.16)';
    ctx.lineWidth = 1;
    for (let k = 1; k < 6; k++) fline(ctx, P, [u0, 3 + k / 6, DECK * (1 - k / 6)], [u1, 3 + k / 6, DECK * (1 - k / 6)]);
    q([[u1, 3, 0], [u1, 3, DECK], [u1, 4, 0]], long);
    railing(u1, [3, DECK], [4, 0]);
  } else { // (the deck, over the street)
    railing(u0, [j, DECK], [j + 1, DECK]);
    q([[u1, j, DECK - 3], [u1, j + 1, DECK - 3], [u1, j + 1, DECK], [u1, j, DECK]], long);
    q([[u0, j, DECK], [u1, j, DECK], [u1, j + 1, DECK], [u0, j + 1, DECK]], dim('#9aa1ab'));
    railing(u1, [j, DECK], [j + 1, DECK]);
    if (lit() && j === 1) glow(ctx, ...iso(...P(0.5, 2), DECK + 8), 26, `rgba(255,220,150,${0.25 * DARK})`);
  }
  const [x, y] = iso(...P(0.5, j + 0.5));
  return { x0: x - 32, y0: y - 16 - DECK - 10, x1: x + 32, y1: y + 16 };
}
/** Its shadow on the street under it, before anything stands. */
function bridgeShadow(ctx, at, side) {
  const P = bridgeFrame(at, side);
  const s = side === 1 ? [0.25, 0] : [0.3, 0]; // (the light from the upper left: it falls a little to the right)
  poly(ctx, [[0.2, 1], [0.8, 1], [0.8, 3], [0.2, 3]].map(([u, v]) => { const [gx, gy] = P(u, v); return iso(gx + s[0], gy + s[1]); }), `rgba(20,24,32,${0.2 * (1 - DARK * 0.6)})`);
}

/** One, at its spot, facing side: its hit box on the screen. */
function drawItem(ctx, kind, at, t, { id = '', side = 0, floor = true } = {}) {
  if (KINDS[kind]?.length) { // (a footbridge: its squares, far to near)
    if (floor) bridgeShadow(ctx, at, side);
    const hits = [0, 1, 2, 3].map((j) => drawBridgePart(ctx, at, side, j, id));
    return { x0: Math.min(...hits.map((h) => h.x0)), y0: Math.min(...hits.map((h) => h.y0)), x1: Math.max(...hits.map((h) => h.x1)), y1: Math.max(...hits.map((h) => h.y1)) };
  }
  const n = sizeOf(kind);
  const f = frameOf(at, n, side);
  if (floor) drawFloor(ctx, kind, f);
  const tall = KINDS[kind]?.tall ?? ({ busstop: 30, shop: 34, cafe: 24, pocket: 40, fountain: 34, mast: 156, station: 46, stadium: 102 }[kind] || 30);
  if (kind === 'shop' || kind === 'cafe') castShadow(ctx, at[0] + 0.12, at[1] + 0.12, 0.76, 0.76, tall * 0.7, 0.24 * (1 - DARK * 0.75));
  const parts = PARTS[kind]?.(ctx, f, side, t, id) || [];
  parts.sort((a, b) => (side < 2 ? b[0] - a[0] : a[0] - b[0])); // (the far ones first: the front's nearest you, or the back)
  for (const [, draw] of parts) draw();
  const [x, y] = iso(at[0] + n / 2, at[1] + n / 2);
  return { x0: x - n * 32, y0: y - n * 16 - tall, x1: x + n * 32, y1: y + n * 16 };
}

let ART = null; // (a sheet's drawing of its pieces: useItemArt)
let STREET_FOOT = true; // (whether a footbridge may cross a street, as well as the river: useItemArt)
/**
 * A sheet's drawing of its own pieces (art: (ctx, kind (its own, as kept or as its counterpart), at, t, { id, side, n,
 * rule (its City piece), floor }) -> its hit box, or null to leave it to City's drawing); none: City's.
 */
const useItemArt = (fn = null, { streetFootbridges = true } = {}) => { ART = fn; STREET_FOOT = streetFootbridges; };
/** Whether a footbridge (it: { at, side }) crosses a street (else the river): its middle's square. */
const overStreet = (it) => isStreet(...bridgeFrame(it.at, it.side ?? 0)(0.5, 1.5).map(Math.floor));
/** A piece as the worn sheet draws it (art: its own kind there, if it's not City's), else City's. */
const drawPiece = (ctx, kind, art, at, t, o = {}) => (art && ART?.(ctx, art, at, t, { ...o, n: sizeOf(kind), rule: kind })) || drawItem(ctx, kind, at, t, o);

/** What you've built, for the world to draw in among the rest (with the traffic: parkItems): [{ d, draw(ctx, t) -> hit }]. */
function builtItems() {
  if (HIDE) return [];
  const out = [];
  out.push(...(ART?.cables ? ART.cables() : cablePieces())); // (the cables strung between the pylons, in pieces, each at its own depth; or the sheet's own, its art.cables)
  for (const L of lineItems()) { // (by the railway: its sheds, its buffer stops, its crossings' barriers; a shed's card, its line's)
    const id = L.line.ids.find(Boolean);
    out.push({ d: L.d, draw: (ctx, t) => { const hit = L.draw(ctx, t); return hit && id ? { ...hit, item: itemInfo(id) } : hit; } });
  }
  for (const [id, it] of ITEMS) {
    if (KINDS[it.kind].laid) continue; // (track: laid on the ground, with it: rail.js)
    if (KINDS[it.kind].length) { // (a footbridge: each square at its own depth, past the cars under its deck: they're a square's depth on from its corner, less half a car; a sheet's, as it draws each)
      const s = it.at[0] + it.at[1];
      const own = it.art && ART;
      if (!own) out.push({ d: s, draw: (ctx) => { bridgeShadow(ctx, it.at, it.side ?? 0); return null; } });
      for (let j = 0; j < 4; j++) {
        const part = (ctx, t) => (own && ART(ctx, it.art, it.at, t, { id, side: it.side ?? 0, n: 1, rule: it.kind, part: j })) || drawBridgePart(ctx, it.at, it.side ?? 0, j, id);
        out.push({ d: s + j + 1.65, draw: (ctx, t) => ({ ...part(ctx, t), item: itemInfo(id) }) });
      }
      continue;
    }
    const n = sizeOf(it.kind);
    const f = frameOf(it.at, n, it.side ?? 0);
    if (!(it.art && ART)) out.push({ d: it.at[0] + it.at[1], draw: (ctx) => { drawFloor(ctx, it.kind, f); return null; } }); // (its ground, under all that stands near)
    out.push({ d: it.at[0] + it.at[1] + n, draw: (ctx, t) => ({ ...drawPiece(ctx, it.kind, it.art, it.at, t, { id, side: it.side ?? 0, floor: !!it.art }), item: itemInfo(id) }) });
  }
  return out;
}

/** While placing one: its ground, and it, faint, green where it can go. */
function drawGhost(ctx, e, spot, ok, o = {}) {
  const item = o.item;
  if (!item) return;
  const moving = item.id ? ITEMS.get(item.id) : null;
  const kind = moving?.kind || ruleOf(item.kind);
  const art = moving ? moving.art : item.kind !== kind ? item.kind : null; // (a sheet's piece: drawn as the sheet has it)
  if (!kind || !KINDS[kind] || !spot) return;
  if (laid(kind)) return drawRailGhost(ctx, o.res?.tiles ? o.res : { tiles: [{ at: spot, ok }], n: ok ? 1 : 0, ok, cost: priceOf(kind) }, priceOf(kind));
  const side = facing(kind, spot, item.side, moving?.side).side ?? 0;
  const [w, d] = footOf(kind, side);
  ctx.save();
  poly(ctx, [iso(spot[0], spot[1]), iso(spot[0] + w, spot[1]), iso(spot[0] + w, spot[1] + d), iso(spot[0], spot[1] + d)], ok ? 'rgba(110,230,120,0.22)' : 'rgba(240,90,80,0.22)');
  ctx.setLineDash([8, 5]);
  ctx.lineWidth = 2;
  ctx.strokeStyle = ok ? 'rgba(110,230,120,0.95)' : 'rgba(240,90,80,0.95)';
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha *= ok ? 0.7 : 0.45;
  drawGhostGrid(ctx, kind, spot, item.id); // (a pylon's cables, as it would be strung there: its arms that way)
  drawPiece(ctx, kind, art, spot, 0, { id: GRID.has(kind) ? 'ghost' : item.id || 'ghost', side }); // (on the grid: strung as its ghost would be)
  ctx.restore();
}

// ---------- where the buses and the lorries stop ----------

/**
 * The stops of yours by a street that what (buses, or lorries) call at, for traffic.js: [{ id, dir (the way its lane
 * runs past it), at (where along the street it stops), lane (its lane's line across it), kerb (the way to the stop
 * across the street: -1 or 1), size (its frontage along the street, in squares: where people wait, Town flow's
 * waiting.js) }]; a lorry's also how long it waits (dwell) and how long till the next (gap). One
 * facing no street has none.
 */
function stopsFor(what) {
  if (HIDE) return [];
  const out = [];
  for (const [id, it] of ITEMS) {
    if (KINDS[it.kind]?.stop !== what) continue;
    const n = sizeOf(it.kind);
    const side = it.side ?? 0;
    const [x, y] = it.at;
    const alongX = side === 0 || side === 2; // (its front on +y or -y: a street along x)
    const across = side === 0 ? y + n : side === 2 ? y - 1 : side === 1 ? x + n : x - 1; // (the street's square in front of it)
    const at = alongX ? x + n / 2 : y + n / 2;
    if (!(alongX ? isStreet(Math.floor(at), across) : isStreet(across, Math.floor(at)))) continue;
    const m = ((across % CELL) + CELL) % CELL; // (6: the street's first row or column, its lane heading W or S; 7: E or N)
    if (m !== 6 && m !== 7) continue;
    const dir = alongX ? (m === 6 ? 'W' : 'E') : (m === 6 ? 'S' : 'N');
    out.push({ id, dir, at, lane: across + 0.5, kerb: side < 2 ? -1 : 1, size: n, ...(what === 'lorry' ? { lorry: true, dwell: YARD_WAIT, gap: yardGap() } : {}) });
  }
  return out.sort((a, b) => (a.id < b.id ? -1 : 1));
}
/**
 * The stadiums standing, as the worn sheet draws them (under an era, its counterpart: a sumo ring), for the crowd out
 * of one when its cheer dies away (Town flow's walks.js crowdOut): [{ id, at, size }]. One kept, not drawn, has none.
 */
const stadiums = () => (HIDE ? [] : [...ITEMS].filter(([, it]) => it.kind === 'stadium').map(([id, it]) => ({ id, at: it.at, size: sizeOf('stadium') })));
/** The bus stops and stations by a street, for the buses. */
const busStops = () => stopsFor('bus');
/** The container yards by a street, for the lorries that call at them. */
const yardStops = () => stopsFor('lorry');

// (set from the tests: what's imported can't be assigned to)
const setWall = (v) => (wall = v);

export { STORE, HIDDEN, hiddenGround, hiddenItems, removeHidden, ruleOf, addKinds, reshow, useItemArt, KINDS, BLOCK, titleOf, priceOf, sizeOf, footOf, boxOf, ITEMS, TAKEN, adoptItems, syncItems, tickets, catalog, cantBuild,
  streetSide, bridgeSide, siteAt, lotClear, placeItem, turnItem, removeItem, removeItems, layItems, laysItem, walkwayOf, groundItem, itemInfo,
  cellInfo, zoneCell, sweepOnce,
  turns, showItems, underItem, frameOf, drawItem, builtItems, drawGhost, busStops, yardStops, stadiums, hear, cheering, DECK, setWall };

onWear(() => { PULSE = townPulse({ busy: BUSY, watch: watchLandmarks }); CHEER = null; SCORE = [0, 0]; heardCheer = -Infinity; WORLD = null; }); // (worn again: the stadium starts quiet)
