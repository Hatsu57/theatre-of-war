// Ground View: a real-scale landscape around the recorded battle location, rendered in its own
// canvas while the map sleeps. 24 km of Sentinel-2 imagery over the elevation model with a 96 km
// horizon, per-pixel terrain lighting, procedural close-range ground materials, a dense patch of
// real relief around the eye, geometric grass, procedurally grown trees (3D near, impostors far),
// sun shadows, a physically based sky and weather haze, and a post stack with depth of field,
// ambient occlusion, bloom and filmic tone mapping. Quality adapts to hold the frame rate.
import { deckHeight } from '../landmarks/place.js';
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { motion } from 'framer-motion';
import { useStore } from '../../store/useStore.js';
import { getBattle } from '../../data/catalog.js';
import { loadGround } from './groundData.js';
import { bakeNormals, innerGeometry, outerGeometry, nearGeometry, terrainMaterials, texture, applyPbr, applyWater, setCuts, groundTint , features } from './terrain.js';
import { prewarm } from '../../render/prewarm.js';
import { Occluders } from './occlude.js';
import { renderStats } from '../../render/RenderPipeline.js';
import { View } from './view.js';
import { Solids } from './solids.js';
import { loadPbrSet, releasePbrExcept, releasePbrScope, openPbrGate, dropPbrGates } from '../../render/pbr.js';
import { createGrass } from './grass.js';
import { buildTreeKit, impostorMaterial } from './trees.js';
import { speciesFor, pickSpecies } from './species.js';
import { climateAt } from '../../utils/mapPaint.js';
import { bareLand } from '../../utils/battleClimate.js';
import { buildSiege, siegeFor } from './siegeSite.js';
import { seaGeometry } from './ocean.js';
import { buildFleet } from './fieldFleet.js';
import { AIR } from '../../render/air.js';
import { CloudSky } from '../../render/clouds.js';
import { buildField } from './fieldArmy.js';
import { REPLAYS } from '../../data/replays.js';
import { loadFiguresFor } from '../diorama/figureParts.js';
import Pipeline from '../../render/Pipeline.jsx';
import FrameLoop from '../../render/FrameLoop.jsx';
import { gfxNumbers, markGroundPending, clearGroundPending, gpuCached, GROUND_RAMP, groundOff } from '../../render/gfx.js';
import { exitGroundView } from '../../utils/actions.js';
import { battleSun } from '../diorama/battleLight.js';
import { recordedWeather, dormancy, treeSeason, autumnTint } from '../../utils/weather.js';

const noRaycast = () => null;

// ---------------------------------------------------------------- atmosphere from the dossier
function atmosphereFor(battle, tier, isMobile) {
  const { month, snow, fog, rain, wet, dust, overcast, wind, text } = recordedWeather(battle), when = battleSun(battle, text), night = !!when.night; // fought in the dark: the moon takes the sun's place
  // Mid-morning sun: elevation from latitude and season, azimuth south-east. Before a besieged town it stands
  // on the camp's side (morning or afternoon), so that the walls seen from the lines are lit.
  const camp = siegeFor(battle)?.camp;
  const decl = 23.44 * Math.sin(((2 * Math.PI) / 12) * (month - 3.7));
  const noon = 90 - Math.abs(battle.lat - decl);
  const elev = THREE.MathUtils.degToRad(Math.max(7, noon * 0.72));
  const az = THREE.MathUtils.degToRad(camp === undefined ? 135 : THREE.MathUtils.clamp(camp + (camp > 180 ? -42 : 42), 105, 255));
  const sun = night ? when.dir.clone() : new THREE.Vector3(Math.cos(elev) * Math.sin(az), Math.sin(elev), -Math.cos(elev) * Math.cos(az));
  // Summer drought browns the grass in the south.
  const dry = !wet && !snow && month >= 6 && month <= 9 ? (battle.lat < 44 ? 1 : battle.lat < 50 ? 0.5 : 0.2) : 0;
  const bare = bareLand(battle);
  const dull = overcast || fog, seed = [...battle.id].reduce((q, c) => (q * 31 + c.charCodeAt(0)) % 9973, 7) / 97;
  const sky = new CloudSky({ weather: { snow, fog, rain, wet, dust, overcast }, sun, night, q: Math.max(0, tier.terrain ?? 2), mobile: isMobile, seed, wind, dry: Math.max(dry, bare), land: snow ? [0.6, 0.63, 0.68] : bare > 0.5 ? [0.32, 0.25, 0.16] : [0.1, 0.12, 0.05], shade: dull ? null : { x: 0, z: 0, half: 4200, k: 0.66 } });
  const hex = (c) => `#${new THREE.Color(...c).getHexString()}`, air = sky.air;
  Object.assign(AIR.sun, { x: sun.x, y: sun.y, z: sun.z }); { const k = night ? 0 : dull ? 0.1 : 0.5; Object.assign(AIR.glow, { x: air.glow[0] * k, y: air.glow[1] * k, z: air.glow[2] * k }); }
  const warm = new THREE.Color(...air.sun).lerp(new THREE.Color(1, 0.98, 0.95), dull ? 0.8 : 0.25);
  return {
    night, skyFill: night ? new THREE.Color(0.055, 0.085, 0.16) : new THREE.Color(...air.horizon.map((v, i) => v * 0.65 + air.zenith[i] * 0.6 + 0.04)), landFill: night ? new THREE.Color(0.018, 0.024, 0.04) : new THREE.Color(...sky.ground.map((v) => v * 1.5 + 0.06)),
    sky, foot: snow ? 90 : 160, low: fog ? 1.6e-3 : dust ? 3.2e-4 : rain ? 1.5e-4 : overcast ? 9e-5 : 6e-5,
    bare, month, dormant: dormancy(battle, month), trees: treeSeason(battle, month), wind, rain: rain ? 1 : 0,
    fresh: snow || bare > 0.5 ? 0 : Math.max(0, 1 - dormancy(battle, month)) * (1 - 0.85 * dry) * (month >= 4 && month <= 6 ? 1 : 0.5), // how green the grass is growing
    // Shell-hole fields where the ground was fought over by artillery for months.
    modern: battle.year >= 1900,
    crater: /verdun|somme|ypres|passchendaele/.test(battle.id) ? 0.8 : /stalingrad/.test(battle.id) ? 0.35 : battle.year >= 1914 && battle.year <= 1918 && battle.type !== 'naval' ? 0.25 : 0,
    sun, haze: hex(air.horizon), density: fog ? 4e-4 : dust ? 1.2e-4 : rain ? 1.1e-4 : overcast ? 7e-5 : 3.6e-5, snow: snow ? 1 : 0, wet: wet ? 1 : 0, dry, overcast: overcast || fog,
    sunColor: night ? '#9db6e8' : `#${warm.getHexString()}`,
    sunIntensity: night ? 0.62 : overcast || fog ? 0.9 : 2.3,
  };
}

