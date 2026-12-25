// Rivers of the replay boards. The replays give each river as a few points; here it gets a natural
// course through them, a width by its real size, and the way it runs. Widths are drawn larger than
// scale on wide boards (a river true to scale would vanish on a board 100 km across).

// Mean widths near the battlefields, metres (rounded): the board uses them only to rank rivers.
const SIZE = [
  [/danube|volga|vistula|\bdon\b|nile|dni?ester|neva|daugava/i, 500], [/rhine|waal|elbe|oder|tigris|euphrates|sava|drava|garonne|ebro|great zab|tisza/i, 250],
  [/ravine|gorge|wadi|brook|stream|beck|\bburn\b|canal|maye|nebel|goldbach|marque|olona|\brede\b|lambro|spring|ancre|givonne|pelstream|kalka|ourcq|valley|bystřice|weisseritz|rapido|salado|spree|semois|alpone|lab \(|turia|alfambra|wkra|fontanone/i, 14],
];
// Beds that carried no standing river on the day.
const DRY = /^ravine$|kidron|kuhgrund|mance ravine/i;
const STRAIGHT = /canal/i;
// The way the larger rivers run past these fields (x east, y north).
const FLOW = [
  [/danube|\bsava\b|ebro|drava|medjerda/i, [1, 0]], [/volga|tigris|euphrates|jordan|piave|tagliamento|isonzo|adige|mincio|tisza|saône|great zab|ourcq/i, [0, -1]],
  [/meuse|elbe|oder|vistula|nile|saale|alle\b|lech|wieprz|orontes|kolubara|drina|sitnica|bormida|weisseritz|styr/i, [0, 1]], [/rhine|waal|maas|somme|marne|aisne|nišava|calore|\balma\b|zadorra|guadalquivir|neva|loukkos/i, [-1, 0]],
];

const hash = (s) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 99991; return h; };

/** A smooth course through the given points, with small bends between them. */
function course(P, seed, amp) {
  const out = [], n = P.length, at = (i) => P[Math.max(0, Math.min(n - 1, i))];
  const ext = (a, b) => [2 * a[0] - b[0], 2 * a[1] - b[1]];
  for (let i = 0; i < n - 1; i++) {
    const p1 = at(i), p2 = at(i + 1), p0 = i ? at(i - 1) : ext(p1, p2), p3 = i < n - 2 ? at(i + 2) : ext(p2, p1);
    const L = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]), m = Math.max(3, Math.round(L / 0.028)), a = Math.min(amp, L * 0.07), bends = Math.max(1, Math.round(L / 0.22));
    // Centripetal tangents: no loops where the points are unevenly spaced.
    const d01 = Math.sqrt(Math.hypot(p1[0] - p0[0], p1[1] - p0[1])) || 1e-3, d12 = Math.sqrt(L) || 1e-3, d23 = Math.sqrt(Math.hypot(p3[0] - p2[0], p3[1] - p2[1])) || 1e-3;
    const tan = (q0, q1, q2, da, db, k) => ((q1[k] - q0[k]) / da - (q2[k] - q0[k]) / (da + db) + (q2[k] - q1[k]) / db) * d12;
    for (let j = 0; j < m; j++) {
      const t = j / m, t2 = t * t, t3 = t2 * t, q = [0, 1].map((k) => (2 * t3 - 3 * t2 + 1) * p1[k] + (t3 - 2 * t2 + t) * tan(p0, p1, p2, d01, d12, k) + (3 * t2 - 2 * t3) * p2[k] + (t3 - t2) * tan(p1, p2, p3, d12, d23, k));
      const w = a * Math.sin(Math.PI * t) * Math.sin(t * bends * Math.PI * 2 + seed + i * 1.7);
      out.push([q[0] - ((p2[1] - p1[1]) / (L || 1)) * w, q[1] + ((p2[0] - p1[0]) / (L || 1)) * w]);
    }
  }
  out.push(P[n - 1]);
  return out;
}

/** Fills in every river feature: points (the smooth course, running downstream), half (half its width, board units), dry. */
export function layRivers(replays) {
  for (const r of Object.values(replays)) for (const f of r.features) {
    if (f.type !== 'river' || f.half) continue;
    const name = f.label || '', size = (SIZE.find(([re]) => re.test(name)) || [0, 70])[1], real = size / ((r.scaleKm || 10) * 1000);
    f.dry = f.dry || DRY.test(name);
    f.half = Math.min(0.032, Math.max(size >= 400 ? 0.023 : size >= 200 ? 0.019 : size > 20 ? 0.014 : 0.0095, real));
    const flow = (FLOW.find(([re]) => re.test(name)) || [])[1], a = f.points[0], b = f.points[f.points.length - 1];
    const pts = flow && (b[0] - a[0]) * flow[0] + (b[1] - a[1]) * flow[1] < 0 ? [...f.points].reverse() : f.points;
    f.points = STRAIGHT.test(name) || f.points.length > 6 ? course(pts, 0, 0) : course(pts, hash(name + r.features.length), 0.014);
  }
  return replays;
}

/** A bridge: a "wall" line or road that carries one by name. */
export const isBridge = (f) => (f.type === 'wall' || f.type === 'road') && /bridge\b/i.test(f.label || '');
