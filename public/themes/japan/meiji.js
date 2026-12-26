// Meiji (1868–1912): Asia's first new era sheet after Edo (docs/specs/eras.md §2.4, §5; docs/grills/asia-meiji.md),
// "steam and brick" — a brick-and-gaslight town that grows with the day's work. Same town, modernising: shōka
// shophouses on Edo's 7-step token table converting from timber machiya to red-brick Ginza arcades, verandas, brick
// warehouses and corner cupola towers; a giyōfū prefectural office (kenchō) on the keep's old stone base; electric
// light supply and a 3'6" narrow-gauge steam railway; rickshaws, horse omnibuses, horse wagons and townspeople mixing
// kimono with Western suits, bowler hats, umbrellas and students' caps.
import { SHEET as CITY } from '../city.js';
import { PALETTES } from './palettes.js';
import { tablesOf } from './build.js';
import { KINDS as CITY_KINDS } from '../city/js/build.js';
import { eraBuilding } from './building.js';
import { drawShoka, heightAt, LADDER } from './meiji/shoka.js';
import { zonesOf } from './yards.js';
import { SEN_COIN } from './coin.js';
import { DOES, powerSaysMeiji } from './does.js';
import { MAP_KEY } from './key.js';
import { drawAreaFor } from './area.js';

const MEIJI = {
  ...CITY,
  id: 'asia.meiji',
  label: 'Meiji',
  era: { label: 'Meiji', dates: '1868–1912' },
  description: "A brick-and-gaslight town that grows with the day's work",
  words: {
    emptyTitle: 'The brick street is quiet',
    canvasLabel: 'Isometric Meiji town of running agents',
    lot: 'ward',
    hall: 'kenchō · prefectural office',
    hallPlain: 'office',
    agent: 'shōka · shophouse',
    agentPlain: 'shophouse',
    standing: 'its shophouse stays standing',
    ticketName: 'sen',
    ticketIcon: 'sen',
    ticketMark: SEN_COIN,
    short: { working: 'at work', needs: 'call for you', idle: 'idle', error: 'ablaze' },
    viewActivity: 'Bustle', viewQuiet: 'still', viewWell: 'all quiet',
    news: {
      needs: 'An agent on {town} calls for you',
      needsMany: '{count} agents on {town} call for you',
      stepMany: '{count} shōka on {town} grow',
      steps: {
        2: "{town}'s {agent} fronts the street in brick with an arcade",
        3: "{town}'s {agent} adds an upper floor and veranda",
        4: "{town}'s {agent} widens to three bays",
        5: "{town}'s {agent} builds a brick warehouse behind",
        6: "{town}'s {agent} raises a corner tower with a cupola",
        7: "{town}'s {agent} builds a second brick warehouse",
      },
      lowerLandmark: false,
    },
    newsPlain: {
      stepMany: '{count} shophouses on {town} grow',
      steps: {
        2: "{town}'s {agent} fronts the street in brick with an arcade",
        3: "{town}'s {agent} adds an upper floor and veranda",
        4: "{town}'s {agent} widens to three bays",
        5: "{town}'s {agent} builds a brick warehouse behind",
        6: "{town}'s {agent} raises a corner tower with a cupola",
        7: "{town}'s {agent} builds a second brick warehouse",
      },
    },
    traffic: {
      title: 'Traffic',
      car: ['rickshaw or peddler in the street', 'rickshaws and peddlers in the street'],
      bus: ['horse omnibus', 'horse omnibuses'],
      lorry: ['horse wagon', 'horse wagons'],
      stop: 'omnibus stand or railway station',
      stopA: 'an omnibus stand or a railway station',
      yard: ['goods yard', 'goods yards'],
      yardCall: ['horse wagon', 'horse wagons'],
      works: null,
      fire: ['fire brigade', 'fire brigades'],
      police: ['patrolman', 'patrolmen'],
    },
  },
  labels: {
    thinking: 'Reckoning',
    tool: 'At work',
    responding: 'Telegraphing',
    blocked: 'Calls for you',
    done: 'Closed for the day',
    idle: 'Idle',
    error: 'Ablaze',
    asleep: 'Asleep',
    rested: 'Shutters down',
  },
  // M5: Edo's exact 7-step token table so switching Edo ↔ Meiji is a time-lapse of the same house
  ladder: LADDER,
  kindsOf: ['silk', 'tea', 'yohin', 'bakery', 'photo', 'pagoda'],
  crownsOf: ['plain', 'shrine', 'ladder', 'cupola', 'weathercock', 'chimney'],
  // M7: pagoda rarer at 1 in 16 (3 * 5 + 1 = 16)
  weights: { kind: { silk: 3, tea: 3, yohin: 3, bakery: 3, photo: 3, pagoda: 1 }, crown: null },
  ...tablesOf('meiji', CITY_KINDS),
  does: DOES.meiji,
  mapKey: MAP_KEY.meiji,
  // M10: eight imported aniline colours (aniline red, mauve, Prussian blue, emerald, chrome yellow, indigo, tea brown, black)
  bands: ['#d12c38', '#9b3b8c', '#1d4e89', '#1e8c5a', '#e6b800', '#2b3f6b', '#7a5230', '#242428'],
  defaultBand: '#d12c38',
  titles: {
    silk: 'a raw-silk exporter',
    tea: 'a tea exporter',
    yohin: 'a Western-goods dealer',
    bakery: 'an anpan bakery',
    photo: "a photographer's studio",
    pagoda: 'a pagoda',
    plain: 'a plain ridge',
    shrine: 'a rooftop shrine',
    ladder: 'a fire-watch ladder',
    cupola: 'a cupola',
    weathercock: 'a weathercock and lightning rod',
    chimney: 'chimney pots on a stove flue',
  },
  keeps: { railway: true, supply: true, seasons: false },
  settings: [
    { key: 'palette', label: 'Palette', choices: Object.entries(PALETTES.meiji).map(([id, p]) => [id, `${id} · ${p.name}`]), default: 'A' },
    { key: 'words', label: 'Words', choices: [['gloss', 'Japanese with gloss'], ['english', 'English']], default: 'gloss' },
    { key: 'people', label: 'People', choices: [['unlined', 'Modelled'], ['modelled', 'Modelled, inked'], ['drawn', 'Drawn']], default: 'unlined' },
    { key: 'police', label: 'Police', choices: [['unit', 'A unit across the road, lanterns lit'], ['pair', 'Two at the kerb']], default: 'unit' },
  ],
};

const B = eraBuilding(MEIJI, { draw: drawShoka, heightAt });
MEIJI.agentShadows = B.shadows;
MEIJI.features = {
  ...CITY.features,
  building: { ...CITY.features.building, drawStation: B.drawStation, drawAgent: B.drawAgent, changeLook: B.changeLook, lookHas: B.lookHas, growthOf: B.growthOf },
  flag: { drawFlag: B.drawFlag },
  area: { ...CITY.features.area, drawArea: drawAreaFor('meiji') },
  zoning: { ...CITY.features.zoning, zones: zonesOf('meiji'), power: powerSaysMeiji },
};

export default MEIJI;