function classify(rgb) {
  const [r, g, b] = rgb;
  const mx = Math.max(r, g, b);
  if (b > g + 4 && b > r) return 'water';
  if (mx < 64 && g >= r - 3 && g >= b - 2 && r + g + b > 30) return 'forest';
  const s = mx - Math.min(r, g, b);
  if (s < 14 && mx > 95) return 'built';
  return g >= r - 4 ? 'grass' : 'bare';
}

function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
}

// ---------------------------------------------------------------- near patch
function NearPatch({ g, mats, isMobile, tier }) {
  const { camera } = useThree();
  const q = Math.max(0, tier.terrain);
  const half = [380, 500, 600, 760][q];
  const seg = [110, 150, 190, 260][q];
  const ref = useRef();
  const centre = useRef(null), built = useRef(null);
  const rebuild = useCallback((x, z) => {
    const geo = nearGeometry(g, x, z, half, seg);
    const m = ref.current;
    if (!m) return;
    built.current?.dispose(); built.current = geo;
    for (let i = m.children.length; i < geo.length; i++) { const q = new THREE.Mesh(geo[i], mats.near); q.raycast = noRaycast; q.receiveShadow = true; m.add(q); }
    m.children.forEach((q, i) => { q.visible = i < geo.length; if (geo[i]) q.geometry = geo[i]; q.material = mats.near; });
    mats.u.uNear.value.set(x, z, half, 2.2);
    centre.current = [x, z];
  }, [g, half, seg, mats]);
  const lastBuild = useRef(0);
  useFrame((state) => {
    const m = ref.current;
    if (!m) return;
    // Only needed on (or near) the ground; from high up the coarse surface is plenty.
    const above = camera.position.y - g.height(camera.position.x, camera.position.z);
    const on = above < 160;
    m.visible = on && !!centre.current;
    mats.u.uNear.value.w = m.visible ? 2.2 : 0;
    if (!on) return;
    const x = Math.round(camera.position.x / 20) * 20, z = Math.round(camera.position.z / 20) * 20;
    const c = centre.current;
    const t = state.clock.elapsedTime;
    if (!c || (Math.hypot(x - c[0], z - c[1]) > half * 0.12 && t - lastBuild.current > 0.4)) { lastBuild.current = t; rebuild(x, z); }
  });
  useEffect(() => () => built.current?.dispose(), []);
  return <group ref={ref} />;
}

