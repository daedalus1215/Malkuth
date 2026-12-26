import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// A fake home with two Hermes profiles (the sticky one isn't the root) and an omp profile, set before lib/ reads HOME.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-launch-'));
process.env.HOME = tmp;
const HROOT = path.join(tmp, '.hermes');
const write = (rel, text) => {
  fs.mkdirSync(path.dirname(path.join(tmp, rel)), { recursive: true });
  fs.writeFileSync(path.join(tmp, rel), text);
};
write('.hermes/config.yaml', 'model:\n  default: example/Local-27B-GGUF:Q4\n  provider: custom\n  base_url: http://127.0.0.1:8000/v1\ndatabase:\n  journal_mode: wal\n');
write('.hermes/profiles/remote/config.yaml', 'model:\n  provider: some-api\n  context_length: 250000\n  default: remote-k2\nfallback_providers: []\n');
fs.mkdirSync(path.join(HROOT, 'profiles/bare'), { recursive: true }); // a profile with no config.yaml of its own
fs.mkdirSync(path.join(HROOT, 'profiles/-bad'), { recursive: true }); // not a name `-p` can take
write('.hermes/active_profile', 'remote\n');
fs.mkdirSync(path.join(tmp, '.omp/profiles/attic'), { recursive: true });

// opencode's service and tmux, stood in for (before lib/tmux.js loads and keeps the PATH it finds)
const { fakeOpencode } = await import('./fake-opencode.js');
const { fakeOmp } = await import('./fake-omp.js');
const oc = fakeOpencode({ tmux: true });

const hermes = await import('../lib/hermes.js');
const { options, argvFor, opencodeModelRef, serviceErrorDetail, launch, parseOmpModels, parsePiModels, fillCatalogModels } = await import('../lib/launch.js');
test.after(() => { oc.restore(); fs.rmSync(tmp, { recursive: true, force: true }); });

test('configModel: a model block\'s default, or an inline model', () => {
  assert.equal(hermes.configModel('model:\n  default: kimi-k2.6\n  provider: x\n'), 'kimi-k2.6');
  assert.equal(hermes.configModel('model:\n  provider: x\n  default: "a/b:c"  # note\nother: 1\n'), 'a/b:c');
  assert.equal(hermes.configModel('model: \'some-model\'\n'), 'some-model');
  // a nested default belongs to something else, and a later top-level default isn't the model's
  assert.equal(hermes.configModel('model:\n  routing:\n    default: nope\n  provider: x\ndefault: nope\n'), null);
  assert.equal(hermes.configModel('agent:\n  default: nope\n'), null);
  assert.equal(hermes.configModel(''), null);
});

test('profiles: the root as "default", each named one, their models and the sticky one', () => {
  assert.deepEqual(hermes.profiles(), {
    names: ['default', 'bare', 'remote'],
    models: { default: 'example/Local-27B-GGUF:Q4', remote: 'remote-k2' },
    active: 'remote',
  });
});

test('options: Hermes lists its profiles and must name one; omp keeps its no-profile default', () => {
  const { harnesses } = options([]);
  const h = harnesses.find((x) => x.id === 'hermes');
  assert.deepEqual(h.profiles, ['default', 'bare', 'remote']);
  assert.equal(h.activeProfile, 'remote');
  assert.equal(h.profileRequired, true);
  assert.equal(h.profileModels.remote, 'remote-k2');
  const omp = harnesses.find((x) => x.id === 'omp');
  assert.deepEqual(omp.profiles, ['attic']);
  assert.equal(omp.profileRequired, false);
  assert.deepEqual(harnesses.find((x) => x.id === 'claude').profiles, []);
});

test('argvFor: a Hermes profile goes before chat and brings its own model', () => {
  assert.deepEqual(argvFor({ harness: 'hermes', profile: 'default', prompt: 'hi' }), ['-p', 'default', 'chat', '-q', 'hi']);
  assert.deepEqual(argvFor({ harness: 'hermes', profile: 'remote', model: 'ignored' }), ['-p', 'remote', 'chat']);
  // no profile (an older page, or no named profiles) is the bare command, as before
  assert.deepEqual(argvFor({ harness: 'hermes', model: 'm1' }), ['chat', '-m', 'm1']);
  assert.deepEqual(argvFor({ harness: 'omp', profile: 'attic', model: 'ignored' }), ['--profile=attic']);
  assert.deepEqual(argvFor({ harness: 'claude', model: 'haiku', name: 'x' }), ['--model', 'haiku', '-n', 'x']);
  assert.deepEqual(argvFor({ harness: 'grok', model: 'grok-4.7', prompt: 'hi' }), ['--trust', '--model', 'grok-4.7', 'hi']);
});

