// Warcraft Town's figures (docs/specs/warcraft-town.md §4, §18), shared by every race: a race's figures (its set from
// figures-math.js figureSet, its colours, and how each is put) baked as pose frames (4 facings × 8 phases a pose)
// through the bake cache, cropped to the figure's reach, and laid on the map. Human's are human-figures.js's.
//
// Team colour is drawn on at draw time (tint: true, the default): a frame is baked once with its team cloth in white
// and a mask of it, and the mask is multiplied in the team's colour as it's drawn, so the eight teams share one set
// (bake.js tint). tint: false bakes each team's own frames instead.
//
//   const S = solids(), bk = bakery(S, { dpr });
//   const F = figures(S, bk, HUMAN);
//   // each frame, after bk.run():
//   F.draw(ctx, { kind: 'peasant', pose: 'hammer', facing, t, off, team: '#2a5cff', wx, wy }, { zoom });
import { viewState } from '../../../fieldguide/dim.js';
import { K, FIGURE, facingAngle, figureParts } from '../../../solid/figures-math.js';

/**
 * A race's figures on bakery bk (bake.js) and S: draw(ctx, figure, { zoom }) puts one on the map. race: { set (its
 * figureSet), colours (its materials' colours, team the one tinted), put(S, f, kind, pose, phase) }. figure: { kind,
 * pose, facing (its way on the map, an angle), t (seconds) or dist (squares walked), off (its offset into its loop),
 * team ('#rrggbb'), wx, wy, z }. tint: team colour drawn on at draw time (true) or baked into each team's frames.
 * Returns what bk.look did: 'baked', 'step' or 'silhouette'.
 */
export function figures(S, bk, { set, colours, put }, { tint = true } = {}) {
  for (const [k, h] of Object.entries(colours)) if (!S.has(k)) S.material(k, h);
  const looks = new Map(); // (kind|pose|phase|facing|team → { keys, put, frame }, worked out once)
  const mass = new Map(); // (team → a figure's flat silhouette: a slim box in its cloth, for before its frames are baked)
  const massOf = (team) => mass.get(team) || mass.set(team, [{ x: -0.07, y: -0.07, w: 0.14, d: 0.14, z: 0, h: 24, hex: team }]).get(team);
  function lookFor(fr, team) {
    const band = tint ? '' : team;
    const id = `${fr.kind}|${fr.pose}|${fr.phase}|${fr.facing}|${band}`;
    let l = looks.get(id);
    if (!l) {
      const { kind, pose, phase, facing } = fr;
      l = { keys: bk.keys(figureParts(fr, band)), put: (f) => put(S, f, kind, pose, phase), frame: { K, psi: facingAngle(facing) }, period: set.POSES[pose].period };
      looks.set(id, l);
    }
    return l;
  }
  const NONE = {}, paints = new Map(); // (team → { team }: the colours a team's own frames are baked in)
  const opts = { wx: 0, wy: 0, z: 0, B: FIGURE.B, cy: FIGURE.cy, zoom: 1, put: null, colours: null, frame: null, period: 0, tint: null, mass: null, view: null };
  return {
    draw(ctx, fig, { zoom = 1 } = {}) {
      const fr = set.frameOf(fig), l = lookFor(fr, fig.team);
      opts.wx = fig.wx; opts.wy = fig.wy; opts.z = fig.z || 0; opts.zoom = zoom;
      opts.put = l.put; opts.frame = l.frame; opts.period = l.period; opts.mass = massOf(fig.team);
      opts.view = viewState(); // (a map view's fade, as on every colour round it)
      opts.tint = tint ? fig.team : null; opts.colours = tint ? NONE : paints.get(fig.team) || paints.set(fig.team, { team: fig.team }).get(fig.team);
      return bk.look(ctx, l.keys, opts);
    },
    /** How many looks are worked out (frames asked for, any step). */
    get looks() { return looks.size; },
  };
}
