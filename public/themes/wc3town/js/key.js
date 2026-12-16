// Human's map key (Town flow's key.js; docs/specs/warcraft-town.md §5, §6, §14, §15): each signal on the map
// and what it means, in Human's words, over City's table (handed in: a signal drawn as City draws it says City's line).
// Its towers wear state signs, not a beacon and bubbles: a gold "!" when an agent awaits orders, a glint when its job's
// done, "z z" asleep, a violet spark by its peasant while it ponders, flames when it burns. Human keeps no railway and
// no supply network; its works' signs are its wagons on the roads. In City's car park's place, horses at a hitching
// rail before each castle, or nothing, as the Hitching rail setting has it. Nothing here reads a theme or Town flow.

/** Human's table, over City's (city: City's map key, city/js/key.js; carpark: the Hitching rail setting, 'horses' or 'none'). */
function humanKey(city, { carpark = 'horses' } = {}) {
  return {
    ...city,
    state: { sign: 'Signs over a tower', card: 'Its signs', says: 'Its agent\'s state, as below. A tower whose agent is idle shows nothing; one whose agent is at work has its peasant hammering at its foot.' },
    states: {
      thinking: 'a violet spark rising by its peasant',
      tool: 'its peasant hammering at its foot', responding: 'its peasant hammering at its foot',
      blocked: 'a gold "!" bobbing over it, as it needs you',
      done: 'a gold glint, pulsing, as its job\'s done',
      error: 'flames on it and smoke off its top, and a repair party on its way',
      asleep: '"z z" over it, the tower darkened',
    },
    bubbles: null,
    flag: { sign: 'Pennant off a tower\'s top', says: 'Its chat is in a group: every chat in the group flies its colour. Point at the tower, or select it, for the group\'s name on its tag.' },
    growing: { sign: 'Scaffold on a tower', unit: 'step', card: 'dust puffing as it rises', says: 'A tower rises with its agent\'s tokens: built up in scaffold, then each storey above the battlements in sixths, to the scout tower, the guard tower and its top tier; dust puffs while its agent works on it. A tier reached on screen plays its upgrade.' },
    works: null,
    traffic: { sign: 'Peasants, the cart and supply runs', says: 'Peasants on foot, carrying a hammer, lumber or gold: more the more agents are at work, and the more land there is, half as many after dark. The cart for each waystone or barracks you\'ve built facing a road; supply runs (an ox wagon now and then) for each works at work; a peasant on the lumber run calling at each lumber mill. Click one: how many, and why.' },
    fire: { sign: 'Repair party', says: 'An agent burning (in error): three peasants with hammers and a ladder run from the castle gate and hammer at its tower till it clears. Click them for their agent.' },
    police: { sign: 'Footman at a door', says: 'An agent awaiting orders: a footman marches from the nearest barracks (else the castle) and stands at its door till you answer. No soldiers walk the roads otherwise. Click him for his agent.' },
    walkers: null,
    carpark: carpark === 'none' ? null : { sign: 'Horses at a castle\'s hitching rail', says: 'One for each agent on its town (not those put to rest), three at most. A town zoned industrial has its wagon yard by the gate instead.' },
    trains: null,
    boats: { sign: 'Barges on the river', says: 'One, and one more for every two agents at work, eight at most.' },
    lit: { sign: 'Lanterns and lit windows after dark', says: 'A lantern over each tower\'s door after dark while its agent is awake; one asleep is dark. The castle\'s windows are always lit at night; the cottages round the town light by chance. A harbour light burns at the mouth of a harbour block\'s basin.' },
    celebration: { sign: 'Light or fireworks over a castle', says: 'The town has just earned a landmark (at 10, 25, 60 and 120 hours of agent time on its project): as the Celebration setting has it, a level-up light, or fireworks off the walls in gold, white and the castle\'s colour.' },
    cheer: { sign: 'The tournament lists\' crowd', says: 'Its crowd gets to its feet when an agent finishes or a town earns a landmark. (A tavern\'s regulars at its door are the agents at work.)' },
    suburbs: { sign: 'Cottages spreading', says: 'One more cell of cottages and fields for every 5 hours of all-time agent time, each built up bit by bit.' },
  };
}

export { humanKey };
