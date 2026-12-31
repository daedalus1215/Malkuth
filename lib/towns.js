// The town, kept here so every page sees the same map: each lot's rally point, and where a lot's been moved to on the
// map (its slot: see the world's moveLot). A page sends what changed, and every page takes it. The park theme keeps
// where its rides were put here too (rides), which attraction each is (kinds), and what you've built in it that isn't a
// chat's (park: its items, the day it opened, from when its tickets count, and the takings of what's been taken down,
// kept). The city keeps the look you've chosen for an agent's tower here (looks: its kind, its crown, or both), and
// what you've built in it (city: its items and takings, as the park's; the tickets are one balance, counted from
// park.opened, whichever built first), and where each finished agent's tower stands, with the look it had (sites: a
// session done with leaves its tower standing, lib/state.js rested; the park's stand in rides, as one you've put down);
// and what each project's block is zoned for (zones: by lot key, 'industry' where it's industrial; downtown isn't
// kept). Every Town-flow sheet dresses this one town (public/townflow/stores.js): an item's kind is named with the
// sheet it was built under ('japan.edo:sake-brewery'; a bare kind is City's), and looks are kept per sheet, City's in
// looks and every other sheet's in sheetLooks (sheet id -> session key -> look). Matter keeps where each chat's mote
// has been put (motes: session key -> the lot or Area key it was dragged into; the mote roams anywhere in that lot's
// or Area's ground, drawn-only — its project, cell and group are its own still).

/** A town with nothing in it yet. */
export const emptyTowns = () => ({ rally: {}, slots: {}, rides: {}, kinds: {}, looks: {}, sheetLooks: {}, sites: {}, zones: {}, motes: {}, park: { opened: null, items: {}, takings: {} }, city: { items: {}, takings: {} } });
const MAX_RIDES = 4000; // (a page gone wrong can't fill the file; the finished chats' rides stand among them, lib/state.js REST_MAX)
const MAX_ITEMS = 500;
const MAX_WALKS = 3000; // (a walkway is an item a square, so it has a cap of its own: a long one can't use up the rest's)
const LAID = new Set(['walkway', 'track']); // (what's laid a square at a time: the park's walkways, the city's railway track)
const isLaid = (it) => LAID.has(it?.kind);
const MAX_TAKINGS = 5000; // (items taken down, each its takings kept)
const isItemId = (id) => /^item:[a-z0-9]{1,24}$/.test(id);
/** A sheet's id: `city`, or a theme's sheet such as `japan.edo` (public/townflow/stores.js SHEET). */
const SHEET = /^[a-z][a-z0-9]{0,15}(?:\.[a-z][a-z0-9]{0,15})?$/;
const MAX_SHEETS = 64; // (every era of every theme, built and to come: docs/specs/eras.md §3.1)
/** A built item's kind: its name, after the sheet it was built under if that isn't City ('japan.edo:sake-brewery'). */
const KIND = /^(?:[a-z][a-z0-9]{0,15}(?:\.[a-z][a-z0-9]{0,15})?:)?[a-z0-9-]{1,40}$/;
/**
 * A park item as kept: { kind (its sprite's name), at: [x, y] (its top corner, whole tiles), built (when it was put
 * down: what it's taken in counts from then, a move and all), side (a railway station's: which side of the line it
 * stands on, 0 to 3), rev }.
 */
const isItem = (it, id) => isItemId(id) && !!it && typeof it === 'object' && typeof it.kind === 'string' && KIND.test(it.kind)
  && isPoint(it.at) && it.at.every(Number.isInteger) && (it.rev == null || Number.isFinite(it.rev)) && (it.built == null || Number.isFinite(it.built))
  && (it.side == null || [0, 1, 2, 3].includes(it.side));
/** What an item taken down had taken in: whole tickets. */
const isTakings = (n) => Number.isInteger(n) && n >= 0 && n <= 1e7;

