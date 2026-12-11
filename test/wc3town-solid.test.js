// Warcraft Town's 3D renderer (spec §4): its sums (the map's projection as a camera, the light and its three
// bands, the fill and ink colours, the drawing's square, the solids' matrices), and its boundary: three.js and the
// renderer are Warcraft Town's alone. (What it draws is checked against the prototype's scout tower in the browser:
// public/themes/wc3town/test-solid.html.)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { iso } from '../public/draw.js';
import { inkOf } from '../public/fieldguide/ink.js';
import { UNIT, LIGHT, BANDS, band, MAX_PX, lightAt, channels, inkChannels, squarePx, projection, mapPoint, placeOf, seg, at } from '../public/solid/solid-math.js';

const close = (a, b, eps = 1e-9, msg) => assert.ok(Math.abs(a - b) <= eps, `${msg || ''} ${a} vs ${b}`);
/** A column-major 4×4 matrix (three.js's order) times a point (w = 1). */
const apply = (M, [x, y, z]) => [0, 1, 2, 3].map((r) => M[r] * x + M[4 + r] * y + M[8 + r] * z + M[12 + r]);

test('wc3town solid: the camera lands every local point where the map draws it', () => {
  for (const f of [
    { wx: 0, wy: 0, z0: 0, psi: 0, K: 1, B: 100, cy: -70 },
    { wx: 3.5, wy: -2, z0: 9, psi: 0.7, K: 0.72, B: 36, cy: -20 },
    { wx: -4, wy: 6, z0: 0, psi: -2.4, K: 1.3, B: 170, cy: -110 },
  ]) {
    const P = projection(f), box = placeOf(f), mid = [box.x + box.w / 2, box.y + box.h / 2];
    for (const p of [[0, 0, 0], [10, 0, 0], [0, -12, 4], [7, 9, 30], [-20, 15, -3]]) {
      const [cx, cy, , w] = apply(P, p);
      assert.equal(w, 1, 'no perspective');
      const want = mapPoint(f, p); // (clip x right, clip y up, ±1 the square's edges)
      close(mid[0] + cx * f.B, want[0], 1e-9, `x of ${p}`);
      close(mid[1] - cy * f.B, want[1], 1e-9, `y of ${p}`);
    }
  }
});

test('wc3town solid: a unit across is a 45th of a grid square, a unit up K map pixels', () => {
  const f = { wx: 2, wy: 1, z0: 0, psi: 0, K: 2 };
  const o = mapPoint(f, [0, 0, 0]);
  assert.deepEqual(o, iso(2, 1, 0));
  const across = mapPoint(f, [UNIT, 0, 0]), up = mapPoint(f, [0, 0, 1]);
  assert.deepEqual(across, iso(2 + 2, 1, 0), 'UNIT units across: K grid squares');
  assert.deepEqual(up, iso(2, 1, 2), 'a unit up: K pixels');
  const turned = mapPoint({ ...f, psi: Math.PI / 2 }, [UNIT, 0, 0]);
  close(turned[0], iso(2, 1 + 2, 0)[0], 1e-9); close(turned[1], iso(2, 1 + 2, 0)[1], 1e-9, 'turned a quarter: along y');
});

test('wc3town solid: nearer the viewer (toward +x+y, and up) is nearer in the depth buffer, inside its box', () => {
  const P = projection({ B: 100, cy: -70 });
  const depth = (p) => apply(P, p)[2];
  assert.ok(depth([10, 10, 0]) < depth([0, 0, 0]), 'toward the viewer: nearer');
  assert.ok(depth([0, 0, 20]) < depth([0, 0, 0]), 'higher: nearer');
  assert.ok(depth([-10, -10, 0]) > depth([0, 0, 0]), 'away: farther');
  for (const p of [[200, 200, 300], [-200, -200, 0]]) assert.ok(Math.abs(depth(p)) < 1, `${p} inside the box`);
});

test('wc3town solid: the light is the map\'s, from the left and above; turned with the solids it stays put on the map', () => {
  const L = lightAt(0), n = Math.hypot(...LIGHT);
  LIGHT.forEach((v, i) => close(L[i], v / n));
  close(Math.hypot(...lightAt(1.1)), 1, 1e-12, 'unit length');
  for (const psi of [0.3, -1.2, Math.PI]) { // (a solid turned psi, lit by lightAt(psi), as the map's light falls on it turned back)
    const l = lightAt(psi), c = Math.cos(psi), s = Math.sin(psi), onMap = [c * l[0] - s * l[1], s * l[0] + c * l[1], l[2]];
    onMap.forEach((v, i) => close(v, L[i], 1e-12, `psi ${psi}`));
  }
});

