// The expanded reading view: its buttons fold into a ⋯ menu so the chat is left for reading (public/panel.js,
// public/index.html, public/style.css).
import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';

const html = fs.readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
const css = fs.readFileSync(new URL('../public/style.css', import.meta.url), 'utf8');
const js = fs.readFileSync(new URL('../public/panel.js', import.meta.url), 'utf8');

test('expanded reading view: the header has a ⋯ menu button, shown only there', () => {
  assert.match(html, /<button id="p-overflow"[^>]*aria-haspopup="menu"[^>]*>⋯<\/button>/);
  assert.match(css, /\.panel\.reading \.p-head-btns > :not\(#p-overflow\) \{ display: none; \}/);
  assert.match(js, /this\.overflowBtn\.hidden = view !== 'wide'/);
});

test('expanded reading view: the tab and composer buttons fold away, leaving the message box', () => {
  assert.match(css, /\.panel\.reading \.p-tabs > label, \.panel\.reading \.p-tabs > \.p-font,\s*\n\.panel\.reading \.keys-row, \.panel\.reading \.compose-row > \.c-attach \{ display: none; \}/);
  assert.match(css, /#panel-menu \{/);
  assert.match(js, /overflowHtml\(\)/);
  assert.match(js, /line\('shrink', 'Shrink'/);
  assert.match(js, /pm-keys/);
});
