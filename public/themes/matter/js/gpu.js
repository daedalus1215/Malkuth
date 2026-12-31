// Particles: Auto (#171, on the #180 prototype). The bloom (js/mood.js) is cheap on a GPU canvas and dear without one
// (a full-frame copy and blur on the CPU: ~10 ms a frame), so Auto picks Full where the browser draws with a GPU and
// Light (no bloom, fewer specks) where it doesn't — first from what WebGL says it runs on, then from the bloom's own
// cost: if its frames run slow, Auto steps down to Light for the rest of the page's life.

let probe = null;

/** Whether this browser draws with a GPU: { gpu, why } (once a page; a browser with no document is taken as one). */
export function gpuProbe() {
  if (probe) return probe;
  if (typeof document === 'undefined') return (probe = { gpu: true, why: 'no document' });
  try {
    const c = document.createElement('canvas');
    // (a major performance caveat — software only — and the browser gives no context at all)
    const gl = c.getContext('webgl', { failIfMajorPerformanceCaveat: true }) || c.getContext('experimental-webgl', { failIfMajorPerformanceCaveat: true });
    if (!gl) return (probe = { gpu: false, why: 'no hardware WebGL' });
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    const soft = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(renderer);
    return (probe = { gpu: !soft, why: renderer });
  } catch {
    return (probe = { gpu: false, why: 'probe failed' });
  }
}

/** The level a Particles choice means here: Auto → Full or Light by the probe; the rest as they are. */
export function levelOf(choice) {
  if (choice !== 'auto') return choice || 'full';
  return gpuProbe().gpu ? 'full' : 'light';
}

const SLOW_MS = 4; // (the bloom's median cost a frame, past which Auto steps down)
const SAMPLES = 40;

/** Note a bloom's cost (ms) on fx, its first SAMPLES frames; Auto, those slow, steps down to Light (fx.why says so).
 * (Its CPU time, not flushed: reading the canvas back each frame could itself push it off the GPU.) */
export function noteBloom(fx, ms) {
  if (fx.choice !== 'auto' || fx.level !== 'full' || fx.decided) return;
  const s = (fx.samples ??= []);
  s.push(ms);
  if (s.length < SAMPLES) return;
  const median = [...s].sort((a, b) => a - b)[s.length >> 1];
  fx.samples = [];
  fx.decided = true;
  if (median > SLOW_MS) {
    fx.level = 'light';
    fx.slow = true; // (kept through the theme's rebuilds: matter.js)
    fx.why = `bloom ${median.toFixed(1)} ms a frame: Light`;
  }
}
