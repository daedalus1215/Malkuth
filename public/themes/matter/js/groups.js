// Matter's groups (#171, on the #180 prototype): a group's Area is a nebula, and its members are threaded together.
// - drawArea: the Area a slow cloud of haze in the group's colour, drifting over its block, denser the more of its
//   members are at work and the more it has done today; a few specks twinkle in it; its name faint over it (the sign:
//   clicked, the group's menu, as every sheet's)
// - drawFlag: not a flag — each member, as the world draws it, noted for the frame (where, its state, its group's
//   colour); the world calls it only for a group shown on the map (Options: always, or only a lit one)
// - drawThreads: then, over the motes, the links joining each group's members (a shortest tree, not every pair),
//   each scale's own (LINKS) and as strong at every scale (Dust's and Cells' were faint beside Atoms' bonds),
//   brighter where both ends are at work, something always flowing along them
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

// a point u (0–1) along the quadratic from p to q through (kx, ky)
const along = (p, q, kx, ky, u) => [
  (1 - u) ** 2 * p.x + 2 * (1 - u) * u * kx + u * u * q.x,
  (1 - u) ** 2 * p.y + 2 * (1 - u) * u * ky + u * u * q.y,
];
// where a thing flowing along a link is, 0–1: k of n spaced evenly, at speed, from the busier end (e.from)
const flowAt = (e, k, n, speed) => {
  const u = (e.t * speed + k / n + e.i * 0.37) % 1;
  return e.from > 0 ? u : 1 - u;
};

/** How groupmates are joined, one style a scale (opts.link). Each draws one link e: its ends p and q, length d, its
 * normal (nx, ny), its group's color, both/one (its ends at work), fade, lit (Particles not Off), from (the busier end)
 * and the frame's t; composite 'lighter', set by drawThreads. */
