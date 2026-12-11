// Park's drawn arcade (PARK.md: An attraction's contract): a chat's stalls (all eleven kinds), its trim and its
// arch, each module held to the contract: its META, every Blender frame it takes over drawn inside its bake's box (by
// day and at night, summer and winter), each stall's stages reading at 1x, the model's colour at least a fifth of every
// stall in any two colours (asleep grey reading as none of them), its lights (the counter, the trim's chasing bulbs,
// the arch's globes) and its snow; and the group rule: with the arcade drawn, a chat with a drawn ride (the ferris
// wheel, the carousel, the bumper cars, the pirate ship, the teacups, the swing ride, the drop tower, the haunted house,
// the helter-skelter, the coaster, the dinosaur coaster, the octopus splash pad) is drawn, all of it, and a chat with
// any other ride is still all Blender. Pixels are counted on test/raster.js's canvas; what it looks like is checked in a
// real browser.
import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { Raster } from './raster.js';
import { setDarkness, setTint, takeLights } from '../public/fieldguide/dim.js';
import { setSnow, setModel } from '../public/fieldguide/snow.js';
import { DRAWN } from '../public/themes/park/js/drawn/index.js';
import { STALL_KINDS, GROUP_PARTS, drawnOf, groupDrawn, frameArgs } from '../public/themes/park/js/art.js';
import { boxOf, keyOf } from '../public/themes/park/js/bake.js';
import { SLEEP_GREY } from '../public/themes/park/js/buildings.js';
import { setSeasonNow } from '../public/themes/park/js/seasons.js';
import { PALETTE, snowIn } from '../public/themes/park/js/palette.js';
import { NIGHT_TINT, DUSK_TINT } from '../public/themes/park/js/night.js';

const META = JSON.parse(fs.readFileSync(new URL('../public/themes/park/sprites.json', import.meta.url), 'utf8'));
const [RED, BLUE, GREEN, YELLOW] = ['#e9533d', '#3fa9f5', '#4caf50', '#f2c230'];
const { stall, trim, arch } = DRAWN;

/** The look: season, how dark (0 day, 1 night), and the snow as the park sets it for the season (frameNight). */
const look = (season = 'summer', dark = 0) => {
  setSeasonNow(season);
  setTint(NIGHT_TINT, DUSK_TINT);
  setDarkness(dark, 0);
  setSnow(snowIn(season));
};
const plain = () => { setDarkness(0); setSnow(null); takeLights(); };

/** Module mod drawn (the contract's args) at zoom 1 on a canvas its bake's size, as the bake draws it. */
function bake(mod, args, band) {
  const [l, u, r, d] = boxOf(mod.META);
  const c = new Raster(Math.ceil(l + r), Math.ceil(u + d));
  const g = c.getContext();
  g.setTransform(1, 0, 0, 1, l, u);
  setModel(band);
  try { mod.draw(g, { ...args, band, seed: 0 }); } finally { setModel(null); }
  return c;
}
/** Of two bakes the same size: the drawn pixels (either's), and those that differ between them. */
function differ(a, b, tol = 30) {
  let solid = 0, diff = 0;
  for (let i = 0; i < a.data.length; i += 4) {
    const [sa, sb] = [a.data[i + 3] > 127, b.data[i + 3] > 127];
    if (!sa && !sb) continue;
    solid++;
    if (sa !== sb || Math.abs(a.data[i] - b.data[i]) + Math.abs(a.data[i + 1] - b.data[i + 1]) + Math.abs(a.data[i + 2] - b.data[i + 2]) > tol) diff++;
  }
  return { solid, diff, share: diff / (solid || 1) };
}

