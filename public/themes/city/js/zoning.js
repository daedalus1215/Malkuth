// Where each Build piece may go, by the land it stands on. There's the town's neighbourhoods: its suburbs, and
// the park round the square. There's industrial land: a cell zoned industrial in its card (an estate, country.js), and
// the lawn within four squares of a block zoned industrial (which is still the neighbourhood's, or the country's, as
// well: heavy industry may go up by an industrial block, and the café across the street from it stays). And there's
// the country past the suburbs. Heavy industry
// goes on industrial land only, a nuclear plant well away from any house as well; wind turbines and substations go
// out in the country or on industrial land; what the neighbourhoods are for (shops, cafés, stops, parks, the station
// and the stadium) only in them; the rest (pylons, building sites, the water tower, the footbridge, the radio mast,
// the railway) anywhere.
import { builtAt, worksAt } from './country.js';
import { zoneOf } from './zones.js';

const WORKS = 'works';
const COUNTRY = 'country';
const HOMES = 'homes';
const NEAR_WORKS = 4; // (squares round a block zoned industrial that are industrial land too)
const CLEAR_OF_HOMES = 6; // (how far a nuclear plant keeps from any house)
// what each kind may stand on (one not here: anywhere)
const LANDS = {
  nuclear: [WORKS], gasholder: [WORKS], yard: [WORKS],
  substation: [WORKS, COUNTRY], turbine: [WORKS, COUNTRY],
  busstop: [HOMES], shop: [HOMES], cafe: [HOMES], pocket: [HOMES], fountain: [HOMES], station: [HOMES], stadium: [HOMES],
};
const SAYS = {
  [WORKS]: 'goes on industrial land: a cell zoned industrial (click its lawn for its card), or by a block zoned industrial',
  [WORKS + COUNTRY]: 'goes out in the country, or on industrial land',
  [HOMES]: 'goes in the neighbourhoods, not on industrial land or out in the fields',
};

/**
 * What land square (x, y) is: [WORKS] on an estate; else COUNTRY or HOMES, and WORKS before it as well by a block zoned
 * industrial. plots, the world's lots (for the blocks zoned industrial); over, a cell's zone as it would be ({ key,
 * zone }: country.js worksAt).
 */
function landsAt(x, y, plots, over = null) {
  if (worksAt(x, y, over)) return [WORKS];
  const own = builtAt(x, y, over) == null ? COUNTRY : HOMES;
  for (const p of plots?.values?.() || []) {
    if (zoneOf(p.key) !== 'industry') continue;
    const dx = Math.max(p.ox - x, 0, x - (p.ox + 9));
    const dy = Math.max(p.oy - y, 0, y - (p.oy + 9));
    if (Math.max(dx, dy) <= NEAR_WORKS) return [WORKS, own];
  }
  return [own];
}

/**
 * Why kind (its title) can't stand on squares box ([x0, y0, x1, y1]): the land it's on, or (a nuclear plant) a house
 * too near, of houses (squares [x, y] where one stands); or null. plots, over: landsAt's.
 */
function landWhy(kind, title, box, plots, houses = [], over = null) {
  const may = LANDS[kind];
  if (!may) return null;
  for (let x = box[0]; x < box[2]; x++) {
    for (let y = box[1]; y < box[3]; y++) if (!landsAt(x, y, plots, over).some((l) => may.includes(l))) return `A ${title.toLowerCase()} ${SAYS[may.join('')]}`;
  }
  if (kind === 'nuclear') {
    for (const [hx, hy] of houses) {
      const gap = Math.max(Math.max(box[0] - hx, hx - (box[2] - 1), 0), Math.max(box[1] - hy, hy - (box[3] - 1), 0));
      if (gap < CLEAR_OF_HOMES) return `A nuclear plant goes ${CLEAR_OF_HOMES} squares or more from any house`;
    }
  }
  return null;
}

export { WORKS, COUNTRY, HOMES, NEAR_WORKS, CLEAR_OF_HOMES, LANDS, landsAt, landWhy };
