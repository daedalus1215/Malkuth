// The pieces a theme draws: buildings, signs, stations, agents, particles, overlays, clashes.
// (World's methods, moved out of world.js as they were: world.js puts them on World.prototype.)
import { iso, clamp, easeOutBack } from '../draw.js';
import { drawWarning, BUSY, theme, modelColor, drawSprite, MINION_OFF, hoursMinutes } from '../world.js';

const pieces = {
  drawBuilding(ctx, p) {
    const active = p.ents?.some((e) => e.gone == null && BUSY.has(e.a.vs));
    const hit = theme.drawBuilding(ctx, p, { active, t: this.t, todayMs: this.today?.[p.key] || 0, lot: this.lotInfo(p.key), picked: this.pickedLot === p.key || !!this.pickedLots?.has(p.key) });
    if (hit) this.hits.push({ plot: p, hall: true, ...hit });
  },

  drawSign(ctx, p) {
    const label = p.name.length > 26 ? p.name.slice(0, 25) + '…' : p.name;
    // agent time here today, once there's a minute of it
    const ms = this.today?.[p.key] || 0;
    const changed = this.git?.[p.key]?.changed || 0;
    const time = (ms >= 60e3 ? ` · ${hoursMinutes(ms)}` : '') + (changed ? ` · ±${changed}` : '');
    const hit = theme.drawSign(ctx, p, { label, time, t: this.t });
    if (hit) this.hits.push({ plot: p, sign: true, ...hit });
  },

  /**
   * Agent e's building (its station), and its group's flag. lifted: drawn riding under the pointer (lift.js), at that
   * alpha, not to be clicked.
   */
  drawStation(ctx, e, { lifted = null } = {}) {
    const vs = e.a.vs || e.a.state;
    const goneFor = e.gone != null ? this.t - e.gone : null;
    const fade = goneFor != null ? clamp(1 - goneFor, 0, 1) : clamp((this.t - e.born) / 0.4, 0, 1);
    ctx.save();
    ctx.globalAlpha = fade * (lifted ?? 1);
    const hit = theme.drawStation(ctx, e, { vs, t: this.t, fade, goneFor, band: modelColor(e.a.model) });
    // its group's flag on it, in the group's colour: each sheet's own (City's pennant, Japan's nobori, …)
    const g = this.flagOf(e);
    if (g) theme.drawFlag?.(ctx, e, { vs, t: this.t, color: g.color });
    ctx.restore();
    // a theme whose station is the agent's to click (the park's ride) says where it is on the screen
    if (hit?.x0 != null && e.gone == null && lifted == null) this.hits.push({ id: e.id, ...hit });
  },

  drawAgent(ctx, e) {
    const a = e.a;
    const vs = a.vs || a.state;
    const [x, y] = this.feet(e);
    const age = this.t - e.born;
    const pop = age < 0.5 ? clamp(easeOutBack(age / 0.5), 0.01, 1.2) : 1;
    const fade = e.gone != null ? clamp(1 - (this.t - e.gone), 0, 1) : 1;
    const selected = this.selected === e.id || !!this.group?.has(e.id); // every one of a group wears its circle
    const hovered = this.hovered === e.id;
    const o = {
      harness: a.harness, vs, t: e.clock ?? this.t, seed: e.seed, scale: pop, band: modelColor(a.model), tool: a.tool?.cat, ...this.gait(e, vs),
      // a theme's own effects on it (e.fx, kept by its tick), and where it's drawn in map squares (they're kept in those)
      fx: e.fx || null, at: e.pos || (e.gx != null ? [e.gx + 0.5, e.gy + 0.5] : null),
      age, goneFor: e.gone != null ? this.t - e.gone : null, // (how long it's been here, or gone: a theme's arrival and leaving)
    };
    ctx.save();
    ctx.globalAlpha = fade;
    const kin = this.kinOf(e); // (the rest of a lit group: a lesser ring in its colour)
    drawSprite(ctx, x, y, o, () => theme.drawRings(ctx, e, { vs, t: this.t, x, y, selected, hovered, kin, scale: pop }));
    // its subagents: a theme's own (Park's, under Field guide), else small copies of it beside it
    const own = !!theme.drawMinions && (a.subagents || []).length > 0;
    if (own) theme.drawMinions(ctx, e, { t: this.t, pop, band: modelColor(a.model), subs: a.subagents });
    const subs = own ? [] : (a.subagents || []).slice(0, MINION_OFF.length);
    subs.forEach((s, i) => {
      const [ox, oy] = MINION_OFF[i];
      const [fx, fy] = e.pos || [e.gx + 0.5, e.gy + 0.5];
      const [mx, my] = iso(fx + ox, fy + oy);
      // band is the theme's minion band (City's white); parentBand is the parent chat's own colour, for sheets that dress subagents in it
      drawSprite(ctx, mx, my, { harness: a.harness, vs: 'tool', facing: 'front', t: this.t * 1.4, seed: e.seed + i * 2.1, scale: 0.5 * pop, band: theme.minionBand, parentBand: modelColor(a.model), minion: true });
      if (e.gone == null) this.hits.push({ id: e.id, x0: mx - 14, y0: my - 20, x1: mx + 14, y1: my + 8 }); // (a click on one: its agent)
    });
    if (!own && (a.subagents || []).length > MINION_OFF.length) {
      const [fx, fy] = e.pos || [e.gx + 0.5, e.gy + 0.5];
      const [mx, my] = iso(fx + 1.2, fy);
      ctx.font = '700 10px sans-serif';
      ctx.fillStyle = '#f4f1ea';
      ctx.fillText(`+${a.subagents.length - MINION_OFF.length}`, mx + 10, my - 10);
    }
    ctx.restore();
    if (e.gone == null) this.hits.push({ id: e.id, x0: x - 20, y0: y - 72, x1: x + 20 + (subs.length ? 24 : 0), y1: y + 8 });
  },

  drawParticles(ctx, e) {
    if (!e.particles.length) return;
    ctx.textAlign = 'center';
    for (const p of e.particles) {
      if (p.draw) { p.draw(ctx, p, clamp(p.life / p.max, 0, 1)); continue; } // (a theme's float that draws itself: Matter's glyphs of light)
      ctx.font = p.font;
      ctx.globalAlpha = clamp(p.life / p.max, 0, 1) * 0.9;
      ctx.fillStyle = p.c;
      // a theme's float can carry an icon (p.icon, an image), set before its words
      const icon = p.icon?.complete && p.icon.naturalWidth ? p.icon : null;
      const shift = icon ? 7 : 0;
      if (icon) ctx.drawImage(icon, p.x - ctx.measureText(p.g).width / 2 - 8, p.y - 11, 13, 13);
      ctx.fillText(p.g, p.x + shift, p.y);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'start';
  },

  drawOverlay(ctx, e) {
    const a = e.a;
    const vs = a.vs || a.state;
    const [x, y] = this.feet(e);
    const zoom = this.cam.z;
    const k = clamp(1 / zoom, 0.9, 1.9);
    const fade = e.gone != null ? clamp(1 - (this.t - e.gone), 0, 1) : clamp((this.t - e.born) / 0.5, 0, 1);
    ctx.save();
    ctx.globalAlpha = fade;
    const selected = this.selected === e.id;
    const hovered = this.hovered === e.id;
    // its tag, hovered or selected, wears its group's chip: the group's name is there, never on the flag
    const g = selected || hovered ? this.groupOfEnt(e) : null;
    const chip = g ? { text: g.name, hue: g.hue } : null;
    theme.drawOverlay(ctx, e, { vs, t: this.t, k, x, y, a, selected, hovered, zoom, chip });
    // looks stuck, or editing the same files as another agent: a badge over its head, whatever the theme
    const warn = e.gone != null ? null : a.stuck ? { glyph: '!', color: '#ff5f6d' } : a.conflicts?.some((c) => c.kind === 'file') ? { glyph: '⚡', color: '#ffb020' } : null;
    if (warn) (theme.drawWarning || drawWarning)(ctx, x - 22 * k, y - 62 * k, k, this.t, warn);
    ctx.restore();
  },

  /** A pulsing dashed line between agents editing the same files. */
  drawClashes(ctx, ents) {
    const byId = new Map(ents.map((e) => [e.id, e]));
    const pulse = 0.55 + 0.35 * Math.sin(this.t * 4);
    for (const e of ents) {
      if (e.gone != null) continue;
      for (const c of e.a.conflicts || []) {
        if (c.kind !== 'file' || c.id < e.id) continue; // each pair once
        const o = byId.get(c.id);
        if (!o || o.gone != null) continue;
        const [x0, y0] = this.feet(e);
        const [x1, y1] = this.feet(o);
        ctx.save();
        ctx.globalAlpha = pulse;
        ctx.strokeStyle = '#ffb020';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([8, 6]);
        ctx.lineDashOffset = -this.t * 20;
        ctx.beginPath();
        ctx.moveTo(x0, y0 - 18);
        ctx.lineTo(x1, y1 - 18);
        ctx.stroke();
        ctx.restore();
      }
    }
  },
};

export { pieces };