/** A tower's look as kept: { kind, crown }, either or both, each a name (the city's own: tower.js KINDS, skyline.js CROWNS). */
const LOOK_PARTS = ['kind', 'crown'];
const isLook = (L) => !!L && typeof L === 'object' && !Array.isArray(L) && Object.keys(L).length > 0
  && Object.entries(L).every(([k, v]) => LOOK_PARTS.includes(k) && typeof v === 'string' && /^[a-z0-9-]{1,40}$/.test(v));
/**
 * A finished agent's tower as kept: { lot (the block it stands on: its own lot's, another project's, or an area's
 * (`area:<group id>`)), at: [x, y] (its top corner, from that block's), kind, crown, seed (the look it had), and
 * free (true: put there on purpose, standing there even while its chat is in a group with an area) }.
 */
const isSite = (s) => !!s && typeof s === 'object' && !Array.isArray(s) && typeof s.lot === 'string' && s.lot.length < 1024
  && isPoint(s.at) && s.at.every((v) => Math.abs(v) < 1e5)
  && LOOK_PARTS.every((k) => s[k] == null || (typeof s[k] === 'string' && /^[a-z0-9-]{1,40}$/.test(s[k])))
  && (s.seed == null || (Number.isInteger(s.seed) && s.seed >= 0 && s.seed < 1000))
  && (s.free == null || s.free === true);
const siteOf = (s) => ({ lot: s.lot, at: [s.at[0], s.at[1]], ...Object.fromEntries(LOOK_PARTS.filter((k) => s[k] != null).map((k) => [k, s[k]])), ...(s.seed != null ? { seed: s.seed } : {}), ...(s.free === true ? { free: true } : {}) });

/** A block's zone as kept (Town flow's stores.js ZONE_IDS, but its default, downtown, which is kept as no entry). */
const ZONES = ['industry', 'residential', 'commercial', 'harbor', 'civic'];

const isSlot = (s) => Number.isInteger(s) && s >= 0 && s < 10000;
const isPoint = (p) => Array.isArray(p) && p.length === 2 && p.every((v) => Number.isFinite(v));

/**
 * Merges what a page sent ({ rally: { [lot key]: [x, y] | null }, slots: { [lot key]: slot | null }, and the park's and
 * the city's, below }) into towns. Returns { towns, changed }: towns is a new object when anything changed.
 */
