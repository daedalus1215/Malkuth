// Western (City · Western, docs/grills/city-western.md): an 1870s-1880s frontier cattle-and-mining town on the shared
// grid: false-front storefronts that grow on City's token curve, a county courthouse on every block (mine office on
// industrial), packed-dirt streets with boardwalks, stagecoaches, freight wagons, riders and townsfolk, timber
// footbridges and river boats, and a town that reads by lantern light after dark.
import { LADDER } from '../js/tower.js';
import { KINDS as CITY_KINDS } from '../js/build.js';
import { zoneOf, chooseZone } from '../js/zones.js';
import { drawSign } from './sign.js';
import { COIN } from './coin.js';
import { PALETTES, paletteOf, lookOf, materialsOf } from './palette.js';
import { drawGround } from './ground.js';
import { decorAt, drawDecor, drawLamp, drawCenter, plotScenery } from './scenery.js';
import { drawWesternArea } from './area.js';
import { drawCourthouse, drawMineOffice, hqShadow } from './headquarters.js';
import { landmarksOf, celebrate, earned } from './landmarks.js';
import { eraRoster } from './traffic.js';
import { eraRiver } from './river.js';
import { eraRim } from './rim.js';
import { tablesOf, ownKinds, catalogOf, artOf } from './build.js';
import { DOES } from './does.js';
import { MAP_KEY } from './key.js';
import { VOICES } from './sound.js';
import { ambienceOf } from './ambience.js';
import { score as westernScore } from './score.js';
import { eraBuilding } from './building.js';
import { setPeople } from './people.js';
import { hourNow, darkNow } from '../../../townflow/light.js';
import { useLook } from '../../../townflow/light.js';
import { useRoster } from '../../../townflow/traffic.js';
import { useBridges } from '../js/bridges.js';
import { useSparks } from '../js/landmarks.js';
import { addKinds, useItemArt, reshow } from '../js/build.js';
import { setMaterials } from '../../../fieldguide/japan.js';
import { ZONES as CITY_ZONES } from '../js/zones.js';

const ZONES_WESTERN = [
  { ...CITY_ZONES[0], label: 'Main street', title: "Its agents are frontier storefronts on the main street, rising with the tokens they've used", says: 'its agents are storefronts again' },
  { ...CITY_ZONES[1], label: 'Mines', title: "Its agents are a frontier works in the yard (a stamp mill, mine headframe, smelter, sawmill or stockyard), whose work shows while its agent works", says: 'its agents are mine works now' },
  { ...CITY_ZONES[2], label: 'Houses', title: 'Its agents stay storefronts; the lot shows its residential yard piece', says: 'its houses now' },
  { ...CITY_ZONES[3], label: 'Stores', title: 'Its agents stay storefronts; the lot shows its store yard piece', says: 'its stores now' },
  { ...CITY_ZONES[4], label: 'Riverfront', title: 'Its agents stay storefronts; the lot shows its riverfront yard piece', says: 'its riverfront now' },
  { ...CITY_ZONES[5], label: 'Civic', title: 'Its agents stay storefronts; the lot shows its civic yard piece', says: 'its civic yards now' },
];

const FAVICON = "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'>"
  + "<rect x='2' y='2' width='60' height='60' rx='12' fill='%23a44836'/>"
  + "<rect x='12' y='22' width='40' height='28' rx='2' fill='%23d8c49a'/>"
  + "<rect x='10' y='16' width='44' height='10' rx='1' fill='%23b85a44'/>"
  + "<path d='M18 50V34h10v16M36 34h10v8H36z' fill='%235a3a28'/>"
  + "<path d='M14 50h36' stroke='%237a5a3a' stroke-width='3'/>"
  + "<circle cx='50' cy='14' r='5' fill='%23f2c86a'/></svg>";