// ---------------------------------------------------------------- trees
function Forest({ g, origin, isMobile, time, atmo, tier, exclude, extra, view }) {
  const { gl, camera } = useThree();
  const fade = useMemo(() => ({ value: new THREE.Vector2(280, 320) }), []);
  const far = useMemo(() => ({ value: 6500 }), []);
  // Species of the region (oak and beech in the north-west, olive and cypress in the south, palms
  // and scrub in the desert); wind from the recorded weather.
  const flora = useMemo(() => speciesFor({ lat: g.meta.lat, lon: g.meta.lon, arid: Math.max(climateAt(g.meta.lon, g.meta.lat).arid, atmo.bare > 0.5 ? 0.9 : 0) }), [g, atmo.bare]);
  const kit = useMemo(() => buildTreeKit(gl, { time, fade, light: { sky: atmo.haze, sun: atmo.sunColor }, species: flora.map((f) => f[0]), wind: { value: atmo.wind }, snow: !!atmo.snow, bare: atmo.trees.bare }), [gl, time, fade, atmo, flora]);
  const inSeason = useCallback((sp, tint, rand) => (!sp.deciduous ? tint : atmo.trees.bare ? [1, 0.95, 0.88].map((c) => c * (0.8 + rand() * 0.3) * (atmo.snow ? 1.25 : 1)) : atmo.trees.autumn ? autumnTint(tint, atmo.trees.autumn, rand, 0.9) : tint), [atmo]);
  useEffect(() => () => kit.dispose(), [kit]);

  // Every tree within reach, placed where the imagery shows woodland (plus scattered field trees).
  const trees = useMemo(() => {
    const rand = rng(1337);
    const R = isMobile ? 3200 : 6500;
    const cap = isMobile ? 26000 : 90000;
    const step = g.pixelSize;
    const out = [];
    const [ox, oz] = origin;
    const mountain = flora.findIndex((f) => f[0] === 'spruce' || f[0] === 'pine');
    for (let z = oz - R; z <= oz + R; z += step) for (let x = ox - R; x <= ox + R; x += step) {
      const d2 = (x - ox) ** 2 + (z - oz) ** 2;
      if (d2 > R * R || Math.abs(x) > g.hiHalf || Math.abs(z) > g.hiHalf) continue;
      const rgb = g.colorAt(x, z);
      const kind = classify(rgb);
      const per = kind === 'forest' ? 3 : kind === 'grass' && rand() < 0.014 ? 1 : atmo.bare > 0.5 && kind === 'bare' && rand() < 0.006 ? 1 : 0; // (desert: a lone acacia or thorn bush here and there)
      for (let k = 0; k < per; k++) {
        const px = x + (rand() - 0.5) * step, pz = z + (rand() - 0.5) * step;
        const e = g.elevation(px, pz);
        if (e < 1) continue;
        if (exclude && exclude(px, pz)) continue;
        const vi = e > 900 && mountain >= 0 ? mountain : pickSpecies(flora, rand());
        const sp = kit.variants[vi];
        const h = sp.size[0] + rand() * (sp.size[1] - sp.size[0]);
        // Foliage tint: the species' own green, nudged by the satellite pixel it stands on.
        const lin = (v) => Math.pow(v / 255, 2.2);
        const base = sp.leaf;
        const v = 0.8 + rand() * 0.4;
        // Only green pixels lend their colour: a palm standing on bright sand is no yellower for it.
        const sand = Math.max(0, Math.min(1, (lin(rgb[0]) - lin(rgb[1]) * 0.98) * 14));
        const tint = [0, 1, 2].map((i) => (base[i] * 0.6 + (lin(rgb[i]) * 1.4 * (1 - sand) + base[i] * 0.9 * sand) * 0.4) * v * 3);
        if (atmo.snow) { tint[0] = tint[0] * 0.5 + 0.45; tint[1] = tint[1] * 0.5 + 0.47; tint[2] = tint[2] * 0.5 + 0.5; }
        out.push({ x: px, z: pz, y: g.height(px, pz) - 0.3, d2, v: vi, h, w: h * (0.85 + rand() * 0.3), rot: rand() * 6.283, tint: inSeason(sp, tint, rand) });
      }
    }
    // Trees of the town's yards, squares, orchards and gardens.
    for (const [px, pz] of extra || []) {
      if (g.elevation(px, pz) < 1) continue;
      const vi = pickSpecies(flora, rand()), sp = kit.variants[vi], h = (sp.size[0] + rand() * (sp.size[1] - sp.size[0])) * 0.6, v = (0.8 + rand() * 0.4) * 2.1;
      out.push({ x: px, z: pz, y: g.height(px, pz) - 0.3, d2: (px - ox) ** 2 + (pz - oz) ** 2, v: vi, h, w: h * (0.85 + rand() * 0.3), rot: rand() * 6.283, tint: inSeason(sp, sp.leaf.map((c) => c * v), rand) });
    }
    out.sort((a, b) => a.d2 - b.d2);
    out.length = Math.min(out.length, cap);
    // Trunks stop whoever walks into them.
    g.trunks = new Solids(); for (const t of out) { if (t.d2 > 3000 * 3000) break; g.trunks.post(t.x, t.z, 0.12 + t.h * 0.014, t.y - 1, t.y + t.h * 0.6); }
    // Spatial index for picking the near (3D) set quickly.
    const cells = new Map();
    out.forEach((t, i) => {
      const k = `${Math.floor(t.x / 100)},${Math.floor(t.z / 100)}`;
      (cells.get(k) || cells.set(k, []).get(k)).push(i);
    });
    return { list: out, cells };
  }, [g, origin, isMobile, atmo, exclude, extra, flora, kit, inSeason]);

  // Impostors for every tree (they fade in beyond the 3D radius), by squares of 900 m so that those out of view are skipped.
  const imp = useMemo(() => {
    const mat = impostorMaterial(kit.atlas, fade, time, far, { sun: atmo.sun, bright: atmo.night ? 0.16 : 1, cut: atmo.trees.bare ? 0.2 : 0.45 }), geo = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), group = new THREE.Group(), squares = new Map();
    for (const t of trees.list) { const k = `${Math.floor(t.x / 900)},${Math.floor(t.z / 900)}`; let l = squares.get(k); if (!l) squares.set(k, (l = [])); l.push(t); }
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
    for (const list of squares.values()) {
      const n = list.length, ig = new THREE.InstancedBufferGeometry().copy(geo), variant = new Float32Array(n), tint = new Float32Array(n * 3), box = new THREE.Box3();
      const mesh = new THREE.InstancedMesh(ig, mat, n);
      list.forEach((t, i) => { variant[i] = t.v; tint.set(t.tint, i * 3); mesh.setMatrixAt(i, m.compose(p.set(t.x, t.y, t.z), q, s.set(t.w, t.h, t.w))); box.expandByPoint(p); p.y += t.h; box.expandByPoint(p); });
      ig.setAttribute('aVariant', new THREE.InstancedBufferAttribute(variant, 1)); ig.setAttribute('aTint', new THREE.InstancedBufferAttribute(tint, 3));
      mesh.boundingSphere = box.expandByScalar(12).getBoundingSphere(new THREE.Sphere()); mesh.raycast = noRaycast; group.add(mesh);
    }
    geo.dispose(); group.userData.mat = mat;
    return group;
  }, [trees, kit, fade, time, far]);
  useEffect(() => () => { imp.children.forEach((m) => { m.geometry.dispose(); m.dispose(); }); imp.userData.mat.dispose(); }, [imp]);

  // 3D meshes: one bark + one foliage instanced mesh per variant.
  const cap3d = isMobile ? 700 : 3200;
  const meshes = useMemo(() => kit.variants.map((v, i) => {
    const bark = new THREE.InstancedMesh(v.bark, kit.barkMatFor(i), cap3d);
    const leaves = new THREE.InstancedMesh(v.leaves, kit.leafMatFor(i), cap3d);
    leaves.customDepthMaterial = kit.depthMatFor(i);
    for (const m of [bark, leaves]) { m.count = 0; m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; m.raycast = noRaycast; }
    leaves.setColorAt(0, new THREE.Color(1, 1, 1));
    return { bark, leaves };
  }), [kit, cap3d]);

  const last = useRef(null);
  const tmp = useMemo(() => ({ m: new THREE.Matrix4(), q: new THREE.Quaternion(), s: new THREE.Vector3(), p: new THREE.Vector3(), c: new THREE.Color(), up: new THREE.Vector3(0, 1, 0), d: new THREE.Vector3() }), []);
  useFrame(() => {
    const R3 = tier.tree3d;
    fade.value.set(R3 - 45, R3);
    far.value = tier.treeRange;
    const cx = camera.position.x, cz = camera.position.z;
    const l = last.current;
    camera.getWorldDirection(tmp.d);
    if (l && Math.hypot(cx - l[0], cz - l[1]) < 8 && l[2] === R3 && l[4] === meshes && tmp.d.dot(l[3]) > 0.9985) return;
    last.current = [cx, cz, R3, tmp.d.clone(), meshes];
    const counts = meshes.map(() => 0);
    const r = Math.ceil((R3 + 30) / 100);
    const c0x = Math.floor(cx / 100), c0z = Math.floor(cz / 100);
    const lim2 = (R3 + 30) ** 2;
    for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) {
      const ids = trees.cells.get(`${c0x + a},${c0z + b}`);
      if (!ids) continue;
      for (const id of ids) {
        const t = trees.list[id];
        const d2 = (t.x - cx) ** 2 + (t.z - cz) ** 2;
        // Only the trees in the picture, with a margin for a small turn, and those whose shadow falls into it.
        if (d2 > lim2 || !view.sees(t.x, t.y + t.h * 0.5, t.z, t.h * 0.62 + 8 + Math.sqrt(d2) * 0.075, d2 < view.shadow * view.shadow ? t.h : 0)) continue;
        const k = counts[t.v];
        if (k >= cap3d) continue;
        counts[t.v]++;
        tmp.q.setFromAxisAngle(tmp.up, t.rot);
        tmp.m.compose(tmp.p.set(t.x, t.y, t.z), tmp.q, tmp.s.set(t.w, t.h, t.w));
        meshes[t.v].bark.setMatrixAt(k, tmp.m);
        meshes[t.v].leaves.setMatrixAt(k, tmp.m);
        meshes[t.v].leaves.setColorAt(k, tmp.c.setRGB(t.tint[0], t.tint[1], t.tint[2]));
      }
    }
    meshes.forEach((m, i) => {
      m.bark.count = m.leaves.count = counts[i];
      m.bark.visible = m.leaves.visible = counts[i] > 0;
      for (const [a, k] of [[m.bark.instanceMatrix, 16], [m.leaves.instanceMatrix, 16], [m.leaves.instanceColor, 3]]) { if (!a || !counts[i]) continue; a.clearUpdateRanges(); a.addUpdateRange(0, counts[i] * k); a.needsUpdate = true; }
    });
  });

  return (
    <>
      <primitive object={imp} />
      {meshes.map((m, i) => (
        <group key={i}>
          <primitive object={m.bark} />
          <primitive object={m.leaves} />
        </group>
      ))}
    </>
  );
}

