// Town flow's stores: what a town keeps that every sheet dressing it shares, and what each sheet keeps for itself.
// Kept on the server with the town (lib/towns.js), and in the browser for a page that opens before the server's is in.
//
// - **Looks** (an agent's building's chosen kind and crown) are kept per sheet: sheet -> session key -> look. A look
//   chosen under City never shows under Edo; a sheet with none chosen goes by its seeded pick. City's are the ones the
//   server has always kept (towns.looks), so nothing saved is rewritten; every other sheet's go in towns.sheetLooks.
// - **Sites** (where each finished agent's building stands) and **zones** (what each block is zoned for) are the town's,
//   shared by every sheet: a site's place is part of the town, and so is a block's zone.
// - **Kinds**: a built item's kind is named with the sheet it was built under (`japan.edo:sake-brewery`). A bare kind
//   is City's, so everything already built stays City's.
//
// (Decided in "Town flow: one town per theme, or one town every theme dresses"; spec §3.2.)

export const CITY = 'city';
const NAME = /^[a-z0-9-]{1,40}$/;
/** A sheet's id: `city`, or a theme's sheet such as `japan.edo` (ASCII: it goes in keys and saved files). */
export const SHEET = /^[a-z][a-z0-9]{0,15}(?:\.[a-z][a-z0-9]{0,15})?$/;

// ---------- kinds, named with their sheet ----------

/** The sheet a built item's kind was built under: the part before ':' (none: City's). */
export const sheetOfKind = (kind) => { const i = typeof kind === 'string' ? kind.indexOf(':') : -1; return i > 0 ? kind.slice(0, i) : CITY; };
/** A kind's own name, without its sheet. */
export const bareKind = (kind) => { const i = typeof kind === 'string' ? kind.indexOf(':') : -1; return i > 0 ? kind.slice(i + 1) : kind; };
/** The kind name sheet gives its own piece name: bare for City (as ever), `sheet:name` for every other. */
export const kindIn = (sheet, name) => (sheet === CITY ? name : `${sheet}:${name}`);

// ---------- what the browser keeps ----------

function stored(key, valid) {
  try { return Object.entries(JSON.parse(localStorage.getItem(key)) || {}).filter(([k, v]) => typeof k === 'string' && valid(v)); } catch { return []; }
}
function keeper(key, map) {
  return () => { try { localStorage.setItem(key, JSON.stringify(Object.fromEntries(map))); } catch { /* no storage */ } };
}

/**
 * A keyed store mirrored with the server's: { map, adopt(theirs), sync(sink, theirs), send(changes) }. adopt takes the
 * server's word (every page's) in place of mine, keeping, the first time, any only this browser has; sync sends those
 * and every change from then on, wrapped by wrap ({ [key]: value | null } -> the body the server takes).
 */
function mirrored(storageKey, valid, wrap) {
  const map = new Map(stored(storageKey, valid));
  const keep = keeper(storageKey, map);
  let sink = null;
  return {
    map,
    keep,
    heard: () => sink != null,
    adopt(theirs) {
      if (!theirs || typeof theirs !== 'object') return false;
      const before = JSON.stringify(Object.fromEntries(map));
      const had = new Map(map);
      map.clear();
      for (const [k, v] of Object.entries(theirs)) if (valid(v)) map.set(k, v);
      if (!sink) for (const [k, v] of had) if (!map.has(k)) map.set(k, v);
      keep();
      return JSON.stringify(Object.fromEntries(map)) !== before;
    },
    sync(to, theirs) {
      sink = to;
      const only = Object.fromEntries([...map].filter(([k]) => !(theirs && typeof theirs === 'object' && k in theirs)));
      if (Object.keys(only).length) sink(wrap(only));
    },
    send(changes) { sink?.(wrap(changes)); },
  };
}

// ---------- looks, per sheet ----------

const PARTS = ['kind', 'crown'];
/** A look as kept: { kind, crown }, either or both, each a name. */
export const isLook = (L) => !!L && typeof L === 'object' && !Array.isArray(L) && Object.keys(L).length > 0
  && Object.entries(L).every(([k, v]) => PARTS.includes(k) && typeof v === 'string' && NAME.test(v));

const LOOKS = new Map(); // sheet -> its mirrored store
function looksOf(sheet) {
  if (!SHEET.test(sheet)) throw new Error(`not a sheet: ${sheet}`);
  let s = LOOKS.get(sheet);
  if (!s) {
    s = sheet === CITY
      ? mirrored('malkuth.city.looks', isLook, (looks) => ({ looks })) // (City's, where they've always been)
      : mirrored(`malkuth.${sheet}.looks`, isLook, (looks) => ({ sheetLooks: { [sheet]: looks } }));
    LOOKS.set(sheet, s);
  }
  return s;
}
/** The server's looks for sheet, out of the town it sends (City's: towns.looks; every other's: towns.sheetLooks[sheet]). */
export const looksIn = (doc, sheet) => (sheet === CITY ? doc?.looks : doc?.sheetLooks?.[sheet]) || {};

