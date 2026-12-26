// A ward's sign at the street (City's block sign, in the era's own): the project's name and its agent time today, on
// a board on two posts where City's stands, so it's clicked where it always was.
//   Edo: a kōsatsu, the town's notice board: pale unpainted boards under a little tiled gable, the name in sumi ink,
//     the time in vermilion.
//   Sengoku: a weathered plank lashed to two rough posts, no roof, the name brushed in white.
import { SANS, iso, clamp, poly } from '../../draw.js';
import { dim } from '../../fieldguide/dim.js';
import { mat } from '../../fieldguide/japan.js';

const LOOK = {
  edo: { board: '#d9c39a', edge: 'darkwood', ink: '#2a2420', time: '#9c3b28', post: 'timber' },
  sengoku: { board: '#6e5a43', edge: 'darkwood', ink: '#f1eadb', time: '#f2c45a', post: 'darkwood' },
  meiji: { board: '#f3eee2', edge: 'iron', ink: '#1e2229', time: '#9e3326', post: 'iron' },
};

/** The era's drawSign: (ctx, p, { label, time }) → its hit box, as City's. */
const signOf = (era) => (ctx, p, { label, time }) => {
  const L = LOOK[era];
  const edo = era === 'edo';
  const meiji = era === 'meiji';
  const [x, y] = iso(p.ox + 2.6, p.oy + 4.75);
  ctx.font = `700 12px ${SANS}`;
  const lw = ctx.measureText(label).width;
  ctx.font = `600 11px ${SANS}`;
  const tw = time ? ctx.measureText(time).width : 0;
  const w = clamp(lw + tw + 22, 60, 280);
  const [l, r] = [x - w / 2, x + w / 2];
  // its posts, to the ground (Sengoku's run up past the plank, rough-topped)
  ctx.fillStyle = dim(mat(L.post));
  const top = edo || meiji ? 43 : 48;
  ctx.fillRect(l + 8, y - top, 3, top);
  ctx.fillRect(r - 11, y - top, 3, top);
  // the board, its edge
  ctx.fillStyle = dim(L.board, 0.5);
  ctx.fillRect(l, y - 43, w, 21);
  ctx.strokeStyle = dim(mat(L.edge), 0.5);
  ctx.lineWidth = 1.2;
  ctx.strokeRect(l + 0.6, y - 42.4, w - 1.2, 19.8);
  if (meiji) { // (a giyōfū moulded pediment cap in iron and brass)
    ctx.fillStyle = dim(mat('iron'), 0.6);
    ctx.fillRect(l - 3, y - 46, w + 6, 3);
    poly(ctx, [[l + w * 0.22, y - 46], [x, y - 52], [r - w * 0.22, y - 46]], dim(mat('copper'), 0.6));
    ctx.fillStyle = dim(mat('brass'), 0.6);
    ctx.fillRect(x - 2, y - 53.5, 4, 2);
  } else if (edo) { // (its tiled gable, eaves out past the board, a dark ridge along the top)
    poly(ctx, [[l - 5, y - 43], [r + 5, y - 43], [r - 2, y - 51], [l + 2, y - 51]], dim(mat('tile')));
    ctx.fillStyle = dim(mat('ridge'));
    ctx.fillRect(l + 1, y - 53, w - 2, 2.5);
  } else { // (the rope that lashes it to each post)
    ctx.strokeStyle = dim(mat('thatch'), 0.5);
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const px of [l + 9.5, r - 9.5]) for (const dy of [41, 24]) { ctx.moveTo(px - 2.5, y - dy - 1.2); ctx.lineTo(px + 2.5, y - dy + 1.2); } // (top and bottom, clear of the name)
    ctx.stroke();
  }
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const tx = x - (lw + tw) / 2;
  ctx.font = `700 12px ${SANS}`;
  ctx.fillStyle = L.ink;
  ctx.fillText(label, tx, y - 32);
  if (time) {
    ctx.font = `600 11px ${SANS}`;
    ctx.fillStyle = L.time;
    ctx.fillText(time, tx + lw, y - 31.5);
  }
  ctx.textAlign = 'start';
  return { x0: l - (edo || meiji ? 5 : 0), y0: y - (edo || meiji ? 54 : 48), x1: r + (edo || meiji ? 5 : 0), y1: y - 20 };
};

export { signOf };
