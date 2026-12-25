// Scenery for the replay board: the same real tree models as the Ground View (species by region
// and era, bark and leaves, wind), drawn in 3D near the camera and as baked impostors beyond.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useStore } from '../../store/useStore.js';
import { gfxNumbers } from '../../render/gfx.js';
import { recordedWeather, treeSeason, autumnTint } from '../../utils/weather.js';
import { battleLight } from './battleLight.js';
import { CloudSky } from '../../render/clouds.js';
import { battleClimate } from '../../utils/battleClimate.js';
import { buildTreeKit, impostorMaterial } from '../ground/trees.js';
import { speciesFor, pickSpecies } from '../ground/species.js';
import { R, bx, bz, scatterIn, areaOf, inArea, paintBoard, riverField, boardClimate } from './board.js';
import { createGrass, classifyRgb } from '../ground/grass.js';
import { groundShade } from './boardDetail.js';
import { nearestOnLine } from './siege.js';
import { townPlan, buildBoardTown } from './boardTown.js';

const noRaycast = () => null;

function seeded(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}

/** Board size of a tree of real height h (m): miniature scale, compressed so a forest reads beside the figures. */
const boardHeight = (h) => 0.013 + h * 0.0022;

/** Where the board's trees stand: woods areas filled, lone trees and copses on open land, roadside poplars. */
export function boardTreeSpots(replay, battle, flora, density, rnd) {
  const out = [];
  const { arid } = battleClimate(battle);
  const river = riverField(replay, battle.type === 'naval');
  const blocked = (x, y) => (river && river.edge(x, y) > -0.009) || replay.features.some((f) => (f.type === 'water' || f.type === 'marsh' || f.type === 'town') && inArea(f, x, y));
  replay.features.filter((f) => f.type === 'woods').forEach((f, fi) => {
    const n = Math.min(Math.round(900 * density), Math.round(areaOf(f) * 4200 * density));
    for (const [x, y, r] of scatterIn(f, n, 31 + fi * 101)) if (!river || river.edge(x, y) < -0.009) out.push([x, y, r, -1]);
  });
  if (battle.type === 'naval') return out;
  // Orchard and garden trees of the towns.
  for (const [x, y] of townPlan(replay, battle).trees) out.push([x, y, rnd(), -1]);
  // Lone trees, copses and hedgerow trees; in the desert, only a few oasis palms and scrub.
  const lone = Math.round((arid > 0.6 ? 26 : arid > 0.3 ? 70 : 150) * density);
  for (let i = 0; i < lone; i++) {
    const x = rnd() * 1.9 - 0.95, y = rnd() * 1.9 - 0.95;
    const copse = rnd() < 0.35 ? 2 + Math.floor(rnd() * 5) : 1;
    for (let k = 0; k < copse; k++) {
      const px = x + (rnd() - 0.5) * 0.05 * (copse > 1), py = y + (rnd() - 0.5) * 0.05 * (copse > 1);
      if (Math.abs(px) > 0.97 || Math.abs(py) > 0.97 || blocked(px, py)) continue;
      out.push([px, py, rnd(), -1]);
    }
  }
  // Willows and alders crowd the banks; in dry country the river is the green line through it.
  const bars = replay.features.filter((f) => f.type === 'road' || f.type === 'wall');
  for (const f of river ? river.rivers : []) for (let i = 1; i < f.points.length - 1; i++) {
    if (rnd() > 0.62 * density) continue;
    const [x, y] = f.points[i], [ex, ey] = f.points[i + 1], L = Math.hypot(ex - x, ey - y) || 1, s = rnd() < 0.5 ? 1 : -1, o = s * ((river.broad.has(f) ? 0.085 : f.half) + 0.012 + rnd() * 0.02);
    const px = x - ((ey - y) / L) * o, py = y + ((ex - x) / L) * o;
    if (Math.abs(px) > 0.97 || Math.abs(py) > 0.97 || blocked(px, py) || bars.some((b) => nearestOnLine(b.points, px, py).d < 0.045)) continue;
    out.push([px, py, rnd() * 0.6, -1]);
  }
  // Poplars along the roads where the region grows them (France, Flanders, the Rhine, the steppe).
  const pop = flora.findIndex((f) => f[0] === 'poplar' || f[0] === 'cypress');
  if (pop >= 0 && battle.year >= 1600) {
    for (const f of replay.features.filter((r) => r.type === 'road')) {
      for (let i = 0; i < f.points.length - 1; i++) {
        const [x0, y0] = f.points[i], [x1, y1] = f.points[i + 1];
        const L = Math.hypot(x1 - x0, y1 - y0), n = Math.floor(L / 0.035);
        const nx = -(y1 - y0) / (L || 1), ny = (x1 - x0) / (L || 1);
        for (let k = 0; k < n; k++) {
          if (rnd() < 0.35) continue;
          const t = (k + 0.5) / n, s = rnd() < 0.5 ? 1 : -1;
          const px = x0 + (x1 - x0) * t + nx * 0.018 * s, py = y0 + (y1 - y0) * t + ny * 0.018 * s;
          if (Math.abs(px) > 0.97 || Math.abs(py) > 0.97 || blocked(px, py)) continue;
          out.push([px, py, rnd(), pop]);
        }
      }
    }
  }
  return out;
}

