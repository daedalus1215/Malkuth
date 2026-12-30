// The theme park: every chat is a cluster of buildings, one for each prompt you've sent it. Its first prompt puts up
// its ride; each one after puts up a stall round the ride (ice creams, hot dogs, balloons, a games booth, drinks).
// The building for the prompt it's working on now is going up on a fenced plot, and opens when the turn ends. A ride
// boards guests from the crowd when a prompt goes in, runs while its chat works, and lets its riders off into the crowd
// when the turn ends; with news for you it stands loaded, its riders waiting on you. Each project is an area of the
// park with its hall in the corner, round a fountain in the square, and a crowd of guests flocking about it.
//
// The prompts come from the server's day (when each of today's prompts was sent, once a minute), and between its
// updates from the chat's last prompt changing. A chat started before today has its ride already, and today's
// prompts are all stalls.
//
// The pictures are pixel-art strips rendered from original models by tools/park-render (Blender), into
// themes/park/: a base strip per subject and a grey "tint" strip of the parts that wear a colour (the chat's model
// colour, the area's colour), coloured here.
//
// The code is in themes/park/js/, a module per part of the park (each says what it is at its head); this is the
// theme object the world sees, put together from them. (The tests import the modules they test.)
import { GROUND, GROUND_GEN, setBounds, setGround, setGroundGen } from './park/js/map.js';
import { adoptRides, syncRides, changeRide, AREA_CELL, stationAt, siteAt, placeSite, placedOf,
  drawGhost, agentFootprint, agentSiteAt, agentPlaceOf, restoreAgentPlace, agentFreeOf, clearFreePlace, moveAgentToArea } from './park/js/placement.js';
import { SCENERY, wall, adoptItems, syncItems, setTickets, tickets, catalog, cantBuild, TURNS, turnItem, placeItem,
  removeItem, itemInfo, runItem, parkItems, HIDE_ITEMS, showItems } from './park/js/items.js';
import { railway } from './park/js/railway.js';
import { layItems, removeItems, walkwayOf, groundItem, walkVersion } from './park/js/walkways.js';
import { tick } from './park/js/tick.js';
import { CUES, sound, drawAir } from './park/js/fireworks.js';
import { drawStation, stationDepth } from './park/js/rides.js';
import { HARNESS, STATE, TOOL_ICON, MINION_BAND, CUTOUT, drawAgent, drawMinions, drawFootprint, particle, drawOverlay,
  drawRings, drawFlag } from './park/js/agents.js';
import { gateway } from './park/js/gate.js';
import { plotScenery, BAND_LIST, DEFAULT_BAND } from './park/js/carry.js';
import { drawBuilding, drawSign, drawCenter, drawLamp, decorAt, drawDecor, drawSky, drawEdges, drawGround,
  drawOnGround } from './park/js/grounds.js';
import { setRim, rimStyle, waterSig } from './park/js/ground.js';
import { SEASON, SERVED, LAID, seasonOn, setSeason, groundIn, setSeasonNow, setServed,
  setLaid } from './park/js/seasons.js';
import { RAIN, rainAt, PUDDLES, setRain } from './park/js/rain.js';
import { CONSOLE, drawPortrait } from './park/js/console.js';
import { setArt, fieldGuide } from './park/js/art.js';
import { frameNight } from './park/js/night.js';
import { inkZoom } from '../fieldguide/ink.js';
import { score } from './organ.js';
import { drawParkArea } from './park/js/area.js';

