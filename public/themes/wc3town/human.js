// Human, the Alliance (docs/specs/warcraft-town.md §1, §2.2): Warcraft Town's first race, its sheet. Its words, zones,
// landmarks, settings and music are here, and its modules: what Warcraft Town's hooks draw it with (wc3town.js
// raceTown), its 3D ones each loaded the first time it's drawn, so nothing loads three.js till Warcraft Town is worn
// (test/wc3town-solid.test.js). Its castle, its agents' towers, its works and quarters, its palettes, its Build menu's
// two rows, Buildings and Trades, paid in gold, its ways, river, suburbs, country and rim, its words, sounds and
// Ambience, its traffic and responders, and its landmarks are its own; the rest is City's drawing hooks. City's pieces
// with no Human counterpart (its infrastructure, the freight railway, a footbridge over a street) are kept, not drawn,
// under Human. What it keeps is its own already: Human drops both of Town flow's optional features, the railway and
// the supply network.
import { COIN } from './js/coin.js';
import { PLAYER } from './js/players.js';
import * as palettes from './js/palettes.js';
import * as tower from './js/tower-plan.js';
import * as works from './js/works-plan.js';
import residential from './js/homes-plan.js';
import commercial from './js/trade-plan.js';
import harbor from './js/harbour-plan.js';
import civic from './js/civic-plan.js';
import * as hall from './js/castle-plan.js';
import * as estate from './js/estate-plan.js';
import * as basin from './js/basin-plan.js';
import * as hitch from './js/hitch-plan.js';
import * as ways from './js/ways-plan.js';
import * as country from './js/country-plan.js';
import * as buildings from './js/buildings-plan.js';
import * as trades from './js/trades-plan.js';
import * as landmarks from './js/landmarks-plan.js';
import { humanRoster } from './js/traffic-plan.js';
import { voicesOf, ambienceOf } from './js/sound.js';
import { humanKey } from './js/key.js';
import { humanDoes } from './js/does.js';
import { HUMAN_FIGURES } from './js/human-figures-plan.js';

const HOUR_MS = 3.6e6;
const { PALETTES } = palettes;

export const HUMAN = {
  id: 'wc3town.human',
  label: 'Human',
  race: { label: 'Human', faction: 'the Alliance' }, // (the Race setting's choice, and its hint: §9.2)
  description: "A Warcraft town that rises with the day's work",
  keeps: { railway: false, supply: false, seasons: true }, // (Town flow's third optional feature: Human's lands have all four, §17)
  seasons: ['spring', 'summer', 'autumn', 'winter'],
  music: [], // (its tracks: none till Fantasy's licensed ones, so ♫ stays hidden)
  // Its zones in its words (§10, §16.7): the town's own six (shared by every sheet: Town flow's), as its block's card says them
  zones: [
    { id: 'downtown', label: 'Market quarter', title: "Its agents are towers, rising with the tokens they've used", says: 'its agents are towers again' },
    { id: 'industry', label: 'Works quarter', title: "Its agents are works (foundries, workshops, breweries, windmills and storehouses) rising with the tokens they've used, at work while they work", says: 'its agents are works now' },
    { id: 'residential', label: 'Cottage quarter', title: "Its agents are homes (cottages, townhouses, tenements, almshouses and manors) rising with the tokens they've used", says: 'its agents are homes now' },
    { id: 'commercial', label: 'Merchant quarter', title: "Its agents are trade (inns, market halls, guildhalls, counting houses and merchants' shops) rising with the tokens they've used", says: 'its agents are trade now' },
    { id: 'harbor', label: 'Harbour', title: "Its agents are the harbour (wharf stores, lighthouses, shipwrights, customs houses and fish markets) busy while they work", says: 'its agents are the harbour now' },
    { id: 'civic', label: 'Temple quarter', title: "Its agents are the town's own buildings (chapels, scriptoriums, academies, infirmaries and courthouses) rising with the tokens they've used", says: "its agents are the town's own buildings now" },
  ],
  // Its four landmarks (§10, §15.1), at City's hours: Town flow's timing (ladder.js), the art landmarks-plan.js's
  landmarks: [
    { id: 'statue', name: 'Paladin statue', hours: 10 },
    { id: 'arch', name: "Herald's arch", hours: 25 },
    { id: 'fountain', name: 'Fountain of Health', hours: 60 },
    { id: 'crown', name: 'Royal crown', hours: 120 },
  ],
  // What each of the castle's rings brings under Ring by ring (castle-plan.js specOf), by ring: for the lot card (§15.6)
  ringWords: [null, 'walls and gatehouse', "corner towers and the keep's roof", 'great hall and clock tower'],
  /** The word for a lot's hall (§10): castle; under Ring by ring, keep till 25 h (lot: its info, with allTimeMs). */
  hallWordOf: (setting, lot) => (setting === 'rings' && (lot?.allTimeMs || 0) / HOUR_MS < 25 ? 'keep' : 'castle'),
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
  settings: [ // (the race section's, worded by the sheet, each with its default: kept per race by wc3town/keys.js)
    { key: 'palette', label: 'Palette', default: 'A', choices: Object.entries(PALETTES).map(([id, p]) => [id, p.name]) }, // (§11)
    { key: 'castleColour', label: 'Castle colour', default: 'project', choices: [
      ['project', 'By project'],
      { group: 'One colour for all your towns', choices: Object.keys(PLAYER).map((c) => [c, c[0].toUpperCase() + c.slice(1)]) },
      ['hue', "City's free hue"],
    ] },
    { key: 'hall', label: 'Castle', default: 'whole', choices: [['whole', 'Whole'], ['rings', 'Ring by ring']] }, // (the Hall setting, in Human's word)
    { key: 'celebration', label: 'Celebration', default: 'light', choices: [['light', 'Level-up light'], ['fireworks', 'Fireworks']] }, // (§15.5)
    { key: 'carpark', label: 'Hitching rail', default: 'horses', choices: [['horses', 'A horse for each agent'], ['none', 'None']] }, // (City's car park, in Human's place: §12.1)
  ],
  // what Warcraft Town's hooks draw it with (wc3town.js raceTown)
  modules: {
    tower, works, // (its agent's building and its five works)
    quarters: { residential, commercial, harbor, civic }, // (each zone's own set of buildings)
    hall, // (its castle)
    palettes, ways, country, estate,
    carpark: hitch, // (its counterpart to City's car park: the hitching rail before its castle)
    basin, // (a harbour block's basin, dug before its castle: §16.8)
    pieces: { buildings, trades }, // (its Build menu's two rows)
    landmarks, // (its four)
    roster: humanRoster, voices: voicesOf, ambience: ambienceOf, key: humanKey, does: humanDoes,
    figures: HUMAN_FIGURES, // (its peasant and footman: kinds, poses, what each holds)
    signs: { thinking: tower.thinkingSpark }, // (its thinking mark; the rest of the signs are Warcraft Town's)
    art: { // (its 3D, each loaded the first time it's drawn)
      castle: () => import('./js/castle.js'),
      tower: () => import('./js/tower.js'),
      works: () => import('./js/works.js'),
      quarters: () => import('./js/quarters.js'),
      estate: () => import('./js/estate.js'),
      carpark: () => import('./js/hitch.js'),
      trades: () => import('./js/trades.js'),
      ways: () => import('./js/ways.js'),
      country: () => import('./js/country.js'),
      buildings: () => import('./js/buildings.js'),
      folk: () => import('./js/folk.js'),
      landmarks: () => import('./js/landmarks.js'),
    },
  },
};
