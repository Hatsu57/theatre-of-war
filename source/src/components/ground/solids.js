// Solid things in the ground view. The observer is a body with a width: cloth, stone, timber and men stop it, it slides
// along what it meets, goes in and out of a tent only by its doorway, and can stand on walls, towers and terraces.
const CELL = 24, BODY = 0.34;

export class Solids {
  constructor() { this.cells = new Map(); this.n = 0; this.near = Infinity; }
  _add(o, x0, x1, z0, z1) {
    this.n++; const m = BODY + 0.4;
    for (let a = Math.floor((x0 - m) / CELL); a <= Math.floor((x1 + m) / CELL); a++) for (let b = Math.floor((z0 - m) / CELL); b <= Math.floor((z1 + m) / CELL); b++) { const k = a * 65536 + b; let c = this.cells.get(k); if (!c) this.cells.set(k, (c = [])); c.push(o); }
  }
  /** Upright round thing: a pole, a trunk, a man. */
  post(x, z, r, y0, y1) { this._add({ t: 0, x, z, r, y0, y1 }, x - r, x + r, z - r, z + r); }
  /** Block turned by yaw (its x axis along (cos, -sin)), half sizes hx, hz, from y0 to y1; deck: one can stand on it. */
  block(x, z, yaw, hx, hz, y0, y1, deck = false) {
    const c = Math.cos(yaw), s = Math.sin(yaw), ex = Math.abs(c) * hx + Math.abs(s) * hz, ez = Math.abs(s) * hx + Math.abs(c) * hz;
    this._add({ t: 1, x, z, c, s, hx, hz, y0, y1, deck }, x - ex, x + ex, z - ez, z + ez);
  }
  /** Upright sheet (cloth screen, fence, palisade) between two points; y0, y1 at each end. */
  sheet(ax, az, bx, bz, r, y0, y1) { this._add({ t: 2, ax, az, bx, bz, r, y0, y1 }, Math.min(ax, bx) - r, Math.max(ax, bx) + r, Math.min(az, bz) - r, Math.max(az, bz) + r); }
  /**
   * Tent: cloth wall of radius R round a ridge of half length L (0: round), upright to `wall`, then sloping to `apex`;
   * a doorway of half width dw and height dh in the middle of its +z side (and of its -z side when back is set).
   */
  tent(t) { const R = t.R + t.L; this._add({ t: 3, ...t, c: Math.cos(t.yaw), s: Math.sin(t.yaw) }, t.x - R, t.x + R, t.z - R, t.z + R); }

  /** An opening through whatever sheets pass near (x, z): a gate in a fence. */
  gap(x, z, r) { (this.gaps ||= []).push([x, z, r]); }

  _at(x, z) { return this.cells.get(Math.floor(x / CELL) * 65536 + Math.floor(z / CELL)); }

  /** Highest thing one can stand on at (x, z) that is not above y (plus a step). */
  floor(x, z, y) {
    let h = -Infinity; const L = this._at(x, z); if (!L) return h;
    for (const o of L) if (o.t === 1 && o.deck && o.y1 <= y + 0.55 && o.y1 > h) { const dx = x - o.x, dz = z - o.z; if (Math.abs(dx * o.c - dz * o.s) <= o.hx + 0.1 && Math.abs(dx * o.s + dz * o.c) <= o.hz + 0.1) h = o.y1; }
    return h;
  }

