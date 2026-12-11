// Field guide's rim: the map's edge cut away the way a field guide draws a slab of ground, to show what it stands on.
// The turf's lip; the sheet's strata, each a band of its own colour, their feet wandering, down to a ragged bottom;
// pebbles and cracks in the rock; and the bank of cloud the whole thing sits in. Each theme or sheet gives its own
// strata (its earth: City's sandstone and clay, Park's loam and chalk, Japan's), its turf (Park's by the season) and
// what runs off its edge, cut through: a street's road bed and the pipes under it (City's), the river's mouth, the
// park's avenue. Nothing here knows whose it is.
//
// It's drawn with the backdrop (the world's drawEdges), so kept as one picture while the camera's still. It darkens
// itself with dim() (dim.js), as the theme has set it for the frame.
import { iso, hash2, rgb, clamp } from '../draw.js';
import { dim, darkness } from './dim.js';

const SHADE = '#3a2a20';         // (what the face away from the light is mixed toward, by default: a warm dark)
const CLOUD = '#ffffff';
const CLOUD_SHADE = '#cddfeb';
const SEG = 35.78;               // (a square's side on screen, in pixels: what a pixel along a face is in squares)
const STEPS = 4;                 // (each square's width of a face in this many pieces, for the layers' curves)

const hex = (r, g, b) => '#' + [r, g, b].map((c) => Math.round(clamp(c, 0, 255)).toString(16).padStart(2, '0')).join('');
/** a toward b by k (0–1): colours as '#rrggbb'. */
function mix(a, b, k) {
  const [A, B] = [rgb(a), rgb(b)];
  return hex(...A.map((v, i) => v + (B[i] - v) * k));
}

/** How deep the bottom of layer i of layers is at the map's corner (gx, gy) (whole squares). */
const key = (layers, i, gx, gy) => layers[i].deep + layers[i].wander * (hash2(gx * 7 + i * 101, gy * 13 - i * 59) - 0.5);
const ease = (k) => k * k * (3 - 2 * k);
/** How deep the bottom of layer i of layers is u along face f: eased from one square's corner to the next (-1: the top). */
function depth(layers, f, i, u) {
  if (i < 0) return 0;
  if (!layers[i].wander) return layers[i].deep;
  const u0 = Math.floor(u);
  const a = key(layers, i, ...f.corner(u0));
  return a + (key(layers, i, ...f.corner(u0 + 1)) - a) * ease(u - u0);
}

/**
 * The two faces of the rim you see: on the right, the map's +x side (in shade); on the left, its +y side (in the
 * light). Each is a plane: at(u, z) is the point u along it (in squares) and z down from the top, out(u, z, k) the same
 * k squares out from it; corner(u) is where u is on the map, sq(u) the square there; perp is that square's other
 * coordinate (across the rim).
 */
function faces(right, left) {
  const out = [];
  if (right.length) {
    const b = right[0].x + 1;
    out.push({ us: right.map((t) => t.y), light: 0.78, perp: right[0].x, sq: (u) => [b - 1, u],
      at: (u, z) => iso(b, u, -z), out: (u, z, k) => iso(b + k, u, -z), corner: (u) => [b, u] });
  }
  if (left.length) {
    const b = left[0].y + 1;
    out.push({ us: left.map((t) => t.x), light: 1, perp: left[0].y, sq: (u) => [u, b - 1],
      at: (u, z) => iso(u, b, -z), out: (u, z, k) => iso(u, b + k, -z), corner: (u) => [u, b] });
  }
  return out;
}

/** A ring on a face, centred u along it and z down, r pixels round, into path p (the plane's own circle). */
function ring(p, f, u, z, r) {
  const n = Math.max(10, Math.round(r * 2.2));
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const pt = f.at(u + (Math.cos(a) * r) / SEG, z + Math.sin(a) * r);
    if (i === 0) p.moveTo(...pt);
    else p.lineTo(...pt);
  }
  p.closePath();
}

/**
 * Rings to draw, by colour, walls before bores: add(colour, lined, draw into the path), then draw(ctx, tone) (lined:
 * a line round it in its colour mixed toward shade).
 */
