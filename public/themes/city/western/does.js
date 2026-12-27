// What each piece you build under Western does (W25-W27): its own words for City's rules.
import { LOOKS } from '../../../townflow/does.js';
import { stopSays, yardSays, plural, working, join } from '../js/does.js';
import { REACH } from '../js/infra.js';

const BENCH = 4;
const blocks = (n) => `${n} block${n === 1 ? '' : 's'}`;
const channels = (n) => `${n} line${n === 1 ? '' : 's'}`;
const STAGE = { one: 'stagecoach', many: 'stagecoaches', places: 'stage stops and stage stations' };

function benchSays(id, live) {
  const n = Math.min(BENCH, live.seated(id).length);
  return n ? `${n} on its benches: one for each agent at work, ${BENCH} at most` : 'nobody on its benches now';
}
const boardSays = (needs) => (id, live) => {
  const list = live.board();
  const n = list.filter((a) => a.vs === 'blocked').length;
  return `${plural(list.length, 'agent')} on its board${n ? `, ${n} ${needs}` : ''}`;
};

const DOES = {
  stagestop: (id, live) => ({ title: 'Stage stop', does: `A place to wait for the stagecoach. ${benchSays(id, live)}. The stagecoach runs along the street it's on and stops here`, look: LOOKS.street }),
  generalstore: (id, live) => ({ title: 'General store', does: `A store on the corner. ${benchSays(id, live)}`, look: LOOKS.lawn }),
  saloon: (id, live) => ({ title: 'Saloon', does: `A saloon on the boardwalk. ${benchSays(id, live)}`, look: LOOKS.lawn }),
  grove: () => ({ title: 'Cottonwood grove', does: 'A patch of shade with cottonwoods and a bench', look: LOOKS.lawn }),
  wellplaza: () => ({ title: 'Town well plaza', does: 'A stone hand pump, water trough and benches', look: LOOKS.lawn }),
  timberbridge: (id, live, o) => ({ title: 'Timber footbridge', does: o?.river ? 'A timber footbridge over the river: the street keeps going underneath it' : "A timber footbridge over the street: the street keeps going underneath it", look: LOOKS.street }),
  telegraphpole: (id, live, o) => ({ title: 'Telegraph pole', does: `A telegraph pole with crossarms and insulators${o?.near?.length ? `, wires to ${join(o.near.map((s) => s.name || 'another pole'))}` : ''}`, look: LOOKS.lawn }),
  stagestation: (id, live) => ({ title: 'Stage station', does: `A stage station with a board listing who's running. ${boardSays('held up')(id, live)}. The stagecoach runs along the street it's on and stops here`, look: LOOKS.street }),
  rodeo: (id, live) => ({ title: 'Rodeo arena', does: `A rodeo arena with a crowd in the stands. ${working(live, 'rodeo', 'arena')} The crowd cheers when an agent finishes`, look: LOOKS.lawn }),
  liverystable: () => ({ title: 'Livery stable', does: 'A timber stable with stalls, horses, hayloft and hitching rail; a lantern after dark', look: LOOKS.lawn }),
  watertank: (id, live, o) => ({ title: 'Painted water tank', does: `A timber water tank on a trestle, painted ${o?.colour || 'its colour'}. Turn it to paint it another colour`, look: LOOKS.lawn }),
  grainelevator: (id, live) => ({ title: 'Grain elevator', does: `A timber grain elevator whose grain pile rises with the agents at work. ${working(live, 'grainelevator', 'elevator')}`, look: LOOKS.lawn }),
  freightyard: (id, live, o) => ({ title: 'Freight yard', does: `A timber loading platform where freight wagons call to load crates and barrels. ${yardSays(live, o, 'freight yard')}`, look: LOOKS.lawn }),
  builders: (id, live) => ({ title: "Builders' site", does: `A timber frame going up with a hand winch and sawhorses. ${working(live, 'builders', 'site')}`, look: LOOKS.lawn }),
};

export { DOES, STAGE };
