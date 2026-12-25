// Validates every tactical replay: unit references, phase counts, coordinates, sides and kinds,
// and that each replay is keyed to an existing dossier battle.
const { REPLAYS } = await import('../src/data/replays.js');
const { BATTLE_BY_ID } = await import('../src/data/battles/index.js');
const KINDS = new Set(['inf', 'cav', 'arch', 'art', 'ship', 'armor', 'air', 'fort']);
const FEAT = new Set(['river', 'road', 'ridge', 'wall', 'front', 'woods', 'marsh', 'hill', 'water', 'town', 'land', 'fort']);
const inBox = (p) => Array.isArray(p) && p.length === 2 && p.every((v) => Number.isFinite(v) && v >= -1.05 && v <= 1.05);
let n = 0, bad = 0;
const fail = (id, msg) => { console.log(id, msg); bad++; };
for (const [id, r] of Object.entries(REPLAYS)) {
  n++;
  if (!BATTLE_BY_ID[id]) fail(id, 'no dossier with this id');
  if (!(r.scaleKm > 0)) fail(id, 'scaleKm missing');
  const ids = new Set();
  for (const un of r.units) {
    if (ids.has(un.id)) fail(id, 'duplicate unit ' + un.id);
    ids.add(un.id);
    if (!KINDS.has(un.kind)) fail(id, 'bad kind ' + un.kind);
    if (un.side !== 'A' && un.side !== 'B') fail(id, 'bad side ' + un.side);
    if (!inBox(un.at)) fail(id, 'unit off board ' + un.id);
  }
  if (!r.units.some((x) => x.side === 'A') || !r.units.some((x) => x.side === 'B')) fail(id, 'needs units on both sides');
  for (const f of r.features || []) {
    if (!FEAT.has(f.type)) fail(id, 'bad feature ' + f.type);
    for (const p of f.points || f.poly || (f.at ? [f.at] : [])) if (!inBox(p)) fail(id, 'feature off board ' + (f.label || f.type));
  }
  for (const p of r.phases) {
    if (!p.title || !p.caption || !p.time) fail(id, 'phase text missing');
    for (const [k, v] of Object.entries(p.move || {})) { if (!ids.has(k)) fail(id, 'bad move ' + k); if (!inBox(v)) fail(id, 'move off board ' + k); }
    for (const k of [...(p.broken || []), ...(p.hidden || [])]) if (!ids.has(k)) fail(id, 'bad ref ' + k);
    for (const a of p.arrows || []) if (a.length !== 5 || (a[4] !== 'A' && a[4] !== 'B') || !inBox(a.slice(0, 2)) || !inBox(a.slice(2, 4))) fail(id, 'bad arrow ' + JSON.stringify(a));
  }
  if (r.phases.length < 3 || r.phases.length > 6) fail(id, 'phase count ' + r.phases.length);
}
console.log('replays', n, 'problems', bad);
process.exit(bad ? 1 : 0);