// a canvas that draws nothing but keeps every point it's given (where it lands), and every fill
const recorder = () => {
  const o = { points: [], fills: [], m: [1, 0, 1, 0], stack: [] };
  const at = (x, y) => o.points.push([o.m[0] * x + o.m[1], o.m[2] * y + o.m[3]]);
  const fns = {
    save: () => o.stack.push([...o.m]),
    restore: () => { o.m = o.stack.pop() || [1, 0, 1, 0]; },
    moveTo: at, lineTo: at,
    ellipse: (x, y, rx, ry) => { at(x - rx, y - ry); at(x + rx, y + ry); },
    arc: (x, y, r) => { at(x - r, y - r); at(x + r, y + r); },
    fillRect: (x, y, w, h) => { at(x, y); at(x + w, y + h); },
    fill: () => o.fills.push(o.fillStyle),
    createRadialGradient: () => ({ addColorStop() {} }),
  };
  return new Proxy(o, { get: (t, k) => (k in fns ? fns[k] : k in t ? t[k] : () => {}), set: (t, k, v) => ((t[k] = v), true) });
};
/** The glows recorded drawing mod as args say, in band, at night or by day. */
const glows = (mod, args, band, dark) => {
  look('summer', dark);
  takeLights();
  mod.draw(recorder(), { ...args, band, seed: 0 });
  return takeLights().length;
};

const OPEN = (kind, facing) => ({ kind, stage: 3, facing });
const FACINGS = [0, 1, 2, 3];

// ---------- the contract ----------

test('park stalls: the stall, the trim and the arch are drawn, each META as the contract has it', () => {
  assert.ok(stall && trim && arch, 'all three in drawn/index.js');
  assert.equal(stall.META.kind, 'stall');
  assert.deepEqual(stall.META.kinds, STALL_KINDS, 'every kind a chat\'s arcade can sell');
  assert.deepEqual(stall.META.kinds, META.stall.kinds, 'as sprites.json\'s');
  assert.equal(stall.META.stages, META.stall.stages);
  assert.equal(stall.META.facings, META.stall.facings);
  for (const n of ['trim', 'arch']) assert.equal(DRAWN[n].META.kind, 'decor', `${n}: a part of the arcade`);
  assert.equal(trim.META.facings, META.trim.facings);
  assert.equal(trim.META.chase, META.trim.chase);
  for (const [n, mod] of Object.entries({ stall, trim, arch })) {
    assert.ok(mod.META.height > 0 && mod.META.height <= 3.6, `${n}: height ${mod.META.height}`);
    for (const f of ['w', 'h', 'ax', 'ay', 'keep', 'snow', 'lit', 'colors', 'frames']) assert.equal(mod.META[f], undefined, `${n}: ${f} is Blender's`);
  }
});

test('park stalls: every Blender frame each takes over is drawn inside its bake\'s box, by day and at night, summer and winter', () => {
  for (const [name, mod] of Object.entries({ stall, trim, arch })) {
    const [l, u, r, d] = boxOf(mod.META);
    for (const [season, dark] of [['summer', 0], ['winter', 1]]) {
      look(season, dark);
      for (const frame of META[name].frames) {
        const args = frameArgs(name, frame, META[name], mod.META);
        for (const band of [RED, SLEEP_GREY]) {
          const c = recorder();
          mod.draw(c, { ...args, band, seed: 0 });
          assert.ok(c.points.length, `${name} ${frame}: nothing drawn`);
          for (const [x, y] of c.points) assert.ok(x >= -l && x <= r && y >= -u && y <= d, `${name} ${frame}: (${x.toFixed(1)}, ${y.toFixed(1)}) out of its box`);
        }
      }
    }
  }
  plain();
});

// ---------- the checklist ----------

test('park stalls: the model\'s colour is at least a fifth of every stall, every way it faces; asleep grey is none of them', () => {
  look('summer', 0);
  for (const kind of STALL_KINDS) {
    for (const facing of FACINGS) {
      const [r, b, g, y, grey] = [RED, BLUE, GREEN, YELLOW, SLEEP_GREY].map((c) => bake(stall, OPEN(kind, facing), c));
      for (const [p, q, what] of [[r, b, 'red, blue'], [g, y, 'green, yellow'], [r, g, 'red, green'], [b, y, 'blue, yellow']]) {
        const { share } = differ(p, q);
        assert.ok(share >= 0.2, `${kind} r${facing} (${what}): the model's colour is ${(share * 100).toFixed(0)}%`);
      }
      for (const [c, what] of [[r, 'red'], [b, 'blue'], [g, 'green'], [y, 'yellow']]) {
        assert.ok(differ(grey, c).share >= 0.2, `${kind} r${facing}: asleep grey reads as ${what}`);
      }
    }
  }
  plain();
});

