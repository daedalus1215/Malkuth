// The park's people on Field guide's Figure (PARK.md: Art style, Figures): guests, staff and subagents in their
// kits, posed as Park flow has them and facing any way round; what guests carry and their umbrellas held at the
// Figure's hands and head; a tool call's float as a token; and the strips, as they were, under Blender renders.
import test from 'node:test';
import assert from 'node:assert/strict';
import { iso } from '../public/draw.js';
import { setDarkness } from '../public/fieldguide/dim.js';
import { POSES, rig, bodyOf, kitOf, drawFlat, figureBox, clearBakes } from '../public/fieldguide/figure.js';
import { setArt } from '../public/themes/park/js/art.js';
import { HEIGHT, STRIDE_PHASE, STAFF_KIT, HARD_HAT, guestKit, bandKit, facingOf, DIR_FACING, planOf, sideOf, awayOf,
  drawGuestFigure, guestPoints, turnedAway, drawStaffFigure, drawSubagentFigure } from '../public/themes/park/js/people.js';
import { drawGuest } from '../public/themes/park/js/gate.js';
import { drawCarry } from '../public/themes/park/js/carry.js';
import { umbrella, setRain } from '../public/themes/park/js/rain.js';
import { MINION_OFF, drawMinions, particle } from '../public/themes/park/js/agents.js';
import { drawToken, fieldFloat } from '../public/themes/park/js/floats.js';
import { MINION_OFF as WORLD_MINION_OFF } from '../public/world.js';
import { THEMES } from '../public/themes/index.js';
import { setClock } from './park-setup.js';

// a canvas that draws nothing, and keeps each call with its arguments and the colours it was made with
const recorder = () => {
  const calls = [];
  const o = { calls, globalAlpha: 1, getTransform: () => null };
  return new Proxy(o, {
    get: (t, k) => {
      if (k in t) return t[k];
      return (...a) => calls.push([k, a, t.fillStyle, t.strokeStyle]);
    },
    set: (t, k, v) => ((t[k] = v), true),
  });
};
const fills = (c) => new Set(c.calls.filter(([k]) => k === 'fill').map((x) => x[2]));
const guestAt = (o = {}) => ({ x: 4, y: 6, hx: 1, hy: 0, sp: 0.61, ph: 1.3, moving: false, mode: 'roam', color: '#3f6fd8', born: 3, ...o });

test('park people: a guest is posed as Park flow has it, facing the way it heads at any angle', () => {
  setClock(10);
  const walk = planOf(guestAt({ moving: true, ph: 2.5, hx: 0.6, hy: 0.8 }));
  assert.equal(walk.pose, 'walk');
  assert.equal(walk.phase, 2.5 * STRIDE_PHASE, 'its stride: 4 of the strips\' walk frames to one');
  assert.equal(walk.facing, Math.atan2(0.8, 0.6), 'continuous, not one of four');
  assert.equal(planOf(guestAt({ mode: 'queue' })).pose, 'queue', 'in line and still: queueing');
  assert.equal(planOf(guestAt({ mode: 'queue', moving: true })).pose, 'walk', 'moving up the line: walking');
  assert.equal(planOf(guestAt({ mode: 'stay', face: [0, 1] })).pose, 'sit', 'at a bench: sat');
  assert.equal(planOf(guestAt({ mode: 'stay' })).pose, 'stand', 'anywhere else it stays: standing');
  assert.equal(planOf(guestAt({ moving: true }), false).pose, 'stand', 'a visitor told it stands: standing');
  // a queue's sway goes by the clock, each guest its own
  setClock(11);
  assert.notEqual(planOf(guestAt({ mode: 'queue' })).phase, planOf(guestAt({ mode: 'queue', sp: 0.7 })).phase);
});

test('park people: facing, the side it looks to and its back to you', () => {
  assert.equal(facingOf(1, 0), 0);
  assert.equal(facingOf(0, 0), Math.PI / 2, 'no heading: toward you');
  assert.deepEqual(DIR_FACING.map((f) => sideOf(f)), [1, 1, -1, -1], "the strips' sides (dirOf's 0 and 1 to the right)");
  assert.deepEqual(DIR_FACING.map((f) => awayOf(f)), [false, true, true, false], "the strips' backs (dirOf's 1 and 2)");
  assert.equal(turnedAway(guestAt({ hx: -1, hy: -0.2 })), true);
});

