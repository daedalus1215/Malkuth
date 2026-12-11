// A ride's load (who's aboard, by the prompt cycle) and the build loop over whatever stage it's at (PARK.md).
// (Moved out of themes/park.js as it was: see its head for the whole park.)
import { iso, hash2, clamp, ellipse, alpha } from '../../../draw.js';
import { dim } from '../../../fieldguide/dim.js';
import { BUSY, IN_TURN, stagesOf, rideOf, rideAt, OPEN, stallOpen, buildings, earned,
  SLEEP_GREY } from './buildings.js';
import { S, ensure, sprite } from './sprites.js';
import { TRAIN_CAP, TRAIN_BOARD } from './railway.js';
import { NOW } from './tick.js';
import { pool } from './night.js';
import { fieldGuide, drawnOf } from './art.js';
import { HI_VIS, drawStaffFigure } from './people.js';

// ---------- a ride's load: who's aboard, by the prompt cycle (PARK.md) ----------

/** What its META says of a ride's riders: how many, where its queue's head and its exit are, how long a load boards. */
function rideMeta(e) {
  const m = S.meta?.[e.own ? e.kind : rideOf(e)?.kind] || {};
  // (a ride of yours is in and out through the gap in its hedge, at the middle of its front: its queue outside it)
  if (e.own) return { cap: m.capacity || 8, ent: OWN_GATE.ent, exit: OWN_GATE.exit, board: m.board_secs || 4 };
  // (the train: in and out of its station's front door, its queue to the left of it and the way out to the right)
  if (e.train) return { cap: TRAIN_CAP, ent: [-0.25 * e.t[0] + 0.1 * e.n[0], -0.25 * e.t[1] + 0.1 * e.n[1]], exit: [0.35 * e.t[0] + 0.1 * e.n[0], 0.35 * e.t[1] + 0.1 * e.n[1]], board: TRAIN_BOARD };
  return { cap: m.capacity || 8, ent: m.entrance || [-0.6, 1.75], exit: m.exit || [0.7, 1.75], board: m.board_secs || 4 };
}
const OWN_GATE = { ent: [-0.25, 2.4], exit: [0.35, 2.4] }; // (from its middle: just past its hedge, either side of the gap)
const BOARD_WAIT = 10; // seconds past its board_secs a ride waits on its queue before it runs anyway (it's never the bottleneck)

/**
 * Keeps e.load, its ride's riders, in step with its chat (from tick, every frame): { riders (aboard), out (still to get
 * off), calling (wants guests to queue and board), callAt }. It wants a full load while a turn runs (and stalled on you)
 * and while there's news for you (its riders stay aboard, waiting on you, till you've read it); a turn that ends
 * otherwise lets them all off, and boarding still going stops; asleep, it takes none. The crowd (boardAndUnload) does the walking: it fills the seats and lets riders off.
 */
function rideLoad(e, vs) {
  const built = e.gx != null && buildings(e, vs).ride === OPEN;
  const { cap } = rideMeta(e);
  const want = built && e.gone == null && vs !== 'asleep' && !e.a?.asleep && (IN_TURN.has(vs) || vs === 'done');
  const L = e.load;
  if (!L) { // the page just opened: the ride as it stands, nobody boarding
    e.load = { riders: want ? cap : 0, out: 0, calling: false, callAt: 0, prev: vs };
    return e.load;
  }
  const ended = IN_TURN.has(L.prev) && !IN_TURN.has(vs);
  L.prev = vs;
  // (a turn ending with news for you: its riders stay aboard, waiting on you, till you've read it)
  if ((ended && vs !== 'done') || (!want && L.riders > 0)) { // all off, out of the exit
    L.calling = false;
    L.out = L.riders;
  }
  if (ended && vs === 'done') L.calling = false; // (those aboard wait; no more board)
  if (!want) L.calling = false;
  else if (!L.out && !L.calling && L.riders < cap && (vs !== 'done' || L.riders === 0)) {
    L.calling = true;
    L.callAt = NOW;
  }
  if (L.riders >= cap) L.calling = false;
  return L;
}

