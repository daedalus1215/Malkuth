// Rain in the park (PARK.md: Rain): some days, by the date, in showers that come and go; never in winter.
import test from 'node:test';
import assert from 'node:assert/strict';
import park from '../public/themes/park.js';
import { rainAt, RAIN_DAYS, setWeather } from '../public/themes/park/js/rain.js';

const at = (y, m, d, h = 12) => new Date(y, m - 1, d, h).getTime();

test('rain: always or never, as Options → Weather says; and never in winter, which has its snow', () => {
  assert.equal(rainAt(at(2026, 5, 1), 'spring', 'rain'), 1);
  assert.equal(rainAt(at(2026, 5, 1), 'spring', 'dry'), 0);
  assert.equal(rainAt(at(2026, 12, 1), 'winter', 'rain'), 0, 'winter: snow, not rain');
  park.setSeason({ weather: 'rain' });
  assert.equal(rainAt(at(2026, 5, 1), 'spring'), 1, 'the Options\' choice');
  park.setSeason({ weather: 'monsoon' });
  assert.equal(rainAt(at(2026, 5, 1), 'spring'), 1, 'nothing else');
  setWeather('day');
});

test('rain: by the day, about as many rainy days as the season has, the same for every page', () => {
  for (const season of ['spring', 'summer', 'autumn']) {
    let wet = 0;
    const days = 400;
    for (let i = 0; i < days; i++) {
      const d0 = new Date(2026, 0, 1 + i).getTime(); // (by the calendar: a day's 24 hours from 24 hours on would drift over a clock change)
      // (a day with any rain: a look every ten minutes)
      if (Array.from({ length: 144 }, (_, k) => rainAt(d0 + k * 600e3, season, 'day')).some((r) => r > 0)) wet++;
    }
    const share = wet / days;
    assert.ok(Math.abs(share - RAIN_DAYS[season]) < 0.08, `${season}: ${share} of days`);
  }
  assert.equal(rainAt(at(2026, 4, 9, 15), 'spring', 'day'), rainAt(at(2026, 4, 9, 15), 'spring', 'day'), 'the same each time');
});

test('rain: a rainy day\'s showers come and go, easing in and out, never jumping', () => {
  // find a rainy spring day
  let d0 = at(2026, 3, 1, 0);
  const wetDay = (d) => Array.from({ length: 144 }, (_, k) => rainAt(d + k * 600e3, 'spring', 'day')).some((r) => r > 0);
  for (let i = 1; !wetDay(d0); i++) d0 = new Date(2026, 2, 1 + i).getTime();
  let prev = rainAt(d0, 'spring', 'day');
  let full = false;
  let dry = false;
  for (let s = 10; s < 86400; s += 10) {
    const r = rainAt(d0 + s * 1000, 'spring', 'day');
    assert.ok(r >= 0 && r <= 1);
    assert.ok(Math.abs(r - prev) <= 10 / 90 + 1e-9, `no jump at ${s} s: ${prev} to ${r}`);
    if (r === 1) full = true;
    if (r === 0) dry = true;
    prev = r;
  }
  assert.ok(full && dry, 'showers, and dry spells between');
});
