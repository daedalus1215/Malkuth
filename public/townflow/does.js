// Town flow's "What it does": what each piece you build is for, said once, so its card and its Build menu
// button can't drift apart. Each sheet hands in a table of its own kinds (does: { ownKind: line }), City's the flow's
// defaults: a line is a sentence, or { does: the sentence, now(id, live): what it shows now, or null }, now reading
// the facts the build rules hand it (live: who's at work, who's sat at a café, what a pylon's strung to). A piece only
// for looks says LOOKS. What a sheet shows of an item goes by its counterparts (counterparts.js): its counterpart's
// line there; with none there, its City piece's, said as City's (it keeps that piece's rules); kept, not drawn, its
// own sheet's line, as its name is.
import { CITY, bareKind } from './stores.js';

const LOOKS = 'For looks: nothing on it changes with the work.';

/** A table's line, as { does, now }: a sentence alone, or { does, now }; null if none. */
const lineOf = (L) => (typeof L === 'string' ? { does: L, now: null } : L?.does ? { does: L.does, now: L.now || null } : null);
/** A sentence after "As City's café: ", its first letter small (City's lines start with a plain word, never a name). */
const after = (s) => s.charAt(0).toLowerCase() + s.slice(1);

/**
 * What it does, among sheets (counterparts.js hands in its own: sheets, kindIn, show and sheetOf). doesOf(it, to):
 * what sheet to says item it does: { does, now }, or null (a sheet's own piece, with no line and no City piece).
 */
function doesAmong({ sheets, kindIn, show, sheetOf }) {
  const own = (kind) => lineOf(sheets[sheetOf(kind)]?.does?.[bareKind(kind)]);
  /** Its City piece's line, as said under another sheet: "As City's café: a figure sits...", for looks as it is. */
  function cityLine(kind) {
    const city = kindIn(kind, CITY);
    const L = city && lineOf(sheets[CITY]?.does?.[city]);
    if (!L) return null;
    if (sheetOf(kind) === CITY || L.does === LOOKS) return L;
    const title = (sheets[CITY]?.catalog?.[city]?.title || city).toLowerCase();
    return { does: `As City's ${title}: ${after(L.does)}`, now: L.now };
  }
  return function doesOf(it, to) {
    if (!it?.kind) return null;
    const s = show(it, to);
    if (s.hidden) return own(it.kind) || cityLine(it.kind); // (kept, not drawn: its own sheet's, as its name)
    const mine = own(s.kind);
    const city = cityLine(s.kind);
    if (!mine) return city;
    return { does: mine.does, now: mine.now || city?.now || null }; // (what it shows now: the sheet's, else its City piece's)
  };
}

export { LOOKS, lineOf, doesAmong };
