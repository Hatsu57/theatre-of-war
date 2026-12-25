// Buildings of 7th-century Arabia and the first garrison towns of Iraq, for places that had no church, temple
// or (yet) mosque with minarets: tower houses of stone and mud brick (utum), the walls of an oasis fort on its
// rock, the governor's mud-brick enclosure at Basra, and the Ka'ba as the Quraysh had rebuilt it about 605:
// a plain roofed cube of stone courses, hung with striped Yemeni cloth, its door above a man's height.
import { M } from './mason.js';

const MUD = '#b0916a', STONE = '#8d7f6c', LAVA = '#5d534a', WOOD = '#5a4028';
const slit = (y, step = 4.2) => ({ y, w: 0.6, h: 1.1, arch: 0, d: 0.45, step });

/** A tower house: stone below, mud brick above, slit windows, stepped battlement and a walled yard with rooms. */
export function towerHouse(k, { w = 10, h = 14, yard = true, col = MUD, base = STONE } = {}) {
  k.hall(0, 0, 0, w + 0.8, h * 0.42, w + 0.8, M.rubble, base, [slit(2.8)], { topMat: M.plaster, topCol: col, base: 4 });
  k.hall(0, h * 0.42, 0, w, h * 0.58, w, M.plaster, col, [slit(1.6, 3.4), slit(4.8, 3.4)], { topMat: M.plaster, topCol: col, base: 0 });
  for (const s of [-1, 1]) for (const t of [-1, 1]) k.box(s * (w / 2 - 0.7), h, t * (w / 2 - 0.7), 1.4, 1.5, 1.4, M.plaster, col);
  for (const s of [-1, 1]) for (let i = -1; i <= 1; i++) { k.box(i * w * 0.24, h, s * (w / 2 - 0.3), 1.1, 0.9, 0.6, M.plaster, col); k.box(s * (w / 2 - 0.3), h, i * w * 0.24, 0.6, 0.9, 1.1, M.plaster, col); }
  if (!yard) return k;
  const Y = w * 1.9; // the yard in front (-z), with low rooms along one side
  k.box(-Y / 2, -3, -w / 2 - Y / 2, 0.7, 5.6, Y, M.plaster, col).box(Y / 2, -3, -w / 2 - Y / 2, 0.7, 5.6, Y, M.plaster, col);
  k.box(-Y * 0.3, -3, -w / 2 - Y, Y * 0.4, 5.6, 0.7, M.plaster, col).box(Y * 0.3, -3, -w / 2 - Y, Y * 0.4, 5.6, 0.7, M.plaster, col);
  k.hall(Y / 2 - 3, 0, -w / 2 - Y / 2, 5.4, 3.4, Y * 0.9, M.plaster, col, [{ y: 0.1, w: 1.1, h: 2, arch: 0, d: 0.5, step: 4.5 }], { topMat: M.plaster, topCol: col, base: 3 });
  return k;
}

/** Tower houses of one clan standing together, as at Medina and Ta'if. */
export function clanQuarter(k) {
  towerHouse(k, { w: 11, h: 15 });
  k.at(24, 0, 6, 0.5, () => towerHouse(k, { w: 8, h: 10.5, col: '#a98a64' }));
  k.at(-22, 0, 4, -0.4, () => towerHouse(k, { w: 8.5, h: 11.5, yard: false, col: '#b89a72' }));
  return k;
}

/** A stronghold of Khaybar: a dry-stone ring of dark lava on a rock, with a tower house in it. */
export function oasisFort(k) {
  const n = 13, R = (i) => 21 + 3.4 * Math.sin(i * 2.3) + 2 * Math.cos(i * 1.1), P = (i, r, q = 1) => { const a = ((i % n) / n) * Math.PI * 2; return [Math.cos(a) * (R(i % n) * q + r), Math.sin(a) * (R(i % n) * q + r) * 0.8]; };
  const ring = (r, q) => Array.from({ length: n }, (_, i) => P(n - i, r, q));
  k.loft(ring(13), -6, ring(4.5), 5, M.rubble, LAVA, true, M.plaster, '#8b7759');
  // the wall: dry-stone lengths from corner to corner, with a parapet and small bastions
  for (let i = 0; i < n; i++) {
    const [x, z] = P(i, 1.6), [x2, z2] = P(i + 1, 1.6), a = Math.atan2(z2 - z, x2 - x), L = Math.hypot(x2 - x, z2 - z);
    k.at((x + x2) / 2, 3.5, (z + z2) / 2, -a, () => { k.box(0, 0, 0, L + 1.2, 6.4, 1.7, M.rubble, '#6c6055'); k.box(0, 6.4, -0.55, L + 1.2, 1, 0.6, M.rubble, '#75685b'); if (i % 3 === 0) k.box(0, -1, -0.5, 4.2, 9.6, 3.6, M.rubble, '#75685b'); });
  }
  k.at(0, 5, 0, 0.35, () => towerHouse(k, { w: 10.5, h: 14, yard: false, base: '#75685b' }));
  k.at(-10, 5, 5, 0.1, () => k.hall(0, 0, 0, 8, 3.6, 6, M.plaster, MUD, [slit(1.4)], { topMat: M.plaster, topCol: MUD, base: 1 }));
  return k;
}