test('park stalls: every stage reads at 1x: each shows plainly more than the one before', () => {
  look('summer', 0);
  for (const kind of STALL_KINDS) {
    for (const facing of FACINGS) {
      const frames = [0, 1, 2, 3].map((stage) => bake(stall, { kind, stage, facing }, RED));
      for (let s = 1; s < frames.length; s++) {
        const { diff } = differ(frames[s - 1], frames[s]);
        assert.ok(diff >= 150, `${kind} r${facing}: stage ${s} changes ${diff} pixels from the one before`);
      }
    }
  }
  plain();
});

test('park stalls: each kind sells something you can tell from the rest, on its roof', () => {
  look('summer', 0);
  for (const facing of FACINGS) {
    const roofs = STALL_KINDS.map((kind) => bake(stall, OPEN(kind, facing), RED));
    for (let i = 0; i < roofs.length; i++) {
      for (let j = i + 1; j < roofs.length; j++) {
        const { diff } = differ(roofs[i], roofs[j]);
        assert.ok(diff >= 40, `r${facing}: ${STALL_KINDS[i]} and ${STALL_KINDS[j]} differ by only ${diff} pixels`);
      }
    }
  }
  plain();
});

// ---------- lights ----------

test('park stalls: the counter lit while it\'s open and awake, after dark only; never going up or asleep', () => {
  for (const kind of STALL_KINDS) {
    for (const facing of FACINGS) {
      assert.equal(glows(stall, OPEN(kind, facing), RED, 1), 1, `${kind} r${facing}: its counter lit at night`);
      assert.equal(glows(stall, OPEN(kind, facing), RED, 0), 0, `${kind} r${facing}: no glow by day`);
      assert.equal(glows(stall, OPEN(kind, facing), SLEEP_GREY, 1), 0, `${kind} r${facing}: asleep, off`);
      for (const stage of [0, 1, 2]) assert.equal(glows(stall, { kind, stage, facing }, RED, 1), 0, `${kind} r${facing} stage ${stage}: off going up`);
    }
  }
  assert.equal(glows(stall, { kind: 'games', stage: 'open', facing: 0 }, RED, 1), 1, '\'open\' is its last stage');
  plain();
});

test('park stalls: the trim\'s lights chase: every other bulb lit, the two phases the others; all off asleep', () => {
  for (const facing of FACINGS) {
    const lit = [0, 1].map((phase) => glows(trim, { kind: 'lights', phase, facing }, RED, 1));
    assert.deepEqual(lit, [4, 3], `r${facing}: seven bulbs, alternate ones lit`);
    for (const phase of [0, 1]) {
      assert.equal(glows(trim, { kind: 'lights', phase, facing }, RED, 0), 0, 'no glow by day');
      assert.equal(glows(trim, { kind: 'lights', phase, facing }, SLEEP_GREY, 1), 0, 'asleep: off');
    }
    // the two phases light different bulbs
    look('summer', 1);
    const [a, b] = [0, 1].map((phase) => bake(trim, { kind: 'lights', phase, facing }, RED));
    assert.ok(differ(a, b).diff >= 10, `r${facing}: the chase moves`);
  }
  assert.equal(glows(trim, { kind: 'flags', facing: 0 }, RED, 1), 0, 'flags: none');
  assert.equal(glows(arch, {}, RED, 1), 2, 'the arch\'s two globes lit at night');
  assert.equal(glows(arch, {}, RED, 0), 0);
  assert.equal(glows(arch, {}, SLEEP_GREY, 1), 0);
  plain();
});

