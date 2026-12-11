// City's people on foot: the walker on its roster, out on the pavements, the park's footpaths and the civic square
// (Town flow's paths: townflow/walks.js), each in its own clothes by its seed, at its own pace. They're scenery: no
// walker stands for an agent (the café's regulars do). Drawn with Field guide's Figure, 12px tall as the café's, its
// stride by where it is on the screen (flatStride: a planted foot keeps its pixel); dimmed at night by Figure.
import { iso, hash2 } from '../../../draw.js';
import { figure, flatStride } from '../../../fieldguide/figure.js';

const H = 12; // (a person's height on the map, as the café's regulars)
const FACING = { E: 0, S: Math.PI / 2, W: Math.PI, N: -Math.PI / 2 };
// what they wear: a coat or a shirt, and their trousers (jeans, mostly)
const TOPS = ['#c0392b', '#2e6fbf', '#e8e4da', '#3d434e', '#d9a13b', '#5a8f4e', '#8c8f96', '#7d4f9e', '#e07b39', '#2a8c82', '#b5523b', '#f2d16b'];
const LEGS = [['#3b4a66', '#2f3c54'], ['#2b2f36', '#22262c'], ['#6b5a46', '#5a4a3a'], ['#8c8f96', '#757880']];

const SPEED = 0.5; // (squares a second, about: each walks at its own pace either side of it)

/** A walker (w: walks.js's, at map point (x, y), heading w.dir), in its own clothes, walking or waiting at a kerb. */
function drawWalker(ctx, w, x, y) {
  const [px, py] = iso(x, y);
  const top = TOPS[Math.floor(hash2(w.seed, 3) * TOPS.length)];
  const legs = LEGS[Math.floor(hash2(w.seed, 5) * LEGS.length)];
  const walking = !w.wait;
  figure(ctx, px, py, { who: `walker:${w.seed}`, kit: { top, legs }, height: H,
    pose: walking ? 'walk' : 'stand', phase: walking ? flatStride(px, H, hash2(w.seed, 13) * Math.PI * 2) : 0,
    facing: FACING[w.dir], alpha: w.k, renderer: 'flat' });
}

export { drawWalker, SPEED, TOPS, LEGS };
