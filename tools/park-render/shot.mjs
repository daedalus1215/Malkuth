// Screenshots the park theme in the running malkuth with made-up agents, their prompts' buildings at a spread of stages
// (--agents 0: the live agents as they are).
//   node tools/park-render/shot.mjs [--out shot.png] [--agents 12] [--zoom 2] [--focus 0|<agent id>] [--url http://127.0.0.1:4747]
//     [--cycle <secs>]: then every made-up chat's turn flips (a working one finishes with news for you, the rest get a
//     prompt), and the shot's taken that many seconds later: riders spilling out of exits, guests queueing and boarding
//     [--series <n> --every <secs>]: n shots, that many seconds apart (shot-0.png, shot-1.png, ...), to watch it go
//     [--ride <kind>]: every made-up chat's ride that kind (teacups, ferris, ...), each its own key still
//     [--art fieldguide|blender]: the Art style for the visit (as ?art=); [--hour <h>] [--season <s>]: as ?hour=, ?season=
// Needs malkuth running (npm start) and a Chromium, as tools/profile does.
import fs from 'node:fs';
import { launch, fakeMap, args, sleep } from '../profile/browser.mjs';

const opt = args();
const URL0 = opt.url || `http://127.0.0.1:${process.env.MALKUTH_PORT || 4747}`;
const N = Number(opt.agents || 12);
const browser = await launch({ width: Number(opt.width || 1600), height: Number(opt.height || 1000), gpu: false });
try {
  const extra = ['art', 'hour', 'season'].filter((k) => opt[k] != null).map((k) => `&${k}=${encodeURIComponent(opt[k])}`).join('');
  const tab = await browser.page(`${URL0}/?theme=park${extra}`);
  // --agents 0: the live map as it is
  if (N) await tab.ev(fakeMap(N));
  // each chat with its own run of prompts today (0 to 13), the newest sent a few seconds to a few minutes ago, so the
  // busy ones show their newest building at every stage
  if (N) await tab.ev(`(async () => {
    const { hash } = await import('/draw.js');
    const { RIDES } = await import('/themes/park/js/buildings.js');
    const have = RIDES();
    const want = have.findIndex((r) => r.kind === ${JSON.stringify(opt.ride || '')});
    const ents = [...malkuth.world.ents.values()].sort((a, b) => a.id < b.id ? -1 : 1);
    const now = Date.now();
    ents.forEach((e, i) => {
      e.a.startedAt = now - 3600e3; e.a.key = e.id; e.a.asleep = false; // (each its own: the ride and stalls go by it)
      if (want >= 0) for (let k = 0; hash(String(e.a.key)) % have.length !== want; k++) e.a.key = e.id + ':' + k; // (--ride)
      const n = i === 1 ? 32 : (i * 5) % 14; // (the second a long chat: every milestone round its arcade)
      const ago = [5e3, 40e3, 100e3, 400e3][i % 4];
      e.prompts = Array.from({ length: n }, (_, k) => now - ago - (n - 1 - k) * 120e3);
      // and what each turn mostly did, so the stalls show every kind (null: a turn that only talked, a food stall)
      const cats = ['edit', 'shell', 'read', null, 'search', 'web', 'agent', 'plan', 'ask'];
      e.tools = e.prompts.map((_, k) => cats[(i + k) % cats.length]);
    });
  })()`);
  await sleep(2500); // the sprites load, the camera settles
  // --zoom: closer in, on a made-up agent's area (--focus <its number>, or a live agent's id); set twice, as the
  // camera's first fit can land after the first
  const focus = /^\d+$/.test(String(opt.focus ?? 0)) ? `fake:${opt.focus ?? 0}` : String(opt.focus);
  const aim = `(() => {
    const w = malkuth.world;
    const e = w.ents.get(${JSON.stringify(focus)});
    const [x, y] = e ? w.feet(e) : [w.cam.x, w.cam.y];
    w.cam = { x, y: y - 40, z: ${Number(opt.zoom || 1)} };
    if (${!!opt.select}) w.hooks.onSelect?.(${JSON.stringify(focus)}); // --select: picked out, as a click does (its rings, the console)
    w.userMoved = true;
    w.wake?.();
  })()`;
  if (opt.zoom) { await tab.ev(aim); await sleep(500); await tab.ev(aim); }
  await sleep(800);
  if (N && opt.cycle) {
    await tab.ev(`(() => {
      const BUSY = new Set(['thinking', 'tool', 'responding', 'blocked']);
      for (const e of malkuth.world.ents.values()) {
        if (!String(e.id).startsWith('fake:') || e.a.asleep) continue;
        const to = BUSY.has(e.a.vs || e.a.state) ? 'done' : 'tool';
        e.a.state = to === 'done' ? 'idle' : 'tool';
        e.a.vs = to;
        if (to === 'tool') e.a.tool = { name: 'Bash', cat: 'shell', summary: 'cycle' };
      }
      malkuth.world.wake?.();
    })()`);
    await sleep(Number(opt.cycle) * 1000);
  }
  const out = opt.out || 'shot.png';
  const n = Number(opt.series || 1);
  for (let i = 0; i < n; i++) {
    if (i) await sleep(Number(opt.every || 2) * 1000);
    const { data } = await tab.call('Page.captureScreenshot', { format: 'png' });
    const file = n > 1 ? out.replace(/(\.png)?$/, `-${i}.png`) : out;
    fs.writeFileSync(file, Buffer.from(data, 'base64'));
    console.log('saved', file);
  }
} finally {
  await browser.close();
}
