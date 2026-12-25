// Lambert azimuthal equal-area projection centred on the map (the projection Europe's
// statistical agencies use, EPSG:3035 style). Pure functions shared by build scripts and the app.
// Units: 1 unit ≈ 1 degree of great-circle arc (≈111 km). World space: x = east, z = -north.

export const REGION = { west: -25, east: 63, south: 20, north: 72 };
export const ORIGIN = { lon: 19, lat: 46 };
export const R = 180 / Math.PI;

const D2R = Math.PI / 180;
const sin0 = Math.sin(ORIGIN.lat * D2R);
const cos0 = Math.cos(ORIGIN.lat * D2R);

/** [lon, lat] → [x, y] (y north-positive). */
export function laea(lon, lat) {
  const phi = lat * D2R;
  const dl = (lon - ORIGIN.lon) * D2R;
  const cp = Math.cos(phi), sp = Math.sin(phi), cdl = Math.cos(dl);
  const k = Math.sqrt(2 / (1 + sin0 * sp + cos0 * cp * cdl));
  return [R * k * cp * Math.sin(dl), R * k * (cos0 * sp - sin0 * cp * cdl)];
}

/** [x, y] → [lon, lat]. */
export function laeaInv(x, y) {
  const rho = Math.hypot(x, y);
  if (rho < 1e-9) return [ORIGIN.lon, ORIGIN.lat];
  const c = 2 * Math.asin(Math.min(1, rho / (2 * R)));
  const sc = Math.sin(c), cc = Math.cos(c);
  const lat = Math.asin(cc * sin0 + (y * sc * cos0) / rho) / D2R;
  const lon = ORIGIN.lon + Math.atan2(x * sc, rho * cos0 * cc - y * sin0 * sc) / D2R;
  return [lon, lat];
}

/** Projected bounding rectangle of the region (computed by walking its outline). */
function computeBounds() {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  const add = (lon, lat) => {
    const [x, y] = laea(lon, lat);
    minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
  };
  for (let t = 0; t <= 1; t += 0.01) {
    const lon = REGION.west + (REGION.east - REGION.west) * t;
    const lat = REGION.south + (REGION.north - REGION.south) * t;
    add(lon, REGION.south); add(lon, REGION.north); add(REGION.west, lat); add(REGION.east, lat);
  }
  // Trim the empty corners a little: the region's outline is curved in this projection.
  const padX = (maxX - minX) * 0.03, padY = (maxY - minY) * 0.03;
  return { minX: minX + padX, maxX: maxX - padX, minY: minY + padY * 0.5, maxY: maxY - padY };
}
export const BOUNDS = computeBounds();
export const MAP_W = BOUNDS.maxX - BOUNDS.minX;
export const MAP_H = BOUNDS.maxY - BOUNDS.minY;
export const MAP_CX = (BOUNDS.minX + BOUNDS.maxX) / 2;
export const MAP_CY = (BOUNDS.minY + BOUNDS.maxY) / 2;
