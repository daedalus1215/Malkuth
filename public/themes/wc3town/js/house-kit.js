// Human's quarters, lifted (the art pass, #24; first used by the Cottage quarter, #31): the pieces a lifted building is
// made of, put through a quarter's putter (quarters-plan.js: box, cyl, gable, pyr, ball, barrel; squares round its
// middle, +x and +y toward the view, pixels up), so each is recorded, drawn flat and baked as the rest of it is. Roofs
// with eaves that overhang and a ridge cap; lit panes in dark frames (the castle's warm glass: two at most glow after
// dark, quarters-plan.js litOf); jettied storeys and their framing; stacks with their pots; dormers. Every helper puts
// a few solids at most: a lifted look stays at 120 (#24).

/** A lit pane on a +y face at y, centred on x, w wide, from z up h: warm glass in a dark frame (2 solids; frame null, none: 1). */
export function paneY(Q, x, y, z, w = 0.1, h = 6, frame = 'beam') {
  if (frame) Q.box(x - w / 2 - 0.018, y - 0.012, w + 0.036, 0.02, z - 1.2, h + 2.4, frame, false);
  Q.box(x - w / 2, y - 0.004, w, 0.016, z, h, 'lit', false);
}
/** And on a +x face at x, centred on y. */
export function paneX(Q, y, x, z, w = 0.1, h = 6, frame = 'beam') {
  if (frame) Q.box(x - 0.012, y - w / 2 - 0.018, 0.02, w + 0.036, z - 1.2, h + 2.4, frame, false);
  Q.box(x - 0.004, y - w / 2, 0.016, w, z, h, 'lit', false);
}
/** k panes evenly along a +y face from x0 to x1 (w each: a share of the spacing by default). */
export function panesY(Q, x0, x1, y, z, k, { w, h = 6, frame = 'beam' } = {}) {
  const s = (x1 - x0) / k;
  for (let i = 0; i < k; i++) paneY(Q, x0 + s * (i + 0.5), y, z, w ?? s * 0.42, h, frame);
}
/** And along a +x face from y0 to y1. */
export function panesX(Q, y0, y1, x, z, k, { w, h = 6, frame = 'beam' } = {}) {
  const s = (y1 - y0) / k;
  for (let i = 0; i < k; i++) paneX(Q, y0 + s * (i + 0.5), x, z, w ?? s * 0.42, h, frame);
}
/** A plank door on a +y face at y, centred on x, under a dark lintel (2 solids). */
export function doorOnY(Q, x, y, w = 0.15, h = 10) {
  Q.box(x - w / 2 - 0.02, y - 0.012, w + 0.04, 0.02, h, 1.6, 'beam', false);
  Q.box(x - w / 2, y - 0.008, w, 0.02, 0, h, 'door', false);
}
/** And on a +x face at x, centred on y. */
export function doorOnX(Q, y, x, w = 0.15, h = 10) {
  Q.box(x - 0.012, y - w / 2 - 0.02, 0.02, w + 0.04, h, 1.6, 'beam', false);
  Q.box(x - 0.008, y - w / 2, 0.02, w, 0, h, 'door', false);
}

/**
 * A pitched roof over the walls [x0, y0, w, d] whose tops are at z, h high to its ridge (along x, or y: alongY), its
 * eaves out eave all round and hung drop pixels below the wall tops; ridge: a cap along it, in that material (1–2 solids).
 */
export function roof(Q, [x0, y0, w, d], z, h, m, { alongY = false, eave = 0.06, drop = 2, ridge = null } = {}) {
  Q.gable(x0 - eave, y0 - eave, w + 2 * eave, d + 2 * eave, z - drop, h + drop, m, alongY);
  if (!ridge) return;
  if (alongY) Q.box(x0 + w / 2 - 0.035, y0 - eave - 0.02, 0.07, d + 2 * eave + 0.04, z + h - 1.4, 2.6, ridge, false);
  else Q.box(x0 - eave - 0.02, y0 + d / 2 - 0.035, w + 2 * eave + 0.04, 0.07, z + h - 1.4, 2.6, ridge, false);
}
/** A thatched roof: deep, low eaves and a rolled ridge (roof's, with thatch's eaves and drop). */
export const thatch = (Q, walls, z, h, { alongY = false, m = 'thatch' } = {}) => roof(Q, walls, z, h, m, { alongY, eave: 0.1, drop: 4, ridge: m });

/** A chimney stack at (x, y) from z up h: its shaft, a cap, and its pots (2 + pots solids). */
export function stack(Q, x, y, z, h, m = 'brick', { w = 0.14, d = w, pots = 1 } = {}) {
  Q.box(x - w / 2, y - d / 2, w, d, z, h, m);
  Q.box(x - w / 2 - 0.018, y - d / 2 - 0.018, w + 0.036, d + 0.036, z + h - 2, 2, 'darkstone', false);
  for (let i = 0; i < pots; i++) Q.cyl(x + (i - (pots - 1) / 2) * 0.06, y, 0.024, 0.02, z + h, z + h + 3.5, 'redtile', false);
}

/**
 * A dormer out of a roof whose eaves are at y (a +y slope: its front there, or +x: face 'x', its front at x), centred
 * on x (or y), from z up: its cheeks in wall, a little gable in roofM, its lit pane (5 solids).
 */
export function dormer(Q, a, at, z, { face = 'y', w = 0.2, h = 8, wall = 'plaster', roofM = 'shingle' } = {}) {
  if (face === 'y') {
    Q.box(a - w / 2, at - 0.22, w, 0.22, z, h, wall);
    Q.gable(a - w / 2, at - 0.24, w, 0.26, z + h, 5, roofM, true);
    paneY(Q, a, at, z + 1.5, w * 0.5, h - 3);
  } else {
    Q.box(at - 0.22, a - w / 2, 0.22, w, z, h, wall);
    Q.gable(at - 0.24, a - w / 2, 0.26, w, z + h, 5, roofM, false);
    paneX(Q, a, at, z + 1.5, w * 0.5, h - 3);
  }
}

/** Timber framing on a +y face at y from x0 to x1: posts every step and a rail along its top, from z up h. */
export function frameY(Q, x0, x1, y, z, h, step = 0.24, m = 'beam') {
  const k = Math.max(1, Math.round((x1 - x0) / step));
  for (let i = 0; i <= k; i++) Q.box(x0 + ((x1 - x0) * i) / k - 0.016, y - 0.01, 0.032, 0.022, z, h, m, false);
  Q.box(x0, y - 0.01, x1 - x0, 0.022, z + h - 1.6, 1.6, m, false);
}
/** And on a +x face at x from y0 to y1. */
export function frameX(Q, y0, y1, x, z, h, step = 0.24, m = 'beam') {
  const k = Math.max(1, Math.round((y1 - y0) / step));
  for (let i = 0; i <= k; i++) Q.box(x - 0.01, y0 + ((y1 - y0) * i) / k - 0.016, 0.022, 0.032, z, h, m, false);
  Q.box(x - 0.01, y0, 0.022, y1 - y0, z + h - 1.6, 1.6, m, false);
}
/** A jetty's joist ends: a dark band along a +y face at y from x0 to x1, at z (the floor above's sill). */
export const joistsY = (Q, x0, x1, y, z, m = 'beam') => Q.box(x0, y - 0.03, x1 - x0, 0.05, z - 1.8, 1.8, m, false);
/** And along a +x face. */
export const joistsX = (Q, y0, y1, x, z, m = 'beam') => Q.box(x - 0.03, y0, 0.05, y1 - y0, z - 1.8, 1.8, m, false);