export function mergeTowns(towns, incoming) {
  let out = towns;
  let changed = false;
  const own = () => { if (out === towns) out = { ...towns, rally: { ...towns.rally }, slots: { ...(towns.slots || {}) }, rides: { ...(towns.rides || {}) }, kinds: { ...(towns.kinds || {}) }, looks: { ...(towns.looks || {}) }, sheetLooks: Object.fromEntries(Object.entries(towns.sheetLooks || {}).map(([k, v]) => [k, { ...v }])), sites: { ...(towns.sites || {}) }, zones: { ...(towns.zones || {}) }, motes: { ...(towns.motes || {}) }, park: { opened: towns.park?.opened ?? null, items: { ...(towns.park?.items || {}) }, takings: { ...(towns.park?.takings || {}) } }, city: { items: { ...(towns.city?.items || {}) }, takings: { ...(towns.city?.takings || {}) } } }; };
  if (!incoming || typeof incoming !== 'object') return { towns, changed };
  if (incoming.rally && typeof incoming.rally === 'object') {
    for (const [key, p] of Object.entries(incoming.rally)) {
      if (p === null) {
        if (key in out.rally) { own(); delete out.rally[key]; changed = true; }
      } else if (isPoint(p) && !(isPoint(out.rally[key]) && out.rally[key][0] === p[0] && out.rally[key][1] === p[1])) {
        own();
        out.rally[key] = p;
        changed = true;
      }
    }
  }
  if (incoming.slots && typeof incoming.slots === 'object') {
    for (const [key, s] of Object.entries(incoming.slots)) {
      const was = (out.slots || {})[key];
      if (s === null) {
        if (was != null) { own(); delete out.slots[key]; changed = true; }
      } else if (isSlot(s) && s !== was) {
        own();
        // (one spot, one lot: another that was there has been moved off it, by whoever moved this one there)
        for (const [k, v] of Object.entries(out.slots)) if (v === s && k !== key) delete out.slots[k];
        out.slots[key] = s;
        changed = true;
      }
    }
  }
  // the park theme's rides, where each chat's was put (its session key -> its top corner in tiles, or null: back in
  // its slot; a third 1: put there on purpose outside its group's garden, as a town site's free)
  const isRide = (p) => Array.isArray(p) && p.every(Number.isFinite) && p.every(Number.isInteger) && (p.length === 2 || (p.length === 3 && p[2] === 1));
  if (incoming.rides && typeof incoming.rides === 'object') {
    for (const [key, p] of Object.entries(incoming.rides)) {
      const was = (out.rides || {})[key];
      if (p === null) {
        if (was) { own(); delete out.rides[key]; changed = true; }
      } else if (key.length < 256 && isRide(p) && !(isRide(was) && was[0] === p[0] && was[1] === p[1] && was[2] === p[2])) {
        if (!was && Object.keys(out.rides || {}).length >= MAX_RIDES) continue;
        own();
        out.rides[key] = p.length === 3 ? [p[0], p[1], 1] : [p[0], p[1]];
        changed = true;
      }
    }
  }
  // and which attraction each chat's ride is (its session key -> a sprite's name, or null: back to the one it'd get)
  if (incoming.kinds && typeof incoming.kinds === 'object') {
    for (const [key, k] of Object.entries(incoming.kinds)) {
      const was = (out.kinds || {})[key];
      if (k === null) {
        if (was) { own(); delete out.kinds[key]; changed = true; }
      } else if (key.length < 256 && typeof k === 'string' && /^[a-z0-9-]{1,40}$/.test(k) && k !== was) {
        if (!was && Object.keys(out.kinds || {}).length >= MAX_RIDES) continue;
        own();
        out.kinds[key] = k;
        changed = true;
      }
    }
  }
  // and the look of each chat's building, where you've chosen it (its session key -> { kind, crown }, either or both,
  // or null: back to the one its block gives it), kept per sheet: City's in looks, every other's in sheetLooks
  const mergeLooks = (got, kept) => {
    for (const [key, L] of Object.entries(got)) {
      const was = (kept() || {})[key];
      if (L === null) {
        if (was) { own(); delete kept()[key]; changed = true; }
      } else if (key.length < 256 && isLook(L)) {
        const look = Object.fromEntries(LOOK_PARTS.filter((k) => L[k] != null).map((k) => [k, L[k]]));
        if (JSON.stringify(look) === JSON.stringify(was)) continue;
        if (!was && Object.keys(kept() || {}).length >= MAX_RIDES) continue;
        own();
        kept()[key] = look;
        changed = true;
      }
    }
  };
  if (incoming.looks && typeof incoming.looks === 'object') mergeLooks(incoming.looks, () => out.looks);
  if (incoming.sheetLooks && typeof incoming.sheetLooks === 'object' && !Array.isArray(incoming.sheetLooks)) {
    for (const [sheet, got] of Object.entries(incoming.sheetLooks)) {
      if (sheet === 'city' || !SHEET.test(sheet) || !got || typeof got !== 'object' || Array.isArray(got)) continue;
      if (!(out.sheetLooks || {})[sheet]) {
        if (Object.keys(out.sheetLooks || {}).length >= MAX_SHEETS || !Object.values(got).some((L) => L !== null)) continue;
        own();
        out.sheetLooks[sheet] = {};
      }
      mergeLooks(got, () => out.sheetLooks[sheet]);
    }
  }
  // and where each finished agent's tower stands in the city, and the look it had (its session key -> { at, kind,
  // crown }, or null: taken down)
  if (incoming.sites && typeof incoming.sites === 'object') {
    for (const [key, S] of Object.entries(incoming.sites)) {
      const was = (out.sites || {})[key];
      if (S === null) {
        if (was) { own(); delete out.sites[key]; changed = true; }
      } else if (key.length < 256 && isSite(S)) {
        const site = siteOf(S);
        if (JSON.stringify(site) === JSON.stringify(was)) continue;
        if (!was && Object.keys(out.sites || {}).length >= MAX_RIDES) continue;
        own();
        out.sites[key] = site;
        changed = true;
      }
    }
  }
  // and what each project's block in the city is zoned for (its lot key -> 'industry', 'residential', 'commercial',
  // 'harbor' or 'civic'; or null: downtown again)
  if (incoming.zones && typeof incoming.zones === 'object' && !Array.isArray(incoming.zones)) {
    for (const [key, z] of Object.entries(incoming.zones)) {
      const was = (out.zones || {})[key];
      if (z === null) {
        if (was) { own(); delete out.zones[key]; changed = true; }
      } else if (key.length < 1024 && ZONES.includes(z) && z !== was) {
        if (!was && Object.keys(out.zones || {}).length >= MAX_RIDES) continue;
        own();
        out.zones[key] = z;
        changed = true;
      }
    }
  }
  // where each chat's mote has been put, on Matter (its session key -> a lot key, a folder, or an Area's `area:<id>`;
  // or null: back to its own lot or Area)
  const isMoteHome = (v) => typeof v === 'string' && v.length > 0 && v.length < 1100 && (v.startsWith('/') || v.startsWith('area:') || /^[^/:\s]+:\//.test(v));
  if (incoming.motes && typeof incoming.motes === 'object' && !Array.isArray(incoming.motes)) {
    for (const [key, v] of Object.entries(incoming.motes)) {
      const was = (out.motes || {})[key];
      if (v === null) {
        if (was) { own(); delete out.motes[key]; changed = true; }
      } else if (key.length < 256 && isMoteHome(v) && v !== was) {
        if (!was && Object.keys(out.motes || {}).length >= MAX_RIDES) continue;
        own();
        out.motes[key] = v;
        changed = true;
      }
    }
  }
  // the day you first built (once): the tickets count from it, the park's first build or the city's
  const park = incoming.park && typeof incoming.park === 'object' ? incoming.park : null;
  if (park && typeof park.opened === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(park.opened) && !towns.park?.opened) {
    own();
    out.park.opened = park.opened;
    changed = true;
  }
  // what you've built, in the park and in the city, each its own: its items, by id (null: demolished), the newest
  // word on each winning.
  for (const where of ['park', 'city']) {
    const got = incoming[where] && typeof incoming[where] === 'object' ? incoming[where] : null;
    if (got?.items && typeof got.items === 'object') {
      // (how many stand of each, for the caps: walkway squares, and the rest)
      const n = { walks: 0, rest: 0 };
      for (const it of Object.values(out[where]?.items || {})) n[isLaid(it) ? 'walks' : 'rest']++;
      for (const [id, it] of Object.entries(got.items)) {
        const was = out[where]?.items?.[id];
        if (it === null) {
          if (was) { own(); delete out[where].items[id]; n[isLaid(was) ? 'walks' : 'rest']--; changed = true; }
        } else if (isItem(it, id) && JSON.stringify(it) !== JSON.stringify(was)) {
          const which = isLaid(it) ? 'walks' : 'rest';
          if (!was && n[which] >= (isLaid(it) ? MAX_WALKS : MAX_ITEMS)) continue;
          if (was && (Number(it.rev) || 0) < (Number(was.rev) || 0)) continue;
          own();
          if (!was) n[which]++;
          out[where].items[id] = { kind: it.kind, at: [it.at[0], it.at[1]], ...(it.built != null ? { built: it.built } : {}), ...(it.side != null ? { side: it.side } : {}), ...(it.rev != null ? { rev: it.rev } : {}) };
          changed = true;
        }
      }
    }
    // what each item taken down had taken in, kept by its id: the first word stands (a page taking it down a moment
    // after another doesn't count it twice)
    if (got?.takings && typeof got.takings === 'object') {
      for (const [id, n] of Object.entries(got.takings)) {
        const kept = out[where]?.takings || {};
        if (!isItemId(id) || !isTakings(n) || id in kept || Object.keys(kept).length >= MAX_TAKINGS) continue;
        own();
        out[where].takings[id] = n;
        changed = true;
      }
    }
  }
  return { towns: out, changed };
}
