// A canvas in node, for the tests that count pixels (test/park-rides.test.js: a drawn ride's colour share, its stages
// reading at 1x, its loop's seam): enough of CanvasRenderingContext2D for what Field guide's drawings call, painted
// into an RGBA buffer. Paths are flattened to polygons and filled by the nonzero rule at each pixel's middle; a stroke
// is its segments as quads with a disc at each point (round caps and joins). No antialiasing, no gradients (a glow's
// gradient paints nothing), only source-over; drawImage copies another of these, nearest pixel. It's for counting,
// not for looking at: what a drawing looks like is checked in a real browser (tools/profile/rides.mjs).

const CSS = new Map();
/** A CSS colour ('#rgb', '#rrggbb', 'rgb()', 'rgba()') as [r, g, b, a 0-1], or null for what it can't paint. */
function parse(c) {
  if (typeof c !== 'string') return null;
  let v = CSS.get(c);
  if (v !== undefined) return v;
  if (c[0] === '#') {
    const h = c.length === 4 ? c.slice(1).split('').map((x) => x + x).join('') : c.slice(1, 7);
    const n = parseInt(h, 16);
    v = [(n >> 16) & 255, (n >> 8) & 255, n & 255, 1];
  } else {
    const m = c.match(/[\d.]+/g);
    v = m ? [Number(m[0]), Number(m[1]), Number(m[2]), m.length > 3 ? Number(m[3]) : 1] : null;
  }
  CSS.set(c, v);
  return v;
}

const disc = (x, y, r, n = 10) => Array.from({ length: n }, (_, i) => [x + r * Math.cos((i / n) * Math.PI * 2), y + r * Math.sin((i / n) * Math.PI * 2)]);

class Raster {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.data = new Uint8ClampedArray(width * height * 4);
    this.ctx = null;
  }
  getContext() { return (this.ctx ||= new Ctx(this)); }
  /** [r, g, b, a] at (x, y). */
  at(x, y) { const i = (y * this.width + x) * 4; return [...this.data.slice(i, i + 4)]; }
}

