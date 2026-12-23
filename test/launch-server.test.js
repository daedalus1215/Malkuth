// /api/launch/options end to end on a scratch box: omp and pi's own catalogs fill the dialog, and an opencode
// environment list replaces its service's. Nothing here touches the live server: an ephemeral port and scratch state.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import http from 'node:http';
import { spawn } from 'node:child_process';

const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-launch-server-'));
const HOME = path.join(tmp, 'home');
const BIN = path.join(tmp, 'bin');
const LOG = path.join(tmp, 'catalogs.log');
for (const d of [HOME, BIN]) fs.mkdirSync(d, { recursive: true });

fs.writeFileSync(path.join(BIN, 'omp'), `#!${process.execPath}
const fs = process.getBuiltinModule('node:fs');
fs.appendFileSync(${JSON.stringify(LOG)}, 'omp\\n');
process.stdout.write(JSON.stringify({ models: [
  { provider: 'anthropic', id: 'sonnet', selector: 'anthropic/sonnet' },
  { provider: 'local', id: 'qwen' },
] }) + '\\n');
`, { mode: 0o755 });
fs.writeFileSync(path.join(BIN, 'pi'), `#!${process.execPath}
const fs = process.getBuiltinModule('node:fs');
fs.appendFileSync(${JSON.stringify(LOG)}, 'pi\\n');
process.stdout.write('provider  model  context  max-out\\nollama    llama  128K     16K\\n');
`, { mode: 0o755 });
fs.writeFileSync(path.join(BIN, 'opencode'), `#!${process.execPath}
const args = process.argv.slice(2);
if (args[0] === 'api' && args[2] === '/api/model') {
  process.stdout.write(JSON.stringify({ data: [{ providerID: 'service', modelID: 'other' }] }) + '\\n');
} else if (args[0] === 'models') {
  process.stdout.write('service/other\\n');
} else process.exit(1);
`, { mode: 0o755 });

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const freePort = () => new Promise((resolve) => {
  const s = net.createServer();
  s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => resolve(port)); });
});
const get = (port, p) => new Promise((resolve, reject) => {
  http.get({ host: '127.0.0.1', port, path: p }, (res) => {
    let text = '';
    res.setEncoding('utf8');
    res.on('data', (c) => { text += c; });
    res.on('end', () => {
      try { resolve({ status: res.statusCode, body: JSON.parse(text) }); }
      catch { resolve({ status: res.statusCode, body: text }); }
    });
  }).on('error', reject);
});

test('server: /api/launch/options fills and caches omp/pi catalogs, and respects the opencode env list', async (t) => {
  const port = await freePort();
  assert.notEqual(port, 4747);
  const env = {
    ...process.env,
    PATH: `${BIN}:${process.env.PATH}`,
    HOME,
    XDG_STATE_HOME: path.join(tmp, 'state'),
    XDG_DATA_HOME: path.join(tmp, 'data'),
    MALKUTH_OUTPOSTS: '',
    MALKUTH_OPENCODE_MODELS: 'mine/opencode',
  };
  delete env.MALKUTH_OMP_MODELS;
  delete env.MALKUTH_PI_MODELS;
  const server = spawn(process.execPath, [path.join(root, 'server.js'), '--port', String(port), '--host', '127.0.0.1'], {
    cwd: root, env, stdio: ['ignore', 'pipe', 'pipe'],
  });
  let output = '';
  server.stdout.on('data', (c) => { output += c; });
  server.stderr.on('data', (c) => { output += c; });
  t.after(() => { server.kill('SIGKILL'); fs.rmSync(tmp, { recursive: true, force: true }); });

  let up = false;
  for (let i = 0; i < 200; i++) {
    try { if ((await get(port, '/api/version')).status === 200) { up = true; break; } } catch { /* not up yet */ }
    await sleep(100);
  }
  assert.equal(up, true, `scratch server did not start:\n${output}`);

  const first = await get(port, '/api/launch/options');
  assert.equal(first.status, 200, first.body.error || output);
  const models = (id) => first.body.harnesses.find((h) => h.id === id).models;
  assert.deepEqual(models('omp'), ['anthropic/sonnet', 'local/qwen']);
  assert.deepEqual(models('pi'), ['ollama/llama']);
  assert.deepEqual(models('opencode'), ['mine/opencode'], 'the service list does not replace an explicit env list');

  const second = await get(port, '/api/launch/options');
  assert.deepEqual(second.body.harnesses.find((h) => h.id === 'omp').models, ['anthropic/sonnet', 'local/qwen']);
  const calls = fs.readFileSync(LOG, 'utf8').trim().split('\n').sort();
  assert.deepEqual(calls, ['omp', 'pi'], 'the second options answer comes from the five-minute cache');
});
