// Loads the bundled geographic data: 16-bit elevation model (4096 px wide), relief normals,
// land/depth mask, hydrography, and the index of historical border snapshots.
import geoPack from './generated/geo.pack.js';
import { unpack, decodeRing } from '../utils/packed.js';
import { M_TO_WORLD } from '../utils/geo.js';
import { loadGzipAsset, loadImageAsset } from '../utils/assets.js';
import { loadBorderIndex } from '../utils/borders.js';

let cache = null;
export function loadMapData(onProgress = () => {}) {
  if (!cache) cache = (async () => {
    let done = 0;
    const step = (p) => p.then((v) => { done += 1; onProgress(done / 5); return v; });
    const [raw, normals, aux, geo, borderIndex] = await Promise.all([
      step(loadGzipAsset('heights')),
      step(loadImageAsset('normals')),
      step(loadImageAsset('aux')),
      step(unpack(geoPack)),
      step(loadBorderIndex()),
    ]);
    const meta = window.__TWA_META || { W: 4096, H: 2870 };
    const w = meta.W, h = Math.round(raw.byteLength / 2 / w);
    const elev = new Int16Array(raw.buffer, raw.byteOffset, w * h);
    const heights = new Float32Array(w * h);
    for (let i = 0; i < heights.length; i++) heights[i] = elev[i] > 0 ? elev[i] * M_TO_WORLD : 0;
    const polys = (list) => list.map((p) => p.map(decodeRing));
    return {
      dem: { w, h, heights, elev },
      normals,
      aux,
      land: polys(geo.land),
      lakes: polys(geo.lakes),
      rivers: geo.rivers.map(([width, ring]) => ({ width, pts: decodeRing(ring) })),
      borderIndex,
    };
  })();
  return cache;
}
