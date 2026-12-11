import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { lookFor } from '../public/app/look.js';
import { THEMES } from '../public/themes/index.js';

const css = fs.readFileSync(new URL('../public/style.css', import.meta.url), 'utf8');
const html = fs.readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');

test('panel colours: dark and light are what they say, system follows the desktop, anything else stays dark', () => {
  assert.equal(lookFor('dark', true), 'dark');
  assert.equal(lookFor('light', false), 'light');
  assert.equal(lookFor('system', true), 'light');
  assert.equal(lookFor('system', false), 'dark');
  assert.equal(lookFor(undefined, true), 'dark');
  assert.equal(lookFor('sepia', true), 'dark');
});

test('panel colours: the Options menu offers each look lookFor knows', () => {
  const select = html.match(/<select name="look"[^>]*>([\s\S]*?)<\/select>/);
  assert.ok(select, 'a Panel colours select in the Options menu');
  const values = [...select[1].matchAll(/<option value="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(values, ['dark', 'light', 'system']);
});

// A token set to itself (`--hi: var(--hi)`) is invalid, and so is every rule that uses it: the borders and fills
// it should have drawn vanish without an error anywhere. The default palette lost its lines that way once.
test('style.css: no custom property is defined in terms of itself', () => {
  const selfRef = [...css.matchAll(/(--[\w-]+)\s*:([^;{}]*)/g)].filter(([, name, value]) => new RegExp(`var\\(\\s*${name}\\s*[,)]`).test(value));
  assert.deepEqual(selfRef.map((m) => m[0].trim()), []);
});

// The light look names its panels in each rule that sets their colours: one left off a list keeps the dark text of
// another family's palette, or the light text of the dark one, on a light ground.
const PANELS = '#hud, #roster, #box-rail, .panel, #launch, #options, #keys-sheet, #tooltip, #lot-pop, #toast, #banner, #build-pick';

test('style.css: every light palette dresses the same panels', () => {
  const palettes = [...css.matchAll(/(:root\[data-look="light"\][^{]*?) :is\((#hud, [^)]*)\) \{\n\s*(?:color-scheme|--)/g)];
  assert.ok(palettes.length >= 5, "the base palette, the plain one, the city, Warcraft Town's Human, the park");
  for (const [, root, list] of palettes) assert.equal(list, PANELS, root);
});

test('style.css: every theme family has a light palette of its own, or takes the plain one', () => {
  const families = new Set(Object.values(THEMES).map((t) => t.family || t.id));
  const own = new Set([...css.matchAll(/:root\[data-look="light"\]\[data-family="([\w-]+)"\] :is\(#hud, /g)].map((m) => m[1]));
  const plain = css.match(/:root\[data-look="light"\]:not\(([^)]*)\) :is\(#hud, /);
  assert.ok(plain, 'a plain light palette, for the families without their own');
  const excluded = new Set([...plain[1].matchAll(/data-family="([\w-]+)"/g)].map((m) => m[1]));
  for (const f of families) {
    if (excluded.has(f)) assert.ok(own.has(f), `${f} is left out of the plain light palette, so it needs its own`);
  }
});

test('the shortcut sheet lists Shift+L, and the chat header has its switch', async () => {
  const { renderKeys } = await import('../public/keys.js');
  assert.match(renderKeys('select'), /Shift.*L.*panels light \/ dark/);
  assert.match(html, /<button id="p-light"/);
});
