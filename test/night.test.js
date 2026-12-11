// The park after dark (PARK.md: Night): the time of day by your clock, and what's lit in the dark.
import test from 'node:test';
import assert from 'node:assert/strict';
import park from '../public/themes/park.js';
import { nightAt, hourNow, pool, POOLS, setDark } from '../public/themes/park/js/night.js';
import { ENTS } from '../public/themes/park/js/rides.js';
import { S } from '../public/themes/park/js/sprites.js';
import { setArt, DEFAULT_ART } from '../public/themes/park/js/art.js';
import { daylight, setWall } from './park-setup.js';


test('night: dark from nine to five, light by day, dusk and dawn between and warm', () => {
  for (const h of [0, 2, 4.9, 21, 23.5]) assert.equal(nightAt(h).night, 1, `${h}:00 is night`);
  for (const h of [7, 10, 12, 15, 17.9]) assert.deepEqual([nightAt(h).night, h > 8 && h < 17.5 ? 0 : nightAt(h).warm >= 0], [0, h > 8 && h < 17.5 ? 0 : true], `${h}:00 is day`);
  const dusk = nightAt(19.5);
  assert.ok(dusk.night > 0.4 && dusk.night < 0.6, `half dark at half past seven: ${dusk.night}`);
  assert.ok(dusk.warm > 0.7, 'and warm');
  const dawn = nightAt(6);
  assert.ok(dawn.night > 0.4 && dawn.night < 0.6 && dawn.warm > 0.6, 'dawn the same, the other way');
  assert.equal(nightAt(12).warm, 0, 'midday: neither');
  // (the clock's hour, by the time of day the park has)
  setWall(new Date(2026, 10, 24, 22, 30).getTime());
  assert.equal(hourNow(), 22.5);
  setWall(null);
});

test('night: Options → Time of day, always day or by the clock', () => {
  park.setSeason({ daylight: 'day' });
  assert.equal(daylight(), 'day');
  park.setSeason({ daylight: 'clock' });
  assert.equal(daylight(), 'clock');
  park.setSeason({ daylight: 'noon' });
  assert.equal(daylight(), 'clock', 'nothing else');
});

test('night: pools of light go down only after dark, and a chat\'s ride is floodlit in its colour while it runs', (t) => {
  const ctx = { getTransform: () => 'm', drawImage() {}, globalAlpha: 1, imageSmoothingEnabled: false, save() {}, restore() {} };
  setArt('blender'); // (the ride's Blender strip, floodlit; no canvas here to draw it live)
  t.after(() => setArt(DEFAULT_ART));
  POOLS.length = 0;
  setDark({ night: 0, warm: 0 });
  pool(ctx, 10, 10, 'lamp');
  assert.equal(POOLS.length, 0, 'none by day');
  setDark({ night: 1, warm: 0 });
  pool(ctx, 10, 10, 'lamp');
  assert.deepEqual(POOLS.map((p) => [p.kind, p.x, p.y, p.k]), [['lamp', 10, 10, 1]]);
  // a chat's open ride, its turn running: its colour; idle, the plain floodlight, dimmer
  S.meta = { carousel: { kind: 'ride', stages: 8, fps: 8, run: 2, frames: ['idle', 'run0', 'run1'], index: { idle: 0, run0: 1, run1: 2 }, w: 10, h: 10, ax: 5, ay: 9 } };
  S.state = 'ready';
  S.base = { carousel: {} };
  S.tinted.set('carousel#3f6fd8', {}); // (its colour's strip, made already: no canvas here)
  const e = { id: 'n', gx: 5, gy: 5, seed: 0, a: { key: 'n', startedAt: 1, vs: 'tool' }, prompts: [Date.now() - 3600e3] };
  for (const [vs, want] of [['tool', ['#3f6fd8', 1]], ['idle', ['ride', 0.55]]]) {
    POOLS.length = 0;
    e.a.vs = vs;
    park.drawStation(ctx, e, { vs, t: 0, band: '#3f6fd8' });
    const p = POOLS.find((x) => x.kind === want[0]);
    assert.ok(p, `${vs}: ${want[0]} (${JSON.stringify(POOLS.map((x) => x.kind))})`);
    assert.equal(p.k, want[1]);
  }
  ENTS.clear();
  setDark({ night: 0, warm: 0 });
  POOLS.length = 0;
});
