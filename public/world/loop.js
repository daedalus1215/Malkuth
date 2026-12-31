// The loop: how often to draw, and each frame.
// (World's methods, moved out of world.js as they were: world.js puts them on World.prototype.)
import { LIVE_MS, IDLE_MS, AWAY_LIVE_MS, AWAY_AMBIENT_MS, WAKE_MS, BUSY, theme } from '../world.js';

const loop = {
  /** Something wants a smooth picture for a moment: input, new data, a resize. */
  wake(ms = WAKE_MS) {
    this.wakeUntil = Math.max(this.wakeUntil || 0, performance.now() + ms);
  },

  /**
   * How long to leave between frames. Smooth while something happens (work, input, the camera gliding), and a few
   * frames a second while nothing moves beyond a twinkle.
   */
  frameGap(ts) {
    if (ts < (this.wakeUntil || 0) || this.goal || this.box) return LIVE_MS;
    const gap = this.pace(ts);
    // the window in view but not in use: the map goes on, at a pace that keeps it cheap (back at once on a click)
    if (typeof document !== 'undefined' && document.hasFocus && !document.hasFocus()) return gap === LIVE_MS ? AWAY_LIVE_MS : Math.max(gap, AWAY_AMBIENT_MS);
    return gap;
  },

  /** frameGap's answer for a window in use. */
  pace(ts) {
    const look = `${this.selected}|${this.hovered}|${this.group?.size || 0}`; // set from outside, by the app
    if (look !== this.lastLook) {
      this.lastLook = look;
      this.wake();
      return LIVE_MS;
    }
    if (theme.lively?.()) return LIVE_MS; // (something of the theme's own on the move that wants it smooth: a city's fire engine)
    for (const e of this.ents.values()) {
      if (e.gone != null || this.t - e.born < 1 || e.particles.length || e.a.subagents?.length || e.a.background?.length) return LIVE_MS;
      if (theme.playing?.(e)) return LIVE_MS; // (a theme's own effects on an agent still playing out: Matter's sparks and dust)
      const vs = e.a.vs || e.a.state;
      if (BUSY.has(vs) || vs === 'blocked') return LIVE_MS;
    }
    return IDLE_MS;
  },

  frame(ts) {
    requestAnimationFrame((t) => this.frame(t));
    // ~30fps is plenty while things move, and fewer while the map just sits there keeps an all-day tab cheap
    if (ts - this.lastDraw < this.frameGap(ts)) return;
    const dt = Math.min(0.1, (ts - (this.lastTs || ts)) / 1000);
    this.lastTs = ts;
    this.lastDraw = ts;
    this.t += dt;
    if (this.goal) {
      const k = 1 - Math.exp(-dt * 7);
      this.cam.x += (this.goal.x - this.cam.x) * k;
      this.cam.y += (this.goal.y - this.cam.y) * k;
      this.cam.z += (this.goal.z - this.cam.z) * k;
      if (Math.abs(this.goal.x - this.cam.x) < 0.5 && Math.abs(this.goal.y - this.cam.y) < 0.5 && Math.abs(this.goal.z - this.cam.z) < 0.002) this.goal = null;
    }
    let reap = false;
    for (const e of this.ents.values()) {
      if (e.gone != null && this.t - e.gone > 1.0) {
        this.ents.delete(e.id);
        reap = true;
      }
    }
    if (reap) this.layout();
    this.update(dt);
    this.draw();
  },

  update(dt) {
    this.roamStep?.(dt); // (the flow's roam capability, when the theme's sheet drives it: world/roam.js)
    for (const e of this.ents.values()) {
      if (e.fresh && e.cur && e.plot) this.rallyTo(e);
      const ps = e.particles;
      for (let i = ps.length - 1; i >= 0; i--) {
        const p = ps[i];
        p.life -= dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.life <= 0) ps.splice(i, 1);
      }
      e.clock = (e.clock ?? this.t) + dt; // (its own clock, for its animations)
      const vs = e.a.vs || e.a.state;
      // (looked: under the pointer, or picked out: a theme can show it more plainly, the park its ride through its arcade)
      const looked = this.hovered === e.id || this.selected === e.id || !!this.group?.has(e.id);
      theme.tick?.(e, dt, { vs, busy: e.gone == null && BUSY.has(vs), t: this.t, looked, workMs: e.a.key ? this.workByKey?.get(e.a.key) : null, prompts: e.a.key ? this.promptsByKey?.get(e.a.key) : null, tools: e.a.key ? this.toolsByKey?.get(e.a.key) : null });
      // tool calls float up over a worker at its station
      if (e.gone == null && e.a.vs === 'tool' && e.gx != null) {
        e.emit = (e.emit || 0) - dt;
        if (e.emit <= 0 && ps.length < 7) {
          e.emit = 0.3 + Math.random() * 0.3;
          const p = theme.particle(e, e.a.tool?.cat || 'other');
          ps.push({
            ...p, x: p.x + (Math.random() - 0.5) * 10, vx: (Math.random() - 0.5) * 10, vy: -16 - Math.random() * 10, life: 1.8, max: 1.8,
          });
        }
      }
    }
  },
};

export { loop };