/** Is its ride still boarding (and not yet waited long enough on the rest to run without them)? */
const boarding = (e) => !!e.load?.calling && NOW - e.load.callAt < rideMeta(e).board + BOARD_WAIT;

/**
 * The frame of a ride (sprites.json's meta) secs into its run, when it has a spin-up (a drawn ride whose META.spin says
 * how many phases it takes, from loaded into its run: PARK.md, Open), or null when it hasn't (it's Blender, or its
 * drawing has none): its spin-up's phases, then its run's from phase 0, which its spin-up's last runs on into.
 */
function spinFrame(ride, secs) {
  const spin = drawnOf(ride.kind, { group: ride.kind })?.META?.spin;
  if (!spin) return null;
  const n = Math.max(0, Math.floor(secs * ride.fps));
  return n < spin ? 'spin' + n : 'run' + ((n - spin) % ride.run);
}

/**
 * Which frame of its ride a chat shows now: a stage while it's going up; once it's built, running (when it's boarded:
 * spinning up first, from when its run began, if it's drawn with a spin-up), 'loaded' (riders aboard, stopped:
 * boarding, stalled on you, news for you, letting them off), or 'idle' (empty).
 */
function rideFrame(e, vs, t) {
  const ride = rideOf(e);
  const { ride: stage } = buildings(e, vs);
  if (stage !== OPEN) return { ride, stage, frame: 'stage' + stage };
  const idx = S.meta[ride.kind].index;
  const riders = e.load ? e.load.riders : (IN_TURN.has(vs) || vs === 'done') ? 1 : 0;
  let frame = riders > 0 ? 'loaded' : 'idle';
  if (BUSY.has(vs) && !boarding(e)) {
    frame = (e.spunAt != null && spinFrame(ride, t - e.spunAt)) || 'run' + (Math.floor(t * ride.fps + (e.seed || 0) * 7) % ride.run);
  }
  if (frame === 'loaded' && idx.loaded == null) frame = 'idle';
  if (frame === 'idle' && idx.idle == null) frame = 'stage' + stagesOf(ride.kind); // (sprites from before idle)
  return { ride, stage, frame };
}

const ENTS = new Map(); // the chats drawn, by id: the console's portrait finds its chat's ride here

// ---------- the build loop: over whatever stage a ride (or a stall) is at, while its turn runs (PARK.md) ----------

// where a ride's builders work, in tiles from its middle, and which way they face (dirOf's): along its front edges,
// facing in, so they stand in front of what they're building
const CREW = [[-0.55, 1.35, 1], [1.35, -0.35, 2], [0.6, 1.4, 1]];

/** A builder: hammering (in time, each a beat apart), walking, or (the turn waiting on you) standing still. */
function builder(ctx, gx, gy, dir, { t, k, mode }) {
  const [x, y] = iso(gx, gy);
  const f = mode === 'hammer' ? `hammer${dir}_${Math.floor(t * 4 + k * 1.7) % 2}`
    : mode === 'walk' ? `walk${dir}_${Math.floor(t * 7 + k) % 4}` : `stand${dir}`;
  ellipse(ctx, x, y, 6, 3);
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fill();
  if (fieldGuide()) drawStaffFigure(ctx, x, y, dir, { t, k, mode }); // (under Field guide: the Figure, in staff's kit)
  else sprite(ctx, 'staff', f, x, y, HI_VIS);
}

/**
 * A burst of weld sparks at (x, y) on screen, every so often: a flash, then a spray falling away. seed staggers one
 * site's from another's, and where on the structure each burst is.
 */
