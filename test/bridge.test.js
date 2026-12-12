// malkuth-bridge:file
// The bridge from grigori, Malkuth's old name: temporary, and this file goes whole with it once every box has moved.
// grigori's state folder is copied to malkuth's only while nothing holds the port, village.json as memory.json less the
// town's dead keys, and grigori's folder is left as it was; the browser's grigori.* keys are copied to malkuth.* once,
// boxVillage as boxMap, less the dead keys, and left as they were; and the hub's requests carry both headers.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import http from 'node:http';
import { PassThrough } from 'node:stream';
import { spawn } from 'node:child_process';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-bridge-'));
process.env.XDG_STATE_HOME = path.join(tmp, 'state'); // (nothing here may reach a real state folder)
const { bridgeState } = await import('../lib/state.js');
const { bridgeKeys, DEAD_KEYS } = await import('../public/app/util.js');
const { Outposts, parseOutposts } = await import('../lib/outposts.js');

/** Listens on an ephemeral port on loopback (never 4747); resolves to the server, listening. */
const listen = (server) => new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
const close = (server) => new Promise((resolve) => server.close(resolve));

/** Every path under dir, with what it is: a file's bytes and mtime, a folder, or something else (a socket). */
function snapshot(dir) {
  const out = {};
  for (const rel of fs.readdirSync(dir, { recursive: true }).map(String).sort()) {
    const s = fs.lstatSync(path.join(dir, rel));
    out[rel] = s.isFile() ? { file: fs.readFileSync(path.join(dir, rel), 'base64'), mtime: s.mtimeMs, mode: s.mode }
      : s.isDirectory() ? { dir: true, mode: s.mode } : { other: true };
  }
  return out;
}

/** A grigori state folder as an old box has it, under a folder of its own; returns { home, from, to, sock }. */
async function grigoriState(name) {
  const home = path.join(tmp, name);
  const from = path.join(home, 'grigori');
  fs.mkdirSync(path.join(from, 'days/outposts/studio'), { recursive: true });
  fs.mkdirSync(path.join(from, 'uploads'));
  fs.mkdirSync(path.join(from, 'outposts'), { mode: 0o700 });
  fs.writeFileSync(path.join(from, 'village.json'), JSON.stringify({
    version: 1, updatedAt: 1765400000000, live: {}, ended: {}, sleepers: { 'claude:s1': { key: 'claude:s1' } }, rested: {},
    lots: { '/p/a': { keptAt: 1 } }, names: { 'claude:s1': 'kept' }, joins: {}, splits: [], terms: {}, groups: {},
    towns: { date: '2026-12-10', lots: { '/p/a': { at: {} } }, troops: { 'troop:1': { id: 'troop:1' } }, brally: { '/p/a|hall': [1, 2] },
      rally: { '/p/a': [3, 4] }, slots: { '/p/a': 2 }, rides: { 'claude:s1': [5, 6] }, park: { opened: '2026-11-22', items: {}, takings: {} } },
  }));
  fs.writeFileSync(path.join(from, 'orders.json'), '{"claude:s1":["next"]}');
  fs.writeFileSync(path.join(from, 'days/2026-12-10.json'), '{"date":"2026-12-10"}');
  fs.writeFileSync(path.join(from, 'days/2026-12-10.md'), '# 2026-12-10\nRead by grigori from the agents\' own session logs.\n');
  fs.writeFileSync(path.join(from, 'days/outposts/studio/2026-12-10.json'), '[]');
  fs.writeFileSync(path.join(from, 'uploads/a.png'), Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 1, 2]));
  // a tunnel's socket, made again each run: never copied (where the path's short enough for one)
  const sock = path.join(from, 'outposts/studio.sock');
  const tunnel = sock.length < 100 ? await new Promise((resolve) => { const s = net.createServer(); s.listen(sock, () => resolve(s)); }) : null;
  return { home, from, to: path.join(home, 'malkuth'), tunnel };
}

