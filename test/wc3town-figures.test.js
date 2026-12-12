// Warcraft Town's figures (spec §4, §18): their sums. Facing and phase quantised to a frame (4 facings × 8
// phases), the poses' clocks, the frames' bake keys (shared by the eight teams when the team is drawn on at draw time),
// and the skeleton each frame is modelled on: Field guide's Figure rig at the prototype worker's size. (What they look
// like and what drawing 600 costs is measured in the browser: public/themes/wc3town/test-figures.html.)
import test from 'node:test';
import assert from 'node:assert/strict';
import { rig } from '../public/fieldguide/figure.js';
import { lookParts, bakeKey } from '../public/solid/bake-math.js';
import {
  FACINGS, PHASES, K, FIGURE, BUILD, SWING_AT, STRIDE, facingIndex, facingAngle, heading, figureParts, setBytes,
} from '../public/solid/figures-math.js';
import { POSES, KINDS, phaseIndex, phaseClock, frameOf, allFrames, skeleton } from '../public/themes/wc3town/js/human-figures-plan.js';

const close = (a, b, eps = 1e-9) => Math.abs(a - b) < eps;
const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);

test('wc3town figures: 4 facings × 8 phases, the prototype worker\'s scale', () => {
  assert.equal(FACINGS, 4);
  assert.equal(PHASES, 8);
  assert.equal(K, 0.72);
  assert.ok(FIGURE.B > 0 && FIGURE.cy < 0);
  for (const pose of Object.values(POSES)) assert.ok(pose.period === PHASES || pose.period === 1);
  assert.equal(POSES.stand.period, 1, 'standing is still: one frame a facing');
});