function ringSet(shade = SHADE) {
  const order = new Map();
  return {
    add(c, lined, put) {
      let e = order.get(c);
      if (!e) order.set(c, (e = { p: new Path2D(), lined }));
      put(e.p);
    },
    draw(ctx, tone) {
      ctx.lineWidth = 1;
      for (const [c, { p, lined }] of order) {
        ctx.fillStyle = tone(c);
        ctx.fill(p);
        if (!lined) continue;
        ctx.strokeStyle = tone(mix(c, shade, 0.55));
        ctx.stroke(p);
      }
    },
  };
}

/**
 * A cloud, drawn once and kept (for the light, and the size it's wanted at): three puffs, a blue-grey copy of them a
 * little lower for their shaded undersides. It's stamped all along the rim's foot: cheaper than drawing the puffs
 * every time, which is every frame while the camera moves. [the picture, its scale: its pixels to a cloud's r of 64];
 * or null with no canvas to draw it on (the tests).
 */
const PUFFS = new Map();
function puffSprite(scale) {
  const k = 2 ** Math.ceil(Math.log2(Math.max(0.25, Math.min(scale, 4)))); // (its size: a power of two at or over the view's)
  const id = `${k}|${dim(CLOUD, 0.9)}`;
  let got = PUFFS.get(id);
  if (!got) {
    if (typeof OffscreenCanvas === 'undefined' && typeof document === 'undefined') return null;
    if (PUFFS.size > 12) {
      for (const [b] of PUFFS.values()) b.close?.();
      PUFFS.clear();
    }
    const r = 64 * k;
    const [w, h] = [Math.ceil(r * 3), Math.ceil(r * 1.5)];
    const c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
    const g = c.getContext('2d');
    g.translate(r * 1.45, r * 0.65);
    for (const [fill, dy] of [[dim(CLOUD_SHADE, 0.9), 0.28], [dim(CLOUD, 0.9), 0]]) {
      g.fillStyle = fill;
      for (const [x, y, rx, ry] of [[0, 0, 1, 0.6], [-0.75, 0.18, 0.62, 0.42], [0.8, 0.12, 0.66, 0.44]]) {
        g.beginPath();
        g.ellipse(x * r, (y + ry * dy) * r, rx * r, ry * r, 0, 0, Math.PI * 2);
        g.fill();
      }
    }
    // (as a bitmap: a canvas this small isn't kept on the GPU, and would go up to it again for every cloud)
    PUFFS.set(id, (got = [c.transferToImageBitmap?.() || c, r / 64]));
  }
  return got;
}

/** Cloud round the rim's foot: each [x, y, r] a cloud there, r across; the nearer drawn over the further. */
function cloudBank(ctx, list) {
  const got = puffSprite(ctx.getTransform?.()?.a || 1);
  if (!got) return;
  const [sprite, k] = got;
  list.sort((a, b) => a[1] - b[1]);
  for (const [x, y, r, flip] of list) {
    const s = r / (64 * k);
    if (!flip) ctx.drawImage(sprite, x - 1.45 * r, y - 0.65 * r, sprite.width * s, sprite.height * s);
    else {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(-1, 1);
      ctx.drawImage(sprite, -1.45 * r, -0.65 * r, sprite.width * s, sprite.height * s);
      ctx.restore();
    }
  }
}

/** A pebble's outline on face f, centred u along it and z down, a squares wide and b pixels high, into path p. */
function pebble(p, f, u, z, a, b, seed) {
  for (let i = 0; i < 7; i++) {
    const t = (i / 7) * Math.PI * 2;
    const k = 0.8 + hash2(seed, i) * 0.35;
    const pt = f.at(u + Math.cos(t) * a * k, z + Math.sin(t) * b * k);
    if (i === 0) p.moveTo(...pt);
    else p.lineTo(...pt);
  }
  p.closePath();
}

/**
 * The part of the map on screen (in the canvas's own units, as the context's transform has them), with room round it
 * for what hangs off the rim: [x0, y0, x1, y1].
 */
