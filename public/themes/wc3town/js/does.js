// What each piece you build in Human's lands does (docs/specs/warcraft-town.md §7): one line for every piece in
// its Build menu, its Buildings row and its Trades row (Town flow's does.js). Each keeps its City pair's rules, so
// where one shows something now it reads the same facts as City's (live: City's does.js says what they are), said in
// Human's words: the cart where City has a bus, peasants on the lumber run where it has lorries, a town where it has a
// block. The church, Human's own, lights a candle for each agent at work. A piece whose drawing doesn't change with the
// work says so (LOOKS): the lanterns, the maypole, the altar's braziers and the beacon's fire go whether agents work or
// not. Human keeps no supply network and no railway, so City's pylons, plants and track are kept, not drawn, saying
// City's lines. Nothing here reads a theme or Town flow: what it needs of them is handed in (wc3town.js).
import { DOOR } from './buildings-plan.js';

const CART = { one: 'cart', many: 'carts', places: 'waystones and barracks' };

/**
 * Human's table, from what it's handed: LOOKS (Town flow's for-looks line), and City's stopSays, yardSays and working
 * (city/js/does.js: a stop's and a yard's live lines in a sheet's words, and "n agents at work").
 */
function humanDoes({ LOOKS, stopSays, yardSays, working }) {
  const cartSays = stopSays(CART);
  return {
    waystone: {
      does: 'The cart comes along the road it faces and its peasant stops here for a few seconds, then the next a little later.',
      now: cartSays,
    },
    stall: LOOKS,
    tavern: {
      does: `A regular stands at its door for each agent at work, up to ${DOOR.length}, and goes when its agent stops.`,
      now: (id, live) => {
        const n = Math.min(DOOR.length, live.seated(id).length);
        return n ? `${n} at its door: one for each agent at work` : 'nobody at its door now';
      },
    },
    green: LOOKS,
    altar: LOOKS,
    footbridge: LOOKS,
    beacon: LOOKS,
    church: {
      does: 'A candle is lit in a window for each agent at work, as many as the windows you can see.',
      now: (id, live) => `${working(live.busy())} now`,
    },
    barracks: {
      does: 'The cart stops at it, as at a waystone; and when an agent on its town or a neighbour\'s awaits orders, a footman marches from it to stand at the agent\'s door till the wait ends.',
      now: cartSays,
    },
    lists: 'Its crowd on the stands gets to its feet when an agent finishes or a town earns a landmark.', // (what it shows now: City's stadium's score)
    bannerpole: { does: LOOKS, now: () => 'turn it for its banner in the next colour' },
    farm: 'Its stooks pile higher as more agents are at work, one to eight, and come down as they stop.',
    lumbermill: {
      does: 'Peasants on the lumber run walk to it from the road it faces and wait while their logs are bundled, more often while agents are at work; sawdust flies while one waits.',
      now: yardSays({ many: 'peasants', loading: 'a peasant is waiting for its logs' }),
    },
    blacksmith: {
      does: 'Its smith hammers at the anvil, sparks flying and the chimney smoking, while agents are at work; its forge glows always.',
      now: (id, live) => (live.busy() ? `at the anvil: ${working(live.busy())}` : 'quiet: no agents at work'),
    },
  };
}

export { humanDoes };
