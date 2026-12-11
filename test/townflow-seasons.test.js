// Town flow's seasons (spec §17; Japan spec §2.2: keeps.seasons, the third optional feature): a sheet that keeps them
// sees the season (the calendar, the Options' choice, ?season=) and its snow in winter, and its theme takes the
// Options' Season; one that doesn't is always summer, has no snow and no setSeason; wearing one after the other
// clears the snow.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { townTheme, FEATURES } from '../public/townflow/theme.js';
import { wear } from '../public/townflow/index.js';
import { SEASONS, seasonOn, setSeason, seasonNow, seasonsKept, turnSeason, snowFalls, snowIn, keepSeasons } from '../public/townflow/seasons.js';
import { update } from '../public/townflow/light.js';
import { snow } from '../public/fieldguide/snow.js';

const SNOW = '#eef3f8';
const LOOK = { night: [0.3, 0.4, 0.6], dusk: null, snow: SNOW, sky: { day: ['#000', '#000', '#000'], dusk: ['#000', '#000', '#000'], night: ['#000', '#000', '#000'] } };
/** A sheet with every core feature (nothing in them but a backdrop key), keeping seasons or not. */
const sheetOf = (id, seasons) => ({
  id, label: id, states: {}, labels: {}, keeps: { railway: false, supply: false, ...(seasons == null ? {} : { seasons }) },
  features: Object.fromEntries(FEATURES.map((f) => [f, f === 'pulse' ? { backdropKey: () => 'ground' } : {}])),
});
const SEASONAL = sheetOf('test.seasonal', true), PLAIN = sheetOf('test.plain'), OFF = sheetOf('test.off', false);
const at = (y, m, d = 15) => new Date(y, m, d, 12);

test('the calendar: the northern year, winter from December through February', () => {
  const by = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((m) => seasonOn(at(2026, m), 'calendar', null));
  assert.deepEqual(by, ['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter']);
  assert.equal(seasonOn(at(2026, 6), 'winter', null), 'winter', "the Options' choice over the calendar");
  assert.equal(seasonOn(at(2026, 6), 'winter', 'spring'), 'spring', '?season= over both');
  assert.equal(seasonOn(at(2026, 6), 'calendar', 'monsoon'), 'summer', 'an unknown ?season= is ignored');
  assert.deepEqual(SEASONS, ['spring', 'summer', 'autumn', 'winter']);
});

test('a sheet that keeps seasons sees the season, its snow in winter, and takes the Options\' Season', () => {
  const theme = townTheme(SEASONAL);
  assert.equal(typeof theme.setSeason, 'function', 'the Options\' Season section shows for it');
  theme.activate();
  assert.equal(seasonsKept(), true);
  theme.setSeason({ season: 'winter', snow: 'falling' });
  assert.equal(seasonNow(), 'winter');
  assert.equal(theme.backdropKey({ cam: { z: 1 } }), 'ground|winter', 'its ground laid again when the season turns');
  update(LOOK);
  assert.equal(snow(), SNOW, 'the look\'s snow lies in winter');
  assert.equal(snowFalls(), true);
  theme.setSeason({ snow: 'still' });
  assert.equal(snowFalls(), false, 'In winter: snow lies, none falls');
  assert.equal(snow(), SNOW, '…and still lies');
  for (const s of ['spring', 'summer', 'autumn']) {
    theme.setSeason({ season: s });
    update(LOOK);
    assert.equal(seasonNow(), s);
    assert.equal(snow(), null, `no snow in ${s}`);
  }
  theme.setSeason({ season: 'calendar', snow: 'falling' });
  assert.equal(turnSeason(at(2026, 0)), 'winter', 'by the calendar: January');
  assert.equal(turnSeason(at(2026, 3)), 'spring', 'and turned with the page open: April');
});

test('a sheet that keeps none (no keeps.seasons, or false) is always summer: no snow, no setSeason', () => {
  for (const sheet of [PLAIN, OFF]) {
    const theme = townTheme(sheet);
    assert.equal(theme.setSeason, undefined, `${sheet.id}: no Season section`);
    setSeason({ season: 'winter' }); // (as the Options would, were it shown: it isn't)
    theme.activate();
    assert.equal(seasonsKept(), false);
    assert.equal(seasonNow(), 'summer');
    assert.equal(turnSeason(at(2026, 0)), 'summer', 'January too');
    update(LOOK);
    assert.equal(snow(), null, 'no snow, even with a look that has one');
    assert.equal(snowIn(LOOK), null);
    assert.equal(snowFalls(), false);
    assert.equal(theme.backdropKey({ cam: { z: 1 } }), 'ground', 'its backdrop key as it was');
  }
});

test('wearing a sheet that keeps none after one that keeps them clears the snow', () => {
  setSeason({ season: 'winter', snow: 'falling' });
  wear(SEASONAL);
  update(LOOK);
  assert.equal(snow(), SNOW);
  wear(PLAIN);
  update(LOOK);
  assert.equal(snow(), null);
  assert.equal(seasonNow(), 'summer');
  wear(SEASONAL);
  assert.equal(seasonNow(), 'winter', 'worn again: its season back at once');
  keepSeasons(false);
  setSeason({ season: 'calendar' });
});
