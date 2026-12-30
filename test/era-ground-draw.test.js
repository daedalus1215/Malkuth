// Drawing smoke and pixel tests for grounds and era sheets (#158): Western's ground threw every frame in
// drawCountryGround (f.fi on fieldAt's result) and nothing caught it in npm test — goldens had blessed blank maps and
// Western's unit tests never drew the ground. These draw Western's ground with real fields and farmyards and check
// pixels, draw Western's parts (ways, scenery, buildings, headquarters, pieces, river, flat people), and run a real
// World.draw() frame headlessly for every City and Asia era sheet with agents, fields and farmyards present.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.XDG_STATE_HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-ground-draw-'));

// A Path2D that records its segments, so a raster context can replay fill(path)/stroke(path).
class RecPath2D {
  constructor() { this.ops = []; }
  moveTo(...a) { this.ops.push(['moveTo', ...a]); }
  lineTo(...a) { this.ops.push(['lineTo', ...a]); }
  closePath() { this.ops.push(['closePath']); }
  rect(...a) { this.ops.push(['rect', ...a]); }
  arc(...a) { this.ops.push(['arc', ...a]); }
  ellipse(...a) { this.ops.push(['ellipse', ...a]); }
  arcTo(...a) { this.ops.push(['arcTo', ...a]); }
  quadraticCurveTo(...a) { this.ops.push(['quadraticCurveTo', ...a]); }
  bezierCurveTo(...a) { this.ops.push(['bezierCurveTo', ...a]); }
}
globalThis.Path2D ??= RecPath2D;
if (!(globalThis.Path2D.prototype.ops)) globalThis.Path2D = RecPath2D;

const kept = new Map();
globalThis.localStorage ??= {
  getItem: (k) => (kept.has(k) ? kept.get(k) : null),
  setItem: (k, v) => kept.set(k, String(v)),
  removeItem: (k) => kept.delete(k),
};
const prevDocument = globalThis.document;

/** A strict 2D context recorder: collects every bad colour, non-finite coordinate or negative radius any draw produces. */
function strictCtx(width = 1600, height = 1100) {
  const errors = [];
  const nonFinite = [];
  const fills = new Set();
  const polys = []; // { x0, y0, x1, y1, fill } of each filled polygon's screen bounds
  let pts = [];
  let paintOps = 0;
  let m = [1, 0, 0, 1, 0, 0];
  const stack = [];
  const badColour = (kind, v) => {
    if (typeof v === 'string') {
      if (!v || /NaN|undefined|\[object/.test(v)) errors.push(`bad ${kind}: ${v}`);
    } else if (!v || typeof v.addColorStop !== 'function') {
      errors.push(`non-colour ${kind}: ${String(v)}`);
    }
  };
  const checkNums = (name, args) => {
    for (let i = 0; i < args.length; i++) {
      if (typeof args[i] === 'number' && !Number.isFinite(args[i])) {
        nonFinite.push(`${name}: non-finite arg ${i}: ${args[i]}`);
        errors.push(`${name}: non-finite arg ${i}: ${args[i]}`);
        return;
      }
    }
  };
  const o = {
    canvas: { width, height },
    errors,
    nonFinite,
    fills,
    polys,
    get paintOps() { return paintOps; },
    globalAlpha: 1, lineWidth: 1, lineCap: 'butt', lineJoin: 'miter', globalCompositeOperation: 'source-over',
    font: '10px sans-serif', textAlign: 'start', textBaseline: 'alphabetic', filter: 'none', imageSmoothingQuality: 'low',
    _fillStyle: '#000000', _strokeStyle: '#000000',
    get fillStyle() { return this._fillStyle; },
    set fillStyle(v) { badColour('fillStyle', v); this._fillStyle = v; },
    get strokeStyle() { return this._strokeStyle; },
    set strokeStyle(v) { badColour('strokeStyle', v); this._strokeStyle = v; },
    save() { stack.push([...m]); },
    restore() { if (stack.length) m = stack.pop(); },
    beginPath() { pts = []; }, closePath() {}, clip() {}, setLineDash() {},
    moveTo(x, y) { checkNums('moveTo', [x, y]); if (Number.isFinite(x) && Number.isFinite(y)) pts.push([m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]); },
    lineTo(x, y) { checkNums('lineTo', [x, y]); if (Number.isFinite(x) && Number.isFinite(y)) pts.push([m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]); },
    setTransform(a, b, c, d, e, f) {
      if (typeof a === 'object' && a) m = [a.a, a.b, a.c, a.d, a.e, a.f];
      else { checkNums('setTransform', [a, b, c, d, e, f]); m = [a, b, c, d, e, f]; }
    },
    resetTransform() { m = [1, 0, 0, 1, 0, 0]; },
    getTransform() { return { a: m[0], b: m[1], c: m[2], d: m[3], e: m[4], f: m[5] }; },
    transform(a, b, c, d, e, f) { checkNums('transform', [a, b, c, d, e, f]); },
    translate(x, y) { checkNums('translate', [x, y]); m[4] += m[0] * x + m[2] * y; m[5] += m[1] * x + m[3] * y; },
    scale(x, y) { checkNums('scale', [x, y]); m[0] *= x; m[1] *= x; m[2] *= y; m[3] *= y; },
    rotate(r) { checkNums('rotate', [r]); },
    arc(x, y, r, ...rest) { checkNums('arc', [x, y, r, ...rest]); if (!(r >= 0)) errors.push(`negative arc radius ${r}`); },
    ellipse(x, y, rx, ry, ...rest) { checkNums('ellipse', [x, y, rx, ry, ...rest]); if (!(rx >= 0 && ry >= 0)) errors.push(`negative ellipse radii ${rx},${ry}`); },
    fill() {
      paintOps++;
      if (typeof this._fillStyle === 'string') fills.add(this._fillStyle);
      if (pts.length) {
        const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
        polys.push({ x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys), fill: this._fillStyle });
      }
    },
    stroke() { paintOps++; },
    fillRect(x, y, w, h) { checkNums('fillRect', [x, y, w, h]); paintOps++; if (typeof this._fillStyle === 'string') fills.add(this._fillStyle); },
    strokeRect(x, y, w, h) { checkNums('strokeRect', [x, y, w, h]); paintOps++; },
    clearRect(x, y, w, h) { checkNums('clearRect', [x, y, w, h]); },
    drawImage(img, ...a) { checkNums('drawImage', a); paintOps++; },
    createLinearGradient() { return { addColorStop() {} }; },
    createRadialGradient() { return { addColorStop() {} }; },
    measureText(s) { return { width: String(s ?? '').length * 6 }; },
    fillText(s, x, y) { checkNums('fillText', [x, y]); paintOps++; },
    strokeText(s, x, y) { checkNums('strokeText', [x, y]); },
    isPointInPath() { return false; },
  };
  return new Proxy(o, {
    get(t, k) {
      if (k in t) { const v = t[k]; return typeof v === 'function' ? v.bind(t) : v; }
      return (...args) => {
        checkNums(String(k), args);
        for (const a of args) if (a && typeof a === 'object' && Array.isArray(a.ops)) checkPathNums(a, errors);
      };
    },
    set(t, k, v) { t[k] = v; return true; },
  });
}
function checkPathNums(p, errors) {
  for (const op of p.ops) for (const v of op.slice(1)) if (typeof v === 'number' && !Number.isFinite(v)) { errors.push(`Path2D ${op[0]} non-finite`); return; }
}

