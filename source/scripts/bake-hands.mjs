// Writes the hand poses solved by scripts/blender/grips.py to src/components/diorama/handPoses.js.
// node scripts/bake-hands.mjs <workdir>  (grips.json, fingers.json)
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const load = (f) => JSON.parse(readFileSync(join(process.argv[2], f), 'utf8')), F = load('fingers.json').l, J = ['index', 'middle', 'ring', 'pinky', 'thumb'].flatMap((n) => F[n].slice(0, 3));
// a bone's shift becomes the place its own joint moves to, so that blending two poses never pulls a finger apart
const moved = ([x, y, z, w, ...t], [a, b, c]) => { const u = 2 * (y * c - z * b), v = 2 * (z * a - x * c), q = 2 * (x * b - y * a); return [x, y, z, w, a + w * u + y * q - z * v + t[0], b + w * v + z * u - x * q + t[1], c + w * q + x * v - y * u + t[2]]; };
const G = load('grips.json'), names = [...['fist', 'cup', 'trig'].flatMap((n) => G.taus.map((_, i) => n + i)), 'rest', 'hook'];
const r = (v, d) => +v.toFixed(d) + 0;
writeFileSync(new URL('../src/components/diorama/handPoses.js', import.meta.url), `// How a hand closes, solved finger by finger on the modelled hand (scripts/blender/grips.py, then
// scripts/bake-hands.mjs). The left hand; the right is its mirror. taus: how far the shaft leans in the palm.
// Poses: fist, cup (a gun's fore-end) and trig (a gun's wrist) at each lean, then at rest, then hooked on a bowstring.
// c: the shaft's middle in the hand; b: fifteen finger bones (index, middle, ring, little finger, thumb), rotation and
// where its joint goes. JOINTS: where the fifteen joints are on the open hand.
export const TAUS = ${JSON.stringify(G.taus)};
export const JOINTS = ${JSON.stringify(J.map((p) => p.map((v) => r(v, 5))))};
export const HAND_POSES = ${JSON.stringify(names.map((n) => ({ c: G.poses[n].c.map((v) => r(v, 4)), b: G.poses[n].b.flatMap((b, j) => moved(b, J[j]).map((v, i) => r(v, i < 4 ? 4 : 5))) })))};
`);
