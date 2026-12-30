// A reply's markdown (public/panel.js md): tables become real tables, links become links, and everything stays safe.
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

test('markdown: a quoted table renders inside its copyable quote block', () => {
  const html = md('> | a | b |\n> | --- | --- |\n> | 1 | 2 |');
  assert.match(html, /<div class="cpy"><blockquote><div class="md-table-wrap"><table>/);
  assert.match(html, /<td>1<\/td><td>2<\/td>/);
});
