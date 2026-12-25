// What the soldiers wear on their feet, from the shoes and boots of tools/blender/figures_shoes.py:
//   to about 150   the nailed marching sandal (when it gave way to closed boots is disputed: late 1st to late 2nd century)
//   to 1500        the turned shoe: thin sole, no heel, a thong round the ankle; without the thong also the soft boot of the east
//   to 1600        the low shoe with a strap over the instep; then with a heel and a ribbon, later a buckle
//   from 1790      the laced ankle boot
// and riding boots, marching boots and the steel shoes of plate armour. Rounded dates of general use, not of any one army.
import { M, col } from './soldierBody.js';

const FOOT = { foot: true }, shade = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
/** What lies hidden under gaiters, puttees or the hem of the trousers is left out (their edges: figures_shoes.py; straight() in figures_pack.py). */
const HOLE = { gaiter: (x, y, z) => y > 0.018 && z < 1.35 * y - 0.0040, anklet: (x, y, z) => y > 0.042 + 0.55 * Math.max(0, z + 0.02), wrap: (x, y, z) => y > 0.05 + 0.95 * Math.max(0, z + 0.02), slacks: (x, y) => y > 0.07, greave: (x, y) => y > 0.068 };
/** The kind of a year. type: 'sandal', 'ankle' or 'shoe' (soldiers.js); roman: he marched in sandals. */
export const shoeOf = (year, type = 'shoe', roman = false) => (type === 'sandal' && roman && year < 150 ? 'caliga' : year >= 1790 ? 'ankleboot' : year < 1500 || type !== 'shoe' ? 'turnshoe' : 'shoe');

// the height of the welt from heel to toe, with a heel and without: the same shoe stands on either sole
const Z = [-0.044, -0.012, 0.001, 0.016, 0.031, 0.046, 0.061, 0.1, 0.119], HIGH = [0.0108, 0.0106, 0.01, 0.0088, 0.0072, 0.0056, 0.005, 0.005, 0.0072], LOW = [0.0034, 0.0034, 0.0034, 0.0034, 0.0034, 0.0034, 0.0034, 0.0034, 0.0058];
const at = (T, z) => { let i = 0; while (i < Z.length - 2 && z > Z[i + 1]) i++; const t = Math.min(1, Math.max(0, (z - Z[i]) / (Z[i + 1] - Z[i]))); return T[i] + (T[i + 1] - T[i]) * t; };
const flatten = ([x, y, z]) => { const a = at(HIGH, z), b = at(LOW, z); return y < 0.034 ? [x, b + (y - a) * (0.034 - b) / (0.034 - a), z] : [x, y, z]; };

/** The ankle itself, seen between the edge of the shoe and what is wound or hangs above it. */
export const ankle = (b, c, mat, opt = 0) => b.part('stocking', { tag: { legs: true }, opt, ao: 0.55, col: c, mat, out: -0.0014, clip: (x, y) => y < 0.087 || y > 0.14 });

/**
 * Puts a pair on. kind: 'caliga', 'turnshoe', 'shoe', 'ankleboot', 'highboot', 'jackboot' or 'sabaton'. inside: 'gaiter', 'anklet', 'wrap',
 * 'slacks' or 'greave', only the forefoot is seen; tie: a ribbon or lace of another colour; mat: mail or steel in place of leather; plain: nothing to fasten it.
 */
export function shoes(b, kind, { c = col('#2a211a'), year = 1800, inside = null, tie = null, mat = M.leather, opt = 0, plain = false } = {}) {
  const flat = kind === 'caliga' || (kind === 'shoe' && year < 1600), thin = kind === 'turnshoe' || kind === 'sabaton', leather = mat === M.leather;
  const o = { tag: FOOT, mat: M.leather, opt };
  if (kind === 'caliga') b.part('feet', { ...o, col: b.partLod > 1 ? [0.6, 0.45, 0.34] : [1, 1, 1], mat: M.face }); // (from afar the straps are only a darker tone)
  b.part(kind, { ...o, col: c, mat, clip: inside ? HOLE[inside] : null, move: flat && kind === 'shoe' ? flatten : null });
  b.part(thin ? 'turnsole' : flat ? 'flatsole' : 'heelsole', { ...o, col: shade(leather ? c : col('#3a2a1c'), 0.55) });
  if (inside || plain || !leather) return;
  if (kind === 'turnshoe') b.part('shoethong', { ...o, col: shade(c, 0.7) });
  else if (kind === 'ankleboot') b.part('bootlace', { ...o, col: tie || shade(c, 0.45) });
  else if (kind === 'shoe' && year >= 1680) b.part('shoebuckle', { ...o, col: tie || col('#b9a06a'), mat: M.brass });
  else if (kind === 'shoe' && year >= 1600) b.part('shoetie', { ...o, col: tie || shade(c, 0.8), mat: M.cloth2 });
}