// Scratch canvases (cutout, backdrop caching, stamp) in node: minimal canvases backed by strictCtx.
const scratchCanvases = [];
globalThis.document = {
  createElement(tag) {
    if (tag !== 'canvas') return { style: {}, appendChild() {} };
    const ctx = strictCtx();
    const c = { width: 300, height: 150, style: {}, getContext: () => ctx };
    ctx.canvas = c;
    scratchCanvases.push(c);
    return c;
  },
};
after(() => { globalThis.document = prevDocument; });

// Real module imports (after globals above).
const { setTheme, World, SLOTS, iso } = await import('../public/world.js');
const { THEMES } = await import('../public/themes/index.js');
const { WESTERN, ROMAN, SHEET: CITY_SHEET } = await import('../public/themes/city.js');
const { drawGround: westernGround } = await import('../public/themes/city/western/ground.js');
const { paletteOf, materialsOf: westMaterials } = await import('../public/themes/city/western/palette.js');
const { setMaterials } = await import('../public/fieldguide/japan.js');
const { setDarkness, dim } = await import('../public/fieldguide/dim.js');
const { fieldAt } = await import('../public/themes/city/js/country.js');
const { landOf, noLand, builtAt } = await import('../public/townflow/country.js');
const { wetAt } = await import('../public/themes/city/js/river.js');
const { Raster } = await import('./raster.js');
const { hash2, faceCols } = await import('../public/draw.js');
const { artOf: westArtOf } = await import('../public/themes/city/western/build.js');
const { eraRiver: westEraRiver } = await import('../public/themes/city/western/river.js');
const { drawMineOffice: drawMineOfficeArt } = await import('../public/themes/city/western/headquarters.js');
const { WORKS: WEST_WORKS, YARDS: WEST_YARDS, drawYard: drawWestYard } = await import('../public/themes/city/western/yards.js');
const { setPeople: setWestPeople } = await import('../public/themes/city/western/people.js');
const { eraRoster: westEraRoster } = await import('../public/themes/city/western/traffic.js');
const { drawStorefront: westStorefront } = await import('../public/themes/city/western/building.js');
const bridgesMod = await import('../public/themes/city/js/bridges.js');
const { eraRoster: romanEraRoster } = await import('../public/themes/city/roman/traffic.js');
const { setPeople: setRomanPeople } = await import('../public/themes/city/roman/people.js');
const { ALONG_X, SIGN } = await import('../public/townflow/traffic.js');

const H = 3.6e6;
const hexRgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };

/** Wraps a raster.js context so fill(path)/stroke(path) replay our RecPath2D paths, and records any bad input. */
function rasterCtx(canvas) {
  const r = canvas.getContext();
  const errors = [];
  let m = [1, 0, 0, 1, 0, 0];
  const stack = [];
  const replay = (p, how) => {
    if (!p || !Array.isArray(p.ops)) { r[how](); return; }
    r.save();
    r.beginPath();
    for (const [op, ...a] of p.ops) { if (typeof r[op] === 'function') r[op](...a); }
    r[how]();
    r.restore();
  };
  const checkNums = (name, args) => {
    for (const v of args) if (typeof v === 'number' && !Number.isFinite(v)) { errors.push(`${name} non-finite ${v}`); return; }
  };
  return new Proxy(r, {
    get(t, k) {
      if (k === 'errors') return errors;
      if (k === 'fill') return (p) => replay(p, 'fill');
      if (k === 'stroke') return (p) => replay(p, 'stroke');
      if (k === 'strokeRect') return (x, y, w, h) => { t.beginPath(); t.rect(x, y, w, h); t.stroke(); };
      if (k === 'getTransform') return () => ({ a: m[0], b: m[1], c: m[2], d: m[3], e: m[4], f: m[5] });
      if (k === 'save') return () => { stack.push([...m]); t.save(); };
      if (k === 'restore') return () => { if (stack.length) m = stack.pop(); t.restore(); };
      if (k === 'setTransform') return (a, b, c, d, e, f) => { m = typeof a === 'object' ? [a.a, a.b, a.c, a.d, a.e, a.f] : [a, b, c, d, e, f]; t.setTransform(a, b, c, d, e, f); };
      const v = t[k];
      if (typeof v !== 'function') return v;
      return (...args) => {
        if (k === 'moveTo' || k === 'lineTo' || k === 'rect' || k === 'fillRect' || k === 'clearRect' || k === 'arc' || k === 'ellipse' || k === 'quadraticCurveTo' || k === 'bezierCurveTo') checkNums(k, args);
        return v.apply(t, args);
      };
    },
    set(t, k, v) {
      if (k === 'fillStyle' || k === 'strokeStyle') {
        if (typeof v !== 'string' || /NaN|undefined/.test(v)) errors.push(`bad ${k}: ${String(v)}`);
      }
      t[k] = v;
      return true;
    },
  });
}