function makeWesternSheet(CITY) {
  const WESTERN = {
    ...CITY,
    id: 'city.western',
    label: 'Western',
    era: { label: 'Western', dates: 'frontier' },
    description: "A frontier town that grows with the day's work",
    favicon: FAVICON,
    words: {
      emptyTitle: 'The main street is quiet',
      canvasLabel: 'Isometric frontier town of running agents',
      lot: 'block',
      hall: 'courthouse',
      agent: 'storefront · building',
      agentPlain: 'building',
      ticketName: 'dollars',
      ticketIcon: 'dollars',
      ticketMark: COIN,
      short: { working: 'working', needs: 'held up', idle: 'idle', error: 'trouble' },
      viewActivity: 'Bustle', viewQuiet: 'still', viewWell: 'all quiet',
      news: {
        needs: 'An agent on {town} is held up and needs you',
        needsMany: '{count} agents on {town} are held up and need you',
        arrived: 'A new agent stakes a claim on {town}',
        arrivedMany: '{count} new agents stake a claim on {town}',
        step: "{town}'s {agent} adds a storey",
        stepMany: '{count} storefronts on {town} grow',
        landmark: "{town}'s {lot} earns its {landmark}",
      },
      traffic: {
        title: 'Traffic', ways: 'a dirt street',
        car: ['rider or wagon', 'riders and wagons'], bus: ['stagecoach', 'stagecoaches'], lorry: ['freight wagon', 'freight wagons'],
        stop: 'stage stop or stage station', stopA: 'a stage stop or a stage station',
        yard: ['freight yard', 'freight yards'], yardCall: ['freight wagon', 'freight wagons'], works: null,
        fire: ['bucket brigade', 'bucket brigades'], police: ['sheriff', 'sheriffs'], night: '',
      },
    },
    labels: {
      thinking: 'Pondering', tool: 'Working', responding: 'Writing', blocked: 'Held up', done: 'Finished up',
      idle: 'Idle', error: 'Trouble', asleep: 'Asleep', rested: 'Closed up',
    },
    ladder: LADDER,
    kindsOf: ['raw', 'painted', 'adobe', 'stone', 'brick', 'church'],
    crownsOf: ['plain', 'tank', 'billboard', 'cupola', 'weathervane', 'walk'],
    weights: { kind: { raw: 18, painted: 18, adobe: 18, stone: 18, brick: 18, church: 10 }, crown: null },
    ...tablesOf(CITY_KINDS),
    does: DOES,
    mapKey: MAP_KEY,
    bands: ['#a44836', '#c99a2a', '#2f6a4a', '#2f5f8a', '#efe2c8', '#3a3c3f', '#6fa8d8', '#d08a78'],
    defaultBand: '#a44836',
    titles: {
      raw: 'raw clapboard', painted: 'painted clapboard', adobe: 'adobe', stone: 'sandstone', brick: 'brick front', church: 'a white clapboard church',
      plain: 'a plain false-front parapet', tank: 'a rooftop water tank', billboard: 'a painted roof billboard', cupola: 'a bell cupola', weathervane: 'a gilded weather vane', walk: "a railed widow's walk",
    },
    keeps: { railway: false, supply: false },
    settings: [
      { key: 'palette', label: 'Palette', choices: Object.entries(PALETTES.western).map(([id, p]) => [id, `${id} · ${p.name}`]), default: 'A' },
      { key: 'people', label: 'People', choices: [['unlined', 'Modelled'], ['modelled', 'Modelled, inked'], ['drawn', 'Drawn']], default: 'unlined' },
      { key: 'police', label: 'Police', choices: [['unit', 'A posse across the road'], ['pair', 'A sheriff and deputy at the kerb']], default: 'unit' },
    ],
  };
  const B = eraBuilding(WESTERN, CITY.features);
  WESTERN.agentShadows = B.shadows;
  WESTERN.features = {
    ...CITY.features,
    building: { ...CITY.features.building, drawStation: B.drawStation, drawAgent: B.drawAgent, changeLook: B.changeLook, lookHas: B.lookHas, growthOf: B.growthOf },
    flag: { drawFlag: B.drawFlag },
    area: { ...CITY.features.area, drawArea: drawWesternArea },
    headquarters: {
      ...CITY.features.headquarters,
      drawBuilding: (ctx, p, o) => (zoneOf(p.key) === 'industry' ? drawMineOffice : drawCourthouse)(ctx, p, { ...o, crowned: earned(o?.lot?.allTimeMs) >= 4 }),
      drawPlotShadow: (ctx, p, o) => { hqShadow(ctx, p, zoneOf(p.key) === 'industry'); B.shadows(ctx, p); },
      drawSign,
      plotScenery,
    },
  };
  delete WESTERN.features.landscaping;
  WESTERN.features.zoning = { ...CITY.features.zoning, zones: ZONES_WESTERN };
  WESTERN.features.ways = {
    ...CITY.features.ways,
    drawGround: (g, tiles, bounds) => drawGround(g, tiles, bounds, paletteOf('A')),
    decorAt,
    drawDecor,
    drawLamp,
    drawCenter,
  };
  WESTERN.features.landmarks = { landmarksOf: landmarksOf(false), drawAir: celebrate() };
  return WESTERN;
}

