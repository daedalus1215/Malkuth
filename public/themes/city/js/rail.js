// The freight railway (the last piece of the Build menu's Industry row): track you lay a square at a time, dragged
// across the lawns as the park's walkways are (Ctrl-drag takes it up), and a goods train now and then along each line
// of it (train.js: the trains, the goods sheds at a line's ends, the level crossings' barriers).
//
// A square of track is an item a square (kind 'track', kept with the rest, as a walkway is in the park). It joins the
// track next to it edge to edge, but never more than two: a line runs one way, never branching, and never right
// beside another (a square apart, they're two lines). It crosses a street straight over, both lanes at once (a level
// crossing), never at a junction and never along one; and over the river (river.js) the same, straight across it
// from bank to bank, on a rail bridge (bridges.js draws it, over the boats). A line is its squares in order, end to
// end (or round, a loop), and the train's way along it: down the middle of each square, straight across it or
// curving round its corner.
import { iso, tag } from '../../../draw.js';
import { lineWidth } from '../../../fieldguide/ink.js';
import { dim } from '../../../fieldguide/dim.js';
import { isFootpath } from './streets.js';
import { waterAt } from './river.js';
import { TRACK, DIRS, MIN_TRAIN, sqKey, keySq, across, onStreet, adoptTrack, hasTrack, trackAt, trackKeys, trackV, railKept, keepRailway, opens, linksOf,
  partnerOf, spanOf, squareWhy as flowWhy, railSiteAt as flowSite, sideTo, segOf, pointOn, offAt, shapeOf, lineOf, lines, lineAt, routeAt } from '../../../townflow/rail.js';

// what City says of laying track (Town flow's railSiteAt, its words)
const BRANCH = "Track doesn't branch: a line runs one way, a square apart from the next";
const CROSS = 'A crossing goes straight over the street, both lanes, from lawn to lawn';
const OVER = 'A rail bridge goes straight over the river, from bank to bank';
const RAIL_WORDS = {
  edge: 'Off the edge of the map', junction: 'Not at a junction: a line crosses a street between them',
  footpath: "That's the park's footpath", bridge: "That's the street's bridge over the river",
  lawns: 'Only on the lawns, and straight over a street', branch: BRANCH, cross: CROSS, over: OVER,
  tickets: (price) => `Out of tickets (${price} 🎟 a square)`, there: 'Track there already', none: 'No track there to take up',
  dropped: 'No railway here',
};
/** Why square (x, y) can't take track (Town flow's, in City's words), or null. */
const squareWhy = (x, y, ground, free) => flowWhy(x, y, ground, free, isFootpath, RAIL_WORDS);
/** Where track would go laid along stroke (Town flow's railSiteAt), in City's words. */
const railSiteAt = (stroke, opts) => flowSite(stroke, { ...opts, footpath: isFootpath, words: RAIL_WORDS });

// ---------- drawing it, laid on the ground ----------

const BALLAST = '#aaa395';
const BALLAST_EDGE = '#8c8578';
const SLEEPER = '#7c5c41';
const PANEL = '#bdb8ad'; // (a crossing's: the concrete the rails are set in, across the road)
const STEEL = '#4f565f';
const SHINE = '#cdd2d9';
const GAUGE = 0.15; // (each rail, out from the middle of the way)
let RAIL_STYLE = null; // (an era sheet's track look, e.g. Meiji's narrow gauge; null: City's)
const useRailArt = (style = null) => { RAIL_STYLE = style; };

