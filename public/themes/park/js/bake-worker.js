// The bake, off the main thread (bake.js): a worker that makes a drawn subject's bake as bake.js asks, in the
// look it's given, and sends it back (its ImageBitmap handed over, not copied). The same make() and the same drawings as
// on the main thread, so a bake comes out the same either way; only who waits for the canvas to rasterize it changes.
//
// Asked: { ask, id, name, args, band, seed, z, look }: name, the subject's in drawn/index.js; look, all the drawing
// reads of the frame it's for (bake.js lookState: how dark and warm, the tints, the snow, the season, the ink's zoom).
// Answers { ask, id, e } (the bake: { img, w, h, l, u, z, lights, bytes }), or { ask, id, err } when it can't.
import { DRAWN } from './drawn/index.js';
import { make } from './bake.js';
import { setDarkness, setTint } from '../../../fieldguide/dim.js';
import { setSnow } from '../../../fieldguide/snow.js';
import { inkZoom } from '../../../fieldguide/ink.js';
import { setSeasonNow } from './seasons.js';

/** Sets the look a bake is made in, as the main thread had it when it asked. */
function setLook({ dark, warm, tints, snow, season, ink }) {
  setTint(tints[0], tints[1]);
  setDarkness(dark, warm);
  setSnow(snow);
  setSeasonNow(season);
  inkZoom(ink);
}

onmessage = ({ data: q }) => {
  const mod = DRAWN[q.name];
  let e = null;
  let err = mod ? null : `no drawing called ${q.name}`;
  if (mod) {
    try {
      setLook(q.look);
      e = make(mod, q.args, q.band, q.seed, q.z);
      if (!e) err = 'no canvas';
    } catch (x) {
      err = String(x?.message || x);
    }
  }
  postMessage({ ask: q.ask, id: q.id, e, err }, e?.img ? [e.img] : []);
};