function sparks(ctx, x, y, t, seed, spread, height) {
  const P = 1.1;
  const n = Math.floor(t / P + seed);
  const ph = (t / P + seed) % 1;
  if (ph > 0.45) return;
  const u = ph / 0.45;
  // (out to one side or the other of what's built, anywhere up its height: never under the bubble at its top middle)
  const side = hash2(n, Math.floor(seed * 97)) < 0.5 ? -1 : 1;
  const sx = x + side * spread * (0.35 + 0.65 * hash2(Math.floor(seed * 97), n));
  const sy = y - height * (0.2 + 0.7 * hash2(n + 7, 3));
  ctx.save();
  if (u < 0.35) { // the flash
    ctx.fillStyle = alpha(dim('#fffbe0'), 1 - u / 0.35);
    ctx.beginPath();
    ctx.arc(sx, sy, 4.5 * (1 - u * 0.6), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = alpha(dim('#9fe8ff'), 0.6 * (1 - u / 0.35)); // (the arc's blue)
    ctx.beginPath();
    ctx.arc(sx, sy, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI * (0.1 + 0.8 * hash2(n, i));
    const v = 14 + hash2(i, n) * 16;
    const px = sx + Math.cos(a) * v * u;
    const py = sy + Math.sin(a) * v * u + 34 * u * u; // (falling)
    ctx.fillStyle = alpha(dim(i % 3 ? '#ffc23d' : '#fff6c8'), 1 - u * u);
    ctx.fillRect(Math.round(px) - 1, Math.round(py) - 1, 2, 2);
  }
  ctx.restore();
}

/** A ride going up: its builders at its front, and sparks on what's built so far, higher as it rises. */
function buildLoop(ctx, e, cx, cy, stage, vs, t) {
  if (!S.meta.staff) return;
  const going = BUSY.has(vs); // (a turn waiting on you: the site stops where it is)
  const seed = e.seed || 0;
  CREW.slice(0, stage < 2 ? 2 : 3).forEach(([dx, dy, dir], k) => {
    if (k === 2 && going) { // the third fetches and carries, back and forth along the front
      const q = (t / 9 + seed) % 1;
      const back = q > 0.5;
      const s = back ? 2 - q * 2 : q * 2;
      builder(ctx, cx - 1.1 + 2.2 * s, cy + 1.45, back ? 2 : 0, { t, k, mode: 'walk' });
      return;
    }
    builder(ctx, cx + dx, cy + dy, dir, { t, k, mode: going ? 'hammer' : 'stand' });
  });
  if (going && stage >= 1) {
    const [x, y] = iso(cx, cy);
    sparks(ctx, x, y, t, seed, 44, 12 + stage * 12);
  }
}

function drawStation(ctx, e, { vs, t, band }) {
  if (!ensure()) return null;
  ENTS.set(e.id, e);
  const [cx, cy] = rideAt(e);
  const now = rideFrame(e, vs, t);
  const { ride, stage } = now;
  let { frame } = now;
  // (when its run began, for a spin-up (spinFrame): kept here, where it's drawn every frame, so the map's clock is it)
  const runs = /^(run|spin)\d/.test(frame);
  if (runs !== (e.spunAt != null)) {
    e.spunAt = runs ? t : null;
    ({ frame } = rideFrame(e, vs, t));
  }
  const [x, y] = iso(cx, cy);
  // asleep: its colour gone grey and the ride faded back (no ctx.filter: it isn't drawn everywhere, and is slow)
  const asleep = vs === 'asleep';
  if (asleep) ctx.globalAlpha *= 0.6;
  const box = sprite(ctx, ride.kind, frame, x, y, asleep ? SLEEP_GREY : band, 1, { group: ride.kind, seed: e.seed });
  if (asleep) ctx.globalAlpha /= 0.6;
  if (stage !== OPEN && !asleep && e.gone == null) buildLoop(ctx, e, cx, cy, stage, vs, t);
  // (after dark: floodlit, in its colour while it runs; a site going up has its work lights)
  else if (!asleep && e.gone == null) pool(ctx, x, y + 10, BUSY.has(vs) && /^#[0-9a-f]{6}$/i.test(band || '') ? band : 'ride', BUSY.has(vs) ? 1 : 0.55);
  if (stage !== OPEN && !asleep && e.gone == null && BUSY.has(vs)) pool(ctx, x, y, 'work', 0.6);
  return box;
}

// a little past its middle: over the lamps at the area's corners it stands beside
const stationDepth = (e) => { const [cx, cy] = rideAt(e); return cx + cy + 0.6; };

// See-through: the bays down a ride's right side (lower right on screen) and the arch across its front are drawn over
// it, so a tall ride hides behind its own arcade. While you look at a chat (the pointer on it, or picked out) they
// fade back to PEEK, over a sixth of a second, and the ride shows through. What stands behind it never fades.
const PEEK = 0.25;
const PEEK_RATE = 6; // (per second: 0 to 1 in a sixth of one)
/** How much of a chat's building at depth d still shows: all of it, unless it stands in front of the ride (seeThrough). */
const seeThrough = (e, d) => (d > stationDepth(e) ? 1 - (1 - PEEK) * (e.peek || 0) : 1);

/** A chat's stalls, each at its own depth, and each opening the chat when clicked. */
function stallsOf(e, band) {
  const vs = e.a.vs || e.a.state;
  const asleep = vs === 'asleep';
  const [cx, cy] = rideAt(e);
  const { stalls, built } = buildings(e, vs);
  const has = earned(built);
  const fadeOf = () => (e.gone != null ? clamp(1 - (NOW - e.gone), 0, 1) : 1) * (asleep ? 0.6 : 1);
  const tint = asleep ? SLEEP_GREY : band;
  const of = { group: rideOf(e).kind, seed: e.seed }; // (its arcade: drawn only once the whole chat is, art.js)
  const out = [];
  // over the whole arcade (the turrets behind its back corners, the arch across the ride's front)
  const decor = (kind, frame, gx, gy, d) => out.push({
    d,
    draw: (ctx) => {
      if (!S.meta[kind]) return null;
      const [x, y] = iso(gx, gy);
      const a = ctx.globalAlpha;
      ctx.globalAlpha = a * fadeOf() * seeThrough(e, d);
      sprite(ctx, kind, frame, x, y, tint, 1, of);
      ctx.globalAlpha = a;
      return null;
    },
  });
  if (has.towers) for (const sx of [-1, 1]) decor('trim', 'tower', cx + sx * 2.45, cy - 2.45, cx + cy - 4.1);
  if (has.arch) decor('arch', 'arch', cx, cy + 1.75, cx + cy + 1.75);
  return out.concat(stalls.map((st) => {
    const [gx, gy] = [cx + st.at[0], cy + st.at[1]];
    return {
      d: gx + gy,
      draw: (ctx) => {
        const [x, y] = iso(gx, gy);
        const a = ctx.globalAlpha;
        ctx.globalAlpha = a * fadeOf() * seeThrough(e, gx + gy);
        const facing = S.meta.stall.facings ? `r${st.at[2]}` : ''; // (stall sprites from before they faced out: as they are)
        const box = sprite(ctx, 'stall', st.kind + st.stage + facing, x, y, asleep ? SLEEP_GREY : band, 1, of);
        if (st.stage === stallOpen() && !asleep) pool(ctx, x, y, 'stall', ctx.globalAlpha); // (after dark: its counter lit)
        // and over an open bay, what the arcade's earned (the lights chasing, twice a second, while it's awake)
        if (st.stage === stallOpen() && S.meta.trim && facing) {
          if (has.flags) sprite(ctx, 'trim', `flags${facing}`, x, y, tint, 1, of);
          if (has.lights) sprite(ctx, 'trim', `lights${asleep ? 1 : Math.floor(NOW * 2 + st.n) % 2}${facing}`, x, y, tint, 1, of);
        }
        ctx.globalAlpha = a;
        // going up: one builder at its counter, hammering while the turn runs, and a spark now and then
        if (st.stage < stallOpen() && !asleep && e.gone == null && S.meta.staff) {
          const going = BUSY.has(vs);
          const out = [[0, 0.45], [0.45, 0], [0, -0.45], [-0.45, 0]][st.at[2] || 0];
          const dir = [1, 2, 3, 0][st.at[2] || 0]; // (facing back in, at its open side)
          builder(ctx, gx + out[0], gy + out[1], dir, { t: NOW, k: st.n, mode: going ? 'hammer' : 'stand' });
          if (going && st.stage >= 1) sparks(ctx, x, y, NOW, (e.seed || 0) + st.n * 0.37, 16, 10 + st.stage * 10);
        }
        return box && e.gone == null ? { id: e.id, ...box } : null;
      },
    };
  }));
}

export { rideMeta, OWN_GATE, rideLoad, spinFrame, rideFrame, ENTS, drawStation, stationDepth, PEEK, PEEK_RATE, seeThrough,
  stallsOf };