class Ctx {
  constructor(canvas) {
    this.canvas = canvas;
    this.m = [1, 0, 0, 1, 0, 0];
    this.stack = [];
    this.fillStyle = '#000';
    this.strokeStyle = '#000';
    this.lineWidth = 1;
    this.globalAlpha = 1;
    this.globalCompositeOperation = 'source-over';
    this.lineCap = 'butt';
    this.lineJoin = 'miter';
    this.imageSmoothingEnabled = true;
    this.paths = [];
  }
  // ---------- the transform ----------
  save() { this.stack.push([[...this.m], this.fillStyle, this.strokeStyle, this.lineWidth, this.globalAlpha, this.globalCompositeOperation]); }
  restore() { const s = this.stack.pop(); if (s) [this.m, this.fillStyle, this.strokeStyle, this.lineWidth, this.globalAlpha, this.globalCompositeOperation] = s; }
  setTransform(a, b, c, d, e, f) { this.m = typeof a === 'object' ? [a.a, a.b, a.c, a.d, a.e, a.f] : [a, b, c, d, e, f]; }
  resetTransform() { this.m = [1, 0, 0, 1, 0, 0]; }
  getTransform() { const [a, b, c, d, e, f] = this.m; return { a, b, c, d, e, f }; }
  transform(a, b, c, d, e, f) {
    const [A, B, C, D, E, F] = this.m;
    this.m = [A * a + C * b, B * a + D * b, A * c + C * d, B * c + D * d, A * e + C * f + E, B * e + D * f + F];
  }
  translate(x, y) { this.transform(1, 0, 0, 1, x, y); }
  scale(x, y) { this.transform(x, 0, 0, y, 0, 0); }
  rotate(r) { this.transform(Math.cos(r), Math.sin(r), -Math.sin(r), Math.cos(r), 0, 0); }
  dev(x, y) { const [a, b, c, d, e, f] = this.m; return [a * x + c * y + e, b * x + d * y + f]; }
  get k() { const [a, b, c, d] = this.m; return Math.sqrt(Math.abs(a * d - b * c)); }
  // ---------- paths (kept in device pixels) ----------
  beginPath() { this.paths = []; }
  moveTo(x, y) { this.paths.push({ pts: [this.dev(x, y)], closed: false }); }
  lineTo(x, y) { if (!this.paths.length) this.moveTo(x, y); else this.paths[this.paths.length - 1].pts.push(this.dev(x, y)); }
  closePath() { const p = this.paths[this.paths.length - 1]; if (p) p.closed = true; }
  last() { const p = this.paths[this.paths.length - 1]; return p ? p.pts[p.pts.length - 1] : null; }
  arc(x, y, r, a0 = 0, a1 = Math.PI * 2, ccw = false) { this.ellipse(x, y, r, r, 0, a0, a1, ccw); }
  ellipse(x, y, rx, ry, rot = 0, a0 = 0, a1 = Math.PI * 2, ccw = false) {
    let sweep = a1 - a0;
    if (!ccw && sweep < 0) sweep += Math.PI * 2;
    if (ccw && sweep > 0) sweep -= Math.PI * 2;
    if (Math.abs(a1 - a0) >= Math.PI * 2) sweep = ccw ? -Math.PI * 2 : Math.PI * 2;
    const n = Math.max(8, Math.ceil((Math.abs(sweep) / (Math.PI * 2)) * 24));
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const a = a0 + (sweep * i) / n;
      const ex = rx * Math.cos(a), ey = ry * Math.sin(a);
      pts.push(this.dev(x + ex * Math.cos(rot) - ey * Math.sin(rot), y + ex * Math.sin(rot) + ey * Math.cos(rot)));
    }
    if (this.paths.length && !this.paths[this.paths.length - 1].closed) this.paths[this.paths.length - 1].pts.push(...pts);
    else this.paths.push({ pts, closed: false });
  }
  rect(x, y, w, h) { this.moveTo(x, y); this.lineTo(x + w, y); this.lineTo(x + w, y + h); this.lineTo(x, y + h); this.closePath(); }
  roundRect(x, y, w, h) { this.rect(x, y, w, h); }
  quadraticCurveTo(cx, cy, x, y) {
    const p = this.last() || this.dev(cx, cy);
    const c = this.dev(cx, cy), q = this.dev(x, y);
    for (let i = 1; i <= 8; i++) {
      const t = i / 8, u = 1 - t;
      this.paths[this.paths.length - 1].pts.push([u * u * p[0] + 2 * u * t * c[0] + t * t * q[0], u * u * p[1] + 2 * u * t * c[1] + t * t * q[1]]);
    }
  }
  bezierCurveTo(c1x, c1y, c2x, c2y, x, y) {
    const p = this.last() || this.dev(c1x, c1y);
    const a = this.dev(c1x, c1y), b = this.dev(c2x, c2y), q = this.dev(x, y);
    for (let i = 1; i <= 10; i++) {
      const t = i / 10, u = 1 - t;
      const f = (k) => u * u * u * p[k] + 3 * u * u * t * a[k] + 3 * u * t * t * b[k] + t * t * t * q[k];
      this.paths[this.paths.length - 1].pts.push([f(0), f(1)]);
    }
  }
  arcTo(x1, y1, x2, y2) { this.lineTo(x1, y1); this.lineTo(x2, y2); }
  // ---------- painting ----------
  fill() { this.paint(this.paths.map((p) => p.pts), this.fillStyle); }
  stroke() {
    const hw = (this.lineWidth * this.k) / 2;
    const polys = [];
    for (const { pts, closed } of this.paths) {
      const P = closed ? [...pts, pts[0]] : pts;
      for (let i = 0; i + 1 < P.length; i++) {
        const [p, q] = [P[i], P[i + 1]];
        const dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy);
        if (L < 1e-9) continue;
        const nx = (-dy / L) * hw, ny = (dx / L) * hw;
        polys.push([[p[0] + nx, p[1] + ny], [q[0] + nx, q[1] + ny], [q[0] - nx, q[1] - ny], [p[0] - nx, p[1] - ny]]);
      }
      for (const p of P) polys.push(disc(p[0], p[1], hw));
    }
    this.paint(polys, this.strokeStyle, true);
  }
  fillRect(x, y, w, h) { this.paint([[this.dev(x, y), this.dev(x + w, y), this.dev(x + w, y + h), this.dev(x, y + h)]], this.fillStyle); }
  clearRect() { this.canvas.data.fill(0); }
  /** Fills polys (device points) in colour: each pixel whose middle is inside (nonzero; union, for a stroke's), once. */
  paint(polys, colour, union = false) {
    const c = parse(colour);
    if (!c || this.globalCompositeOperation !== 'source-over') return;
    const { width: W, height: H, data } = this.canvas;
    const a = c[3] * this.globalAlpha;
    if (a <= 0) return;
    let y0 = Infinity, y1 = -Infinity;
    for (const P of polys) for (const p of P) { if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; }
    y0 = Math.max(0, Math.floor(y0)); y1 = Math.min(H - 1, Math.ceil(y1));
    for (let y = y0; y <= y1; y++) {
      const sy = y + 0.5;
      const cov = new Uint8Array(W);
      const each = union ? polys.map((P) => [P]) : [polys];
      for (const group of each) {
        const xs = [];
        for (const P of group) {
          for (let i = 0; i < P.length; i++) {
            const p = P[i], q = P[(i + 1) % P.length];
            if ((p[1] <= sy) === (q[1] <= sy)) continue;
            xs.push([p[0] + ((sy - p[1]) / (q[1] - p[1])) * (q[0] - p[0]), q[1] > p[1] ? 1 : -1]);
          }
        }
        xs.sort((u, v) => u[0] - v[0]);
        let wind = 0;
        for (let i = 0; i < xs.length - 1; i++) {
          wind += xs[i][1];
          if (!wind) continue;
          const xa = Math.max(0, Math.ceil(xs[i][0] - 0.5)), xb = Math.min(W - 1, Math.floor(xs[i + 1][0] - 0.5));
          for (let x = xa; x <= xb; x++) cov[x] = 1;
        }
      }
      for (let x = 0; x < W; x++) {
        if (!cov[x]) continue;
        const i = (y * W + x) * 4;
        const da = data[i + 3] / 255, oa = a + da * (1 - a);
        for (let k = 0; k < 3; k++) data[i + k] = (c[k] * a + data[i + k] * da * (1 - a)) / (oa || 1);
        data[i + 3] = oa * 255;
      }
    }
  }
  drawImage(img, ...a) {
    const src = img?.data ? img : img?.canvas?.data ? img.canvas : null;
    if (!src) return;
    let [sx, sy, sw, sh, dx, dy, dw, dh] = a.length >= 8 ? a : a.length >= 4 ? [0, 0, src.width, src.height, ...a] : [0, 0, src.width, src.height, a[0], a[1], src.width, src.height];
    const [px, py] = this.dev(dx, dy), [qx, qy] = this.dev(dx + dw, dy + dh);
    const { width: W, height: H, data } = this.canvas;
    for (let y = Math.max(0, Math.round(py)); y < Math.min(H, Math.round(qy)); y++) {
      for (let x = Math.max(0, Math.round(px)); x < Math.min(W, Math.round(qx)); x++) {
        const u = Math.floor(sx + ((x + 0.5 - px) / (qx - px)) * sw), v = Math.floor(sy + ((y + 0.5 - py) / (qy - py)) * sh);
        if (u < 0 || v < 0 || u >= src.width || v >= src.height) continue;
        const j = (v * src.width + u) * 4;
        const sa = (src.data[j + 3] / 255) * this.globalAlpha;
        if (!sa) continue;
        const i = (y * W + x) * 4;
        const da = data[i + 3] / 255, oa = sa + da * (1 - sa);
        for (let k = 0; k < 3; k++) data[i + k] = (src.data[j + k] * sa + data[i + k] * da * (1 - sa)) / (oa || 1);
        data[i + 3] = oa * 255;
      }
    }
  }
  getImageData(x, y, w, h) {
    const { width: W, data } = this.canvas;
    const out = new Uint8ClampedArray(w * h * 4);
    for (let j = 0; j < h; j++) out.set(data.subarray(((y + j) * W + x) * 4, ((y + j) * W + x + w) * 4), j * w * 4);
    return { data: out, width: w, height: h };
  }
  createRadialGradient() { return { addColorStop() {} }; }
  createLinearGradient() { return { addColorStop() {} }; }
  setLineDash() {}
  measureText(s) { return { width: String(s).length * 6 }; }
  fillText() {}
  strokeText() {}
  clip() {}
}

export { Raster, parse };
