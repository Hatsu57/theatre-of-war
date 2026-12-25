// Constantinople's sea walls [lon, lat], from the Marmara end of the land walls round the point to the upper Horn.
// The walls stood at the water's edge; the ground now outside them is mostly modern fill.
/** The land walls from the Horn to the Marmara: the wall round Blachernae (first three stretches), then Theodosius' line from the Tekfur palace by the gates. */
export const LAND_WALL = [[28.9437, 41.0402], [28.9418, 41.0388], [28.9398, 41.0368], [28.9400, 41.0345], [28.9352, 41.0291], [28.9305, 41.0235], [28.9262, 41.0190], [28.9225, 41.0128], [28.9208, 41.0056], [28.9211, 40.9990], [28.9228, 40.9935], [28.9238, 40.9888]];
export const MARMARA = [[28.9280, 40.9932], [28.9330, 40.9975], [28.9385, 41.0010], [28.9430, 41.0030], [28.9520, 41.0036], [28.9650, 41.0030], [28.9745, 41.0022], [28.9790, 41.0030], [28.9825, 41.0046], [28.9848, 41.0070], [28.9865, 41.0110], [28.9860, 41.0150]];
export const HORN = [[28.9780, 41.0195], [28.9680, 41.0225], [28.9580, 41.0275], [28.9510, 41.0325], [28.9460, 41.0385]];

/** Wraps an elevation function so that the sea comes up to the walls and the ground inside them stays dry. */
export function medievalShore(elevation, toXZ) {
  const line = [LAND_WALL[LAND_WALL.length - 1], ...MARMARA, ...HORN].map(toXZ), nM = MARMARA.length, n = line.length;
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (const [x, z] of line) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  /** Metres seaward of the wall (negative inside), or null where the wall's shore does not reach. */
  const seaward = (x, z) => {
    if (x < x0 - 60 || x > x1 + 760 || z < z0 - 160 || z > z1 + 760) return null;
    let best = Infinity, side = 0, seg = 0, end = false;
    for (let i = 0; i < n - 1; i++) { const [ax, az] = line[i], dx = line[i + 1][0] - ax, dz = line[i + 1][1] - az, q = ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), t = Math.max(0, Math.min(1, q)), d = Math.hypot(x - ax - dx * t, z - az - dz * t); if (d < best - 1e-6) { best = d; seg = i; side = dx * (z - az) - dz * (x - ax); end = (i === 0 && q < 0) || (i === n - 2 && q > 1); } }
    if (end) return null;
    // The line runs anticlockwise round the city (west to east along the south), so the sea is on its right hand.
    if (side > 0) return best < (seg < nM ? 750 : seg === nM ? 260 : 130) ? best : null;
    return -best;
  };
  const f = (x, z) => {
    const e = elevation(x, z), d = seaward(x, z); if (d === null) return e;
    if (d > 0) return Math.min(e, Math.max(-9, 2.2 - Math.max(0, d - 4) * 0.45));
    // inside, a gentle rise from the foot of the wall, so that the slope does not break through it
    return d > -300 ? Math.min(Math.max(e, 2.2 + Math.min(2, -d * 0.04)), 2.4 + Math.max(0, -d - 12) * 0.2) : e;
  };
  f.seaward = seaward; return f;
}

/**
 * The Zwin in 1340: the inlet from the North Sea past Cadzand up to Sluis, silted up since and now farmland.
 * [lon, lat, half the width in metres]. Its course is known; the width is an approximation, no source gives one.
 */
export const ZWIN = [[3.345, 51.412, 2600], [3.360, 51.374, 1900], [3.374, 51.347, 1500], [3.384, 51.326, 950], [3.386, 51.313, 420]];
/** Wraps an elevation function so that a lost inlet is under water again. seaward(x, z): metres inside its shore (negative on land). */
export function lostInlet(elevation, toXZ, course) {
  const L = course.map(([lon, lat, w]) => [...toXZ([lon, lat]), w]);
  const seaward = (x, z) => {
    let best = -1e9;
    for (let i = 0; i < L.length - 1; i++) { const [ax, az, aw] = L[i], dx = L[i + 1][0] - ax, dz = L[i + 1][1] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); best = Math.max(best, aw + (L[i + 1][2] - aw) * t - Math.hypot(x - ax - dx * t, z - az - dz * t)); }
    return best + 70 * Math.sin(x * 0.0041 + 1.3) * Math.sin(z * 0.0033) + 24 * Math.sin(x * 0.013 - z * 0.009); // no shore is drawn with a ruler
  };
  const f = (x, z) => { const e = elevation(x, z), d = seaward(x, z); return d > 0 ? Math.min(e, Math.max(-7, 1 - d * 0.12)) : d > -60 ? Math.max(e, 1) : e; };
  f.seaward = seaward; return f;
}
