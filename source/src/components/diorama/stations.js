// Where the units of a replay really stand. The maps give a place for each body of men; here it is
// checked against the board's water: nobody halts in a river or on a lake, and troops whose place is
// out at sea are afloat in boats.
import { R, WATER, inArea, boardClimate } from './board.js';
import { bridgesOf, deckAt } from './bridges.js';
import { planeFor } from './craft.js';

const RF = 0.085 / R, DISC = []; // a formation's reach, and where in it the ground is tried
for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) if (i * i + j * j <= 5) DISC.push([(i / 2) * RF, (j / 2) * RF]);
const FOOT = new Set(['inf', 'arch', 'cav', 'air']);
const crosses = (a, b, c, d) => { const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0; };

/** Ice on the board's water: snow on the ground that day, or a water the record calls frozen. */
export const iceOn = (replay, battle) => battle.type !== 'naval' && !replay.units.some((u) => u.kind === 'ship') && (boardClimate(battle).winter || replay.features.some((f) => f.type === 'water' && /frozen/i.test(f.label || '')));

/**
 * { settle(unit, at, from): the place moved to dry ground if it lay in water, share(x, y): how much of a
 *   formation there would be in water, afloat(unit, at): whether it is out at sea }
 */
export function stationer(replay, battle, heightFn) {
  const naval = battle.type === 'naval', level = naval ? -0.002 * R : WATER * R, seas = replay.features.filter((f) => f.type === 'water'), walls = replay.features.filter((f) => f.type === 'wall' && f.points?.length > 1), bridges = naval ? [] : bridgesOf(replay, battle, heightFn);
  const wet = (x, y) => heightFn(x, y) < level, share = (x, y, k = 1) => { let n = 0; for (const [a, b] of DISC) if (wet(x + a * k, y + b * k)) n++; return n / DISC.length; };
  const ice = iceOn(replay, battle) && replay.phases.some((p) => /\bice\b|frozen|froze|freez/i.test(`${p.title} ${p.caption}`));
  const onDike = (x, y) => walls.some((w) => /\bdike\b/i.test(w.label || '') && w.points.some((p, i) => { if (!i) return false; const [ax, ay] = w.points[i - 1], dx = p[0] - ax, dy = p[1] - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(ax + dx * t - x, ay + dy * t - y) < 0.06; }));
  const walled = (a, b) => walls.some((w) => w.points.some((p, i) => i && crosses(a, b, w.points[i - 1], p)));
  const afloat = (un, at) => !ice && FOOT.has(un.kind) && !planeFor(un, battle) && (naval || seas.some((f) => inArea(f, at[0], at[1]))) && share(at[0], at[1]) > 0.84;
  const settle = (un, at, from = at) => {
    if (ice || un.kind === 'ship' || un.kind === 'fort' || planeFor(un, battle)) return at;
    const [x, y] = at, wide = un.kind === 'armor' || un.kind === 'art' ? 1.4 : 1, s0 = share(x, y, wide); if (s0 <= 0.1 || onDike(x, y) || afloat(un, at) || (bridges.length && deckAt(bridges, x, y) !== null)) return at;
    let best = null, bs = s0 - 0.1;
    for (let r = 0.015; r < 0.34; r += 0.015) {
      for (let k = 0; k < 24; k++) {
        const a = (k / 24) * Math.PI * 2, X = x + Math.cos(a) * r, Y = y + Math.sin(a) * r; if (Math.abs(X) > 0.96 || Math.abs(Y) > 0.96 || walled(at, [X, Y])) continue;
        const s = share(X, Y, wide) + 0.12 * Math.hypot(X - from[0], Y - from[1]) * (s0 > 0.4 ? 1 : 0.2) + r * 0.3; if (s < bs) { bs = s; best = [X, Y]; }
      }
      if (best && share(best[0], best[1], wide) <= 0.08) break;
    }
    return best || at;
  };
  return { settle, share, afloat, wet };
}
