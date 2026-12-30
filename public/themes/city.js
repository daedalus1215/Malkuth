// The city: an isometric downtown of its own. A block for every project, with its headquarters, and a tower on it for
// every agent: the agent's own (its kind and crown, its model's band, its harness's sign, a beacon for its state),
// rising with the tokens it's used, at its tallest by two million, a crane on the roof while it works. A clock tower
// on the civic square in a park, a grid of streets with traffic on them (more as more agents work), little houses
// along them out in the suburbs (growing a cell at a time with all the agent time put in, over the days), and the
// country past them, fields and farms and lanes (any cell of which can be zoned industrial from its card: an industrial
// estate; what you may build where goes by the land, zoning.js); under the local hour's sky, with lit windows and
// street lights after dark. A tower's
// kind and crown can be chosen in its agent's panel (Change look, Change crown), and every page keeps to them. Build
// (B) puts up buildings of your own on the lawns, paid for in the park's tickets (one balance: the same work earns both).
// A block can be zoned industrial (its card's Zone row): its agents are works there, not towers (a factory, a power
// station, a refinery, a grain mill, a depot), their stacks rising with their tokens and smoking while they work, its
// headquarters a works office, its paving concrete, its car park a lorry yard; and lorries out on the streets. Its
// Build menu's Industry row has a freight railway too, laid across the lawns as the park's walkways are, and level
// crossings where it goes over a street, with a goods train along each line of it now and then. And each project's
// block earns landmarks with all the agent time spent on it, over the weeks (a statue, a clock arch, a garden court
// and a spire on its headquarters: landmarks.js), with fireworks over it the moment it does; its card says what's next.
// And the pylons, substations, turbines and nuclear plant you build carry power (power.js): a block the grid reaches is
// lit up after dark, more of its windows, its lobbies, floodlights up its crowns and street lights along its kerbs.
// And a river runs down through the country and the suburbs (river.js), off the island's edge in a waterfall, under
// steel truss bridges where the streets cross it (bridges.js), with cargo boats on it, more with more at work
// (boats.js). And a fire engine at an agent in error, a police car at one waiting on you, in from the edge to the kerb
// by its tower, their lights going till the state changes (emergency.js).
//
// The code is in themes/city/js/, a module per part of it (each says what it is at its head); this is the theme
// object the world sees, put together from them.
import { HARNESS, STATE, TOOL_ICON, BANDS, GROUND } from './city/js/palette.js';
import { drawSky, LOOK } from './city/js/light.js';
import { inkZoom } from '../fieldguide/ink.js';
import { drawGround, backdropKey } from './city/js/streets.js';
import { landOf } from './city/js/country.js';
import { drawEdges } from './city/js/island.js';
import { decorAt, drawDecor as decor, drawLamp as lamp, drawCenter } from './city/js/scenery.js';
import { drawBuilding as drawHQ, drawPlotShadow as hqShadow, drawSign, LADDER } from './city/js/tower.js';
import { stationAt, stationDepth, drawStation, drawTowerShadows, drawAgent, drawFootprint, noCutout, particle, drawOverlay, drawRings, layoutOverlays,
  drawFlag, changeLook, lookHas, blockClear, lookOf, agentSiteAt, moveAgent, agentFootprint, agentPlaceOf, restoreAgentPlace, agentFreeOf, clearFreePlace } from './city/js/skyline.js';
import { hearPower, powered, powerSays, REACHES } from './city/js/power.js';
import { ZONES, zoneOf, chooseZone } from './city/js/zones.js';
import { useItems } from '../townflow/index.js';
import { eraTheme } from './eras.js';
import { useRoster } from '../townflow/traffic.js';
import { keepRailway } from '../townflow/rail.js';
import { keepSupply } from '../townflow/power.js';
import { drawWorksOffice, drawWorksOfficeShadow, isWorks } from './city/js/works.js';
import { adoptItems, syncItems, tickets, catalog, cantBuild, siteAt, placeItem, turnItem, removeItem, itemInfo,
  turns, showItems, underItem, builtItems, drawGhost, hear, layItems, laysItem, removeItems, walkwayOf, groundItem, cellInfo, zoneCell, KINDS,
  hiddenItems, removeHidden, useItemArt, reshow, addKinds } from './city/js/build.js';