test('bridge, state: copied only while the port is free, village.json as memory.json less the town\'s dead keys', async (t) => {
  const { home, from, to, tunnel } = await grigoriState('copy');
  t.after(() => tunnel?.close());
  const before = snapshot(from);
  const holder = await listen(net.createServer());
  t.after(() => holder.close()); // (closed already, unless an assertion failed first)
  const { port } = holder.address();
  assert.notEqual(port, 4747);

  assert.equal(await bridgeState({ port, host: '127.0.0.1', from, to }), 'held', 'the port is held: grigori still running');
  assert.equal(fs.existsSync(to), false, 'nothing copied while the port is held');
  await close(holder);

  assert.equal(await bridgeState({ port, host: '127.0.0.1', from, to }), 'copied', 'the port is free: copied');
  assert.deepEqual(fs.readdirSync(home).sort(), ['grigori', 'malkuth'], 'no copy left half made beside it');
  assert.equal(fs.existsSync(path.join(to, 'village.json')), false, 'village.json is memory.json now');
  const mem = JSON.parse(fs.readFileSync(path.join(to, 'memory.json'), 'utf8'));
  const old = JSON.parse(fs.readFileSync(path.join(from, 'village.json'), 'utf8'));
  for (const k of ['lots', 'troops', 'brally', 'date']) assert.ok(k in old.towns, `the old town has ${k}`);
  for (const k of ['lots', 'troops', 'brally', 'date']) assert.equal(k in mem.towns, false, `the town's ${k} is left behind`);
  const { date, lots, troops, brally, ...live } = old.towns;
  assert.deepEqual(mem.towns, live, 'the rest of the town comes as it was');
  assert.deepEqual({ ...mem, towns: null }, { ...old, towns: null }, 'and the rest of the memory, the lots kept on the map with it');

  for (const f of ['orders.json', 'days/2026-12-10.json', 'days/2026-12-10.md', 'days/outposts/studio/2026-12-10.json', 'uploads/a.png']) {
    assert.deepEqual(fs.readFileSync(path.join(to, f)), fs.readFileSync(path.join(from, f)), `${f} copied as it is`);
  }
  if (tunnel) assert.equal(fs.existsSync(path.join(to, 'outposts/studio.sock')), false, 'a tunnel\'s socket isn\'t copied');
  assert.deepEqual(snapshot(from), before, 'grigori\'s folder is as it was');
});

test('bridge, state: nothing once malkuth\'s folder is there, or with no grigori folder', async () => {
  const { from, to, tunnel } = await grigoriState('again');
  tunnel?.close();
  const before = snapshot(from);
  const free = await listen(net.createServer());
  const { port } = free.address(); // (an ephemeral port, free again: nothing here gets as far as asking)
  await close(free);
  fs.mkdirSync(to);
  fs.writeFileSync(path.join(to, 'memory.json'), '{"version":1}');
  assert.equal(await bridgeState({ port, from, to }), 'none', 'malkuth\'s is there already: never copied over it');
  assert.equal(fs.readFileSync(path.join(to, 'memory.json'), 'utf8'), '{"version":1}');
  assert.deepEqual(fs.readdirSync(to), ['memory.json']);
  assert.deepEqual(snapshot(from), before);

  const bare = path.join(tmp, 'fresh');
  assert.equal(await bridgeState({ port, from: path.join(bare, 'grigori'), to: path.join(bare, 'malkuth') }), 'none', 'a fresh box');
  assert.equal(fs.existsSync(bare), false, 'and nothing made');
});

test('bridge, state: a start that finds the port held stops before it makes malkuth\'s state folder', async (t) => {
  // Learned moving the live box: the held start went on (its outposts made their folder in malkuth's) till the port
  // failed it, so the start that got the port found the folder there, skipped the copy and came up with no memory.
  const { home, from, to, tunnel } = await grigoriState('held');
  tunnel?.close();
  const before = snapshot(from);
  const holder = await listen(net.createServer());
  t.after(() => holder.close());
  const { port } = holder.address();
  assert.notEqual(port, 4747);
  // an outpost reached over ssh, whose tunnel makes its socket's folder in malkuth's as it starts; the ssh is a stand-in
  // that fails at once, so nothing here reaches the network
  const bin = path.join(home, 'bin');
  fs.mkdirSync(bin);
  fs.writeFileSync(path.join(bin, 'ssh'), '#!/bin/sh\nexit 255\n', { mode: 0o755 });

  const server = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'server.js');
  // the command line's settings win over the .env this box keeps (lib/env.js), and HOME is a bare one
  const child = spawn(process.execPath, [server, '--port', String(port), '--host', '127.0.0.1', '--outposts', 'far'], {
    env: { ...process.env, HOME: home, XDG_STATE_HOME: home, PATH: `${bin}${path.delimiter}${process.env.PATH}` },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  t.after(() => child.kill('SIGKILL'));
  let out = '';
  child.stdout.on('data', (c) => { out += c; });
  child.stderr.on('data', (c) => { out += c; });
  const code = await new Promise((resolve) => child.on('exit', (c) => resolve(c)));

  assert.notEqual(code, 0, `the held start fails:\n${out}`);
  assert.match(out, new RegExp(`port ${port} is taken`));
  assert.equal(fs.existsSync(to), false, `nothing made in malkuth's state folder:\n${out}`);
  assert.deepEqual(snapshot(from), before, 'grigori\'s folder is as it was');
  await close(holder);
  assert.equal(await bridgeState({ port, host: '127.0.0.1', from, to }), 'copied', 'so the start that gets the port copies it');
});

/** A browser's localStorage, as far as the bridge uses it. */
class Storage {
  constructor(entries) { this.m = new Map(Object.entries(entries)); }
  get length() { return this.m.size; }
  key(i) { return [...this.m.keys()][i] ?? null; }
  getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }
  setItem(k, v) { this.m.set(k, String(v)); }
  removeItem(k) { this.m.delete(k); }
  entries() { return Object.fromEntries(this.m); }
}

