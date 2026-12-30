// Areas on the map: a group's fixed 10×10 block, its members' buildings standing there, its sign and centrepiece,
// and moving the whole area to another cell. Kept apart from lots (world.groups holds the flags and group view); the
// sheet draws the edge, centrepiece and sign through its area Core feature (theme.drawArea).
import { PLOT, cellOf, theme } from '../world.js';

const overlaps = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

const areas = {
  /**
   * The area a building stands in ({ key, id, name, hue, color, slot, ox, oy, sites, ents }), or null. A building
   * put somewhere on purpose (theme.agentFreeOf) stands there, in its group still (its flag flies) but not in the
   * area, until joining or giving the group an area lets go of that and it walks in.
   */
  areaOfEnt(e) {
    const g = this.groupOfEnt?.(e);
    if (!g?.area || theme.agentFreeOf?.(e)) return null;
    return g.area;
  },

  /** The area of group id, or null. */
  areaOfGroup(id) {
    return this.areas?.get(id) || null;
  },

  /** All blocks placement must respect: every lot's plot and every area's. */
  allBlocks() {
    const out = new Map(this.plots || []);
    for (const a of this.areas?.values?.() || []) out.set(a.key, a);
    return out;
  },

  /** Whether map point at is on area a's ground: its ten-square block, or a cell one of its buildings stands on. */
  onAreaGround(a, at) {
    if (!a) return false;
    if (at[0] >= a.ox && at[0] < a.ox + PLOT && at[1] >= a.oy && at[1] < a.oy + PLOT) return true;
    const cell = cellOf();
    const held = new Set();
    const cellAt = (x, y) => `${Math.floor((x + 4) / cell)},${Math.floor((y + 4) / cell)}`;
    for (const e of a.ents || []) if (e.gx != null && e.station != null) held.add(cellAt(e.gx, e.gy));
    for (const site of Object.values(a.sites || {})) held.add(cellAt(a.ox + site[0], a.oy + site[1]));
    return held.has(cellAt(at[0], at[1]));
  },

  /** The area whose ground is at map point at, or null. */
  areaUnder(at) {
    for (const a of this.areas?.values?.() || []) if (this.onAreaGround(a, at)) return a;
    return null;
  },

  /** An area's agent time today (its members' work, from the day's work the server sends): { name, todayMs }. */
  areaInfo(a) {
    let todayMs = 0;
    for (const k of a?.members || []) todayMs += Number(this.workByKey?.get?.(k)) || 0;
    return { name: a?.name || '', todayMs };
  },

  /** Starts moving group id's area whole: a click on a free cell puts it there (world/placing.js). Returns null, or why not. */
  startMovingArea(id) {
    const a = this.areas?.get(id);
    if (!a) return 'No such area';
    this.placing = { area: id, key: a.key, n: 0, res: null };
    this.cv.dataset.cursor = 'place';
    this.wake();
    return null;
  },

  /** Moves group id's area to slot, its block and members with it; true if it moved. */
  moveAreaTo(id, slot, { quiet = false } = {}) {
    const a = this.areas?.get(id);
    if (!a || a.slot === slot || !Number.isInteger(slot) || slot < 0) return false;
    const old = a.slot;
    a.slot = slot;
    this.layout?.({ refit: false });
    this.wake?.();
    if (!quiet) this.hooks?.onAreaMoved?.(id, slot, old);
    return true;
  },
};

export { areas, overlaps };
