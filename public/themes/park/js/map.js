// The map as the world last laid it: its edges (BOUNDS) and its squares (GROUND), which the railway, the gate and
// the wall are laid round, and the paving's worked out from. backdropKey (themes/park.js) sets them, each frame.
let BOUNDS = null;  // the map's edges: { minX, maxX, minY, maxY }
let GROUND = null;  // the world's squares ('x,y' -> its kind)
let GROUND_GEN = 0; // (one more each time they're laid again)

// (set from the other modules: what's imported can't be assigned to)
const setBounds = (v) => (BOUNDS = v);
const setGround = (v) => (GROUND = v);
const setGroundGen = (v) => (GROUND_GEN = v);

export { BOUNDS, GROUND, GROUND_GEN, setBounds, setGround, setGroundGen };
