// Town flow's Ambience (public/townflow/ambience.js, sound.js): at most one every 20 to 40 seconds, none while a status
// chime or a responder's cue plays (one due waits), a scheduled bell on its hour all the same, and City's list empty.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ambience, UNDER_BUS } from '../public/townflow/ambience.js';
import { voicesOf, hushed } from '../public/townflow/sound.js';

const H = 3600e3;
const local = (t) => ((t / H) % 24 + 24) % 24; // (the clock as UTC hours, for the test)

test('occasional ones: at most one every 20 to 40 seconds, about 6 dB under the bus', () => {
  const a = ambience([{ kind: 'peddler', where: () => ({ gx: 1, gy: 2 }) }], { seed: 7 });
  const at = [];
  for (let t = 0; t <= 600e3; t += 250) for (const c of a.tick(t, null, { local })) at.push([t, c]);
  assert.ok(at.length >= 600 / 40 - 1 && at.length <= 600 / 20, `${at.length} in ten minutes`);
  for (let i = 1; i < at.length; i++) {
    const gap = at[i][0] - at[i - 1][0];
    assert.ok(gap >= 20e3 && gap <= 40e3 + 250, `gap ${gap}`);
  }
  assert.ok(Math.abs(20 * Math.log10(at[0][1].level) + 6) < 1e-9);
  assert.equal(at[0][1].level, UNDER_BUS);
  assert.deepEqual(at[0][1].at, { gx: 1, gy: 2 });
});

test('one only when it can be heard (by day, after dark, zoomed in)', () => {
  const a = ambience([{ kind: 'watch', when: (c) => c.dark > 0.5 }], { seed: 3 });
  let n = 0;
  for (let t = 0; t <= 300e3; t += 250) n += a.tick(t, null, { local, dark: 0 }).length;
  assert.equal(n, 0, 'none by day');
  for (let t = 300e3; t <= 600e3; t += 250) n += a.tick(t, null, { local, dark: 1 }).length;
  assert.ok(n > 0, 'some after dark');
});

test('none while a status chime or a responder\'s cue plays: one due waits till it\'s done', () => {
  let hush = false;
  const a = ambience([{ kind: 'creak' }], { seed: 5, hushed: () => hush });
  let first = null;
  for (let t = 0; t <= 60e3 && first == null; t += 250) if (a.tick(t, null, { local }).length) first = t;
  hush = true;
  let during = 0;
  let t = first;
  for (; t <= first + 120e3; t += 250) during += a.tick(t, null, { local }).length;
  assert.equal(during, 0, 'nothing while it plays');
  hush = false;
  assert.equal(a.tick(t, null, { local }).length, 1, 'the one due comes as soon as it\'s done');
});

test('a scheduled bell rings on its hours whatever the spacing, and waits out a chime', () => {
  let hush = false;
  const a = ambience([{ kind: 'bell', hours: [6, 18] }, { kind: 'creak' }], { seed: 9, hushed: () => hush });
  const rung = [];
  for (let t = 5 * H; t <= 19 * H; t += 1000) for (const c of a.tick(t, null, { local })) if (c.kind === 'bell') rung.push(t);
  assert.deepEqual(rung, [6 * H, 18 * H], 'at dawn and dusk, on the hour');
  const b = ambience([{ kind: 'bell', hours: [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22] }], { seed: 1, hushed: () => hush });
  b.tick(2 * H - 500, null, { local });
  hush = true;
  assert.deepEqual(b.tick(2 * H, null, { local }), [], 'a chime playing: it waits');
  hush = false;
  assert.equal(b.tick(2 * H + 2000, null, { local })[0].kind, 'bell', 'then rings');
});

test('the voices: a sheet\'s by cue name, silent for one it hasn\'t, and a chime hushes Ambience as long as it goes on', () => {
  const played = [];
  const sound = voicesOf({ done: { len: 1.3, hush: true, play: (au, t0) => played.push(['done', t0]) }, bus: { len: 1, play: () => played.push(['bus']) } });
  const audio = { currentTime: 4 };
  sound(audio, 'fire');
  assert.deepEqual(played, []);
  const now = Date.now();
  sound(audio, 'bus');
  assert.equal(hushed(now + 10), false, 'a bus doesn\'t hush it');
  sound(audio, 'done');
  assert.deepEqual(played, [['bus'], ['done', 4]]);
  assert.equal(hushed(now + 100), true);
  assert.equal(hushed(now + 5000), false);
});

test('City\'s Ambience is empty: nothing, ever', async () => {
  const { AMBIENCE } = await import('../public/themes/city/js/sound.js');
  assert.deepEqual(AMBIENCE, []);
  const a = ambience(AMBIENCE);
  for (let t = 0; t <= 24 * H; t += 60e3) assert.deepEqual(a.tick(t, null, { local }), []);
});