// ---------------------------------------------------------------- grass
function Meadow({ g, mats, isMobile, time, atmo, tier, view }) {
  const { camera, gl } = useThree();
  const tint = useMemo(() => groundTint(mats, (isMobile ? Math.min(tier.grassRange, 42) : tier.grassRange) + 8, isMobile ? 256 : 512), [mats, isMobile, tier.grassRange]);
  useEffect(() => () => tint.dispose(), [tint]);
  const grass = useMemo(() => createGrass({
    g, isMobile, time, classify, tint,
    light: { sun: atmo.sun, sunColor: atmo.sunColor, sky: atmo.haze, sunI: atmo.sunIntensity / 2.3, snow: atmo.snow },
    season: { dry: atmo.dry > 0.4 || atmo.bare > 0.5, month: atmo.month ?? 6, dormant: atmo.dormant || 0, fresh: atmo.fresh }, range: tier.grassRange, wind: atmo.wind,
  }), [g, isMobile, time, atmo, tier.grassRange, tint]);
  useEffect(() => () => grass.dispose(), [grass]);
  useFrame((state) => {
    if (camera.position.y - g.height(camera.position.x, camera.position.z) < 60) tint.update(gl, camera.position.x, camera.position.z, state.clock.elapsedTime);
    grass.update(camera, view);
  });
  return <primitive object={grass.mesh} />;
}

// ---------------------------------------------------------------- sun + shadows
/** Half width of the square round the eye in which the sun casts shadows, metres. */
const shadowReach = (tier, isMobile) => (isMobile ? 90 : tier.shadowCascades >= 4 ? 190 : 150);
function Sun({ atmo, tier, isMobile }) {
  const ref = useRef();
  const { camera, scene } = useThree();
  const size = tier.shadowMap;
  const ext = shadowReach(tier, isMobile);
  useEffect(() => {
    const l = ref.current;
    if (!l) return;
    scene.add(l.target);
    return () => scene.remove(l.target);
  }, [scene]);
  useEffect(() => {
    const l = ref.current;
    if (!l) return;
    l.castShadow = size > 0;
    if (size > 0) {
      l.shadow.mapSize.set(size, size);
      l.shadow.map?.dispose();
      l.shadow.map = null;
      const c = l.shadow.camera;
      c.left = -ext; c.right = ext; c.top = ext; c.bottom = -ext; c.near = 200; c.far = 900;
      c.updateProjectionMatrix();
      // As little offset as the texel size allows, so that a shadow begins at the feet that cast it.
      const texel = (2 * ext) / size;
      l.shadow.bias = -(0.05 + texel * 0.5) / 700;
      l.shadow.normalBias = Math.min(0.35, texel * 1.2);
    }
  }, [size, ext]);
  useFrame(() => {
    const l = ref.current;
    if (!l) return;
    // Follow the eye, snapped to whole shadow texels so the edges do not crawl as you move.
    const texel = (2 * ext) / Math.max(size, 1);
    const fx = Math.round(camera.position.x / texel) * texel, fz = Math.round(camera.position.z / texel) * texel;
    l.target.position.set(fx, camera.position.y - 2, fz);
    l.position.copy(l.target.position).addScaledVector(atmo.sun, 600);
    l.target.updateMatrixWorld();
  });
  return <directionalLight ref={ref} intensity={atmo.sunIntensity * 1.1} color={atmo.sunColor} userData={{ managed: true }} />;
}

// ---------------------------------------------------------------- sky
/** The sky, its clouds and their shadow on the land (render/clouds.js); it also lights men and buildings from above. */
function Sky({ atmo, time }) {
  const { gl, scene } = useThree();
  const sky = atmo.sky;
  const env = useRef(false);
  const gi = gfxNumbers(useStore((s) => s.gfx)).gi;
  useEffect(() => () => { sky.dispose(); scene.userData.skyEnv = null; }, [sky, scene]);
  useFrame(({ camera }) => {
    sky.update(gl, camera, time.value);
    if (sky.ready && !env.current) { env.current = true; scene.userData.skyEnv = sky.environment(gl); if (gi >= 0) { scene.environment = scene.userData.skyEnv; scene.environmentIntensity = [0.45, 0.52, 0.6, 0.65][gi]; } }
  });
  // Without the sky's own light on things (Low), the plain light from above and below does all of it.
  return <><primitive object={sky.dome} /><hemisphereLight args={[atmo.skyFill, atmo.landFill, (atmo.overcast ? 1.6 : 1.3) * (gi < 0 ? 1.45 : 0.95)]} /></>;
}

// ---------------------------------------------------------------- first-person camera
const lookState = { heading: 0, alt: 0, eye: 0, focus: 50 };
export function groundReadout() { return lookState; }

