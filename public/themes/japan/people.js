// Japan's People setting: drawn, modelled, or modelled unlined, as the era worn sets it, and the way every
// Japanese figure is drawn under it: Field guide's flat figure, or the 3D one baked through Warcraft Town's bake cache
// (people3d.js, loaded the first time it's asked for: drawn Japan never loads three.js). Until it's loaded, or with
// no WebGL, the drawn figure stands in. And its Police setting: how the police come.
import { TW, TH } from '../../draw.js';
import { figure, FRONT } from '../../fieldguide/figure.js';

let HOW = 'unlined', POLICE = 'unit', P3 = null, asked = false;
/** The era worn sets it (japan.js wear). */
export const setPeople = (how, police = 'unit') => { HOW = how || 'unlined'; POLICE = police || 'unit'; };
/** How the police come: 'unit' (a squad across the road, its lanterns lit) or 'pair' (two, at the kerb). */
export const policeHow = () => POLICE;
/** How people are drawn now: 'drawn', 'modelled' or 'unlined' (globalThis.__japanPeople: a bench's switch). */
export const peopleHow = () => globalThis.__japanPeople ?? HOW;
const p3 = () => {
  if (!P3 && !asked) { asked = true; import('./people3d.js').then((m) => { P3 = m; }, (e) => console.warn('Japan: no modelled people', e)); }
  return P3;
};

/**
 * The modelled figure of kind at map point (gx, gy), if People is modelled; false if it's to be drawn instead. o:
 * people3d.js drawModelled's (pose, facing, walked, off, tint, cap, k).
 */
export function modelledAt(ctx, kind, gx, gy, o = {}) {
  const how = peopleHow();
  if (how !== 'modelled' && how !== 'unlined') return false;
  const m = p3();
  if (!m) return false;
  const zoom = (ctx.getTransform?.().a || 1) / (typeof devicePixelRatio === 'number' ? devicePixelRatio : 1);
  return m.drawModelled(ctx, kind, gx, gy, { ...o, zoom, inked: how === 'modelled' }) !== false;
}

/** The map point under screen point (px, py) on the ground (draw.js iso, backwards). */
export const toGrid = (px, py) => { const a = (2 * px) / TW, b = (2 * py) / TH; return [(a + b) / 2, (b - a) / 2]; };

/**
 * A person at screen point (px, py), as figure.js's figure() takes one (o: kit, height, pose, facing...): the
 * modelled townsperson when People is modelled (cap: its hat), else the drawn figure. Sitting and hammering aren't
 * modelled: those stay drawn. One walking here is caught mid-stride (those on the move are traffic.js's walker()).
 */
export function person(ctx, px, py, o = {}, { kind = 'walker', cap = '' } = {}) {
  if (o.pose === 'sit' || o.pose === 'hammer') return figure(ctx, px, py, o); // (not modelled: sat, or at work)
  const [gx, gy] = toGrid(px, py);
  const pose = o.pose === 'walk' ? 'walk' : 'stand';
  if (modelledAt(ctx, kind, gx, gy, { pose, facing: o.facing ?? FRONT, tint: o.kit?.top, cap, k: (o.height || 12) / 12 })) return null;
  return figure(ctx, px, py, o);
}
