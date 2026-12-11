// The park's Art style from the address (?art=): it wins over the one chosen, for the visit. (Its own file, as the
// address is read once, as art.js loads.)
import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.location = { search: '?art=fieldguide' };
const { artStyle, fieldGuide, setArt } = await import('../public/themes/park/js/art.js');

test('park art: ?art= overrides the Art style chosen in Options', () => {
  assert.equal(artStyle(), 'fieldguide');
  setArt('blender'); // (the one saved: still there for the next visit, but ?art= has this one)
  assert.equal(fieldGuide(), true);
});
