// The camera, the minimap, pings, and focusing on an agent, several, or a lot.
// (World's methods, moved out of world.js as they were: world.js puts them on World.prototype.)
import { TW, TH, iso, clamp } from '../draw.js';
import { modelColor, PING_SECS } from '../world.js';

const camera = {
  screenToWorld(sx, sy) {
    return [(sx - this.W / 2) / this.cam.z + this.cam.x, (sy - this.H / 2) / this.cam.z + this.cam.y];
  },

  viewCenter() {
    const { left, right, top, bottom } = this.insets;
    return [left + (this.W - left - right) / 2, top + (this.H - top - bottom) / 2];
  },

  goalFor(wx, wy, z) {
    const [vx, vy] = this.viewCenter();
    return { x: wx - (vx - this.W / 2) / z, y: wy - (vy - this.H / 2) / z, z };
  },

  fit(animate = true) {
    const b = this.mapBounds || this.bounds;
    const pts = [iso(b.minX, b.minY), iso(b.maxX + 1, b.minY), iso(b.maxX + 1, b.maxY + 1), iso(b.minX, b.maxY + 1)];
    const xs = pts.map((p) => p[0]);
    const ys = pts.map((p) => p[1]);
    const minx = Math.min(...xs);
    const maxx = Math.max(...xs);
    const miny = Math.min(...ys) - 80;
    const maxy = Math.max(...ys) + 30;
    const { left, right, top, bottom } = this.insets;
    const aw = Math.max(200, this.W - left - right - 40);
    const ah = Math.max(200, this.H - top - bottom - 40);
    const z = clamp(Math.min(aw / (maxx - minx), ah / (maxy - miny)), 0.15, 1.3);
    const g = this.goalFor((minx + maxx) / 2, (miny + maxy) / 2, z);
    this.userMoved = false;
    if (animate) this.goal = g;
    else {
      this.cam = g;
      this.goal = null;
    }
  },

  /**
   * The map small, seen from straight above as the game's minimap is: the ground, each lot's hall, every worker in its
   * team colour, the ones picked out ringed (the rest of a lit group more lightly, in its colour).
   */
  drawMinimap(ctx, w, h, selected) {
    const m = this.minimapFrame(w, h);
    if (!m || !this.tileList) return;
    const { k, ox, oy } = m;
    for (const t of this.tileList) {
      ctx.fillStyle = t.color;
      ctx.fillRect(ox + t.x * k, oy + t.y * k, Math.ceil(k), Math.ceil(k));
    }
    for (const p of this.plots.values()) {
      ctx.fillStyle = p.roof || '#ddd';
      ctx.fillRect(ox + (p.ox + 1) * k, oy + (p.oy + 1) * k, 3 * k, 3 * k);
      ctx.strokeStyle = 'rgba(0,0,0,0.6)';
      ctx.lineWidth = 1;
      ctx.strokeRect(ox + (p.ox + 1) * k, oy + (p.oy + 1) * k, 3 * k, 3 * k);
    }
    const d = Math.max(2, k * 0.55);
    for (const e of this.ents.values()) {
      if (e.gone != null || e.gx == null) continue;
      const [x, y] = e.pos || [e.gx + 0.5, e.gy + 0.5];
      ctx.fillStyle = modelColor(e.a.model);
      ctx.fillRect(ox + x * k - d, oy + y * k - d, 2 * d, 2 * d);
      const kin = this.kinOf(e); // (the rest of a lit group: a lesser ring in its colour)
      if (e.id === selected || this.group?.has(e.id)) {
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = Math.max(1.5, k * 0.25);
        ctx.strokeRect(ox + x * k - d - 2, oy + y * k - d - 2, 2 * d + 4, 2 * d + 4);
      } else if (kin) {
        ctx.strokeStyle = kin;
        ctx.lineWidth = Math.max(1, k * 0.18);
        ctx.strokeRect(ox + x * k - d - 1.5, oy + y * k - d - 1.5, 2 * d + 3, 2 * d + 3);
      }
    }
    // what the camera sees, outlined as the game's is: the screen's corners, back down onto the ground
    const { left, right, top, bottom } = this.insets;
    const corners = [[left, top], [this.W - right, top], [this.W - right, this.H - bottom], [left, this.H - bottom]];
    ctx.save();
    ctx.beginPath();
    corners.forEach(([sx, sy], i) => {
      const [gx, gy] = this.screenToGrid(sx, sy);
      ctx[i ? 'lineTo' : 'moveTo'](ox + gx * k, oy + gy * k);
    });
    ctx.closePath();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = Math.max(1, Math.min(w, h) / 160);
    ctx.stroke();
    ctx.restore();
    // the pings, spreading as the game's do on its minimap
    for (const p of this.livePings()) {
      const px = ox + p.pos[0] * k;
      const py = oy + p.pos[1] * k;
      ctx.save();
      ctx.strokeStyle = p.color;
      for (let r = 0; r < 2; r++) {
        const q = (p.k * 4 + r / 2) % 1;
        ctx.globalAlpha = 1 - q;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(px, py, 3 + q * Math.min(w, h) * 0.12, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  },

  /** How the minimap of size w x h lays the ground out: the square at (gx, gy) is at (ox + gx * k, oy + gy * k). */
  minimapFrame(w, h) {
    const b = this.bounds;
    if (!b) return null;
    const span = Math.max(b.maxX - b.minX + 1, b.maxY - b.minY + 1);
    const k = Math.min(w, h) / span;
    return { k, ox: (w - (b.maxX - b.minX + 1) * k) / 2 - b.minX * k, oy: (h - (b.maxY - b.minY + 1) * k) / 2 - b.minY * k };
  },

  /** The ground under screen point (sx, sy), in squares: iso() run backwards. */
  screenToGrid(sx, sy) {
    const [wx, wy] = this.screenToWorld(sx, sy);
    return [wx / TW + wy / TH, wy / TH - wx / TW];
  },

  /**
   * A click (or drag) at (x, y) on a minimap of size w x h: the camera to that spot, at the zoom it has, as the game's
   * minimap does. animate: glide there (a click) rather than jump (a drag following the pointer).
   */
  lookAtMinimap(x, y, w, h, animate = true) {
    const m = this.minimapFrame(w, h);
    if (!m) return;
    const [wx, wy] = iso((x - m.ox) / m.k, (y - m.oy) / m.k);
    const g = this.goalFor(wx, wy, this.cam.z);
    this.userMoved = true;
    if (animate) this.goal = g;
    else {
      this.cam = g;
      this.goal = null;
    }
    this.wake();
  },

  /**
   * Pings agent id on the map (and on the console's minimap), as the game pings an attack: rings spreading from where
   * it is for a few seconds, gold for one that needs you, red for one gone wrong or stuck, orange for a clash.
   */
  ping(id, kind) {
    const color = { blocked: '#f6c843', conflict: '#ff9a2a' }[kind] || '#ff3b2f';
    (this.pings ||= []).push({ id, at: this.t, color });
    this.wake(PING_SECS * 1000 + 200); // smooth while it spreads
  },

  /** The pings still spreading: each where its agent is now, and how far on (0..1). */
  livePings() {
    this.pings = (this.pings || []).filter((p) => this.t - p.at < PING_SECS && this.ents.get(p.id));
    return this.pings.map((p) => {
      const e = this.ents.get(p.id);
      return { ...p, pos: e.pos || [e.gx + 0.5, e.gy + 0.5], k: (this.t - p.at) / PING_SECS };
    });
  },

  focusOn(id) {
    const e = this.ents.get(id);
    if (!e || e.gx == null) return;
    const [x, y] = this.feet(e);
    this.goal = this.goalFor(x, y - 30, clamp(this.cam.z, 1.0, 1.8));
  },

  /** The map round to several (a control group pressed twice): to the middle of them, as close as shows them all. */
  focusOnMany(ids) {
    const at = ids.map((id) => this.ents.get(id)).filter((e) => e && e.gx != null).map((e) => this.feet(e));
    if (!at.length) return;
    if (at.length === 1) return this.focusOn(ids.find((id) => this.ents.get(id)?.gx != null));
    const xs = at.map((p) => p[0]);
    const ys = at.map((p) => p[1]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    // as close as the camera would go for one, unless that leaves some of them off the screen
    const fit = Math.min(this.W / Math.max(1, x1 - x0 + 160), this.H / Math.max(1, y1 - y0 + 200));
    this.goal = this.goalFor((x0 + x1) / 2, (y0 + y1) / 2 - 30, Math.max(0.5, Math.min(clamp(this.cam.z, 1.0, 1.8), fit)));
    this.wake();
  },

  /** The map round to a lot's hall. */
  focusOnLot(key) {
    const p = this.plots.get(key);
    if (!p) return;
    const [x, y] = iso(p.ox + 2.5, p.oy + 2.5);
    this.goal = this.goalFor(x, y - 40, clamp(this.cam.z, 1.0, 1.8));
    this.wake();
  },
};

export { camera };