test('park people: kits: a guest in its own shirt, staff in hi-vis, a hard hat and a hammer, a subagent in its band', () => {
  const g = guestAt({ color: '#e0623e' });
  assert.deepEqual(guestKit(g), { top: '#e0623e' });
  assert.equal(guestKit(g), guestKit({ ...g }), 'the same kit object each time (its bakes found by it)');
  assert.deepEqual(guestKit({ ...g, holding: { kind: 'workshop' } }), { top: '#e0623e', hat: HARD_HAT }, 'a hard hat bought: worn');
  assert.ok(STAFF_KIT.vest && STAFF_KIT.hat && STAFF_KIT.holds === 'hammer');
  assert.deepEqual(bandKit('#2aa39a'), { top: '#2aa39a' });
});

test('park people: guests, staff and subagents are drawn as the Figure, 22px, in their kits', () => {
  setDarkness(0);
  clearBakes();
  const c = recorder();
  drawGuestFigure(c, guestAt({ color: '#9a4fd0' }), 100, 100);
  assert.ok(fills(c).has('#9a4fd0'), 'its shirt');
  const tops = c.calls.filter(([k]) => k === 'ellipse').map(([, a]) => a[1] - a[3]);
  assert.ok(Math.min(...tops) < 100 - HEIGHT + 2 && Math.min(...tops) > 100 - HEIGHT - 6, 'about 22px tall');
  const s = recorder();
  drawStaffFigure(s, 50, 50, 1, { t: 3.2, k: 1, mode: 'hammer' });
  for (const col of [STAFF_KIT.vest, STAFF_KIT.hat]) assert.ok(fills(s).has(col), `staff wear ${col}`);
  assert.ok(s.calls.some(([k, , , st]) => k === 'stroke' && st === '#8a5a32'), 'and swing a hammer');
  const m = recorder();
  drawSubagentFigure(m, 0, 0, { t: 1, seed: 2, band: '#e6b422' });
  assert.ok(fills(m).has('#e6b422'), "a subagent: its chat's band");
});

test('park people: under Field guide a guest is the Figure; under Blender renders, its strip', () => {
  setRain(0);
  const g = guestAt({ color: '#4aa84a' });
  setArt('fieldguide');
  const f = recorder();
  drawGuest(f, g);
  assert.ok(fills(f).has('#4aa84a'), 'drawn: its shirt');
  // off the canvas: not drawn at all (the world draws every guest each frame, wherever it's looking)
  const off = recorder();
  off.canvas = { width: 100, height: 100 };
  off.getTransform = () => ({ a: 2, b: 0, c: 0, d: 2, e: 5000, f: 0 });
  drawGuest(off, g);
  assert.equal(off.calls.length, 0, 'off the canvas: nothing');
  off.getTransform = () => ({ a: 2, b: 0, c: 0, d: 2, e: -Math.round(iso(g.x, g.y)[0] * 2) + 50, f: -Math.round(iso(g.x, g.y)[1] * 2) + 50 });
  drawGuest(off, g);
  assert.ok(off.calls.length > 0, 'on it: drawn');
  setArt('blender');
  const b = recorder();
  drawGuest(b, g);
  assert.ok(!fills(b).has('#4aa84a'), 'no Figure: the strip (none loaded here, so only its shadow)');
});

