// The shared 3D renderer (public/solid/; built for Warcraft Town, spec §4, and used by Japan's modelled people): one
// for every 3D piece. Low-poly solids (boxes, cylinders, cones, spheres, rings, lathed profiles...) drawn by WebGL at
// the map's exact projection into a small square of a canvas of its own, then laid on the map like a sprite. Lit in
// Field guide's three light bands; each solid outlined in a darker shade of its own colour (its back faces pushed out a
// little and filled with its ink, never black), so it's outlined where its silhouette crosses another's; the depth
// buffer settles what covers what, pixel by pixel.
//
// The map's projection mirrors, so a solid's own colour is on the sides three.js calls its back: every solid is drawn
// with its sides swapped (the prototype's ?sides=fixed), except lathed ones, which wind the other way already.
//
//   const S = solids();                     // the one WebGL context (null: no WebGL, draw the stand-in)
//   S.material('stone', '#e7e4dd');         // named colours, set or changed any time
//   inkZoom(zoom);                          // Field guide's line width for this zoom, as before any inked drawing
//   const f = S.frame({ wx, wy, B: 100, cy: -70, zoom, dpr });
//   f.put(S.G.box, 'stone', at([0, 0, 5], AXES, [20, 20, 10]));
//   lay(ctx, f.draw());                     // or keep(f.draw()) to hold on to the image
//
// Lifted from the prototype (prototype/race-agent, prototype-race-inked.html: w3init, w3put, w3frame, w3draw,
// w3mats3). Its one shared WebGL context is this module's only state.
import * as THREE from './vendor/three.module.js';
import { lineWidth } from '../fieldguide/ink.js';
import { LIGHT, BANDS, LINE, channels, inkChannels, lightAt, squarePx, projection, mapPoint, placeOf, seg as segArr, at as atArr } from './solid-math.js';

/** A frame's axes, the map's own: x, y across, z up. */
export const AXES = Object.freeze([[1, 0, 0], [0, 1, 0], [0, 0, 1]]);

const glf = (n) => (Number.isInteger(n) ? n.toFixed(1) : String(n));
const [[T0, K0], [T1, K1], [, K2]] = BANDS;
// Snow (a theme's winter, as Field guide's snow.js caps a drawing's tops): while snow is set (S.snow), a face whose
// normal points up (z over UP) takes the snow's colour, and its outline the snow's ink, unless its material is bare
// (S.material's bare: team and project colours, what's lit, water, glass, beasts, moving parts).
export const UP = 0.5;
const VS = `varying vec3 vN; void main() { vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }`;
const FS = `uniform vec3 col; uniform vec3 L; uniform float op; uniform vec4 sw; uniform float sn; varying vec3 vN; void main() { vec3 n = normalize(vN); float d = dot(n, L);
  float k = d > ${glf(T0)} ? ${glf(K0)} : d > ${glf(T1)} ? ${glf(K1)} : ${glf(K2)}; vec3 c = sw.w * sn > 0.5 && n.z > ${glf(UP)} ? sw.rgb : col; gl_FragColor = vec4(c * k * op, op); }`;
const OVS = `uniform float th; varying float vZ; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vec3 n = normalize(mat3(modelMatrix) * normal); vZ = n.z; w.xyz += n * th;
  gl_Position = projectionMatrix * viewMatrix * w; gl_Position.z += 0.002 * gl_Position.w; }`;
const OFS = `uniform vec3 col; uniform float op; uniform vec4 swi; uniform float sn; varying float vZ; void main() { vec3 c = swi.w * sn > 0.5 && vZ > ${glf(UP)} ? swi.rgb : col; gl_FragColor = vec4(c * op, op); }`;

let shared; // (undefined: not tried yet; null: no WebGL here; else the context below)

/** A solid's matrix, from A to B along its y axis (see solid-math.js seg), as a three.js Matrix4. */
export const seg = (A, B, ref, sx = 1, sz = 1) => new THREE.Matrix4().fromArray(segArr(A, B, ref, sx, sz));
/** A solid's matrix at c along the frame ax, scaled s (see solid-math.js at), as a three.js Matrix4. */
export const at = (c, ax, s) => new THREE.Matrix4().fromArray(atArr(c, ax, s));