function FirstPerson({ g, start }) {
  const { camera, gl } = useThree();
  const st = useRef({ ...start, vy: null, keys: new Set() });
  useEffect(() => { try { if (localStorage.getItem('tow.debug')) window.__towRig = st.current; } catch { /* storage blocked */ } }, []);
  if (import.meta.env.DEV) window.__fp = st;
  useEffect(() => {
    const el = gl.domElement;
    const s = st.current;
    const pts = new Map();
    let pinch = null;
    const down = (e) => {
      // A mouse has one pointer: drop any entry whose release the browser never delivered
      // (let go over a panel, right-click menu), or a stale entry would turn dragging into a pinch.
      if (e.pointerType === 'mouse') pts.clear();
      el.setPointerCapture?.(e.pointerId);
      pts.set(e.pointerId, [e.clientX, e.clientY]);
    };
    const move = (e) => {
      if (!pts.has(e.pointerId)) return;
      if (e.pointerType === 'mouse' && e.buttons === 0) { pts.delete(e.pointerId); return; }
      const [px, py] = pts.get(e.pointerId);
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 1) {
        const k = (camera.fov / 60) * 0.0042;
        s.yaw += (e.clientX - px) * k;
        s.pitch = THREE.MathUtils.clamp(s.pitch + (e.clientY - py) * k, -1.25, 1.2);
      } else if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        const dist = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (pinch) s.eye = THREE.MathUtils.clamp(s.eye * Math.pow(pinch / dist, 1.6), 1.7, 900);
        pinch = dist;
      }
    };
    const up = (e) => { pts.delete(e.pointerId); if (pts.size < 2) pinch = null; };
    const noMenu = (e) => e.preventDefault();
    const wheel = (e) => { e.preventDefault(); s.eye = THREE.MathUtils.clamp(s.eye * Math.exp(e.deltaY * 0.0012), 1.7, 900); };
    const kd = (e) => { if (e.target?.tagName === 'INPUT') return; s.keys.add(e.code); };
    const ku = (e) => s.keys.delete(e.code);
    const blur = () => s.keys.clear();
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('lostpointercapture', up);
    el.addEventListener('contextmenu', noMenu);
    el.addEventListener('wheel', wheel, { passive: false });
    window.addEventListener('keydown', kd);
    window.addEventListener('keyup', ku);
    window.addEventListener('blur', blur);
    return () => {
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      el.removeEventListener('lostpointercapture', up);
      el.removeEventListener('contextmenu', noMenu);
      el.removeEventListener('wheel', wheel);
      window.removeEventListener('keydown', kd);
      window.removeEventListener('keyup', ku);
      window.removeEventListener('blur', blur);
    };
  }, [gl, camera]);

  const dir = useMemo(() => new THREE.Vector3(), []);
  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const s = st.current;
    const k = s.keys;
    const fwd = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0);
    const side = (k.has('KeyD') ? 1 : 0) - (k.has('KeyA') ? 1 : 0);
    const turn = (k.has('ArrowLeft') ? 1 : 0) - (k.has('ArrowRight') ? 1 : 0);
    const rise = (k.has('KeyE') || k.has('PageUp') ? 1 : 0) - (k.has('KeyQ') || k.has('PageDown') ? 1 : 0);
    s.yaw += turn * dt * 1.2;
    if (rise) s.eye = THREE.MathUtils.clamp(s.eye * Math.exp(rise * dt * 1.4), 1.7, 900);
    const speed = (k.has('ShiftLeft') || k.has('ShiftRight') ? 3.5 : 1) * (1.6 + s.eye * 0.9);
    const ox = s.x, oz = s.z, base = (x, z) => Math.max(g.floorAt?.(x, z) ?? g.height(x, z), 0);
    if (fwd || side) {
      const sx = Math.sin(s.yaw), cz = Math.cos(s.yaw);
      s.x += (-sx * fwd + cz * side) * speed * dt;
      s.z += (-cz * fwd - sx * side) * speed * dt;
      const r = Math.hypot(s.x, s.z), lim = g.hiHalf * 0.8;
      if (r > lim) { s.x *= lim / r; s.z *= lim / r; }
    }
    if (s.foot == null || s.px == null || Math.hypot(ox - s.px, oz - s.pz) > 0.01) s.foot = Math.max(base(ox, oz), deckHeight(g.decks, ox, oz)); // first frame, or set down elsewhere
    // A body with a width: walls, cloth, timber and men stop it, and it slides along them (solids.js).
    const fly = Math.max(0, s.eye - 1.8), feet = s.foot + fly, head = s.foot + s.eye;
    let near = Infinity;
    for (const q of [g.solids, g.trunks]) if (q) { [s.x, s.z] = q.move(ox, oz, s.x, s.z, head, feet); near = Math.min(near, q.near); }
    s.px = s.x; s.pz = s.z;
    // Seat the eye on the surface (or the sea, a wall-walk, a terrace) every frame: it can never go below ground.
    const low = base(s.x, s.z), deck = Math.max(deckHeight(g.decks, s.x, s.z), g.solids?.floor(s.x, s.z, feet) ?? -Infinity), ground = Math.max(low, deck);
    // Passing over a wall in the air keeps its height; coming down onto one lands on it.
    if (fly > 2 && Math.abs(ground - low - (s.lift || 0)) > 0.3) s.eye = Math.max(1.7, s.eye - (ground - low - (s.lift || 0)));
    s.lift = ground - low; s.foot = ground;
    const want = ground + s.eye;
    if (s.vy == null) s.vy = want;
    s.vy += (want - s.vy) * Math.min(1, dt * 6);
    camera.position.set(s.x, Math.max(s.vy, ground + 1.2), s.z);
    // Close to cloth or stone the picture must begin nearer, or one would see through it.
    const n = THREE.MathUtils.clamp(near * 0.45, 0.15, 0.5); if (Math.abs(n - camera.near) > 0.02) { camera.near = n; camera.updateProjectionMatrix(); }
    dir.set(-Math.sin(s.yaw) * Math.cos(s.pitch), Math.sin(s.pitch), -Math.cos(s.yaw) * Math.cos(s.pitch));
    camera.lookAt(camera.position.x + dir.x, camera.position.y + dir.y, camera.position.z + dir.z);
    // Autofocus: march the view ray over the terrain to find what is at the centre of the screen.
    let f = 4000;
    let t = 2;
    for (let i = 0; i < 90; i++) {
      const px = camera.position.x + dir.x * t, py = camera.position.y + dir.y * t, pz = camera.position.z + dir.z * t;
      if (py <= g.height(px, pz)) { f = t; break; }
      t *= 1.09;
      if (t > 6000) break;
    }
    lookState.focus += (f - lookState.focus) * Math.min(1, dt * 3);
    lookState.heading = ((-THREE.MathUtils.radToDeg(s.yaw) % 360) + 360) % 360;
    lookState.alt = Math.round(g.elevation(s.x, s.z));
    lookState.eye = s.eye;
    lookState.dist = Math.hypot(s.x, s.z);
  }, -3); // before everything that depends on where the eye is
  return null;
}

// ---------------------------------------------------------------- site marker: a star
const starVert = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec4 c = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    float d = -c.z;
    // Constant on-screen size with a floor in world size, so it reads near and far.
    float s = max(6.0, d * 0.045);
    c.xy += position.xy * s;
    gl_Position = projectionMatrix * c;
  }
`;
const starFrag = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    float a = atan(p.y, p.x);
    float spikes = pow(abs(cos(a * 2.0)), 40.0) * (1.0 - smoothstep(0.0, 1.0, r)) * 1.1;
    float spikes2 = pow(abs(cos(a * 2.0 + 0.785)), 60.0) * (1.0 - smoothstep(0.0, 0.6, r)) * 0.5;
    float core = exp(-r * r * 60.0) * 2.2 + exp(-r * r * 9.0) * 0.6;
    float pulse = 0.85 + 0.15 * sin(uTime * 2.2);
    float v = (core + spikes + spikes2) * pulse;
    vec3 col = mix(vec3(1.0, 0.78, 0.35), vec3(1.0, 0.97, 0.88), clamp(core * 0.5, 0.0, 1.0));
    gl_FragColor = vec4(col * v * 1.6, clamp(v, 0.0, 1.0));
    #include <colorspace_fragment>
  }
`;
function SiteStar({ y, name, time }) {
  const mat = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: starVert, fragmentShader: starFrag, uniforms: { uTime: time },
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, toneMapped: false,
  }), [time]);
  useEffect(() => () => mat.dispose(), [mat]);
  return (
    <group position={[0, y + 40, 0]}>
      <mesh material={mat} renderOrder={10} frustumCulled={false} raycast={noRaycast}>
        <planeGeometry args={[1, 1]} />
      </mesh>
      <Html position={[0, 0, 0]} center zIndexRange={[5, 0]} style={{ transform: 'translateY(34px)' }}>
        <div className="pointer-events-none select-none whitespace-nowrap rounded border border-gold/50 bg-obsidian/70 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-gold">★ {name} · recorded site</div>
      </Html>
    </group>
  );
}

