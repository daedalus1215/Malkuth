// Town flow's wearing (spec §2.2): every module that keeps something of the sheet being worn (vehicles on the
// streets, boats on the river, the grid as last worked out, what's been seen) hands in how to drop it, and wear()
// drops them all before the next sheet goes on, so nothing of one outlives it. On its own, with nothing to import, so
// any module can register without loading the rest of the flow first.

const DROPS = new Set();
/** A module's cache: drop() is called by every wear. Returns how to stop. */
const onWear = (drop) => { DROPS.add(drop); return () => DROPS.delete(drop); };
/** Drops every cache (wear's first step). */
const dropAll = () => { for (const drop of DROPS) drop(); };

export { onWear, dropAll };
