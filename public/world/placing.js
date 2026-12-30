// Placing a building, a lot or an item where you want, and rally points.
// (World's methods, moved out of world.js as they were: world.js puts them on World.prototype.)
import { staircase } from '../draw.js';
import { cellOf, PLOT, theme, SLOTS, saveJSON } from '../world.js';

const placing = {
  /** What the theme needs to judge a site: the plots, what each square of ground is, and whether it's queued. */
  siteCtx(queue) {
    return { plots: this.plots, ground: (x, y) => this.tiles?.get(`${x},${y}`) || null, decor: this.decor, queue }; // (and what stands about)
  },

  /**
   * Starts placing a building site for agent id: a ghost of it follows the pointer, green where it can go. Returns
   * null, or why it can't build anywhere.
   */
  startPlacing(id) {
    const e = id && this.ents.get(id);
    if (!e || e.gone != null || e.gx == null) return 'Pick out a worker first';
    if (!theme.siteAt) return "This theme's workers don't build";
    const r = theme.siteAt(e, [e.gx, e.gy], this.siteCtx(false));
    if (r && !r.spot) return r.why;
    this.placing = { id, n: 0, res: null, key: e.plotKey };
    this.cv.dataset.cursor = 'place';
    this.wake();
    this.hooks.onPlacing?.(this.placing);
    return null;
  },

  /**
   * Starts moving agent id's own building (Town flow's: theme.moveAgent) to anywhere it may stand: any lot's block
   * or the lawns round one, or an area's ground. Its footprint follows the pointer, green where it can go, and a
   * click puts it there. Returns null, or why it can't.
   */
  startMovingAgent(id) {
    const e = id && this.ents.get(id);
    if (!theme.moveAgent || !theme.agentSiteAt) return "This theme's buildings stay put";
    if (!e || e.gone != null || e.gx == null || e.station == null) return "Its building isn't on the map";
    if (!e.a?.key) return 'It can be moved once it has a session (after its first prompt)';
    this.placing = { agent: id, key: e.plotKey, n: 0, res: null };
    this.cv.dataset.cursor = 'place';
    this.wake();
    return null;
  },

  /**
   * Starts moving lot key, hall and all (its town, its workers' stations): a click on the map puts it on the free
   * spot for a lot nearest it. Its workers walk over.
   */
  startMovingLot(key) {
    if (!this.plots.get(key)) return 'No such lot';
    this.placing = { lot: key, key, n: 0, res: null };
    this.cv.dataset.cursor = 'place';
    this.wake();
    return null;
  },

  /**
   * Starts placing something that isn't a chat's (theme.placeItem): item is { kind } for a new one, or { id } to
   * move one. A ghost follows the pointer, green where it can go. Returns null, or why it can't.
   */
  startPlacingItem(item) {
    if (!theme.placeItem) return "This theme doesn't build";
    this.placing = { item, key: null, n: 0, res: null };
    this.cv.dataset.cursor = 'place';
    this.wake();
    this.hooks.onPlacing?.(this.placing);
    return null;
  },

  /** The spot for a lot or area nearest map point at: { slot, ox, oy, ok, why }, ok when it's free (or key's own). */
  slotAt(at, key) {
    const ci = Math.round((at[0] + 4 - PLOT / 2) / cellOf());
    const cj = Math.round((at[1] + 4 - PLOT / 2) / cellOf());
    const slot = SLOTS.findIndex(([i, j]) => i === ci && j === cj);
    if (slot < 0) return { ok: false, why: 'Too far out for a lot' };
    const blocks = this.allBlocks ? this.allBlocks() : this.plots;
    const other = [...blocks.values()].find((p) => p.slot === slot && p.key !== key);
    const [ox, oy] = [ci * cellOf() - 4, cj * cellOf() - 4];
    const clear = theme.lotClear ? theme.lotClear(ox, oy, key, blocks) : true; // (true, or why not: a theme's own word)
    if (!other && clear !== true) return { slot, ox, oy, ok: false, why: typeof clear === 'string' ? clear : "You've built there" };
    const area = [...(this.areas?.values?.() || [])].find((a) => a.key === key);
    if (!other && area) { // (its buildings out on the lawns go with it, not onto another block or the square)
      const extra = [...blocks.values()].filter((q) => q.key !== key).map((q) => [q.ox, q.oy, q.ox + PLOT, q.oy + PLOT]);
      extra.push([-4, -4, 6, 6]);
      for (const e of area.ents || []) {
        if (e.gone != null || e.station == null) continue;
        const site = area.sites?.[e.a?.key];
        if (!site) continue;
        const f = theme.agentFootprint?.(e)?.foot || 1;
        const x = ox + site[0], y = oy + site[1];
        if (extra.some((o) => x < o[2] && o[0] < x + f && y < o[3] && o[1] < y + f)) return { slot, ox, oy, ok: false, why: "Its buildings out on the lawns wouldn't fit there" };
        void e;
      }
    }
    return { slot, ox, oy, ok: !other, why: other ? `${other.name} is there` : null };
  },

  /**
   * Where the lots stand as the server has it ({ lot key: slot }: the ones moved, in any page): each here that stands
   * elsewhere is moved there, if no other lot's on the spot; one not here yet goes there when it comes.
   */
  setSlots(slots = {}) {
    for (const [key, slot] of Object.entries(slots)) {
      if (!Number.isInteger(slot) || !SLOTS[slot]) continue;
      const p = this.plots.get(key);
      if (!p) {
        this.prefs[key] = slot;
        continue;
      }
      if (p.slot === slot || [...this.plots.values()].some((q) => q.slot === slot && q.key !== key)) continue;
      this.moveLot(key, slot, { quiet: true });
    }
  },

  /** Lot key to spot slot (see slotAt), kept across reloads; its hall and town go with it. */
  moveLot(key, slot, { quiet = false } = {}) {
    const p = this.plots.get(key);
    if (!p || p.slot === slot) return false;
    const [ci, cj] = SLOTS[slot];
    Object.assign(p, { slot, ox: ci * cellOf() - 4, oy: cj * cellOf() - 4 });
    this.prefs[key] = slot;
    saveJSON('malkuth.plots', this.prefs);
    this.layout({ refit: false });
    this.wake();
    if (!quiet) this.hooks.onSlotChange?.(key, slot); // (not one the server just told us of)
    return true;
  },

  /** Starts placing lot key's rally point: a click on the ground sets it. */
  startRally(key) {
    if (!this.plots.get(key)) return 'No such lot';
    this.placing = { rally: key, key, n: 0, res: null };
    this.cv.dataset.cursor = 'place';
    this.wake();
    return null;
  },

  /** Forgets lot key's rally point. */
  clearRally(key) {
    if (!this.rally[key]) return false;
    delete this.rally[key];
    saveJSON('malkuth.rally', this.rally);
    this.hooks.onRallyChange?.(key, null);
    this.wake();
    return true;
  },

  /** Every lot's rally point, as the server keeps them ({ lot key: [gx, gy] }). */
  setRally(map) {
    this.rally = { ...(map || {}) };
    saveJSON('malkuth.rally', this.rally);
    this.wake();
  },

  /** A fresh worker of a lot with a rally point: its building goes up on the free ground nearest it. */
  rallyTo(e) {
    e.fresh = false;
    const at = this.rally[e.plotKey];
    if (!at || !theme.placeSite) return;
    for (let r = 0; r <= 8; r++) {
      const n = Math.max(1, r * 8);
      for (let k = 0; k < n; k++) {
        const pt = [at[0] + Math.cos((k / n) * Math.PI * 2) * r * 0.75, at[1] + Math.sin((k / n) * Math.PI * 2) * r * 0.75];
        const res = theme.siteAt(e, pt, this.siteCtx(false));
        if (!res?.spot) return; // nowhere it can build (the theme's options)
        if (res.ok && theme.placeSite(e, res.spot, { now: true })) {
          this.layout({ refit: false });
          return;
        }
      }
    }
  },

  /** Stops placing; true if it was. */
  cancelPlacing() {
    if (!this.placing) return false;
    this.placing = null;
    this.cv.dataset.cursor = this.hovered ? 'pointer' : 'default';
    this.wake();
    this.hooks.onPlacing?.(null);
    return true;
  },

  /** The ghost to screen point (sx, sy): where the site would go, and whether it can. */
  aim(sx, sy) {
    const pl = this.placing;
    const at = this.screenToGrid(sx, sy);
    if (pl.rally) {
      pl.res = { at, ok: !!this.tiles?.get(`${Math.floor(at[0])},${Math.floor(at[1])}`) };
      return this.wake();
    }
    if (pl.lot) {
      pl.res = this.slotAt(at, pl.lot);
      return this.wake();
    }
    if (pl.area) {
      pl.res = this.slotAt(at, pl.key);
      return this.wake();
    }
    if (pl.item) {
      pl.res = theme.siteAt(null, at, { ...this.siteCtx(false), item: pl.item });
      return this.wake();
    }
    if (pl.agent) {
      const e = this.ents.get(pl.agent);
      if (!e || e.gone != null) return this.cancelPlacing();
      const blocks = this.allBlocks ? this.allBlocks() : this.plots;
      pl.res = theme.agentSiteAt(e, at, blocks, { ...this.siteCtx(false), plots: blocks, block: blocks.get?.(e.plotKey) || null });
      return this.wake();
    }
    const e = this.ents.get(pl.id);
    if (!e || e.gone != null) return this.cancelPlacing();
    pl.res = theme.siteAt(e, at, this.siteCtx(pl.n > 0));
    this.wake();
  },

  /** A press while laying something (theme.laysItem: a park's walkway): a run of it starts at the square there (up: a run of it to take up). */
  layFrom(sx, sy, up = false) {
    if (!this.placing?.item) return;
    this.placing.stroke = [];
    this.placing.up = up;
    this.layTo(sx, sy);
  },

  /** The pointer dragged on while laying: each square it's passed over joins the run, edge to edge (no gaps). */
  layTo(sx, sy) {
    const pl = this.placing;
    if (!pl?.item || !pl.stroke) return;
    const at = this.screenToGrid(sx, sy);
    const sq = [Math.floor(at[0]), Math.floor(at[1])];
    const last = pl.stroke[pl.stroke.length - 1];
    if (last && last[0] === sq[0] && last[1] === sq[1]) return;
    const way = last ? staircase(sq[0] - last[0], sq[1] - last[1]).slice(1).map(([dx, dy]) => [last[0] + dx, last[1] + dy]) : [sq];
    for (const s of way) if (!pl.stroke.some(([x, y]) => x === s[0] && y === s[1])) pl.stroke.push(s);
    pl.res = theme.siteAt(null, at, { ...this.siteCtx(false), item: pl.item, stroke: pl.stroke, up: pl.up });
    this.wake();
  },

  /** The press let go while laying: the run's laid (what of it can be), and the next can be started. */
  layDone(sx, sy) {
    const pl = this.placing;
    const stroke = pl?.stroke;
    if (!stroke?.length) return;
    pl.stroke = null;
    const r = theme.siteAt(null, this.screenToGrid(sx, sy), { ...this.siteCtx(false), item: pl.item, stroke, up: pl.up });
    const ids = r?.ok ? theme.layItems?.(pl.item, r.tiles, { up: pl.up }) || [] : [];
    pl.up = false;
    if (!ids.length) this.hooks.onPlaceFail?.(r?.why || "Can't put it there");
    else {
      this.hooks.onItemsLaid?.(ids, r, pl.item);
    }
    this.aim(sx, sy);
  },

  /**
   * A click while placing: the site goes there, if it can. The first is the one it builds now (or next, as the theme's
   * options say); each after (shift-clicks) queues one more. Without shift, that's the last.
   */
  place(sx, sy, shift = false) {
    const pl = this.placing;
    const at = this.screenToGrid(sx, sy);
    if (pl.rally) { // a lot's rally point: wherever on the map you click
      if (!this.tiles?.get(`${Math.floor(at[0])},${Math.floor(at[1])}`)) return this.hooks.onPlaceFail?.('Off the edge of the map');
      this.rally[pl.rally] = at;
      saveJSON('malkuth.rally', this.rally);
      this.hooks.onRallyChange?.(pl.rally, at);
      this.hooks.onRally?.(pl.rally);
      return this.cancelPlacing();
    }
    if (pl.lot) { // a lot, hall and all, moved
      const r = this.slotAt(at, pl.lot);
      if (!r.ok) return this.hooks.onPlaceFail?.(r.why);
      this.moveLot(pl.lot, r.slot);
      this.hooks.onLotMoved?.(pl.lot);
      return this.cancelPlacing();
    }
    if (pl.area) { // an area, its buildings and their places with it
      const r = this.slotAt(at, pl.key);
      const id = pl.area;
      if (!r.ok) return this.hooks.onPlaceFail?.(r.why);
      const area = this.areas?.get?.(id);
      this.cancelPlacing();
      if (area && area.slot !== r.slot) this.moveAreaTo(id, r.slot);
      return;
    }
    if (pl.item) { // something you built (or are moving): there, if it can go; shift-click: another of a new one
      const r = theme.siteAt(null, at, { ...this.siteCtx(false), item: pl.item });
      if (!r?.ok) return this.hooks.onPlaceFail?.(r?.why || "Can't put it there");
      const id = theme.placeItem(pl.item, r.spot);
      if (!id) return this.hooks.onPlaceFail?.(theme.cantBuild?.(pl.item) || "Can't put it there");
      this.hooks.onItemPlaced?.(id, pl.item);
      if ((shift || theme.laysItem?.(pl.item)) && pl.item.kind) return this.aim(sx, sy); // (a walkway stays in hand)
      return this.cancelPlacing();
    }
    if (pl.agent) { // an agent's own building, moved anywhere (Town flow's; Park's ride likewise)
      const e = this.ents.get(pl.agent);
      if (!e || e.gone != null) return this.cancelPlacing();
      const blocks = this.allBlocks ? this.allBlocks() : this.plots;
      const r = theme.agentSiteAt(e, at, blocks, { ...this.siteCtx(false), plots: blocks, block: blocks.get?.(e.plotKey) || null });
      if (!r?.ok) return this.hooks.onPlaceFail?.(r?.why || "Can't put it there");
      const host = r.block || null; // (the block the place belongs to; Park's rides are put down in the open)
      const ga = this.groupOfEnt?.(e)?.area || null;
      const member = !!(host?.area && ga && ga.id === host.id);
      const block = member ? host : null; // (rearranging in its own area, kept on the area)
      const oldAreaSite = block?.area && e.a?.key && block.sites?.[e.a.key] ? block.sites[e.a.key].slice() : null;
      if (!theme.moveAgent(e, r.spot, blocks, host, { member, free: !member && (!!ga || (host && host.key !== e.plotKey)) })) return this.hooks.onPlaceFail?.("Can't put it there");
      if (block?.area) delete block.newSites;
      this.layout({ refit: false });
      if (block?.area) this.hooks.onAreaRearranged?.([e.id], block.id, [[e.id, oldAreaSite]]);
      else this.hooks.onMoved?.(pl.key, pl.agent, r.spot);
      return this.cancelPlacing();
    }
    const e = this.ents.get(pl.id);
    if (!e || e.gone != null) return this.cancelPlacing();
    const queue = pl.n > 0;
    const r = theme.siteAt(e, at, this.siteCtx(queue));
    if (!r?.ok) return this.hooks.onPlaceFail?.(r?.why || "Can't build there");
    if (!theme.placeSite(e, r.spot, { queue })) return this.hooks.onPlaceFail?.("Can't build there");
    pl.n++;
    this.layout({ refit: false }); // (the camera stays put while you place)
    this.hooks.onPlaced?.(e.id, { queue });
    if (shift) this.aim(sx, sy);
    else this.cancelPlacing();
  },
};

export { placing };
