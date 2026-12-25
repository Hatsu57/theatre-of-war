// Map geometry shared by terrain, markers, arcs and cameras.
// Lambert azimuthal equal-area projection (see projection.js); world origin at the map centre.
import { laea, laeaInv, BOUNDS, MAP_W as W, MAP_H as H, MAP_CX, MAP_CY } from './projection.js';

export const MAP_W = W;
export const MAP_H = H;
/** Vertical exaggeration of the relief: world units per metre of elevation (1 unit ≈ 111 km). */
export const EXAGGERATION = 14;
export const M_TO_WORLD = EXAGGERATION / 111000;

export function project(lon, lat) {
  const [x, y] = laea(lon, lat);
  return [x - MAP_CX, -(y - MAP_CY)];
}
export function unproject(wx, wz) {
  return laeaInv(wx + MAP_CX, -wz + MAP_CY);
}
/** Texture coordinates (u right, v up) of a geographic point. */
export function toUV(lon, lat) {
  const [x, y] = laea(lon, lat);
  return [(x - BOUNDS.minX) / MAP_W, (y - BOUNDS.minY) / MAP_H];
}
/** Pixel position on a canvas of w×h covering the map (row 0 = top/north). */
export function toPx(lon, lat, w, h) {
  const [x, y] = laea(lon, lat);
  return [((x - BOUNDS.minX) / MAP_W) * w, ((BOUNDS.maxY - y) / MAP_H) * h];
}

// Height field registry: published once the elevation model is decoded. Cells are centred:
// cell (i, j) covers [i, i+1) x [j, j+1) of a w x h grid spanning the map, north row first.
const field = { grid: null, elev: null, w: 0, h: 0 };
export function setHeightField(grid, w, h, elev = null) {
  field.grid = grid; field.w = w; field.h = h; field.elev = elev;
}
function cellCoords(wx, wz) {
  const fx = ((wx + MAP_W / 2) / MAP_W) * field.w - 0.5;
  const fy = ((wz + MAP_H / 2) / MAP_H) * field.h - 0.5;
  return [Math.min(Math.max(fx, 0), field.w - 1.0001), Math.min(Math.max(fy, 0), field.h - 1.0001)];
}
/** Terrain height (world units) at a world-space x/z position, water clamped to 0. Bilinear. */
export function heightAtWorld(wx, wz) {
  if (!field.grid) return 0;
  const [fx, fy] = cellCoords(wx, wz);
  const x0 = Math.floor(fx), y0 = Math.floor(fy);
  const tx = fx - x0, ty = fy - y0;
  const g = field.grid, w = field.w;
  const i = y0 * w + x0;
  const a = g[i] * (1 - tx) + g[i + 1] * tx;
  const b = g[i + w] * (1 - tx) + g[i + w + 1] * tx;
  return Math.max(0, a * (1 - ty) + b * ty);
}
function cr(p0, p1, p2, p3, t) {
  return p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)));
}
/** Smooth (Catmull-Rom bicubic) terrain height, used by the close-up ground terrain and camera. */
export function heightAtWorldSmooth(wx, wz) {
  if (!field.grid) return 0;
  const [fx, fy] = cellCoords(wx, wz);
  const x1 = Math.floor(fx), y1 = Math.floor(fy);
  const tx = fx - x1, ty = fy - y1;
  const g = field.grid, w = field.w, h = field.h;
  const at = (x, y) => g[Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))];
  const row = (y) => cr(at(x1 - 1, y), at(x1, y), at(x1 + 1, y), at(x1 + 2, y), tx);
  return Math.max(0, cr(row(y1 - 1), row(y1), row(y1 + 1), row(y1 + 2), ty));
}
/** Elevation in metres (negative = sea or lake depth), nearest cell. */
export function elevationAtWorld(wx, wz) {
  if (!field.elev) return 0;
  const [fx, fy] = cellCoords(wx, wz);
  return field.elev[Math.round(fy) * field.w + Math.round(fx)];
}
export function isWaterAtWorld(wx, wz) {
  return elevationAtWorld(wx, wz) < 0;
}
export function heightAt(lon, lat) {
  const [x, z] = project(lon, lat);
  return heightAtWorld(x, z);
}
export function worldPos(lon, lat, lift = 0) {
  const [x, z] = project(lon, lat);
  return [x, heightAtWorld(x, z) + lift, z];
}
/** Approximate world units per degree of longitude at a latitude (for local offsets). */
export function unitsPerLonDeg(lat) {
  return Math.cos((lat * Math.PI) / 180);
}
