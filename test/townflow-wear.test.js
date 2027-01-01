// Town flow's wear (public/townflow/index.js, wear.js): City -> Park -> City by setTheme (City's theme wears its sheet
// when it's chosen) leaves nothing of the last wearing behind: no cars, boats, trains, cues or worked-out grid, and
// City's own settings (its roster, its railway and supply) back on. What's kept with the town (built items, looks,
// sites) is the town's, not a cache: it stays.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.XDG_STATE_HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-wear-'));
globalThis.Path2D ??= class { moveTo() {} lineTo() {} closePath() {} rect() {} };
const { setTheme } = await import('../public/world.js');
const { worn } = await import('../public/townflow/index.js');
const { TRAFFIC, LORRIES, CALLS, ROSTER, see, trafficItems } = await import('../public/themes/city/js/traffic.js');
const { BOATS, advanceBoats } = await import('../public/townflow/boats.js');
const { CUES, cue } = await import('../public/townflow/sound.js');
const { roster } = await import('../public/townflow/traffic.js');
const { railKept, keepRailway, adoptTrack, hasTrack } = await import('../public/townflow/rail.js');
const { supplyKept, keepSupply, powerRuns, hearPower } = await import('../public/townflow/power.js');
const { keepSite, siteOf } = await import('../public/townflow/stores.js');
const { adoptItems } = await import('../public/themes/city/js/build.js');

const B = { minX: -16, maxX: 27, minY: -16, maxY: 27 };

test('City -> Park -> City: no stale caches, City\'s settings back on, the town kept', () => {
  setTheme('city');
  assert.equal(worn()?.id, 'city');
  see({ bounds: B, ents: new Map(), cam: { z: 1 } });
  trafficItems(0);
  trafficItems(0.5);
  advanceBoats(0, B, 2, (b) => b);
  advanceBoats(0.5, B, 2, (b) => b);
  cue('bus');
  hearPower({ plots: new Map(), ents: new Map() }, { nodes: [], links: [] }, () => false, new Set());
  adoptItems({ items: { 'item:t': { kind: 'track', at: [3, 3], built: Date.now() } } }, {}); // (track laid, as the town keeps it)
  keepSite('claude:x', { lot: '/p', at: [5, 1], kind: 'glass', crown: 'dome', seed: 3 });
  assert.ok(TRAFFIC.cars.length > 0 && BOATS.list.length > 0 && CUES.length > 0, 'it\'s been running');
  // (a sheet that changes the settings: as another of the flow's would)
  keepRailway(false);
  keepSupply(false);

  setTheme('park');
  setTheme('city');
  assert.equal(worn()?.id, 'city');
  assert.deepEqual(TRAFFIC, { cars: [], n: 0 }, 'the streets empty');
  assert.deepEqual(LORRIES, { cars: [], n: 50000 });
  assert.deepEqual(CALLS, { fleet: [] });
  assert.deepEqual(BOATS, { list: [], n: 0, wait: 0, started: false }, 'the river empty');
  assert.equal(CUES.length, 0, 'nothing left to play');
  assert.equal(roster(), ROSTER, 'City\'s roster');
  assert.equal(railKept(), true, 'City keeps a railway');
  assert.equal(supplyKept(), true, 'and a supply network');
  const runs = powerRuns();
  hearPower({ plots: new Map(), ents: new Map() }, { nodes: [], links: [] }, () => false, new Set());
  assert.equal(powerRuns(), runs + 1, 'the grid worked out afresh');
  assert.equal(hasTrack(3, 3), true, 'the track laid: the town\'s, kept');
  assert.deepEqual(siteOf('claude:x')?.at, [5, 1], 'a finished tower\'s site: kept');
  see({ bounds: B, ents: new Map(), cam: { z: 1 } });
  trafficItems(1);
  assert.ok(TRAFFIC.cars.length > 0, 'and runs again as on a fresh page');
});

test('the flow applies each sheet\'s keeps on wear (#181): one that sets none of its own leaves none of the last behind', async () => {
  const { wear } = await import('../public/townflow/index.js');
  wear({ id: 'a', keeps: { railway: false, supply: false } });
  assert.equal(railKept(), false, 'keeps.railway false: no railway');
  assert.equal(supplyKept(), false, 'keeps.supply false: no supply');
  wear({ id: 'b', wear() {} }); // (a sheet whose own wear says nothing of its keeps, as Matter's doesn't)
  assert.equal(railKept(), true, 'no keeps: a railway, as City\'s rule has it (true unless false)');
  assert.equal(supplyKept(), true, 'and a supply network');
  wear({ id: 'c', keeps: { railway: true, supply: false } });
  assert.deepEqual([railKept(), supplyKept()], [true, false]);
});

test('Matter keeps no railway or supply; City -> Matter -> City puts City\'s back (#181)', async () => {
  const { THEMES } = await import('../public/themes/index.js');
  THEMES.city.setEra('modern');
  setTheme('city');
  assert.deepEqual([railKept(), supplyKept()], [true, true], 'City keeps both');
  for (const era of ['dust', 'cells', 'atoms']) {
    THEMES.matter.setEra(era);
    setTheme('matter');
    assert.equal(worn()?.id, `matter.${era}`);
    assert.deepEqual([railKept(), supplyKept()], [false, false], `${era}: neither`);
  }
  setTheme('city');
  assert.deepEqual([railKept(), supplyKept()], [true, true], 'City\'s own, back');
  THEMES.matter.setEra('dust');
});
