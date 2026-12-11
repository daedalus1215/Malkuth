// The Art style (PARK.md: Art style): Field guide or Blender renders, and which subjects are drawn under it.
//
// One switch for the whole park, never one per subject (Options: Art style, saved as malkuth.artStyle; ?art=fieldguide
// or ?art=blender in the address for one visit, unsaved, as ?hour=, ?season= and ?weather= are). Field guide is the
// default since every ride and stall is drawn and its gates passed on a real GPU; a saved choice still wins.
//
// Under Field guide, a subject is drawn when drawn/index.js lists a module for it, and its Blender strip from
// sprites.json is the fallback when not. A chat's ride, its stalls, its trim and its arch are one group, and the
// group switches as a whole: none of it is drawn until all of it is (groupDrawn), so no chat is half drawn. What you
// build yourself (scenery, your own rides) falls back one subject at a time: one of yours is drawn as soon as its kind
// is. Under Blender renders nothing drawn is used, ground included (fieldGuide, for what draws the ground).
//
// A name the park draws by that's in neither drawn/index.js nor sprites.json is an error as the park loads
// (checkNames, from sprites.js's ensure), not a blank where it should be.
import { TW, TH } from '../../../draw.js';
import { takeLights, drawLights } from '../../../fieldguide/dim.js';
import { setModel } from '../../../fieldguide/snow.js';
import { DRAWN, NEW } from './drawn/index.js';
import { stampBaked } from './bake.js';

const ART_STYLES = ['fieldguide', 'blender'];
const DEFAULT_ART = 'fieldguide';
const FORCED_ART = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('art') : null;
let ART_PREF = DEFAULT_ART; // (Options: Art style)

/** The Art style now: ?art= if the address has one, else the one chosen in Options. */
const artStyle = () => (ART_STYLES.includes(FORCED_ART) ? FORCED_ART : ART_PREF);
/** Whether the park is in the Field guide art style now (and so, what's drawn is used). */
const fieldGuide = () => artStyle() === 'fieldguide';
/** The Options' Art style: 'fieldguide' or 'blender' (anything else is let be). */
function setArt(pref) {
  if (ART_STYLES.includes(pref)) ART_PREF = pref;
}

// ---------- the lookup ----------

// What a chat's group is, beside its ride: a stall of every kind (any chat can sell any of them, and the arcade is
// every chat's), its trim (flags, lights, towers) and its arch. As sprites.json's stall.kinds (test/park-art.test.js).
const STALL_KINDS = ['icecream', 'hotdog', 'balloons', 'games', 'drinks', 'workshop', 'books', 'finder', 'tickets', 'maps', 'info'];
const GROUP_PARTS = ['trim', 'arch'];

/** name's drawn module in drawn, if it has one, and (a stall's) it draws kind: else null. */
function moduleOf(name, kind, drawn = DRAWN) {
  const mod = drawn[name];
  if (!mod) return null;
  const kinds = mod.META?.kinds;
  if (kind && kinds && !kinds.includes(kind)) return null;
  return mod;
}
/** Whether a chat whose ride is ride is drawn, all of it: its ride, every stall kind, its trim and its arch. */
const groupDrawn = (ride, drawn = DRAWN) => !!moduleOf(ride, null, drawn)
  && STALL_KINDS.every((k) => moduleOf('stall', k, drawn)) && GROUP_PARTS.every((p) => moduleOf(p, null, drawn));

/**
 * The drawn module to draw subject name with now, or null to draw its Blender strip. group: the ride of the chat it's
 * a part of (its ride, a stall, its trim, its arch), so it's drawn only once that whole chat is; none for a subject on
 * its own (scenery, your rides, the crowd). kind: a stall's kind.
 */
function drawnOf(name, { group, kind } = {}, drawn = DRAWN, style = artStyle()) {
  if (style !== 'fieldguide') return null;
  if (group && !groupDrawn(group, drawn)) return null;
  return moduleOf(name, kind, drawn);
}

// ---------- the names, checked as the park loads ----------

// Every name the park's code draws by, beside the ride kinds (sprites.json's) and SCENERY's (items.js): sprites.js
// adds those as it loads.
const NAMES = ['guest', 'staff', 'boundary', 'kiosk', 'lamp', 'gate', 'yuletree', 'fountain', 'tree', 'bush', 'hedge', 'stall', 'trim', 'arch', 'train'];

/**
 * What's wrong with the park's names, given sprites.json's subjects (meta): those the park draws by that are neither
 * drawn nor in sprites.json (missing), and those drawn with no sprites.json entry that NEW doesn't say are meant
 * (unmeant). Both empty when all's well.
 */
function badNames(names, meta, drawn = DRAWN, fresh = NEW) {
  const missing = [...new Set(names)].filter((n) => !drawn[n] && !meta?.[n]);
  const unmeant = Object.keys(drawn).filter((n) => !meta?.[n] && !fresh.has(n));
  return { missing, unmeant };
}
/** Throws, naming them, if any of names is in neither drawn/index.js nor sprites.json (or drawn's are unmeant). */
function checkNames(names, meta, drawn = DRAWN, fresh = NEW) {
  const { missing, unmeant } = badNames(names, meta, drawn, fresh);
  if (missing.length) throw new Error(`park: nothing to draw ${missing.join(', ')} with: not in drawn/index.js, nor in sprites.json`);
  if (unmeant.length) throw new Error(`park: drawn ${unmeant.join(', ')} isn't in sprites.json, and drawn/index.js's NEW doesn't say it's new`);
}

