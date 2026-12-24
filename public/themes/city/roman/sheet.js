// Roman (City · Roman, docs/grills/city-roman.md): a Roman town under the local hour's sky, its agents' domus
// spreading and rising on City's token curve around a courtyard, a basilica on every insula, an aqueduct, a forum, a
// stone-arch river, basalt streets and stepping stones, modelled or drawn people in tunics, togas and stolae, and
// thermae of Roman's own.
import { LADDER } from '../js/tower.js';
import { KINDS as CITY_KINDS } from '../js/build.js';
import { zoneOf, chooseZone } from '../js/zones.js';
import { drawSign } from './sign.js';
import { COIN } from './coin.js';
import { PALETTES, paletteOf, lookOf, materialsOf } from './palette.js';
import { drawGround } from './ground.js';
import { decorAt, drawDecor, drawLamp, drawCenter, plotScenery } from './scenery.js';
import { drawRomanArea } from './area.js';
import { drawBasilica, drawCollegium, hqShadow } from './headquarters.js';
import { landmarksOf, celebrate, earned } from './landmarks.js';
import { eraRoster } from './traffic.js';
import { eraRiver } from './river.js';
import { eraRim } from './rim.js';
import { tablesOf, ownKinds, catalogOf, artOf } from './build.js';
import { DOES } from './does.js';
import { MAP_KEY } from './key.js';
import { VOICES } from './sound.js';
import { ambienceOf } from './ambience.js';
import { score as romanScore } from './score.js';
import { eraBuilding } from './building.js';
import { setPeople, peopleHow } from './people.js';
import { hourNow, darkNow } from '../../../townflow/light.js';
import { useLook } from '../../../townflow/light.js';
import { useRoster } from '../../../townflow/traffic.js';
import { useBridges } from '../js/bridges.js';
import { useSparks } from '../js/landmarks.js';
import { addKinds, useItemArt, reshow, tickets } from '../js/build.js';
import { setMaterials } from '../../../fieldguide/japan.js';
import { ZONES as CITY_ZONES } from '../js/zones.js';
import { lotPower } from '../../../townflow/power.js';
import { PYLON_REACH, SUB_REACH } from '../js/power.js';

const ZONES_ROMAN = [
  { ...CITY_ZONES[0], label: 'Forum', title: 'Its agents are domus round the forum, rising with the tokens they\'ve used', says: 'its agents are domus again' },
  { ...CITY_ZONES[1], label: 'Workshops', title: 'Its agents are a Roman workshop in the yard (a fullery, brick and tile kiln, olive press, watermill or warehouses), whose work shows while its agent works', says: 'its agents are workshops now' },
  { ...CITY_ZONES[2], label: 'Houses', title: 'Its agents stay domus; the insula shows its residential yard piece', says: 'its houses now' },
  { ...CITY_ZONES[3], label: 'Market', title: 'Its agents stay domus; the insula shows its market yard piece', says: 'its market now' },
  { ...CITY_ZONES[4], label: 'Port', title: 'Its agents stay domus; the insula shows its harbour yard piece', says: 'its port now' },
  { ...CITY_ZONES[5], label: 'Public', title: 'Its agents stay domus; the insula shows its civic yard piece', says: 'its public yards now' },
];

const FAVICON = "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'>"
  + "<rect x='2' y='2' width='60' height='60' rx='12' fill='%239c3328'/>"
  + "<path d='M10 26 32 12l22 14z' fill='%23f0e4c8'/><path d='M15 27h34v3H15z' fill='%23d9b24a'/>"
  + "<g fill='%23f0e4c8'><rect x='18' y='30' width='5' height='22'/><rect x='28' y='30' width='5' height='22'/>"
  + "<rect x='38' y='30' width='5' height='22'/><rect x='47' y='30' width='5' height='22'/></g>"
  + "<rect x='13' y='51' width='38' height='4' fill='%23d8c7a4'/><circle cx='32' cy='12' r='3' fill='%23d9b24a'/></svg>";

