// Roman's People setting (R40): drawn, modelled, or modelled unlined, with tunic, toga and stola figures; and its
// Police setting: a unit of urban cohort soldiers across the road, or two lictors at the kerb.
import { TW, TH } from '../../../draw.js';
import { figure, FRONT } from '../../../fieldguide/figure.js';

let HOW = 'unlined', POLICE = 'unit', P3 = null, asked = false;
export const setPeople = (how, police = 'unit') => { HOW = how || 'unlined'; POLICE = police || 'unit'; };
export const policeHow = () => POLICE;
export const peopleHow = () => globalThis.__romanPeople ?? HOW;
const p3 = () => {
  if (!P3 && !asked) { asked = true; import('./people3d.js').then((m) => { P3 = m; }, (e) => console.warn('Roman: no modelled people', e)); }
  return P3;
};
export function modelledAt(ctx, kind, gx, gy, o = {}) {
  const how = peopleHow();
  if (how !== 'modelled' && how !== 'unlined') return false;
  const m = p3();
  if (!m) return false;
  const zoom = (ctx.getTransform?.().a || 1) / (typeof devicePixelRatio === 'number' ? devicePixelRatio : 1);
  return m.drawModelled(ctx, kind, gx, gy, { ...o, zoom, inked: how === 'modelled' }) !== false;
}
export const toGrid = (px, py) => { const a = (2 * px) / TW, b = (2 * py) / TH; return [(a + b) / 2, (b - a) / 2]; };
export function person(ctx, px, py, o = {}, { kind = 'tunic', cap = '' } = {}) {
  if (o.pose === 'sit' || o.pose === 'hammer') return figure(ctx, px, py, o);
  const [gx, gy] = toGrid(px, py);
  const pose = o.pose === 'walk' ? 'walk' : 'stand';
  if (modelledAt(ctx, kind, gx, gy, { pose, facing: o.facing ?? FRONT, tint: o.kit?.top, cap, k: (o.height || 12) / 12 })) return null;
  return figure(ctx, px, py, o);
}