function viewOf(ctx, pad = 90) {
  const m = ctx.getTransform?.();
  const c = ctx.canvas;
  if (!m || !c || !m.a || !m.d) return null;
  return [(-m.e) / m.a - pad, (-m.f) / m.d - pad, (c.width - m.e) / m.a + pad, (c.height - m.f) / m.d + pad];
}

/** The squares along face f (their u, in order) that show in view v, down to deepest: a run, as a face is a line. */
function shown(f, v, deepest) {
  if (!v) return f.us;
  return f.us.filter((u) => {
    const [a, b] = [f.at(u, 0), f.at(u + 1, deepest)];
    return Math.max(a[0], b[0]) > v[0] && Math.min(a[0], b[0]) < v[2] && Math.min(a[1], b[1]) < v[3] && Math.max(a[1], b[1]) > v[1];
  });
}

/**
 * The map's rim, for the world's drawEdges: right and left are the squares along its +x and +y sides. Each face's
 * layers in strips, a line along the foot of each; pebbles and cracks in the rock; what runs off the edge in section;
 * a light edge down the near corner; then the cloud. Only what's on screen (it's drawn every frame while the camera
 * moves). sheet says whose rim it is:
 *
 * - layers: the strata, top down, each { c (its colour), deep (its foot, pixels below the ground), wander (how far
 *   that wanders, place to place) }: the first is the turf's lip, the second the topsoil, the last the ragged bottom.
 *   No two bands' ranges may meet.
 * - turfEdge: the line along the turf's foot. shade (optional): what the face in shade, and the lines, are mixed toward.
 * - cut(f, u, depth) (optional): what runs off the edge at square u of face f, or null: { beds: [[colour, z0, z1]] (bands
 *   cut through, from z0 down to z1: a road and its bed), off (it runs off the edge, not along it: no stones in the top
 *   of the rock under it), end (the first square of it: under(rings, f, u) is asked what's buried there) }. depth(i, u):
 *   how deep the foot of layer i is u along f.
 * - under(rings, f, u, depth) (optional): what's buried under a cut's end, as rings (ringSet's add, ring() to draw one).
 * - mouth(ctx, f, tone, clouds, us) (optional): anything else on face f, over the rest, us its squares on screen (the
 *   river's mouth, and the falls off it, into clouds).
 */