export function BoardTrees({ replay, battle, heightFn, isMobile, blocked }) {
  const { gl } = useThree();
  const gfx = useStore((s) => s.gfx);
  const tier = useMemo(() => gfxNumbers(gfx), [gfx]);
  const q = Math.max(0, tier.trees);
  const weather = useMemo(() => recordedWeather(battle), [battle]);
  const { arid } = useMemo(() => battleClimate(battle), [battle]);
  const flora = useMemo(() => speciesFor({ lat: battle.lat, lon: battle.lon, arid }), [battle, arid]);
  const season = useMemo(() => treeSeason(battle, weather.month), [battle, weather]);
  const time = useMemo(() => ({ value: 0 }), []);
  const fade = useMemo(() => ({ value: new THREE.Vector2(0.5, 0.6) }), []);
  const eye = useMemo(() => ({ value: new THREE.Vector3() }), []);
  const far = useMemo(() => ({ value: 1e9 }), []);
  const lit = useMemo(() => battleLight(battle), [battle]);
  const kit = useMemo(() => buildTreeKit(gl, {
    time, fade, light: { sky: '#b9c6d6', sun: lit.night ? '#9fb8e6' : '#fff0d8' }, species: flora.map((f) => f[0]),
    wind: { value: weather.wind }, worldScale: 300, fade3d: true, snow: weather.snow, bare: season.bare,
  }), [gl, time, fade, flora, weather]);
  useEffect(() => () => kit.dispose(), [kit]);

  const density = (isMobile ? 0.45 : 1) * [0.55, 0.75, 1, 1.25][q];
  const trees = useMemo(() => {
    const rnd = seeded(battle.year * 7 + 5);
    const spots = boardTreeSpots(replay, battle, flora, density, rnd).filter(([x, y]) => !blocked?.(x, y) && heightFn(x, y) > -0.001); // none through a great building
    return spots.map(([x, y, r, forced]) => {
      const v = forced >= 0 ? forced : pickSpecies(flora, r);
      const sp = kit.variants[v];
      const hm = sp.size[0] + rnd() * (sp.size[1] - sp.size[0]);
      const h = boardHeight(hm);
      const k = 0.82 + rnd() * 0.36;
      // Greens a little greyer than the bare leaf colour, each tree its own, turning in autumn.
      const g0 = sp.leaf[0] * 0.3 + sp.leaf[1] * 0.6 + sp.leaf[2] * 0.1, hue = rnd() - 0.5;
      let tint = sp.leaf.map((c, i) => (c * 0.88 + g0 * 0.12) * 2.05 * k * [1 + hue * 0.34, 1, 1 - hue * 0.3][i]);
      if (sp.deciduous && season.autumn) tint = autumnTint(tint, season.autumn, rnd, k);
      if (arid > 0.4) { tint[0] *= 1.25; tint[1] *= 1.05; tint[2] *= 0.9; }
      if (weather.snow && !sp.conifer) { tint[0] = tint[0] * 0.5 + 0.38; tint[1] = tint[1] * 0.5 + 0.38; tint[2] = tint[2] * 0.5 + 0.4; }
      if (sp.deciduous && season.bare) tint = [1, 0.95, 0.88].map((c) => c * k * (weather.snow ? 1.25 : 1));
      return { x: bx(x), z: bz(y), y: heightFn(x, y) - 0.0015, h, w: h * (0.85 + rnd() * 0.3), v, rot: rnd() * 6.283, tint };
    });
  }, [replay, battle, flora, density, kit, heightFn, arid, weather, blocked]);

  // Impostors for every tree (they take over beyond the 3D radius) and their shadow caster.
  const imp = useMemo(() => {
    const n = Math.max(1, trees.length);
    const geo = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
    const ig = new THREE.InstancedBufferGeometry().copy(geo);
    geo.dispose();
    const variant = new Float32Array(n), tint = new Float32Array(n * 3);
    trees.forEach((t, i) => { variant[i] = t.v; tint.set(t.tint, i * 3); });
    ig.setAttribute('aVariant', new THREE.InstancedBufferAttribute(variant, 1));
    ig.setAttribute('aTint', new THREE.InstancedBufferAttribute(tint, 3));
    const mesh = new THREE.InstancedMesh(ig, impostorMaterial(kit.atlas, fade, time, far, { sun: battleLight(battle).dir, fade3d: true, eye, bright: 1.45 * lit.level, cut: season.bare ? 0.2 : 0.4 }), n);
    mesh.customDepthMaterial = impostorMaterial(kit.atlas, fade, time, far, { fade3d: true, eye, depth: true, cut: season.bare ? 0.2 : 0.4 });
    const m = new THREE.Matrix4(), qt = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
    trees.forEach((t, i) => mesh.setMatrixAt(i, m.compose(p.set(t.x, t.y, t.z), qt, s.set(t.w, t.h, t.w))));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.count = trees.length;
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    mesh.raycast = noRaycast;
    return mesh;
  }, [trees, kit, fade, time, far, eye]);
  useEffect(() => () => { imp.geometry.dispose(); imp.material.dispose(); imp.customDepthMaterial.dispose(); }, [imp]);

  // 3D trees: one bark and one foliage instanced mesh per species, filled with the nearest trees.
  const cap = (isMobile ? 160 : [250, 500, 900, 1400][q]);
  const meshes = useMemo(() => kit.variants.map((v, i) => {
    const bark = new THREE.InstancedMesh(v.bark, kit.barkMatFor(i), cap);
    const leaves = new THREE.InstancedMesh(v.leaves, kit.leafMatFor(i), cap);
    leaves.customDepthMaterial = kit.depthMatFor(i);
    for (const m of [bark, leaves]) { m.count = 0; m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; m.raycast = noRaycast; }
    leaves.setColorAt(0, new THREE.Color(1, 1, 1));
    return { bark, leaves };
  }), [kit, cap]);
  useEffect(() => () => meshes.forEach((m) => { m.bark.dispose(); m.leaves.dispose(); }), [meshes]);

  const group = useRef();
  const last = useRef(null);
  const tmp = useMemo(() => ({ m: new THREE.Matrix4(), q: new THREE.Quaternion(), s: new THREE.Vector3(), p: new THREE.Vector3(), c: new THREE.Color(), up: new THREE.Vector3(0, 1, 0), local: new THREE.Vector3() }), []);
  useFrame(({ camera, clock }) => {
    time.value = clock.elapsedTime;
    const R3 = (isMobile ? 0.3 : [0.32, 0.45, 0.6, 0.8][q]);
    fade.value.set(R3 * 0.92, R3);
    eye.value.copy(camera.position);
    const g = group.current;
    if (!g) return;
    // Camera in board space (the board sits on the map at its battle's place).
    tmp.local.copy(camera.position);
    g.worldToLocal(tmp.local);
    const l = last.current;
    if (l && l[0].distanceTo(tmp.local) < 0.015 && l[1] === R3) return;
    last.current = [tmp.local.clone(), R3];
    const counts = meshes.map(() => 0);
    const lim2 = (R3 * 1.05) ** 2;
    for (const t of trees) {
      const d2 = (t.x - tmp.local.x) ** 2 + (t.y + t.h * 0.5 - tmp.local.y) ** 2 + (t.z - tmp.local.z) ** 2;
      if (d2 > lim2) continue;
      const k = counts[t.v];
      if (k >= cap) continue;
      counts[t.v]++;
      tmp.q.setFromAxisAngle(tmp.up, t.rot);
      tmp.m.compose(tmp.p.set(t.x, t.y, t.z), tmp.q, tmp.s.set(t.w, t.h, t.w));
      meshes[t.v].bark.setMatrixAt(k, tmp.m);
      meshes[t.v].leaves.setMatrixAt(k, tmp.m);
      meshes[t.v].leaves.setColorAt(k, tmp.c.setRGB(t.tint[0], t.tint[1], t.tint[2]));
    }
    meshes.forEach((m, i) => {
      m.bark.count = m.leaves.count = counts[i];
      m.bark.instanceMatrix.needsUpdate = m.leaves.instanceMatrix.needsUpdate = true;
      if (m.leaves.instanceColor) m.leaves.instanceColor.needsUpdate = true;
    });
  });

  return (
    <group ref={group}>
      <primitive object={imp} />
      {meshes.map((m, i) => (
        <group key={i}>
          <primitive object={m.bark} />
          <primitive object={m.leaves} />
        </group>
      ))}
    </group>
  );
}