import { makeRomanSheet, dressedRoman, romanOwn, romanTown } from './city/roman/sheet.js';
import { ownKinds as romanOwnKinds } from './city/roman/build.js';
import { makeWesternSheet, dressedWestern, westernOwn, westernTown } from './city/western/sheet.js';
import { ownKinds as westernOwnKinds } from './city/western/build.js';
import { drawTrack, trackV, useRailArt } from './city/js/rail.js';
import { useTrainArt } from './city/js/train.js';
import { plotScenery } from './city/js/block.js';
import { landmarksOf, drawShows, useSparks } from './city/js/landmarks.js';
import { see, busyNow, trafficItems, trafficNow, rushing, ROSTER } from './city/js/traffic.js';
import { seeBridges, drawLow, bridgeItems, useBridges } from './city/js/bridges.js';
import { VOICES, AMBIENCE } from './city/js/sound.js';
import { DOES } from './city/js/does.js';
import { MAP_KEY } from './city/js/key.js';
import { drawCityArea } from './city/js/area.js';
import { useLook } from '../townflow/light.js';
import { setMaterials } from '../fieldguide/japan.js';

// (an agent's look's kind, for the power stations on the blocks zoned industrial: power.js)
useItems({ adopt: adoptItems, sync: syncItems }); // (the flow's store of built items, kept with the town as its city: build.js)
const kindOf = (e) => lookOf(e.id, e.station, e.plotKey ?? e.plot?.key, e.a?.key).kind;

const FAVICON = "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'>"
  + "<rect x='2' y='2' width='60' height='60' rx='12' fill='%2386c0ea'/>"
  + "<rect x='8' y='32' width='15' height='26' fill='%23a65e44'/><rect x='25' y='16' width='15' height='42' fill='%233f4d5c'/>"
  + "<rect x='42' y='26' width='14' height='32' fill='%23d8ccb4'/>"
  + "<g fill='%238fc1e3'><rect x='28' y='20' width='4' height='4'/><rect x='34' y='20' width='4' height='4'/><rect x='28' y='28' width='4' height='4'/>"
  + "<rect x='34' y='28' width='4' height='4'/><rect x='28' y='36' width='4' height='4'/><rect x='34' y='36' width='4' height='4'/></g>"
  + "<g fill='%23ffd98a'><rect x='11' y='37' width='3' height='4'/><rect x='17' y='37' width='3' height='4'/><rect x='11' y='45' width='3' height='4'/>"
  + "<rect x='46' y='31' width='3' height='4'/><rect x='51' y='39' width='3' height='4'/></g>"
  + "<path d='M32 16V6M24 7h24' stroke='%23f2b705' stroke-width='2.5' fill='none'/><path d='M44 7v6' stroke='%232e3440' stroke-width='1.2'/>"
  + '</svg>';

