// The bridges of the replay boards: stone arches, timber trestles and bridges of boats, spanning the
// river where a road or a named bridge crosses it. Sizes in board world units (a man is about 0.025).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { R, bx, bz, WATER, riverField, inArea } from './board.js';
import { part } from './siege.js';
import { isBridge } from '../../data/rivers.js';

const STONE = [0.72, 0.68, 0.6], DARK = [0.56, 0.52, 0.46], PAVE = [0.29, 0.245, 0.18], WOOD = [0.14, 0.085, 0.045], PLANK = [0.21, 0.145, 0.085], HULL = [0.07, 0.042, 0.022];

/** What carried the crossing: Marwan's, Zenta's, Narva's and Aspern's were bridges of boats or rafts. */
function kindOf(f, battle) {
  const t = `${f.label || ''} ${battle.id}`.toLowerCase();
  if (/boats|pontoon|zab|kamperholm|aspern/.test(t)) return 'boats';
  if (/stirling|stamford|mohi|arcole|bouvines|borodino|marengo/.test(t)) return 'timber';
  if (/milvian|benevento|dhakar|elster/.test(t)) return 'stone';
  return battle.year < 1700 ? 'timber' : 'stone';
}

/** Where bridges stand: { x, y centre, ux, uy along the deck, half length (board units), kind, deck height }. */
export function bridgesOf(replay, battle, heightFn) {
  if (battle.type === 'naval') return [];
  const field = riverField(replay, false), seas = replay.features.filter((f) => f.type === 'water'), out = [];
  const wet = (x, y, m = 0) => (field && field.edge(x, y) > -m) || seas.some((w) => inArea(w, x, y));
  // A ford at the Bannock Burn; at Cassino in 1944 the Rapido's bridges were down.
  const lines = [...replay.features.filter(isBridge), ...replay.features.filter((f) => f.type === 'road' && !f.dashed && !isBridge(f) && !/causeway|ship road/i.test(f.label || '') && !/bannockburn|monte-cassino/.test(battle.id))];
  for (const f of lines) for (let i = 0; i < f.points.length - 1; i++) {
    const named = isBridge(f);
    let [x0, y0] = f.points[i], ux = 0, uy = 0; const [x1, y1] = f.points[i + 1], L = Math.hypot(x1 - x0, y1 - y0) || 1, st = 0.003; ux = (x1 - x0) / L; uy = (y1 - y0) / L;
    for (let s = 0; s < L; s += st) {
      const x = x0 + ux * s, y = y0 + uy * s;
      if (!(named ? wet(x, y) : field && field.edge(x, y) > 0) || Math.abs(x) > 0.985 || Math.abs(y) > 0.985) continue;
      // The maps' marks are schematic: a bridge drawn slantwise is turned square to the current.
      if (field && field.edge(x, y) > 0) {
        const [fx, fy] = field.flow(x, y), F = Math.hypot(fx, fy) || 1, sq = Math.abs(ux * fy - uy * fx) / F;
        if (sq < 0.8 && F > 0.2) { const d = Math.sign(ux * -fy + uy * fx) || 1, vx = (-fy / F) * d, vy = (fx / F) * d; let e = s; while (e < L && field.edge(x0 + ux * e, y0 + uy * e) > 0) e += st; const c = (s + e) / 2; x0 += ux * c - vx * s; y0 += uy * c - vy * s; ux = vx; uy = vy; }
      }
      let a = s, b = s; const on = (q) => { const X = x0 + ux * q, Y = y0 + uy * q; return Math.abs(X) < 0.99 && Math.abs(Y) < 0.99 && wet(X, Y, 0.007); };
      while (on(a - st) && s - a < 0.12) a -= st; while (on(b + st) && b - s < 0.12) b += st;
      const lap = kindOf(f, battle) === 'boats' ? 0.006 : 0.02; a -= lap; b += lap; const m = (a + b) / 2, cx = x0 + ux * m, cy = y0 + uy * m, half = (b - a) / 2;
      s = b + 0.01;
      if (half < 0.008 || out.some((o) => Math.hypot(o.x - cx, o.y - cy) < o.half + half)) continue;
      const kind = kindOf(f, battle), ends = [heightFn(x0 + ux * a, y0 + uy * a), heightFn(x0 + ux * b, y0 + uy * b)];
      out.push({ x: cx, y: cy, ux, uy, half, kind, ends, deck: kind === 'boats' ? (WATER + 0.0062) * R : Math.max(WATER * R + 0.0135, (ends[0] + ends[1]) / 2 + 0.002) });
    }
  }
  return out;
}

const WIDE = 0.023; // half the deck's width
/** Deck height at t = -1..1 along the bridge. */
const rise = (b, t) => {
  const k = Math.abs(t), end = t < 0 ? b.ends[0] : b.ends[1];
  const mid = b.deck + (b.kind === 'stone' ? 0.0045 * (1 - k * k) : 0);
  const f = 1 - Math.min(0.75, 0.027 / b.half); // the ramps down to the banks
  return k < f ? mid : mid + (end + 0.001 - mid) * THREE.MathUtils.smoothstep(k, f, 1);
};
/** The deck under a point of the board (world height), or null. */
export function deckAt(bridges, x, y) {
  for (const b of bridges) { const dx = x - b.x, dy = y - b.y, t = (dx * b.ux + dy * b.uy) / b.half, w = Math.abs(dy * b.ux - dx * b.uy) * R; if (t > -1 && t < 1 && w < WIDE) return rise(b, t); }
  return null;
}