// ---------------------------------------------------------------- scene
function Landscape({ g, battle, isMobile, tier, onReady, scope }) {
  const atmo = useMemo(() => atmosphereFor(battle, tier, isMobile), [battle, tier.terrain, isMobile]); // eslint-disable-line react-hooks/exhaustive-deps
  const time = useMemo(() => ({ value: 0 }), []);
  const { scene, gl, camera } = useThree();
  // What the eye sees this frame: everything else in the scene is filled from it, so nothing behind the observer is drawn.
  const view = useMemo(() => new View(), []);
  useFrame(({ camera }) => { view.set(camera, atmo.sun, tier.shadowMap > 0 ? shadowReach(tier, isMobile) * 1.42 : 0); }, -2);
  const seaRef = useRef();
  useFrame(({ camera }) => seaRef.current?.position.set(camera.position.x, 0, camera.position.z));
  const nearHalf = [380, 500, 600, 760][Math.max(0, tier.terrain)];
  const built = useMemo(() => {
    const aniso = Math.min(16, gl.capabilities.getMaxAnisotropy());
    const tIn = texture(g.inner, aniso), tOut = texture(g.outer, aniso);
    const nIn = bakeNormals(g, g.hiHalf, tier.terrain >= 3 ? 2048 : tier.terrain >= 1 ? 1024 : 512);
    const nOut = bakeNormals(g, g.hoHalf, isMobile ? 256 : 512);
    const mats = terrainMaterials({ g, tIn, tOut, nIn, nOut, atmo, time, nearHalf });
    const inner = innerGeometry(g, [200, 280, 360, 480][Math.max(0, tier.terrain)]);
    const outer = outerGeometry(g, isMobile ? 110 : 180);
    const hasSea = g.meta.hmin < 0.5 || [[0.9, 0], [-0.9, 0], [0, 0.9], [0, -0.9]].some(([a, b]) => g.elevation(g.hoHalf * a, g.hoHalf * b) < 1);
    const sea = seaGeometry(g.hoHalf, !isMobile && tier.terrain >= 1);
    return { tIn, tOut, nIn, nOut, mats, inner, outer, sea, hasSea };
  }, [g, atmo, isMobile, time, gl, nearHalf, tier.terrain]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => {
    const { mats, ...rest } = built;
    Object.values(rest).forEach((v) => v?.dispose?.());
    mats.coarse.dispose(); mats.near.dispose(); mats.sea.dispose();
  }, [built]);
  // Photo-scanned ground materials at the chosen texture quality.
  useEffect(() => {
    let alive = true;
    const aniso = Math.min(tier.anisotropy, gl.capabilities.getMaxAnisotropy());
    loadPbrSet('ground', Math.min(1024, tier.textureSize), aniso, scope).then((set) => {
      if (!alive) return;
      applyPbr(built.mats, set, tier);
      if (import.meta.env.DEV) window.__groundPbr = { set, mats: built.mats };
      releasePbrExcept('ground', Math.min(1024, tier.textureSize), aniso, scope);
    }).catch((e) => console.warn('ground materials', e));
    return () => { alive = false; };
  }, [built, tier, gl]);
  // Water, reflection and shore settings.
  useEffect(() => { applyWater(built.mats, tier); }, [built, tier]);
  useEffect(() => {
    scene.fog = new THREE.FogExp2(atmo.haze, atmo.density);
    scene.background = new THREE.Color(atmo.haze);
    return () => { scene.fog = null; };
  }, [scene, atmo]);
  useFrame((state) => { time.value = state.clock.elapsedTime; });

  // An open battlefield: the two armies drawn up at life size (fieldArmy.js). Siege sites have their own scenery.
  const field = useMemo(() => {
    if (siegeFor(battle)) return null;
    try { return (battle.type === 'naval' ? buildFleet : buildField)(g, battle, { replay: REPLAYS[battle.id], isMobile, tier, time, classify, atmo, rand: rng(battle.id.length * 7919 + battle.year * 31) }); } catch (e) { console.warn('field', e); return null; }
  }, [g, battle, isMobile, time, tier.terrain, tier.effects, atmo]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => field?.dispose(), [field]);
  // Siege sites: walls, town, camp and armies at real scale.
  const siege = useMemo(() => {
    const aniso = Math.min(tier.anisotropy, gl.capabilities.getMaxAnisotropy());
    markGroundPending('scenery');
    // Wall and earth scans at 1K at most: they are seen from metres away at the closest, and the 2K arrays
    // would add about 200 MB of video memory on top of the terrain's.
    let s = null; g.occ = view.occ = new Occluders((x, z) => g.height(x, z), g.hoHalf);
    try { s = buildSiege(g, battle, { isMobile, time, textureSize: Math.min(1024, tier.textureSize), aniso, scope, sun: atmo.sun, sunI: atmo.sunIntensity }); } catch (e) { console.warn('siege scenery', e); }
    // Hidden until its shaders are compiled off the main path (see below).
    if (s) {
      s.group.visible = false;
    } else if (!field) { g.solids = null; g.floorAt = null; g.bare = null; g.cuts = null; g.camp = null; }
    return s;
  }, [g, battle, isMobile, time, tier.textureSize, tier.anisotropy, gl, atmo]);
  // Start where the dossier puts the observer, pulled in to stay over the detailed ground; on a field, at the end of the line.
  const start = useMemo(() => {
    if (field) return field.start;
    if (siege?.seat) return siege.seat;
    const cam = battle.pov?.camera || { lon: battle.lon, lat: battle.lat, heightMeters: 3, headingDeg: 0, pitchDeg: 0 };
    let x = (cam.lon - g.meta.lon) * 111320 * Math.cos(THREE.MathUtils.degToRad(g.meta.lat));
    let z = -(cam.lat - g.meta.lat) * 110574;
    const r = Math.hypot(x, z), lim = 6000;
    if (r > lim) { x *= lim / r; z *= lim / r; }
    return { x, z, eye: Math.max(1.7, cam.heightMeters || 2), yaw: -THREE.MathUtils.degToRad(cam.headingDeg || 0), pitch: THREE.MathUtils.degToRad(cam.pitchDeg || 0) };
  }, [battle, g, field, siege]);
  if (atmo.sky.box) atmo.sky.box.at = [start.x, start.z];
  useEffect(() => { Object.assign(AIR.haze, { x: g.height(start.x, start.z), y: 1 / atmo.foot, z: atmo.low, w: 1 }); AIR.shafts = atmo.overcast || atmo.night ? 0 : 0.55; AIR.exposure = atmo.night ? 0.62 : atmo.rain ? 1.5 : atmo.overcast ? 1.42 : atmo.snow ? 0.9 : 1 - 0.14 * Math.min(1, atmo.bare || 0); }, [g, start, atmo]);
  const origin = useMemo(() => [start.x, start.z], [start]);

  // Shown once the land and sky have been drawn whole: their shaders are built in the background first.
  useEffect(() => {
    const t0 = performance.now(); let id = 0; renderStats.warm = false;
    const look = () => { if (renderStats.warm || performance.now() - t0 > 25000) onReady(); else id = setTimeout(look, 60); };
    id = setTimeout(look, 60); return () => clearTimeout(id);
  }, [onReady]);
  const siteY = Math.max(g.height(0, 0), 0);
  useMemo(() => {
    if (siege) { built.mats.u.uTown.value = siege.town.mask; built.mats.u.uTownBox.value.copy(siege.town.box); }
    setCuts(built.mats, siege && g.cuts);
    try { if (localStorage.getItem('tow.debug')) window.__towSolids = g; } catch { /* storage blocked */ }
    const trod = field?.trod || siege?.trod; built.mats.u.uTrodT.value = trod?.tex || null; if (trod) built.mats.u.uTrodBox.value.copy(trod.box); else built.mats.u.uTrodBox.value.set(0, 0, 0, 0);
    built.mats.u.uCamp.value.set(...((siege && g.camp) || [0, 0, 0, 0]));
    features(built.mats);
  }, [built, siege, field, g]);
  useEffect(() => () => siege?.dispose(), [siege]);
  // Object range: instances of houses, tents, walls and soldiers beyond it are not drawn.
  const objRange = useMemo(() => ({ value: 2500 }), []);
  objRange.value = 2500 * tier.objectRange;
  useFrame(() => { siege?.update?.(view, objRange.value, time.value); field?.update(view, objRange.value, time.value); view.mark(scene); });
  useMemo(() => { try { if (localStorage.getItem('tow.debug')) window.__towView = view; } catch { /* storage blocked */ } }, [view]);
  useEffect(() => {
    if (!siege) return;
    siege.group.traverse((o) => {
      if (!o.isInstancedMesh) return;
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of ms) {
        if (m.userData.objRange) continue;
        m.userData.objRange = true;
        const prev = m.onBeforeCompile;
        m.onBeforeCompile = (sh, r) => {
          prev?.call(m, sh, r);
          sh.uniforms.uObjRange = objRange;
          sh.vertexShader = sh.vertexShader
            .replace('#include <common>', '#include <common>\nuniform float uObjRange;')
            .replace('#include <project_vertex>', `#include <project_vertex>
              #ifdef USE_INSTANCING
                vec3 objC = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
                if (distance(objC.xz, cameraPosition.xz) > uObjRange) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
              #endif`);
        };
        m.customProgramCacheKey = () => `objRange|${m.uuid}`;
        m.needsUpdate = true;
      }
    });
  }, [siege, objRange]);
  // Compile the scenery's shaders in parallel (KHR_parallel_shader_compile) before it is drawn, instead of
  // dozens of programs compiling inside one frame: a long stall there can make the driver reset the GPU.
  useEffect(() => {
    if (!siege) return;
    let alive = true;
    markGroundPending('compiling');
    const grp = siege.group;
    grp.visible = true;
    let p;
    try { p = prewarm(gl, grp, camera, scene); } catch (e) { p = Promise.reject(e); }
    grp.visible = false;
    p.catch((e) => console.warn('siege shaders', e)).finally(() => {
      if (!alive) return;
      // Show it a frame later, so the first frame with it does not also carry texture uploads.
      requestAnimationFrame(() => {
        if (!alive) return;
        grp.visible = true; markGroundPending('showing');
        const show = async (o) => {
          o.visible = true;
          const q = prewarm(gl, o, camera, scene);
          o.visible = false;
          await q;
          if (alive) o.visible = true;
        };
        // The houses of the town, from the Blender kits.
        siege.addTown({ nearR: isMobile ? 45 : [80, 120, 170, 230][Math.max(0, Math.min(3, tier.terrain))], aniso: Math.min(tier.anisotropy, gl.capabilities.getMaxAnisotropy()) })
          .then((t) => t && show(t.group)).catch((e) => console.warn('town', e));
        // Then the men: their models are fetched, built and compiled the same way.
        loadFiguresFor(battle.year).then(async () => {
          if (!alive) return;
          markGroundPending('army');
          const army = await siege.addArmy();
          if (!alive) return;
          army.group.visible = false;
          army.update(view, objRange.value, time.value);
          await show(army.group);
        }).catch((e) => console.warn('army', e));
      });
    });
    return () => { alive = false; };
  }, [siege, gl, camera, scene, objRange]);
  // The armies of a field: their models are fetched, built and compiled before they are shown.
  useEffect(() => {
    if (!field) return undefined;
    let alive = true; field.group.visible = false;
    loadFiguresFor(battle.year).then(async () => {
      if (!alive) return;
      markGroundPending('army');
      if (!await field.addArmy() || !alive) return;
      field.group.visible = true; field.update(view, objRange.value, time.value);
      const q = prewarm(gl, field.group, camera, scene);
      field.group.visible = false; await q;
      if (alive) requestAnimationFrame(() => { if (alive) { field.group.visible = true; markGroundPending('showing'); } });
    }).catch((e) => console.warn('field army', e));
    try { if (localStorage.getItem('tow.debug')) window.__towField = field; } catch { /* storage blocked */ }
    return () => { alive = false; };
  }, [field, gl, camera, scene, objRange]); // eslint-disable-line react-hooks/exhaustive-deps
  if (import.meta.env.DEV) window.__siege = siege;
  const exclude = useMemo(() => {
    if (!siege) return field ? field.exclude : null;
    const P = siege.poly, n = P.length;
    const xs = P.map((p) => p[0]), zs = P.map((p) => p[1]);
    const bb = [Math.min(...xs) - 60, Math.max(...xs) + 60, Math.min(...zs) - 60, Math.max(...zs) + 60];
    return (x, z) => {
      // Nothing grows in tents, walls, trenches or lanes, nor close under the walls.
      if (siege.solids.taken(x, z, 3.5) || g.floorAt(x, z) !== null || g.bare(x, z) > 0.2) return true;
      if (x < bb[0] || x > bb[1] || z < bb[2] || z > bb[3]) return false;
      let c = false;
      for (let i = 0, j = n - 1; i < n; j = i++) {
        const [xi, zi] = P[i], [xj, zj] = P[j];
        if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
      }
      return c;
    };
  }, [siege, field]);
  return (
    <>
      <Sky atmo={atmo} time={time} />
      {/* Skylight, and light thrown back by the sunlit ground: about a fifth of the sun's on a wall in shade. */}
      <Sun atmo={atmo} tier={tier} isMobile={isMobile} />
      {built.inner.map((q) => <mesh key={q.uuid} geometry={q} material={built.mats.coarse} raycast={noRaycast} receiveShadow />)}
      {built.outer.map((q) => <mesh key={q.uuid} geometry={q} material={built.mats.coarse} raycast={noRaycast} />)}
      <NearPatch g={g} mats={built.mats} isMobile={isMobile} tier={tier} />
      {built.hasSea && <mesh ref={seaRef} geometry={built.sea} material={built.mats.sea} raycast={noRaycast} frustumCulled={false} receiveShadow />}
      <Forest g={g} origin={origin} isMobile={isMobile} time={time} atmo={atmo} tier={tier} exclude={exclude} extra={siege?.town.trees} view={view} />
      {siege && <primitive object={siege.group} />}
      {field && <primitive object={field.group} />}
      {tier.grassRange > 0 && <Meadow g={g} mats={built.mats} isMobile={isMobile} time={time} atmo={atmo} tier={tier} view={view} />}
      <SiteStar y={siteY} name={battle.name} time={time} />
      <FirstPerson g={g} start={start} />
    </>
  );
}