test('wc3town solid: Field guide\'s three bands, brightest facing the light', () => {
  assert.deepEqual(BANDS.map(([, k]) => k), [1, 0.9, 0.76]);
  assert.equal(band(1), 1);
  assert.equal(band(0.56), 1);
  assert.equal(band(0.55), 0.9, 'the edge falls to the dimmer band');
  assert.equal(band(0.3), 0.9);
  assert.equal(band(0.1), 0.76);
  assert.equal(band(-1), 0.76);
  // a box's three faces as the map sees them: top lit full, the left face (toward +y) brighter than the right (+x)
  const L = lightAt(0);
  assert.equal(band(L[2]), 1, 'top');
  assert.ok(band(L[1]) > band(L[0]), 'left over right');
});

test('wc3town solid: each solid filled in its own colour and inked in Field guide\'s darker shade of it, never black', () => {
  assert.deepEqual(channels('#ff8000'), [1, 128 / 255, 0]);
  assert.deepEqual(channels('rgb(51, 102, 204)'), [0.2, 0.4, 0.8]);
  assert.throws(() => channels('nope'));
  for (const hex of ['#e7e4dd', '#1ce6b9', '#b07b40', '#2c2826', '#000000', '#ffffff']) {
    const ink = inkChannels(hex), fill = channels(hex);
    assert.deepEqual(ink, channels(inkOf(hex)), 'the same line as the inked drawings');
    assert.ok(ink.some((v, i) => v < fill[i]) || fill.every((v) => v < 0.1), `${hex}: darker`);
    assert.ok(ink.every((v) => v > 0), `${hex}: never black`);
  }
});

test('wc3town solid: the drawing\'s square, at the zoom and the screen\'s density, within its cap', () => {
  assert.equal(squarePx(100, 1, 1), 200);
  assert.equal(squarePx(100, 2, 1), 400);
  assert.equal(squarePx(100, 2, 2), 800);
  assert.equal(squarePx(100, 1, 3), 400, 'density to 2');
  assert.equal(squarePx(36, 0.72, 1), Math.ceil(72 * 0.72));
  assert.equal(squarePx(170, 3, 2), MAX_PX);
  assert.deepEqual(placeOf({ wx: 1, wy: 0, B: 100, cy: -70 }), { x: 32 - 100, y: 16 - 70 - 100, w: 200, h: 200 });
});

test('wc3town solid: a solid\'s matrix runs from A to B, its sides scaled, square to it', () => {
  const A = [3, -2, 5], B = [3, 4, 13], M = seg(A, B, [1, 0, 0], 2, 3);
  assert.deepEqual(apply(M, [0, 0, 0]).slice(0, 3), A);
  apply(M, [0, 1, 0]).slice(0, 3).forEach((v, i) => close(v, B[i], 1e-12));
  const ax = (k) => M.slice(k * 4, k * 4 + 3), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  close(Math.hypot(...ax(0)), 2); close(Math.hypot(...ax(2)), 3); close(Math.hypot(...ax(1)), 10);
  close(dot(ax(0), ax(1)), 0); close(dot(ax(0), ax(2)), 0); close(dot(ax(1), ax(2)), 0);
  // ref along the way it runs: it falls back to x
  const V = seg([0, 0, 0], [5, 0, 0], [1, 0, 0]);
  assert.ok(V.every(Number.isFinite));
  apply(V, [0, 1, 0]).slice(0, 3).forEach((v, i) => close(v, [5, 0, 0][i], 1e-12));
  const T = at([1, 2, 3], [[0, 1, 0], [-1, 0, 0], [0, 0, 1]], [4, 5, 6]);
  assert.deepEqual(apply(T, [1, 1, 1]).slice(0, 3), [1 - 5, 2 + 4, 3 + 6]);
});

