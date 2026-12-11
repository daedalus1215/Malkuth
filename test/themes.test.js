import test from 'node:test';
import assert from 'node:assert/strict';
import { THEMES, DEFAULT_THEME, themeById } from '../public/themes/index.js';

// What the world, the panels and the app call on a theme. A new theme that misses one of these breaks the page
// the moment someone picks it, so it's checked here instead.
const FUNCTIONS = ['drawSky', 'drawEdges', 'decorAt', 'drawCenter', 'drawLamp', 'drawDecor', 'drawBuilding', 'drawSign',
  'drawStation', 'drawAgent', 'particle', 'drawOverlay', 'drawRings', 'roofColor', 'sound'];
const VOCAB = ['harness', 'state', 'toolIcon', 'bands', 'ground', 'copy'];
const STATES = ['thinking', 'tool', 'responding', 'blocked', 'done', 'idle', 'error', 'asleep'];
const HARNESSES = ['claude', 'omp', 'pi', 'hermes'];
const GROUND = ['grass', 'yard', 'deck', 'path', 'plaza'];

for (const [id, theme] of Object.entries(THEMES)) {
  test(`theme ${id}: implements the whole contract`, () => {
    assert.equal(theme.id, id);
    assert.ok(theme.label);
    for (const f of FUNCTIONS) assert.equal(typeof theme[f], 'function', `${id}.${f}`);
    for (const k of VOCAB) assert.ok(theme[k] && typeof theme[k] === 'object', `${id}.${k}`);
    for (const s of STATES) assert.ok(theme.state[s]?.color && theme.state[s]?.label, `${id}.state.${s}`);
    for (const h of HARNESSES) {
      for (const k of ['body', 'shade', 'light', 'glyph', 'label']) assert.ok(theme.harness[h]?.[k], `${id}.harness.${h}.${k}`);
    }
    for (const g of GROUND) assert.ok(Array.isArray(theme.ground[g]) && theme.ground[g].length, `${id}.ground.${g}`);
    assert.ok(theme.bands.length >= 4, 'enough model colours to tell models apart');
    assert.ok(theme.favicon?.startsWith('data:image/svg+xml'));
  });

  test(`theme ${id}: decor comes with a type the theme can draw`, () => {
    const seen = new Set();
    for (let x = 0; x < 40; x++) for (let y = 0; y < 40; y++) {
      const d = theme.decorAt(x, y, true);
      if (d) seen.add(d.type);
    }
    assert.ok(seen.size >= 2, `varied scenery, got ${[...seen].join(', ') || 'nothing'}`);
  });
}

test('themeById falls back to the default for an unknown name', () => {
  assert.equal(themeById('no-such-theme').id, DEFAULT_THEME);
});
