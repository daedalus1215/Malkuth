// Every chat view: its buttons fold into a ⋯ menu so the chat is left for the title, tabs, feed and message box
// (public/panel.js, public/index.html, public/style.css).
import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';

const html = fs.readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
const css = fs.readFileSync(new URL('../public/style.css', import.meta.url), 'utf8');
const js = fs.readFileSync(new URL('../public/panel.js', import.meta.url), 'utf8');

test('chat panel: the header has a ⋯ menu button in every view, and the other header buttons fold into it', () => {
  assert.match(html, /<button id="p-overflow"[^>]*aria-haspopup="menu"[^>]*>⋯<\/button>/);
  assert.doesNotMatch(html, /id="p-overflow"[^>]*\bhidden\b/);
  assert.match(css, /\.panel \.p-head-btns > :not\(#p-overflow\) \{ display: none; \}/);
  assert.doesNotMatch(js, /overflowBtn\.hidden/);
});

test('chat panel: the tab, composer and action buttons fold away, leaving the message box', () => {
  assert.match(css, /\.panel \.p-tabs > label, \.panel \.p-tabs > \.p-font,\s*\n\.panel \.keys-row, \.panel \.compose-row > \.c-attach \{ display: none; \}/);
  assert.match(css, /\.panel \.p-actions \{ display: none; \}/);
  assert.match(html, /<\/div>\s*\n\s*<span id="p-toast"><\/span>/); // feedback stays visible outside the hidden action row
  assert.match(css, /#panel-menu \{/);
  assert.match(js, /overflowHtml\(\)/);
  assert.match(js, /const viewLabel = \{ off: 'Taller', tall: 'Expand', wide: 'Shrink' \}/);
  assert.match(js, /pm-keys/);
});

test('chat panel: the ⋯ menu takes its own keys', () => {
  assert.match(js, /m\.addEventListener\('keydown', \(e\) => \{\s*\n\s*e\.stopPropagation\(\)/);
  assert.match(fs.readFileSync(new URL('../public/app/keyboard.js', import.meta.url), 'utf8'), /closest\?\.\('\[role="menu"\]'\)/);
});