export default {
  id: 'park',
  label: 'Theme park',
  description: "Every prompt a building: a ride for a chat's first, a stall for each after, going up while it works",
  favicon: "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><path d='M6 30 L32 10 L58 30 Z' fill='%23e0623e'/><path d='M19 30 L32 10 L45 30 Z' fill='%23fff'/><rect x='10' y='30' width='44' height='6' fill='%23e0623e'/><rect x='14' y='36' width='3' height='18' fill='%23e6b422'/><rect x='30' y='36' width='3' height='18' fill='%23e6b422'/><rect x='47' y='36' width='3' height='18' fill='%23e6b422'/><rect x='8' y='54' width='48' height='5' fill='%23999'/></svg>",
  copy: {
    brand: 'Malkuth',
    emptyTitle: 'The park is empty',
    emptyBody: 'Click <b>+ New agent</b>, or start <code>claude</code>, <code>omp</code>, <code>pi</code>, <code>hermes</code>, <code>opencode</code> or a Grok chat in Cursor, and a ride will go up here.',
    canvasLabel: 'Isometric theme park of running agents',
    lot: 'area',
    area: 'garden',
    agent: 'agent',
    standing: 'its ride stays standing', // (put to rest: what's left of it)
  },
  // (each harness's colours, glyph and name: agents.js; what it runs here is a ride)
  harness: Object.fromEntries(Object.entries(HARNESS).map(([k, h]) => [k, { ...h, unit: 'Ride' }])),
  state: STATE,
  toolIcon: TOOL_ICON,
  bands: BAND_LIST,
  defaultBand: DEFAULT_BAND,
  get ground() { setServed(SEASON); return groundIn(); }, // (in the season: the world lays its ground from these)
  setSeason,
  setArt, // (Options: Art style, Field guide or Blender renders: art.js)
  setRim, // (Options: Rim, under Field guide: the island's cut-away or plain: ground.js)
  tileLine: 'rgba(90,70,40,0.25)',
  roofColor: (hue) => [hue, 62, 52],
  stationAt,
  keepsRested: true, // (a chat done with leaves its ride standing, where it stood: placement.js)
  siteAt,
  placeSite,
  drawGhost,
  // the building drag and Move its ride (docs/specs/chat-list.md §9.3): its ride moved, kept as a ride put down is;
  // in its own garden it rearranges there, anywhere else (another garden included) it is put down free
  agentSiteAt,
  moveAgent: (e, spot, plots, block = null, o = {}) => (block?.area && o.member !== false ? moveAgentToArea(e, spot, block) : placeSite(e, spot, { free: o.free ?? (placedOf(e)?.[2] === 1 || !!e.areaKey || !!block?.area) })),
  agentFootprint,
  agentPlaceOf,
  restoreAgentPlace,
  agentFreeOf,
  clearFreePlace,
  // what you've built (PARK.md: Your park)
  parkItems,
  drawAir,
  placeItem,
  removeItem,
  turnItem, // (a bench: a quarter round)
  turns: (kind) => TURNS.has(kind),
  removeItems,
  runItem,
  layItems,
  laysItem: (item) => !!SCENERY[item?.kind]?.laid, // (a walkway: put down by dragging, a run of squares)
  walkwayOf,
  groundItem,
  itemInfo,
  cantBuild,
  catalog,
  tickets,
  setTickets,
  adoptItems,
  syncItems,
  showItems,
  console: CONSOLE,
  drawPortrait,
  placeOnLaunch: true,
  plotCell: AREA_CELL, // (each area's rides, past its first three, spread out round it: room before the next area)
  groundMargin: 9, // (open grass round the park, room to put rides)
  adoptRides,
  syncRides,
  changeRide,
  placeHint: 'Click where its ride should go · Esc to leave it where it is',
  stationDepth,
  plotScenery,
  tick,
  noCutout: () => true,
  drawFootprint,
  drawSky,
  drawGround, // (under Field guide, drawn as City's is: ground.js; under Blender renders, the world's tiles)
  drawEdges,
  // its sky, grass and rim stand still (none of them goes by the clock, but for the dark under Field guide, a step at
  // a time), so they're kept as one picture till the ground's laid again (world.js draw), not drawn a tile at a time
  // each frame: about half of what a frame cost (the map's edges, for the railway, as they are now; and its line, laid
  // on the ground with the rest)
  backdropKey: (world) => {
    // the season (the calendar's turns at midnight, with the page open): the ground laid again in its colours
    setSeasonNow(seasonOn());
    setRain(rainAt(wall()));
    if (world.groundGen !== LAID.gen) setLaid({ gen: world.groundGen, season: SERVED });
    if (LAID.season !== SEASON && world.tileList) { world.buildGround(); setLaid({ gen: world.groundGen, season: SERVED }); }
    setBounds(world.bounds);
    if (world.tiles !== GROUND) { setGround(world.tiles); setGroundGen(GROUND_GEN + 1); } // (where the park's own paving is: paved)
    const dark = frameNight(SEASON); // (the time of day, for all that's drawn this frame; under Field guide, its step)
    inkZoom(world.cam?.z || 1); // (Field guide's line, as wide on the screen at any zoom)
    return `park|${world.groundGen}|${SEASON}|${dark}|${dark && rimStyle()}|${RAIN > PUDDLES ? 'wet' : 'dry'}|${gateway()?.sig || ''}|${HIDE_ITEMS ? '' : `${railway()?.key || ''}|${walkVersion()}|${waterSig()}`}`;
  },
  drawOnGround,
  decorAt,
  drawCenter,
  drawLamp,
  drawDecor,
  drawBuilding,
  drawPlotShadow: () => {},
  drawSign,
  drawArea: drawParkArea,
  drawStation,
  drawAgent,
  // its subagents: under Field guide, guests in their chat's band colour (agents.js); else the world's, by drawAgent
  get drawMinions() { return fieldGuide() ? drawMinions : undefined; },
  particle,
  drawOverlay,
  drawRings,
  drawFlag, // (a group's mark on each of its chats' rides: a pennant off its top)
  minionBand: MINION_BAND,
  cutout: CUTOUT,
  sound,
  score, // its music: the band organ's tunes, made in the browser (organ.js)
  cues: () => CUES.splice(0),
};