test('bridge, browser: grigori.* copied to malkuth.* once, boxVillage as boxMap, less the dead keys, and left as it was', () => {
  for (const k of ['buildMode', 'buildModeMoved', 'troops', 'brally', 'wear', 'wear-paths', 'planet']) assert.ok(DEAD_KEYS.includes(k), `${k} is dead`);
  for (const k of ['music', 'musicVol', 'responses']) assert.equal(DEAD_KEYS.includes(k), false, `${k} stays for Fantasy`);
  const live = {
    'grigori.theme': '"city"', 'grigori.soundVol': '0.5', 'grigori.music': 'true', 'grigori.musicVol': '0.25', 'grigori.responses': 'false',
    'grigori.plots': '{"/p/a":[1,0]}', 'grigori.rally': '{"/p/a":[3,4]}', 'grigori.boxVillage': '"all"', 'grigori.bannerHidden': 'sig-1',
    'grigori.japan.edo.palette': '"B"', 'grigori.wc3town.race': '"human"', 'grigori.wc3town.human.hall': '"rings"',
    'grigori.city.sites': '{}', 'grigori.park.rides': '{}',
  };
  const dead = Object.fromEntries(DEAD_KEYS.map((k) => [`grigori.${k}`, '1']));
  const seed = { ...live, ...dead, 'other.key': 'x' };
  const store = new Storage(seed);

  assert.equal(bridgeKeys(store), Object.keys(live).length);
  const got = store.entries();
  for (const [k, v] of Object.entries(live)) {
    const to = k === 'grigori.boxVillage' ? 'malkuth.boxMap' : k.replace(/^grigori\./, 'malkuth.');
    assert.equal(got[to], v, `${k} as ${to}`);
  }
  assert.equal('malkuth.boxVillage' in got, false, 'boxVillage is boxMap now');
  for (const k of DEAD_KEYS) assert.equal(`malkuth.${k}` in got, false, `${k} is left behind`);
  assert.equal(Object.keys(got).filter((k) => k.startsWith('malkuth.')).length, Object.keys(live).length, 'nothing else');
  for (const [k, v] of Object.entries(seed)) assert.equal(got[k], v, `${k} is as it was`);

  // once: grigori's keys moving on later (a grigori tab still open) don't come again
  store.setItem('grigori.theme', '"park"');
  assert.equal(bridgeKeys(store), 0);
  assert.equal(store.getItem('malkuth.theme'), '"city"');
  assert.equal(bridgeKeys(new Storage({ 'malkuth.theme': '"park"', 'grigori.theme': '"city"' })), 0, 'a browser on malkuth already');
  assert.equal(bridgeKeys(new Storage({})), 0, 'a fresh browser');
});

test('bridge, header: the hub sends x-grigori as well as x-malkuth, asking and passing a page\'s request on', async (t) => {
  const heard = [];
  const outpost = await listen(http.createServer((req, res) => {
    heard.push(req.headers);
    req.resume();
    req.on('end', () => { res.writeHead(200, { 'content-type': 'application/json' }); res.end('{"ok":true}'); });
  }));
  t.after(() => outpost.close());
  const { port } = outpost.address();
  const [o] = new Outposts(parseOutposts(`lan=http://127.0.0.1:${port}`), () => {}).list;
  assert.deepEqual((await o.ask('POST', '/api/x', { a: 1 })).body, { ok: true });
  const res = Object.assign(new PassThrough(), { writeHead() {}, headersSent: false });
  res.resume();
  await new Promise((resolve) => { res.on('end', resolve); o.forward({ method: 'POST', headers: { 'content-type': 'application/json' } }, res, '/api/y', Buffer.from('{}')); });
  assert.equal(heard.length, 2);
  for (const h of heard) {
    assert.equal(h['x-malkuth'], '1');
    assert.equal(h['x-grigori'], '1', 'an outpost still on grigori asks for its own');
  }
});

after(() => fs.rmSync(tmp, { recursive: true, force: true }));
