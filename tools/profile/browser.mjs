// What the profiling tools share: a headless Chromium driven over the DevTools protocol, the CPU it burns, and a
// map filled with made-up agents. No dependencies: Node's own fetch and WebSocket.
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** The browser to drive: $CHROME, else the first Chromium-like one on the PATH. */
function findChrome() {
  if (process.env.CHROME) return process.env.CHROME;
  for (const name of ['chromium', 'chromium-browser', 'google-chrome-stable', 'google-chrome', 'brave']) {
    try { return execFileSync('which', [name], { encoding: 'utf8' }).trim(); } catch { /* next */ }
  }
  if (process.platform === 'darwin') return '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  throw new Error('No Chromium found: set CHROME to one.');
}

/** Minimal flag parsing: --name value, --flag (true), and bare words. */
export function args(argv = process.argv.slice(2)) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) { out._.push(a); continue; }
    const [k, v] = a.slice(2).split('=');
    if (v != null) out[k] = v;
    else if (argv[i + 1] != null && !argv[i + 1].startsWith('--')) out[k] = argv[++i];
    else out[k] = true;
  }
  return out;
}

/**
 * Starts a headless Chromium, on the GPU unless gpu is false (headless otherwise rasterizes canvas in software, which
 * is several times slower and skews where the time goes). angle picks ANGLE's backend: Vulkan by default, but on
 * Mesa's Asahi driver only gl-egl gives canvas the GPU ($MALKUTH_ANGLE sets it). webgl: 'swiftshader' (with gpu false)
 * gives WebGL on the CPU, through ANGLE's SwiftShader: never the GPU, and left out, no WebGL (the default, unchanged).
 * Returns { call, page, cpu, close, pid }.
 */
export async function launch({ dpr = 1, gpu = true, width = 1600, height = 1000, angle = process.env.MALKUTH_ANGLE || 'vulkan', webgl = null } = {}) {
  if (webgl && webgl !== 'swiftshader') throw new Error(`launch: webgl is 'swiftshader' or nothing, not ${webgl}`);
  if (webgl && gpu) throw new Error("launch: webgl: 'swiftshader' is the CPU's WebGL: pass gpu: false with it");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-profile-'));
  const flags = [
    '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${dir}`, `--window-size=${width},${height}`,
    `--force-device-scale-factor=${dpr}`, '--no-first-run', '--no-default-browser-check', '--mute-audio',
    ...(gpu ? ['--enable-gpu', '--ignore-gpu-blocklist', `--use-angle=${angle}`, ...(angle === 'vulkan' ? ['--enable-features=Vulkan'] : [])] : []),
    ...(webgl === 'swiftshader' ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] : []),
    ...(!gpu && !webgl ? ['--disable-gpu'] : []), // (headless Chrome rasterizes canvas on the GPU by default since 159: software, as asked)
    'about:blank',
  ];
  const proc = spawn(findChrome(), flags, { stdio: 'ignore' });
  let port;
  for (let i = 0; i < 100 && !port; i++) {
    await sleep(100);
    try { port = fs.readFileSync(path.join(dir, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch { /* not yet */ }
  }
  if (!port) throw new Error('Chromium did not start');
  const { webSocketDebuggerUrl } = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
  const ws = new WebSocket(webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.addEventListener('open', r); ws.addEventListener('error', j); });
  let id = 0;
  const pending = new Map();
  ws.addEventListener('message', (m) => {
    const d = JSON.parse(m.data);
    const p = pending.get(d.id);
    if (!p) return;
    pending.delete(d.id);
    if (d.error) p.reject(new Error(`${p.method}: ${d.error.message}`));
    else p.resolve(d.result);
  });
  const call = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
    const i = ++id;
    pending.set(i, { resolve, reject, method });
    ws.send(JSON.stringify({ id: i, method, params, sessionId }));
  });

  const info = await call('SystemInfo.getInfo');
  const canvas2d = info.gpu.featureStatus?.['2d_canvas'];
  console.log(`browser: canvas ${canvas2d}, ${info.gpu.devices?.[0]?.deviceString || 'unknown GPU'}`);
  if (gpu && canvas2d !== 'enabled') console.log('  (no GPU canvas: the numbers will run high; try MALKUTH_ANGLE=gl-egl, as on Asahi, or CHROME=<another browser>)');

  /**
   * Opens url in a new tab. ev(expr) evaluates in it (awaiting promises); metric(name) reads Performance metrics.
   * isolated: in a browser context of its own (its own storage, empty, and none of it seen by any other tab), ended
   * with the tab by close().
   */
  async function page(url, { isolated = false } = {}) {
    const browserContextId = isolated ? (await call('Target.createBrowserContext', { disposeOnDetach: true })).browserContextId : undefined;
    const { targetId } = await call('Target.createTarget', { url: 'about:blank', ...(browserContextId ? { browserContextId } : {}) });
    const { sessionId } = await call('Target.attachToTarget', { targetId, flatten: true });
    for (const d of ['Page', 'Runtime', 'Performance', 'Profiler']) await call(`${d}.enable`, {}, sessionId);
    const ev = async (expression) => {
      const r = await call('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, sessionId);
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      return r.result.value;
    };
    const metric = async (name) => (await call('Performance.getMetrics', {}, sessionId)).metrics.find((m) => m.name === name)?.value || 0;
    const go = async (u) => {
      await call('Page.navigate', { url: u }, sessionId);
      for (let i = 0; i < 100; i++) { // until the app has its world up
        await sleep(100);
        try { if (await ev('!!window.malkuth?.world')) return; } catch { /* navigating */ }
      }
      throw new Error(`malkuth did not come up at ${u}: is the server running?`);
    };
    if (url) await go(url);
    /** Closes the tab (and its own browser context, if it has one). */
    const close = async () => {
      await call('Target.closeTarget', { targetId }).catch(() => {});
      if (browserContextId) await call('Target.disposeBrowserContext', { browserContextId }).catch(() => {});
    };
    return { sessionId, ev, metric, go, close, call: (m, p) => call(m, p, sessionId) };
  }

  /** CPU seconds the browser and all its processes have used so far (Linux; null elsewhere). */
  function cpu() {
    if (process.platform !== 'linux') return null;
    const tick = 100; // USER_HZ
    let sum = 0;
    for (const n of fs.readdirSync('/proc')) {
      if (!/^\d+$/.test(n)) continue;
      try {
        if (Number(n) !== proc.pid && !fs.readFileSync(`/proc/${n}/cmdline`, 'utf8').includes(dir)) continue;
        const f = fs.readFileSync(`/proc/${n}/stat`, 'utf8').split(') ')[1].split(' ');
        sum += (Number(f[11]) + Number(f[12])) / tick;
      } catch { /* gone */ }
    }
    return sum;
  }

  /** Ends the browser, then removes its profile folder (once it has stopped writing to it). */
  async function close() {
    try { ws.close(); } catch { /* closed */ }
    const exited = new Promise((r) => (proc.exitCode != null ? r() : proc.once('exit', r)));
    proc.kill();
    await Promise.race([exited, sleep(3000)]);
    fs.rmSync(dir, { recursive: true, force: true });
  }
  return { call, page, cpu, close, pid: proc.pid };
}

