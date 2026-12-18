// Sengoku (1576–1615): a castle town at war, its agents' turrets rising in tiers, Japan's sheet for the Sengoku era
// (docs/specs/japan-theme.md §4–5). For now it wears City's drawing hooks as placeholders, so the era's own slices can
// land one by one; its words, its ladder, its kinds and their chances, what it keeps and its settings are its own.
import { SHEET as CITY } from '../city.js';
import { PALETTES } from './palettes.js';
import { tablesOf } from './build.js';
import { KINDS as CITY_KINDS } from '../city/js/build.js';
import { eraBuilding } from './building.js';
import { drawYagura, heightAt } from './sengoku/yagura.js';
import { zonesOf } from './yards.js';
import { zoneOf } from '../../townflow/stores.js';
import { drawPlotShadow as hqShadow } from '../city/js/tower.js';
import { drawWorksOfficeShadow } from '../city/js/works.js';
import { COIN } from './coin.js';
import { DOES } from './does.js';
import { MAP_KEY } from './key.js';
import { drawAreaFor } from './area.js';

const H = (n) => n * 1000;

const SENGOKU = {
  ...CITY,
  id: 'japan.sengoku',
  label: 'Sengoku',
  era: { label: 'Sengoku', dates: '1576–1615' },
  description: 'A castle town that grows with the day\'s work',
  words: {
    emptyTitle: 'The castle town is quiet',
    canvasLabel: 'Isometric castle town of running agents',
    lot: 'ward',
    hall: 'keep',
    agent: 'yagura · turret',
    agentPlain: 'turret',
    ticketName: 'mon', // (said in a sentence: 'it costs mon', '120 mon')
    ticketIcon: 'mon',
    ticketMark: COIN,
    short: { working: 'in the field', needs: 'await orders', idle: 'idle', error: 'in disorder' },
    viewActivity: 'Stir', viewTrouble: 'Alarms', viewQuiet: 'still', viewWell: 'all quiet', // (the map views' (V): the legend's and a ward's card's)
    // the news ticker's (townflow/news.js): its blocked label's words, and its turret's tiers, a tier at each step of
    // its ladder below (the pagoda's five the same); with Words on English, newsPlain's over them
    news: {
      needs: 'An agent on {town} awaits orders',
      needsMany: '{count} agents on {town} await orders',
      step: "{town}'s {agent} rises to {n} tiers",
      stepMany: '{count} yagura on {town} rise',
      lowerLandmark: false, // (its landmarks' names stand as they are: Temple bell, Azuchi crown)
    },
    newsPlain: { stepMany: '{count} turrets on {town} rise' },
    traffic: {
      title: 'Traffic', car: ['mago with a packhorse in the street', 'mago with packhorses in the street'], bus: ['kago', 'kago'], lorry: ['packhorse train', 'packhorse trains'],
      stop: 'palanquin stand or inn', stopA: 'a palanquin stand or an inn',
      yard: ["forwarders' yard", "forwarders' yards"], yardCall: ['packhorse train', 'packhorse trains'], works: null,
      fire: ['ashigaru squad', 'ashigaru squads'], police: ['messenger', 'messengers'],
    },
  },
  labels: {
    thinking: 'Taking counsel', tool: 'In the field', responding: 'Sending word', blocked: 'Awaiting orders', done: 'Done',
    idle: 'Idle', error: 'In disorder', asleep: 'Asleep', rested: 'Banners furled',
  },
  // a tiered turret: a tier at each step (tokens; past the last nothing grows)
  ladder: { steps: [0, H(30), H(70), H(130), H(250)] },
  kindsOf: ['turret', 'plaster', 'namako', 'timber', 'pagoda'],
  crownsOf: ['sorin', 'shachi', 'bell', 'lantern', 'pine'],
  weights: { kind: { turret: 3, plaster: 3, namako: 3, timber: 3, pagoda: 4 }, crown: null }, // (the pagoda 1 in 4)
  ...tablesOf('sengoku', CITY_KINDS), // (its Build menu's pieces, and City's pieces' counterparts here: build.js)
  does: DOES.sengoku, // (what each of its pieces does, on its card and its Build menu button: does.js)
  mapKey: MAP_KEY.sengoku, // (each signal on the map and what it means, Shift+K: key.js)
  // the rail's eight banner colours (the agents' colours, hashed in by their models as City's are)
  bands: ['#c8422c', '#d9b43c', '#26231f', '#efeae0', '#2e4a7a', '#3f7a4a', '#6a3d7a', '#d9772e'],
  defaultBand: '#c8422c',
  titles: {
    turret: 'a white-and-black turret', plaster: 'black plaster', namako: 'namako walls', timber: 'timber and shingle', pagoda: 'a pagoda',
    sorin: 'a sōrin', shachi: 'golden shachi', bell: 'a bell', lantern: 'a stone lantern', pine: 'a pine',
  },
  keeps: { railway: false, supply: false },
  settings: [
    { key: 'palette', label: 'Palette', choices: Object.entries(PALETTES.sengoku).map(([id, p]) => [id, `${id} · ${p.name}`]), default: 'A' },
    { key: 'words', label: 'Words', choices: [['gloss', 'Japanese with gloss'], ['english', 'English']], default: 'gloss' },
    { key: 'people', label: 'People', choices: [['unlined', 'Modelled'], ['modelled', 'Modelled, inked'], ['drawn', 'Drawn']], default: 'unlined' },
    { key: 'police', label: 'Police', choices: [['unit', 'A unit across the road, lanterns lit'], ['pair', 'Two at the kerb']], default: 'unit' },
    { key: 'celebration', label: 'Celebration', choices: [['azuchi', 'Azuchi lighting'], ['gion', 'Gion floats']], default: 'azuchi' },
  ],
};

// its own drawing, where it has it (the rest still City's, as placeholders)
const B = eraBuilding(SENGOKU, CITY.features, { draw: drawYagura, heightAt });
SENGOKU.agentShadows = B.shadows; // (for the ward's shadows, under its keep's)
SENGOKU.features = {
  ...CITY.features,
  building: { ...CITY.features.building, drawStation: B.drawStation, drawAgent: B.drawAgent, changeLook: B.changeLook, lookHas: B.lookHas, growthOf: B.growthOf },
  flag: { drawFlag: B.drawFlag }, // (a group's mark: a nobori by each of its chats' buildings)
  area: { ...CITY.features.area, drawArea: drawAreaFor('sengoku') }, // (its board fence and banner, the jinmaku camp, its plank sign)
  headquarters: {
    ...CITY.features.headquarters,
    drawPlotShadow: (ctx, p, o) => { (zoneOf(p.key) === 'industry' ? drawWorksOfficeShadow : hqShadow)(ctx, p, o); B.shadows(ctx, p); }, // (the keep's, and each yagura's)
  },
  zoning: { ...CITY.features.zoning, zones: zonesOf('sengoku') }, // (the new zones in its words: a yard piece, never its agents, yards.js)
};

export default SENGOKU;