/** One merged geometry in world space (vertex colours for the board's masonry material), or null. */
export function bridgeGeometry(bridges) {
  const all = [], cube = new THREE.BoxGeometry(1, 1, 1), low = (WATER - 0.0075) * R;
  for (const b of bridges) {
    const P = [], len = b.half * R, box = (x, y, z, w, h, d, c, yaw = 0) => P.push(part(cube, [x, y, z], yaw, c, [w, h, d]));
    // The deck in short lengths, following its rise.
    const n = Math.max(6, Math.round(len / 0.0045)), Y = (z) => rise(b, z / len);
    const slab = (x, w, up, th, c) => { for (let i = 0; i < n; i++) { const z0 = -len + (2 * len * i) / n, z1 = z0 + (2 * len) / n, y0 = Y(z0), y1 = Y(z1), g = new THREE.BoxGeometry(w, th, (z1 - z0) * (b.kind === 'stone' ? 1.04 : 0.93)); g.rotateX(-Math.atan2(y1 - y0, z1 - z0)); P.push(part(g, [x, (y0 + y1) / 2 + up, (z0 + z1) / 2], 0, c)); } };
    if (b.kind === 'stone') {
      const arches = Math.max(1, Math.round((2 * len * 0.8) / 0.036)), span = (2 * len * 0.8) / arches, r = span * 0.4;
      const s = new THREE.Shape(); s.moveTo(-len, low); s.lineTo(len, low); for (let i = 0; i <= 24; i++) { const z = len - (2 * len * i) / 24; s.lineTo(z, Y(z) - 0.0012); }
      for (let i = 0; i < arches; i++) { const z = -len * 0.8 + span * (i + 0.5), top = Y(z) - 0.0032, spring = Math.max(low + 0.0005, top - r), h = new THREE.Path(); h.moveTo(z - r, low + 0.0002); h.lineTo(z - r, spring); for (let k = 1; k < 12; k++) { const a = Math.PI * (1 - k / 12); h.lineTo(z + Math.cos(a) * r, spring + Math.sin(a) * (top - spring)); } h.lineTo(z + r, spring); h.lineTo(z + r, low + 0.0002); s.holes.push(h); }
      P.push(part(new THREE.ExtrudeGeometry(s, { depth: WIDE * 2, bevelEnabled: false }).translate(0, 0, -WIDE).rotateY(-Math.PI / 2), [0, 0, 0], 0, STONE));
      slab(0, WIDE * 1.98, -0.0004, 0.0024, PAVE);
      for (const k of [-1, 1]) {
        slab(k * (WIDE - 0.0015), 0.0034, 0.0035, 0.0072, STONE); slab(k * (WIDE - 0.0012), 0.0046, 0.0073, 0.0012, DARK); // parapet and coping
        for (let i = 1; i < arches; i++) { const z = -len * 0.8 + span * i, h = Y(z) - low - 0.004; P.push(part(new THREE.CylinderGeometry(span * 0.13, span * 0.15, h, 4), [k * WIDE, low + h / 2, z], 0, STONE)); } // cutwaters
      }
    } else {
      slab(0, WIDE * 1.9, 0, 0.0016, PLANK);
      for (const k of [-1, 1]) slab(k * WIDE * 0.86, 0.002, -0.0018, 0.0024, WOOD);
      const bays = Math.max(2, Math.round((2 * len) / 0.026));
      for (let i = 1; i < bays; i++) {
        const z = -len + (2 * len * i) / bays, y = Y(z);
        if (b.kind === 'timber') {
          for (const k of [-0.82, 0, 0.82]) { const g = new THREE.CylinderGeometry(0.0013, 0.0016, y - low, 7); P.push(part(g, [k * WIDE, (y + low) / 2, z], 0, WOOD)); }
          box(0, y - 0.0036, z, WIDE * 1.95, 0.0024, 0.0026, WOOD); const br = new THREE.BoxGeometry(WIDE * 1.5, 0.0013, 0.0013); br.rotateZ(0.3); P.push(part(br, [0, (y + WATER * R) / 2, z + 0.0014], 0, WOOD));
        } else {
          // An open boat moored bow to the current.
          const h = new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), g = h.scale(WIDE * 1.55, 0.0066, 0.0072); P.push(part(g, [0, WATER * R + 0.0034, z], 0, HULL));
          P.push(part(new THREE.TorusGeometry(1, 0.05, 4, 20).rotateX(Math.PI / 2).scale(WIDE * 1.55, 0.02, 0.0072), [0, WATER * R + 0.0034, z], 0, WOOD));
        }
      }
      for (const k of [-1, 1]) { slab(k * WIDE * 0.94, 0.0011, 0.0082, 0.0011, WOOD); for (let i = 0; i <= bays; i++) { const z = Math.max(-len + 0.001, Math.min(len - 0.001, -len + (2 * len * i) / bays)); box(k * WIDE * 0.94, Y(z) + 0.0042, z, 0.0014, 0.0088, 0.0014, WOOD); } }
    }
    const g = mergeGeometries(P); g.applyMatrix4(new THREE.Matrix4().makeRotationY(Math.atan2(b.ux, -b.uy)).setPosition(bx(b.x), 0, bz(b.y))); all.push(g);
  }
  return all.length ? mergeGeometries(all) : null;
}