function makeRomanSheet(CITY) {
  const H = (n) => n;
  const ROMAN = {
    ...CITY,
    id: 'city.roman',
    label: 'Roman',
    era: { label: 'Roman', dates: 'antiquity' },
    description: "A Roman town that grows with the day's work",
    favicon: FAVICON,
    words: {
      emptyTitle: 'The forum is quiet',
      canvasLabel: 'Isometric Roman town of running agents',
      lot: 'insula · block',
      hall: 'basilica',
      agent: 'domus · house',
      agentPlain: 'house',
      ticketName: 'sesterces',
      ticketIcon: 'sesterces',
      ticketMark: COIN,
      short: { working: 'labouring', needs: 'summon you', idle: 'idle', error: 'afire' },
      viewActivity: 'Bustle', viewQuiet: 'still', viewWell: 'all quiet',
      news: {
        needs: 'An agent on {town} summons you',
        needsMany: '{count} agents on {town} summon you',
        arrived: 'A new agent takes up an insula on {town}',
        arrivedMany: '{count} new agents take up an insula on {town}',
        step: "{town}'s {agent} rises to stage {n}",
        stepMany: '{count} domus on {town} grow',
        landmark: "{town}'s {lot} earns its {landmark}",
      },
      newsPlain: {
        needs: 'An agent on {town} needs you',
        needsMany: '{count} agents on {town} need you',
        arrived: 'A new agent sets up on {town}',
        arrivedMany: '{count} new agents set up on {town}',
        step: "{town}'s {agent} rises to stage {n}",
        stepMany: '{count} houses on {town} grow',
      },
      traffic: {
        title: 'Traffic', ways: 'a street',
        car: ['person in the street', 'people in the street'], bus: ['raeda', 'raedae'], lorry: ['ox cart', 'ox carts'],
        stop: 'raeda halt or mansio', stopA: 'a raeda halt or a mansio',
        yard: ['amphora yard', 'amphora yards'], yardCall: ['ox cart', 'ox carts'], works: null,
        fire: ['vigiles squad', 'vigiles squads'], police: ['lictors', 'lictors'], night: '',
      },
    },
    labels: {
      thinking: 'Deliberating', tool: 'Labouring', responding: 'Dispatching', blocked: 'Summons you', done: 'Concluded',
      idle: 'Idle', error: 'Afire', asleep: 'Asleep', rested: 'Shutters up',
    },
    ladder: LADDER,
    kindsOf: ['stucco', 'brick', 'retic', 'marble', 'timber', 'temple'],
    crownsOf: ['plain', 'pergola', 'dovecote', 'acroterion', 'cistern', 'shrine'],
    weights: { kind: { stucco: 18, brick: 18, retic: 18, marble: 18, timber: 18, temple: 10 }, crown: null },
    ...tablesOf(CITY_KINDS),
    does: DOES,
    mapKey: MAP_KEY,
    bands: ['#7a2e2a', '#2f4f6e', '#c99a2a', '#6f8a4a', '#6a3d7a', '#b5563a', '#d9c9a8', '#3a3c52'],
    defaultBand: '#7a2e2a',
    titles: {
      stucco: 'painted stucco', brick: 'brick-faced', retic: 'net-work stone', marble: 'marble-faced', timber: 'timber-and-plaster',
      temple: 'a small temple', plain: 'a plain ridge', pergola: 'a vine pergola', dovecote: 'a dovecote', acroterion: 'a bronze acroterion',
      cistern: 'a water cistern', shrine: 'a shrine niche',
    },
    keeps: { railway: false, supply: true },
    settings: [
      { key: 'palette', label: 'Palette', choices: Object.entries(PALETTES.roman).map(([id, p]) => [id, `${id} · ${p.name}`]), default: 'A' },
      { key: 'words', label: 'Words', choices: [['gloss', 'Latin with gloss'], ['english', 'English']], default: 'gloss' },
      { key: 'people', label: 'People', choices: [['unlined', 'Modelled'], ['modelled', 'Modelled, inked'], ['drawn', 'Drawn']], default: 'unlined' },
      { key: 'police', label: 'Police', choices: [['unit', 'A unit across the road, torches lit'], ['pair', 'Two lictors at the kerb']], default: 'unit' },
    ],
  };
  const B = eraBuilding(ROMAN, CITY.features);
  ROMAN.agentShadows = B.shadows;
  ROMAN.features = {
    ...CITY.features,
    building: { ...CITY.features.building, drawStation: B.drawStation, drawAgent: B.drawAgent, changeLook: B.changeLook, lookHas: B.lookHas, growthOf: B.growthOf },
    flag: { drawFlag: B.drawFlag },
    area: { ...CITY.features.area, drawArea: drawRomanArea },
    headquarters: {
      ...CITY.features.headquarters,
      drawBuilding: (ctx, p, o) => (zoneOf(p.key) === 'industry' ? drawCollegium : drawBasilica)(ctx, p, { ...o, crowned: earned(o?.lot?.allTimeMs) >= 4 }),
      drawPlotShadow: (ctx, p, o) => { hqShadow(ctx, p, zoneOf(p.key) === 'industry'); B.shadows(ctx, p); },
      drawSign,
      plotScenery,
    },
  };
  delete ROMAN.features.landscaping;
  ROMAN.features.zoning = { ...CITY.features.zoning, zones: ZONES_ROMAN, power: powerSaysRoman };
  ROMAN.features.ways = {
    ...CITY.features.ways,
    drawGround: (g, tiles, bounds) => drawGround(g, tiles, bounds, paletteOf('A')),
    decorAt,
    drawDecor,
    drawLamp,
    drawCenter,
  };
  ROMAN.features.landmarks = { landmarksOf: landmarksOf(false), drawAir: celebrate() };
  return ROMAN;
}

let SEEN = null;
const seen = () => SEEN;
const ROMAN_AMBIENCE = { on: true }; // (Ambience: one for all of Roman, read from its keys in romanOwn, as Asia's is)
const romanTown = { ambienceOn: () => ROMAN_AMBIENCE.on, seen }; // (townTheme's town: the Ambience toggle and the seen world, so its cues carry the ctx and the w)
const ORDERS = ['turn', 'hour'];