  /** Moves a body from p to q = [x, z]; eye and feet are heights. Returns where it ends up, and in this.near how close the nearest surface is. */
  move(px, pz, qx, qz, eye, feet) {
    const d = Math.hypot(qx - px, qz - pz), n = Math.max(1, Math.min(12, Math.ceil(d / 0.2))); let x = px, z = pz; this.near = Infinity;
    for (let i = 1; i <= n; i++) {
      const ox = x, oz = z; x += (qx - px) / n; z += (qz - pz) / n;
      for (let k = 0; k < 3; k++) { const r = this._push(x, z, ox, oz, eye, feet); if (!r) break; x = r[0]; z = r[1]; }
    }
    return [x, z];
  }
  _push(x, z, ox, oz, eye, feet) {
    const L = this._at(x, z); if (!L) return null;
    let moved = false; const step = feet + 0.45;
    const out = (nx, nz, d) => { x += nx * d; z += nz * d; moved = true; };
    for (const o of L) {
      if (o.t === 0) {
        if (o.y1 < step || o.y0 > eye + 0.1) continue;
        const dx = x - o.x, dz = z - o.z, l = Math.hypot(dx, dz) || 1e-3, g = l - o.r; if (g < this.near) this.near = g;
        if (g < BODY) out(dx / l, dz / l, BODY - g);
      } else if (o.t === 1) {
        if (o.y1 < step || o.y0 > eye + 0.1) continue;
        const dx = x - o.x, dz = z - o.z, lx = dx * o.c - dz * o.s, lz = dx * o.s + dz * o.c, ax = Math.abs(lx) - o.hx, az = Math.abs(lz) - o.hz, g = Math.max(ax, az); if (g < this.near) this.near = Math.max(0, g);
        if (ax >= BODY || az >= BODY) continue;
        let nx = 0, nz = 0, p;
        if (ax > 0 && az > 0) { const l = Math.hypot(ax, az); if (l >= BODY) continue; nx = (Math.sign(lx) * ax) / l; nz = (Math.sign(lz) * az) / l; p = BODY - l; }
        else {
          // out by the side it came in from
          const px = ox - o.x, pz = oz - o.z, qx = Math.abs(px * o.c - pz * o.s) - o.hx, qz = Math.abs(px * o.s + pz * o.c) - o.hz;
          if (qx > qz) { nx = Math.sign(px * o.c - pz * o.s) || 1; p = BODY - ax; } else { nz = Math.sign(px * o.s + pz * o.c) || 1; p = BODY - az; }
        }
        out(nx * o.c + nz * o.s, -nx * o.s + nz * o.c, p);
      } else if (o.t === 2) {
        if (this.gaps && this.gaps.some((q) => Math.hypot(x - q[0], z - q[1]) < q[2])) continue;
        const ex = o.bx - o.ax, ez = o.bz - o.az, l2 = ex * ex + ez * ez || 1, u = Math.max(0, Math.min(1, ((x - o.ax) * ex + (z - o.az) * ez) / l2)), y1 = o.y1[0] + (o.y1[1] - o.y1[0]) * u, y0 = o.y0[0] + (o.y0[1] - o.y0[0]) * u;
        if (y1 < step || y0 > eye + 0.1) continue;
        const dx = x - o.ax - ex * u, dz = z - o.az - ez * u, l = Math.hypot(dx, dz), g = l - o.r; if (g < this.near) this.near = Math.max(0, g);
        // stay on the side it came from
        const nl = Math.sqrt(l2), side = Math.sign((ox - o.ax) * ez - (oz - o.az) * ex) || 1, now = Math.sign((x - o.ax) * ez - (z - o.az) * ex) || 1, mid = u > 0 && u < 1;
        if (mid && now !== side) out((ez / nl) * side, (-ex / nl) * side, l + o.r + BODY);
        else if (g < BODY) { if (l > 1e-4) out(dx / l, dz / l, BODY - g); else out((ez / nl) * side, (-ex / nl) * side, BODY + o.r); }
      } else {
        const y = eye - o.y - (o.gx || 0) * (x - o.x) - (o.gz || 0) * (z - o.z); if (y < -0.5 || y > o.apex + BODY) continue;
        const rs = y <= o.wall ? o.R : o.R * (1 - (y - o.wall) / (o.apex - o.wall));
        const gap = (X, Z) => { const dx = X - o.x, dz = Z - o.z, lx = dx * o.c - dz * o.s, lz = dx * o.s + dz * o.c, cx = Math.max(-o.L, Math.min(o.L, lx)); return [Math.hypot(lx - cx, lz) - rs, lx, lz, cx]; };
        const [g, lx, lz, cx] = gap(x, z), was = gap(ox, oz)[0]; if (Math.abs(g) < this.near) this.near = Math.abs(g);
        const inDoor = Math.abs(lx) < o.dw + 0.05 && (lz > 0 || o.back) && y < o.dh + 0.12 && Math.abs(lz) > o.R * 0.5;
        if (inDoor) {
          // between the door posts
          const m = o.dw - BODY * 0.72; if (Math.abs(g) < BODY + 0.1 && Math.abs(lx) > m) { const t = (Math.sign(lx) * m - lx); out(o.c * t, -o.s * t, 1); }
          continue;
        }
        const inside = was < 0, want = inside ? -BODY : BODY; if (inside ? g <= want : g >= want) continue;
        const nx = lx - cx, nz = lz, l = Math.hypot(nx, nz) || 1e-3, t = want - g; out((nx * o.c + nz * o.s) / l, (-nx * o.s + nz * o.c) / l, t);
      }
    }
    return moved ? [x, z] : null;
  }
  /** Is (x, z) under a tent's cloth, on a block or inside anything solid? For keeping other things clear. */
  taken(x, z, m = 0.3) {
    if (m > 0.7) { const q = m - 0.7, a0 = Math.floor((x - q) / CELL), a1 = Math.floor((x + q) / CELL), b0 = Math.floor((z - q) / CELL), b1 = Math.floor((z + q) / CELL); for (let a = a0; a <= a1; a++) for (let b = b0; b <= b1; b++) if (this._taken(this.cells.get(a * 65536 + b), x, z, m)) return true; return false; }
    return this._taken(this._at(x, z), x, z, m);
  }
  _taken(L, x, z, m) {
    if (!L) return false;
    for (const o of L) {
      if (o.t === 0) { if (Math.hypot(x - o.x, z - o.z) < o.r + m) return true; }
      else if (o.t === 1) { const dx = x - o.x, dz = z - o.z; if (Math.abs(dx * o.c - dz * o.s) < o.hx + m && Math.abs(dx * o.s + dz * o.c) < o.hz + m) return true; }
      else if (o.t === 3) { const dx = x - o.x, dz = z - o.z, lx = dx * o.c - dz * o.s, lz = dx * o.s + dz * o.c; if (Math.hypot(lx - Math.max(-o.L, Math.min(o.L, lx)), lz) < o.R + m) return true; }
    }
    return false;
  }
}