// ---------- drawing a drawn subject ----------

/**
 * What a Blender frame of subject name stands for, as the drawn contract's arguments: a ride's idle, loaded, runN or
 * stageN (and spinN, a drawn ride's spin-up's phase N: there's no Blender frame of it, rideFrame asks for it only of a
 * ride drawn with one); a stall's kind, stage and facing (icecream2r1); the trim's part, its lights' step and facing (lights1r3);
 * a frame by number, its phase. frame itself always goes too, for a drawing that goes by it (scenery's). meta is
 * sprites.json's entry for it; drawnMeta its drawn module's META: a piece of scenery that turns (META.facings) has its
 * facing as its frame's last figure (bench2, hedge1), as scenery has it. A drawn ride's run phase is its own loop's
 * (META.run): the park still counts a ride's frames by sprites.json's run and fps until the Blender renders retire,
 * and a drawn ride's run goes into that one a whole number of times, at the same fps (test/park-rides.test.js).
 */
function frameArgs(name, frame, meta, drawnMeta = null) {
  const f = typeof frame === 'number' ? meta?.frames?.[frame % meta.frames.length] ?? frame : frame;
  const out = { frame: f };
  if (typeof f === 'number') return { ...out, phase: f };
  let m;
  if (drawnMeta?.kind === 'scenery') {
    return drawnMeta.facings && (m = /(\d)$/.exec(f)) ? { ...out, facing: Number(m[1]) % drawnMeta.facings } : out;
  }
  if (name === 'stall' && (m = /^([a-z]+)(\d+)(?:r(\d))?$/.exec(f))) return { ...out, kind: m[1], stage: Number(m[2]), facing: Number(m[3] || 0) };
  if (name === 'trim' && (m = /^(flags|lights|tower)(\d)?(?:r(\d))?$/.exec(f))) return { ...out, kind: m[1], phase: Number(m[2] || 0), facing: Number(m[3] || 0) };
  if (f === 'idle' || f === 'loaded') return { ...out, stage: 'open', state: f, phase: 0 };
  if ((m = /^run(\d+)$/.exec(f))) return { ...out, stage: 'open', state: 'run', phase: Number(m[1]) % (drawnMeta?.run || Infinity) };
  if ((m = /^spin(\d+)$/.exec(f))) return { ...out, stage: 'open', state: 'spin', phase: Math.min(Number(m[1]), (drawnMeta?.spin || Infinity) - 1) };
  if ((m = /^stage(\d+)$/.exec(f))) return { ...out, stage: Number(m[1]), state: 'idle', phase: 0 };
  return out;
}

/**
 * Draws drawn module mod (subject name) at screen (x, y) (the middle of its footprint, on the ground), scaled by k, in
 * band, as args say (frameArgs). Stamped from its bake (bake.js: made once a look; scenery's drawn live while it isn't
 * yet and the frame's out of time to make it, an attraction's stood in for by another of its phases), or drawn live
 * where it can't be stamped (no name, or a map turned). It darkens itself (Field guide's dim and lit, in the park's
 * tints: night.js), its band kept bare of snow (Field guide's setModel), and the glows it records (light) are drawn
 * over it once it's drawn. Returns its box on the screen: its footprint (META.size squares a side, or by kind: 3x3 a
 * ride, 1x1 else) and META.height tiles over it (where a ride's bubble floats).
 */
function drawDrawn(ctx, mod, args, x, y, band, k = 1, seed = 0, name = '') {
  if (!(name && stampBaked(ctx, mod, name, args, x, y, band, k, seed))) drawLive(ctx, mod, args, x, y, band, k, seed);
  const fp = mod.META?.size ?? (mod.META?.kind === 'ride' ? 3 : 1);
  const hw = (fp * TW * k) / 2;
  const hh = (fp * TH * k) / 2;
  return { x0: x - hw, y0: y - hh - (mod.META?.height ?? 1) * TH * k, x1: x + hw, y1: y + hh };
}
/** drawDrawn's drawing, live: the module drawn here and now, its glows over it. */
function drawLive(ctx, mod, args, x, y, band, k, seed) {
  ctx.save();
  ctx.translate(x, y);
  if (k !== 1) ctx.scale(k, k);
  takeLights(); // (none left over from before)
  setModel(band || null);
  try { mod.draw(ctx, { ...args, band, seed }); } finally { setModel(null); }
  drawLights(ctx, takeLights());
  ctx.restore();
}

export { ART_STYLES, DEFAULT_ART, artStyle, fieldGuide, setArt, STALL_KINDS, GROUP_PARTS, moduleOf, groupDrawn, drawnOf,
  NAMES, badNames, checkNames, frameArgs, drawDrawn };