let SEEN = null;
const seen = () => SEEN;
const WESTERN_AMBIENCE = { on: true };
const westernTown = { ambienceOn: () => WESTERN_AMBIENCE.on, seen };
const ORDERS = ['turn', 'hour'];

function dressedWestern(sheet, { setting }) {
  const palId = setting('palette');
  const pal = paletteOf(palId);
  const people = setting('people');
  const police = setting('police');
  const base = sheet.features;
  const features = {
    ...base,
    pulse: {
      ...base.pulse,
      backdropKey: (w) => {
        SEEN = { w, ctx: { hour: hourNow(), dark: darkNow(), zoom: w?.cam?.z ?? 1 } };
        return `${base.pulse.backdropKey(w)}|western|${palId}`;
      },
    },
    ways: { ...base.ways, drawGround: (g, tiles, bounds) => drawGround(g, tiles, bounds, pal) },
    rim: { drawEdges: eraRim(pal) },
    build: {
      ...base.build,
      catalog: () => catalogOf(base.build.catalog, false, base.build.tickets().have),
    },
    landmarks: { landmarksOf: landmarksOf(false), drawAir: celebrate() },
    headquarters: { ...base.headquarters, plotScenery },
  };
  return {
    ...sheet,
    voices: VOICES.western,
    ambience: ambienceOf(seen),
    wear(ctx) {
      sheet.wear.call(this, ctx);
      useLook(lookOf(pal));
      setMaterials(materialsOf(pal));
      setPeople(people, police);
      useRoster(eraRoster(sheet.roster));
      useBridges(eraRiver());
      useSparks();
      useItemArt(artOf(), { streetFootbridges: false });
      reshow();
    },
    features,
  };
}

function westernOwn(era, keys) {
  WESTERN_AMBIENCE.on = keys.load('ambience', true) !== false;
  const kept = keys.load('tunes', null);
  let ORDER = ORDERS.includes(kept) ? kept : 'turn';
  return {
    get ambience() { return era() === 'western' ? () => WESTERN_AMBIENCE.on : undefined; },
    get setAmbience() { return era() === 'western' ? (v) => { WESTERN_AMBIENCE.on = !!v; keys.save('ambience', WESTERN_AMBIENCE.on); } : undefined; },
    get ambienceHint() { return era() === 'western' ? 'now and then a sound of the town: a rooster, a coyote, hooves on dirt' : undefined; },
    get score() { return era() === 'western' ? (audio, out) => westernScore(audio, out, { order: () => ORDER, dark: () => darkNow() > 0.5 }) : undefined; },
    get musicOrder() { return era() === 'western' ? () => ORDER : undefined; },
    get setMusicOrder() {
      return era() === 'western' ? (v) => {
        if (!ORDERS.includes(v)) return false;
        ORDER = v;
        keys.save('tunes', v);
        return true;
      } : undefined;
    },
  };
}

export { makeWesternSheet, dressedWestern, westernOwn, westernTown };