/** Lays land with downtown plots and some suburbs, and returns bounds + tiles for a big town-and-country window. */
function landWindow() {
  const plots = new Map([['/w/alpha', { ox: 8, oy: -4 }], ['/w/beta', { ox: -16, oy: 8 }], ['/w/gamma', { ox: 20, oy: 8 }]]);
  landOf({ plots, slots: SLOTS, allTime: { '/w/alpha': 16 * H, '/w/beta': 12 * H, '/w/gamma': 8 * H }, cell: 12 });
  // Find a 60x60-square window with built-up town/suburb squares, all six crops, both tones and at least two farmyards.
  for (let ci0 = -7; ci0 <= 2; ci0++) for (let cj0 = -7; cj0 <= 2; cj0++) {
    const minX = ci0 * 12 - 4, minY = cj0 * 12 - 4;
    const b = { minX, maxX: minX + 47, minY, maxY: minY + 47 }; // 48x48 squares: 4x4 cells of town/country
    const crops = new Set(), tones = new Set(), alongs = new Set();
    let yards = 0, builtSquares = 0, lanes = 0, farmyardSquares = 0;
    for (let x = minX; x <= b.maxX; x++) for (let y = minY; y <= b.maxY; y++) {
      if (builtAt(x, y) != null) builtSquares++;
      const f = fieldAt(x, y);
      if (f) {
        if (f.yard || f.crop == null) farmyardSquares++;
        else { crops.add(f.crop); tones.add(f.tone); alongs.add(f.along); }
      }
    }
    if (builtSquares > 24 && crops.size === 6 && tones.size === 2 && alongs.size === 2 && farmyardSquares >= 16) {
      const tiles = [];
      for (let x = b.minX; x <= b.maxX; x++) for (let y = b.minY; y <= b.maxY; y++) {
        let type = 'grass';
        for (const p of plots.values()) if (x >= p.ox && x < p.ox + 10 && y >= p.oy && y < p.oy + 10) type = 'yard';
        if (x >= -2 && x <= 2 && y >= -2 && y <= 2) type = 'plaza';
        tiles.push({ x, y, type, color: type === 'yard' ? '#d3d0c7' : type === 'plaza' ? '#e2d5b6' : '#86c34b' });
      }
      return { bounds: b, tiles, stats: { builtSquares, crops: [...crops], tones: [...tones], alongs: [...alongs], farmyardSquares } };
    }
  }
  throw new Error('no 48x48 window with town, all six crops, both tones and farmyards found');
}

test('western ground: fields and farmyards present, every tile paints, all palettes and night draw without throwing', () => {
  setDarkness(0);
  const { bounds: b, tiles, stats } = landWindow();
  assert.equal(stats.crops.length, 6, 'all six crops are in the window');
  assert.ok(stats.farmyardSquares >= 32, `farmyards in the window (${stats.farmyardSquares} squares)`);

  const idx = { wheat: 0, barley: 1, rape: 0, meadow: 2, plough: 3, pasture: 4 };
  for (const id of ['A', 'B', 'C']) {
    const pal = paletteOf(id);
    for (const dark of [0, 1]) {
      setDarkness(dark);
      setMaterials(westMaterials(pal));
      const ctx = strictCtx();
      const r = westernGround(ctx, tiles, b, pal);
      assert.equal(r, true, 'drawGround returns true so the world lays no fallback tiles over it');
      assert.deepEqual(ctx.errors, [], `palette ${id}, dark ${dark}: no bad colours or coordinates`);
    }
  }
  setDarkness(0);
  setMaterials(westMaterials(paletteOf('A')));

  // Pixel check at day (dim is identity): no unpainted pixels anywhere in the window, field pixels match crop and tone,
  // and farmyards are painted in yard dirt rather than field colours.
  const pal = paletteOf('A');
  const pts = [];
  let minSX = Infinity, maxSX = -Infinity, minSY = Infinity, maxSY = -Infinity;
  for (const [cx, cy] of [[b.minX, b.minY], [b.maxX + 1, b.minY], [b.maxX + 1, b.maxY + 1], [b.minX, b.maxY + 1]]) {
    const [sx, sy] = iso(cx, cy);
    minSX = Math.min(minSX, sx); maxSX = Math.max(maxSX, sx);
    minSY = Math.min(minSY, sy); maxSY = Math.max(maxSY, sy);
  }
  const tx = 40 - minSX, ty = 40 - minSY;
  const canvas = new Raster(Math.ceil(maxSX - minSX + 80), Math.ceil(maxSY - minSY + 80));
  const g = rasterCtx(canvas);
  g.fillStyle = '#ff00ff';
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.translate(tx, ty);
  assert.equal(westernGround(g, tiles, b, pal), true);
  assert.deepEqual(g.errors, []);

  const at = (gx, gy) => { const [sx, sy] = iso(gx, gy); return canvas.at(Math.round(sx + tx), Math.round(sy + ty)); };
  let unpainted = 0;
  for (let y = b.minY; y <= b.maxY; y++) for (let x = b.minX; x <= b.maxX; x++) {
    for (const dx of [0.1, 0.5, 0.9]) for (const dy of [0.1, 0.5, 0.9]) {
      const c = at(x + dx, y + dy);
      if (c[0] === 255 && c[1] === 0 && c[2] === 255) unpainted++;
    }
  }
  assert.equal(unpainted, 0, 'not a single unpainted spot (sky showing through) anywhere in town or country');

  const seenCropTone = new Set();
  let fieldsChecked = 0, yardsChecked = 0;
  const yardCols = new Set(pal.ground.yard.map((h) => hexRgb(h).join(',')));
  for (const t of tiles) {
    const f = fieldAt(t.x, t.y);
    if (!f) continue;
    const c = at(t.x + 0.5, t.y + 0.5);
    const key = [c[0], c[1], c[2]].join(',');
    if (f.yard || f.crop == null) {
      assert.ok(yardCols.has(key), `farmyard at (${t.x},${t.y}) painted in yard dirt, got #${c.slice(0, 3).map((v) => v.toString(16).padStart(2, '0')).join('')}`);
      yardsChecked++;
    } else {
      const pair = pal.ground.field[idx[f.crop]];
      assert.ok(pair, `G.field pair for ${f.crop}`);
      const want = hexRgb(pair[f.tone]).join(',');
      assert.equal(key, want, `${f.crop} tone ${f.tone} at (${t.x},${t.y}) takes its own pair's tone shade`);
      seenCropTone.add(`${f.crop}:${f.tone}`);
      fieldsChecked++;
    }
  }
  assert.ok(fieldsChecked > 500, `fields painted and checked (${fieldsChecked})`);
  assert.ok(yardsChecked >= 32, `farmyards painted and checked (${yardsChecked})`);
  assert.equal(seenCropTone.size >= 11, true, `both tones seen across crops (${seenCropTone.size} crop:tone pairs)`);
  noLand();
  setDarkness(0);
});

