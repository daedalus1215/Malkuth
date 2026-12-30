// Town flow's placement on the lot: where each agent's building goes on its project's block, and where a block may go.
// The rules are the flow's; each sheet hands in its own data (spec §2.3): its slots on a block, a building's footprint
// and its point, and how it knows its sites, what you've built and the river. Moved from City's skyline.js, unchanged.
//
// The lot: blocks are ten squares a side, on a grid of cells (cell squares apart), a block's corner four squares
// before its cell's middle; the park in the middle is cell (0, 0). Every sheet shares it, as they share their sites.

const BLOCK = 10;
const PARK = [-4, -4, 6, 6]; // (the park in the middle, on the map)
const overlaps = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

/**
 * The placement rules over a sheet's data:
 *   slots      where buildings go on a block (each one's top corner, in the block's squares), in the order they're taken
 *   foot       a building's footprint, squares each way;  at: its point, from its top corner
 *   cell       the grid's cell, in squares;  lawn: a lawn's places each way from its cell's corner;  rings: how far out
 *   siteOf, keepSite, siteBoxes, allSites   the sites (stores.js), as the sheet sees them
 *   itemBoxes  () -> the boxes of what you've built;  itemsClear: (ox, oy) -> whether a block there misses all of it
 *   riverCell  i -> whether the river runs through column i
 *   lookOf     (id, station, plotKey, key) -> the look to keep with a building left standing
 */
