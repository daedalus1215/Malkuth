// The app's modules call what they import: a function another of public/'s modules exports, called bare in a module
// that neither imports it nor makes its own, throws only when that line runs (the Day tab's renderDay and renderWeek,
// dropped from app/chrome.js's import with the lists' rewrite). Read as text, so nothing runs: no DOM needed.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.join(import.meta.dirname, '..', 'public');
const files = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
  const p = path.join(dir, d.name);
  if (d.isDirectory()) return d.name === 'vendor' ? [] : files(p);
  return d.name.endsWith('.js') ? [p] : [];
});
const ALL = files(ROOT);
const APP = [path.join(ROOT, 'app.js'), ...files(path.join(ROOT, 'app'))]; // (the app's own wiring: where a dropped import hides)
// each module's code with its comments and its quoted strings blanked ('…:has(…)' is no call)
const src = new Map(ALL.map((f) => [f, fs.readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\/|(?<!:)\/\/[^\n]*/g, ' ').replace(/'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"/g, "''")]));

/** The names a module exports (export function/const/class, and export { a, b as c }). */
function exportsOf(s) {
  const out = new Set();
  for (const m of s.matchAll(/export\s+(?:async\s+)?(?:function\*?|const|let|class)\s+([\w$]+)/g)) out.add(m[1]);
  for (const m of s.matchAll(/export\s*\{([^}]*)\}/g)) for (const p of m[1].split(',')) { const n = p.trim().split(/\s+as\s+/).pop(); if (n) out.add(n); }
  return out;
}
/** The names a module has of its own or brings in: imports, declarations, parameters and destructurings, roughly. */
function knownIn(s) {
  const out = new Set();
  for (const m of s.matchAll(/import\s*\{([^}]*)\}/g)) for (const p of m[1].split(',')) { const n = p.trim().split(/\s+as\s+/).pop(); if (n) out.add(n); }
  for (const m of s.matchAll(/import\s+(?:\*\s+as\s+)?([\w$]+)/g)) out.add(m[1]);
  for (const m of s.matchAll(/(?:function\*?|class)\s+([\w$]+)/g)) out.add(m[1]);
  for (const m of s.matchAll(/(?:const|let|var)\s+([\w$]+)/g)) out.add(m[1]);
  for (const m of s.matchAll(/(?:const|let|var|for\s*\()\s*[{[]([^=]*?)[}\]]\s*(?:=|of|in)/g)) for (const n of m[1].match(/[\w$]+/g) || []) out.add(n);
  for (const m of s.matchAll(/\(([^()]*)\)\s*(?:=>|\{)/g)) for (const n of m[1].match(/[\w$]+/g) || []) out.add(n);
  for (const m of s.matchAll(/([\w$]+)\s*=>/g)) out.add(m[1]);
  for (const m of s.matchAll(/([\w$]+)\s*=(?![=>])/g)) out.add(m[1]); // (a default, or a name destructured with one)
  return out;
}

test('every bare call in the app\'s modules to a name public/ exports is imported or made there', () => {
  const exported = new Set(ALL.flatMap((f) => [...exportsOf(src.get(f))]));
  const missing = [];
  for (const f of APP) {
    const s = src.get(f);
    const known = knownIn(s);
    for (const m of s.matchAll(/(?<![\w$.'"`])([\w$]+)\s*\(/g)) {
      const n = m[1];
      if (!exported.has(n) || known.has(n)) continue;
      const line = s.slice(s.lastIndexOf('\n', m.index) + 1, m.index);
      if (/^\s*(?:async\s+|static\s+|get\s+|set\s+|\*\s*)?$/.test(line) && /^[\w$]+\s*\([^)]*\)\s*\{/.test(s.slice(m.index))) continue; // (a method of its own: name(…) {)
      missing.push(`${path.relative(ROOT, f)}: ${n}`);
    }
  }
  assert.deepEqual([...new Set(missing)], []);
});

test('every relative import in public/ resolves to a file that exists', () => {
  // A wrong path (drawer.js once imported '../util.js', which is not there) 404s in the browser
  // and takes the whole module graph down with it, while node tests that never import the module pass.
  const missing = [];
  for (const f of ALL) {
    const raw = fs.readFileSync(f, 'utf8');
    for (const m of raw.matchAll(/\bfrom\s+['"](\.[^'"]+)['"]|^\s*import\s+['"](\.[^'"]+)['"]/gm)) {
      const spec = m[1] || m[2];
      if (!fs.existsSync(path.resolve(path.dirname(f), spec))) missing.push(`${path.relative(ROOT, f)}: ${spec}`);
    }
  }
  assert.deepEqual(missing, []);
});