/** A ring of map points, closed, into path p. */
function ringInto(p, pts) {
  pts.forEach(([gx, gy], i) => p[i ? 'lineTo' : 'moveTo'](...iso(gx, gy)));
  p.closePath();
}
/** Squares of track, laid: their ballast (on a street, the crossing's panel), sleepers and rails, each kind at once. */
function laySquares(g, squares, has = hasTrack, fade = 1) {
  const S = RAIL_STYLE;
  const gauge = S?.gauge ?? GAUGE;
  const width = S?.width ?? 0.34;
  const sleepW = S?.sleeperWidth ?? 0.28;
  const ballast = new Path2D();
  const panels = new Path2D();
  const sleepers = new Path2D();
  const rails = new Path2D();
  for (const [x, y] of squares) {
    const seg = segOf(x, y, ...shapeOf(x, y, has));
    const N = seg.curve ? 8 : 1;
    const side = (off) => Array.from({ length: N + 1 }, (_, i) => offAt(seg, (i / N) * seg.len, off));
    const street = onStreet(x, y);
    const W = street ? (S?.panelWidth ?? 0.42) : width;
    ringInto(street ? panels : ballast, [...side(W), ...side(-W).reverse()]);
    if (!street) {
      for (const t of [1 / 6, 0.5, 5 / 6]) {
        const L = t * seg.len;
        const [a, b, c, d] = [offAt(seg, L - 0.05, sleepW), offAt(seg, L + 0.05, sleepW), offAt(seg, L + 0.05, -sleepW), offAt(seg, L - 0.05, -sleepW)];
        ringInto(sleepers, [a, b, c, d]);
      }
    }
    for (const off of [gauge, -gauge]) side(off).forEach(([gx, gy], i) => rails[i ? 'lineTo' : 'moveTo'](...iso(gx, gy)));
  }
  g.save();
  g.globalAlpha *= fade;
  g.fillStyle = dim(S?.ballast ?? BALLAST);
  g.fill(ballast);
  g.strokeStyle = dim(S?.ballastEdge ?? BALLAST_EDGE);
  g.lineWidth = lineWidth(0.8);
  g.stroke(ballast);
  g.fillStyle = dim(S?.panel ?? PANEL);
  g.fill(panels);
  g.strokeStyle = 'rgba(0,0,0,0.18)';
  g.lineWidth = 1;
  g.stroke(panels);
  g.fillStyle = dim(S?.sleeper ?? SLEEPER);
  g.fill(sleepers);
  g.lineCap = 'round';
  g.strokeStyle = dim(S?.steel ?? STEEL);
  g.lineWidth = S?.railWidth ?? 1.7;
  g.stroke(rails);
  g.strokeStyle = dim(S?.shine ?? SHINE, 0.8);
  g.lineWidth = 0.6;
  g.stroke(rails);
  g.restore();
}

/**
 * The track, laid on the ground with the rest of it (the theme's drawOnGround: only the squares on screen). Not over
 * the river: that's on its bridge's deck, drawn each frame over the boats (bridges.js).
 */
function drawTrack(g, bounds, visible) {
  const keys = trackKeys();
  if (!keys.length || !railKept()) return; // (a sheet with no railway: its saved track kept, not drawn)
  const seen = [];
  for (const k of keys) {
    const [x, y] = keySq(k);
    const [cx, cy] = iso(x + 0.5, y + 0.5);
    if (visible(cx, cy) && !waterAt(x, y)) seen.push([x, y]);
  }
  laySquares(g, seen);
}

/** While laying track: the squares it'd go on, green, red where it can't (orange taking it up), and what it costs (or why not) by the last. */
function drawRailGhost(ctx, res, price) {
  const tiles = res?.tiles || [];
  if (!tiles.length) return;
  ctx.save();
  if (!res.up) {
    const ok = new Set(tiles.filter((t) => t.ok).map((t) => sqKey(...t.at)));
    laySquares(ctx, tiles.filter((t) => t.ok).map((t) => t.at), (x, y) => hasTrack(x, y) || ok.has(sqKey(x, y)), 0.85);
  }
  const look = (t) => (res.up ? (t.ok ? ['rgba(245,150,60,0.4)', 'rgba(245,150,60,0.95)'] : ['rgba(255,255,255,0.06)', 'rgba(255,255,255,0.4)'])
    : t.paved ? ['rgba(255,255,255,0.12)', 'rgba(255,255,255,0.55)'] : t.ok ? ['rgba(110,230,120,0.22)', 'rgba(110,230,120,0.95)'] : ['rgba(240,90,80,0.3)', 'rgba(240,90,80,0.95)']);
  for (const t of tiles) {
    const [x, y] = t.at;
    ctx.beginPath();
    [iso(x, y), iso(x + 1, y), iso(x + 1, y + 1), iso(x, y + 1)].forEach(([a, b], i) => ctx[i ? 'lineTo' : 'moveTo'](a, b));
    ctx.closePath();
    [ctx.fillStyle, ctx.strokeStyle] = look(t);
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  const last = tiles[tiles.length - 1];
  if (tiles.length > 1 || res.up || (!last.ok && !last.paved)) {
    const [x, y] = iso(last.at[0] + 0.5, last.at[1] + 0.5);
    const off = tiles.filter((t) => !t.ok && !t.paved && !t.skip).length;
    const text = res.up ? (res.n ? `Take up ${res.n} · +${-res.cost} 🎟` : res.why)
      : res.n ? `${res.n} × ${price} 🎟 = ${res.cost}${off ? ` · ${off} can't` : ''}` : res.why || "Can't";
    tag(ctx, x, y - 34, 1, text, res.up ? '#f5963c' : res.n ? '#6ee678' : '#f05a50');
  }
  ctx.restore();
}

export { TRACK, DIRS, MIN_TRAIN, sqKey, keySq, across, onStreet, adoptTrack, hasTrack, trackAt, trackKeys, trackV, railKept, keepRailway, RAIL_WORDS, opens, linksOf, partnerOf, spanOf, OVER,
  squareWhy, railSiteAt, sideTo, segOf, pointOn, offAt, shapeOf, lineOf, lines, lineAt, routeAt, laySquares, drawTrack, drawRailGhost, useRailArt };