const LINKS = {
  /** Dust: a braided beam — three strands of light twisting round a swaying curve over a soft glow, motes streaming
   * along it from the busier end (quicker, and more of them, at work). */
  thread(ctx, e) {
    const { p, q, d, i, t, nx, ny, fade, a0 } = e;
    const bow = d * (0.12 + 0.04 * Math.sin(t * 0.6 + i));
    const kx = (p.x + q.x) / 2 + nx * bow;
    const ky = (p.y + q.y) / 2 + ny * bow;
    ctx.strokeStyle = e.color;
    ctx.globalAlpha = a0 * (e.both ? 0.16 : 0.09) * fade;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.quadraticCurveTo(kx, ky, q.x, q.y);
    ctx.stroke();
    const n = Math.max(10, Math.min(48, Math.round(d / 7)));
    const twists = Math.max(1, d / 70);
    const strands = e.lit ? 3 : 1;
    ctx.globalAlpha = a0 * (e.both ? 0.62 : e.one ? 0.46 : 0.32) * fade;
    ctx.lineWidth = e.both ? 1.3 : 1;
    for (let k = 0; k < strands; k++) {
      ctx.beginPath();
      for (let j = 0; j <= n; j++) {
        const u = j / n;
        const [x, y] = along(p, q, kx, ky, u);
        const w = e.lit ? 3.2 * Math.sin(Math.PI * u) * Math.sin(u * twists * TAU + (k * TAU) / 3 + t * 1.3) : 0;
        if (j) ctx.lineTo(x + nx * w, y + ny * w); else ctx.moveTo(x + nx * w, y + ny * w);
      }
      ctx.stroke();
    }
    if (!e.lit) return;
    const count = e.both ? 7 : e.one ? 5 : 3;
    const speed = e.one ? 0.32 : 0.09;
    for (let k = 0; k < count; k++) {
      const u = flowAt(e, k, count, speed);
      const [x, y] = along(p, q, kx, ky, u);
      const w = 1.6 * Math.sin(u * 9 + k);
      spark(ctx, x + nx * w, y + ny * w, e.one ? 3 : 2.3, e.color, a0 * 0.9 * Math.sin(Math.PI * u) * fade);
    }
  },

  /** Cells: a membrane bridge — a strand of tissue between the two cells, wide where it leaves each and pinched in the
   * middle, its two membranes wobbling; vesicles carried along it from the busier end. */
  bridge(ctx, e) {
    const { p, q, d, i, t, nx, ny, fade, a0 } = e;
    const bow = d * 0.05 * Math.sin(t * 0.5 + i);
    const kx = (p.x + q.x) / 2 + nx * bow;
    const ky = (p.y + q.y) / 2 + ny * bow;
    const n = Math.max(10, Math.min(40, Math.round(d / 8)));
    const W = e.both ? 6 : 5;
    const left = [];
    const right = [];
    for (let j = 0; j <= n; j++) {
      const u = j / n;
      const [x, y] = along(p, q, kx, ky, u);
      const w = W * (1 - 0.55 * Math.sin(Math.PI * u)) * (1 + (e.lit ? 0.14 * Math.sin(u * 7 + t * 1.6 + i) : 0));
      left.push([x + nx * w, y + ny * w]);
      right.push([x - nx * w, y - ny * w]);
    }
    // the cytoplasm inside, a soft fill
    ctx.fillStyle = e.color;
    ctx.globalAlpha = a0 * (e.both ? 0.2 : e.one ? 0.15 : 0.1) * fade;
    ctx.beginPath();
    left.forEach(([x, y], j) => (j ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    for (let j = right.length - 1; j >= 0; j--) ctx.lineTo(right[j][0], right[j][1]);
    ctx.closePath();
    ctx.fill();
    // its two membranes
    ctx.strokeStyle = e.color;
    ctx.globalAlpha = a0 * (e.both ? 0.72 : e.one ? 0.52 : 0.38) * fade;
    ctx.lineWidth = 1.1;
    for (const side of [left, right]) {
      ctx.beginPath();
      side.forEach(([x, y], j) => (j ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.stroke();
    }
    if (!e.lit) return;
    // vesicles carried along it: little rings of membrane, a bright speck in each
    const count = e.both ? 4 : e.one ? 3 : 2;
    const speed = e.one ? 0.22 : 0.06;
    for (let k = 0; k < count; k++) {
      const u = flowAt(e, k, count, speed);
      const [x, y] = along(p, q, kx, ky, u);
      const w = 1.2 * Math.sin(u * 6 + k * 2);
      const a = a0 * 0.85 * Math.sin(Math.PI * u) * fade;
      ctx.globalAlpha = a;
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.arc(x + nx * w, y + ny * w, 2.1, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,240,250,0.9)';
      ctx.globalAlpha = a * 0.7;
      ctx.fillRect(x + nx * w - 0.6, y + ny * w - 0.6, 1.2, 1.2);
    }
  },

  /** Atoms: a bond — a soft glow along it and two fine straight lines (a double bond), brighter where its atoms are
   * excited, their shared electron shuttling along it. */
  bond(ctx, e) {
    const { p, q, i, t, nx, ny, fade, a0 } = e;
    ctx.strokeStyle = e.color;
    ctx.globalAlpha = a0 * (e.both ? 0.16 : 0.09) * fade;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(q.x, q.y);
    ctx.stroke();
    ctx.globalAlpha = a0 * (e.both ? 0.75 : e.one ? 0.55 : 0.38) * fade;
    ctx.lineWidth = 1;
    for (const off of [-1.7, 1.7]) {
      ctx.beginPath();
      ctx.moveTo(p.x + nx * off, p.y + ny * off);
      ctx.lineTo(q.x + nx * off, q.y + ny * off);
      ctx.stroke();
    }
    if (!e.lit) return;
    const s = 0.5 + 0.45 * Math.sin(t * (e.one ? 2.4 : 0.8) + i * 1.7);
    spark(ctx, p.x + (q.x - p.x) * s, p.y + (q.y - p.y) * s, 4, e.color, a0 * 0.8 * fade);
  },
};

/** A bead of light at (x, y): white at its heart, the group's colour round it. */
function spark(ctx, x, y, r, color, alpha) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, 'rgba(255,255,255,0.9)');
  g.addColorStop(0.4, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

/** Matter's group hooks, reading fx.level (Particles) as they draw. */
/** opts.tissue(ctx, a, { t, hue, dense }): a scale's own drawing of an Area under its haze (Cells: a colony; Atoms: a
 * crystal). opts.link: how groupmates are joined (LINKS): 'thread' (Dust, the default), 'bridge' (Cells) or 'bond'
 * (Atoms). */
export function makeGroups(fx, opts = {}) {
  const link = opts.link || 'thread';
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
        if (d < 6 || d > 700) continue; // (on top of each other, or across the map: no link)
        const e = {
          p, q, d, i, color, a0,
          t: p.t || 0,
          both: BUSY.has(p.vs) && BUSY.has(q.vs),
          one: BUSY.has(p.vs) || BUSY.has(q.vs),
          nx: -(q.y - p.y) / d, // (the unit normal to the link)
          ny: (q.x - p.x) / d,
          fade: Math.max(0.5, Math.min(1, 160 / d)), // (long links fainter, but never lost)
          lit: fx.level !== 'off',
          from: BUSY.has(q.vs) && !BUSY.has(p.vs) ? -1 : 1, // (what flows along it runs from the busier end)
        };
        (LINKS[link] || LINKS.thread)(ctx, e);
      }
    }
    ctx.restore();
  }

  return { drawArea, drawFlag, drawThreads };
}