// ---- the boundary: three.js and the shared renderer are Warcraft Town's and Japan's modelled people's alone ----
const root = path.join(import.meta.dirname, '..');
const town = path.join(root, 'public/themes/wc3town');
/** The shared 3D tooling: three.js (vendored), the renderer, the bake cache and their sums. */
const solid = path.join(root, 'public/solid');
const files = (dir, out = []) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (!['node_modules', '.git'].includes(e.name)) files(p, out); } else if (/\.(m?js|html)$/.test(e.name)) out.push(p);
  }
  return out;
};
/** What a file imports: each module specifier, resolved to a path when it's a file of ours. */
function importsOf(file) {
  const src = fs.readFileSync(file, 'utf8'), out = [];
  for (const re of [/\bimport\s*(?:[\w$*{}\s,]*?\bfrom\s*)?\(?\s*['"]([^'"\n]+)['"]/g, /\bexport\s+[\w$*{}\s,]*?\bfrom\s*['"]([^'"\n]+)['"]/g, /<script[^>]*\bsrc=['"]([^'"]+)['"]/g]) {
    for (const m of src.matchAll(re)) {
      const s = m[1];
      const at = s.startsWith('.') ? path.resolve(path.dirname(file), s) : s.startsWith('/') ? path.join(root, 'public', s) : null;
      out.push({ spec: s, at });
    }
  }
  return out;
}
const isThree = ({ spec, at }) => /^three(\/|$)/.test(spec) || /(^|\/)three(\.module|\.core)?(\.min)?\.js$/.test(at || spec);
const inside = (p, dir) => !path.relative(dir, p).startsWith('..');
/** The shared sums, pure (no three.js, no WebGL): anyone may read them. */
const PURE = ['solid-math.js', 'bake-math.js', 'figures-math.js'].map((f) => path.join(solid, f));
/** The shared renderer: anything in public/solid/ but its pure sums (three.js, solid.js, bake.js). */
const isRenderer = ({ at }) => !!at && inside(at, solid) && !PURE.includes(at);
// Japan's modelled people are baked through the shared renderer: the one module outside Warcraft Town that may
// import it, and only ever loaded when asked for (people.js's import()), so drawn Japan, City and Park never load three.js.
const PEOPLE3D = path.join(root, 'public/themes/japan/people3d.js');
const app = () => [...files(path.join(root, 'public')), ...files(path.join(root, 'lib')), ...files(path.join(root, 'test')), path.join(root, 'server.js')];

test('wc3town solid: the shared 3D tooling is in public/solid/, none of it left in Warcraft Town', () => {
  for (const f of ['vendor/three.module.js', 'solid.js', 'bake.js', ...PURE.map((p) => path.basename(p))]) {
    assert.ok(fs.existsSync(path.join(solid, f)), `public/solid/${f}`);
  }
  assert.ok(!fs.existsSync(path.join(town, 'vendor')), 'no three.js of its own in Warcraft Town');
  for (const f of ['solid.js', 'bake.js', ...PURE.map((p) => path.basename(p))]) {
    assert.ok(!fs.existsSync(path.join(town, 'js', f)), `wc3town/js/${f} moved to public/solid/`);
  }
});

test('wc3town solid: nothing but Warcraft Town and Japan\'s modelled people imports three.js or the shared renderer', () => {
  for (const f of app()) {
    if (inside(f, town) || inside(f, solid) || f === PEOPLE3D) continue;
    for (const im of importsOf(f)) {
      assert.ok(!isThree(im), `${path.relative(root, f)} imports three.js (${im.spec}): only Warcraft Town and people3d.js may`);
      assert.ok(!isRenderer(im), `${path.relative(root, f)} imports the shared renderer (${im.spec})`); // (but its sums, PURE)
    }
  }
  // and Japan's modelled people are reached only through people.js's dynamic import (in the app: the tests may read its
  // sums, as walk-cycle.test.js reads loopAt)
  for (const f of app()) for (const im of importsOf(f)) {
    if (im.at !== PEOPLE3D || inside(f, path.join(root, 'test'))) continue;
    assert.equal(path.relative(root, f), 'public/themes/japan/people.js', `${path.relative(root, f)} imports people3d.js`);
    assert.match(fs.readFileSync(f, 'utf8'), /\bimport\(\s*['"]\.\/people3d\.js['"]\s*\)/, 'loaded when asked for, never statically');
  }
  // nor does anything else reach three.js through what it imports statically (City, Park, drawn Japan, the app: all
  // but the two)
  const statics = (f) => {
    const src = fs.readFileSync(f, 'utf8'), out = [];
    for (const m of src.matchAll(/(?:^|[;\n])\s*(?:import|export)\s+(?:[\w$*{}\s,]*?\bfrom\s*)?['"](\.{1,2}\/[^'"\n]+)['"]/g)) out.push(path.resolve(path.dirname(f), m[1]));
    return out;
  };
  const closure = (f, seen = new Set()) => {
    if (seen.has(f) || !fs.existsSync(f)) return seen;
    seen.add(f);
    for (const g of statics(f)) closure(g, seen);
    return seen;
  };
  for (const f of files(path.join(root, 'public'))) {
    if (inside(f, town) || inside(f, solid) || f === PEOPLE3D || !/\.m?js$/.test(f)) continue;
    for (const g of closure(f)) assert.ok(!(isThree({ spec: g, at: g }) || isRenderer({ at: g })), `${path.relative(root, f)} loads ${path.relative(root, g)}`);
  }
  // the repo's tools may carry their own three.js (from npm), never the shared copy, renderer or Warcraft Town's
  for (const f of files(path.join(root, 'tools'))) for (const im of importsOf(f)) {
    assert.ok(!(im.at && (inside(im.at, town) || inside(im.at, solid))), `${path.relative(root, f)} imports ${im.spec}`);
  }
});

test('wc3town solid: the shared renderer reads only itself, draw.js and Field guide, never a theme', () => {
  const allowed = [solid, path.join(root, 'public/fieldguide'), path.join(root, 'public/draw.js')];
  const own = files(solid).filter((f) => !inside(f, path.join(solid, 'vendor')));
  assert.ok(own.some((f) => f.endsWith('/solid.js')), 'the renderer is there');
  for (const f of own) for (const im of importsOf(f)) {
    assert.ok(im.at, `${path.relative(root, f)}: ${im.spec} is not one of ours`);
    assert.ok(allowed.some((a) => inside(im.at, a)), `${path.relative(root, f)} imports ${im.spec}`);
  }
  // and Warcraft Town's own (Human's figures, the dev pages) read only itself, the shared tooling, draw.js and Field guide
  const townAllowed = [town, ...allowed];
  for (const f of files(town)) for (const im of importsOf(f)) {
    if (!im.at) continue; // (a dev page's inline module names no file)
    assert.ok(townAllowed.some((a) => inside(im.at, a)), `${path.relative(root, f)} imports ${im.spec}`);
    assert.ok(fs.existsSync(im.at), `${path.relative(root, f)} imports ${im.spec}, which isn't there`);
  }
  const three = fs.readFileSync(path.join(solid, 'vendor/three.module.js'), 'utf8');
  assert.match(three.slice(0, 200), /@license[\s\S]*Three\.js Authors[\s\S]*SPDX-License-Identifier: MIT/, 'three.js keeps its licence');
  assert.match(three, /const REVISION = '170';/, 'r170');
});

test('wc3town solid: snow in the bake: up-facing faces of materials not bare take the snow and its ink; set per render from a look\'s colours', () => {
  const src = fs.readFileSync(path.join(solid, 'solid.js'), 'utf8'), bake = fs.readFileSync(path.join(solid, 'bake.js'), 'utf8');
  assert.match(src, /export const UP = 0\.5;/, 'up: a normal more than 60° from level');
  assert.match(src, /sw\.w \* sn > 0\.5 && n\.z > \$\{glf\(UP\)\} \? sw\.rgb : col/, 'a fill: the snow\'s colour on what faces up, lit in the same three bands');
  assert.match(src, /swi\.w \* sn > 0\.5 && vZ > \$\{glf\(UP\)\} \? swi\.rgb : col/, 'its outline: the snow\'s own ink, never black');
  assert.match(src, /snow\(hex = null\)/, 'S.snow(hex | null)');
  assert.match(src, /bare\(names\)/, 'S.bare(names): what never takes snow');
  assert.match(bake, /S\.snow\?\.\(colours\.snow \|\| null\); for \(const k in colours\) if \(k !== 'snow'\)/, 'each render sets the snow from its look\'s colours (none unless it has some): a look baked without it, Japan\'s people too, never takes it');
  const swi = channels('#f4f7fa'), ink = inkChannels('#f4f7fa');
  assert.ok(ink.every((v, i) => v < swi[i]) && ink.some((v) => v > 0), 'the snow\'s ink a darker shade of it');
});
