// Roman's Ambience list (R58): a cockcrow at dawn, the vigiles' night round (a horn and footsteps after dark), a
// fountain's splash when zoomed in close, a smith's hammer by day from an industrial lot, cart wheels on basalt after
// dark, and oars and lapping water on the river.
import { zoneOf } from '../../../townflow/stores.js';

const plotsOf = (w) => [...(w?.plots?.values?.() || [])];
const here = (w) => (w?.screenToWorld && w.W ? (([gx, gy]) => ({ gx, gy }))(w.screenToWorld(w.W / 2, w.H / 2)) : null);
const day = (c) => (c?.dark ?? 0) < 0.3;
const night = (c) => (c?.dark ?? 0) > 0.5;
const close = (c) => (c?.zoom ?? 1) >= 1.4;
const vigilAt = (w) => {
  const p = plotsOf(w)[0];
  return p ? { gx: p.ox + 10.6, gy: p.oy + 9.2 } : null;
};

function ambienceOf(seen) {
  const w = () => seen()?.w;
  return [
    { kind: 'cockcrow', hours: [6] }, // (cockcrow at dawn)
    { kind: 'watch', when: night, where: () => vigilAt(w()) }, // (the vigiles' night round)
    { kind: 'fountain', when: (c) => close(c) && !night(c), where: () => here(w()) },
    { kind: 'smith', when: (c) => day(c) && plotsOf(w()).some((p) => zoneOf(p.key) === 'industry') },
    { kind: 'cart', when: night }, // (night carts on basalt)
    { kind: 'oar', when: (c) => !night(c) }, // (oars and lapping water)
  ];
}

export { ambienceOf };