test('wc3town figures: a peasant hammers, walks, carries a ladder, lumber or gold, pulls a handcart, and stands; a footman marches and stands', () => {
  assert.deepEqual([...KINDS.peasant].sort(), ['carry', 'gold', 'hammer', 'lumber', 'pull', 'stand', 'walk']);
  assert.deepEqual([...KINDS.footman].sort(), ['stand', 'walk']);
  assert.throws(() => frameOf({ kind: 'footman', pose: 'hammer' }), /doesn't hammer/);
  assert.throws(() => frameOf({ kind: 'grunt', pose: 'walk' }), /no kind/);
});

test('wc3town figures: a facing snaps to the nearest of four, any angle round', () => {
  const T = 2 * Math.PI;
  for (let i = 0; i < FACINGS; i++) {
    assert.equal(facingIndex(facingAngle(i)), i);
    assert.equal(facingIndex(facingAngle(i) + 0.3), i, 'a little off');
    assert.equal(facingIndex(facingAngle(i) - 0.3 + 5 * T), i, 'turns round');
    assert.equal(facingIndex(facingAngle(i) - 7 * T), i, 'negative');
  }
  assert.equal(facingIndex(Math.PI / 4 + 1e-6), 1, 'past halfway: the next');
  assert.equal(facingIndex(NaN), 0);
  // heading: walking along the map's x looks along it, along y a quarter round
  assert.equal(facingIndex(heading(1, 0)), 0);
  assert.equal(facingIndex(heading(0, 1)), 1);
  assert.equal(facingIndex(heading(-1, 0)), 2);
  assert.equal(facingIndex(heading(0, -1)), 3);
});

test('wc3town figures: a pose\'s phase is a frame of its loop, by its clock', () => {
  for (const pose of Object.keys(POSES)) for (let t = 0; t < 10; t += 0.037) {
    const p = phaseIndex(pose, { t });
    assert.ok(Number.isInteger(p) && p >= 0 && p < POSES[pose].period, `${pose} at ${t}`);
  }
  assert.equal(phaseIndex('stand', { t: 3.3 }), 0);
  // the swing: one loop every 1/0.75 s, its frames from where each starts (SWING_AT) to the next
  const loop = 1 / POSES.hammer.rate;
  assert.ok(close(loop, 4 / 3));
  assert.equal(SWING_AT.length, PHASES);
  assert.equal(SWING_AT[0], 0);
  for (let i = 1; i < PHASES; i++) assert.ok(SWING_AT[i] > SWING_AT[i - 1] && SWING_AT[i] < 1);
  for (let i = 0; i < PHASES; i++) {
    const end = SWING_AT[i + 1] ?? 1;
    for (const f of [SWING_AT[i] + 1e-9, (SWING_AT[i] + end) / 2, end - 1e-6]) assert.equal(phaseIndex('hammer', { t: f * loop }), i, `${f}`);
  }
  assert.equal(phaseIndex('hammer', { t: 0.1 }), phaseIndex('hammer', { t: 0.1 + loop }), 'loops');
  // off: its own place in the loop, so a crowd's out of step
  assert.equal(phaseIndex('walk', { t: 0.1, off: 0.5 }), (phaseIndex('walk', { t: 0.1 }) + 4) % PHASES);
  assert.equal(phaseIndex('hammer', { t: 0, off: 0.6 }), 4);
});

test('wc3town figures: walking, its phase follows the ground walked, a loop a stride, so its feet don\'t slide', () => {
  // a stride's loop: four of the rig's foot swings (1.6 rig units each way, at the prototype's scale and K)
  assert.ok(close(STRIDE, (4 * 1.6 / 0.3) * 0.72 / 45));
  for (const pose of ['walk', 'carry', 'lumber', 'gold', 'pull']) {
    for (let i = 0; i < PHASES; i++) assert.equal(phaseIndex(pose, { dist: ((i + 0.5) / PHASES) * STRIDE }), i);
    assert.equal(phaseIndex(pose, { dist: 0.07 }), phaseIndex(pose, { dist: 0.07 + 3 * STRIDE }));
  }
  // without a distance, by time
  assert.equal(phaseIndex('walk', { t: 0.5 / PHASES / POSES.walk.rate }), 0);
});

test('wc3town figures: a frame\'s rig clock is its phase\'s middle, and gives that phase back', () => {
  for (const pose of ['hammer', 'walk', 'carry', 'lumber', 'gold', 'pull']) for (let i = 0; i < PHASES; i++) {
    const c = phaseClock(pose, i);
    const t = POSES[pose].rig === 'walk' ? c / (2 * Math.PI) / POSES[pose].rate : c;
    assert.equal(phaseIndex(pose, { t }), i, `${pose} ${i}`);
  }
  assert.equal(phaseClock('stand', 0), 0);
});

test('wc3town figures: frameOf quantises a figure; phase can be given outright', () => {
  const f = frameOf({ kind: 'peasant', pose: 'walk', facing: Math.PI / 2 + 0.2, dist: 2.5 * STRIDE + 0.01 });
  assert.deepEqual(f, { kind: 'peasant', pose: 'walk', phase: 4, facing: 1 });
  assert.equal(frameOf({ kind: 'footman', pose: 'walk', phase: 9 }).phase, 1, 'wraps');
  assert.equal(frameOf({ kind: 'footman', pose: 'stand', phase: 5 }).phase, 0, 'standing has one');
});

test('wc3town figures: a frame\'s bake key: subject, band, stage (pose), phase, facing; the eight teams share it when tinted', () => {
  const fr = { kind: 'peasant', pose: 'hammer', phase: 3, facing: 2 };
  const shared = figureParts(fr);
  assert.deepEqual(lookParts(shared), { subject: 'peasant', band: '', stage: 'hammer', phase: 3, facing: '2', season: '' });
  const keys = new Set();
  for (const f of allFrames()) keys.add(bakeKey(figureParts(f), 2, 2));
  assert.equal(keys.size, allFrames().length, 'every frame its own key');
  const red = bakeKey(figureParts(fr, '#e01f1f'), 2, 1), blue = bakeKey(figureParts(fr, '#2a5cff'), 2, 1);
  assert.notEqual(red, blue, 'baked per team: a key each');
  assert.notEqual(bakeKey(shared, 2, 1), red);
});

test('wc3town figures: the frames in a set: a peasant 196, a footman 36', () => {
  assert.equal(allFrames('peasant').length, 6 * FACINGS * PHASES + FACINGS);
  assert.equal(allFrames('footman').length, FACINGS * PHASES + FACINGS);
  assert.equal(allFrames().length, 232);
  assert.equal(allFrames('peasant', ['hammer']).length, 32);
});

test('wc3town figures: the skeleton is Field guide\'s rig at the prototype worker\'s size', () => {
  for (const [kind, pose] of [['peasant', 'hammer'], ['peasant', 'walk'], ['footman', 'walk']]) for (let i = 0; i < PHASES; i++) {
    const s = skeleton(kind, pose, i), f = rig(BUILD, { pose: POSES[pose].rig, phase: phaseClock(pose, i), holds: kind === 'peasant' && pose === 'walk' ? 'hammer' : null });
    for (const k of ['pelvis', 'chest', 'shL', 'shR']) s[k].forEach((v, j) => assert.ok(close(v, f[k][j] / 0.3, 1e-9), `${kind} ${pose} ${i} ${k}`));
    // the prototype's proportions: pelvis 16 up (less the walk's bob, plus its lean), chest 13 over it
    assert.ok(Math.abs(s.pelvis[2] - 16) < 2.5, `pelvis ${s.pelvis[2]}`);
    assert.ok(close(dist(s.pelvis, s.chest), 13, 0.5));
    for (const p of Object.values(s).filter(Array.isArray).flat().filter(Array.isArray)) for (const v of p) assert.ok(Number.isFinite(v));
  }
});

test('wc3town figures: arms and legs keep their bones\' length; standing, its feet are on the ground', () => {
  for (const f of allFrames()) {
    const s = skeleton(f.kind, f.pose, f.phase);
    for (const [a, b] of [[s.shL, s.elL], [s.shR, s.elR]]) assert.ok(dist(a, b) >= 7.5 - 1e-6, `${f.kind} ${f.pose} ${f.phase}: upper arm ${dist(a, b)}`);
    for (let i = 0; i < 2; i++) assert.ok(dist(s.hips[i], s.knees[i]) >= 8.6 - 1e-6, 'thigh');
    if (f.pose === 'stand' || f.pose === 'hammer') for (const ft of s.feet) assert.equal(ft[2], 0);
  }
});

test('wc3town figures: each holds its own: hammer, ladder, sword and shield', () => {
  const swing = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => skeleton('peasant', 'hammer', i).hammerHead);
  assert.ok(swing.every(Boolean));
  assert.ok(Math.max(...swing.map((p) => p[2])) - Math.min(...swing.map((p) => p[2])) > 15, 'the hammer rises and falls through the swing');
  const blow = skeleton('peasant', 'hammer', 4);
  assert.ok(blow.blow >= 0 && blow.hammerHead[2] < 12 && blow.hammerHead[0] > 8, 'a frame catches the blow: the hammer down on the stone before it');
  assert.ok(skeleton('peasant', 'hammer', 2).hammerHead[2] > 38, 'and one has it cocked over its shoulder');
  const h = skeleton('peasant', 'hammer', 0);
  assert.ok(close(dist(h.hammer0, h.hammerHead), 16.5, 1e-6), 'the haft is the prototype\'s');
  assert.ok(skeleton('peasant', 'walk', 0).hammerHead, 'walking, on its shoulder');
  const c = skeleton('peasant', 'carry', 3);
  assert.ok(c.ladder && !c.hammerHead);
  assert.ok(c.ladder.a[2] > c.shR[2] && c.ladder.b[2] > c.shR[2], 'the ladder rides on its shoulder');
  for (let i = 0; i < PHASES; i++) {
    const l = skeleton('peasant', 'lumber', i), g = skeleton('peasant', 'gold', i);
    assert.ok(l.load?.kind === 'lumber' && !l.hammerHead && !l.ladder, 'lumber: the bundle, no hammer');
    assert.equal(l.load.logs.length, 3);
    assert.ok(l.load.at[2] > l.shR[2] && Math.abs(l.load.at[1] - l.shR[1]) < 3, 'the bundle on its right shoulder');
    assert.ok(dist(l.handR, l.load.at) < 12, 'its right hand on it');
    assert.ok(g.load?.kind === 'gold' && !g.hammerHead && !g.ladder, 'gold: the sack, no hammer');
    assert.ok(g.load.at[0] < g.shL[0] - 3, 'the sack on its back');
    assert.ok(dist(g.handL, g.load.neck) < 4, 'its left hand holding the neck');
    const p = skeleton('peasant', 'pull', i);
    assert.ok(!p.load && !p.hammerHead && !p.ladder, 'pulling: empty-handed');
    for (const [hand, sh] of [[p.handL, p.shL], [p.handR, p.shR]]) {
      assert.ok(hand[0] > sh[0] + 3, 'its hands forward');
      assert.ok(hand[2] < sh[2] - 9 && hand[2] > p.pelvis[2] - 4, 'at the hip, on the shafts');
    }
    assert.ok(Math.abs(p.handL[1] - p.handR[1]) > Math.abs(p.shL[1] - p.shR[1]), 'a little wider than its shoulders');
  }
  for (const pose of ['walk', 'stand']) {
    const s = skeleton('footman', pose, 2);
    assert.ok(s.sword && s.shield && !s.hammerHead && !s.ladder, pose);
    assert.ok(s.sword.dir[2] > 0.9, 'the sword held up');
    assert.ok(close(Math.hypot(...s.shield.facing), 1));
  }
  const st = skeleton('footman', 'stand', 0);
  assert.ok(Math.abs(st.feet[0][1] - st.feet[1][1]) < 8, 'at attention: heels together');
});

test('wc3town figures: what a set costs: × teams when baked per team, × 4 at dpr 2', () => {
  const one = setBytes({ n: 136, w: 26, h: 40, step: 2, dpr: 1 });
  assert.equal(one, 136 * 52 * 80 * 4);
  assert.equal(setBytes({ n: 136, w: 26, h: 40, step: 2, dpr: 1, teams: 8 }), 8 * one);
  assert.equal(setBytes({ n: 136, w: 26, h: 40, step: 2, dpr: 2 }), 4 * one);
  assert.equal(setBytes({ n: 136, w: 26, h: 40, step: 2, dpr: 3 }), 4 * one, 'dpr tops out at 2');
});
