// Soldiers of the ground view: the same Blender-made men and horses as the battle replays, drawn at
// life size. Men stand in square cells; each frame only the cells in view are drawn, every man at the
// detail his distance calls for (about 20,000 triangles at arm's length down to a few hundred far off).
import { breathe } from '../../utils/breathe.js';
import * as THREE from 'three';
import { SoldierSet, figureLevels, figureSpec, figureTraits, skinFor, northFor, motleyFor, FIG_SCALE } from '../diorama/soldiers.js';

const CELL = 60;
const SCALE = 1.75 / FIG_SCALE;        // metres per figure unit
const RANGES = [9, 38, 120];           // metres: where each level of detail hands over to the next
const NEAR2 = RANGES[1] ** 2, _near = [];
const _v = new THREE.Vector3();

/** roster: [{ kit, year, kind: 'inf'|'arch'|'cav', nation, men: [{ p, r, aim?, walk? }] }] */
export async function buildArmy(roster, { rand, isMobile, shadow = true, H = null, field = {} }) {
  const group = new THREE.Group();
  group.name = 'army';
  group.scale.setScalar(SCALE);
  const sets = [];
  for (const { kit, year, kind, nation, men } of roster) {
    if (!men.length) continue;
    await breathe(); // the page stays alive between one troop and the next
    const spec = figureSpec(kit, year, kind, nation, { field });
    const n = men.length;
    const caps = roster.length > 8 ? (isMobile ? [2, 12, 60] : [9, 80, 420]) : isMobile ? [3, 24, 160] : [14, 130, 900];
    const figs = await figureLevels(spec, [0, 1, 2, 3]);
    const set = new SoldierSet(spec, n, {
      figs,
      levels: [...caps.map((c, i) => [i, Math.min(c, n)]), [3, n]],
      ranges: RANGES.map((r) => r / SCALE), skin: skinFor(nation), north: northFor(nation), motley: motleyFor(year), shadowLevels: shadow ? 3 : 0,
    });
    set.nearFirst = 2; // see update(): the two closest levels are handed out by distance
    set.mat.material.userData.objRange = true; // has its own distance culling
    for (const o of set.objects) group.add(o);
    const cells = new Map();
    for (const it of men) {
      const key = `${Math.floor(it.p[0] / CELL)},${Math.floor(it.p[2] / CELL)}`;
      let c = cells.get(key);
      if (!c) cells.set(key, (c = { men: [], box: new THREE.Box3() }));
      const tr = figureTraits(rand, spec);
      if (kind === 'crew') { const q = rand(); tr.mask = (tr.mask & ~192) | (q < 0.28 ? 64 : q < 0.5 ? 128 : 0); } // rammer, handspike or bare hands
      if (H && kind !== 'cav') {
        // the slope under him, in his own frame: both soles stand on the ground
        const [x, y, z] = it.p, a = it.r || 0, e = 0.35, sx = (H(x + e, z) - H(x - e, z)) / (2 * e), sz = (H(x, z + e) - H(x, z - e)) / (2 * e);
        if (Math.abs(H(x, z) - y) < 0.3) { const c2 = Math.cos(a), s2 = Math.sin(a), lim = (v) => Math.max(-0.8, Math.min(0.8, v)); tr.gx = lim(sx * c2 - sz * s2); tr.gz = lim(sx * s2 + sz * c2); }
      }
      const m = new THREE.Matrix4().makeRotationY(it.r || 0).setPosition(it.p[0] / SCALE, it.p[1] / SCALE, it.p[2] / SCALE);
      c.men.push({ m, x: it.p[0], y: it.p[1], z: it.p[2], tr, aim: it.aim && tr.ranged ? 1 : 0, act: [0, 99, tr.style, tr.seed], anim: [0, 0, 0, 0] });
      c.box.expandByPoint(_v.set(it.p[0], it.p[1] + 1, it.p[2]));
    }
    set.cells = [...cells.values()].map((c) => {
      const s = c.box.getBoundingSphere(new THREE.Sphere());
      return { men: c.men, s };
    });
    sets.push(set);
  }
  let clock = 0;
  return {
    group,
    count: sets.reduce((a, s) => a + s.cells.reduce((b, c) => b + c.men.length, 0), 0),
    /** view: what the eye sees this frame (view.js). Men behind the observer are not drawn or even posed. */
    update(view, range, time) {
      clock = time;
      const { x, y, z } = view;
      const lim = Math.min(range, isMobile ? 700 : 1600);
      for (const set of sets) {
        set.begin(clock);
        // Nearest cells first, so the most detailed figures go to the men closest to the eye.
        const seen = [];
        for (const c of set.cells) {
          c.d = Math.hypot(c.s.center.x - x, c.s.center.y - y, c.s.center.z - z) - c.s.radius;
          if (c.d > lim) continue;
          // Men just outside the picture still throw shadows into it.
          const o = c.s.center; if (view.sees(o.x, o.y, o.z, c.s.radius + 1.6, c.d < view.shadow ? 2.6 : 0)) seen.push(c);
        }
        seen.sort((a, b) => a.d - b.d);
        const draw = (k, d2) => {
          if (k.aim) {
            // Archers and shooters loose in their own time: raise, hold, shoot, lower.
            const t = (clock * 0.12 + k.tr.seed * 7) % 1;
            k.act[0] = t < 0.45 ? Math.min(1, t * 8) : Math.max(0, 1 - (t - 0.45) * 8);
            k.act[1] = t > 0.45 ? (t - 0.45) / 0.12 : 99;
          }
          set.put(k.m, d2 / (SCALE * SCALE), k.anim, k.act, k.tr);
        };
        // The men around the observer go first, nearest of all before the rest: the finest figures are always the closest ones.
        _near.length = 0;
        const shadow2 = view.shadow * view.shadow;
        for (let pass = 0; pass < 2; pass++) {
          for (const c of seen) {
            if (pass ? c.d + 2 * c.s.radius <= RANGES[1] : c.d > RANGES[1]) continue;
            for (const k of c.men) {
              const d2 = (k.x - x) ** 2 + (k.y - y) ** 2 + (k.z - z) ** 2;
              if ((d2 <= NEAR2) === !!pass || !view.sees(k.x, k.y + 1.2, k.z, 2, d2 < shadow2 ? 2.6 : 0)) continue;
              if (pass) draw(k, d2); else { k.d2 = d2; _near.push(k); }
            }
          }
          if (!pass) { _near.sort((a, b) => a.d2 - b.d2); for (const k of _near) draw(k, k.d2); }
        }
        set.end();
      }
    },
    stats: () => sets.map((s) => s.stats()),
    dispose: () => sets.forEach((s) => s.dispose()),
  };
}
