// Great buildings of the Roman East as the Arab armies of the 630s found them.
import { M } from './mason.js';
import { basilica, sepulchre } from './monuments.js';

const LIME = '#d2c09a', OLD = '#bfae8b', DARK = '#a8987a';

/** Damascus: the walled precinct of the temple of Jupiter with the cathedral of Saint John the Baptist in it. +z looks east. */
export function damascusCathedral(k) {
  const w = 97, d = 157, h = 11.5;
  k.box(0, -4, 0, w + 6, 4.15, d + 6, M.ashlar, DARK, M.ashlar, OLD);
  for (const s of [-1, 1]) {
    k.box((s * w) / 2, 0, 0, 2.4, h, d, M.ashlar, LIME); k.box((s * w) / 2, h, 0, 2.44, 0.7, d + 1, M.ashlar, OLD);
    for (let i = -11; i <= 11; i++) k.box(s * (w / 2 + 1.3), 0.4, i * 6.6, 0.5, h - 0.4, 1.3, M.ashlar, OLD);
    // the east and west walls, open in the middle for the monumental gates
    for (const t of [-1, 1]) { k.box(t * (w / 4 + 4), 0, (s * d) / 2, w / 2 - 8, h, 2.4, M.ashlar, LIME); k.box(t * (w / 4 + 4), h, (s * d) / 2, w / 2 - 8, 0.7, 2.44, M.ashlar, OLD); for (let i = 0; i < 6; i++) k.box(t * (11 + i * 6.4), 0.4, s * (d / 2 + 1.3), 1.3, h - 0.4, 0.5, M.ashlar, OLD); }
    k.at(0, 0, s * (d / 2 + 2), s > 0 ? 0 : Math.PI, () => {
      for (const x of [-7, -2.6, 2.6, 7]) k.drum(12, 0.8, x, 0, 5, 9.2, M.stone, LIME, []);
      k.box(0, 9.2, 5, 16.4, 1.3, 2, M.ashlar, OLD); k.gable(0, 10.5, 1.5, 16, 9, 3.4, M.tile, '#a8714e', M.ashlar, LIME); for (const t of [-1, 1]) k.box(t * 7.2, 0, 0, 1.8, 10.5, 5, M.ashlar, LIME);
    });
  }
  for (const s of [-1, 1]) for (const t of [-1, 1]) { k.box(s * (w / 2 - 2), 0, t * (d / 2 - 2), 8.5, 17, 8.5, M.ashlar, LIME); k.box(s * (w / 2 - 2), 17, t * (d / 2 - 2), 8.54, 0.8, 8.54, M.ashlar, OLD); }
  // colonnades of the court: some columns of the old temple still stood about the church
  for (const s of [-1, 1]) for (let i = -10; i <= 10; i++) k.drum(10, 0.55, s * (w / 2 - 8), 0, i * 6.6, 7.4, M.stone, LIME, []);
  for (const s of [-1, 1]) { k.box(s * (w / 2 - 8), 7.4, 0, 1.4, 0.9, d - 20, M.ashlar, OLD); k.lean(s * (w / 2 - 4.6), 8.3, 0, 7.4, d - 20, 1.6, M.tile, '#a8714e', s); }
  k.at(-6, 0.1, -8, 0, () => basilica(k, { L: 62, w: 15, h: 17, towers: 0, porch: true, col: '#d3c19a', roof: '#a8714e' }));
  return k;
}

/** Jerusalem: Constantine's church, burnt by the Persians in 614 and patched by Modestus: rotunda, court and basilica. +z looks west. */
export function holySepulchre637(k) {
  k.at(0, 0, 0, Math.PI, () => sepulchre(k)); k.at(0, 0, -64, 0, () => basilica(k, { L: 58, w: 14, h: 19, towers: 0, porch: true, col: '#cdbd97', roof: '#8f8a80', roofMat: M.lead }));
  for (const s of [-1, 1]) k.box(s * 21, 0, -26, 1.2, 6, 22, M.stone, '#cbbb96');
  return k;
}

/** The Temple Mount in 637: Herod's platform, left in ruins since the year 70, with fallen blocks and stumps of wall on it. */
export function templeMountRuins(k) {
  let q = 41; const r = () => (q = (q * 16807) % 2147483647) / 2147483647;
  k.box(-12, -60, -20, 285, 57, 470, M.ashlar, '#d3c39d', M.rubble, '#a99a77');
  for (let i = 0; i < 34; i++) { // stumps of the porticoes along the edges
    const e = i % 4, u = r() - 0.5, L = 5 + r() * 16, h = 1 + r() * r() * 6.5, x = e < 2 ? -12 + (e ? 139 : -139) : -12 + u * 270, z = e < 2 ? -20 + u * 450 : -20 + (e > 2 ? 231 : -231);
    k.box(x, -3, z, e < 2 ? 2 : L, h, e < 2 ? L : 2, M.ashlar, i % 3 ? '#cbbb95' : '#b8a884');
  }
  for (let i = 0; i < 150; i++) { const a = r() * 6.28, R = 30 + r() * 95, s = 0.7 + r() * 1.9; k.at(-12 + Math.cos(a) * R, -3.3, -20 + Math.sin(a) * R * 1.7, r() * 3, () => k.box(0, 0, 0, s * (1 + r()), s * 0.8, s, M.ashlar, i % 2 ? '#c6b690' : '#b0a07c')); }
  k.box(4, -3, 0, 74, 1.7, 58, M.rubble, '#ab9b78'); k.box(-8, -1.3, 4, 46, 1.4, 36, M.rubble, '#b7a784');
  return k;
}

/** A Sasanian fire temple: the domed cube on four arches (chahar taq) in its walled court, plastered rubble and mud brick. */
export function fireTemple(k) {
  const c = '#c9ae7f', e = '#b3966a', way = (w, h) => [{ y: 0.1, w, h, n: 1, arch: 1, d: 1.6, frame: e, glassCol: '#2b2018' }];
  k.box(0, -4, 0, 40, 4.3, 44, M.plaster, e);
  k.hall(0, 0.3, 4, 15, 8.6, 15, M.plaster, c, way(5.4, 6.2), { topMat: M.plaster, topCol: e });
  k.drum(8, 6.4, 0, 8.6, 4, 1.7, M.plaster, c, [], { top: false }); k.dome(0, 10.2, 4, 6.2, 5.4, M.plaster, c);
  for (const s of [-1, 1]) { k.box(s * 19, 0, 0, 1.4, 4.4, 42, M.plaster, e); k.box(s * 11.5, 0, -21, 16, 4.4, 1.4, M.plaster, e); k.hall(s * 14.4, 0.2, 6, 7, 4.6, 24, M.plaster, c, [{ y: 0.2, w: 1.1, h: 2.1, step: 5, arch: 1, d: 0.6, glassCol: '#2b2018' }], { on: s > 0 ? 'l' : 'r', topMat: M.plaster, topCol: e }); }
  k.box(0, 0, 21, 38, 4.4, 1.4, M.plaster, e);
  k.hall(0, 0, -21, 8, 7, 5, M.plaster, c, way(3.6, 4.8), { on: 'fb', topMat: M.plaster, topCol: e });
}
