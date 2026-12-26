// A stand-in for opencode's CLI, for the tests of what malkuth asks its background service: an `opencode` first on
// PATH that logs each call's arguments and answers `opencode api <method> <path>` from replies set by exact path (the
// query string included, as sent), so a call that asks the wrong path gets nothing back. A call it has no reply for
// exits 1, as the real CLI does when its service isn't answering. (No tests in here: node --test runs it, as
// everything under test/, and finds none.)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/**
 * Put the fake first on PATH. With `tmux`, also a `tmux` that knows no sessions and starts none (for launch(), which
 * wants one). lib/tmux.js keeps the PATH it found when it was loaded, so install this before importing it.
 */
export function fakeOpencode({ tmux = false } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-fake-opencode-'));
  const log = path.join(dir, 'calls.jsonl');
  const repliesFile = path.join(dir, 'replies.json');
  const replies = {};
  fs.writeFileSync(path.join(dir, 'opencode'), `#!${process.execPath}
const fs = process.getBuiltinModule('node:fs');
const args = process.argv.slice(2);
fs.appendFileSync(${JSON.stringify(log)}, JSON.stringify(args) + '\\n');
let replies = {};
try { replies = JSON.parse(fs.readFileSync(${JSON.stringify(repliesFile)}, 'utf8')); } catch {}
if (args[0] === 'models' && typeof replies.models === 'string') { process.stdout.write(replies.models); process.exit(0); }
const body = args[0] === 'api' ? replies[args[1] + ' ' + args[2]] : undefined;
if (body == null) { process.stderr.write('fake opencode: nothing for ' + args.slice(0, 3).join(' ') + '\\n'); process.exit(1); }
if (body.__error) {
  process.stdout.write(JSON.stringify(body.__error.body) + '\\n');
  const phrase = { 400: 'Bad Request', 404: 'Not Found', 409: 'Conflict', 500: 'Internal Server Error' }[body.__error.status];
  process.stderr.write('HTTP ' + body.__error.status + (phrase ? ' ' + phrase : '') + '\\n');
  process.exit(1);
}
process.stdout.write(JSON.stringify(body) + '\\n');
`, { mode: 0o755 });
  if (tmux) fs.writeFileSync(path.join(dir, 'tmux'), '#!/bin/sh\nexit 1\n', { mode: 0o755 });
  const before = process.env.PATH;
  process.env.PATH = `${dir}:${before || ''}`;
  return {
    /** What `api <method> <path>` answers: a body (sent as JSON), or null to fail as a service that isn't answering. */
    reply(method, p, body) {
      replies[`${method} ${p}`] = body;
      fs.writeFileSync(repliesFile, JSON.stringify(replies));
    },
    /** An HTTP error: JSON on stdout and the status on stderr, as the real CLI reports it. */
    fail(method, p, status, body) {
      replies[`${method} ${p}`] = { __error: { status, body } };
      fs.writeFileSync(repliesFile, JSON.stringify(replies));
    },
    /** What `opencode models` prints (its text), or null to fail. */
    cliModels(text) {
      replies.models = text;
      fs.writeFileSync(repliesFile, JSON.stringify(replies));
    },
    /** Every call's arguments since the last clear(), in order. */
    calls() {
      let text = '';
      try { text = fs.readFileSync(log, 'utf8'); } catch { /* none yet */ }
      return text.split('\n').filter(Boolean).map((l) => JSON.parse(l));
    },
    clear() { fs.rmSync(log, { force: true }); },
    restore() {
      process.env.PATH = before;
      fs.rmSync(dir, { recursive: true, force: true });
    },
  };
}