/**
 * JS for the page that replaces the live agents with n made-up ones across five projects, and keeps the server's
 * updates from replacing them back. idle: all idle or done (the all-day case); otherwise a busy mix with tool calls,
 * a blocked one, subagents and a sleeper. churn: their states keep changing, three times a second.
 */
export function fakeMap(n, { idle = false, churn = false } = {}) {
  return `(() => {
    const w = malkuth.world;
    const base = malkuth.store.agents[0] || {};
    const states = ${idle ? "['idle', 'done']" : "['tool', 'thinking', 'responding', 'idle', 'tool', 'blocked', 'tool', 'done']"};
    const tools = ['shell', 'edit', 'read', 'search', 'web', 'agent'];
    const harnesses = ['claude', 'omp', 'pi', 'hermes'];
    const make = (r) => Array.from({ length: ${n} }, (_, i) => {
      const state = states[(i + r) % states.length];
      return { ...base, id: 'fake:' + i, pid: 900000 + i, harness: harnesses[i % 4], name: 'agent ' + i, title: 'agent ' + i,
        cwd: '/tmp/project' + (i % 5), lot: null, project: 'project' + (i % 5), model: 'model' + (i % 3), state, // (lot: its own folder's, not the real agent's it's copied from)
        tool: state === 'tool' ? { name: 'Bash', cat: tools[(i + r) % 6], summary: 'step ' + r } : null,
        subagents: ${!idle} && i % 4 === 0 ? [{ id: 's1' }, { id: 's2' }] : [], asleep: ${!idle} && i % 7 === 6,
        startedAt: Date.now() - i * 1e5 };
    });
    const set = w.setAgents.bind(w);
    set(make(0));
    w.setAgents = () => {};
    ${churn ? 'let r = 0; setInterval(() => set(make(++r)), 333);' : ''}
  })()`;
}

/** Median, 90th percentile and mean of a list of numbers, to two places. */
export function stats(list) {
  const a = list.slice().sort((x, y) => x - y);
  const q = (p) => a[Math.floor(p * (a.length - 1))] ?? NaN;
  const mean = a.reduce((x, y) => x + y, 0) / (a.length || 1);
  return { n: a.length, median: q(0.5).toFixed(2), p90: q(0.9).toFixed(2), mean: mean.toFixed(2) };
}