// ---------------------------------------------------------------- houses
/** The towns' houses, from the Blender kits. blocked(x, y): ground taken by a great building. */
export function BoardHouses({ battle, replay, isMobile, blocked }) {
  const gfx = useStore((s) => s.gfx);
  const q = Math.max(0, useMemo(() => gfxNumbers(gfx), [gfx]).trees);
  const [town, setTown] = useState(null);
  const eye = useMemo(() => new THREE.Vector3(), []), ref = useRef();
  useEffect(() => {
    const plan = townPlan(replay, battle), houses = plan.houses.filter((h) => !blocked(h.x / R, -h.z / R));
    if (!houses.length) return undefined;
    let live = true, made = null;
    buildBoardTown(plan, houses, { near: { r: [0, 0.55, 0.8, 1.1][q], cap: isMobile ? 0 : [0, 70, 130, 220][q] }, aniso: isMobile ? 4 : 8 })
      .then((t) => { if (live) { made = t; setTown(t); } else t.dispose(); })
      .catch((e) => console.error('towns:', e.message));
    return () => { live = false; setTown(null); made?.dispose(); };
  }, [replay, battle, isMobile, blocked, q]);
  useFrame(({ camera }) => { if (town && ref.current) town.update(ref.current.worldToLocal(eye.copy(camera.position))); });
  return <group ref={ref}>{town && <primitive object={town.group} />}</group>;
}

