// What the golden pages run before any of malkuth's own code: a clock that stands still until it's told to move,
// seeded random numbers, timers and animation frames that only run when the runner steps them, and a stand-in for
// the browser's audio that writes down everything it's asked to play. With these the same page draws the same
// pixels and plays the same notes on every run.
//
// window.__golden, for the runner:
//   settle()          runs what's due now, frame by frame without time passing, until nothing is loading
//   step(n, ms)       n frames, ms apart (time moves on), each only once nothing is loading
//   at(t)             moves the clock to epoch ms t (forward only), running what falls due on the way
//   log               the audio stand-in's record: one line per node made, value set, connection or start
//   pending()         images and fetches still loading

/** The page script, its clock starting at epoch ms t0, its random numbers seeded with seed. */
export function freeze(t0, seed = 1) {
  return `(() => {
  const RealDate = Date, realSetTimeout = setTimeout.bind(window), realPerf = performance.now.bind(performance);
  let T = ${Number(t0)};
  const T0 = T;
  // ---------- the clock ----------
  class FrozenDate extends RealDate {
    constructor(...a) { if (a.length) super(...a); else super(T); }
    static now() { return T; }
  }
  FrozenDate.UTC = RealDate.UTC; FrozenDate.parse = RealDate.parse;
  window.Date = FrozenDate;
  performance.now = () => T - T0;
  // ---------- random ----------
  let s = ${Number(seed)} >>> 0;
  Math.random = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  if (crypto.randomUUID) { let n = 0; crypto.randomUUID = () => '00000000-0000-4000-8000-' + String(++n).padStart(12, '0'); }
  // ---------- timers and frames: run only when stepped ----------
  let seq = 0;
  const timers = new Map(); // id -> { due, fn, args, every }
  const make = (fn, ms, args, every) => { const id = ++seq; timers.set(id, { due: T + Math.max(0, Number(ms) || 0), fn, args, every: every ? Math.max(1, Number(ms) || 0) : 0, order: id }); return id; };
  window.setTimeout = (fn, ms, ...args) => make(fn, ms, args, false);
  window.setInterval = (fn, ms, ...args) => make(fn, ms, args, true);
  window.clearTimeout = window.clearInterval = (id) => { timers.delete(id); };
  let frames = [];
  let fseq = 0;
  window.requestAnimationFrame = (fn) => { const id = ++fseq; frames.push({ id, fn }); return id; };
  window.cancelAnimationFrame = (id) => { frames = frames.filter((f) => f.id !== id); };
  window.requestIdleCallback = (fn) => make(() => fn({ didTimeout: false, timeRemaining: () => 10 }), 0, [], false);
  const call = (fn, args) => { try { typeof fn === 'function' ? fn(...args) : (0, eval)(fn); } catch (e) { console.error(e); } };
  /** Runs every timer due by now, earliest first (each interval as many times as it fell due). */
  function runTimers() {
    for (let guard = 0; guard < 100000; guard++) {
      let next = null;
      for (const [id, t] of timers) if (t.due <= T && (!next || t.due < next[1].due || (t.due === next[1].due && t.order < next[1].order))) next = [id, t];
      if (!next) return;
      const [id, t] = next;
      if (t.every) { t.due += t.every; t.order = ++seq; } else timers.delete(id);
      call(t.fn, t.args);
    }
  }
  /** Moves the clock to t, running the timers that fall due on the way, in order. */
  function to(t) {
    for (;;) {
      let due = Infinity;
      for (const x of timers.values()) if (x.due < due) due = x.due;
      if (due > t) break;
      T = Math.max(T, due);
      runTimers();
    }
    T = Math.max(T, t);
    runTimers();
  }
  function frame() {
    const list = frames; frames = [];
    const ts = T - T0;
    for (const f of list) call(f.fn, [ts]);
  }
  // ---------- what's still loading ----------
  let loading = 0;
  const realFetch = window.fetch.bind(window);
  window.fetch = (...a) => { loading++; return realFetch(...a).finally(() => { loading--; }); };
  const srcDesc = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
  Object.defineProperty(HTMLImageElement.prototype, 'src', {
    get() { return srcDesc.get.call(this); },
    set(v) {
      if (!this.__watched) {
        this.__watched = true;
        const done = () => { if (this.__busy) { this.__busy = false; loading--; } };
        this.addEventListener('load', done); this.addEventListener('error', done);
      }
      if (!this.__busy) { this.__busy = true; loading++; }
      srcDesc.set.call(this, v);
    },
    configurable: true, // (chars.mjs wraps it again, to read the text in an SVG picture)
  });
  // (the server's stream: loading till the stub's golden-ready, sent after the map's first word, has been heard,
  // so settle() never finishes before the agents are in: how soon they come in can't ride on how busy the machine is)
  const RealES = window.EventSource;
  if (RealES) {
    window.EventSource = class extends RealES {
      constructor(...a) {
        super(...a);
        loading++;
        let done = false;
        const fin = () => { if (!done) { done = true; loading--; } };
        this.addEventListener('golden-ready', fin);
        this.addEventListener('error', fin);
      }
    };
  }
  if (window.createImageBitmap) { const cib = window.createImageBitmap.bind(window); window.createImageBitmap = (...a) => { loading++; return cib(...a).finally(() => { loading--; }); }; }
  const pending = () => loading + (document.fonts && document.fonts.status === 'loading' ? 1 : 0);
  const realWait = (ms) => new Promise((r) => realSetTimeout(r, ms));
  async function idle() { // (until nothing is loading: a load starts the moment its src is set, so none is missed)
    await Promise.resolve();
    for (let quiet = pending() ? 0 : 3, n = 0; quiet < 3 && n < 2000; n++) { await realWait(15); quiet = pending() ? 0 : quiet + 1; }
  }
  // ---------- audio: written down, never played ----------
  const log = [];
  const r4 = (v) => (typeof v === 'number' ? Math.round(v * 1e4) / 1e4 : v);
  const fmt = (args) => args.map((a) => (a && a.__name ? a.__name : Array.isArray(a) || ArrayBuffer.isView(a) ? '[' + a.length + ']' : typeof a === 'object' && a ? 'obj' : r4(a))).join(',');
  let nodes = 0;
  function FakeAudio() {
    const ctx = this;
    const t = () => (T - T0) / 1000;
    const param = (owner, name, value) => {
      const p = { __name: owner + '.' + name, _v: value };
      Object.defineProperty(p, 'value', { get: () => p._v, set: (v) => { p._v = v; log.push(r4(t()) + ' ' + p.__name + '=' + r4(v)); } });
      for (const m of ['setValueAtTime', 'linearRampToValueAtTime', 'exponentialRampToValueAtTime', 'setTargetAtTime', 'cancelScheduledValues', 'setValueCurveAtTime', 'cancelAndHoldAtTime']) {
        p[m] = (...a) => { log.push(r4(t()) + ' ' + p.__name + '.' + m + '(' + fmt(a) + ')'); return p; };
      }
      return p;
    };
    const PARAMS = ['frequency', 'detune', 'gain', 'Q', 'pan', 'playbackRate', 'delayTime', 'threshold', 'knee', 'ratio', 'attack', 'release', 'offset'];
    const node = (kind) => {
      const name = kind + '#' + (++nodes);
      log.push(r4(t()) + ' new ' + name);
      const n = { __name: name, context: ctx, channelCount: 2, numberOfOutputs: 1 };
      for (const k of PARAMS) n[k] = param(name, k, 0);
      n.connect = (d) => { log.push(r4(t()) + ' ' + name + '->' + (d && d.__name || 'param')); return d; };
      n.disconnect = () => {};
      for (const m of ['start', 'stop', 'setPeriodicWave']) n[m] = (...a) => { log.push(r4(t()) + ' ' + name + '.' + m + '(' + fmt(a) + ')'); };
      n.addEventListener = () => {};
      let type = 'sine', buffer = null, curve = null;
      Object.defineProperty(n, 'type', { get: () => type, set: (v) => { type = v; log.push(r4(t()) + ' ' + name + '.type=' + v); } });
      Object.defineProperty(n, 'buffer', { get: () => buffer, set: (v) => { buffer = v; log.push(r4(t()) + ' ' + name + '.buffer=' + (v ? v.__name : null)); } });
      Object.defineProperty(n, 'curve', { get: () => curve, set: (v) => { curve = v; log.push(r4(t()) + ' ' + name + '.curve=[' + (v ? v.length : 0) + ']'); } });
      n.loop = false; n.onended = null;
      return n;
    };
    this.__name = 'ctx';
    this.sampleRate = 48000;
    this.state = 'running';
    Object.defineProperty(this, 'currentTime', { get: t });
    this.destination = node('destination');
    this.listener = {};
    this.resume = () => Promise.resolve();
    this.suspend = () => Promise.resolve();
    this.close = () => Promise.resolve();
    this.addEventListener = () => {};
    for (const k of ['Oscillator', 'Gain', 'BiquadFilter', 'BufferSource', 'StereoPanner', 'DynamicsCompressor', 'Convolver', 'Delay', 'WaveShaper', 'Analyser', 'Panner', 'ConstantSource', 'ChannelMerger', 'ChannelSplitter', 'IIRFilter', 'MediaElementSource']) {
      this['create' + k] = () => node(k.toLowerCase());
    }
    let bufs = 0;
    this.createBuffer = (ch, len, rate) => { const name = 'buffer#' + (++bufs); log.push(r4(t()) + ' new ' + name + '(' + ch + ',' + len + ')'); const data = Array.from({ length: ch }, () => new Float32Array(len)); return { __name: name, length: len, sampleRate: rate, numberOfChannels: ch, duration: len / rate, getChannelData: (i) => data[i] }; };
    this.createPeriodicWave = () => ({ __name: 'wave' });
    this.decodeAudioData = () => Promise.reject(new Error('no audio in the golden pages'));
  }
  window.AudioContext = window.webkitAudioContext = FakeAudio;
  window.OfflineAudioContext = FakeAudio;
  // ---------- for the runner ----------
  window.__golden = {
    log,
    pending,
    get now() { return T; },
    async settle() { for (let i = 0; i < 400; i++) { runTimers(); frame(); await idle(); if (!pending() && !frames.length) break; if (i > 3 && !pending()) break; } },
    async step(n = 1, ms = 1000 / 60) { for (let i = 0; i < n; i++) { await idle(); to(T + ms); frame(); } await idle(); },
    async at(t) { to(t); frame(); await idle(); },
  };
})();`;
}
