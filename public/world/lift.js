// The building drag (docs/specs/chat-list.md §7–§9): a chat's building held still lifts; it rides under the pointer,
// half-seen, a dashed footprint left where it stood. Let go on its own lot's ground, it moves there (kept as the panel's
// Move keeps it: the theme's moveAgent, a site); on another chat's building, the two chats are grouped (the app does
// it: onDropOn); anywhere else, or Esc or right-click, it goes back, silently. A building in the selection takes the
// rest of the selection on its lot with it, keeping their arrangement, and the set lands together or not at all.
// Areas (docs/specs/areas.md §5): a building in an area rearranges on its area's ground, dropping on another area's
// ground joins that group, dragging off its area's ground stays in it (red: It stays in <area>); lifting every standing
// member of an area moves the whole area to a free cell.
// (World's methods, as world/'s other parts: world.js puts them on World.prototype.)
import { iso, softShadow, TW } from '../draw.js';
import { theme, PLOT } from '../world.js';

const HOLD_MS = 350; // a press held still this long lifts it (§7.1)
const RAISE = 12; // px a lifted building floats over the ground (§7.2)
const overlaps = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

/**
 * What dropping chats on another's building does (§8.1): the dragged end up wherever the target is. from: each dragged
 * chat's group ({ id, name } or null); to: the target's. { kind: 'join', group, moving (indexes into from) } when the
 * target's in a group (those already in it stay put), { kind: 'new' } when it's in none, { kind: 'none', group } when
 * every dragged chat is in its group already.
 */
function dropRule(from, to) {
  if (!to) return { kind: 'new', moving: from.map((_, i) => i) };
  const moving = from.map((g, i) => (g?.id === to.id ? -1 : i)).filter((i) => i >= 0);
  return moving.length ? { kind: 'join', group: to, moving } : { kind: 'none', group: to };
}

/** The pointer's word for a drop on a building (§13): what it would do. n: how many chats are lifted. */
function dropWords(rule, n) {
  if (rule.kind === 'join') return n === 1 ? `Joins ${rule.group.name}` : `${rule.moving.length} join ${rule.group.name}`;
  if (rule.kind === 'new') return n === 1 ? 'A new group of the two' : `A new group of the ${n + 1}`;
  return `Already in ${rule.group.name}`;
}

const areaOf = (w, e) => (e?.a?.key && w.groupOfEnt?.(e)?.area) || null;
const blocksOf = (w) => (w.allBlocks ? w.allBlocks() : w.plots);