/** The geometries every piece is built from: unit-sized, cylinders and cones standing on their foot (y up). */
function geometries() {
  const lathe = (prof, n = 14) => new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), n);
  const G = {
    sphere: new THREE.SphereGeometry(1, 16, 12), dome: new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2),
    box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(1, 1, 1, 10), cone: new THREE.ConeGeometry(1, 1, 10),
    torus: new THREE.TorusGeometry(1, 0.22, 8, 22), cowl: new THREE.TorusGeometry(1, 0.45, 10, 22), ring: new THREE.TorusGeometry(1, 0.08, 6, 26),
    octa: new THREE.OctahedronGeometry(1, 0), puff: new THREE.IcosahedronGeometry(1, 1),
  };
  G.cyl.translate(0, 0.5, 0);
  G.cone.translate(0, 0.5, 0);
  const made = new Map();
  const once = (k, make) => made.get(k) || made.set(k, make()).get(k);
  return {
    ...G,
    /** A lathed solid: profile [[radius, height]...] turned round y, n sides. Kept by its profile. */
    lathe: (prof, n = 14) => once(`lathe|${n}|${prof.join(';')}`, () => lathe(prof, n)),
    /** A round shaft standing on its foot, radius 1 there, k at its top (0: a cone), n sides. Kept by k (to 1/40th). */
    taper: (k, n = 14) => { k = Math.round(k * 40) / 40; return once(`taper|${k}|${n}`, () => { const g = new THREE.CylinderGeometry(k, 1, 1, n); g.translate(0, 0.5, 0); return g; }); },
    /** A thin ring (a stone course round a drum), n sides round, tube t. */
    hoop: (n = 28, t = 0.022) => once(`hoop|${n}|${t}`, () => new THREE.TorusGeometry(1, t, 4, n)),
    /** A triangular prism (a roof's ridge) on a unit footprint. */
    prism: () => once('prism', () => { const g = new THREE.CylinderGeometry(1, 1, 1, 3); g.translate(0, 0.5, 0.5); g.scale(1 / 0.866, 1, 1 / 1.5); return g; }),
    /** A square pyramid on a unit footprint. */
    pyramid: () => once('pyramid', () => { const g = new THREE.ConeGeometry(1, 1, 4); g.rotateY(Math.PI / 4); g.translate(0, 0.5, 0); return g; }),
  };
}

/** The one WebGL context, made the first time it's asked for; null if there's no WebGL here. */
export function solids() {
  if (shared !== undefined) return shared;
  try {
    shared = context();
  } catch (e) {
    console.warn('Warcraft Town: no WebGL for the 3D renderer', e);
    shared = null;
  }
  return shared;
}

