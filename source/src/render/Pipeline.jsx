import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useStore } from '../store/useStore.js';
import { gfxNumbers } from './gfx.js';
import { RenderPipeline } from './RenderPipeline.js';
import { loadSkyEnvironment } from './sky.js';

const TEX_KEYS = ['map', 'normalMap', 'roughnessMap', 'aoMap', 'metalnessMap', 'bumpMap', 'displacementMap', 'emissiveMap', 'alphaMap'];

/**
 * Applies the scene-wide settings: shadow-map size and softness on every shadow-casting light,
 * anisotropic filtering on every texture, and shadows from small objects (meshes tagged
 * userData.small).
 */
function applySceneSettings(gl, scene, n) {
  const maxAniso = gl.capabilities.getMaxAnisotropy();
  const aniso = Math.min(n.anisotropy, maxAniso);
  gl.shadowMap.enabled = n.shadowMap > 0;
  gl.shadowMap.type = n.shadowSoft >= 2 ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
  scene.traverse((o) => {
    if ((o.isDirectionalLight || o.isSpotLight) && !o.userData.managed) {
      if (o.userData.castsShadow === undefined) o.userData.castsShadow = o.castShadow;
      o.castShadow = o.userData.castsShadow && n.shadowMap > 0;
      if (o.castShadow && o.shadow.mapSize.x !== n.shadowMap * (o.userData.shadowScale || 1)) {
        const s = Math.min(n.shadowMap * (o.userData.shadowScale || 1), gl.capabilities.maxTextureSize);
        o.shadow.mapSize.set(s, s);
        o.shadow.map?.dispose(); o.shadow.map = null;
        o.shadow.radius = [1, 1, 2, 3, 4][n.shadowSoft];
        o.shadow.blurSamples = [4, 8, 12, 16, 24][n.shadowSoft];
      }
    }
    if (o.isMesh || o.isInstancedMesh) {
      if (o.userData.small) o.castShadow = n.smallShadows && n.shadowMap > 0;
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of ms) {
        if (!m) continue;
        for (const k of TEX_KEYS) {
          const t = m[k];
          if (t && t.isTexture && !t.isDataTexture && t.anisotropy !== aniso && t.userData.aniso !== false) { t.anisotropy = aniso; t.needsUpdate = true; }
        }
      }
    }
  });
}

/**
 * Takes over rendering for its canvas. `mode` is 'map', 'replay' or 'ground'; `view` carries
 * per-view numbers (ambient-occlusion radius in world units, bloom scale, tone mapping, focus).
 */
export default function Pipeline({ mode, view = {}, numbers = null }) {
  const { gl, scene, camera } = useThree();
  const gfx = useStore((s) => s.gfx);
  const own = useMemo(() => gfxNumbers(gfx), [gfx]);
  const n = numbers || own;
  const pipe = useMemo(() => new RenderPipeline(gl), [gl]);
  useEffect(() => () => pipe.dispose(), [pipe]);
  const viewKey = JSON.stringify({ ...view, focus: undefined });
  useEffect(() => {
    pipe.configure({ ...n, aa: gfx.aa, upscaler: gfx.upscaler, sharpen: gfx.sharpen, mode, ...view });
  }, [pipe, n, gfx.aa, gfx.upscaler, gfx.sharpen, mode, viewKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // Global illumination: sky light from a real HDR sky capture on the standard materials
  // (soldiers, buildings, ships), stronger at higher settings. The map's own shaders do not use it.
  useEffect(() => {
    if (mode === 'map' || n.gi < 0) { scene.environment = null; return undefined; }
    let live = true;
    loadSkyEnvironment(gl).then((env) => {
      if (!live) return;
      scene.environment = scene.userData.skyEnv || env; // the ground view brings its own sky (render/clouds.js)
      scene.environmentIntensity = scene.userData.skyEnv ? [0.45, 0.52, 0.6, 0.65][n.gi] : [0.12, 0.18, 0.25, 0.3][n.gi] * (mode === 'ground' ? 0.7 : 1);
    }).catch((e) => console.warn('sky environment', e));
    return () => { live = false; scene.environment = null; };
  }, [gl, scene, mode, n.gi]);

  // Scene settings: now, and again every couple of seconds for objects added later.
  const tick = useRef(0);
  useEffect(() => { applySceneSettings(gl, scene, n); }, [gl, scene, n]);
  useFrame((_, dt) => {
    if ((tick.current += dt) > 2) { tick.current = 0; applySceneSettings(gl, scene, n); }
    if (import.meta.env.DEV && window.__pipeBypass) gl.render(scene, camera); else pipe.render(scene, camera, dt);
  }, 1);
  if (import.meta.env.DEV) window.__pipe = pipe;
  return null;
}