export function placement(s) {
  const { slots, foot, at, cell, lawn, rings, siteOf, keepSite, siteBoxes, allSites, itemBoxes, itemsClear, riverCell } = s;

  /** Slot i's top corner on its block: the slots, then on out past the block's right edge, four to a column. */
  function slotOf(i) {
    if (i < slots.length) return slots[i];
    const k = i - slots.length;
    return [10.6 + 2.5 * Math.floor(k / 4), 0.7 + 2.5 * (k % 4)];
  }
  /** A building with its top corner at (x, y) on its block (from the block's corner): its point, and the plaza under it. */
  const towerAt = ([x, y]) => ({ at: [x + at[0], y + at[1]], deck: [Math.floor(x), Math.floor(y), Math.ceil(x + foot), Math.ceil(y + foot)] });
  const cornerOf = (e) => [e.gx - at[0], e.gy - at[1]];
  const middleOf = (e) => { const [x, y] = cornerOf(e); return [x + foot / 2, y + foot / 2]; };
  /** Where its building comes in the drawing order: by its middle. */
  const stationDepth = (e) => { const [x, y] = middleOf(e); return x + y; };

  /**
   * The places a block's buildings can go, on the map, nearest first: its own slots, then the lawns round it, ring by
   * ring of the grid's cells, each cell's nearest the block first. Not the park in the middle, nor a cell another
   * block's on.
   */
  function* placesFor(p, plots) {
    for (const [x, y] of slots) yield [p.ox + x, p.oy + y];
    const [ci, cj] = [Math.round((p.ox + 4) / cell), Math.round((p.oy + 4) / cell)];
    const blocks = new Set([...(plots?.values?.() || [])].map((q) => `${Math.round((q.ox + 4) / cell)},${Math.round((q.oy + 4) / cell)}`));
    const [mx, my] = [p.ox + 5, p.oy + 5];
    for (let r = 1; r <= rings; r++) {
      const ring = [];
      for (let i = ci - r; i <= ci + r; i++) for (let j = cj - r; j <= cj + r; j++) {
        if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== r || (i === 0 && j === 0) || blocks.has(`${i},${j}`)) continue;
        ring.push([i, j]);
      }
      ring.sort((a, b) => Math.hypot(a[0] - ci, a[1] - cj) - Math.hypot(b[0] - ci, b[1] - cj) || a[0] - b[0] || a[1] - b[1]);
      for (const [i, j] of ring) {
        const [x0, y0] = [cell * i - 4, cell * j - 4];
        const spots = lawn.flatMap((u) => lawn.map((v) => [x0 + u, y0 + v]));
        spots.sort((a, b) => Math.hypot(a[0] + foot / 2 - mx, a[1] + foot / 2 - my) - Math.hypot(b[0] + foot / 2 - mx, b[1] + foot / 2 - my) || a[0] - b[0] || a[1] - b[1]);
        yield* spots;
      }
    }
  }
  /** Whether block p has a place kept for building e: a lot's town Site, or an area's place on its group. */
  const sitedOn = (e, p) => {
    const key = e?.a?.key;
    if (!key || !p) return false;
    if (p.area) return !!p.sites && Array.isArray(p.sites[key]);
    const t = siteOf(key);
    return !!t && t.lot === p.key;
  };
  /** The kept place for e on p ({ at } in block squares), or null. */
  const siteAtOf = (e, p) => {
    const key = e?.a?.key;
    if (!key || !p) return null;
    if (p.area) return p.sites && Array.isArray(p.sites[key]) ? { at: p.sites[key] } : null;
    const t = siteOf(key);
    return t && t.lot === p.key ? t : null;
  };
  /**
   * e's kept town site wherever it stands (its own block, another project's, or an area's), as { t, host, abs }
   * (abs: its top corner on the map), or null when it has none or its block isn't in plots.
   */
  const siteAnyOf = (e, plots) => {
    const key = e?.a?.key;
    if (!key) return null;
    const t = siteOf(key);
    const host = t && plots?.get?.(t.lot);
    return host ? { t, host, abs: [host.ox + t.at[0], host.oy + t.at[1]] } : null;
  };
  /**
   * Where block p's n-th place for a building not standing for good is (its top corner on the map): the n-th of its
   * places clear of every building that is, of what you've built, and of other blocks' buildings out on the lawns.
   */
  function freeSpot(n, p, plots) {
    const own = [];
    if (p.area) { // (an area's own places are kept on its group, not the town's sites)
      for (const site of Object.values(p.sites || {})) own.push([p.ox + site[0], p.oy + site[1]]);
    } else {
      for (const o of p.ents || []) if (sitedOn(o, p)) { const t = siteAtOf(o, p); own.push([p.ox + t.at[0], p.oy + t.at[1]]); }
    }
    const stood = [...siteBoxes(plots, p.key), ...own.map(([x, y]) => [x, y, x + foot, y + foot]), ...itemBoxes()];
    for (const [, t] of allSites()) { // (a building put on another block, p's included: its kept box stands too)
      const q = plots?.get?.(t.lot);
      if (q) stood.push([q.ox + t.at[0], q.oy + t.at[1], q.ox + t.at[0] + foot, q.oy + t.at[1] + foot]);
    }
    for (const q of plots?.values?.() || []) { // (another block's buildings out on the lawns, where they stood last)
      if (q.key === p.key) continue;
      if (q.area) { // (another area's buildings, kept on it)
        for (const site of Object.values(q.sites || {})) stood.push([q.ox + site[0], q.oy + site[1], q.ox + site[0] + foot, q.oy + site[1] + foot]);
        continue;
      }
      for (const o of q.ents || []) {
        if (o.gx == null || o.station == null || sitedOn(o, q)) continue;
        const [x, y] = cornerOf(o);
        if (x < q.ox || y < q.oy || x >= q.ox + BLOCK || y >= q.oy + BLOCK) stood.push([x, y, x + foot, y + foot]);
      }
    }
    let k = 0;
    for (const [x, y] of placesFor(p, plots)) {
      const box = [x + 0.05, y + 0.05, x + foot - 0.05, y + foot - 0.05];
      if (stood.some((b) => overlaps(box, b))) continue;
      if (k++ === n) return [x, y];
    }
    const [x, y] = slotOf(slots.length + n); // (nowhere near was clear: on out past the block, as before)
    return [p.ox + x, p.oy + y];
  }
  /**
   * Agent e's building, station i on block p (the world's stationAt): its point, and the plaza under it, from the
   * block's corner. Where a site has it, there; one done with stands where it stood, and is kept there from now on, as
   * it is (its look too); the rest by station, in the places that are clear (freeSpot). With only i: its slot.
   * An area's buildings go where the area keeps them (its group's sites), the n-th free place in start order first.
   */
  function stationAt(i, e, p, plots) {
    if (!e || !p) return towerAt(slotOf(i));
    const key = e.a?.key;
    if (p.area) {
      if (key && p.sites?.[key]) return towerAt(p.sites[key]);
      const [x, y] = freeSpot(0, p, plots);
      const corner = [x - p.ox, y - p.oy];
      if (key) {
        p.sites ||= {};
        p.sites[key] = corner;
        (p.newSites ||= {})[key] = corner;
      }
      return towerAt(corner);
    }
    if (sitedOn(e, p)) return towerAt(siteAtOf(e, p).at);
    const any = siteAnyOf(e, plots); // (put on another block, or an area's ground: it stands there, from its own block)
    if (any) return towerAt([any.abs[0] - p.ox, any.abs[1] - p.oy]);
    let corner;
    // (where it stood, as it was left: not one kept on another block, its lot since joined or split off: it goes again)
    if (e.a?.rested && !siteOf(key) && e.gx != null) corner = [e.gx - at[0] - p.ox, e.gy - at[1] - p.oy];
    else {
      // (its station, less those before it standing for good on their sites: a building stays put when a neighbour goes)
      const n = i - (p.ents || []).filter((o) => o !== e && o.station != null && o.station < i && sitedOn(o, p)).length;
      const [x, y] = freeSpot(n, p, plots);
      corner = [x - p.ox, y - p.oy];
    }
    if (e.a?.rested && key && e.gone == null) { // (not one on its way out: taken down, it isn't kept again)
      const L = s.lookOf(e.id, i, p.key, key);
      keepSite(key, { lot: p.key, at: corner, kind: L.kind, crown: L.crown, seed: L.seed });
    }
    return towerAt(corner);
  }
  /**
   * Whether block key can go up with its corner at (ox, oy) (the world's lotClear, a new block or one moved): true, or
   * why not (words: the sheet's, by reason). Not on a cell the river runs through, where you've built, nor where
   * another block's buildings stand; and its own out on the lawns, that go with it, not onto another block or the park.
   */
  function blockClear(ox, oy, key, plots, words) {
    if (riverCell(Math.round((ox + 4) / cell))) return words.river;
    if (!itemsClear(ox, oy)) return words.built;
    const block = [ox, oy, ox + BLOCK, oy + BLOCK];
    if (siteBoxes(plots, key).some((b) => overlaps(b, block))) return words.sites;
    const others = [PARK, ...[...(plots?.values?.() || [])].filter((q) => q.key !== key).map((q) => [q.ox, q.oy, q.ox + BLOCK, q.oy + BLOCK])];
    for (const [, t] of allSites()) {
      if (t.lot !== key) continue;
      const [x, y] = [ox + t.at[0], oy + t.at[1]];
      if (others.some((o) => overlaps([x, y, x + foot, y + foot], o))) return words.lawns;
    }
    return true;
  }
  /**
   * What stands on the map but agent e's own building (boxes, [x0, y0, x1, y1]): every building kept on a site, every
   * agent's building where it's drawn, and what you've built. Not those in skip either (a set moved together: theirs
   * are lifted with it).
   */
  function standing(e, plots, skip = null) {
    const out = [...itemBoxes()];
    const lifted = new Set([...(skip || [])].map((o) => o?.a?.key).filter(Boolean));
    for (const [k, t] of allSites()) {
      const q = k !== e?.a?.key && !lifted.has(k) && plots?.get?.(t.lot);
      if (q) out.push([q.ox + t.at[0], q.oy + t.at[1], q.ox + t.at[0] + foot, q.oy + t.at[1] + foot]);
    }
    for (const q of plots?.values?.() || []) {
      for (const o of q.ents || []) {
        if (o === e || skip?.has(o) || o.gx == null || o.station == null) continue;
        const [x, y] = cornerOf(o);
        out.push([x, y, x + foot, y + foot]);
      }
    }
    return out;
  }
  /**
   * Where agent e's building would go, moved, with the pointer at map point at (its middle): the place nearest it
   * on any block it may stand on — p's own block and the lawns round it, another project's block (any zone) and
   * the lawns round that, or an area's ground — { spot (its top corner on the map), ok, why, foot, box (the ground
   * it takes there), block (the block that place belongs to), here (where it stands already) }. An area p confines
   * the move to that area (rearranging inside it). Not where something already stands, nor off every block's
   * ground (words: the sheet's, by reason). skip: the rest of a set moved with it (a Set of ents), standing
   * nowhere while they're lifted.
   */
  function moveSite(e, at, p, plots, words, skip = null) {
    const [cx, cy] = [at[0] - foot / 2, at[1] - foot / 2];
    if (!p || !e?.a?.key) return { spot: [cx, cy], ok: false, why: words.nokey, foot, block: null };
    const cellAt = (x, y) => `${Math.floor((x + 4) / cell)},${Math.floor((y + 4) / cell)}`;
    const sitesByLot = new Map(); // (every kept site, by the block it stands on: one pass for all blocks)
    for (const [, t] of allSites()) { const list = sitesByLot.get(t.lot) || []; list.push(t); sitesByLot.set(t.lot, list); }
    /** The ground block q holds: its own, the lawns next to it, and any lawn further out one of its buildings stands on. */
    const heldOf = (q) => {
      const held = new Set();
      for (const o of q.ents || []) if (o.gx != null && o.station != null) { const [x, y] = cornerOf(o); held.add(cellAt(x, y)); }
      if (q.area) for (const site of Object.values(q.sites || {})) held.add(cellAt(q.ox + site[0], q.oy + site[1]));
      else for (const t of sitesByLot.get(q.key) || []) held.add(cellAt(q.ox + t.at[0], q.oy + t.at[1]));
      return held;
    };
    const hosts = p.area ? [p] : [...(plots?.values?.() || [])];
    if (!p.area && !hosts.includes(p)) hosts.unshift(p);
    hosts.sort((a, b) => (a === p ? -1 : b === p ? 1 : Math.hypot(a.ox + 5 - cx, a.oy + 5 - cy) - Math.hypot(b.ox + 5 - cx, b.oy + 5 - cy)));
    let best = null;
    let bd = Infinity;
    let bestBlock = null;
    for (const q of hosts) {
      const [ci, cj] = [Math.round((q.ox + 4) / cell), Math.round((q.oy + 4) / cell)];
      const held = heldOf(q);
      // (only a block whose ground is within a footprint of the pointer can give the nearest place)
      const near = (x0, y0, x1, y1) => cx >= x0 - foot && cx < x1 + foot && cy >= y0 - foot && cy < y1 + foot;
      const ground = [[cell * (ci - 1) - 4, cell * (cj - 1) - 4, cell * (ci + 2) - 4, cell * (cj + 2) - 4],
        ...[...held].map((c) => { const [i, j] = c.split(',').map(Number); return [cell * i - 4, cell * j - 4, cell * (i + 1) - 4, cell * (j + 1) - 4]; })];
      if (!ground.some(([x0, y0, x1, y1]) => near(x0, y0, x1, y1))) continue;
      const holds = (x, y) => {
        const [i, j] = cellAt(x, y).split(',').map(Number);
        return Math.max(Math.abs(i - ci), Math.abs(j - cj)) <= 1 || held.has(`${i},${j}`);
      };
      for (const [x, y] of placesFor(q, plots)) {
        if (!holds(x, y)) continue;
        const d = Math.hypot(x - cx, y - cy);
        if (d >= bd) continue; // (an equal place on two blocks: the earlier block, its own first, keeps it)
        bd = d; best = [x, y]; bestBlock = q;
        if (bd === 0) break;
      }
    }
    if (!best || bd > foot) return { spot: [cx, cy], ok: false, why: words.far, foot, block: bestBlock };
    if (e.gx != null) {
      const [x, y] = cornerOf(e);
      if (Math.abs(x - best[0]) < 0.01 && Math.abs(y - best[1]) < 0.01) return { spot: best, ok: false, why: words.here, foot, here: true, block: bestBlock };
    }
    const box = [best[0] + 0.05, best[1] + 0.05, best[0] + foot - 0.05, best[1] + foot - 0.05];
    if (standing(e, plots, skip).some((b) => overlaps(box, b))) return { spot: best, ok: false, why: words.taken, foot, box, block: bestBlock };
    return { spot: best, ok: true, why: null, foot, box, block: bestBlock };
  }
  /** Where agent e's building stands now, as its footprint on the map: { spot (its top corner), foot }. */
  const footprintOf = (e) => ({ spot: cornerOf(e), foot });
  /**
   * Agent e's building moved to corner (its top corner on the map, from moveSite) on block p: kept there for good, as
   * one done with is (a site on p, with the look p's zone gives it — an area has no zone, so its own block's look),
   * so every page has it there, and it stays when it's done with. o: { member (p is e's group's area: kept on the
   * area, not the town; default on an area p), free (stands there even in an area-group; by default anywhere but
   * its own block outside an area) }.
   */
  function moveTo(e, corner, p, o = {}) {
    const key = e?.a?.key;
    if (!key || !p || !corner) return false;
    if (p.area && o.member !== false) {
      const local = [corner[0] - p.ox, corner[1] - p.oy];
      p.sites ||= {};
      p.sites[key] = local;
      (p.newSites ||= {})[key] = local;
      const t = siteOf(key); // (back in the area: a free town site no longer holds it out)
      if (t?.free) { const { free, ...rest } = t; keepSite(key, rest); }
      return true;
    }
    const L = s.lookOf(e.id, e.station, p.area ? e.plotKey : p.key, key);
    const free = o.free ?? (p.key !== e.plotKey || !!e.areaKey || !!p.area);
    keepSite(key, { lot: p.key, at: [corner[0] - p.ox, corner[1] - p.oy], kind: L.kind, crown: L.crown, seed: L.seed, ...(free ? { free: true } : {}) });
    return true;
  }
  return { slotOf, towerAt, cornerOf, middleOf, stationDepth, placesFor, sitedOn, siteAnyOf, freeSpot, stationAt, blockClear, moveSite, moveTo, footprintOf };
}