function drawRim(ctx, right, left, sheet) {
  const { layers, turfEdge } = sheet;
  const shade = sheet.shade || SHADE;
  const last = layers[layers.length - 1];
  const deepest = last.deep + last.wander / 2 + 40; // (with its cloud)
  const clouds = [];
  const view = viewOf(ctx);
  for (const f of faces(right, left)) {
    const us = shown(f, view, deepest);
    if (!us.length) continue;
    const tone = f.light < 1 ? (c) => dim(mix(c, shade, 1 - f.light)) : (c) => dim(c);
    const deep = (i, u) => depth(layers, f, i, u);
    // where each layer's foot is, at each step along the run
    const [ua, n] = [us[0], us.length * STEPS];
    const at = Array.from({ length: n + 1 }, (_, k) => ua + k / STEPS);
    const feet = layers.map((_, i) => at.map((u) => deep(i, u)));
    const line = (p, zs) => zs.forEach((z, k) => (k ? p.lineTo(...f.at(at[k], z)) : p.moveTo(...f.at(at[k], z))));
    for (let i = 0; i < layers.length; i++) {
      const p = new Path2D();
      line(p, i ? feet[i - 1] : at.map(() => 0));
      for (let k = n; k >= 0; k--) p.lineTo(...f.at(at[k], feet[i][k]));
      p.closePath();
      ctx.fillStyle = tone(layers[i].c);
      ctx.fill(p);
    }
    const seams = new Path2D(); // (the foot of each layer of rock)
    for (let i = 2; i < layers.length - 1; i++) line(seams, feet[i]);
    ctx.lineWidth = 1;
    ctx.strokeStyle = tone(mix(layers[Math.min(3, layers.length - 1)].c, shade, 0.35));
    ctx.stroke(seams);
    const turf = new Path2D();
    line(turf, feet[0]);
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = tone(turfEdge);
    ctx.stroke(turf);
    // pebbles in the rock, and a crack or two (none where what runs off the edge is); what runs off it, cut through
    const stones = layers.map(() => new Path2D());
    const cracks = new Path2D();
    const beds = new Map(); // (a path for each colour cut through, in the order they're first met)
    const ends = []; // (where something runs off this face, and is buried under: its first square's u)
    for (const u of us) {
      const cut = sheet.cut?.(f, u, deep) || null;
      const off = !!cut?.off;
      if (cut?.end) ends.push(u);
      for (const [c, z0, z1] of cut?.beds || []) {
        let p = beds.get(c);
        if (!p) beds.set(c, (p = new Path2D()));
        p.moveTo(...f.at(u, z0));
        for (const pt of [f.at(u + 1, z0), f.at(u + 1, z1), f.at(u, z1)]) p.lineTo(...pt);
        p.closePath();
      }
      for (let i = 2; i < layers.length; i++) {
        for (let k = 0; k < 2; k++) {
          const h = hash2(u * 3 + k * 17 + i * 5, f.perp * 5 + k + i);
          if (h < 0.45 || (off && i < 4)) continue;
          const ru = u + 0.15 + hash2(u + k + i, f.perp - k * 3) * 0.7;
          const [top, foot] = [deep(i - 1, ru), i === layers.length - 1 ? layers[i].deep - 20 : deep(i, ru)];
          const b = Math.min(3 + h * 4.5, (foot - top) * 0.3);
          const rz = top + b + 2 + hash2(u - k * 7, f.perp + i * 11) * Math.max(0, foot - top - 2 * b - 4);
          if (h > 0.8) {
            const len = 0.15 + hash2(u, k + i) * 0.25;
            cracks.moveTo(...f.at(ru - len / 2, rz));
            cracks.lineTo(...f.at(ru, rz + 1.5));
            cracks.lineTo(...f.at(ru + len / 2, rz - 0.5));
          } else pebble(stones[i], f, ru, rz, (b * (1.5 + h * 0.8)) / SEG, b, u * 31 + k + i); // (flat stones: wider than they're high)
        }
      }
      // the cloud along it, out from the face, round its ragged foot
      const r = 30 + hash2(u * 7, f.perp) * 22;
      clouds.push([...f.out(u + 0.5, last.deep - 16 + hash2(u, f.perp * 3) * 18, 0.55), r, hash2(f.perp, u) < 0.5]);
    }
    ctx.lineWidth = 1;
    for (let i = 2; i < layers.length; i++) {
      ctx.fillStyle = tone(mix(layers[i].c, '#fff6e0', 0.25));
      ctx.fill(stones[i]);
      ctx.strokeStyle = tone(mix(layers[i].c, shade, 0.4));
      ctx.stroke(stones[i]);
    }
    ctx.strokeStyle = tone(mix(layers[Math.min(3, layers.length - 1)].c, shade, 0.4));
    ctx.stroke(cracks);
    for (const [c, p] of beds) {
      ctx.fillStyle = tone(c);
      ctx.fill(p);
    }
    if (ends.length && sheet.under) {
      const rings = ringSet(shade);
      for (const u of ends) sheet.under(rings, f, u, deep);
      rings.draw(ctx, tone);
    }
    sheet.mouth?.(ctx, f, tone, clouds, us);
  }
  if (right.length && left.length) {
    // the near corner: its edge catching the light, and a big cloud under it
    const [gx, gy] = [right[0].x + 1, left[0].y + 1];
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = `rgba(255,248,230,${0.5 * (1 - darkness() * 0.7)})`;
    ctx.beginPath();
    ctx.moveTo(...iso(gx, gy, -layers[0].deep));
    ctx.lineTo(...iso(gx, gy, -layers[layers.length - 2].deep));
    ctx.stroke();
    clouds.push([...iso(gx + 0.6, gy + 0.6, -(last.deep - 8)), 58]);
  }
  cloudBank(ctx, clouds);
}

export { SEG, mix, faces, ring, ringSet, drawRim };
