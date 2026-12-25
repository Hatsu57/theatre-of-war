// Solves the soldiers' key poses (soldierRig.js, authorPoses) and writes them to soldierPoses.js.
import { readFileSync, writeFileSync } from 'node:fs';
const { authorPoses } = await import('../src/components/diorama/soldierRig.js');
const F = new URL('../src/components/diorama/soldierPoses.js', import.meta.url), old = readFileSync(F, 'utf8'), r = (a) => a.map((v) => +v.toFixed(4) + 0);
const P = authorPoses(); P.forEach((st, s) => st.forEach((p, k) => { if (p.err > 0.02 || p.derr > 0.05) console.log('style', s, 'pose', k, 'misses its target by', (p.err || 0).toFixed(3), 'direction', (p.derr || 0).toFixed(3)); }));
writeFileSync(F, old.slice(0, old.indexOf('export const POSE_DATA')).replace('strike B, fallen)', 'strike B, fallen, guard, wind-up C, strike C)') + `export const POSE_DATA = ${JSON.stringify(P.map((st) => st.map((p) => [p.ang.map(r), r(p.off), r(p.swing)])))};\n`);
