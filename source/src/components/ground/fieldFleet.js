// A sea battle in the ground view: the two fleets at life size on a moving sea (ocean.js), each ship of its own class
// and flag as in the replay, riding the waves, with broadsides, arrows, shell splashes and smoke.
import { breathe } from '../../utils/breathe.js';
import * as THREE from 'three';
import { SoldierSet, figureLevels, figureSpec, figureTraits, skinFor, northFor, motleyFor, FIG_SCALE } from '../diorama/soldiers.js';
import { kitFor, nationOf, armsOf } from '../diorama/kits.js';
import { ShipSet } from '../diorama/shipSet.js';
import { fleetOf } from '../diorama/fleets.js';
import { FieldSmoke, Arrows } from './fieldFx.js';
import { seaAt } from './ocean.js';

const clamp = THREE.MathUtils.clamp, SCALE = 1.75 / FIG_SCALE, RANGES = [9, 38, 120], sst = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export function buildFleet(g, battle, { replay, isMobile, tier, time, classify, atmo, rand }) {
  const units = (replay?.units || []).filter((u) => u.kind === 'ship'), year = battle.year, waves = g.sea?.waves;
  const sides = { A: units.filter((u) => u.side === 'A'), B: units.filter((u) => u.side === 'B') };
  for (const s of ['A', 'B']) if (!sides[s].length) sides[s] = [{ id: `${s}0`, side: s, kind: 'ship', at: [0, 0] }];
  const group = new THREE.Group(); group.name = 'field';
  // ---- the ships and where they lie ----
  const list = [], most = isMobile ? 5 : [7, 10, 13, 16][clamp(tier.terrain ?? 2, 0, 3)];
  for (const s of ['A', 'B']) {
    const own = []; for (const u of [...sides[s]].sort((a, b) => (a.at?.[0] ?? 0) - (b.at?.[0] ?? 0))) { const f = fleetOf(battle, u, isMobile); for (const cls of f.ships) own.push({ side: s, cls, flag: f.flag, paint: f.paint, siphon: f.siphon, line: f.line, weapon: f.weapon, unit: u, f: { ph: rand() * 6.28 } }); }
    // the whole of the fleet may be more than fits: an even choice of it. Many small ships stand for the hundreds that fought in ancient and medieval fleets.
    const n = own.length, want = own[0].weapon === 'arrow' ? Math.max(Math.min(n, most), Math.min(most, 9)) : Math.min(n, most);
    for (let i = 0; i < want; i++) { const o = own[Math.floor(((i + 0.5) * n) / want)]; list.push(i < n && want <= n ? o : { ...o, f: { ph: rand() * 6.28 } }); }
  }
  const near = !list[0].line && list[0].weapon !== 'shell'; // low open ships: real men stand on their decks
  const set = new ShipSet(list, { detail: !isMobile && (tier.effects ?? 2) > 0, berths: near });
  set.wake.visible = false; for (const o of set.objects) { group.add(o); o.material.userData.objRange = true; }
  const weapon = list[0].weapon, line = list[0].line, K = (q) => 1 / q.f.ship.k, big = Math.max(...list.map((q) => q.f.ship.len * K(q)));
  const close = weapon !== 'shell' && !line, gap = close ? 15 : weapon === 'broadside' ? 105 : Math.max(420, big * 2.6); // between the two lines, metres
  for (const s of ['A', 'B']) {
    const l = list.filter((q) => q.side === s), k = s === 'A' ? -1 : 1; let at = 0;
    for (const q of l) { const L = q.f.ship.len * K(q), W = q.f.ship.span * K(q); q.L = L; q.B = q.f.ship.beam * K(q); q.need = line ? L * (weapon === 'shell' ? 1.9 : 1.42) : W * 1.28 + 3; q.u = at + q.need / 2; at += q.need; }
    l.forEach((q, i) => {
      q.u -= at / 2; const j = rand() - 0.5;
      if (line) { q.v = k * (gap / 2) + j * 6; q.a = Math.PI / 2 + j * 0.05; } // line ahead: both sail the same way
      else { const met = close && i % 3 !== 2; q.v = k * (gap / 2 + q.L / 2 + (met ? -gap * 0.42 : 14 + rand() * 12)); q.u += s === 'B' ? q.need * 0.42 : 0; q.a = (s === 'A' ? 0 : Math.PI) + j * 0.22; q.met = met; }
    });
  }
  // ---- open water for all of it ----
  const span = Math.max(...list.map((q) => Math.abs(q.u) + q.L)), cam = battle.pov?.camera, yaw = THREE.MathUtils.degToRad(180 - (cam?.headingDeg || 0)) ;
  const wet = (x, z) => g.elevation(x, z) < 0.5 && classify(g.colorAt(x, z)) === 'water'; let best = [0, 0, -1];
  const lim = Math.min(g.hoHalf * 0.6, 9000);
  for (let r = 0; r <= lim; r += r < 1500 ? 250 : 750) { const n = r ? 14 : 1; for (let i = 0; i < n; i++) { const x = Math.cos((i / n) * 6.28) * r, z = Math.sin((i / n) * 6.28) * r; let q = 0; for (const d of [0, 0.5, 1]) for (let a = 0; a < 8; a++) q += wet(x + Math.cos(a * 0.785) * span * d, z + Math.sin(a * 0.785) * span * d) ? 1 : 0; if (q > best[2]) best = [x, z, q]; } if (best[2] >= 24) break; }
  if (best[2] < 12) { set.dispose(); return null; }
  const [cx, cz] = best, fx = Math.sin(yaw), fz = Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw), P = (u, v) => [cx + u * rx + v * fx, cz + u * rz + v * fz];
  for (const q of list) { [q.x, q.z] = P(q.u, q.v); q.yaw = yaw + q.a; }
  // ---- the observer: in a boat, as it were, between the lines or off the bows of the nearest ships ----
  const A = list.filter((q) => q.side === 'A'), e = (rx * atmo.sun.x + rz * atmo.sun.z) > 0 ? -1 : 1, end = A.reduce((m, q) => (q.u * e < m.u * e ? q : m), A[0]), mid = A.reduce((m, q) => (Math.abs(q.u) < Math.abs(m.u) ? q : m), A[0]);
  const eye = weapon === 'shell' ? [mid.u - e * mid.L * 0.95, mid.v - mid.B - 62] : line ? [mid.u - e * mid.L * 1.05, mid.v + mid.B / 2 + 25] : [end.u - e * (end.need * 0.5 + 7), -gap * 0.2 - end.L * 0.5], look = weapon === 'shell' ? [mid.u + e * mid.L * 0.75, mid.v + 10] : line ? [mid.u + e * mid.L * 0.9, mid.v + 24] : [end.u + e * end.need * 1.1, 2];
  const E = P(...eye), T = P(...look), start = { x: E[0], z: E[1], eye: weapon === 'shell' ? 9 : line ? 5.2 : 5.6, yaw: Math.atan2(-(T[0] - E[0]), -(T[1] - E[1])), pitch: weapon === 'shell' ? 0.02 : line ? 0.09 : 0.03 };
  // ---- foam along the hulls and astern: a picture from above, brought to life by the sea's shader ----
  const N = isMobile ? 384 : 1024, half = span + big * 0.6 + 20, px = new Uint8Array(N * N), S = (2 * half) / N;
  for (const q of list) {
    const c = Math.cos(q.yaw), s = Math.sin(q.yaw), hl = q.L / 2, hb = q.B / 2, tail = q.L * (line || weapon === 'shell' ? 1.5 : 0.7), r = Math.ceil((hl + tail) / S); const I = Math.floor((q.x - cx + half) / S), J = Math.floor((q.z - cz + half) / S);
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
      const a = I + i, b = J + j; if (a < 0 || b < 0 || a >= N || b >= N) continue; const X = (a + 0.5) * S - half - (q.x - cx), Z = (b + 0.5) * S - half - (q.z - cz), l = X * s + Z * c, w = Math.abs(X * c - Z * s), t = l / hl;
      const hull = hb * Math.sqrt(Math.max(0, 1 - Math.abs(clamp(t, -1, 1)) ** 2.6)); let f = Math.abs(t) < 1.03 ? Math.exp(-Math.max(w - hull, 0) / (0.9 + hb * 0.12)) * 0.75 : 0;
      const bow = hl * 1.02 - l; if (bow > 0) f = Math.max(f, Math.exp(-Math.abs(w - (0.3 + bow * 0.36)) / (0.8 + bow * 0.045)) * Math.exp(-bow / (q.L * 0.45)) * 0.85); // the bow wave
      const aft = -hl - l; if (aft > -hl * 0.15) f = Math.max(f, Math.exp(-Math.max(aft, 0) / (tail * 0.4)) * (1 - clamp((w - hb * 0.6) / (hb * 0.7 + Math.max(aft, 0) * 0.12), 0, 1)) * 0.8);
      const o = b * N + a; if (f > 0) px[o] = Math.max(px[o], Math.min(255, f * 255));
    }
  }
  const foam = new THREE.DataTexture(px, N, N, THREE.RedFormat, THREE.UnsignedByteType); foam.minFilter = foam.magFilter = THREE.LinearFilter; foam.needsUpdate = true;
  const was = g.sea.foam.value; g.sea.foam.value = foam; g.sea.box.value.set(cx, cz, half, weapon === 'arrow' ? 0.8 : 1);
  g.solids = null; g.floorAt = null; g.bare = null; g.cuts = null; g.camp = null;

  const crew = new THREE.Group(), sets = []; crew.scale.setScalar(SCALE); group.add(crew); let gone = false, q0 = null, smoke = null, arrows = null, last = null; const o = {}, bobs = list.map(() => ({})), H = () => -50;
  async function addArmy() {
    const wx = 1.6 * (0.4 + (atmo.wind ?? 0.2)); smoke = new FieldSmoke({ level: tier.effects ?? 2, isMobile, wind: [wx * 0.8, wx * 0.6], tint: atmo.night ? [0.17, 0.2, 0.29] : atmo.overcast ? [0.72, 0.74, 0.78] : [1, 0.97, 0.92] }); group.add(smoke.group);
    if (weapon === 'arrow') {
      const shots = []; for (const q of list) { const foe = list.filter((e) => e.side !== q.side).sort((a, b) => Math.hypot(a.u - q.u, a.v - q.v) - Math.hypot(b.u - q.u, b.v - q.v))[0]; for (let i = 0; i < (isMobile ? 8 : 26); i++) { const r = (e, k) => { const s = Math.sin(e.yaw), c = Math.cos(e.yaw), l = (rand() - 0.4) * e.L * 0.7, w = (rand() - 0.5) * e.B; return [e.x + s * l + c * w, k, e.z + c * l - s * w]; }; shots.push({ from: r(q, 3.4), to: r(foe, 1.7), t0: rand() * 9, period: 7 + rand() * 3, high: 0.35 + rand() * 0.3 }); } }
      arrows = new Arrows(shots, time); group.add(arrows.mesh);
    }
    if (near) {
      const b0 = battle.belligerents || {}, names = { A: b0.sideA, B: b0.sideB };
      for (const [i, s] of ['A', 'B'].entries()) for (const kind of year < 1500 ? ['inf', 'arch'] : ['inf']) {
        await breathe(); if (gone) return null;
        const nation = nationOf(names[s]), kit = kitFor(nation, year, i, (names[s] || []).join(' ').toLowerCase(), nationOf(b0.sideA) === nationOf(b0.sideB)), spec = figureSpec(kit, year, kind, nation), men = [];
        for (const q of list) if (q.side === s) (q.f.ship.berths || []).forEach(([x, y, z, a], j) => { if ((j % 3 === 1) !== (kind === 'arch') && year < 1500) return; const tr = figureTraits(rand, spec, null); tr.pool = kind === 'arch' ? 1 + (j % 5) : 0; tr.gx = tr.gz = 0; men.push({ q, x, y: y + 0.02, z, a: kind === 'arch' ? (z > 0 ? 0 : a * 0.3) : a * 0.5, tr, m: new THREE.Matrix4(), anim: [0, 0, 0, 0], act: [0, 99, tr.style, tr.seed], t0: (j % 5) * 1.3 + tr.seed * 0.8 }); });
        if (!men.length) continue; const n = men.length, caps = isMobile ? [3, 24, 120] : [12, 110, 600];
        const figs = await figureLevels(spec, [0, 1, 2, 3], () => !gone); if (!figs) return null;
        const S = new SoldierSet(spec, n, { figs, levels: [...caps.map((c, i) => [i, Math.min(c, n)]), [3, n]], ranges: RANGES.map((q) => q / SCALE), skin: skinFor(armsOf(nation)), north: northFor(armsOf(nation)), motley: motleyFor(year), shadowLevels: isMobile ? 0 : 3, own: Math.max(1, Math.min(n - 1, 500)), shared: 64 });
        S.nearFirst = 2; S.mat.material.userData.objRange = true; for (const o of S.objects) crew.add(o); S.men = men; S.bow = kind === 'arch'; sets.push(S);
      }
    }
    // Coal smoke from every funnel, lying over before the wind; thinner once the navies burned oil.
    const coal = year < 1925, breath = (q, dt) => { const k = q.f.ship.stacks; if (!k?.length) return; q.puff = (q.puff ?? rand()) - dt; if (q.puff > 0) return; q.puff = (coal ? 0.42 : 1.5) * (0.7 + rand() * 0.6); const s = Math.sin(q.yaw), c = Math.cos(q.yaw), e = k[Math.floor(rand() * k.length)], v = 0.1 + rand() * 0.07; smoke.smoke.spawn(q.x + s * e.z, e.y + 0.6, q.z + c * e.z, { vx: -s * 9 + (rand() - 0.5) * 1.4, vy: 2.2 + rand() * 1.2, vz: -c * 9 + (rand() - 0.5) * 1.4, color: coal ? [v, v * 0.96, v * 0.9] : [0.4, 0.4, 0.4], size: e.r * 1.5, grow: 2.1 + rand() * 0.8, life: 15 + rand() * 9, alpha: coal ? 0.46 : 0.16, drag: 0.05 }); };
    q0 = breath;
    for (const q of list) { q.next = rand() * (weapon === 'shell' ? 26 : 16); q.salvo = []; }
    if (weapon !== 'arrow') for (let i = 0; i < 240; i++) { for (const q of list) { fire(q, 0.1); breath(q, 0.1); } smoke.update(0.1, H); } // the fight has been going on for a while
    return group;
  }
  const M = new THREE.Matrix4(), QX = new THREE.Vector3(), QY = new THREE.Vector3(), QZ = new THREE.Vector3(), V = new THREE.Vector3();
  const splash = (x, z, k) => { for (let i = 0; i < 14; i++) { const a = rand() * 6.28, r = rand() * k * 0.9; smoke.smoke.spawn(x + Math.cos(a) * r * 0.4, 0.3, z + Math.sin(a) * r * 0.4, { vx: Math.cos(a) * r * 0.5, vy: (5 + rand() * 10) * Math.sqrt(k), vz: Math.sin(a) * r * 0.5, color: [0.86, 0.9, 0.93], size: 0.8 * k, grow: 1.1 * k, life: 1.7 + rand() * 0.9, alpha: 0.75, drag: 0.5, gravity: 9 }); } };
  const fire = (q, dt) => {
    q.next -= dt; const s = Math.sin(q.yaw), c = Math.cos(q.yaw), port = q.side === 'A' ? 1 : -1; // towards the enemy
    if (q.next < 0) {
      if (weapon === 'broadside') { q.next = 24 + rand() * 20; const n = line ? 11 : 3; for (let i = 0; i < n; i++) q.salvo.push({ t: i * 0.09 + rand() * 0.12, l: line ? (i / (n - 1) - 0.5) * q.L * 0.66 : q.L * 0.47, w: line ? 1 : (i - 1) * 1.3, bow: !line }); if (rand() < 0.7) q.salvo.push({ t: 1.1 + rand() * 0.6, wet: true }); }
      else if (weapon === 'shell') { q.next = 22 + rand() * 20; for (const l of [0.33, -0.3]) q.salvo.push({ t: rand() * 0.4, l: l * q.L, w: 1, gun: true }); for (let i = 0; i < 3; i++) q.salvo.push({ t: 3 + rand() * 0.7, wet: true }); }
      else q.next = 1e9;
    }
    for (let i = q.salvo.length - 1; i >= 0; i--) {
      const e = q.salvo[i]; if ((e.t -= dt) > 0) continue; q.salvo.splice(i, 1);
      if (e.wet) { const foe = list.filter((x) => x.side !== q.side)[Math.floor(rand() * list.filter((x) => x.side !== q.side).length)], r = 14 + rand() * 40; splash(foe.x + (rand() - 0.5) * foe.L, foe.z + (rand() < 0.5 ? -1 : 1) * r, weapon === 'shell' ? 4.5 : 1); continue; }
      const dx = e.bow ? s : -fx * -port, dz = e.bow ? c : fz * port, w = e.bow ? 0 : q.B / 2, y = (q.f.ship.gunY * K(q)) + (e.gun ? 2.5 : 0);
      smoke.gun(q.x + s * e.l + dx * w + (e.bow ? c * e.w : 0), y, q.z + c * e.l + dz * w - (e.bow ? s * e.w : 0), dx, dz, year < 1886, e.gun ? 2.6 : 1.15);
    }
  };
  return {
    group, start, exclude: null, addArmy, centre: [cx, cz], yaw, plan: { fleets: list, width: span * 2 },
    update(view, range, t) {
      const dt = last === null ? 0 : clamp(t - last, 0, 0.1); last = t; if (!group.visible) return;
      for (let i = 0; i < list.length; i++) {
        const q = list[i], b = bobs[i], s = Math.sin(q.yaw), c = Math.cos(q.yaw);
        // a long hull rides over short waves: the sea is felt at bow, stern and both sides
        let h = 0; const at = (l, w) => seaAt(waves, q.x + s * l + c * w, q.z + c * l - s * w, t, o, 0, q.L > 90 ? 3 : 6).h, f = at(q.L * 0.36, 0), a = at(-q.L * 0.36, 0), p = at(0, q.B * 0.45), r = at(0, -q.B * 0.45); h = (f + a + p + r) / 4;
        const ease = dt ? 1 - Math.exp(-dt * 2.4) : 1; b.h = (b.h ?? h) + (h - (b.h ?? h)) * ease; b.p = (b.p ?? 0) + (Math.atan2(f - a, q.L * 0.72) * 0.8 - (b.p ?? 0)) * ease; b.r = (b.r ?? 0) + (clamp(Math.atan2(p - r, q.B * 0.9) * 0.6, -0.14, 0.14) + (weapon === 'broadside' && line ? 0.035 : 0) - (b.r ?? 0)) * ease;
        const k = K(q); QZ.set(s * Math.cos(b.p), Math.sin(b.p), c * Math.cos(b.p)); QX.set(c * Math.cos(b.r), Math.sin(b.r), -s * Math.cos(b.r)); QY.crossVectors(QZ, QX).normalize(); QX.crossVectors(QY, QZ).normalize();
        M.makeBasis(QX, QY, QZ).scale(V.set(k, k, k)).setPosition(q.x, b.h, q.z); q.M = (q.M || new THREE.Matrix4()).makeBasis(QX, QY, QZ).setPosition(q.x, b.h, q.z);
        const foe = q.side === 'A' ? 1 : -1; set.place(q.f, M, k, { oar: q.met ? 0.25 : 1, sail: weapon === 'arrow' ? 0.12 : 1, aim: weapon === 'shell' ? -foe * 1.45 : 0, speed: 0.5, sunk: 0, yaw: q.yaw, x: q.x, z: q.z, waterY: -80 });
        if (smoke) { fire(q, dt); q0?.(q, dt); }
      }
      set.end(t, view.pixels || 900); smoke?.update(dt, H);
      const sh2 = view.shadow * view.shadow;
      for (const S of sets) {
        S.begin(t); const seen = [];
        for (const k of S.men) {
          V.set(k.x, k.y, k.z).applyMatrix4(k.q.M); const x = V.x, y = V.y, z = V.z, d2 = (x - view.x) ** 2 + (y - view.y) ** 2 + (z - view.z) ** 2;
          if (d2 > 360000 || !view.sees(x, y + 1, z, 2, d2 < sh2 ? 2.6 : 0)) continue;
          const c = Math.cos(k.a), s = Math.sin(k.a), e = k.m.elements, o = k.q.M.elements; // he turns on the deck and leans with it
          for (let i = 0; i < 3; i++) { e[i] = o[i] * c - o[8 + i] * s; e[4 + i] = o[4 + i]; e[8 + i] = o[i] * s + o[8 + i] * c; } e[12] = x / SCALE; e[13] = y / SCALE; e[14] = z / SCALE;
          if (S.bow && k.tr.ranged) { const T = 7.5, w = (((t - k.t0) % T) + T) % T; k.act[1] = w < 3 ? w : 99; k.act[0] = Math.max(1 - sst(0.25, 0.9, w), 1 - sst(1.1, 2.1, T - w)); }
          k.d2 = d2; seen.push(k);
        }
        seen.sort((p, q) => p.d2 - q.d2); for (const k of seen) S.put(k.m, k.d2 / (SCALE * SCALE), k.anim, k.act, k.tr); S.end();
      }
    },
    stats: () => [], dispose() { gone = true; sets.forEach((s) => s.dispose()); set.dispose(); smoke?.dispose(); arrows?.dispose(); if (g.sea.foam.value === foam) { g.sea.foam.value = was; g.sea.box.value.w = 0; } foam.dispose(); },
  };
}
