// Matter's groups (#171, on the #180 prototype): a group's Area is a nebula, and its members are threaded together.
// - drawArea: the Area a slow cloud of haze in the group's colour, drifting over its block, denser the more of its
//   members are at work and the more it has done today; a few specks twinkle in it; its name faint over it (the sign:
//   clicked, the group's menu, as every sheet's)
// - drawFlag: not a flag — each member, as the world draws it, noted for the frame (where, its state, its group's
//   colour); the world calls it only for a group shown on the map (Options: always, or only a lit one)
// - drawThreads: then, over the motes, faint curved filaments joining each group's members (a shortest tree, not
//   every pair), brighter where both ends are at work, a bead of light running along a busy one
import { iso, TW, TH, MONO } from '../../../draw.js';
import { bobOf } from './motes.js';

const TAU = Math.PI * 2;
const BUSY = new Set(['thinking', 'tool', 'responding']);
const PLOT = 10;
const BLOBS = 11;
const STARS = 18;

const rand = (i, k) => {
  const v = Math.sin(i * 91.7 + k * 47.3) * 43758.5453;
  return v - Math.floor(v);
};
const hsla = (hue, l, a) => `hsla(${hue},75%,${l}%,${a})`;

/** Matter's group hooks, reading fx.level (Particles) as they draw. */
/** opts.tissue(ctx, a, { t, hue, dense }): a scale's own drawing of an Area under its haze (Cells: a colony; Atoms: a
 * crystal). opts.bond: threads drawn as bonds — straight double lines, a shared electron shuttling along each (Atoms). */