test('argvFor: only profiles that exist, for the harness they belong to', () => {
  assert.throws(() => argvFor({ harness: 'hermes', profile: 'nope' }), /Unknown profile/);
  assert.throws(() => argvFor({ harness: 'hermes', profile: '-bad' }), /Unknown profile/);
  assert.throws(() => argvFor({ harness: 'hermes', profile: 'attic' }), /Unknown profile/);
  assert.throws(() => argvFor({ harness: 'omp', profile: 'remote' }), /Unknown profile/);
  assert.throws(() => argvFor({ harness: 'claude', profile: 'default' }), /Unknown profile/);
  assert.throws(() => argvFor({ harness: 'nope' }), /Unknown harness/);
});

test('opencodeModelRef: provider/model, with an optional #variant', () => {
  assert.deepEqual(opencodeModelRef('anthropic/claude-sonnet-4-5'), { providerID: 'anthropic', modelID: 'claude-sonnet-4-5' });
  assert.deepEqual(opencodeModelRef('openai/gpt-5#high'), { providerID: 'openai', modelID: 'gpt-5', variant: 'high' });
  assert.deepEqual(opencodeModelRef('  opencode/subq-savant-1.4-free '), { providerID: 'opencode', modelID: 'subq-savant-1.4-free' });
  for (const bad of ['noslash', '/model', 'provider/', 'provider/model#', 'has space/model', '']) {
    assert.throws(() => opencodeModelRef(bad), /provider\/model/, bad);
  }
});

test('serviceErrorDetail: the service\'s own words, never the command it ran', () => {
  assert.equal(serviceErrorDetail({ stdout: 'HTTP 404 Not Found\n', stderr: '' }), 'HTTP 404 Not Found');
  assert.equal(serviceErrorDetail({ stdout: '', stderr: 'first line\nsecond line\n' }), 'first line — second line');
  assert.equal(serviceErrorDetail({ stdout: '', stderr: '', code: 1 }), 'its service exited (code 1)');
  assert.equal(serviceErrorDetail({ stdout: '', stderr: '' }), 'its service did not answer');
  assert.ok(!serviceErrorDetail({ stdout: 'oops', stderr: '', message: 'Command failed: /usr/bin/opencode api post … --data {}' }).includes('--data'));
});

test('opencode launch: the model never reaches the TUI argv (2.x refuses --model); options carry no suggestions of their own', () => {
  // the picked model is applied by pre-creating the session (launch()); argv is the prompt only, model or not
  assert.deepEqual(argvFor({ harness: 'opencode', prompt: 'hi' }), ['--prompt', 'hi']);
  assert.deepEqual(argvFor({ harness: 'opencode', model: 'anthropic/claude-sonnet-4-5#high', prompt: 'hi' }), ['--prompt', 'hi']);
  assert.deepEqual(argvFor({ harness: 'opencode', model: 'anthropic/claude-sonnet-4-5' }), []);
  const oc = options([]).harnesses.find((x) => x.id === 'opencode');
  assert.equal(oc.noModel, undefined);
  assert.deepEqual(oc.models, []); // the server fills these from opencode's service
  assert.equal(oc.profileRequired, false);
});

