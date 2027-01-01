// Town flow's front door (spec §2.1, §2.2; ADR 0001): what the app talks to. The town the server keeps goes through
// here to every sheet's part of it, whichever sheet is showing (each sheet's looks, the shared sites and zones, and
// the flow's store of built items); and wear(sheet) puts a sheet on, every cache from the last one dropped.
import { adoptLooks, syncLooks, looksIn, adoptSites, syncSites, adoptZones, syncZones } from './stores.js';
import { onWear, dropAll } from './wear.js';
import { counterparts } from './counterparts.js';
import { keepSeasons } from './seasons.js';
import { keepRailway } from './rail.js';
import { keepSupply } from './power.js';

const SHEETS = []; // (the sheets known, by id: each one's looks are taken in and sent, worn or not)
let ITEMS = null; // (the flow's store of built items: { adopt(own, doc), sync(sink) }, kept with the town as 'city')
let WORN = null;

const TABLES = {}; // (each sheet's kinds and counterparts: counterparts.js)
let SHOWN = null;
/**
 * A sheet the flow knows (its id: 'city', 'japan.edo'), so its looks come and go with the town; and its table, for
 * what its items are under the others: { label, catalog (its kinds: { title, size, price }), counterparts, direct,
 * turnColours }.
 */
function knowSheet(id, table = null) {
  if (!SHEETS.includes(id)) SHEETS.push(id);
  if (table) { TABLES[id] = table; SHOWN = null; }
}
/** The counterparts among the sheets known (counterparts.js): what each one's items are under each other. */
const shownBy = () => (SHOWN ||= counterparts(TABLES));
/** The flow's store of built items (one for every sheet: kinds of other sheets than City's carry their sheet). */
const useItems = (store) => { ITEMS = store; };

/** The town as the server has it, taken in: the built items, each sheet's looks, the sites, then the zones (true if they changed). */
function adoptTown(doc) {
  ITEMS?.adopt(doc?.city, doc);
  for (const id of SHEETS) adoptLooks(id, looksIn(doc, id));
  adoptSites(doc?.sites || {});
  return adoptZones(doc);
}
/** From now on, this page's own changes to the town go to sink (once the server's has been heard). */
function syncTown(sink, doc) {
  ITEMS?.sync(sink);
  for (const id of SHEETS) syncLooks(id, sink, looksIn(doc, id));
  syncSites(sink, doc?.sites || {});
  syncZones(sink, doc);
}

/**
 * Puts sheet on: every cache dropped (each module's onWear: wear.js), its three optional features as it keeps them
 * (keeps.railway and keeps.supply, true unless false: rail.js, power.js; keeps.seasons, false unless true:
 * seasons.js), then the sheet's own wear(ctx) with a context of its own for this wearing. The sheet worn. The flow
 * sets the keeps, not the sheet, so one that says nothing of them never wears the last sheet's (#181).
 */
function wear(sheet) {
  dropAll();
  const keeps = sheet?.keeps || {};
  keepRailway(keeps.railway);
  keepSupply(keeps.supply);
  keepSeasons(keeps.seasons === true);
  WORN = sheet;
  sheet?.wear?.({ sheet: sheet.id });
  return sheet;
}
const worn = () => WORN;

export { knowSheet, shownBy, useItems, onWear, adoptTown, syncTown, wear, worn };