const lift = {
  /** Whether agent id's building can be lifted: a chat's (a session, running or asleep), standing on its station, not done with. */
  liftable(id) {
    const e = this.ents.get(id);
    return !!(e && e.gone == null && e.gx != null && e.station != null && e.a?.key && !e.a.rested && theme.moveAgent && theme.agentSiteAt);
  },

  /** A left press on a building (no modifier): the hold starts, its ring filling under the pointer. True if it did. */
  holdStart(id, sx, sy) {
    if (!this.liftable(id) || this.lift || this.placing) return false;
    this.holding = { id, sx, sy, t0: performance.now() };
    this.holding.timer = setTimeout(() => { if (this.holding?.id === id) this.beginLift(id, sx, sy); }, HOLD_MS);
    this.hooks.onHover?.(null); // (the tooltip goes while you hold)
    this.wake();
    return true;
  },

  /** The hold let go of before it lifted (a click, or a press that moved: a box or a pan, as ever). */
  holdEnd() {
    if (!this.holding) return;
    clearTimeout(this.holding.timer);
    this.holding = null;
    this.wake();
  },

  /** Lifts agent id's building (and, if it's in the selection, the rest of the selection on its lot) from a press at (sx, sy). */
  beginLift(id, sx, sy) {
    const e = this.ents.get(id);
    this.holdEnd();
    if (!e || this.lift || !this.liftable(id)) return;
    const inSel = this.selected === id || !!this.group?.has(id);
    const mates = inSel ? [...(this.group || []), this.selected].filter((x) => x != null && x !== id) : [];
    const area = areaOf(this, e);
    const samePlace = (x) => {
      const o = this.ents.get(x);
      if (!o || !this.liftable(x)) return false;
      const a = areaOf(this, o);
      return area ? a?.id === area.id : (!a && o.plotKey === e.plotKey);
    };
    const ids = [id, ...new Set(mates.filter(samePlace))];
    const grab = this.screenToGrid(sx, sy);
    this.lifts = (this.lifts || 0) + 1; // (a press that lifted is never a click, however it ends: input.js)
    this.lift = {
      id, ids, grab, at: grab, sx, sy, since: performance.now(),
      foot: Object.fromEntries(ids.map((x) => [x, theme.agentFootprint?.(this.ents.get(x)) || null])),
      res: {}, target: null, label: '', ok: false, why: null,
      areaWhole: null, areaGhost: null, areaSlot: null, areaJoin: null, areaMove: null, areaRes: null,
    };
    if (area) {
      // (every standing member of the area lifted together moves the area itself; some of them rearrange inside it)
      const standing = [...this.ents.values()]
        .filter((o) => o.gone == null && o.gx != null && o.a?.key && area.members?.includes(o.a.key) && this.liftable(o.id))
        .map((o) => o.id);
      const onlyArea = ids.every((x) => areaOf(this, this.ents.get(x))?.id === area.id);
      if (standing.length && onlyArea && standing.every((x) => ids.includes(x))) this.lift.areaWhole = area.id;
    }
    this.box = null;
    this.cv.dataset.cursor = 'grabbing';
    this.hooks.onHover?.(null);
    this.liftTo(sx, sy);
  },

  /** Why a drop on what's at (sx, sy) can't be (a hall, a landmark, an ended session's building), or null. */
  notTarget(h) {
    if (!h || h.area || h.areaId) return null;
    if (h.id) {
      const t = this.ents.get(h.id);
      if (t?.a?.rested) return 'Its session has ended';
      return null;
    }
    if (h.hall || h.sign) return `The ${theme.copy?.hall || 'hall'} isn't a chat`;
    if (h.plot && !h.item) return "A landmark isn't a chat";
    return null;
  },

  /** The lifted set to the pointer at (sx, sy): the building it would group with, or where each would land and whether all can. */
  liftTo(sx, sy) {
    const L = this.lift;
    if (!L) return;
    if (!this.ents.get(L.id) || this.ents.get(L.id).gone != null) return this.cancelLift(); // (its chat went while it was lifted)
    const at = this.screenToGrid(sx, sy);
    Object.assign(L, { at, sx, sy, target: null, label: '', rule: null, ok: false, home: false, why: null, res: {},
      areaGhost: null, areaSlot: null, areaJoin: null, areaMove: null, areaRes: null });
    const lead = this.ents.get(L.id);
    const homeArea = areaOf(this, lead);

    // Every standing member of an area lifted together: the drag moves the whole area to a free cell.
    if (L.areaWhole) {
      const area = this.areas?.get?.(L.areaWhole) || homeArea;
      if (!area) { L.areaWhole = null; return this.wake(); }
      const r = this.slotAt(at, area.key);
      const here = r.ok && r.slot === area.slot;
      L.areaGhost = r;
      L.areaSlot = r.slot;
      L.ok = r.ok && !here;
      L.home = here;
      L.why = r.ok ? null : r.why || null;
      return this.wake();
    }

    const h = this.hitAt(sx, sy);
    const t = h?.id && !L.ids.includes(h.id) ? this.ents.get(h.id) : null;
    if (t && t.gone == null && t.a?.key && !t.a.rested) {
      // over another chat's building (a subagent's copy counts as its chat's): the drop groups them, if it changes anything
      const rule = dropRule(L.ids.map((x) => this.groupOfEnt(this.ents.get(x))), this.groupOfEnt(t));
      L.rule = rule;
      L.label = dropWords(rule, L.ids.length);
      if (rule.kind === 'none') L.why = L.label;
      else L.target = t.id;
      return this.wake();
    }

    const blocks = blocksOf(this);
    const targetArea = this.areaUnder ? this.areaUnder(at) : null;

    // Over an area's ground (its own, rearranging; or another's, joining its group).
    if (homeArea && targetArea && targetArea.id === homeArea.id) {
      // rearrange the lifted set inside its own area, keeping their arrangement, all or nothing
      const d = [at[0] - L.grab[0], at[1] - L.grab[1]];
      const skip = new Set(L.ids.map((x) => this.ents.get(x)).filter(Boolean));
      const ctx = { ...this.siteCtx(false), skip };
      for (const id of L.ids) {
        const e = this.ents.get(id);
        if (!e) continue;
        const f = L.foot[id];
        const mid = f ? [f.spot[0] + f.foot / 2, f.spot[1] + f.foot / 2] : [e.gx + 0.5, e.gy + 0.5];
        L.res[id] = theme.agentSiteAt(e, [mid[0] + d[0], mid[1] + d[1]], blocks, { ...ctx, block: homeArea });
      }
      const rs = L.ids.map((id) => L.res[id]).filter(Boolean);
      const clash = rs.some((r, i) => r.box && rs.some((q, j) => j > i && q.box && overlaps(r.box, q.box)));
      L.areaMove = homeArea.id;
      L.home = rs.length > 0 && rs.every((r) => r.here);
      L.ok = rs.length === L.ids.length && rs.every((r) => r.ok) && !clash && !L.home;
      if (!L.ok && !L.home) L.why = rs.map((r) => r.why).find((w) => w && w !== theme.copy?.here) || (clash ? 'They would stand on each other' : "Can't put it there");
      return this.wake();
    }

    if (targetArea && (!homeArea || targetArea.id !== homeArea.id)) {
      // dropping on an area's ground joins that group, all the set landing there together or going back
      const skip = new Set(L.ids.map((x) => this.ents.get(x)).filter(Boolean));
      const ctx = { ...this.siteCtx(false), skip };
      const d = [at[0] - L.grab[0], at[1] - L.grab[1]];
      for (const id of L.ids) {
        const e = this.ents.get(id);
        if (!e) continue;
        const f = L.foot[id];
        const mid = f ? [f.spot[0] + f.foot / 2, f.spot[1] + f.foot / 2] : [e.gx + 0.5, e.gy + 0.5];
        L.res[id] = theme.agentSiteAt(e, [mid[0] + d[0], mid[1] + d[1]], blocks, { ...ctx, block: targetArea });
      }
      const rs = L.ids.map((id) => L.res[id]).filter(Boolean);
      const clash = rs.some((r, i) => r.box && rs.some((q, j) => j > i && q.box && overlaps(r.box, q.box)));
      L.areaJoin = targetArea.id;
      L.rule = { kind: 'join', group: { id: targetArea.id, name: targetArea.name, hue: targetArea.hue, color: targetArea.color }, moving: L.ids.map((_, i) => i) };
      L.label = L.ids.length === 1 ? `Joins ${targetArea.name}` : `${L.ids.length} join ${targetArea.name}`;
      L.ok = rs.length === L.ids.length && rs.every((r) => r.ok) && !clash;
      L.home = false;
      if (!L.ok) L.why = rs.map((r) => r.why).find(Boolean) || (clash ? 'They would stand on each other' : "Can't put it there");
      return this.wake();
    }

    if (homeArea) {
      // dragged off the area's ground: it stays in the area (the red ground says so); a drop changes nothing
      L.why = `It stays in ${homeArea.name}`;
      const d = [at[0] - L.grab[0], at[1] - L.grab[1]];
      for (const id of L.ids) {
        const f = L.foot[id];
        if (f) L.res[id] = { spot: [f.spot[0] + d[0], f.spot[1] + d[1]], foot: f.foot, ok: false, why: L.why };
      }
      return this.wake();
    }

    const not = this.notTarget(h);
    if (not) { L.why = not; return this.wake(); }
    // on the ground: each of the set where it would land, the lead's offset kept
    const d = [at[0] - L.grab[0], at[1] - L.grab[1]]; // (the set keeps its arrangement: each moved as far)
    const skip = new Set(L.ids.map((x) => this.ents.get(x)).filter(Boolean));
    const ctx = { ...this.siteCtx(false), skip };
    for (const id of L.ids) {
      const e = this.ents.get(id);
      if (!e) continue;
      // (its footprint's middle, carried as far as the pointer: theme.agentSiteAt wants where its middle would be)
      const f = L.foot[id];
      const mid = f ? [f.spot[0] + f.foot / 2, f.spot[1] + f.foot / 2] : [e.gx + 0.5, e.gy + 0.5];
      L.res[id] = theme.agentSiteAt(e, [mid[0] + d[0], mid[1] + d[1]], blocks, ctx);
    }
    const rs = L.ids.map((id) => L.res[id]).filter(Boolean);
    // all or nothing: each free, and none on another of the set (§9.6)
    const clash = rs.some((r, i) => r.box && rs.some((q, j) => j > i && q.box && overlaps(r.box, q.box)));
    L.ok = rs.length === L.ids.length && rs.every((r) => r.ok) && !clash;
    L.home = rs.length > 0 && rs.every((r) => r.here); // (over where it stands: no cue, a drop changes nothing)
    if (!L.ok && !L.home) {
      L.why = this.otherLot(at, lead) || rs.map((r) => r.why).find(Boolean) || (clash ? 'They would stand on each other' : "Can't put it there");
    }
    this.wake();
  },

  /** Over another project's lot (map point at), lifted from lead's: why it can't land there, or null. */
  otherLot(at, lead) {
    for (const p of this.plots.values()) {
      if (p.key === lead.plotKey) continue;
      if (at[0] >= p.ox && at[0] < p.ox + PLOT && at[1] >= p.oy && at[1] < p.oy + PLOT) return `That's another project's ${theme.copy?.lot || 'lot'}`;
    }
    return null;
  },

  /** The lifted set let go at (sx, sy): grouped, moved, or (on red) back where it was, silently. */
  dropLift(sx, sy) {
    const L = this.lift;
    if (!L) return;
    this.liftTo(sx, sy);
    const lift = L;
    this.endLift();
    if (lift.areaWhole) { // the whole area moved to a free cell
      if (!lift.ok) return; // (red, or its own cell: back silently)
      const area = this.areas?.get?.(lift.areaWhole);
      if (!area) return;
      const was = area.slot;
      this.moveAreaTo?.(lift.areaWhole, lift.areaSlot, { quiet: true });
      this.hooks.onAreaMoved?.(lift.areaWhole, lift.areaSlot, was);
      return;
    }
    if (lift.areaJoin) { // dropped on an area's ground: joins that group there
      if (!lift.ok) return; // (red: back silently)
      const target = this.areas?.get?.(lift.areaJoin);
      if (!target) return;
      const sites = {};
      for (const id of lift.ids) {
        const e = this.ents.get(id), r = lift.res[id];
        if (!e?.a?.key || !r?.spot) continue;
        sites[e.a.key] = [r.spot[0] - target.ox, r.spot[1] - target.oy];
      }
      this.hooks.onDropOnArea?.(lift.ids, target.id, sites);
      return;
    }
    if (lift.areaMove) { // rearranged inside its own area
      if (!lift.ok || lift.home) return; // (no-op or red: back silently)
      const area = this.areas?.get?.(lift.areaMove);
      if (!area) return;
      const was = lift.ids.map((id) => {
        const e = this.ents.get(id), key = e?.a?.key, site = key && area.sites?.[key];
        return [id, site ? [site[0], site[1]] : null];
      });
      const blocks = blocksOf(this);
      for (const id of lift.ids) {
        const e = this.ents.get(id), r = lift.res[id];
        if (!e || !r?.spot) continue;
        theme.moveAgent(e, r.spot, blocks, area);
      }
      delete area.newSites;
      this.layout({ refit: false });
      this.hooks.onAreaRearranged?.(lift.ids, area.id, was);
      return;
    }
    if (lift.target) return this.hooks.onDropOn?.(lift.ids, lift.target, lift.rule);
    if (!lift.ok) return; // (red: it goes home, no toast, §7.3)
    const was = lift.ids.map((id) => [id, theme.agentPlaceOf?.(this.ents.get(id)) ?? null]);
    for (const id of lift.ids) theme.moveAgent(this.ents.get(id), lift.res[id].spot, this.plots);
    this.layout({ refit: false });
    this.hooks.onMovedSet?.(lift.ids, was);
  },

  /** Esc, or a right-click, while lifted: the set goes back where it was, silently (a hold stops too). True if it was lifted. */
  cancelLift() {
    this.holdEnd();
    if (!this.lift) return false;
    this.endLift();
    return true;
  },

  endLift() {
    this.lift = null;
    this.cv.dataset.cursor = this.hovered ? 'pointer' : 'default';
    this.wake();
  },

  /** A move undone: each building of a set put back as it was (was: [[id, its place before]], from onMovedSet). */
  putBack(was) {
    for (const [id, place] of was) {
      const e = this.ents.get(id);
      if (e) theme.restoreAgentPlace?.(e, place);
    }
    this.layout({ refit: false });
    this.wake();
  },

  // ---------- drawing ----------

  /** A lifted building: it rides under the pointer, floating and half-seen, a soft shadow on the ground under it. */
  drawLifted(ctx, e) {
    const L = this.lift;
    const [ax, ay] = iso(e.gx, e.gy);
    const [bx, by] = iso(L.at[0] - L.grab[0] + e.gx, L.at[1] - L.grab[1] + e.gy);
    const up = RAISE * Math.min(1, (performance.now() - L.since) / 120); // (it rises over 120 ms)
    const [fx, fy] = this.feet(e);
    ctx.save();
    softShadow(ctx, fx + bx - ax, fy + by - ay + 4, 40, 18, 0.3);
    ctx.translate(bx - ax, by - ay - up);
    this.drawStation(ctx, e, { lifted: 0.6 }); // (half-seen)
    ctx.restore();
    if (up < RAISE) this.wake();
  },

  /** While lifted: the dashed footprints left behind, then where each would land (green, red) or the target ringed. */
  drawLiftMarks(ctx) {
    const L = this.lift;
    if (!L) return;
    const diamond = ([x0, y0], f) => {
      ctx.beginPath();
      [iso(x0, y0), iso(x0 + f, y0), iso(x0 + f, y0 + f), iso(x0, y0 + f)].forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y));
      ctx.closePath();
    };
    ctx.save();
    ctx.setLineDash([5, 4]);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    for (const id of L.ids) { const f = L.foot[id]; if (f) { diamond(f.spot, f.foot); ctx.stroke(); } }
    ctx.restore();
    const t = L.target && this.ents.get(L.target);
    if (t) {
      // the target ringed round its footprint in its group's colour, or the selection's when it has none (§7.4)
      const f = theme.agentFootprint?.(t);
      const [x, y] = f ? iso(f.spot[0] + f.foot / 2, f.spot[1] + f.foot / 2) : this.feet(t);
      const r = (f?.foot || 1.8) * TW * 0.55;
      ctx.save();
      ctx.lineWidth = 3;
      ctx.strokeStyle = L.rule?.group?.color || theme.boxLine || '#36e04a';
      ctx.setLineDash([8, 5]);
      ctx.lineDashOffset = -(this.t * 40) % 13;
      ctx.beginPath();
      ctx.ellipse(x, y, r, r / 2, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else if (!L.home) {
      for (const id of L.ids) {
        const r = L.res[id];
        if (!r?.spot) continue;
        ctx.save();
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 4]);
        ctx.strokeStyle = L.ok ? 'rgba(110,230,120,0.95)' : 'rgba(240,90,80,0.95)';
        ctx.fillStyle = L.ok ? 'rgba(110,230,120,0.22)' : 'rgba(240,90,80,0.18)';
        diamond(r.spot, r.foot || 1);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }
    this.wake();
  },

  /** While lifted: the word by the pointer, while it's red or over a building, kept on the screen (§7.3, §7.4). */
  drawLiftWord(ctx) {
    const L = this.lift;
    if (!L) return;
    const over = L.target || L.areaJoin;
    const word = over ? L.label : L.ok ? null : L.why;
    if (word) {
      const dpr = this.dpr || 1;
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.font = '600 12px system-ui, sans-serif';
      const w = ctx.measureText(word).width + 16;
      const x = Math.max(8, Math.min(L.sx + 16, this.W - w - 8));
      const y = Math.max(8, Math.min(L.sy + 18, this.H - 30));
      ctx.fillStyle = over ? (L.rule?.group?.color || 'rgba(122,162,255,0.95)') : 'rgba(240,90,80,0.95)';
      ctx.beginPath();
      ctx.roundRect(x, y, w, 22, 6);
      ctx.fill();
      ctx.fillStyle = '#101418';
      ctx.fillText(word, x + 8, y + 15);
      ctx.restore();
    }
    this.wake();
  },

  /** While a press is held on a building: a ring filling under the pointer, so a hold shows it's doing something (§7.1). */
  drawHold(ctx) {
    const h = this.holding;
    if (!h) return;
    const k = Math.min(1, (performance.now() - h.t0) / HOLD_MS);
    const dpr = this.dpr || 1;
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.arc(h.sx, h.sy, 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = theme.boxLine || '#36e04a';
    ctx.beginPath();
    ctx.arc(h.sx, h.sy, 14, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    this.wake();
  },
};

export { lift, dropRule, dropWords, HOLD_MS };