test('opencode launch: the pick is checked against the launch folder\'s own models, as strictly as before', async () => {
  const proj = path.join(tmp, 'proj a&b#c+d');
  fs.mkdirSync(proj, { recursive: true });
  const here = `/api/model?location[directory]=${encodeURIComponent(proj)}`;
  oc.reply('get', '/api/model', { data: [{ providerID: 'opencode', modelID: 'muse' }] }); // the home folder's: never asked
  oc.reply('get', here, { location: { directory: proj }, data: [
    { providerID: 'opencode', modelID: 'muse' },
    { providerID: 'local', modelID: 'proj-only', variants: [{ id: 'fast' }] }, // what the project's opencode.json adds
  ] });
  const go = (model) => launch({ harness: 'opencode', cwd: proj, model, openTerminal: false });
  // offered there: past the check and on to making the session, which the stand-in service refuses
  for (const m of ['local/proj-only', 'local/proj-only#fast', 'local/proj-only#default', 'opencode/muse']) {
    oc.clear();
    await assert.rejects(go(m), /Could not start an opencode session on .*fake opencode: nothing for api post \/api\/session/, m);
    assert.deepEqual(oc.calls().map((a) => a.slice(0, 3).join(' ')), [`api get ${here}`, 'api post /api/session'], m);
  }
  // not offered there: refused before any session is made (provider, model and variant all count)
  for (const m of ['local/nope', 'other/proj-only', 'local/proj-only#slow', 'opencode/muse#fast']) {
    oc.clear();
    await assert.rejects(go(m), /opencode's service doesn't offer/, m);
    assert.deepEqual(oc.calls().map((a) => a.slice(0, 3).join(' ')), [`api get ${here}`], m);
  }
  // the service not answering (or just starting): refused unchecked, before any session is made — a session on a
  // model it doesn't offer leaves the TUI holding its prompt, unsent
  oc.reply('get', here, null);
  oc.clear();
  await assert.rejects(go('local/proj-only'), /didn't list its models, so local\/proj-only couldn't be checked/);
  assert.deepEqual(oc.calls().map((a) => a.slice(0, 3).join(' ')), [`api get ${here}`]);
});

test('parseOmpModels: omp models --json selectors, falling back to provider/id, deduped', () => {
  const out = JSON.stringify({
    models: [
      { provider: 'anthropic', id: 'claude-sonnet-4-5', selector: 'anthropic/claude-sonnet-4-5' },
      { provider: 'local', id: 'unsloth/Qwen3.8-27B-GGUF:UD-Q4_K_M', selector: 'local/unsloth/Qwen3.8-27B-GGUF:UD-Q4_K_M' },
      { provider: 'mimo', id: 'MiMo-V2.6-Distill-Qwen-9B' },
      { provider: 'anthropic', id: 'claude-sonnet-4-5', selector: 'anthropic/claude-sonnet-4-5' },
      { provider: 'broken' },
    ],
  });
  assert.deepEqual(parseOmpModels(out), [
    'anthropic/claude-sonnet-4-5',
    'local/unsloth/Qwen3.8-27B-GGUF:UD-Q4_K_M',
    'mimo/MiMo-V2.6-Distill-Qwen-9B',
  ]);
  assert.deepEqual(parseOmpModels('not json'), []);
  assert.deepEqual(parseOmpModels(''), []);
});

test('parsePiModels: pi --list-models table rows as provider/model, header and warnings skipped', () => {
  const out = [
    'provider  model             context  max-out  thinking  images',
    'ollama    llama3.2:3b       128K     16.4K    no        no',
    'ollama    qwen2.5-coder:7b  128K     16.4K    no        no',
    'anthropic claude-sonnet-4-5 200K     64K      yes       yes',
    '',
  ].join('\n');
  assert.deepEqual(parsePiModels(out), [
    'ollama/llama3.2:3b',
    'ollama/qwen2.5-coder:7b',
    'anthropic/claude-sonnet-4-5',
  ]);
  assert.deepEqual(parsePiModels('Warning: No models available. Use /login to log into a provider via OAuth or API key. See:\n  /home/x/.pi/agent/models.json\nNo models available. Use /login.\n'), []);
  assert.deepEqual(parsePiModels(''), []);
});