test('western ground via the worn sheet hook (features.ways.drawGround) draws fields and farmyards without throwing', () => {
  const { bounds: b, tiles } = landWindow();
  setDarkness(0);
  const ctx = strictCtx();
  assert.equal(WESTERN.features.ways.drawGround(ctx, tiles, b), true);
  assert.deepEqual(ctx.errors, []);
  noLand();
});

test('western ways, scenery, buildings, headquarters, Build pieces and river bridges/boats all draw real marks', async (t) => {
  const { bounds: b, tiles } = landWindow();
  const F = WESTERN.features;
  const drawChecked = (label, fn) => {
    for (const dark of [0, 1]) {
      setDarkness(dark);
      setMaterials(westMaterials(paletteOf('A')));
      const ctx = strictCtx();
      fn(ctx);
      assert.deepEqual(ctx.errors, [], `${label} (dark ${dark}): ${ctx.errors.slice(0, 3).join('; ')}`);
      assert.ok(ctx.paintOps > 0, `${label} (dark ${dark}) painted something (did not silently skip)`);
    }
  };

  // Every decor type the land produces draws real marks (houses across the suburbs, farms, beasts and trees included).
  const byType = new Map();
  for (let x = -90; x <= 100; x++) for (let y = -90; y <= 100; y++) {
    if (byType.has('house') && byType.size >= 8) break;
    const d = F.ways.decorAt(x, y, true);
    for (const one of [].concat(d || [])) {
      const item = { ...one, gx: x + (one.dx ?? 0.5), gy: y + (one.dy ?? 0.5) };
      if (!byType.has(item.type)) byType.set(item.type, item);
    }
  }
  for (const needed of ['house', 'tree', 'farm']) assert.ok(byType.has(needed), `decor type ${needed} present on the test land`);
  for (const [type, item] of byType) drawChecked(`drawDecor ${type}`, (ctx) => F.ways.drawDecor(ctx, item, 2));

  // Lamps from layout.js's shape ({ gx, gy }) — the signature World.draw uses.
  drawChecked('drawLamp', (ctx) => { for (const l of [{ gx: -1.75, gy: -1.75 }, { gx: 2.75, gy: 1.25 }]) F.ways.drawLamp(ctx, l, 3); });

  // Lot scenery (cottonwoods, landmarks, yard pieces, hitching rails) and every works and zone yard piece.
  const p = { key: '/w/alpha', ox: 8, oy: -4, roof: '#a44836', ents: [] };
  const scenery = F.headquarters.plotScenery(p, { allTimeMs: 200 * H });
  assert.ok(scenery.length >= 5, 'lot has scenery pieces');
  for (const [i, s] of scenery.entries()) drawChecked(`plotScenery[${i}] ${s.kind}`, (ctx) => { s.draw(ctx, 2); });

  const WORKS = WEST_WORKS, YARDS = WEST_YARDS;
  for (const kind of WORKS) drawChecked(`works ${kind}`, (ctx) => drawWestYard(ctx, 10, 10, kind, 2, 3));
  for (const list of Object.values(YARDS)) for (const kind of list) drawChecked(`yard ${kind}`, (ctx) => drawWestYard(ctx, 10, 10, kind, 2, 3));

  // Storefronts: every kind, crown and tier (tokens spanning the curve to 2M), states busy, blocked, asleep, at day and night.
  const { drawStorefront, drawChurch } = await import('../public/themes/city/western/building.js');
  for (const kind of WESTERN.kindsOf.filter((k) => k !== 'church')) {
    for (const crown of WESTERN.crownsOf) {
      drawChecked(`storefront ${kind}/${crown}`, (ctx) => {
        for (const [i, tokens] of [0, 40e3, 100e3, 220e3, 400e3, 900e3, 2e6].entries()) {
          drawStorefront(ctx, 6 + (i % 3) * 2, 6 + Math.floor(i / 3) * 2, {
            tokens, kind, crown, vs: ['tool', 'blocked', 'idle', 'asleep'][i % 4], t: 3, band: '#c99a2a', harness: 'claude', seed: i + 1,
          });
        }
      });
    }
  }
  drawChecked('churches', (ctx) => { for (const tokens of [0, 30e3, 70e3, 160e3]) drawChurch(ctx, 6, 6, { tokens, t: 1, band: '#a44836', seed: 2 }); });

  // drawStation and drawAgent through the sheet's building hooks (stations with an agent and model band).
  const B = F.building;
  for (const vs of ['tool', 'thinking', 'blocked', 'error', 'idle', 'asleep', 'rested']) {
    drawChecked(`drawStation ${vs}`, (ctx) => {
      for (const [i, tokens] of [20e3, 180e3, 800e3, 2e6].entries()) {
        const e = { id: `claude:t${i}`, gx: 12 + i * 3, gy: 12 + i, station: i, plotKey: '/w/alpha', seed: i + 2, a: { id: `claude:t${i}`, harness: 'claude', state: vs, vs, tokensUsed: tokens, model: 'claude' } };
        const hit = B.drawStation(ctx, e, { vs, t: 2, band: '#a44836' });
        assert.ok(hit && Number.isFinite(hit.y0) && hit.y1 > hit.y0, 'station returns a valid hit box');
      }
    });
  }
  drawChecked('drawAgent walking and minion ponies', (ctx) => {
    for (const vs of ['tool', 'blocked', 'idle']) {
      B.drawAgent(ctx, 30, 30, { agent: { id: 'a1', key: 'k1', harness: 'claude', state: vs, vs, tokensUsed: 120e3 }, vs, t: 1, band: '#c99a2a' });
      B.drawAgent(ctx, 34, 32, { minion: true, band: '#2f5f8a', t: 1, scale: 0.5 });
    }
  });

  // Headquarters: courthouses (crowned and not) and the mine office.
  const HQ = F.headquarters;
  drawChecked('courthouses', (ctx) => {
    for (const [i, key] of ['/w/alpha', '/w/beta', '/w/gamma', '/w/delta'].entries()) {
      HQ.drawBuilding(ctx, { key, ox: i * 14, oy: 0, roof: ['#a44836', '#2f6a4a', '#2f5f8a', '#c99a2a'][i] }, { t: 2, lot: { allTimeMs: i % 2 ? 150 * H : 0 } });
    }
  });
  drawChecked('mine office', (ctx) => drawMineOfficeArt(ctx, { key: '/w/ind', ox: 0, oy: 0, roof: '#a44836' }, { t: 2, crowned: true }));

  // Every Build piece Western offers in its kinds table (14 drawn pieces: HIDDEN supply/railway are kept, not drawn).
  drawChecked('Build pieces artOf', (ctx) => {
    const art = westArtOf();
    for (const [own, K] of Object.entries(WESTERN.kinds)) {
      const hit = art(ctx, `city.western:${own}`, [14, 14], 2, { id: own, n: K.size || 1, side: 1, floor: true });
      assert.ok(hit && Number.isFinite(hit.x0), `hit box for ${own}`);
    }
    for (const part of [1, 2, 3]) art(ctx, 'city.western:timberbridge', [14, 14], 2, { id: 'fb', n: 1, side: 0, part });
  });

  // River bridges and boats through bridges.js's real drawLow and bridgeItems pipeline (eraRiver style keys!).
  const { seeBridges, drawLow, bridgeItems, useBridges } = await import('../public/themes/city/js/bridges.js');
  t.after(() => useBridges(null));
  const { riverIn } = await import('../public/themes/city/js/river.js');
  assert.ok(riverIn(b), 'river runs through the test bounds');
  seeBridges({ bounds: b, W: 4000, H: 4000, screenToWorld: (sx, sy) => [(sx - 2000) / 0.3 + iso(-20, 0)[0], (sy - 2000) / 0.3 + iso(-20, 0)[1]] });
  useBridges(westEraRiver());
  for (let round = 0; round < 3; round++) {
    setDarkness(round === 2 ? 1 : 0);
    setMaterials(westMaterials(paletteOf('A')));
    const ctx = strictCtx(4000, 4000);
    ctx.canvas.width = 4000; ctx.canvas.height = 4000;
    drawLow(ctx, 5 + round * 4, true);
    for (const it of bridgeItems()) it.draw(ctx, 5);
    assert.deepEqual(ctx.errors, [], `bridges and boats round ${round}: ${ctx.errors.slice(0, 3).join('; ')}`);
    assert.ok(ctx.paintOps > 20, 'bridge decks, rails and boats drew');
  }

  // People: flat ('drawn') figures for riders, buckboards, mules, walkers and responders in both police settings.
  t.after(() => setWestPeople('unlined', 'unit'));
  const roster = westEraRoster({ car: { quiet: 4, perBusy: 1, most: 10, paints: ['#fff'] }, walker: {}, lorry: {}, bus: {}, call: {} });
  for (const police of ['unit', 'pair']) {
    for (const dark of [0, 1]) {
      setDarkness(dark);
      setWestPeople('drawn', police);
      const ctx = strictCtx();
      for (let seed = 1; seed <= 120; seed++) {
        roster.car.draw(ctx, { x: 6 + (seed % 7), y: 8 + (seed % 5), dir: ['E', 'S', 'W', 'N'][seed % 4], seed, n: seed });
      }
      roster.walker.draw(ctx, { dir: 'E', seed: 5, k: 1 }, 6, 6);
      roster.bus.draw(ctx, { x: 6, y: 6, dir: 'E', seed: 3, kerb: 1, pull: 0.5, served: false, pause: 0 }, 1);
      roster.lorry.draw(ctx, { x: 6, y: 6, dir: 'S', seed: 4 }, 1);
      for (const kind of ['fire', 'police']) {
        for (const served of [false, true]) roster.call.draw(ctx, { x: 6, y: 6, dir: 'E', seed: 7, kind, kerb: 1.5, served, on: true, id: 'c1' }, 2);
      }
      assert.deepEqual(ctx.errors, [], `drawn traffic police=${police} dark=${dark}`);
      assert.ok(ctx.paintOps > 100, 'people, riders and wagons drew');
    }
  }
  setWestPeople('unlined', 'unit');
  setDarkness(0);
  noLand();
});

