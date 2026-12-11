// A lamp, drawn (Field guide): the park's lamp post, by its paths and the square, at the gate and one you build. Its
// frames as its Blender strip's (lit0, lit1: drawn the same; it lights by the hour, not the frame). A black iron post
// on its foot, a ledge, a lantern of glass under a pyramid cap with a gold knob, outlined. The lantern's glass is lit
// (Field guide's lit(): its own warm colour once it's dark enough, dimmed by day) and records its glow (light()), in
// the palette's colour of the park's lights; its pool of light on the ground is the park's own, drawn by whoever put
// it there (night.js pool), as ever. Snow on its cap and its ledge in winter, never on the lit glass.
import { iso, ellipse, faceCols, alpha } from '../../../../draw.js';
import { dim, lit, light } from '../../../../fieldguide/dim.js';
import { box, beam, inkPoly } from '../../../../fieldguide/ink.js';
import { snowy } from '../../../../fieldguide/snow.js';
import { PALETTE } from '../palette.js';
import { shadowAt } from './tree.js';

const META = { kind: 'scenery', height: 1.45, frames: ['lit0', 'lit1'] };
const IRON = '#2c3038';
const GLASS = '#fff0c2'; // (the lantern lit: a warm cream)
const GOLD = '#e2a93a';
// heights, in pixels: the post's top, the ledge, the lantern's glass and the cap's foot and tip
const [POST, LEDGE, GLASS_H, CAP, TIP] = [31, 1.6, 8, 40.6, 46.5];

function draw(ctx) {
  shadowAt(ctx, 0, 0, 7, 0.25);
  const iron = faceCols(dim(IRON), 1.25, 1, 0.8);
  box(ctx, -0.06, -0.06, 0.12, 0.12, 2.2, iron); // (its foot)
  beam(ctx, iso(0, 0, 2), iso(0, 0, POST), 2.2, dim(IRON));
  box(ctx, -0.13, -0.13, 0.26, 0.26, LEDGE, iron, POST);
  const glass = lit(GLASS);
  box(ctx, -0.1, -0.1, 0.2, 0.2, GLASS_H, { top: null, left: glass, right: lit('#f3d998'), lit: true }, POST + LEDGE);
  // the cap: a pyramid over the lantern, its two faces toward you (and the tips of the two away)
  const e = 0.13;
  const [T, R, B, L, A] = [iso(-e, -e, CAP), iso(e, -e, CAP), iso(e, e, CAP), iso(-e, e, CAP), iso(0, 0, TIP)];
  const cap = faceCols(dim(IRON), 1.35, 1.05, 0.8);
  inkPoly(ctx, [L, T, A], cap.top, cap.left);
  inkPoly(ctx, [T, R, A], cap.top, cap.left);
  inkPoly(ctx, [L, B, A], cap.left, cap.left);
  inkPoly(ctx, [B, R, A], cap.right, cap.left);
  snowy(ctx, [L, B, R, A], { fill: cap.left });
  ellipse(ctx, A[0], A[1] - 1.2, 1.4, 1.4, dim(GOLD));
  light(iso(0, 0, POST + LEDGE + GLASS_H / 2), 18, alpha(PALETTE.lights, 0.55));
}

export { META, draw };