/** The Ka'ba in 630: about 11 by 12.5 m and 9 m high, on an open floor of gravel. */
export function kaaba(k) {
  const w = 10.6, d = 12.4, h = 9.2, STRIPE = ['#6a4638', '#a8977a', '#4b4a48', '#a8977a'];
  k.box(0, -4, 0, w + 1, 4.35, d + 1, M.ashlar, '#a89c88').box(0, 0, 0, w, h, d, M.stone, '#847b70', M.plaster, '#9c8c72');
  const strips = (L, put) => { const n = 24; for (let i = 0; i < n; i++) put(-L / 2 + ((i + 0.5) * L) / n, L / n, STRIPE[i % 4]); };
  for (const s of [-1, 1]) { strips(d, (z, q, c) => k.box(s * (w / 2 + 0.05), 1.1, z, 0.1, h - 1.15, q, M.plain, c)); strips(w, (x, q, c) => k.box(x, 1.1, s * (d / 2 + 0.05), q, h - 1.15, 0.1, M.plain, c)); }
  k.box(w / 2 + 0.12, 2.1, -d / 2 + 2.6, 0.14, 3, 1.8, M.timber, WOOD);                 // the door, raised above the ground
  const n = 12, r = 5.4; for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * Math.PI; k.at(Math.cos(a) * r, 0, d / 2 + 2.6 + Math.sin(a) * r * 0.9, Math.PI / 2 - a, () => k.box(0, -1, 0, 1.6, 2.1, 0.6, M.stone, '#948a7c')); } // the low curved wall of the Hijr
  return k;
}

/** Basra and Kufa in their first years: a square of mud-brick wall with rooms inside it, the governor's house and the place of prayer. */
export function garrisonCourt(k) {
  const w = 52, col = '#b89b70';
  for (const s of [-1, 1]) { k.box(s * w / 2, -3, 0, 1, 7.4, w, M.plaster, col); if (s > 0) k.box(0, -3, w / 2, w, 7.4, 1, M.plaster, col); else for (const t of [-1, 1]) k.box(t * w * 0.28, -3, -w / 2, w * 0.44, 7.4, 1, M.plaster, col); }
  k.hall(0, 0, w / 2 - 6, w - 8, 4.6, 9, M.plaster, col, [{ y: 0.1, w: 2, h: 3, arch: 0, d: 1, step: 5 }], { topMat: M.plaster, topCol: '#a58a62', base: 2 });
  k.hall(-w / 2 + 6, 0, -4, 8, 4, 26, M.plaster, '#ae9068', [{ y: 0.1, w: 1.1, h: 2.1, arch: 0, d: 0.5, step: 5 }], { topMat: M.plaster, topCol: '#a58a62', base: 2 });
  return k;
}

/** A mud-brick fort of the desert edge: round towers at the corners, half-towers between, flat-roofed rooms along the wall. */
export function mudFort(k, { w = 48, h = 8.5, col = '#bd9d6e', top = '#a88a60' } = {}) {
  const c = w / 2, both = [-1, 1], rows = [{ y: 0.1, w: 1.1, h: 2.1, arch: 0, d: 0.5, step: 5 }], mud = { topMat: M.plaster, topCol: top };
  k.box(0, -4, 0, w, 4.15, w, M.plaster, top);
  for (const s of both) {
    k.box(s * c, -3, 0, 1.8, h + 3, w, M.plaster, col, M.plaster, top); k.box(0, -3, c, w, h + 3, 1.8, M.plaster, col, M.plaster, top); k.box(s * (c / 2 + 1.4), -3, -c, c - 2.8, h + 3, 1.8, M.plaster, col, M.plaster, top);
    for (let i = -7; i <= 7; i++) { k.box(s * (c + 0.6), h, i * (w / 15), 0.6, 1, 1.7, M.plaster, col); k.box(i * (w / 15), h, c + 0.6, 1.7, 1, 0.6, M.plaster, col); if (Math.abs(i) > 1) k.box(i * (w / 15), h, -c - 0.6, 1.7, 1, 0.6, M.plaster, col); }
    for (const t of both) k.drum(14, 3.6, s * c, -3, t * c, h + 5.4, M.plaster, col, [], mud);
    k.drum(12, 2.6, s * c, -3, 0, h + 4, M.plaster, col, [], mud); k.drum(12, 2.6, s * 4.6, -3, -c, h + 4.6, M.plaster, col, [], mud);
    k.hall(s * (c - 4.6), 0, 2, 7.2, 4.4, w - 14, M.plaster, col, rows, { on: s > 0 ? 'l' : 'r', ...mud, base: 2 });
  }
  k.drum(12, 2.6, 0, -3, c, h + 4, M.plaster, col, [], mud); k.box(0, 5, -c, 5, h - 3.6, 2, M.plaster, col, M.plaster, top);
  k.hall(0, 0, c - 5, w * 0.5, 6.6, 8, M.plaster, col, rows, { on: 'f', ...mud, base: 2 });
  return k;
}