// City's sheet (ADR 0001: Town flow is the module, a sheet the adapter): its data, and its hooks, one group for each
// of Town flow's core features (townflow/theme.js FEATURES), which the flow puts together as the theme the world wears
const SHEET = {
  id: 'city',
  label: 'City',
  description: "A downtown that rises with the day's work",
  favicon: FAVICON,
  words: {}, // (City's words are the flow's own: townflow/words.js)
  states: STATE,
  harness: HARNESS,
  toolIcon: TOOL_ICON,
  bands: BANDS,
  defaultBand: '#f6c343',
  ground: GROUND,
  roofColor: (hue) => [hue, 55, 50],
  keeps: { railway: true, supply: true }, // (Town flow's two optional features: City keeps both)
  ladder: LADDER, // (its towers' storeys, a curve: tower.js; the news ticker tells of them)
  roster: ROSTER, // (its traffic: traffic.js)
  kinds: KINDS, // (what you build: the middle of every counterpart table, so it has none of its own)
  does: DOES, // (what each does, on its card and its Build menu button: Town flow's defaults, does.js)
  mapKey: MAP_KEY, // (each signal on the map and what it means, Shift+K: key.js; a sheet on City's hooks spreads it)
  voices: VOICES, // (by the flow's cue names: sound.js)
  ambience: AMBIENCE, // (none)
  /** Each time it's put on: its roster, and what it keeps. */
  wear() {
    useRoster(ROSTER);
    keepRailway(this.keeps.railway); // (this: the sheet being worn, City's or one built on it)
    keepSupply(this.keeps.supply, REACHES);
    useLook(LOOK); // (City's night and sky: a sheet on City's hooks puts on its own after)
    setMaterials(); // (Field guide's materials as named: a palette remaps them)
    useBridges(); // (City's truss bridges and cargo boats: a sheet on City's river puts on its own after)
    useSparks(); // (City's fireworks' colours)
    useRailArt(); // (City's standard-gauge track)
    useTrainArt(); // (City's diesel freight trains, sheds and barriers)
    useItemArt(); // (what's built, in City's look)
    reshow(); // (and as City shows it)
  },
  features: {
    // the agent's building: its tower (or a works), where it stands on its block, and its look
    building: {
      stationAt,
      stationDepth,
      drawStation,
      drawAgent,
      drawFootprint,
      noCutout,
      changeLook, // (its panel's Change look and Change crown: an agent's tower's kind or crown, stepped on; Shift, back)
      lookHas, // (which of those it has to choose: a works has no crown)
      agentSiteAt, // (its panel's Move: where its building would go, a free place on any lot or an area)
      moveAgent, // (and put there, kept for good, as one done with is)
      agentFreeOf, clearFreePlace, // (put there on purpose, even in an area-group; and letting that go to walk in)
      agentFootprint, agentPlaceOf, restoreAgentPlace, // (the building drag: the footprint a lifted one leaves, and a move undone)
      lotClear: blockClear, // (a new project's block, or one moved: not on what you've built, nor where towers stand)
      keepsRested: true, // (a session done with leaves its tower standing, where it stood: sites.js)
      agentSites: false, // (an agent's tower goes up by itself: B is the Build menu, an agent picked out or not)
      minionBand: '#f4f1ea', // (its subagents' vans: white)
      growthOf: (e) => ({ ladder: isWorks(kindOf(e)) ? null : LADDER, sign: true }), // (for its card: a tower climbs its storeys, a works no crane; both wear the beacon)
      cutout: { line: 'rgba(16,20,30,0.9)', width: 1.4, rim: 'rgba(255,240,210,0.55)' },
    },
    // what it shows: its state's particles, its overlay and rings
    shows: { particle, drawOverlay, drawRings, layoutOverlays },
    // a group's mark on each of its chats' towers: a pennant off the roof, in the group's colour
    flag: { drawFlag },
    // an area: the lot's kerb, a paved square and tall flagpole flying the group's pennant, and the lot's sign
    area: { drawArea: drawCityArea },
    // a project's headquarters: on an industrial block, a works office; lit up by the grid, if it reaches it
    headquarters: {
      drawBuilding: (ctx, p, o) => (zoneOf(p.key) === 'industry' ? drawWorksOffice : drawHQ)(ctx, p, { ...o, power: powered(p.key) }),
      drawPlotShadow: (ctx, p, o) => { (zoneOf(p.key) === 'industry' ? drawWorksOfficeShadow : hqShadow)(ctx, p, o); drawTowerShadows(ctx, p); }, // (the headquarters', and each agent's tower's)
      drawSign,
      plotScenery,
    },
    // the fire engines and police cars: driven by Town flow's traffic, drawn by the roster's (traffic.js, emergency.js)
    responders: { lively: rushing }, // (one on its way in to a call: drawn smoothly meanwhile)
    // what you build (Build, B), as the park's: the same hooks, kept with the town as its city
    build: {
      builtIn: 'city',
      catalog,
      tickets,
      cantBuild,
      siteAt,
      drawGhost,
      placeItem,
      removeItem,
      turnItem,
      turns,
      laysItem, // (the railway's track: laid by dragging, a run of squares, as the park's walkways are)
      layItems,
      removeItems,
      walkwayOf, // (a square of track: its whole line, for Take up all)
      groundItem: (at) => groundItem(at) || cellInfo(at), // (a square of track: its line's card; else the cell's, with its Zone row)
      itemInfo,
      showItems,
      hiddenItems, // (what's kept but not drawn in City: another sheet's with no counterpart here; the Build menu lists them)
      removeHidden,
    },
    // each frame (the town pulse and what hears it): the linework's width for the zoom; the traffic hears how many are
    // at work, a stadium who's finished, the grid who's at work (it's worked out again if that's changed); and the
    // ground's laid again once track's laid or taken up
    pulse: { backdropKey: (w) => { inkZoom(w.cam.z); see(w); seeBridges(w); hear(w); hearPower(w, kindOf); return `${backdropKey(w)}|${trackV()}`; } },
    landmarks: {
      landmarksOf, // (what a block's earned with its all-time agent time, and what's next: its card says)
      drawAir: drawShows, // (fireworks over a block, the moment it's earned a landmark)
    },
    time: { drawSky },
    cues: {}, // (its voices and Ambience above: Town flow plays them)
    ways: {
      drawGround,
      drawOnGround: drawTrack, // (the railway's track, on the ground with the rest of it)
      decorAt,
      drawCenter,
      drawLamp: (ctx, l, t) => { if (!underItem(l.gx, l.gy)) lamp(ctx, l, t); }, // (where you've built: it gives way)
      drawDecor: (ctx, d, t) => { if (!underItem(d.gx, d.gy)) decor(ctx, d, t); },
    },
    traffic: {
      parkItems: (t) => [...trafficItems(t), ...builtItems(), ...bridgeItems()], // (its traffic, each car at its depth; what you've built; the bridges' girders)
      trafficNow, // (what's on its ways now, for the Traffic card a car, bus or lorry opens)
    },
    river: { drawLow: (ctx, t) => drawLow(ctx, t, busyNow()) }, // (the river's boats, under its bridges' decks; its ripples and the falls)
    // what each block's zoned for (its card's Zone row): downtown, or industrial; and whether the grid reaches it
    zoning: {
      zones: ZONES,
      zoneOf,
      chooseZone,
      zoneCell, // (a cell of suburb or country zoned from its card: industrial, an estate, or back again)
      power: powerSays, // (whether the grid reaches a block, and what feeds it: its card's Power row)
    },
    country: {
      groundMargin: 6, // (the lawns and houses round the town: there to pan out to)
      landOf, // (and its suburbs, built up with all the agent time put in, and a cell's breadth of country past them)
    },
    rim: { drawEdges },
  },
};