test('western eraRiver plugs into bridges.js deck/far/near/boats keys with timber decks, and lanterns use state colours', async (t) => {
  const { bounds: b } = landWindow();
  t.after(() => { noLand(); setDarkness(0); });
  setDarkness(0);
  setMaterials(westMaterials(paletteOf('A')));

  const style = westEraRiver();
  for (const k of ['deck', 'far', 'near', 'boats', 'glints']) assert.equal(typeof style[k], 'function', `eraRiver.${k} is a function`);

  // Western's bridge deck is timber boardwalk, not City's asphalt (#4c5059).
  const deckCtx = strictCtx();
  style.deck(deckCtx, { xa: 0, xb: 2, y0: 0, y1: 2 });
  assert.ok(deckCtx.fills.has('#a8875e'), 'timber boardwalk road on the bridge deck');
  assert.ok(!deckCtx.fills.has('#4c5059'), 'no City asphalt road on the bridge deck');

  // With useBridges(style), bridges.js actually calls its deck/far/near/boats hooks. One shared camera view: ctx's
  // transform and screenToWorld map the same way (drawLow filters decks by viewOf(ctx), bridgeItems by seeBridges' VIEW).
  const crossingsMod = await import('../public/townflow/river.js');
  const crs = crossingsMod.crossingsIn(b);
  assert.ok(crs.length > 0, 'river crossings in bounds');
  const cr = crs[Math.floor(crs.length / 2)];
  const [cx, cy] = iso(cr.x + 1, cr.y + 1);
  const calls = { deck: 0, far: 0, near: 0, boats: 0 };
  bridgesMod.useBridges({
    ...style,
    deck: (ctx, B) => { calls.deck++; return style.deck(ctx, B); },
    far: (ctx, B) => { calls.far++; return style.far(ctx, B); },
    near: (ctx, B) => { calls.near++; return style.near(ctx, B); },
    boats: (...a) => { calls.boats++; return style.boats(...a); },
  });
  t.after(() => bridgesMod.useBridges(null));
  bridgesMod.seeBridges({ bounds: b, W: 4000, H: 4000, screenToWorld: (sx, sy) => [sx - 2000 + cx, sy - 2000 + cy] });
  const ctx = strictCtx(4000, 4000);
  ctx.canvas.width = 4000; ctx.canvas.height = 4000;
  ctx.setTransform(1, 0, 0, 1, 2000 - cx, 2000 - cy);
  bridgesMod.drawLow(ctx, 5, true);
  const items = bridgesMod.bridgeItems();
  assert.ok(items.length >= 4, 'river bridges in view');
  for (const it of items) it.draw(ctx, 5);
  assert.ok(calls.deck > 0 && calls.far > 0 && calls.near > 0, `deck/far/near hooks all called (${JSON.stringify(calls)})`);
  assert.ok(calls.boats > 0, 'boats hook called');

  // Porch lantern flames carry STATE[vs].color (not a beige fallback).
  for (const [vs, rgbPrefix] of [['blocked', 'rgba(255,138,61,'], ['thinking', 'rgba(184,146,255,'], ['error', 'rgba(255,95,109,']]) {
    const c2 = strictCtx();
    westStorefront(c2, 10, 10, { tokens: 150e3, kind: 'raw', crown: 'plain', vs, t: 0.1, band: '#c99a2a', harness: 'claude', seed: 5 });
    assert.ok([...c2.fills].some((f) => f.startsWith(rgbPrefix)), `${vs} porch lantern flame in its state colour ${rgbPrefix} (fills: ${[...c2.fills].filter((f) => f.startsWith('rgba(')).join(' ')})`);
  }
});