/** The look chosen under sheet for the building of the session with this key, if any: { kind, crown }, either or both. */
export const chosenLook = (sheet, key) => (key && looksOf(sheet).map.get(key)) || null;
/** Takes the server's looks for sheet (all of them, every page's word) in place of mine. */
export const adoptLooks = (sheet, looks) => looksOf(sheet).adopt(looks);
/** From now on, each look chosen under sheet goes to sink; any only this browser has go now. */
export const syncLooks = (sheet, sink, looks) => looksOf(sheet).sync(sink, looks);
/** The look under sheet for key's building from now on ({ kind, crown }, either or both; empty or null: the seeded pick again). */
export function chooseLook(sheet, key, look) {
  if (!key) return;
  const s = looksOf(sheet);
  const L = Object.fromEntries(PARTS.filter((k) => look?.[k] != null).map((k) => [k, look[k]]));
  if (Object.keys(L).length) s.map.set(key, L);
  else s.map.delete(key);
  s.keep();
  s.send({ [key]: Object.keys(L).length ? L : null });
}

// ---------- sites, the town's ----------

/**
 * A site as kept: { lot (the block it stands on: its own lot's, another project's, or an area's), at: [x, y] (its
 * building's top corner, from that block's), kind, crown, seed, and free (true: put there on purpose, standing
 * there even while its chat is in a group with an area) }. Its kind and crown are the look it had under City
 * (sites have always been City's); another sheet dresses the site with its own chosen look for that session, or
 * its seeded pick.
 */
export const isSite = (s) => !!s && typeof s === 'object' && !Array.isArray(s) && typeof s.lot === 'string' && s.lot.length < 1024
  && Array.isArray(s.at) && s.at.length === 2 && s.at.every(Number.isFinite)
  && PARTS.every((k) => s[k] == null || (typeof s[k] === 'string' && NAME.test(s[k])))
  && (s.seed == null || (Number.isInteger(s.seed) && s.seed >= 0 && s.seed < 1000))
  && (s.free == null || s.free === true);
const SITES = mirrored('malkuth.city.sites', isSite, (sites) => ({ sites })); // (the storage key from when they were City's)

/** Where the building of the session with this key stands for good, if it does: { lot, at, kind, crown, seed }. */
export const siteOf = (key) => (key && SITES.map.get(key)) || null;
export const adoptSites = (sites) => SITES.adopt(sites);
export const syncSites = (sink, sites) => SITES.sync(sink, sites);
/** Keeps key's building where it stands ({ lot, at, kind, crown, seed }), for good, and sends it. */
export function keepSite(key, site) {
  if (!key || !isSite(site)) return;
  const round = (v) => Math.round(v * 1000) / 1000;
  const s = { lot: site.lot, at: [round(site.at[0]), round(site.at[1])], ...(site.kind ? { kind: site.kind } : {}), ...(site.crown ? { crown: site.crown } : {}), ...(site.seed != null ? { seed: site.seed } : {}), ...(site.free === true ? { free: true } : {}) };
  if (JSON.stringify(SITES.map.get(key)) === JSON.stringify(s)) return;
  SITES.map.set(key, s);
  SITES.keep();
  SITES.send({ [key]: s });
}
/** Forgets key's site, and sends that: its building goes back to its station (a move undone), or isn't kept. */
export function forgetSite(key) {
  if (!key || !SITES.map.has(key)) return;
  SITES.map.delete(key);
  SITES.keep();
  SITES.send({ [key]: null });
}
/** Every site, as [key, site]. */
export const allSites = () => [...SITES.map];
/** Forgets them all (the tests' fresh start). */
export const clearSites = () => { SITES.map.clear(); SITES.keep(); };

// ---------- zones, the town's ----------

/** What a block or cell can be zoned for, besides the default (which is kept as no entry). */
export const ZONE_IDS = ['downtown', 'industry', 'residential', 'commercial', 'harbor', 'civic'];
export const DEFAULT_ZONE = 'downtown';
const isZone = (z) => ZONE_IDS.includes(z) && z !== DEFAULT_ZONE;
const ZONES = mirrored('malkuth.city.zones', isZone, (zones) => ({ zones })); // (the storage key from when they were City's)
let GEN = 0; // (how many times they've changed: a sheet draws its ground again when they do)

/** What lot key's block (or `cell:ci,cj`) is zoned for: one of ZONE_IDS ('downtown' when it's kept as nothing). */
export const zoneOf = (key) => (key != null && ZONES.map.get(key)) || DEFAULT_ZONE;
export const zonesGen = () => GEN;
/** Whether the server's zones are in: what's zoned is every page's word, not a guess. */
export const zonesHeard = () => ZONES.heard();
/**
 * Takes the server's zones (doc: the town it sends). A town with no zones in it at all is from a server that doesn't
 * keep them yet: mine stand.
 */
export function adoptZones(doc) {
  if (!doc || typeof doc !== 'object' || !doc.zones || typeof doc.zones !== 'object') return false;
  const changed = ZONES.adopt(doc.zones);
  if (changed) GEN++;
  return changed;
}
export const syncZones = (sink, doc) => ZONES.sync(sink, doc?.zones && typeof doc.zones === 'object' ? doc.zones : {});
/** Zones key's block for zone (one of ZONE_IDS), kept and sent. Returns whether that changed it. */
export function chooseZone(key, zone) {
  if (!key || !ZONE_IDS.includes(zone) || zoneOf(key) === zone) return false;
  if (zone === DEFAULT_ZONE) ZONES.map.delete(key);
  else ZONES.map.set(key, zone);
  GEN++;
  ZONES.keep();
  ZONES.send({ [key]: zone === DEFAULT_ZONE ? null : zone });
  return true;
}
