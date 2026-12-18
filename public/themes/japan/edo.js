// Edo (1603–1868): a castle town of merchants' houses, Japan's sheet for the Edo era (docs/specs/japan-theme.md §4–5).
// For now it wears City's drawing hooks as placeholders, so the era's own slices can land one by one; its words, its
// ladder, its kinds and their chances, what it keeps and its settings are its own already.
import { SHEET as CITY } from '../city.js';
import { PALETTES } from './palettes.js';
import { tablesOf } from './build.js';
import { KINDS as CITY_KINDS } from '../city/js/build.js';
import { eraBuilding } from './building.js';
import { drawMachiya, heightAt } from './edo/machiya.js';
import { zonesOf } from './yards.js';
import { zoneOf } from '../../townflow/stores.js';
import { drawPlotShadow as hqShadow } from '../city/js/tower.js';
import { drawWorksOfficeShadow } from '../city/js/works.js';
import { COIN } from './coin.js';
import { DOES } from './does.js';
import { MAP_KEY } from './key.js';
import { drawAreaFor } from './area.js';

const H = (n) => n * 1000;

const EDO = {
  ...CITY,
  id: 'japan.edo',
  label: 'Edo',
  era: { label: 'Edo', dates: '1603–1868' },
  description: 'A castle town that grows with the day\'s work',
  words: {
    emptyTitle: 'The ward is still',
    canvasLabel: 'Isometric Edo town of running agents',
    lot: 'ward',
    hall: 'keep',
    agent: 'machiya · townhouse',
    agentPlain: 'townhouse',
    ticketName: 'mon', // (said in a sentence: 'it costs mon', '120 mon')
    ticketIcon: 'mon',
    ticketMark: COIN,
    short: { working: 'at work', needs: 'call for you', idle: 'idle', error: 'ablaze' },
    viewActivity: 'Bustle', viewQuiet: 'still', viewWell: 'all quiet', // (the map views' (V): the legend's and a ward's card's)
    // the news ticker's (townflow/news.js): its blocked label's words, and its townhouse widening step by step, as
    // its ladder below has it (edo/machiya.js); with Words on English, newsPlain's over them
    news: {
      needs: 'An agent on {town} calls for you',
      needsMany: '{count} agents on {town} call for you',
      stepMany: '{count} machiya on {town} grow',
      steps: {
        2: "{town}'s {agent} widens to two bays", 3: "{town}'s {agent} adds an upper floor", 4: "{town}'s {agent} widens to three bays",
        5: "{town}'s {agent} builds a kura behind", 6: "{town}'s {agent} raises its kura to three storeys", 7: "{town}'s {agent} builds a second kura",
      },
      lowerLandmark: false, // (its landmarks' names stand as they are: Time bell, Shachi)
    },
    newsPlain: {
      stepMany: '{count} townhouses on {town} grow',
      steps: {
        2: "{town}'s {agent} widens to two bays", 3: "{town}'s {agent} adds an upper floor", 4: "{town}'s {agent} widens to three bays",
        5: "{town}'s {agent} builds a storehouse behind", 6: "{town}'s {agent} raises its storehouse to three storeys",
        7: "{town}'s {agent} builds a second storehouse",
      },
    },
    traffic: {
      title: 'Traffic', car: ['peddler or packhorse in the street', 'peddlers and packhorses in the street'], bus: ['kago', 'kago'], lorry: ['cart', 'carts'],
      stop: 'kago stand or post-station office', stopA: 'a kago stand or a post-station office',
      yard: ["carters' yard", "carters' yards"], yardCall: ['daihachi cart', 'daihachi carts'], works: null,
      fire: ['fire brigade', 'fire brigades'], police: ['constable', 'constables'],
    },
  },
  labels: {
    thinking: 'Reckoning', tool: 'At work', responding: 'Sending word', blocked: 'Calls for you', done: 'Done for the day',
    idle: 'Idle', error: 'Ablaze', asleep: 'Asleep', rested: 'Shuttered',
  },
  // a merchant's house that widens: 1 bay, 2 bays, an upper floor, 3 bays, a kura behind, the kura to three storeys,
  // a second kura (tokens at each step; past the last nothing grows)
  ladder: { steps: [0, H(15), H(40), H(70), H(110), H(170), H(280)] },
  kindsOf: ['sake', 'rice', 'tea', 'timber', 'pottery', 'pagoda'],
  crownsOf: ['plain', 'buckets', 'ladder', 'deck', 'firewalls', 'shrine'],
  weights: { kind: { sake: 11, rice: 11, tea: 11, timber: 11, pottery: 11, pagoda: 5 }, crown: null }, // (the pagoda 1 in 12)
  ...tablesOf('edo', CITY_KINDS), // (its Build menu's pieces, and City's pieces' counterparts here: build.js)
  does: DOES.edo, // (what each of its pieces does, on its card and its Build menu button: does.js)
  mapKey: MAP_KEY.edo, // (each signal on the map and what it means, Shift+K: key.js)
  // the noren's eight dyes (the agents' colours, hashed in by their models as City's are)
  bands: ['#2e4a7a', '#a8332a', '#d9772e', '#d6b43c', '#6f9a3a', '#6a3d7a', '#7a5a3a', '#4a4a4c'],
  defaultBand: '#2e4a7a',
  titles: {
    sake: 'a sake brewer', rice: 'a rice dealer', tea: 'a tea house', timber: 'a timber merchant', pottery: 'a potter', pagoda: 'a pagoda',
    plain: 'a plain ridge', buckets: 'fire buckets', ladder: 'a fire-watch ladder', deck: 'a drying deck', firewalls: 'end firewalls', shrine: 'a rooftop shrine',
  },
  keeps: { railway: false, supply: true }, // (the supply network: the Tamagawa aqueduct)
  settings: [
    { key: 'palette', label: 'Palette', choices: Object.entries(PALETTES.edo).map(([id, p]) => [id, `${id} · ${p.name}`]), default: 'A' },
    { key: 'words', label: 'Words', choices: [['gloss', 'Japanese with gloss'], ['english', 'English']], default: 'gloss' },
    { key: 'people', label: 'People', choices: [['unlined', 'Modelled'], ['modelled', 'Modelled, inked'], ['drawn', 'Drawn']], default: 'unlined' },
    { key: 'police', label: 'Police', choices: [['unit', 'A unit across the road, lanterns lit'], ['pair', 'Two at the kerb']], default: 'unit' },
    { key: 'keep', label: 'Keep', choices: [['standing', 'Standing'], ['base', 'Base only']], default: 'standing' },
  ],
};

// its own drawing, where it has it (the rest still City's, as placeholders)
const B = eraBuilding(EDO, CITY.features, { draw: drawMachiya, heightAt });
EDO.agentShadows = B.shadows; // (for the ward's shadows, under its keep's)
EDO.features = {
  ...CITY.features,
  building: { ...CITY.features.building, drawStation: B.drawStation, drawAgent: B.drawAgent, changeLook: B.changeLook, lookHas: B.lookHas, growthOf: B.growthOf },
  flag: { drawFlag: B.drawFlag }, // (a group's mark: a nobori by each of its chats' buildings)
  area: { ...CITY.features.area, drawArea: drawAreaFor('edo') }, // (the kido with its noren, the hiroba, the kōsatsu sign)
  headquarters: {
    ...CITY.features.headquarters,
    drawPlotShadow: (ctx, p, o) => { (zoneOf(p.key) === 'industry' ? drawWorksOfficeShadow : hqShadow)(ctx, p, o); B.shadows(ctx, p); }, // (the keep's, and each machiya's)
  },
  zoning: { ...CITY.features.zoning, zones: zonesOf('edo') }, // (the new zones in its words: a yard piece, never its agents, yards.js)
};

export default EDO;