test('roman litter (lectica) draws its chair between its two bearers at grid coordinates, with no NaN paths', (t) => {
  t.after(() => { setRomanPeople('unlined', 'unit'); setDarkness(0); });
  setRomanPeople('drawn', 'unit'); // flat bearer figures so all parts draw deterministically
  const roster = romanEraRoster({ car: { quiet: 4, perBusy: 1, most: 10, speed: 0.55 }, walker: {}, lorry: {}, bus: {}, call: {} });
  const seeds = [];
  for (let seed = 0; seed < 400 && seeds.length < 16; seed++) {
    const k = hash2(seed, 11);
    if (k > 0.68 && k <= 0.82) seeds.push(seed); // drawWalker's litter branch (mule is > 0.82)
  }
  assert.ok(seeds.length >= 12, `litter seeds found (${seeds.length})`);
  for (const dark of [0, 1]) {
    setDarkness(dark);
    const bodyCol = faceCols(dim('#8a5a34')).top; // the litter chair's top face fill as box() fills it now
    for (const dir of ['E', 'S', 'W', 'N']) {
      for (const seed of seeds.slice(0, 4)) {
        const ctx = strictCtx();
        const c = { x: 12.5, y: 20.5, dir, seed, n: seed };
        roster.car.draw(ctx, c);
        assert.deepEqual(ctx.nonFinite, [], `litter ${dir} seed ${seed} dark ${dark}: no non-finite coordinates`);
        assert.deepEqual(ctx.errors.filter((e) => !ctx.nonFinite.length), [], 'no bad colours');
        // The chair's top face sits at z = 8 + 5 = 13 above its grid middle (c.x, c.y), about 19px wide on screen —
        // not at iso(screenX, screenY) kilometres away and not 16 squares wide (#161's screen-into-grid box bug).
        const top = ctx.polys.find((p) => p.fill === bodyCol);
        assert.ok(top, `chair body drawn (top colour ${bodyCol}) for ${dir} seed ${seed} dark ${dark}`);
        const [ex, ey] = iso(c.x, c.y, 13);
        const [cx, cy] = [(top.x0 + top.x1) / 2, (top.y0 + top.y1) / 2];
        assert.ok(Math.hypot(cx - ex, cy - ey) < 2, `chair centred on its grid spot (${cx.toFixed(1)},${cy.toFixed(1)} vs ${ex.toFixed(1)},${ey.toFixed(1)})`);
        assert.ok(top.x1 - top.x0 > 12 && top.x1 - top.x0 < 32, `chair is building-scale (~19px wide), got ${(top.x1 - top.x0).toFixed(1)}px`);
        assert.ok(ctx.paintOps > 15, 'two bearers plus poles and chair drew');
      }
    }
  }
});

