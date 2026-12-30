// A reply's markdown (public/panel.js md): tables become real tables, links become links, and everything stays safe.
import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { md } from '../public/panel.js';

test('markdown: a pipe table renders as a table with a header, rows and inline formatting', () => {
  const html = md([
    'New PRs to review:',
    '',
    '| Repo | PR | Notes |',
    '| --- | --- | --- |',
    '| ODP | [#444](https://github.com/planetdepos/orbital-docking-protocol/pull/44) | 1.16.0, **you publish it** |',
    '| Lagrange | [#115](https://github.com/planetdepos/lagrange-back-end/pull/115) | `modified_at` check |',
  ].join('\n'));
  assert.match(html, /<div class="md-table-wrap"><table><thead><tr><th>Repo<\/th><th>PR<\/th><th>Notes<\/th><\/tr><\/thead>/);
  assert.match(html, /<td>ODP<\/td><td><a href="https:\/\/github\.com\/planetdepos\/orbital-docking-protocol\/pull\/44" target="_blank" rel="noopener noreferrer">#444<\/a><\/td><td>1\.16\.0, <b>you publish it<\/b><\/td>/);
  assert.match(html, /<td>Lagrange<\/td>.*<td><code>modified_at<\/code> check<\/td>/);
  assert.doesNotMatch(html, /\| --- \|/);
  assert.doesNotMatch(html, /<br><div class="md-table-wrap"|<\/table><\/div><br>/);
});

test('markdown: tables keep the header width, honour alignment, and handle escaped or code pipes', () => {
  const html = md([
    'Name | Left | Center | Right',
    ':--- | :--- | :---: | ---:',
    'a \\| b | `x | y` | short | 3 | extra',
    'only |',
  ].join('\n'));
  assert.match(html, /<th class="ta-left">Left<\/th><th class="ta-center">Center<\/th><th class="ta-right">Right<\/th>/);
  assert.match(html, /<td class="ta-left">a \| b<\/td><td class="ta-left"><code>x \| y<\/code><\/td><td class="ta-center">short<\/td><td class="ta-right">3<\/td>/);
  assert.doesNotMatch(html, /extra/); // extra cells past the header are dropped, as in GFM
  assert.match(html, /<tr><td class="ta-left">only<\/td><td class="ta-left"><\/td><td class="ta-center"><\/td><td class="ta-right"><\/td><\/tr>/); // short rows are padded
});

test('markdown: a separator with the wrong width is left as text, not a table', () => {
  const html = md('a | b\n---\nc');
  assert.doesNotMatch(html, /<table>/);
  assert.equal(html, 'a | b<br>---<br>c');
});

test('markdown: tables inside code fences and inline code stay literal; links are http(s) only', () => {
  const fenced = md('```\n| a | b |\n| --- | --- |\n```');
  assert.match(fenced, /<pre><code>\| a \| b \|\n\| --- \| --- \|<\/code><\/pre>/);
  const html = md('`[x](https://example.com)` and [ok](https://example.com/a) and [no](javascript:alert(1))');
  assert.match(html, /<code>\[x\]\(https:\/\/example\.com\)<\/code> and <a href="https:\/\/example\.com\/a"[^>]*>ok<\/a> and \[no\]\(javascript:alert\(1\)\)/);
});

test('markdown: link URLs may hold balanced parentheses, and unbalanced ones stay text', () => {
  const html = md('[wiki](https://en.wikipedia.org/wiki/Foo_(bar)) and [nested](https://example.com/a_(b_(c))).');
  assert.match(html, /<a href="https:\/\/en\.wikipedia\.org\/wiki\/Foo_\(bar\)" target="_blank" rel="noopener noreferrer">wiki<\/a>/);
  assert.match(html, /<a href="https:\/\/example\.com\/a_\(b_\(c\)\)" target="_blank" rel="noopener noreferrer">nested<\/a>\./);
  assert.doesNotMatch(html, /<\/a>\)/);
  const bad = md('[x](https://example.com/a_(b)');
  assert.equal(bad, '[x](https://example.com/a_(b)');
});

test('markdown: multi-backtick code spans stay in one table cell and render as code', () => {
  const html = md('| ``x|y`` | ok |\n| --- | --- |\n| ``a ` b`` | done |');
  assert.match(html, /<th><code>x\|y<\/code><\/th><th>ok<\/th>/);
  assert.match(html, /<td><code>a ` b<\/code><\/td><td>done<\/td>/);
  assert.match(md('Use ``a ` b`` here'), /Use <code>a ` b<\/code> here/);
});

test('markdown: links and tables get light-look overrides', () => {
  const css = fs.readFileSync(new URL('../public/style.css', import.meta.url), 'utf8');
  assert.match(css, /:root\[data-look="light"\] \.panel \.md \.md-table-wrap \{ background: var\(--hi\); \}/);
  assert.match(css, /:root\[data-look="light"\] \.panel \.md tbody tr:nth-child\(even\) \{ background: var\(--hi\); \}/);
  assert.match(css, /:root\[data-look="light"\] \.panel \.md a, :root\[data-look="light"\] \.panel \.md a:hover \{ color: var\(--ink\); \}/);
});

test('markdown: a quoted table renders inside its copyable quote block', () => {
  const html = md('> | a | b |\n> | --- | --- |\n> | 1 | 2 |');
  assert.match(html, /<div class="cpy"><blockquote><div class="md-table-wrap"><table>/);
  assert.match(html, /<td>1<\/td><td>2<\/td>/);
});
