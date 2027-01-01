// Drawing: the backdrop (kept while still), each frame, and rally points.
// (World's methods, moved out of world.js as they were: world.js puts them on World.prototype.)
import { iso, poly } from '../draw.js';
import { PLOT, BUSY, theme, hoursMinutes } from '../world.js';

const drawing = {
  /** The sprite's feet on screen. */
  feet(e) {
    return e.pos ? iso(e.pos[0], e.pos[1]) : iso(e.gx + 0.5, e.gy + 0.5);
  },

  /** What the theme needs to pose a sprite: which way it faces (its back to you while it works). */
  gait(e, vs) {
    return { facing: BUSY.has(vs) ? 'back' : 'front' };
  },

  /** The sky, the ground and the map's rim, onto g (the screen's canvas, or the backdrop kept: see draw). */
  drawBackdrop(g, view, visible) {
    const { W, H, dpr } = this;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    theme.drawSky(g, W, H, this.t, this);
    g.setTransform(...view);
    // ground: the theme's own, if it lays one (true), else a tile of its colour on each square
    if (!theme.drawGround?.(g, this.tileList, this.bounds)) {
      for (const t of this.tileList) {
        const c = iso(t.x + 0.5, t.y + 0.5);
        if (!visible(c[0], c[1])) continue;
        poly(g, [iso(t.x, t.y), iso(t.x + 1, t.y), iso(t.x + 1, t.y + 1), iso(t.x, t.y + 1)], t.color);
        if (t.type === 'deck' || t.type === 'plaza') {
          g.strokeStyle = theme.tileLine || 'rgba(0,0,0,0.16)';
          g.lineWidth = 1;
          g.stroke();
        }
      }
    }
    theme.drawOnGround?.(g, this.bounds, visible); // (what a theme lays on its ground, flat: the park's railway line)
    theme.drawEdges(g, this.edgeRight, this.edgeLeft, this.t);
  },

  /** The canvas the backdrop's kept on, the screen's size. */
  backdropCanvas(ctx) {
    const { width, height } = ctx.canvas;
    if (!this.backdrop || this.backdrop.canvas.width !== width || this.backdrop.canvas.height !== height) {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      this.backdrop = { canvas, g: canvas.getContext('2d') };
    }
    const { g } = this.backdrop;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, width, height);
    return g;
  },

  draw() {
    const { ctx, W, H, dpr } = this;
    const z = this.cam.z;
    const view = [dpr * z, 0, 0, dpr * z, dpr * (W / 2 - this.cam.x * z), dpr * (H / 2 - this.cam.y * z)];
    const [vx0, vy0] = this.screenToWorld(-80, -120);
    const [vx1, vy1] = this.screenToWorld(W + 80, H + 120);
    const visible = (x, y) => x > vx0 && x < vx1 && y > vy0 && y < vy1;
    this.hits = [];

    // The sky, the ground and the map's rim, kept as one picture while the camera's still (as it is most of the day):
    // each frame then copies it, rather than drawing them again. A theme whose backdrop is still says what it's drawn
    // from (backdropKey, given the world: its groundGen, the ground's laying); one that moves, or a camera that does,
    // draws it every frame.
    const key = theme.backdropKey?.(this);
    const sig = `${W}|${H}|${dpr}|${this.cam.x}|${this.cam.y}|${z}`;
    const still = key && sig === this.lastSig;
    this.lastSig = sig;
    if (still && this.backdrop?.key === key && this.backdrop.sig === sig) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(this.backdrop.canvas, 0, 0);
      ctx.setTransform(...view);
    } else {
      const into = still ? this.backdropCanvas(ctx) : ctx;
      this.drawBackdrop(into, view, visible);
      if (still) {
        this.backdrop.key = key;
        this.backdrop.sig = sig;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.drawImage(this.backdrop.canvas, 0, 0);
      }
      ctx.setTransform(...view);
    }
    // what's below the ground's level and moves (a theme's: the city's boats on its river, under its bridges' decks)
    theme.drawLow?.(ctx, this.t);
    // what the buildings throw on the ground, under everything that stands there
    if (theme.drawPlotShadow) for (const p of this.plots.values()) theme.drawPlotShadow(ctx, p, { todayMs: this.today?.[p.key] || 0, lot: this.lotInfo(p.key) });
    for (const a of this.areas?.values?.() || []) theme.drawAreaShadow?.(ctx, a, { todayMs: this.areaInfo?.(a)?.todayMs || 0, t: this.t });

    this.drawRallies(ctx);

    // objects, painter's order
    const items = [];
    const add = (d, f) => items.push({ d, f });
    add(1, () => theme.drawCenter(ctx, this.t));
    for (const p of this.plots.values()) {
      add(p.ox + p.oy + 5, () => this.drawBuilding(ctx, p));
      add(p.ox + p.oy + 7.35, () => this.drawSign(ctx, p));
      // what else stands on the lot (a theme's: the city's cars and trees, the park's stalls and crowd), each at its
      // own depth (a piece that can be clicked says where)
      for (const s of theme.plotScenery?.(p, this.lotInfo(p.key)) || []) {
        add(s.d, () => {
          const hit = s.draw(ctx, this.t);
          if (hit) this.hits.push({ plot: p, ...hit });
        });
      }
    }
    // the areas: each sheet draws its own edge, centrepiece and sign; the sign and centrepiece open the group menu
    for (const a of this.areas?.values?.() || []) {
      const info = this.areaInfo?.(a) || { todayMs: 0, name: a.name };
      const label = info.name.length > 26 ? info.name.slice(0, 25) + '…' : info.name;
      const time = info.todayMs >= 60e3 ? ` · ${hoursMinutes(info.todayMs)}` : '';
      const o = { t: this.t, part: 'edge', label, time, hue: a.hue, color: a.color, name: a.name, todayMs: info.todayMs };
      add(a.ox + a.oy + 0.1, () => { theme.drawArea?.(ctx, a, o); });
      add(a.ox + a.oy + 5, () => {
        const hit = theme.drawArea?.(ctx, a, { ...o, part: 'centre' });
        if (hit) this.hits.push({ area: true, areaId: a.id, groupId: a.id, part: 'centre', ...hit });
      });
      add(a.ox + a.oy + 7.35, () => {
        const hit = theme.drawArea?.(ctx, a, { ...o, part: 'sign' });
        if (hit) this.hits.push({ area: true, areaId: a.id, groupId: a.id, part: 'sign', sign: true, ...hit });
      });
    }
    for (const l of this.lamps) add(l.gx + l.gy, () => theme.drawLamp(ctx, l, this.t));
    // what you've built that no chat stands for (the park's items), each at its depth; a click on one is its own
    for (const s of theme.parkItems?.(this.t) || []) {
      add(s.d, () => {
        const hit = s.draw(ctx, this.t);
        if (hit) this.hits.push(hit);
      });
    }
    for (const d of this.decor) {
      const c = iso(d.gx, d.gy);
      if (visible(c[0], c[1])) add(d.gx + d.gy, () => theme.drawDecor(ctx, d, this.t));
    }
    const ents = [...this.ents.values()].filter((e) => e.gx != null);
    const lifted = this.lift ? ents.filter((e) => this.lift.ids.includes(e.id)) : [];
    for (const e of ents) {
      if (lifted.includes(e)) continue; // (lifted: drawn riding under the pointer, below)
      add(theme.stationDepth?.(e) ?? e.gx + e.gy, () => this.drawStation(ctx, e));
      add(e.pos ? e.pos[0] + e.pos[1] + 0.01 : e.gx + e.gy + 1.01, () => this.drawAgent(ctx, e));
    }
    items.sort((a, b) => a.d - b.d);
    for (const it of items) it.f();
    // a building lifted (lift.js), riding over all that stands, in the scene's light
    for (const e of lifted) this.drawLifted(ctx, e);
    theme.drawAir?.(ctx); // what's flying, over all that stands on the ground
    // the light over it all (a theme's time of day), under the bubbles and names, which stay readable
    theme.drawLight?.(ctx, { t: this.t, lamps: this.lamps });
    // a lifted one's cues over the light, as a site being placed: the footprint it left, where it would land or what
    // it would join
    this.drawLiftMarks(ctx);
    // the site being placed, over it all, as the game shows it
    const pl = this.placing;
    if (pl?.res?.spot) {
      const pe = this.ents.get(pl.id);
      if (pe || pl.item) theme.drawGhost?.(ctx, pe, pl.res.spot, pl.res.ok, { queue: pl.n > 0, item: pl.item, res: pl.res });
    }
    if (pl?.agent && pl.res?.spot) {
      // where an agent's building would go, moved: its footprint, green where it can, red where it can't
      const [x0, y0] = pl.res.spot;
      const f = pl.res.foot || 1;
      const ok = pl.res.ok;
      ctx.save();
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.strokeStyle = ok ? 'rgba(110,230,120,0.95)' : 'rgba(240,90,80,0.95)';
      ctx.fillStyle = ok ? 'rgba(110,230,120,0.22)' : 'rgba(240,90,80,0.18)';
      ctx.beginPath();
      [iso(x0, y0), iso(x0 + f, y0), iso(x0 + f, y0 + f), iso(x0, y0 + f)].forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    if (pl?.rally && pl.res) this.drawRally(ctx, this.plots.get(pl.rally), pl.res.at, pl.res.ok ? 0.9 : 0.4);
    const cellGhost = (pl?.lot || pl?.area) ? pl.res : (this.lift?.areaWhole && !this.lift.home ? this.lift.areaGhost : null);
    if (cellGhost?.ox != null && (pl?.lot || pl?.area || this.lift?.areaWhole)) {
      // where the lot or area would go: its cell, outlined, green where it can, red where it can't
      const { ox, oy, ok } = cellGhost;
      ctx.save();
      ctx.lineWidth = 2.5;
      ctx.setLineDash([10, 6]);
      ctx.strokeStyle = ok ? 'rgba(110,230,120,0.95)' : 'rgba(240,90,80,0.95)';
      ctx.fillStyle = ok ? 'rgba(110,230,120,0.12)' : 'rgba(240,90,80,0.12)';
      ctx.beginPath();
      [iso(ox, oy), iso(ox + PLOT, oy), iso(ox + PLOT, oy + PLOT), iso(ox, oy + PLOT)].forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // overlays
    const depth = (e) => (e.pos ? e.pos[0] + e.pos[1] : e.gx + e.gy);
    ents.sort((a, b) => depth(a) - depth(b));
    for (const e of ents) this.drawParticles(ctx, e);
    this.drawClashes(ctx, ents);
    const over = ents.filter((e) => !lifted.includes(e));
    theme.layoutOverlays?.(over, ctx, this.cam.z); // (a theme that stacks its bubbles clear of one another places them all at once)
    for (const e of over) this.drawOverlay(ctx, e); // (a lifted one's tag and bubble wait till it lands)
    // the pings: rings spreading on the ground from each pinged agent
    for (const p of this.livePings()) {
      const [x, y] = iso(p.pos[0], p.pos[1]);
      ctx.save();
      ctx.strokeStyle = p.color;
      for (let r = 0; r < 3; r++) {
        const q = (p.k * 3 + r / 3) % 1;
        ctx.globalAlpha = (1 - q) * (1 - p.k * 0.5);
        ctx.lineWidth = 3 * (1 - q) + 1;
        ctx.beginPath();
        ctx.ellipse(x, y, 10 + q * 70, (10 + q * 70) * 0.5, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // a press held on a building, its ring filling; a lifted one's word by the pointer
    this.drawHold(ctx);
    this.drawLiftWord(ctx);
    this.drawRoamDrag?.(ctx); // (a held mote's word and target ring, as the building drag's: world/roam.js)
    // the box being dragged out (shift and drag), as the game draws it
    if (this.box) {
      const { x0, y0, x1, y1 } = this.box;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = theme.boxFill || 'rgba(54,224,74,0.08)';
      ctx.fillRect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0));
      ctx.strokeStyle = theme.boxLine || '#36e04a';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(Math.min(x0, x1) + 0.5, Math.min(y0, y1) + 0.5, Math.abs(x1 - x0), Math.abs(y1 - y0));
    }
  },

  /** On the ground: the rally points of the lots of those picked out. */
  drawRallies(ctx) {
    const picked = this.group?.size ? [...this.group] : this.selected ? [this.selected] : [];
    const lots = new Set(picked.map((id) => this.ents.get(id)?.plotKey).filter((k) => k != null && this.rally[k]));
    for (const k of lots) this.drawRally(ctx, this.plots.get(k), this.rally[k], 0.75);
  },

  /** A lot's rally point at grid point at: a dotted line from its hall, and a flag, as the game marks one. */
  drawRally(ctx, p, at, alpha = 0.8) {
    if (!p || !at) return;
    const [hx, hy] = iso(p.ox + 2.5, p.oy + 2.5); // (from its hall)
    const [x, y] = iso(at[0], at[1]);
    const color = theme.boxLine || '#36e04a';
    ctx.save();
    ctx.globalAlpha = alpha * 0.6;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([3, 6]);
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.ellipse(x, y, 7, 3.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#2a2016';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y - 30);
    ctx.stroke();
    const wave = Math.sin(this.t * 4) * 2;
    ctx.fillStyle = p.roof || color;
    ctx.beginPath();
    ctx.moveTo(x, y - 30);
    ctx.quadraticCurveTo(x + 9, y - 27 + wave, x + 17, y - 25);
    ctx.lineTo(x, y - 19);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  },

  /** The agents whose feet are inside a box on the screen (screen pixels). */
  idsInBox(x0, y0, x1, y1) {
    const [l, r] = [Math.min(x0, x1), Math.max(x0, x1)];
    const [t, b] = [Math.min(y0, y1), Math.max(y0, y1)];
    const z = this.cam.z;
    const out = [];
    for (const e of this.ents.values()) {
      if (e.gone != null || e.gx == null) continue;
      const [wx, wy] = this.feet(e);
      const sx = (wx - this.cam.x) * z + this.W / 2;
      const sy = (wy - 20 - this.cam.y) * z + this.H / 2; // a little above the feet: the middle of the figure
      if (sx >= l && sx <= r && sy >= t && sy <= b) out.push(e.id);
    }
    return out;
  },

  /** The lots (project blocks) whose footprint intersects a screen box. */
  lotsInBox(x0, y0, x1, y1) {
    const [l, r] = [Math.min(x0, x1), Math.max(x0, x1)];
    const [t, b] = [Math.min(y0, y1), Math.max(y0, y1)];
    const z = this.cam.z;
    const toS = (wx, wy) => [(wx - this.cam.x) * z + this.W / 2, (wy - this.cam.y) * z + this.H / 2];
    const hit = (p) => {
      const pts = [iso(p.ox, p.oy), iso(p.ox + PLOT, p.oy), iso(p.ox + PLOT, p.oy + PLOT), iso(p.ox, p.oy + PLOT)];
      let minx = Infinity, maxx = -Infinity, miny = Infinity, maxy = -Infinity;
      for (const [wx, wy] of pts) { const [sx, sy] = toS(wx, wy); if (sx < minx) minx = sx; if (sx > maxx) maxx = sx; if (sy < miny) miny = sy; if (sy > maxy) maxy = sy; }
      // pad a bit so the block's buildings count
      miny -= 90 * z; maxy += 20 * z;
      return !(maxx < l || minx > r || maxy < t || miny > b);
    };
    const out = [];
    for (const p of this.plots.values()) if (hit(p)) out.push(p.key);
    return out;
  },
};

export { drawing };