test('roman vigiles draw their hand siphon pump at grid coordinates beside them, with no NaN paths', (t) => {
  t.after(() => { setRomanPeople('unlined', 'unit'); setDarkness(0); });
  setRomanPeople('drawn', 'unit'); // flat figures so all parts draw deterministically
  const roster = romanEraRoster({ car: { quiet: 4, perBusy: 1, most: 10, speed: 0.55 }, walker: {}, lorry: {}, bus: {}, call: {} });
  for (const dark of [0, 1]) {
    setDarkness(dark);
    const bodyCol = faceCols(dim('#8a5a3a')).top; // the pump body's top face fill as box() fills it
    for (const dir of ['E', 'S', 'W', 'N']) {
      const ctx = strictCtx();
      const kerb = 1, c = { id: 'fire-1', x: 12.5, y: 20.5, dir, seed: 7, kind: 'fire', kerb, served: false, on: true };
      const hit = roster.call.draw(ctx, c, 0);
      assert.ok(hit?.id === 'fire-1', 'the responder reports its bounds');
      assert.deepEqual(ctx.nonFinite, [], `pump ${dir} dark ${dark}: no non-finite coordinates`);
      assert.deepEqual(ctx.errors.filter((e) => !ctx.nonFinite.length), [], 'no bad colours');
      // The pump body's top face sits at z = 0 + 5 above its grid spot at(0.25, 0.18) — not at iso(screenX, screenY)
      // kilometres away and not 16 squares wide (#164's screen-into-grid box bug).
      const pump = ctx.polys.find((p) => p.fill === bodyCol);
      assert.ok(pump, `pump body drawn (top colour ${bodyCol}) for ${dir} dark ${dark}`);
      const along = ALONG_X[dir], s = SIGN[dir];
      const [gx, gy] = along ? [c.x + s * 0.25, c.y + 0.18 * kerb] : [c.x + 0.18 * kerb, c.y + s * 0.25];
      const [ex, ey] = iso(gx, gy, 5);
      const [px, py] = [(pump.x0 + pump.x1) / 2, (pump.y0 + pump.y1) / 2];
      assert.ok(Math.hypot(px - ex, py - ey) < 2, `pump centred on its grid spot (${px.toFixed(1)},${py.toFixed(1)} vs ${ex.toFixed(1)},${ey.toFixed(1)})`);
      assert.ok(pump.x1 - pump.x0 > 10 && pump.x1 - pump.x0 < 26, `pump is building-scale (~17px wide), got ${(pump.x1 - pump.x0).toFixed(1)}px`);
      assert.ok(ctx.paintOps > 10, 'four vigiles plus pump and hook drew');
    }
  }
});

test('western bucket brigade draws its hose cart at grid coordinates beside them, with no NaN paths', (t) => {
  t.after(() => { setWestPeople('unlined', 'unit'); setDarkness(0); });
  setWestPeople('drawn', 'unit'); // flat figures so all parts draw deterministically
  const roster = westEraRoster({ car: { quiet: 4, perBusy: 1, most: 10, speed: 0.55 }, walker: {}, lorry: {}, bus: {}, call: {} });
  for (const dark of [0, 1]) {
    setDarkness(dark);
    const bodyCol = faceCols(dim('#8a5a3a')).top; // the cart body's top face fill as box() fills it
    for (const dir of ['E', 'S', 'W', 'N']) {
      const ctx = strictCtx();
      const kerb = 1, c = { id: 'fire-1', x: 12.5, y: 20.5, dir, seed: 7, kind: 'fire', kerb, served: false, on: true };
      const hit = roster.call.draw(ctx, c, 0);
      assert.ok(hit?.id === 'fire-1', 'the responder reports its bounds');
      assert.deepEqual(ctx.nonFinite, [], `hose cart ${dir} dark ${dark}: no non-finite coordinates`);
      assert.deepEqual(ctx.errors.filter((e) => !ctx.nonFinite.length), [], 'no bad colours');
      // The cart body's top face sits at z = 0 + 5 above its grid spot at(0.22, 0.18) — not at iso(screenX, screenY)
      // kilometres away and not 14 squares wide (#164's screen-into-grid box bug, Western's copy).
      const cart = ctx.polys.find((p) => p.fill === bodyCol);
      assert.ok(cart, `hose cart drawn (top colour ${bodyCol}) for ${dir} dark ${dark}`);
      const along = ALONG_X[dir], s = SIGN[dir];
      const [gx, gy] = along ? [c.x + s * 0.22, c.y + 0.18 * kerb] : [c.x + 0.18 * kerb, c.y + s * 0.22];
      const [ex, ey] = iso(gx, gy, 5);
      const [px, py] = [(cart.x0 + cart.x1) / 2, (cart.y0 + cart.y1) / 2];
      assert.ok(Math.hypot(px - ex, py - ey) < 2, `hose cart centred on its grid spot (${px.toFixed(1)},${py.toFixed(1)} vs ${ex.toFixed(1)},${ey.toFixed(1)})`);
      assert.ok(cart.x1 - cart.x0 > 10 && cart.x1 - cart.x0 < 26, `hose cart is building-scale (~17px wide), got ${(cart.x1 - cart.x0).toFixed(1)}px`);
      assert.ok(ctx.paintOps > 10, 'four brigade members plus cart and pole drew');
    }
  }
});

