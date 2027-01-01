// A stand-in for malkuth's server, for the golden images: it serves public/ as the server does, and its stream opens
// with the made-up map (fixture.mjs) and then stays quiet. Nothing is read from or written to anyone's state, and
// no real agent ever shows, so it can't touch the live map (4747) and every run sees the same town.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { events, feeds } from './fixture.mjs';

const PUBLIC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../public');
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json',
  '.mp3': 'audio/mpeg', '.flac': 'audio/flac', '.ogg': 'audio/ogg', '.ttf': 'font/ttf',
};

function serveStatic(pathname, res) {
  let rel;
  try { rel = pathname === '/' ? 'index.html' : decodeURIComponent(pathname).replace(/^\/+/, ''); } catch { rel = ''; }
  const file = path.resolve(PUBLIC, rel);
  if (!rel || !file.startsWith(PUBLIC + path.sep)) { res.writeHead(404); res.end('not found'); return; }
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404); res.end('not found'); return; }
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(buf);
  });
}

/** Starts the stub on port (0: any free one). Resolves to { port, close, zone } (zone(z): the next streams' zones over the fixture's, null for its own). */
export function start(port = 0) {
  const streams = new Set();
  let zones = null;
  let withArea = false;
  let withSupply = false;
  let withRailway = false;
  let withHistory = false; // (gamma and delta holding many older sessions: the history shots, #208)
  let withPieces = false; // (Matter's pieces placed: the matter pieces shots, #210)
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    const p = url.pathname;
    let m;
    if (p === '/api/stream') {
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache', connection: 'keep-alive' });
      res.write(`retry: 60000\n\n${events(zones, { area: withArea, supply: withSupply, railway: withRailway, history: withHistory, pieces: withPieces }).map(([k, v]) => `event: ${k}\ndata: ${JSON.stringify(v)}\n\n`).join('')}event: golden-ready\ndata: {}\n\n`); // (the last: the page's stream is loaded once it's heard, freeze.mjs)
      streams.add(res);
      req.on('close', () => streams.delete(res));
      return;
    }
    // (prototype malkuth#138: each agent's scripted transcript, so the tiled-pin and full-bleed variants have
    // real last lines; ?after=seq behaves as the real server's does)
    if ((m = p.match(/^\/api\/agents\/([^/]+)\/feed$/)) && req.method === 'GET') {
      const f = feeds().get(decodeURIComponent(m[1]));
      const after = Number(url.searchParams.get('after') || 0);
      res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
      res.end(JSON.stringify({ epoch: f?.epoch ?? 'stub', reset: false, seq: f?.seq ?? 0, events: f ? f.events.filter((e) => e.seq > after) : [] }));
      return;
    }
    if (p.startsWith('/api/')) { // (anything else the page asks or tells: taken, and nothing kept)
      req.resume();
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(req.method === 'GET' ? '{}' : '{"ok":true}');
      return;
    }
    serveStatic(p, res);
  });
  return new Promise((resolve) => server.listen(port, '127.0.0.1', () => resolve({
    port: server.address().port,
    zone: (z) => { zones = z || null; },
    area: (on) => { withArea = !!on; },
    supply: (on) => { withSupply = !!on; },
    railway: (on) => { withRailway = !!on; },
    history: (on) => { withHistory = !!on; },
    pieces: (on) => { withPieces = !!on; },
    close: () => new Promise((r) => { for (const s of streams) s.destroy(); server.close(r); }),
  })));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) { // (run on its own: node tools/golden/stub.mjs [port], to look at it)
  const { port } = await start(Number(process.argv[2] || 0));
  console.log(`golden stub on http://127.0.0.1:${port}/?theme=city`);
}