/** Height of the surface of earthworks (upward facing triangles of geometries) at (x, z), or null. */
export function surfaceOf(geos) {
  const G = 20, grid = new Map(), T = [];
  for (const g of geos) {
    const p = g.attributes.position, ix = g.index, n = ix ? ix.count : p.count, at = (i) => { const k = ix ? ix.getX(i) : i; return [p.getX(k), p.getY(k), p.getZ(k)]; };
    for (let i = 0; i < n; i += 3) {
      const a = at(i), b = at(i + 1), c = at(i + 2), d = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]); if (Math.abs(d) < 1e-4) continue;
      const t = T.push([a, b, c, d]) - 1; for (let u = Math.floor(Math.min(a[0], b[0], c[0]) / G); u <= Math.floor(Math.max(a[0], b[0], c[0]) / G); u++) for (let v = Math.floor(Math.min(a[2], b[2], c[2]) / G); v <= Math.floor(Math.max(a[2], b[2], c[2]) / G); v++) { const k = u * 65536 + v; let l = grid.get(k); if (!l) grid.set(k, (l = [])); l.push(t); }
    }
  }
  return (x, z) => {
    const l = grid.get(Math.floor(x / G) * 65536 + Math.floor(z / G)); if (!l) return null; let h = null;
    for (const t of l) { const [a, b, c, d] = T[t], u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / d, v = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / d, w = 1 - u - v; if (u < -1e-4 || v < -1e-4 || w < -1e-4) continue; const y = u * a[1] + v * b[1] + w * c[1]; if (h === null || y > h) h = y; }
    return h;
  };
}
