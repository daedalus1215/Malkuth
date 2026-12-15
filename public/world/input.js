// Input: the pointer and the wheel; hovering, clicking, the right-click menu; the lot picked out by its hall.
// (World's methods, moved out of world.js as they were: world.js puts them on World.prototype.)
import { clamp } from '../draw.js';
import { theme } from '../world.js';
import { on as protoOn, variant as protoVariant } from './proto-drag.js'; // PROTOTYPE (ticket #51)

const input = {
  bindInput() {
    const cv = this.cv;
    let down = null;
    for (const ev of ['pointerdown', 'pointermove', 'pointerup', 'pointerleave', 'wheel']) cv.addEventListener(ev, () => this.wake(), { passive: true });
    cv.addEventListener('pointerdown', (e) => {
      // a left drag: a box to select every agent in it, as the game's does (dragMode 'select'); right or middle drag
      // moves the map. Shift swaps the left button's two. With dragMode 'pan' a plain left drag moves the map instead.
      // A finger always moves the map.
      if (e.button === 1) e.preventDefault(); // no autoscroll
      // placing a building: a drag moves the map
      const leftBoxes = (this.dragMode !== 'pan') !== e.shiftKey && !this.placing;
      // (but something of a theme's that's laid, a park's walkway: a left drag lays a run of it, a square at a time)
      const lay = e.button === 0 && e.pointerType !== 'touch' && !!this.placing?.item && !!theme.laysItem?.(this.placing.item);
      down = { x: e.clientX, y: e.clientY, cx: this.cam.x, cy: this.cam.y, moved: false, box: e.button === 0 && e.pointerType !== 'touch' && leftBoxes && !lay, lay };
      cv.setPointerCapture(e.pointerId);
      // PROTOTYPE (ticket #51): a left press on a chat's building, no shift: held (A, B) or moved (C), it lifts
      if (protoOn() && e.button === 0 && e.pointerType !== 'touch' && !e.shiftKey && !this.placing) {
        const h = this.hitAt(e.clientX, e.clientY);
        if (h?.id && this.liftable(h.id)) {
          const v = protoVariant();
          down.liftId = h.id;
          this.hooks.onHover?.(null); // (the tooltip goes while you hold)
          if (v.hold) {
            this.holding = v.cue ? { x: e.clientX, y: e.clientY, t0: performance.now(), dur: v.hold } : null;
            const d = down;
            down.timer = setTimeout(() => { if (down === d && !d.moved) this.beginLift(h.id, d.x, d.y); }, v.hold);
          }
        }
      }
      if (lay) this.layFrom(e.clientX, e.clientY, e.ctrlKey || e.metaKey); // (Ctrl: taking it up instead)
    });
    cv.addEventListener('pointermove', (e) => {
      if (down?.lay) { this.layTo(e.clientX, e.clientY); return; }
      if (this.lift) { this.liftTo(e.clientX, e.clientY); return; } // PROTOTYPE (ticket #51)
      if (down) {
        const dx = e.clientX - down.x;
        const dy = e.clientY - down.y;
        if (!down.moved && Math.hypot(dx, dy) > 4) down.moved = true;
        // PROTOTYPE (ticket #51): a press on a building that moves before the hold is up is a box or a pan, as today (A, B); with no hold (C) it's the lift
        if (down.liftId && !this.lift) {
          if (protoVariant().hold) { if (down.moved) { clearTimeout(down.timer); this.holding = null; down.liftId = null; } }
          else if (Math.hypot(dx, dy) > 6) { this.beginLift(down.liftId, down.x, down.y); this.liftTo(e.clientX, e.clientY); return; }
          else return;
        }
        if (down.moved && down.box) {
          this.box = { x0: down.x, y0: down.y, x1: e.clientX, y1: e.clientY };
          this.hooks.onHover?.(null);
        } else if (down.moved) {
          this.cam.x = down.cx - dx / this.cam.z;
          this.cam.y = down.cy - dy / this.cam.z;
          this.goal = null;
          this.userMoved = true;
          cv.dataset.cursor = 'grabbing'; // the stylesheet says what each looks like (a theme can have its own)
          this.hooks.onHover?.(null);
        }
        return;
      }
      this.updateHover(e.clientX, e.clientY);
      if (this.placing) this.aim(e.clientX, e.clientY);
    });
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
    cv.addEventListener('pointerup', (e) => {
      if (down?.timer) { clearTimeout(down.timer); this.holding = null; } // PROTOTYPE (ticket #51)
      if (this.lift) { // PROTOTYPE (ticket #51): let go: a drop, where it is
        if (e.button === 0) this.dropLift(e.clientX, e.clientY);
        down = null;
        cv.dataset.cursor = this.hovered ? 'pointer' : 'default';
        return;
      }
      if (down?.lay) {
        if (e.button === 0) this.layDone(e.clientX, e.clientY);
      } else if (down && !down.moved && this.placing) {
        if (e.button === 2) this.cancelPlacing();
        else if (e.button === 0) this.place(e.clientX, e.clientY, e.shiftKey);
      } else if (down && !down.moved) {
        if (e.button === 2) this.menuAt(e.clientX, e.clientY);
        else this.click(e.clientX, e.clientY, e.shiftKey);
      } else if (down?.box && this.box) {
        this.hooks.onSelectBox?.(this.idsInBox(this.box.x0, this.box.y0, this.box.x1, this.box.y1));
      }
      this.box = null;
      down = null;
      cv.dataset.cursor = this.placing ? 'place' : this.hovered ? 'pointer' : 'default';
    });
    cv.addEventListener('pointerleave', () => {
      if (!down) {
        this.hovered = null;
        this.hooks.onHover?.(null);
      }
    });
    cv.addEventListener('wheel', (e) => {
      e.preventDefault();
      const [wx, wy] = this.screenToWorld(e.clientX, e.clientY);
      const z = clamp(this.cam.z * Math.exp(-e.deltaY * 0.0015), 0.15, 2.6);
      this.cam = { x: wx - (e.clientX - this.W / 2) / z, y: wy - (e.clientY - this.H / 2) / z, z };
      this.goal = null;
      this.userMoved = true;
    }, { passive: false });
  },

  hitAt(sx, sy) {
    const [wx, wy] = this.screenToWorld(sx, sy);
    for (let i = this.hits.length - 1; i >= 0; i--) {
      const h = this.hits[i];
      if (wx >= h.x0 && wx <= h.x1 && wy >= h.y0 && wy <= h.y1) return h;
    }
    return null;
  },

  updateHover(sx, sy) {
    const h = this.hitAt(sx, sy);
    const id = h?.id || null;
    this.hovered = id;
    this.cv.dataset.cursor = this.placing ? 'place' : h ? 'pointer' : 'default';
    this.hooks.onHover?.(id, sx, sy, h?.plot || null, h?.item || null);
  },

  /** Right-click: the options for the lot under the pointer (or under the agent there). */
  menuAt(sx, sy) {
    const h = this.hitAt(sx, sy) || this.groundHit(sx, sy);
    const plot = h?.plot || (h?.id && this.ents.get(h.id)?.plot) || null;
    if (h?.item) this.hooks.onItem?.(h.item, sx, sy);
    else if (plot) this.hooks.onPlotMenu?.(plot, sx, sy);
  },

  /** What a theme's laid flat on the ground at (sx, sy), with nothing standing over it there (a park's walkway). */
  groundHit(sx, sy) {
    const item = theme.groundItem?.(this.screenToGrid(sx, sy));
    return item ? { item } : null;
  },

  /** A click at (sx, sy). shift: add to the selection (or take out of it), as the game's shift-click does. */
  click(sx, sy, shift = false) {
    const h = this.hitAt(sx, sy) || this.groundHit(sx, sy);
    if (!h) return;
    if (h.id && shift) this.hooks.onToggle?.([h.id]);
    else if (h.id) this.hooks.onSelect?.(h.id);
    else if (h.plot && shift) this.hooks.onToggle?.(h.plot.ents.filter((e) => e.gone == null && !e.a?.rested).map((e) => e.id)); // (its agents: not those done with)
    else if (h.item) this.hooks.onItem?.(h.item, sx, sy); // (something you built: its own menu, never a chat)
    else if (h.plot) this.hooks.onSelectPlot?.(h.plot.ents.filter((e) => e.gone == null && !e.a?.rested).map((e) => e.id), h.plot, sx, sy);
  },

  // ---------- PROTOTYPE (ticket #51): the building drag ----------

  /** Whether agent id's building can be lifted: a chat with a session, standing on its station, not done with. */
  liftable(id) {
    const e = this.ents.get(id);
    return !!(e && e.gone == null && e.gx != null && e.station != null && e.a?.key && !e.a.rested && theme.moveAgent && theme.agentSiteAt);
  },

  /** Whether agent id's building takes a drop (grouping): any chat's building but a lifted one; a sleeper's counts, an ended one's doesn't. */
  dropTarget(id) {
    const e = this.ents.get(id);
    return !!(e && e.gone == null && e.gx != null && e.a?.key && !e.a.rested && !this.lift?.ids.includes(id));
  },

  /** Lifts agent id's building (and, if it's in the selection, the rest of the selection on its lot) from a press at (sx, sy). */
  beginLift(id, sx, sy) {
    const e = this.ents.get(id);
    if (!e || this.lift) return;
    const inSel = this.group?.has(id) || this.selected === id;
    const ids = inSel && this.group?.size ? [...this.group].filter((x) => x === id || (this.ents.get(x)?.plotKey === e.plotKey && this.liftable(x))) : [id];
    const grab = this.screenToGrid(sx, sy);
    this.lift = {
      id, ids, grab, at: grab, carry: protoVariant().carry, since: performance.now(),
      offsets: Object.fromEntries(ids.map((x) => { const o = this.ents.get(x); return [x, [o.gx - e.gx, o.gy - e.gy]]; })),
      res: {}, target: null, label: '',
    };
    this.holding = null;
    this.box = null;
    this.cv.dataset.cursor = 'grabbing';
    this.hooks.onHover?.(null);
    this.hooks.onLift?.(ids);
    this.wake();
  },

  /** The lifted set to the pointer: where each would land, and whether it can; or the building under the pointer it would group with. */
  liftTo(sx, sy) {
    const L = this.lift;
    if (!L) return;
    const at = this.screenToGrid(sx, sy);
    L.at = at;
    L.sx = sx; L.sy = sy;
    const h = this.hitAt(sx, sy);
    L.target = h?.id && this.dropTarget(h.id) ? h.id : null;
    L.label = L.target ? this.hooks.onDropLabel?.(L.ids, L.target) || 'Group them' : '';
    const lead = this.ents.get(L.id);
    const d = [at[0] - L.grab[0], at[1] - L.grab[1]];
    L.res = {};
    for (const id of L.ids) {
      const e = this.ents.get(id);
      if (!e) continue;
      const [ox, oy] = L.offsets[id];
      L.res[id] = theme.agentSiteAt(e, [lead.gx + ox + d[0], lead.gy + oy + d[1]], this.plots);
    }
    L.ok = !L.target && L.ids.every((id) => L.res[id]?.ok);
    L.why = L.target ? null : L.ids.map((id) => L.res[id]?.why).find(Boolean) || null;
    this.wake();
  },

  /** The lifted set let go at (sx, sy): grouped (a stub), moved (really), or back where it was. */
  dropLift(sx, sy) {
    const L = this.lift;
    if (!L) return;
    this.liftTo(sx, sy);
    this.lift = null;
    this.wake();
    if (L.target) return this.hooks.onDropOn?.(L.ids, L.target);
    if (!L.ok) return this.hooks.onPlaceFail?.(L.why ? `Back where it was: ${L.why}` : "Back where it was: can't put it there");
    for (const id of L.ids) {
      const e = this.ents.get(id);
      if (e && !theme.moveAgent(e, L.res[id].spot, this.plots)) return this.hooks.onPlaceFail?.("Back where it was: can't put it there");
    }
    this.layout({ refit: false });
    this.hooks.onMoved?.(this.ents.get(L.id)?.plotKey, L.id, L.ids);
  },

  /** Esc: the lifted set goes back where it was. True if something was lifted. */
  cancelLift() {
    if (!this.lift) return false;
    this.lift = null;
    this.cv.dataset.cursor = this.hovered ? 'pointer' : 'default';
    this.hooks.onPlaceFail?.('Back where it was');
    this.wake();
    return true;
  },

  /** The lot whose hall is picked out (its key), or none (a theme whose console has lotCommands: the park's): a ring round its hall. */
  pickOutLot(key) {
    this.pickedLot = key ?? null;
    this.wake();
  },
};

export { input };