test('fillCatalogModels: catalogs merge after recent models; env lists replace them; failures leave recents', async () => {
  const opts = {
    harnesses: [
      { id: 'omp', models: ['recent/model-a'] },
      { id: 'pi', models: ['recent/model-b'] },
      { id: 'claude', models: ['opus'] },
    ],
  };
  const calls = [];
  const fetchers = {
    omp: async () => { calls.push('omp'); return ['catalog/model-c', 'recent/model-a']; },
    pi: async () => { calls.push('pi'); return ['catalog/model-d']; },
  };
  await fillCatalogModels(opts, fetchers);
  assert.deepEqual(opts.harnesses[0].models, ['recent/model-a', 'catalog/model-c']);
  assert.deepEqual(opts.harnesses[1].models, ['recent/model-b', 'catalog/model-d']);
  assert.deepEqual(opts.harnesses[2].models, ['opus']);
  assert.deepEqual(calls.sort(), ['omp', 'pi']);

  process.env.MALKUTH_PI_MODELS = 'mine/model-z';
  try {
    const envOpts = { harnesses: [{ id: 'pi', models: ['mine/model-z'] }] };
    let fetched = false;
    await fillCatalogModels(envOpts, { pi: async () => { fetched = true; return ['catalog/model-d']; } });
    assert.equal(fetched, false);
    assert.deepEqual(envOpts.harnesses[0].models, ['mine/model-z']);
  } finally {
    delete process.env.MALKUTH_PI_MODELS;
  }

  const failOpts = { harnesses: [{ id: 'omp', models: ['recent/model-a'] }] };
  await fillCatalogModels(failOpts, { omp: async () => { throw new Error('down'); } });
  assert.deepEqual(failOpts.harnesses[0].models, ['recent/model-a']);
});

test('ompCatalogModels: a successful catalog is cached, and an expired one is fetched again', async () => {
  const fo = fakeOmp();
  const fresh = await import('../lib/launch.js?omp-catalog-cache');
  try {
    fo.reply({ models: [{ provider: 'anthropic', id: 'sonnet', selector: 'anthropic/sonnet' }] });
    assert.deepEqual(await fresh.ompCatalogModels(), ['anthropic/sonnet']);
    fo.reply({ models: [{ provider: 'openai', id: 'gpt', selector: 'openai/gpt' }] });
    assert.deepEqual(await fresh.ompCatalogModels(), ['anthropic/sonnet'], 'the five-minute cache answers');
    assert.equal(fo.calls().length, 1);
    assert.deepEqual(await fresh.ompCatalogModels({ ttlMs: 0 }), ['openai/gpt']);
    assert.deepEqual(fo.calls().map((c) => c.args), [['models', '--json'], ['models', '--json']]);
  } finally { fo.restore(); }
});

test('ompCatalogModels: a failure is not cached, so the next dialog open retries', async () => {
  const fo = fakeOmp();
  const fresh = await import('../lib/launch.js?omp-catalog-failure');
  try {
    fo.reply(null);
    assert.deepEqual(await fresh.ompCatalogModels(), []);
    fo.reply({ models: [{ provider: 'anthropic', id: 'sonnet', selector: 'anthropic/sonnet' }] });
    assert.deepEqual(await fresh.ompCatalogModels(), ['anthropic/sonnet']);
    assert.equal(fo.calls().length, 2);
  } finally { fo.restore(); }
});

test('ompCatalogModels: an empty answer is cached too, so the next dialog open does not spawn omp', async () => {
  const fo = fakeOmp();
  const fresh = await import('../lib/launch.js?omp-catalog-empty');
  try {
    fo.reply({ models: [] });
    assert.deepEqual(await fresh.ompCatalogModels(), []);
    fo.reply({ models: [{ provider: 'openai', id: 'gpt', selector: 'openai/gpt' }] });
    assert.deepEqual(await fresh.ompCatalogModels(), [], 'the five-minute cache answers, empty and all');
    assert.equal(fo.calls().length, 1);
    assert.deepEqual(await fresh.ompCatalogModels({ ttlMs: 0 }), ['openai/gpt']);
    assert.equal(fo.calls().length, 2);
  } finally { fo.restore(); }
});

test('profiles: none named means no picker, and Hermes starts bare as it always has', () => {
  fs.rmSync(path.join(HROOT, 'profiles'), { recursive: true });
  assert.deepEqual(hermes.profiles(), { names: [], models: {}, active: null });
  assert.deepEqual(options([]).harnesses.find((x) => x.id === 'hermes').profiles, []);
  assert.throws(() => argvFor({ harness: 'hermes', profile: 'default' }), /Unknown profile/);
});
