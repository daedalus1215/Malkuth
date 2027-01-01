// Laying out the plots and the stations, and the ground under them.
// (World's methods, moved out of world.js as they were: world.js puts them on World.prototype.)
import { hash2, clamp, basename, staircase } from '../draw.js';
import { cellOf, PLOT, PER_ROW, theme, SLOTS, saveJSON } from '../world.js';

const layout = {
  /** Lays the plots and areas out. refit: false keeps the camera where it is, even when the map's bounds change. */
  layout({ refit = true } = {}) {
    const groups = new Map(); // lot key -> every chat on that lot (including those standing in an area, for their look/station)
    const areaAt = this.areas || new Map();
    for (const a of areaAt.values()) a.ents = [];
    for (const e of this.ents.values()) {
      // its lot: the server's (a repo's subfolders and worktrees together, and the lots you've joined), else its folder
      const k = e.a.lot || e.a.cwd || e.a.project || '?';
      if (e.plotKey !== k) {
        e.plotKey = k;
        e.station = null;
      }
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(e);
      const area = e.a?.key ? this.areaOfEnt?.(e) : null;
      if (area) { e.area = area; e.areaKey = area.key; area.ents.push(e); }
      else { e.area = null; e.areaKey = null; }
    }
    for (const l of this.lots || []) if (!groups.has(l.cwd)) groups.set(l.cwd, []);
    const plots = new Map();
    const areaSlots = new Set([...areaAt.values()].map((a) => a.slot));
    const used = new Set(areaSlots);
    for (const k of groups.keys()) {
      const old = this.plots.get(k);
      if (old && !used.has(old.slot)) {
        // (where its slot is under this theme's spacing: switching to or from one with its own, it moves)
        const [ci, cj] = SLOTS[old.slot] || [old.slot, old.slot];
        old.ox = ci * cellOf() - 4;
        old.oy = cj * cellOf() - 4;
        plots.set(k, old);
        used.add(old.slot);
      }
    }
    // (a slot's free if no lot's on it, and the theme hasn't anything there lot k can't go over: the city's buildings,
    // and its towers left standing; the lots placed so far, so it can tell where theirs stand)
    const clear = (s, k) => { const [ci, cj] = SLOTS[s] || [s, s]; return (theme.lotClear?.(ci * cellOf() - 4, cj * cellOf() - 4, k, plots) ?? true) === true; };
    for (const k of groups.keys()) {
      if (plots.has(k)) continue;
      let s = this.prefs[k];
      if (s == null || used.has(s) || areaSlots.has(s) || !clear(s, k)) {
        s = 0;
        while (used.has(s) || areaSlots.has(s) || (!clear(s, k) && s < 10000)) s++;
      }
      used.add(s);
      this.prefs[k] = s;
      const [ci, cj] = SLOTS[s] || [s, s];
      const box = /^([^/:]+):\//.exec(k)?.[1]; // a lot on an outpost: `box:/path`
      plots.set(k, { key: k, slot: s, ox: ci * cellOf() - 4, oy: cj * cellOf() - 4, name: box ? `${basename(k)} @${box}` : basename(k), host: box || null, roof: this.roofFor(k) });
    }
    saveJSON('malkuth.plots', this.prefs);
    for (const a of areaAt.values()) {
      const [ci, cj] = SLOTS[a.slot] || [a.slot, a.slot];
      a.ox = ci * cellOf() - 4;
      a.oy = cj * cellOf() - 4;
      a.key = `area:${a.id}`;
      a.sites = a.sites || {};
    }
    const blocks = new Map([...plots, ...[...areaAt.values()].map((a) => [a.key, a])]);
    for (const [k, list] of groups) {
      const p = plots.get(k);
      if (!list.length) { // an empty lot: building and sign, one empty deck
        Object.assign(p, { ents: [], allEnts: [], rows: 1, cols: 1 });
        continue;
      }
      list.sort((a, b) => (a.a.startedAt || 0) - (b.a.startedAt || 0));
      const taken = new Set(list.filter((e) => e.station != null).map((e) => e.station));
      for (const e of list) {
        if (e.station != null) continue;
        let s = 0;
        while (taken.has(s)) s++;
        taken.add(s);
        e.station = s;
      }
      for (const e of list) e.plot = p;
      const visible = list.filter((e) => !e.area);
      p.allEnts = list;
      p.ents = visible;
      if (!visible.length) { p.rows = 1; p.cols = 1; continue; }
      const maxStation = Math.max(...visible.map((e) => e.station));
      p.rows = Math.floor(maxStation / PER_ROW) + 1;
      p.cols = Math.min(maxStation + 1, PER_ROW);
      for (const e of visible) {
        // a theme that lays its own stations out (theme.stationAt: the park's rides are 3 x 3), else rows of desks
        const own = theme.stationAt?.(e.station, e, p, blocks); // (all the blocks: one past its own room goes round it, and a building put on another block stands there)
        if (own) [e.gx, e.gy] = [p.ox + own.at[0], p.oy + own.at[1]];
        else {
          const r = Math.floor(e.station / PER_ROW);
          const c = e.station % PER_ROW;
          e.gx = p.ox + 6 + 3 * r;
          e.gy = p.oy + 1 + 2 * c;
        }
      }
    }
    // (the areas' buildings stand on their blocks: the n-th free spot in start order when unmoved, then their places)
    for (const a of areaAt.values()) {
      a.ents.sort((x, y) => (x.a.startedAt || 0) - (y.a.startedAt || 0));
      for (const e of a.ents) {
        const own = theme.stationAt?.(0, e, a, blocks);
        if (own) [e.gx, e.gy] = [a.ox + own.at[0], a.oy + own.at[1]];
        else { e.gx = a.ox + 5; e.gy = a.oy + 5; }
      }
      if (a.newSites && Object.keys(a.newSites).length) {
        const added = a.newSites;
        delete a.newSites;
        this.hooks?.onAreaSites?.(a.id, added);
      }
    }
    const before = JSON.stringify(this.bounds);
    this.plots = plots;
    this.land = this.landOf(plots); // (the theme's land round the lots: the ground's laid again when it changes)
    // The ground only depends on where the plots are and how many desks each has. Most layouts (an agent's state
    // changing, one arriving at a lot with a free desk) leave that be, and relaying the ground is costly.
    // (and, where the theme lays the stations out itself, where each one stands: it can be put anywhere)
    const areaSig = areaAt.size ? [...areaAt.values()].map((a) => `${a.key}@${a.ox},${a.oy}:${(a.ents || []).map((e) => `${e.gx},${e.gy}`).join(';')}`).join('|') : '';
    const sig = [...plots.values()].map((p) => `${p.key}@${p.ox},${p.oy}:${p.rows || 1}x${p.cols || 1}${theme.stationAt ? `:${(p.ents || []).map((e) => `${e.gx},${e.gy}`).join(';')}` : ''}`).join('|')
      + (areaSig ? `~${areaSig}` : '') + `#${this.land?.sig ?? ''}`;
    if (sig !== this.groundSig) {
      this.groundSig = sig;
      this.buildGround();
    }
    if (refit && this.fitted && !this.userMoved && JSON.stringify(this.bounds) !== before) this.fit(true);
  },

  /**
   * The land a theme lays round the lots, plots, as it is now (the city's suburbs, built up with the agent time put in
   * over all the days kept, and its country past them): { sig (what it's laid from), bounds (its edges, in squares) },
   * or null for none (the ground's then the map, and the theme's groundMargin round it).
   */
  landOf(plots = this.plots) {
    return theme.landOf?.({ plots, slots: SLOTS, allTime: this.allTime || {}, cell: cellOf() }) || null;
  },

  buildGround() {
    const tiles = new Map();
    const set = (x, y, type) => tiles.set(`${x},${y}`, type);
    let minX = -4;
    let maxX = 4;
    let minY = -4;
    let maxY = 4;
    for (let x = -2; x <= 2; x++) for (let y = -2; y <= 2; y++) set(x, y, 'plaza');
    const lamps = [{ gx: -1.75, gy: -1.75 }, { gx: 2.75, gy: -1.75 }, { gx: -1.75, gy: 2.75 }, { gx: 2.75, gy: 2.75 }];
    const blocks = [...this.plots.values(), ...(this.areas?.values?.() || [])];
    for (const p of blocks) {
      minX = Math.min(minX, p.ox - 2);
      minY = Math.min(minY, p.oy - 2);
      maxX = Math.max(maxX, p.ox + PLOT + 1);
      maxY = Math.max(maxY, p.oy + PLOT + 1);
      for (let x = p.ox; x < p.ox + PLOT; x++) for (let y = p.oy; y < p.oy + PLOT; y++) set(x, y, 'yard');
      if (theme.stationAt) { // the theme's own stations: a deck under each one's footprint
        for (const e of p.ents || []) {
          const o = theme.stationAt(p.area ? 0 : e.station, e, p, new Map([...this.plots, ...[...(this.areas?.values?.() || [])].map((a) => [a.key, a])]));
          const [x0, y0, x1, y1] = o.deck;
          for (let x = p.ox + x0; x < p.ox + x1; x++) for (let y = p.oy + y0; y < p.oy + y1; y++) set(x, y, 'deck');
          // (one put out beyond its lot: the map reaches to it)
          minX = Math.min(minX, p.ox + x0 - 2);
          minY = Math.min(minY, p.oy + y0 - 2);
          maxX = Math.max(maxX, p.ox + x1 + 1);
          maxY = Math.max(maxY, p.oy + y1 + 2);
        }
      } else {
        for (let x = p.ox + 5; x < p.ox + 5 + 3 * (p.rows || 1); x++) {
          for (let y = p.oy; y < p.oy + 2 * (p.cols || 1) + 1; y++) set(x, y, 'deck');
        }
        // (rows of desks past its lot, a lot with many sessions: the map reaches to them, as to a theme's own stations —
        // else they stand off the ground, and a sheet whose motes roam (Matter) finds them pinned to the map's rim)
        maxX = Math.max(maxX, p.ox + 5 + 3 * (p.rows || 1) + 1);
        maxY = Math.max(maxY, p.oy + 2 * (p.cols || 1) + 2);
      }
      lamps.push({ gx: p.ox + 0.4, gy: p.oy + PLOT - 0.4 }, { gx: p.ox + PLOT - 0.4, gy: p.oy + 0.4 }, { gx: p.ox + PLOT - 0.4, gy: p.oy + PLOT - 0.4 });
    }
    // Stepped paths from the plaza to the nearest corner of each plot.
    for (const p of blocks) {
      const gx = clamp(0, p.ox, p.ox + PLOT - 1);
      const gy = clamp(0, p.oy, p.oy + PLOT - 1);
      for (const [x, y] of staircase(gx, gy).slice(0, -1)) if (!tiles.has(`${x},${y}`)) set(x, y, 'path'); // (the corner's the plot's)
    }
    // the map, as framed by fit(); a theme may lay more land round it (theme.groundMargin tiles, beyond the usual
    // two), for its wilds: you can pan out to them, but the view starts on the map
    this.mapBounds = { minX, maxX, minY, maxY };
    const more = Math.max(0, (theme.groundMargin ?? 2) - 2);
    minX -= more;
    minY -= more;
    maxX += more;
    maxY += more;
    const land = this.land?.bounds; // (and out to the edge of the theme's land round it)
    if (land) [minX, minY, maxX, maxY] = [Math.min(minX, land.minX), Math.min(minY, land.minY), Math.max(maxX, land.maxX), Math.max(maxY, land.maxY)];
    const list = [];
    const decor = [];
    const edgeR = [];
    const edgeL = [];
    const GROUND = theme.ground;
    for (let x = minX; x <= maxX; x++) {
      for (let y = minY; y <= maxY; y++) {
        const key = `${x},${y}`;
        if (!tiles.has(key)) tiles.set(key, 'grass');
        const type = tiles.get(key);
        const pal = GROUND[type];
        const color = type === 'deck' ? pal[(x + y) & 1] : pal[Math.floor(hash2(x, y) * pal.length)];
        list.push({ x, y, type, color });
        if (x === maxX) edgeR.push({ x, y });
        if (y === maxY) edgeL.push({ x, y });
        if (type !== 'grass') continue;
        // keep decor off the tiles right next to yards, paths and the plaza
        let clear = true;
        for (let dx = -1; dx <= 1 && clear; dx++) {
          for (let dy = -1; dy <= 1; dy++) {
            const n = tiles.get(`${x + dx},${y + dy}`);
            if (n && n !== 'grass') { clear = false; break; }
          }
        }
        // what grows on it: one thing in the middle of the square, or several, each at its own (dx, dy) in it
        const d = theme.decorAt(x, y, clear, { minX, maxX, minY, maxY });
        for (const one of [].concat(d || [])) decor.push({ ...one, gx: x + (one.dx ?? 0.5), gy: y + (one.dy ?? 0.5) });
      }
    }
    list.sort((a, b) => a.x + a.y - (b.x + b.y));
    this.tiles = tiles; // what each square is, for where a building can go
    this.tileList = list;
    this.edgeRight = edgeR;
    this.edgeLeft = edgeL;
    this.decor = decor;
    this.lamps = lamps;
    this.bounds = { minX, maxX, minY, maxY };
    this.groundGen = (this.groundGen || 0) + 1; // (which laying it is: a theme's backdropKey can say so)
  },
};

export { layout };
