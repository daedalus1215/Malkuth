// Input: the pointer and the wheel; hovering, clicking, the right-click menu, a building held and lifted (lift.js);
// the lot picked out by its hall.
// (World's methods, moved out of world.js as they were: world.js puts them on World.prototype.)
import { clamp } from '../draw.js';
import { theme } from '../world.js';

const ZOOM_MIN = 0.15; // the wheel's farthest zoom
const ZOOM_MAX = 2.6; // and its closest
const PAST_PUSH = 360; // how far the wheel's pushed on past a limit (its deltaY, summed: about three notches) before it counts
const PAST_REST = 1800; // ms after one before the next can count (a glide between scales is 1.6 s)

const input = {
  bindInput() {
    const cv = this.cv;
    let down = null;
    for (const ev of ['pointerdown', 'pointermove', 'pointerup', 'pointerleave', 'wheel']) cv.addEventListener(ev, () => this.wake(), { passive: true });
    addEventListener('blur', () => this.roamCancel()); // (a grab let go of when the window loses focus mid-drag)
    cv.addEventListener('pointerdown', (e) => {
      // a left drag: a box to select every agent in it, as the game's does (dragMode 'select'); right or middle drag
      // moves the map. Shift swaps the left button's two. With dragMode 'pan' a plain left drag moves the map instead.
      // A finger always moves the map.
      if (e.button === 1) e.preventDefault(); // no autoscroll
      // placing a building: a drag moves the map
      const leftBoxes = (this.dragMode !== 'pan') !== e.shiftKey && !this.placing;
      // (but something of a theme's that's laid, a park's walkway: a left drag lays a run of it, a square at a time)
      const lay = e.button === 0 && e.pointerType !== 'touch' && !!this.placing?.item && !!theme.laysItem?.(this.placing.item);
      down = { x: e.clientX, y: e.clientY, cx: this.cam.x, cy: this.cam.y, moved: false, box: e.button === 0 && e.pointerType !== 'touch' && leftBoxes && !lay, lay, lifts: this.lifts };
      cv.setPointerCapture(e.pointerId);
      if (lay) this.layFrom(e.clientX, e.clientY, e.ctrlKey || e.metaKey); // (Ctrl: taking it up instead)
      // a left press on a chat's building, no modifier: held still, it lifts (lift.js); a press that moves sooner is a
      // box or a pan, as ever, and one let go sooner a click. A finger never lifts one (touch is the spec's fog).
      const plain = !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey;
      if (e.button === 0 && e.pointerType !== 'touch' && plain && !this.placing) {
        const h = this.hitAt(e.clientX, e.clientY);
        if (h?.id) {
          // a theme whose motes roam (#180): a press on one is a grab's candidate — a drag flings it, a drop on
          // another's mote groups them (world/roam.js). It never starts the building's hold as well: held still,
          // a mote would otherwise lift and move its tower (the chat menu's Move its tower still does that)
          if (this.roamPress?.(h.id)) down.mote = true;
          else this.holdStart(h.id, e.clientX, e.clientY);
        }
      }
    });
    cv.addEventListener('pointermove', (e) => {
      if (down?.lay) { this.layTo(e.clientX, e.clientY); return; }
      if (this.lift) { // lifted: it rides under the pointer; the right button pressed too drops it back (§7.5)
        if (e.buttons & 2) { this.cancelLift(); return; }
        this.liftTo(e.clientX, e.clientY);
        return;
      }
      if (down && down.lifts !== this.lifts) return; // (it lifted, and was dropped back by Esc or a right-click: done)
      if (down) {
        const dx = e.clientX - down.x;
        const dy = e.clientY - down.y;
        if (!down.moved && Math.hypot(dx, dy) > 4) { down.moved = true; this.holdEnd(); }
        if (down.mote && this.roamHold) {
          // (a mote's drag — past the threshold a grab: the mote rides under the pointer; world/roam.js)
          if (!this.roamHold.active) this.roamActivate();
          this.roamDrag(e.clientX, e.clientY);
        } else if (down.moved && down.box) {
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
    cv.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      this.cancelLift(); // (a right-click while lifted: back where it was, §7.5)
      this.roamCancel(); // (a right-click while a mote is held: it stays where it was)
    });
    cv.addEventListener('pointercancel', () => { this.holdEnd(); this.cancelLift(); this.roamCancel(); down = null; });
    cv.addEventListener('pointerup', (e) => {
      this.holdEnd(); // (let go before it lifted: the click it always was)
      if (this.lift) { // let go while lifted: dropped there (§8, §9), and the selection left alone
        if (e.button === 0) this.dropLift(e.clientX, e.clientY);
        else this.cancelLift();
        down = null;
        return;
      }
      // (it lifted, and was dropped back by Esc or a right-click: nothing more till the buttons are up)
      if (down && down.lifts !== this.lifts) {
        this.roamHold = null; // (a mote's press that never grabbed: let go, so the next press can)
        if (!e.buttons) down = null;
        return;
      }
      if (down?.mote && e.button === 0 && this.roamHold?.active) this.roamRelease(); // (flung, or grouped on another's mote: world/roam.js)
      else if (down?.lay) {
        if (e.button === 0) this.layDone(e.clientX, e.clientY);
      } else if (down && !down.moved && this.placing) {
        if (e.button === 2) this.cancelPlacing();
        else if (e.button === 0) this.place(e.clientX, e.clientY, e.shiftKey);
      } else if (down && !down.moved) {
        if (e.button === 2) this.menuAt(e.clientX, e.clientY);
        else this.click(e.clientX, e.clientY, e.shiftKey);
      } else if (down?.box && this.box) {
        this.hooks.onSelectBox?.(this.idsInBox(this.box.x0, this.box.y0, this.box.x1, this.box.y1), this.lotsInBox(this.box.x0, this.box.y0, this.box.x1, this.box.y1));
      }
      this.box = null;
      this.roamHold = null;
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
      if (this.past?.rest > performance.now() && this.goal) return; // (just pushed past a limit: the wheel's tail of events leaves the camera to its ease)
      const [wx, wy] = this.screenToWorld(e.clientX, e.clientY);
      const want = this.cam.z * Math.exp(-e.deltaY * 0.0015);
      const z = clamp(want, ZOOM_MIN, ZOOM_MAX);
      // already at the closest (or farthest) and pushed on past it: the app may take that further (Matter: a scale finer, or coarser)
      if (((want > ZOOM_MAX && this.cam.z >= ZOOM_MAX) || (want < ZOOM_MIN && this.cam.z <= ZOOM_MIN)) && this.pushPast(want > ZOOM_MAX ? 'in' : 'out', Math.abs(e.deltaY), e.clientX, e.clientY)) return; // (it took it: the camera's its ease)
      this.cam = { x: wx - (e.clientX - this.W / 2) / z, y: wy - (e.clientY - this.H / 2) / z, z };
      this.goal = null;
      this.userMoved = true;
      if (this.lift) this.liftTo(e.clientX, e.clientY); // (the wheel still zooms; the lifted set stays under the pointer)
    }, { passive: false });
  },

  /**
   * The wheel pushed past a zoom limit by d: once it's pushed on far enough (PAST_PUSH, in a run with no long pause and
   * no change of way), the app's onZoomPast(dir: 'in' | 'out', sx, sy), and not again for PAST_REST. True when it
   * went to the app.
   */
  pushPast(dir, d, sx, sy) {
    const t = performance.now();
    const p = this.past;
    if (p?.rest > t) return false;
    const run = p && p.dir === dir && t - p.at < 700 ? p.sum + d : d;
    this.past = { dir, at: t, sum: run, rest: 0 };
    if (run < PAST_PUSH) return false;
    this.past = { dir, at: t, sum: 0, rest: t + PAST_REST };
    this.hooks.onZoomPast?.(dir, sx, sy);
    return true;
  },

  /** The camera eased to zoom z, the point under (sx, sy) on screen held where it is. */
  zoomAbout(sx, sy, z) {
    const [wx, wy] = this.screenToWorld(sx, sy);
    this.goal = { x: wx - (sx - this.W / 2) / z, y: wy - (sy - this.H / 2) / z, z };
    this.userMoved = true;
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

  /** Right-click: a chat's building, its chat menu (if the page has one); an area's sign or centrepiece, its group menu;
   * a picked lot, the selection menu; else the options for the lot under the pointer. */
  menuAt(sx, sy) {
    const h = this.hitAt(sx, sy) || this.groundHit(sx, sy);
    if (h?.area || h?.areaId) { this.hooks.onAreaMenu?.(h.groupId ?? h.areaId, sx, sy); return; }
    const plot = h?.plot || (h?.id && this.ents.get(h.id)?.plot) || null;
    // A picked lot's menu takes precedence over a chat's: a building of a session done with is what the lot's actions
    // act on, so a drag over a town (which picks its chats out too) still asks for its lots. A live chat under the
    // pointer that's picked out keeps its pick-out's menu (chat-list.md §5.6): that one's about the chats.
    const resting = h?.id && this.ents.get(h.id)?.a?.rested;
    const chatPicked = h?.id && !resting && (this.selected === h.id || this.group?.has(h.id));
    if (plot && !chatPicked && this.pickedLots?.has(plot.key) && this.hooks.onLotsMenu?.([...this.pickedLots], sx, sy)) return;
    if (h?.id && this.hooks.onChatMenu?.(h.id, sx, sy)) return;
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
    if (h.area || h.areaId) { if (!this.placing) this.hooks.onAreaMenu?.(h.groupId ?? h.areaId, sx, sy); return; } // (the sign or centrepiece opens its group's menu)
    if (h.id && shift) this.hooks.onToggle?.([h.id]);
    else if (h.id) this.hooks.onSelect?.(h.id);
    else if (h.plot && shift) this.hooks.onTogglePlot?.(h.plot.key);
    else if (h.item) this.hooks.onItem?.(h.item, sx, sy); // (something you built: its own menu, never a chat)
    else if (h.plot) this.hooks.onSelectPlot?.(h.plot.ents.filter((e) => e.gone == null && !e.a?.rested).map((e) => e.id), h.plot, sx, sy);
  },

  /** The lot whose hall is picked out (its key), or none (a theme whose console has lotCommands: the park's): a ring round its hall. */
  pickOutLot(key) {
    this.pickedLot = key ?? null;
    this.wake();
  },
};

export { input };
