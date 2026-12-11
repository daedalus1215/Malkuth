// Town flow's counterparts (spec §3.3, §6): what one sheet's built item is in another. Each sheet holds a table from
// City's kinds to its own (counterparts: { cityKind: ownKind, or null: none }), so an era's item goes to the other era
// through City, unless a sheet says outright what another's is (direct: { otherSheet: { theirKind: ownKind } }). A
// counterpart takes the item's exact squares and side (a piece turned for its colour: the colour at the same place
// among the showing sheet's four); one that can't fill the same squares, or with none, is kept, not drawn: it still
// takes up its ground in every sheet's placement, still takes in its tickets, keeps its own name ("Pylon · not drawn
// in Sengoku"), and can be taken down from a list. Looks never translate.
import { CITY, sheetOfKind, bareKind, kindIn } from './stores.js';
import { doesAmong } from './does.js';

/**
 * The counterparts among sheets: { [id]: { label, catalog: { ownKind: { title, size } }, counterparts, direct,
 * turnColours: { ownKind: [four colours, by side] }, does: { ownKind: what it does (does.js) } } } (City's among them,
 * its table empty: it's the middle).
 */
function counterparts(sheets) {
  const reverse = new Map(); // (each sheet's table, back: ownKind -> cityKind)
  for (const [id, s] of Object.entries(sheets)) reverse.set(id, new Map(Object.entries(s.counterparts || {}).filter(([, k]) => k).map(([c, k]) => [k, c])));
  const sheetOf = (kind) => sheetOfKind(kind);
  const entryOf = (kind) => sheets[sheetOf(kind)]?.catalog?.[bareKind(kind)] || null;
  const sizeOf = (kind) => entryOf(kind)?.size ?? 1;

  /** What kind (with its sheet, as kept: 'japan.edo:sake', or City's bare) is under sheet to: its kind there, or null (none). */
  function kindIn_(kind, to) {
    const from = sheetOf(kind);
    if (from === to) return kind;
    const bare = bareKind(kind);
    const direct = sheets[to]?.direct?.[from]?.[bare];
    if (direct) return kindIn(to, direct);
    const city = from === CITY ? bare : reverse.get(from)?.get(bare);
    if (!city) return null;
    if (to === CITY) return sheets[CITY]?.catalog?.[city] ? city : null;
    const own = sheets[to]?.counterparts?.[city];
    return own ? kindIn(to, own) : null;
  }
  /**
   * Item it as sheet to shows it: { kind, at, side, colour (a piece turned for its colour: its colour there) }, or
   * { hidden: true } (kept, not drawn): none there, or not on the same squares.
   */
  function show(it, to) {
    if (sheetOf(it.kind) === to) return it; // (its own sheet's: as it is)
    const kind = kindIn_(it.kind, to);
    if (!kind || sizeOf(kind) !== sizeOf(it.kind)) return { hidden: true };
    const colours = sheets[to]?.turnColours?.[bareKind(kind)];
    return { ...it, kind, at: it.at, side: it.side, ...(colours ? { colour: colours[(it.side ?? 0) % colours.length] } : {}) };
  }
  /** What sheet to calls item it: its counterpart's name there, or its own with a note when it isn't drawn. */
  function nameOf(it, to) {
    const s = show(it, to);
    if (!s.hidden) return entryOf(s.kind)?.title || bareKind(s.kind);
    const own = entryOf(it.kind)?.title || bareKind(it.kind);
    return `${own} · not drawn in ${sheets[to]?.label || to}`;
  }
  /** The items (id -> item) sheet to keeps but doesn't draw, for its list to take them down from: [{ id, name }]. */
  const hiddenIn = (items, to) => [...items].filter(([, it]) => show(it, to).hidden).map(([id, it]) => ({ id, name: nameOf(it, to) }));
  /** How long one of kind runs (a footbridge: its own entry's, else its City piece's), or 0: it's square. */
  const lengthOf = (kind) => { const own = entryOf(kind)?.length; if (own) return own; const c = sheetOf(kind) === CITY ? null : kindIn_(kind, CITY); return (c && entryOf(c)?.length) || 0; };
  /**
   * The ground every item takes up, drawn or not, by its own sheet's size: [x0, y0, x1, y1] each, for every sheet's
   * placement; a footbridge its length along the way it runs (side 1: along x), as City's footOf.
   */
  const groundOf = (items) => [...items.values()].map((it) => {
    const n = sizeOf(it.kind), L = lengthOf(it.kind);
    const [w, d] = !L ? [n, n] : it.side === 1 ? [L, n] : [n, L];
    return [it.at[0], it.at[1], it.at[0] + w, it.at[1] + d];
  });
  /** The price of any sheet's kind (what it takes in, shown or not). */
  const priceOf = (kind) => entryOf(kind)?.price ?? 0;
  /** What sheet to says item it does (does.js): its counterpart's line there, else its City piece's; kept, not drawn, its own. */
  const doesOf = doesAmong({ sheets, kindIn: kindIn_, show, sheetOf });
  return { kindIn: kindIn_, show, nameOf, hiddenIn, groundOf, priceOf, sizeOf, doesOf };
}

export { counterparts };