export function makeGroups(fx, opts = {}) {
  let noted = []; // (this frame's members: { x, y, vs, color, hue })

  function drawArea(ctx, a, o) {
    const t = o.t || 0;
    const hue = a.hue ?? 210;
    const seed = (a.slot ?? 0) * 3.1 + 1;
    if (o.part === 'sign') {
      // its name, faint, over the cloud's far corner: the group's menu when clicked
      const [x, y] = iso(a.ox + 1.5, a.oy + 1.5);
      const text = `${o.label}${o.time || ''}`;
      ctx.save();
      ctx.font = `600 11px ${MONO}`;
      ctx.textAlign = 'center';
      const w = ctx.measureText(text).width + 12;
      ctx.globalAlpha *= 0.85;
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(6,8,16,0.8)';
      ctx.strokeText(text, x, y - 18);
      ctx.fillStyle = hsla(hue, 78, 0.95);
      ctx.fillText(text, x, y - 18);
      ctx.restore();
      return { x0: x - w / 2, y0: y - 32, x1: x + w / 2, y1: y - 10 };
    }
    if (o.part !== 'edge') return null;
    // how alive it is: members at work now, and today's time (an hour or more: as dense as it gets from that)
    const ents = (a.ents || []).filter((e) => e.gone == null);
    const busy = ents.length ? ents.filter((e) => BUSY.has(e.a.vs || e.a.state)).length / ents.length : 0;
    const today = Math.min(1, (o.todayMs || 0) / 3.6e6);
    const dense = 0.55 + 0.3 * busy + 0.15 * today;
    const [cx, cy] = iso(a.ox + PLOT / 2, a.oy + PLOT / 2);
    const a0 = ctx.globalAlpha;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (opts.tissue) { ctx.restore(); opts.tissue(ctx, a, { t, hue, dense }); ctx.save(); ctx.globalCompositeOperation = 'lighter'; }
    // the cloud: blobs of haze drifting slowly round its middle, each its own pace, hue a little off the group's
    for (let i = 0; i < BLOBS; i++) {
      const ang = rand(i, seed) * TAU + t * (0.03 + 0.03 * rand(i, seed + 1)) * (i % 2 ? 1 : -1);
      const reach = (1.6 + 2.6 * Math.sqrt(rand(i, seed + 2))) + 0.5 * Math.sin(t * 0.11 + i); // (spread over the block, few at its middle)
      const [bx, by] = iso(a.ox + PLOT / 2 + Math.cos(ang) * reach, a.oy + PLOT / 2 + Math.sin(ang) * reach);
      const r = (1.6 + 1.8 * rand(i, seed + 3)) * (TW / 2);
      const h = hue + (rand(i, seed + 4) - 0.5) * 70; // (wisps a little off its hue, as a nebula's are)
      ctx.save();
      ctx.translate(bx, by);
      ctx.scale(1, TH / TW * 1.15);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
      g.addColorStop(0, hsla(h, 58, 0.075 * dense));
      g.addColorStop(0.55, hsla(h, 48, 0.035 * dense));
      g.addColorStop(1, hsla(h, 45, 0));
      ctx.globalAlpha = a0;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    // a few specks caught in it, twinkling (Particles Off: none)
    if (fx.level !== 'off') {
      ctx.fillStyle = hsla(hue, 85, 1);
      for (let i = 0; i < STARS; i++) {
        const px = a.ox + 1 + rand(i, seed + 9) * (PLOT - 2) + Math.sin(t * 0.07 + i) * 0.3;
        const py = a.oy + 1 + rand(i, seed + 10) * (PLOT - 2) + Math.cos(t * 0.05 + i) * 0.3;
        const [sx, sy] = iso(px, py);
        const tw = 0.5 + 0.5 * Math.sin(t * (1 + rand(i, seed + 11)) + i * 2);
        ctx.globalAlpha = a0 * (0.15 + 0.5 * tw) * dense;
        const z = 0.8 + 0.8 * rand(i, seed + 12);
        ctx.fillRect(sx - z / 2, sy - 8 - rand(i, seed + 13) * 20 - z / 2, z, z);
      }
    }
    ctx.restore();
    return null;
  }

  function drawFlag(ctx, e, { vs, t, color }) {
    if (!e.pos || e.gone != null) return;
    const [x, y] = iso(e.pos[0], e.pos[1]);
    noted.push({ x, y: y - (9 + bobOf({ vs, t, seed: e.seed })), vs, color, t });
  }

  function drawThreads(ctx) {
    const list = noted;
    noted = [];
    if (list.length < 2) return;
    const byColor = new Map();
    for (const n of list) (byColor.get(n.color) || byColor.set(n.color, []).get(n.color)).push(n);
    const a0 = ctx.globalAlpha;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (const [color, ms] of byColor) {
      if (ms.length < 2) continue;
      // a shortest tree over the members (Prim's: a handful of motes), so a group's threads don't become a web
      const inTree = [ms[0]];
      const rest = ms.slice(1);
      const edges = [];
      while (rest.length) {
        let best = null;
        for (const p of inTree) for (const q of rest) {
          const d = Math.hypot(p.x - q.x, p.y - q.y);
          if (!best || d < best.d) best = { p, q, d };
        }
        edges.push(best);
        inTree.push(best.q);
        rest.splice(rest.indexOf(best.q), 1);
      }
      for (const [i, { p, q, d }] of edges.entries()) {
        if (d < 6 || d > 700) continue; // (on top of each other, or across the map: no thread)
        const t = p.t || 0;
        const both = BUSY.has(p.vs) && BUSY.has(q.vs);
        const one = BUSY.has(p.vs) || BUSY.has(q.vs);
        // a slight bow, swaying
        const mx = (p.x + q.x) / 2;
        const my = (p.y + q.y) / 2;
        const nx = -(q.y - p.y) / d;
        const ny = (q.x - p.x) / d;
        const bow = d * (0.12 + 0.04 * Math.sin(t * 0.6 + i));
        const bond = !!opts.bond;
        const kx = bond ? mx : mx + nx * bow; // (a bond: straight)
        const ky = bond ? my : my + ny * bow;
        const fade = Math.min(1, 160 / d); // (long threads fainter)
        ctx.strokeStyle = color;
        if (bond) {
          // a bond: a soft glow along it, and two fine lines (a double bond), brighter where its atoms are excited
          const bf = Math.max(fade, 0.5);
          ctx.globalAlpha = a0 * (both ? 0.16 : 0.09) * bf;
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(q.x, q.y);
          ctx.stroke();
          ctx.globalAlpha = a0 * (both ? 0.75 : one ? 0.55 : 0.38) * bf;
          ctx.lineWidth = 1;
          for (const off of [-1.7, 1.7]) {
            ctx.beginPath();
            ctx.moveTo(p.x + nx * off, p.y + ny * off);
            ctx.lineTo(q.x + nx * off, q.y + ny * off);
            ctx.stroke();
          }
        } else {
          ctx.globalAlpha = a0 * (both ? 0.4 : one ? 0.26 : 0.14) * fade;
          ctx.lineWidth = both ? 1.3 : 1;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.quadraticCurveTo(kx, ky, q.x, q.y);
          ctx.stroke();
        }
        // a bead of light running along a busy thread, from the busier end
        if ((one || bond) && fx.level !== 'off') {
          const u = ((t * 0.35 + i * 0.37) % 1);
          const s = bond ? 0.5 + 0.45 * Math.sin(t * (one ? 2.4 : 0.8) + i * 1.7) : BUSY.has(p.vs) ? u : 1 - u; // (a bond's: its shared electron, shuttling)
          const bx = (1 - s) ** 2 * p.x + 2 * (1 - s) * s * kx + s * s * q.x;
          const by = (1 - s) ** 2 * p.y + 2 * (1 - s) * s * ky + s * s * q.y;
          const g = ctx.createRadialGradient(bx, by, 0, bx, by, 4);
          g.addColorStop(0, 'rgba(255,255,255,0.9)');
          g.addColorStop(0.4, color);
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.globalAlpha = a0 * 0.8 * (bond ? 1 : Math.sin(Math.PI * s)) * (bond ? Math.max(fade, 0.5) : fade);
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(bx, by, 4, 0, TAU);
          ctx.fill();
        }
      }
    }
    ctx.restore();
  }

  return { drawArea, drawFlag, drawThreads };
}