// ---------------------------------------------------------------- grass
const M = 0.014; // board units per metre at the figures' scale (a man ≈ 1.8 m ≈ 0.025)

/**
 * Real grass blades on the board near the camera (the Ground View's meadow, at the figures' scale):
 * dense pasture on green ground, sparse and short on bare ground and roads, none on water, snow or
 * desert sand; straw-coloured in a dry summer; bending in the recorded wind.
 */
export function BoardGrass({ replay, battle, heightFn, isMobile }) {
  const gfx = useStore((s) => s.gfx);
  const tier = useMemo(() => gfxNumbers(gfx), [gfx]);
  const weather = useMemo(() => recordedWeather(battle), [battle]);
  const { arid } = useMemo(() => battleClimate(battle), [battle]);
  const time = useMemo(() => ({ value: 0 }), []);
  const lit = useMemo(() => battleLight(battle), [battle]);
  const grass = useMemo(() => {
    if (tier.grassRange <= 0 || battle.type === 'naval' || weather.snow || arid > 0.62) return null;
    const N = 512;
    const tex = paintBoard(replay, battle, N);
    const ctx = tex.image.getContext('2d');
    const px = ctx.getImageData(0, 0, N, N).data;
    tex.dispose();
    const toBoard = (x, z) => [x * M / R, -z * M / R]; // metres (x east, z south) → board (x, y north)
    const colorAt = (x, z) => {
      const [u, v] = toBoard(x, z);
      const i = Math.min(N - 1, Math.max(0, Math.floor(((u + 1) / 2) * N)));
      const j = Math.min(N - 1, Math.max(0, Math.floor(((1 - v) / 2) * N)));
      const k = (j * N + i) * 4;
      return [px[k], px[k + 1], px[k + 2]];
    };
    const g = {
      colorAt, shadeAt: (rgb) => groundShade(rgb, weather.wet ? 1 : 0),
      height: (x, z) => { const [u, v] = toBoard(x, z); return heightFn(u, v) / M; },
      elevation: (x, z) => { const [u, v] = toBoard(x, z); return heightFn(u, v) > -0.003 ? 5 : 0; },
      hiHalf: (R * 0.985) / M,
    };
    const month = weather.month;
    const dry = !weather.wet && (arid > 0.3 || (month >= 7 && month <= 9 && battle.lat < 48));
    const gr = createGrass({
      g, isMobile, time, classify: classifyRgb,
      light: { sun: lit.dir, sunColor: `#${lit.sun.getHexString()}`, sky: `#${lit.sky.clone().multiplyScalar(lit.night ? 0.35 : 0.85).getHexString()}`, sunI: 0.27 * lit.sunI, snow: 0 },
      season: { dry, month, dormant: boardClimate(battle).dormant, like: 0.62 }, range: tier.grassRange * 0.85, wind: weather.wind,
    });
    gr.mesh.scale.setScalar(M);
    return gr;
  }, [replay, battle, heightFn, isMobile, time, tier.grassRange, weather, arid]);
  useEffect(() => () => grass?.dispose(), [grass]);
  const local = useMemo(() => ({ position: new THREE.Vector3() }), []);
  const ref = useRef();
  useFrame(({ camera, clock }) => {
    time.value = clock.elapsedTime;
    if (!grass || !ref.current) return;
    local.position.copy(camera.position);
    grass.mesh.worldToLocal(local.position);
    grass.update(local);
  });
  if (!grass) return null;
  return <group ref={ref}><primitive object={grass.mesh} /></group>;
}

// ---------------------------------------------------------------- sky
/** Sky behind the board in the recorded weather, so a low camera looks out at sky, not void. */
export function BoardSky({ battle, isMobile }) {
  const q = useStore((st) => gfxNumbers(st.gfx).terrain), { gl } = useThree();
  // The same sky as the ground view: scattered sunlight and clouds with depth (render/clouds.js), a step coarser.
  const sky = useMemo(() => {
    const L = battleLight(battle), w = recordedWeather(battle), land = battle.type === 'naval' ? [0.03, 0.06, 0.08] : w.snow ? [0.6, 0.63, 0.68] : [0.13, 0.13, 0.07];
    return new CloudSky({ weather: w, sun: L.dir, q: Math.max(0, Math.min(2, q)), mobile: isMobile, seed: battle.id.length * 0.37 + battle.year * 0.013, wind: w.wind ?? 0.2, land, night: L.night, radius: 50 });
  }, [battle, q, isMobile]);
  useEffect(() => () => sky.dispose(), [sky]);
  useFrame(({ camera, clock }) => {
    sky.update(gl, camera, clock.elapsedTime);
    if (import.meta.env.DEV) window.__boardRoot = sky.dome.parent;
  });
  return <primitive object={sky.dome} />;
}
