// Each era's looks (docs/specs/japan-theme.md §4.2, §5.2): Town flow's look rules over the era's kinds, crowns and their
// chances, so neighbours never match; the looks you choose kept under the era's own sheet (they never translate); and
// the pagoda among the kinds, its crown always the sōrin (no Change crown for it).
import { hash } from '../../draw.js';
import { lookRules } from '../../townflow/looks.js';
import { siteOf, chosenLook, chooseLook } from '../../townflow/stores.js';

/** The look rules for sheet (its id, kindsOf, crownsOf, weights, titles). */
function eraLooks(sheet) {
  const places = new Map(); // (each agent's ward and station, as its building was last drawn: for its picture in its panel)
  const rules = lookRules({
    kindsOn: () => sheet.kindsOf, // (every ward hands out the same: Japan's industry shows in the yard, never by swapping the building)
    kinds: sheet.kindsOf,
    crowns: sheet.crownsOf,
    weights: sheet.weights,
    titles: sheet.titles || {},
    bare: (kind) => kind === 'pagoda', // (the pagoda: always its sōrin)
    hash,
    places,
    siteOf,
    chosenLook: (key) => chosenLook(sheet.id, key),
    chooseLook: (key, look) => chooseLook(sheet.id, key, look),
  });
  return { ...rules, places };
}

export { eraLooks };