const englishWords = (w) => ({
  ...w,
  lot: 'block',
  agent: w.agentPlain || w.agent,
  ticketName: 'coins',
  ticketIcon: 'coins',
  ticketMark: null,
  news: { ...w.news, ...w.newsPlain },
});


/** Roman's words for a block's water: the aqueduct in place of City's power grid. */
function powerSaysRoman(key) {
  const P = lotPower(key);
  if (!P.on) return { on: false, live: false, says: `Off the aqueduct: an aqueduct arch within ${PYLON_REACH} squares of its edge, or a castellum within ${SUB_REACH}, on a channel from a water source, gives it a fountain at its door` };
  const parts = [];
  const heads = P.feeds.filter((s) => s.kind === 'nuclear').length;
  if (heads) parts.push(heads === 1 ? 'the aqueduct head' : `${heads} aqueduct heads`);
  const fountains = P.feeds.filter((s) => s.kind === 'turbine').length;
  if (fountains) parts.push(fountains === 1 ? 'a street fountain' : `${fountains} street fountains`);
  for (const s of P.feeds.filter((x) => x.kind === 'station')) parts.push(s.id === key ? 'its own street fountain' : "an insula's street fountain");
  const from = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0] || '';
  if (!P.via.length) return P.live ? { on: true, live: true, says: 'Watered by its own fountain' } : { on: true, live: false, says: 'Dry now: its own fountain runs while its agent works' };
  if (P.live) return { on: true, live: true, says: `On the aqueduct: fed by ${from}` };
  const when = [P.feeds.some((s) => s.kind === 'turbine') ? 'its street fountains run while agents work' : '', P.feeds.some((s) => s.kind === 'station') ? 'a fountain runs while its agent works' : ''].filter(Boolean).join('; ');
  return { on: true, live: false, says: `On the aqueduct, but dry now: fed by ${from} (${when})` };
}
/** The Roman sheet as worn: its palette, its words, its people and police, its roster, river, rim and art. */
function dressedRoman(sheet, { setting }) {
  const palId = setting('palette');
  const pal = paletteOf(palId);
  const english = setting('words') === 'english';
  const people = setting('people');
  const police = setting('police');
  const base = sheet.features;
  const features = {
    ...base,
    pulse: {
      ...base.pulse,
      backdropKey: (w) => {
        SEEN = { w, ctx: { hour: hourNow(), dark: darkNow(), zoom: w?.cam?.z ?? 1 } };
        return `${base.pulse.backdropKey(w)}|roman|${palId}`;
      },
    },
    ways: { ...base.ways, drawGround: (g, tiles, bounds) => drawGround(g, tiles, bounds, pal) },
    rim: { drawEdges: eraRim(pal) },
    build: {
      ...base.build,
      catalog: () => catalogOf(base.build.catalog, english, base.build.tickets().have),
    },
    landmarks: { landmarksOf: landmarksOf(english), drawAir: celebrate() },
    headquarters: {
      ...base.headquarters,
      plotScenery,
    },
  };
  return {
    ...sheet,
    words: english ? englishWords(sheet.words) : sheet.words,
    voices: VOICES.roman,
    ambience: ambienceOf(seen),
    wear(ctx) {
      sheet.wear.call(this, ctx); // (City's wear: keeps, look, materials, bridges, art; then Roman's own)
      useLook(lookOf(pal));
      setMaterials(materialsOf(pal));
      setPeople(people, police);
      useRoster(eraRoster(sheet.roster));
      useBridges(eraRiver());
      useSparks(); // (the shared spark state back to City's defaults: Roman's air is petals, not fireworks)
      useItemArt(artOf(), { streetFootbridges: false });
      reshow();
    },
    features,
  };
}

function romanOwn(era, keys) {
  ROMAN_AMBIENCE.on = keys.load('ambience', true) !== false;
  const kept = keys.load('tunes', null);
  let ORDER = ORDERS.includes(kept) ? kept : 'turn';
  return {
    get ambience() { return era() === 'roman' ? () => ROMAN_AMBIENCE.on : undefined; },
    get setAmbience() { return era() === 'roman' ? (v) => { ROMAN_AMBIENCE.on = !!v; keys.save('ambience', ROMAN_AMBIENCE.on); } : undefined; },
    get ambienceHint() { return era() === 'roman' ? 'now and then a sound of the town: a cockcrow, the vigiles, a fountain' : undefined; },
    get score() { return era() === 'roman' ? (audio, out) => romanScore(audio, out, { order: () => ORDER, dark: () => darkNow() > 0.5 }) : undefined; },
    get musicOrder() { return era() === 'roman' ? () => ORDER : undefined; },
    get setMusicOrder() {
      return era() === 'roman' ? (v) => {
        if (!ORDERS.includes(v)) return false;
        ORDER = v;
        keys.save('tunes', v);
        return true;
      } : undefined;
    },
  };
}

export { makeRomanSheet, dressedRoman, romanOwn, englishWords, ORDERS, ZONES_ROMAN, romanTown };