test('park stalls: snow on a stall in winter (its floor, its counter), never on the awning; none in summer', () => {
  const snowy = (season, band) => {
    look(season, 0);
    const c = recorder();
    setModel(band);
    stall.draw(c, { ...OPEN('icecream', 0), band, seed: 0 });
    setModel(null);
    return c.fills.map((f) => String(f).toLowerCase()).filter((f) => f === PALETTE.swap.winter.snow).length;
  };
  assert.ok(snowy('winter', RED) >= 2, 'snow on it in winter');
  assert.equal(snowy('summer', RED), 0);
  // the awning bare: the same stall in two colours has as much snow on it, none of it where the colours are
  look('winter', 0);
  const [r, b] = [RED, BLUE].map((c) => bake(stall, OPEN('icecream', 0), c));
  assert.ok(differ(r, b).share >= 0.2, 'its colour still shows in winter');
  plain();
});

// ---------- which chats are drawn ----------

test('park stalls: under Field guide a chat with a drawn ride is drawn, all of it; a chat with any other ride is all Blender', () => {
  const drawnRides = Object.keys(META).filter((k) => META[k].kind === 'ride' && DRAWN[k]);
  for (const ride of ['ferris', 'carousel', 'bumpercars', 'pirateship', 'teacups', 'swing', 'droptower', 'haunted', 'helterskelter', 'coaster', 'dinocoaster', 'logflume', 'octopus']) assert.ok(drawnRides.includes(ride), `${ride} is drawn`);
  for (const ride of drawnRides) {
    assert.ok(groupDrawn(ride), `${ride} and its whole arcade`);
    for (const part of [ride, 'stall', 'trim', 'arch']) {
      for (const kind of part === 'stall' ? STALL_KINDS : [undefined]) {
        assert.equal(drawnOf(part, { group: ride, kind }, DRAWN, 'fieldguide'), DRAWN[part], `${ride}'s ${part} ${kind ?? ''}`);
        assert.equal(drawnOf(part, { group: ride, kind }, DRAWN, 'blender'), null, `${ride}'s ${part}: under Blender renders, the strip`);
      }
    }
  }
  assert.deepEqual(GROUP_PARTS, ['trim', 'arch']);
  const others = Object.keys(META).filter((k) => META[k].kind === 'ride' && !DRAWN[k]);
  assert.equal(others.length + drawnRides.length, 13, 'every ride kind, drawn or not');
  for (const ride of others) {
    assert.equal(groupDrawn(ride), false, ride);
    for (const part of [ride, 'stall', 'trim', 'arch']) {
      assert.equal(drawnOf(part, { group: ride, kind: part === 'stall' ? 'games' : undefined }, DRAWN, 'fieldguide'), null, `${ride}'s ${part}: Blender`);
    }
  }
});

test('park stalls: baked by the contract\'s key, never which chat: a stall\'s, the trim\'s and the arch\'s', () => {
  for (const [name, mod, args] of [['stall', stall, { kind: 'games', stage: 3, facing: 1, frame: 'games3r1' }],
    ['trim', trim, { kind: 'lights', phase: 1, facing: 2, frame: 'lights1r2' }], ['arch', arch, { frame: 'arch' }]]) {
    assert.equal(keyOf(name, mod.META, args, RED, 0.3, 1), keyOf(name, mod.META, args, RED, 0.9, 1), `${name}: seed isn't in it`);
    assert.notEqual(keyOf(name, mod.META, args, BLUE, 0, 1), keyOf(name, mod.META, args, RED, 0, 1), `${name}: its band is`);
  }
  const k = (a) => keyOf('trim', trim.META, { kind: 'lights', phase: 0, facing: 0, ...a }, RED, 0, 1);
  assert.notEqual(k({ phase: 1 }), k({}), 'the lights\' step');
  assert.notEqual(k({ facing: 3 }), k({}), 'the trim\'s facing');
  assert.notEqual(k({ kind: 'flags' }), k({}), 'and its part');
});
