// A stand-in for omp's CLI, for the tests of what malkuth asks it for a session's skills: an `omp` first on PATH
// that logs each call's arguments and working directory and answers from the reply set by reply(), or exits 1 (as
// omp does on an error) when there is none. (No tests in here: node --test runs it, as everything under test/,
// and finds none.)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/** Put the fake first on PATH. */
export function fakeOmp() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-fake-omp-'));
  const log = path.join(dir, 'calls.jsonl');
  const repliesFile = path.join(dir, 'replies.json');
  fs.writeFileSync(path.join(dir, 'omp'), `#!${process.execPath}
const fs = process.getBuiltinModule('node:fs');
const args = process.argv.slice(2);
fs.appendFileSync(${JSON.stringify(log)}, JSON.stringify({ args, cwd: process.cwd() }) + '\\n');
let reply;
try { reply = JSON.parse(fs.readFileSync(${JSON.stringify(repliesFile)}, 'utf8')); } catch {}
if (reply == null) { process.stderr.write('fake omp: no reply\\n'); process.exit(1); }
process.stdout.write(JSON.stringify(reply) + '\\n');
`, { mode: 0o755 });
  const before = process.env.PATH;
  process.env.PATH = `${dir}:${before || ''}`;
  return {
    /** What every call answers: the body (sent as JSON), or nothing (the default) to fail as an omp that can't. */
    reply(body) { fs.writeFileSync(repliesFile, JSON.stringify(body)); },
    /** Every call's arguments and working directory since the last clear(), in order. */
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