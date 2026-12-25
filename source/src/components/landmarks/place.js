// Sets a landmark on the ground view's terrain: full detail near by, plain masses far off, and on a
// slope a stone terrace under it, as the builders themselves made.
import * as THREE from 'three';
import { Mason, M } from './mason.js';

/** bearing: compass direction (degrees) that the building's long axis (+z, the altar end) faces; or give yaw. */
export function placeBuilding({ build, x, z, bearing = 90, yaw, H, group, keep, mat, near = 900, terrace = true, rise = 6, plinth = true, dy = 0, decks, floors, solids }) {
  const ry = yaw ?? Math.PI - THREE.MathUtils.degToRad(bearing);
  const hi = new Mason(1), lo = new Mason(0); build(hi); build(lo);
  let ax = 0, bx = 0, az = 0, bz = 0; for (let i = 0; i < hi.p.length; i += 3) { if (hi.p[i + 1] > 3) continue; ax = Math.min(ax, hi.p[i]); bx = Math.max(bx, hi.p[i]); az = Math.min(az, hi.p[i + 2]); bz = Math.max(bz, hi.p[i + 2]); }
  let min = Infinity, max = -Infinity, sum = 0; const c = Math.cos(ry), s = Math.sin(ry), N = 6;
  for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) { const lx = ax + ((bx - ax) * i) / N, lz = az + ((bz - az) * j) / N, h = H(x + lx * c + lz * s, z - lx * s + lz * c); min = Math.min(min, h); max = Math.max(max, h); sum += h; }
  let y = H(x, z);
  if (terrace) { const mean = sum / (N + 1) ** 2; y = Math.min(max, mean + rise); if (plinth && y - min > 2.5) for (const k of [hi, lo]) k.loft([[ax - 3, az - 3], [bx + 3, az - 3], [bx + 3, bz + 3], [ax - 3, bz + 3]], min - y - 3, [[ax - 2, az - 2], [bx + 2, az - 2], [bx + 2, bz + 2], [ax - 2, bz + 2]], 0.02, M.stone, '#a89c84', true, M.ashlar, '#a59a84'); }
  // Floors one can stand on: [x, z, cos, sin, x0, x1, z0, z1, height].
  for (const [p, q, r, t, h] of floors || (terrace && plinth && y - min > 2.5 ? [[ax - 2, bx + 2, az - 2, bz + 2, 0]] : [])) decks?.push([x, z, c, s, p, q, r, t, y + h]);
  // Steps from the ground up to the door, which faces -z.
  if (terrace && plinth && y - min > 2.5) {
    const zf = az - 2, drop = y - H(x + zf * s, z + zf * c);
    if (drop > 0.35 && drop < 9) {
      const n = Math.ceil(drop / 0.34), w = Math.min(13, (bx - ax) * 0.3);
      for (const k of [hi, lo]) for (let i = 1; i <= n; i++) k.box(0, -drop - 1.5, zf - i * 0.55 + 0.27, w + i * 0.12, drop + 1.5 - (i * drop) / (n + 1), 0.56, M.ashlar, i & 1 ? '#b3a88f' : '#a99e86');
      for (let i = 1; i <= n; i += 2) decks?.push([x, z, c, s, -w / 2, w / 2, zf - (i + 1) * 0.55, zf - (i - 1) * 0.55, y - ((i + 0.5) * drop) / (n + 1)]);
    }
  }
  const lod = new THREE.LOD(); lod.position.set(x, y + dy, z); lod.rotation.y = ry;
  for (const [k, d] of [[hi, 0], [lo, near]]) { const m = new THREE.Mesh(keep(k.geometry()), mat); m.castShadow = m.receiveShadow = true; m.raycast = () => {}; lod.addLevel(m, d, 0.06); }
  // Its walls stop whoever walks into them; its open doors and arches do not.
  if (solids) {
    const P = hi.p, seen = new Set();
    for (let i = 0; i < P.length; i += 9) {
      const y0 = Math.min(P[i + 1], P[i + 4], P[i + 7]), y1 = Math.max(P[i + 1], P[i + 4], P[i + 7]); if (y1 - y0 < 0.45 || Math.abs(hi.n[i + 1]) > 0.4) continue;
      let a = 0, b = 3, best = -1; for (const [u, v] of [[0, 3], [3, 6], [0, 6]]) { const d = Math.hypot(P[i + u] - P[i + v], P[i + u + 2] - P[i + v + 2]); if (d > best) { best = d; a = u; b = v; } } if (best < 0.12) continue;
      const A = [P[i + a], P[i + a + 2]], B = [P[i + b], P[i + b + 2]]; if (y + dy + y0 - H(x + A[0] * c + A[1] * s, z - A[0] * s + A[1] * c) > 5) continue;
      const k = [...(A[0] + A[1] * 1.7 < B[0] + B[1] * 1.7 ? [...A, ...B] : [...B, ...A]), y0].map((q) => Math.round(q * 5)).join(); if (seen.has(k)) continue; seen.add(k);
      solids.sheet(x + A[0] * c + A[1] * s, z - A[0] * s + A[1] * c, x + B[0] * c + B[1] * s, z - B[0] * s + B[1] * c, 0.06, [y + dy + y0, y + dy + y0], [y + dy + y1, y + dy + y1]);
    }
  }
  group.add(lod); return lod;
}

/** Height of the highest terrace under (x, z), or -Infinity. */
export function deckHeight(decks, x, z) {
  let h = -Infinity;
  for (const [ox, oz, c, s, x0, x1, z0, z1, y] of decks || []) { const dx = x - ox, dz = z - oz, lx = dx * c - dz * s, lz = dx * s + dz * c; if (y > h && lx > x0 && lx < x1 && lz > z0 && lz < z1) h = y; }
  return h;
}