// City is an era theme (docs/specs/eras.md §4): Roman, Western, Industrial, Modern and Futuristic, today's City its
// Modern era and the anchor sheet (id 'city', its looks in towns.looks, its pieces' kinds bare). Roman is built first
// (docs/grills/city-roman.md); the Era row shows now that it is.
const ROMAN = makeRomanSheet(SHEET);
const WESTERN = makeWesternSheet(SHEET);
let ERA = () => 'modern';
function cityOwn({ era, keys }) {
  ERA = era;
  const r = romanOwn(era, keys);
  const w = westernOwn(era, keys);
  return {
    get ambience() { return era() === 'roman' ? r.ambience : era() === 'western' ? w.ambience : undefined; },
    get setAmbience() { return era() === 'roman' ? r.setAmbience : era() === 'western' ? w.setAmbience : undefined; },
    get ambienceHint() { return era() === 'roman' ? r.ambienceHint : era() === 'western' ? w.ambienceHint : undefined; },
    get score() { return era() === 'roman' ? r.score : era() === 'western' ? w.score : undefined; },
    get musicOrder() { return era() === 'roman' ? r.musicOrder : era() === 'western' ? w.musicOrder : undefined; },
    get setMusicOrder() { return era() === 'roman' ? r.setMusicOrder : era() === 'western' ? w.setMusicOrder : undefined; },
  };
}
export default eraTheme({
  id: 'city',
  label: SHEET.label,
  description: SHEET.description,
  family: 'city', // (the light-panel rule)
  eras: [
    { id: 'roman', sheet: ROMAN, label: 'Roman', hint: 'antiquity' },
    { id: 'western', sheet: WESTERN, label: 'Western', hint: 'frontier' },
    { id: 'modern', sheet: SHEET, label: 'Modern', hint: 'today' },
  ],
  defaultEra: 'modern',
  dress: (sheet, era) => (sheet.id === 'city.roman' ? dressedRoman(sheet, era) : sheet.id === 'city.western' ? dressedWestern(sheet, era) : sheet),
  register: (era) => { if (era === 'roman') addKinds(romanOwnKinds()); if (era === 'western') addKinds(westernOwnKinds()); },
  town: {
    ambienceOn: () => (ERA() === 'western' ? westernTown.ambienceOn() : ERA() === 'roman' ? romanTown.ambienceOn() : true),
    seen: () => (ERA() === 'western' ? westernTown.seen() : ERA() === 'roman' ? romanTown.seen() : null),
  },
  own: ({ era, keys }) => cityOwn({ era, keys }),
});
export { SHEET, ROMAN, WESTERN };