/** A headless World using World.prototype's real layout, setAgents, setDay, drawBackdrop and draw. */
function headlessWorld(width = 1600, height = 1100) {
  const w = Object.create(World.prototype);
  const ctx = strictCtx(width, height);
  const cv = { width, height, style: {}, getContext: () => ctx };
  ctx.canvas = cv;
  Object.assign(w, {
    cv, ctx, W: width, H: height, dpr: 1, hooks: {},
    cam: { x: 0, y: 0, z: 0.6 }, goal: null, ents: new Map(), plots: new Map(), areas: new Map(),
    tileList: [], edgeRight: [], edgeLeft: [], decor: [], lamps: [], bounds: { minX: -20, maxX: 20, minY: -20, maxY: 20 },
    selected: null, hovered: null, group: null, groupOfKey: new Map(), groups: [], litGroup: null, holding: null, lift: null,
    hits: [], insets: { left: 0, right: 0, top: 0, bottom: 0 }, t: 3, lastTs: 0, lastDraw: 0, userMoved: true, fitted: false,
    prefs: {}, rally: {}, pings: [], git: {}, today: {}, allTime: {}, work: {}, lots: [],
    stars: Array.from({ length: 60 }, (_, i) => ({ x: hash2(i, 7), y: hash2(i, 13) * 0.8, r: 0.6, p: i })),
  });
  return w;
}

const RealDate = Date;
function withHour(hour, fn) {
  const fixed = new RealDate(2026, 5, 15, hour, 0, 0).getTime();
  globalThis.Date = class extends RealDate {
    constructor(...a) { if (a.length) super(...a); else super(fixed); }
    static now() { return fixed; }
  };
  try { return fn(); } finally { globalThis.Date = RealDate; }
}

test('every era sheet draws a full World frame (ground, streets, HQ, buildings, agents, overlays) with fields and farmyards present, day and night', () => {
  const sheets = [
    ['city', 'modern', 'city'], ['city', 'roman', 'city'], ['city', 'western', 'city'],
    ['asia', 'edo', 'asia'], ['asia', 'sengoku', 'asia'], ['asia', 'meiji', 'asia'],
  ];
  const erasFor = { city: ['modern', 'roman', 'western'], asia: ['edo', 'sengoku', 'meiji'] };
  try {
    for (const [themeId, era] of sheets) {
      const th = THEMES[themeId];
      th.setEra(era);
      setTheme(themeId);
      const w = headlessWorld();
      w.lots = [
        { cwd: '/w/alpha', project: 'alpha' }, { cwd: '/w/beta', project: 'beta' },
        { cwd: '/w/gamma', project: 'gamma' }, { cwd: '/w/delta', project: 'delta' },
      ];
      w.allTime = { '/w/alpha': 45 * H, '/w/beta': 30 * H, '/w/gamma': 20 * H, '/w/delta': 12 * H };
      const agents = [
        { id: 'claude:a1', key: 'a1', cwd: '/w/alpha', harness: 'claude', state: 'tool', vs: 'tool', tokensUsed: 180e3, model: 'claude', subagents: [{ id: 's1' }, { id: 's2' }], startedAt: 1, tool: { name: 'Bash', cat: 'shell' } },
        { id: 'claude:a2', key: 'a2', cwd: '/w/alpha', harness: 'claude', state: 'blocked', vs: 'blocked', tokensUsed: 60e3, model: 'claude', question: 'Allow?', startedAt: 2 },
        { id: 'omp:b1', key: 'b1', cwd: '/w/beta', harness: 'omp', state: 'thinking', vs: 'thinking', tokensUsed: 420e3, model: 'qwen', startedAt: 3 },
        { id: 'omp:b2', key: 'b2', cwd: '/w/beta', harness: 'omp', state: 'error', vs: 'error', tokensUsed: 30e3, model: 'qwen', startedAt: 4 },
        { id: 'pi:g1', key: 'g1', cwd: '/w/gamma', harness: 'pi', state: 'done', vs: 'done', tokensUsed: 900e3, model: 'pi', startedAt: 5 },
        { id: 'pi:d1', key: 'd1', cwd: '/w/delta', harness: 'pi', state: 'idle', vs: 'idle', tokensUsed: 20e3, model: 'pi', startedAt: 6 },
      ];
      w.setAgents(agents);
      w.fitted = false;
      w.fit(false);
      w.fitted = true;
      w.userMoved = true;
      setDarkness(0);
      w.lastSig = null;

      const cityLike = themeId === 'city';
      const fieldSquares = w.tileList.filter((t) => { const f = fieldAt(t.x, t.y); return f && !f.yard; }).length;
      const farmyardSquares = w.tileList.filter((t) => fieldAt(t.x, t.y)?.yard).length;
      if (cityLike) {
        assert.ok(fieldSquares > 500, `${era}: country fields present on the map (${fieldSquares} squares)`);
        assert.ok(farmyardSquares >= 16, `${era}: farmyards present on the map (${farmyardSquares} squares)`);
      }
      assert.ok(w.plots.size >= 4 && w.ents.size >= 6, `${era}: plots and agents placed`);

      for (const hour of [12, 23]) {
        withHour(hour, () => {
          w.lastSig = null;
          w.t += 1.5;
          const ctx = strictCtx(w.W, w.H);
          ctx.canvas = w.cv;
          w.ctx = ctx;
          w.draw();
          const label = `${themeId}:${era} hour ${hour}`;
          // Colour strings must always be valid on every sheet, and City sheets (Modern, Roman, Western) must also
          // draw with zero non-finite path points (browsers ignore NaN path points silently — Roman's litter bug, #161).
          assert.deepEqual(ctx.errors.filter((e) => !ctx.nonFinite.some((nf) => nf === e)).slice(0, 5), [], `${label}: no bad fill/stroke colours`);
          if (themeId === 'city') assert.deepEqual(ctx.nonFinite.slice(0, 5), [], `${label}: City sheet drew with no non-finite coordinates`);
          assert.ok(ctx.paintOps > 800, `${label} painted a populated frame, not a blank one (${ctx.paintOps} paint ops)`);
          assert.ok(w.hits.length > 10, `${label} drew clickable buildings and agents (${w.hits.length} hits)`);
          assert.ok(w.plots.size === 4 && [...w.plots.values()].every((p) => p.ents.length > 0), `${label} has populated lots`);
        });
      }
    }
  } finally {
    cityReset();
  }

  function cityReset() {
    THEMES.city.setEra('modern');
    setTheme('city');
    noLand();
    setDarkness(0);
  }
});
