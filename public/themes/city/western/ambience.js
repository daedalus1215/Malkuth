// Western's Ambience list (W58): rooster at dawn, coyote howls after dark, windmill creak when zoomed in by day,
// horses/wagons on the main way by day, hammer/anvil from an industrial lot by day, frogs/lapping water on the river.
import { zoneOf } from '../../../townflow/stores.js';

const plotsOf = (w) => [...(w?.plots?.values?.() || [])];
const here = (w) => (w?.screenToWorld && w.W ? (([gx, gy]) => ({ gx, gy }))(w.screenToWorld(w.W / 2, w.H / 2)) : null);
const day = (c) => (c?.dark ?? 0) < 0.3;
const night = (c) => (c?.dark ?? 0) > 0.5;
const close = (c) => (c?.zoom ?? 1) >= 1.4;

function ambienceOf(seen) {
  const w = () => seen()?.w;
  return [
    { kind: 'cockcrow', hours: [6] },
    { kind: 'coyote', when: night },
    { kind: 'windmill', when: (c) => close(c) && !night(c), where: () => here(w()) },
    { kind: 'cart', when: (c) => day(c) },
    { kind: 'smith', when: (c) => day(c) && plotsOf(w()).some((p) => zoneOf(p.key) === 'industry') },
    { kind: 'frogs', when: (c) => !night(c) },
  ];
}

export { ambienceOf };