test("park people: what a guest carries and its umbrella are held at the Figure's hand and over its head", () => {
  setClock(5);
  for (const facing of [[1, 0], [0, 1], [-1, 0], [0, -1], [0.6, -0.8]]) {
    const g = guestAt({ hx: facing[0], hy: facing[1], moving: true, holding: { kind: 'icecream', at: 0, until: 100, color: '#f6d6e0' } });
    const [x, y] = iso(g.x, g.y);
    const at = guestPoints(g, x, y);
    const hand = (at.handR[0] - at.handL[0]) * at.side >= 0 ? at.handR : at.handL;
    const c = recorder();
    drawCarry(c, g, x, y, null, true, 'all', at);
    const cone = c.calls.find(([k]) => k === 'moveTo');
    assert.ok(Math.abs(cone[1][0] - (hand[0] - 1.3)) < 1e-9 && Math.abs(cone[1][1] - (hand[1] - 1)) < 1e-9, `its cone in its hand, facing ${facing}`);
    const u = recorder();
    umbrella(u, { ...g, sp: 0.5, born: 0 }, x, y, null, true, at);
    const stick = u.calls.filter(([k]) => k === 'moveTo' || k === 'lineTo').slice(0, 2).map(([, a]) => a);
    if (!stick.length) continue; // (that one has no umbrella)
    assert.ok(Math.abs(stick[0][1] - (at.head[1] - 2)) < 1e-9, 'its canopy over its head');
    assert.deepEqual(stick[1], hand, 'its stick down to its hand');
  }
  // a balloon over its head, its string from its hand; a hard hat: the Figure's own
  const g = guestAt({ holding: { kind: 'balloons', at: 0, until: null, color: '#e0623e' } });
  const at = guestPoints(g, 0, 0);
  const c = recorder();
  drawCarry(c, g, 0, 0, null, false, 'over', at);
  const balloon = c.calls.find(([k]) => k === 'ellipse');
  assert.ok(balloon[1][1] < at.head[1], 'the balloon over its head');
  const hat = recorder();
  drawCarry(hat, { ...g, holding: { kind: 'workshop', at: 0, until: null } }, 0, 0, null, false, 'all', at);
  assert.equal(hat.calls.length, 0, 'no hat drawn over it: it wears its own');
});

test("park people: subagents: under Field guide the theme's own, in their chat's band; else the world's", () => {
  assert.deepEqual(MINION_OFF, WORLD_MINION_OFF, "where the world puts them");
  const park = THEMES.park;
  setArt('blender');
  assert.equal(park.drawMinions, undefined, 'Blender renders: the world draws them');
  setArt('fieldguide');
  assert.equal(park.drawMinions, drawMinions);
  const c = recorder();
  drawMinions(c, { gx: 3, gy: 4, seed: 1, a: {} }, { t: 2, band: '#d0507a', subs: [1, 2, 3, 4, 5] });
  assert.ok(fills(c).has('#d0507a'), "in its chat's band");
  assert.ok(c.calls.some(([k, a]) => k === 'fillText' && a[0] === '+2'), 'and how many more');
  setArt('blender');
});

test("park people: a tool call's float under Field guide: its glyph on a token, lit on its left, in its own ink", () => {
  const c = recorder();
  drawToken(c, '$', '#7ee2a0');
  assert.ok(c.calls.some(([k, , f]) => k === 'fillRect' && f === '#7ee2a0'), 'its colour, lit on its left');
  const text = c.calls.find(([k]) => k === 'fillText');
  assert.equal(text[1][0], '$');
  assert.notEqual(text[2], '#7ee2a0', 'the glyph in its ink, darker');
  // no canvas to make it on (here): the glyph alone, as it was
  const p = { x: 1, y: 2, g: '$', c: '#7ee2a0', font: '10px mono' };
  assert.deepEqual(fieldFloat(p), p);
  setArt('fieldguide');
  const e = { gx: 2, gy: 2, a: { vs: 'tool' } };
  assert.ok(particle(e, 'shell').g, 'a float still (its token only where there is a canvas)');
  setArt('blender');
});

test("park people: a figure's bake box fits every pose it's drawn in, each pose's own", () => {
  for (const pose of POSES) {
    const [l, u, r, d] = figureBox(HEIGHT, pose);
    for (const holds of [null, 'hammer']) for (let f = 0; f < 16; f++) for (let p = 0; p < 16; p++) {
      const body = bodyOf(`g${p}`);
      const fg = rig(body, { pose, phase: p * 0.4, facing: (f / 16) * Math.PI * 2, holds });
      const c = recorder();
      drawFlat(c, 0, 0, fg, body, kitOf({ holds, hat: '#f2c230', vest: '#ff8a1e' }), HEIGHT);
      for (const [k, a] of c.calls) {
        if (k === 'roundRect') assert.ok(a[0] >= -l && a[0] + a[2] <= r && a[1] >= -u && a[1] + a[3] <= d, `${pose} ${k} ${a}`);
        if (k === 'ellipse') assert.ok(a[0] - a[2] >= -l && a[0] + a[2] <= r && a[1] - a[3] >= -u && a[1] + a[3] <= d, `${pose} ${k} ${a}`);
      }
    }
  }
  assert.deepEqual(figureBox(HEIGHT), figureBox(HEIGHT, 'hammer'), 'any pose: room for the hammer');
});