const GROUND_VIEW = { exposure: 1.35, aoRadius: 2.2, aoThickness: 3, aoIntensity: 0.85, bloomScale: 0.55, bloomThreshold: 0.95, toneMapping: THREE.NeutralToneMapping, focus: () => lookState.focus };

export default function GroundWorld() {
  const viewMode = useStore((s) => s.viewMode);
  const selectedId = useStore((s) => s.selectedId);
  const battle = viewMode === 'ground' && selectedId ? getBattle(selectedId) : null;
  if (!battle?.pov) return null;
  return <GroundWorldInner key={battle.id} battle={battle} />;
}

let groundCanvasSeq = 0;
function GroundWorldInner({ battle }) {
  const isMobile = useStore((s) => s.isMobile);
  const setGroundActive = useStore((s) => s.setGroundActive);
  const [g, setG] = useState(null);
  const [err, setErr] = useState(null);
  const [ready, setReady] = useState(false);
  const [flown, setFlown] = useState(false);
  const gfx = useStore((s) => s.gfx);
  const full = useMemo(() => gfxNumbers(gfx), [gfx]);
  // Safe start: the view opens light and switches the heavy features on one at a time (see the ramp below);
  // a feature that once crashed the graphics card on this device stays off.
  const [step, setStep] = useState(0);
  const off = useMemo(() => groundOff(), [gfx]); // eslint-disable-line react-hooks/exhaustive-deps
  const tier = useMemo(() => {
    const on = (f) => step > GROUND_RAMP.indexOf(f) && !off.includes(f);
    return {
      ...full,
      shadowMap: on('shadows') ? full.shadowMap : Math.min(full.shadowMap, 1024),
      ssao: on('ao') ? full.ssao : -1,
      renderScale: on('resolution') ? full.renderScale : Math.min(full.renderScale, 0.67),
    };
  }, [full, step, off]);
  useEffect(() => {
    let alive = true;
    loadGround(battle.id).then((d) => alive && setG(d)).catch((e) => alive && setErr(String(e.message || e)));
    const t = setTimeout(() => alive && setFlown(true), 2300);
    return () => { alive = false; clearTimeout(t); };
  }, [battle.id]);
  // One GPU context at a time: once the flight is over and the data is in, the map's canvas is taken
  // down (its memory freed), and the ground canvas is only created a moment later.
  const [mapGone, setMapGone] = useState(false);
  useEffect(() => {
    if (!flown || !g) return;
    useStore.getState().setMapReleased(true);
    const t = setTimeout(() => setMapGone(true), 450);
    return () => clearTimeout(t);
  }, [flown, g]);
  useEffect(() => () => useStore.getState().setMapReleased(false), []);
  const visible = ready && flown;
  useEffect(() => {
    let t;
    if (visible) t = setTimeout(() => setGroundActive(true), 700);
    return () => { clearTimeout(t); setGroundActive(false); };
  }, [visible, setGroundActive]);
  const onReady = useCallback(() => setReady(true), []);
  // This canvas's textures cannot be reused by the next ground view's canvas: free them on close.
  const [scope] = useState(() => `ground${++groundCanvasSeq}`);
  useEffect(() => () => { releasePbrScope(scope); dropPbrGates(scope); }, [scope]);
  // Crash memory: a marker that survives only if the tab or graphics driver dies before the view is on screen.
  // The marker stays until the view has run for 20 s, so a crash soon after it appears is caught too.
  useEffect(() => { markGroundPending('opening', { battle: battle.name, gpu: gpuCached() }); return () => clearGroundPending(); }, [battle.name]);
  useEffect(() => { if (g) markGroundPending('landscape'); }, [g]);
  // The ramp: one heavy feature every ~1.5 s, only while frames are coming quickly. Each step is written
  // down first, so if the graphics card fails during it, that one feature is switched off (gfx.js).
  useEffect(() => {
    if (!visible) return;
    let alive = true, timer = 0, raf = 0, last = performance.now();
    const dts = [];
    const tick = (now) => { dts.push(now - last); last = now; if (dts.length > 30) dts.shift(); raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    const slow = () => dts.length >= 10 && dts.reduce((a, b) => a + b, 0) / dts.length > 80;
    const run = (i, waited = 0) => {
      if (!alive) return;
      if (i >= GROUND_RAMP.length) { timer = setTimeout(() => clearGroundPending(), 15000); return; }
      if (slow() && waited < 8) { timer = setTimeout(() => run(i, waited + 1), 1500); return; }
      const f = GROUND_RAMP[i];
      if (!off.includes(f)) {
        markGroundPending(f);
        if (f === 'groundTextures') openPbrGate(scope, 'ground');
        if (f === 'wallTextures') { openPbrGate(scope, 'wall'); openPbrGate(scope, 'theo'); }
      }
      setStep(i + 1);
      timer = setTimeout(() => run(i + 1), off.includes(f) ? 0 : 1500);
    };
    timer = setTimeout(() => run(0), 1500);
    return () => { alive = false; clearTimeout(timer); cancelAnimationFrame(raf); };
  }, [visible, scope]); // eslint-disable-line react-hooks/exhaustive-deps
  // If the graphics card resets while this view is open, go back to the map rather than freeze.
  const onCreated = useCallback(({ gl, scene }) => {
    gl.toneMapping = THREE.NoToneMapping;
    // Opt-in diagnostics (localStorage 'tow.debug'): lets a test read the scene and renderer counters.
    try { if (localStorage.getItem('tow.debug')) window.__towGround = { gl, scene }; } catch { /* storage blocked */ }
    const el = gl.domElement;
    el.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      setTimeout(() => {
        if (!el.isConnected) return; // closing the view releases the context on purpose
        // Make the next ground view safer straight away (switch off the feature being turned on, or lower
        // the settings one step), and say what happened.
        useStore.getState().recoverGroundCrash();
        exitGroundView();
      }, 0);
    }, false);
  }, []);
  const dpr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2);

  return (
    <motion.div
      className="absolute inset-0 z-[5] select-none"
      initial={{ opacity: 0 }}
      animate={{ opacity: visible || mapGone ? 1 : 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.7, ease: 'easeInOut' }}
      style={{ pointerEvents: visible ? 'auto' : 'none', touchAction: 'none', background: visible ? undefined : '#03060d' }}
    >
      {!visible && !err && mapGone && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="glass px-4 py-2 text-sm text-slate-300">Preparing the ground view…</div>
        </div>
      )}
      {g && mapGone && (
        <Canvas
          frameloop="never"
          style={{ opacity: visible ? 1 : 0, transition: 'opacity 0.7s ease-in-out' }}
          className="!absolute inset-0"
          dpr={dpr}
          shadows={{ type: THREE.PCFSoftShadowMap }}
          gl={{ antialias: false, powerPreference: gfx.gpu, stencil: false }}
          camera={{ fov: battle.pov.camera.fovDeg || 55, near: 0.5, far: 90000, position: [0, 100, 0] }}
          onCreated={onCreated}
        >
          <Suspense fallback={null}>
            <Landscape g={g} battle={battle} isMobile={isMobile} tier={tier} onReady={onReady} scope={scope} />
          </Suspense>
          <FrameLoop />
          <Pipeline mode="ground" view={GROUND_VIEW} numbers={tier} />
        </Canvas>
      )}
      {err && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="glass max-w-sm p-4 text-center text-sm text-slate-300">The landscape for this battle could not be loaded ({err}).</div>
        </div>
      )}
    </motion.div>
  );
}