function context() {
  const canvas = document.createElement('canvas');
  const r = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true, premultipliedAlpha: true });
  r.outputColorSpace = THREE.LinearSRGBColorSpace;
  r.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const cam = new THREE.Camera();
  cam.matrixAutoUpdate = false;
  // (one light and one line width for every material: set by each frame, the map's light until then)
  const L = { value: new THREE.Vector3(...LIGHT).normalize() };
  const th = { value: 0.5 };
  const sw = { value: new THREE.Vector4(1, 1, 1, 0) }, swi = { value: new THREE.Vector4(1, 1, 1, 0) }; // (the snow's colour and its ink; w: lying or not)
  const mats = new Map(); // (name → its colours' uniforms and its two pairs of materials: swapped sides, and as is for lathes)
  const BARE = new Set(); // (the names that never take snow, as S.bare() last gave them)
  const pool = [];        // (mesh pairs, a fill and its ink, reused frame to frame)
  const G = geometries();

  function material(key, hex, { see = false, bare } = {}) {
    const m = mats.get(key);
    if (m) { m.col.value.set(...channels(hex)); m.ink.value.set(...inkChannels(hex)); m.hex = hex; if (bare != null) m.sn.value = bare ? 0 : 1; return S; }
    const col = { value: new THREE.Vector3(...channels(hex)) }, ink = { value: new THREE.Vector3(...inkChannels(hex)) }, op = { value: 1 }, sn = { value: (bare ?? BARE.has(key)) ? 0 : 1 };
    const tr = see ? { transparent: true, depthWrite: false, premultipliedAlpha: true } : {}; // (its colour comes out already times its opacity)
    const pair = (fillSide, inkSide) => ({
      fill: new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, side: fillSide, ...tr, uniforms: { col, L, op, sw, sn } }),
      ink: new THREE.ShaderMaterial({ vertexShader: OVS, fragmentShader: OFS, side: inkSide, ...tr, uniforms: { col: ink, th, op, swi, sn } }),
    });
    mats.set(key, { hex, col, ink, op, sn, swapped: pair(THREE.BackSide, THREE.FrontSide), lathe: pair(THREE.FrontSide, THREE.BackSide) });
    return S;
  }

  function frame({ wx = 0, wy = 0, z0 = 0, psi = 0, K = 1, B, cy = 0, zoom = 1, dpr = 1, line = lineWidth(LINE) } = {}) {
    if (!(B > 0)) throw new Error('frame: B, the half-size of its square in map pixels, is needed');
    const at = { wx, wy, z0, psi, K, B, cy };
    const px = squarePx(B, zoom, dpr), list = [];
    return {
      px,
      /** Where it's anchored and how it's drawn ({ wx, wy, z0, psi, K, B, cy }), and its line, in map pixels. */
      at, line,
      /** Where a local point lands on the map, in map pixels. */
      proj: (p) => mapPoint(at, p),
      /** A solid: geometry g, material m (a name given to material()), placed by matrix M (a Matrix4 or 16 numbers); outline: with its line. */
      put(g, m, M, outline = true) {
        if (!mats.has(m)) throw new Error(`no material '${m}'`);
        list.push([g, m, Array.isArray(M) ? new THREE.Matrix4().fromArray(M) : M, outline]);
      },
      /** The solids put so far, [geometry, material, matrix, outline] each (to record a big building, to render in parts). */
      solids: () => list,
      /**
       * Renders the solids put, and returns the sprite: the canvas, the square of it drawn on, and where it goes on the
       * map. target: into that render target's corner instead (px a side; it returns the target), from/to: only those
       * solids, clear: false to draw over what's there (a big look baked in parts, its depth kept between them).
       */
      draw({ target = null, from = 0, to = list.length, clear = true } = {}) {
        if (target) {
          target.viewport.set(0, 0, px, px); target.scissorTest = false;
          r.setRenderTarget(target);
        } else {
          if (canvas.width < px || canvas.height < px) r.setSize(Math.max(px, canvas.width), Math.max(px, canvas.height), false); // (only ever grown: each drawing uses a corner)
          const H = canvas.height;
          r.setViewport(0, H - px, px, px); r.setScissor(0, H - px, px, px); r.setScissorTest(true);
        }
        cam.projectionMatrix.fromArray(projection(at)); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
        cam.matrixWorldInverse.identity(); cam.matrixWorld.identity();
        L.value.set(...lightAt(psi)); th.value = line / K;
        const n = Math.max(0, Math.min(to, list.length) - from);
        for (let i = 0; i < n; i++) {
          const [g, m, M, outline] = list[from + i];
          let p = pool[i];
          if (!p) { p = { a: new THREE.Mesh(), b: new THREE.Mesh() }; for (const x of [p.a, p.b]) { x.matrixAutoUpdate = false; x.frustumCulled = false; scene.add(x); } pool.push(p); }
          const pair = mats.get(m)[g.type === 'LatheGeometry' ? 'lathe' : 'swapped'];
          p.a.geometry = g; p.a.material = pair.fill; p.a.matrix.copy(M); p.a.matrixWorld.copy(M); p.a.visible = true;
          p.b.geometry = g; p.b.material = pair.ink; p.b.matrix.copy(M); p.b.matrixWorld.copy(M); p.b.visible = outline;
        }
        for (let i = n; i < pool.length; i++) { pool[i].a.visible = false; pool[i].b.visible = false; }
        const ac = r.autoClear; r.autoClear = false;
        if (clear) r.clear();
        r.render(scene, cam);
        r.autoClear = ac;
        if (target) { r.setRenderTarget(null); return target; }
        return { canvas, sx: 0, sy: 0, sw: px, sh: px, ...placeOf(at) };
      },
    };
  }

  const S = {
    /** The geometries (see geometries()). */
    G,
    /**
     * Names a colour solids are drawn in ('#rrggbb' or 'rgb(...)'), or changes it; see: drawn see-through, by
     * opacity(); bare: never takes snow (by default as S.bare() has its name).
     */
    material,
    /** The snow on every render till the next ('#rrggbb', or null: none lies): faces that point up take it, but a bare material's. */
    snow(hex = null) {
      if (hex) { sw.value.set(...channels(hex), 1); swi.value.set(...inkChannels(hex), 1); } else { sw.value.w = 0; swi.value.w = 0; }
      return S;
    },
    /** Whether snow lies on what's rendered now. */
    snowing: () => sw.value.w > 0,
    /** The material names that never take snow (team colours, lit parts, water, beasts...): those made already, and those to come. */
    bare(names) {
      for (const k of names) { BARE.add(k); const m = mats.get(k); if (m) m.sn.value = 0; }
      return S;
    },
    /** Whether a material never takes snow. */
    isBare: (key) => mats.get(key)?.sn.value === 0,
    /** Whether a colour of this name is set. */
    has: (key) => mats.has(key),
    /** A named colour's '#rrggbb' (or as it was given), and whether it's drawn see-through. */
    hex: (key) => mats.get(key)?.hex,
    see: (key) => !!mats.get(key)?.swapped.fill.transparent,
    /** A material's opacity, 0–1 (see-through ones; an opaque one at 0 draws nothing, though it still hides what's behind it). */
    opacity(key, op) { mats.get(key).op.value = op; return S; },
    /** A material's opacity now. */
    op: (key) => mats.get(key)?.op.value ?? 1,
    /** Starts a drawing (see frame()). */
    frame,
    /** The renderer and its canvas, for what this module doesn't do itself (a render target, to bake in parts). */
    renderer: r,
    canvas,
  };
  return S;
}

/** Lays a sprite from draw() (or keep()) on the map's context. */
export function lay(ctx, s) {
  ctx.drawImage(s.canvas, s.sx, s.sy, s.sw, s.sh, s.x, s.y, s.w, s.h);
}
/** A sprite from draw() copied into a canvas of its own, to keep: the shared canvas is drawn over by the next frame. */
export function keep(s) {
  const c = document.createElement('canvas');
  c.width = s.sw; c.height = s.sh;
  c.getContext('2d').drawImage(s.canvas, s.sx, s.sy, s.sw, s.sh, 0, 0, s.sw, s.sh);
  return { ...s, canvas: c, sx: 0, sy: 0 };
}
