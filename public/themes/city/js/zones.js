// What each project's block is zoned for: downtown (its agents are towers, as ever); industrial (they're works: a
// factory, a power station, a refinery, a grain mill or a depot, works.js; its headquarters a works office, its car
// park a lorry yard, its paving concrete); or residential, commercial, harbor or civic, each its agents in its own set
// of buildings (skyline.js: ZONE_KINDS; a zone with no set of its own yet is towers). The last four are a block's only. Chosen in the block's card (Zone), by its lot key. And each cell of suburb
// or country, by `cell:ci,cj` (country.js): residential (or country) as it is, or industrial, an industrial estate. Kept on the server with
// the town (lib/towns.js: zones), and in the browser for a page that opens before the server's is in, as the looks
// are (looks.js). The zones themselves are the town's, shared by every sheet: Town flow keeps them
// (public/townflow/stores.js); what each zone means here, and its words, are City's.
import { DEFAULT_ZONE as DEFAULT, zoneOf, zonesGen, zonesHeard, adoptZones, syncZones, chooseZone } from '../../../townflow/stores.js';

const ZONES = [
  { id: 'downtown', label: 'Downtown', title: "Its agents are towers, rising with the tokens they've used", says: 'its agents are towers again' },
  { id: 'industry', label: 'Industrial', title: 'Its agents are works (factories, power stations, refineries, mills and depots) whose stacks rise with the tokens they\'ve used, and smoke while they work', says: 'its agents are works now' },
  { id: 'residential', label: 'Residential', title: "Its agents are homes (rowhouses, walk-up flats, tower blocks, villas and mansion blocks), rising with the tokens they've used", says: 'its agents are homes now' },
  { id: 'commercial', label: 'Commercial', title: "Its agents are shops (a high street, department stores, malls, cinemas and hotels), rising with the tokens they've used, lit up at night", says: 'its agents are shops now' },
  { id: 'harbor', label: 'Harbor', title: "Its agents are the docks (warehouses, container cranes, ferry terminals, lighthouses and dry docks) round a quay, busy while they work", says: 'its agents are the docks now' },
  { id: 'civic', label: 'Civic', title: "Its agents are the town's own buildings (a town hall, a library, a school, a hospital and a museum), rising with the tokens they've used", says: "its agents are the town's own buildings now" },
];

export { ZONES, DEFAULT, zoneOf, zonesGen, zonesHeard, adoptZones, syncZones, chooseZone };
