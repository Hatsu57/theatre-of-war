import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import gsap from 'gsap';
import { useStore } from '../store/useStore.js';
import { project, unproject, heightAt, heightAtWorld, MAP_W, MAP_H } from '../utils/geo.js';
import { regionAt } from '../audio/music.js';

const MAP_SKY = '#03060d'; // the atlas sea colour, so nothing beyond the map ever reads as empty
const GROUND_SKY = '#aab6c2'; // daylight haze, matched to the sky dome's horizon

export const HOME = { position: new THREE.Vector3(0, 46, 34), target: new THREE.Vector3(0, 0, 2), fov: 40 };

/** Farthest top-down distance at which the map still fills the whole screen. */
function maxMapDistance(aspect, fov = HOME.fov) {
  const t = Math.tan(THREE.MathUtils.degToRad(fov / 2));
  return Math.min(MAP_H / 2 / t, MAP_W / 2 / (t * aspect)) * 0.97;
}

function homeFor(size) {
  const aspect = size.width / Math.max(1, size.height);
  // The whole map, edge to edge, seen almost from above. Portrait screens centre on Europe.
  const [ex, ez] = project(12, 48);
  const target = aspect < 1 ? new THREE.Vector3(ex, 0, ez) : HOME.target.clone();
  const dist = maxMapDistance(aspect) * 0.98;
  const polar = THREE.MathUtils.degToRad(aspect < 1 ? 8 : 12);
  const position = target.clone().add(new THREE.Vector3(0, Math.cos(polar) * dist, Math.sin(polar) * dist));
  return { position, target, fov: HOME.fov };
}

function battleShot(lon, lat, isMobile, dist = 7) {
  const [x, z] = project(lon, lat);
  const y = heightAt(lon, lat);
  const target = new THREE.Vector3(x, y, z);
  // Keep the marker clear of the dossier: shift the look-at point so the marker sits
  // left of centre on desktop, and in the upper third on mobile (sheet at the bottom).
  if (isMobile) target.z += dist * 0.32;
  else target.x += dist * 0.2;
  const polar = THREE.MathUtils.degToRad(48);
  const position = target.clone().add(new THREE.Vector3(0, Math.cos(polar) * dist, Math.sin(polar) * dist));
  return { position, target, fov: 40 };
}

function groundShot(cam) {
  // Descend towards the observer's position on the map; the real-scale landscape then fades in.
  const [x, z] = project(cam.lon, cam.lat);
  const ground = heightAt(cam.lon, cam.lat);
  const h = THREE.MathUtils.degToRad(cam.headingDeg);
  const target = new THREE.Vector3(x + Math.sin(h) * 0.12, ground, z - Math.cos(h) * 0.12);
  const eye = new THREE.Vector3(x - Math.sin(h) * 0.18, ground + 0.16, z + Math.cos(h) * 0.18);
  return { position: eye, target, fov: 50 };
}

function replayShot(lon, lat, isMobile) {
  const [x, z] = project(lon, lat);
  const target = new THREE.Vector3(x, heightAt(lon, lat) + 0.1, z);
  const dist = isMobile ? 3.6 : 2.7;
  target.z += isMobile ? 0.35 : 0.3;
  const polar = THREE.MathUtils.degToRad(42);
  const position = target.clone().add(new THREE.Vector3(0, Math.cos(polar) * dist, Math.sin(polar) * dist));
  return { position, target, fov: 42 };
}

export default function CameraRig() {
  const { camera, size, scene } = useThree();
  const controls = useRef();
  if (import.meta.env.DEV) { window.__cam = camera; window.__ctlRef = controls; }
  const tween = useRef(null);
  const request = useStore((s) => s.cameraRequest);
  const viewMode = useStore((s) => s.viewMode);
  const isMobile = useStore((s) => s.isMobile);
  const terrainReady = useStore((s) => s.terrainReady);

  // Fly to a shot along an arc with GSAP.
  const flyTo = (shot, duration = 2.2) => {
    const c = controls.current;
    if (!c) return;
    tween.current?.kill();
    const p0 = camera.position.clone();
    const t0 = c.target.clone();
    const f0 = camera.fov;
    const lift = Math.min(9, p0.distanceTo(shot.position) * 0.25);
    const proxy = { t: 0 };
    c.enabled = false;
    tween.current = gsap.to(proxy, {
      t: 1,
      duration,
      ease: 'power3.inOut',
      onUpdate: () => {
        const k = proxy.t;
        camera.position.lerpVectors(p0, shot.position, k);
        camera.position.y += Math.sin(Math.PI * k) * lift;
        // Never pass through the relief on the way.
        const floor = heightAtWorld(camera.position.x, camera.position.z) + 0.04;
        if (camera.position.y < floor) camera.position.y = floor;
        c.target.lerpVectors(t0, shot.target, k);
        camera.fov = f0 + (shot.fov - f0) * k;
        camera.updateProjectionMatrix();
        c.update();
      },
      onComplete: () => { c.enabled = true; c.update(); },
    });
  };

  // Initial establishing shot once the terrain exists.
  useEffect(() => {
    if (!terrainReady || !controls.current) return;
    // Rebuilt after a ground view: start above the battle being returned to, not with the opening shot.
    const req = useStore.getState().cameraRequest;
    if (req && req.type === 'battle') { const shot = battleShot(req.lon, req.lat, isMobile, req.dist); camera.position.copy(shot.position).add(new THREE.Vector3(0, 6, 5)); controls.current.target.copy(shot.target); controls.current.update(); return; }
    const home = homeFor(size);
    camera.position.copy(home.position).add(new THREE.Vector3(0, 14, 12));
    controls.current.target.copy(home.target);
    controls.current.update();
    flyTo(home, 3.2);
  }, [terrainReady]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!request || !terrainReady) return;
    let shot;
    if (request.type === 'battle') shot = battleShot(request.lon, request.lat, isMobile, request.dist);
    else if (request.type === 'ground') shot = groundShot(request.pov);
    else if (request.type === 'replay') shot = replayShot(request.lon, request.lat, isMobile);
    else shot = homeFor(size);
    flyTo(shot, request.type === 'ground' ? 2.8 : 2.2);
  }, [request, terrainReady]); // eslint-disable-line react-hooks/exhaustive-deps

  // Per-mode orbit limits, clipping planes and fog.
  useEffect(() => {
    const c = controls.current;
    if (!c) return;
    if (viewMode === 'ground') {
      c.minDistance = 0.02; c.maxDistance = 1.5;
      c.maxPolarAngle = Math.PI * 0.6; c.minPolarAngle = 0.2;
      c.enablePan = false; c.rotateSpeed = 0.4;
      camera.near = 0.002;
      if (scene.fog) { scene.fog.near = 0.25; scene.fog.far = 4.5; scene.fog.color.set(GROUND_SKY); }
      if (scene.background?.isColor) scene.background.set(GROUND_SKY);
    } else if (viewMode === 'replay') {
      c.minDistance = 0.3; c.maxDistance = 7;
      c.maxPolarAngle = Math.PI * 0.46; c.minPolarAngle = 0;
      c.enablePan = true; c.rotateSpeed = 0.6;
      camera.near = 0.02;
      if (scene.fog) { scene.fog.near = 6; scene.fog.far = 22; scene.fog.color.set(MAP_SKY); }
      if (scene.background?.isColor) scene.background.set(MAP_SKY);
    } else {
      // Closer than this the 0.5 km/px imagery only smears: stop where it still reads as land.
      c.minDistance = 1.1; c.maxDistance = maxMapDistance(size.width / Math.max(1, size.height), camera.fov);
      c.maxPolarAngle = Math.PI * 0.44; c.minPolarAngle = 0;
      c.enablePan = true; c.rotateSpeed = 0.6;
      camera.near = 0.05;
      if (scene.fog) { scene.fog.near = 90; scene.fog.far = 260; scene.fog.color.set(MAP_SKY); }
      if (scene.background?.isColor) scene.background.set(MAP_SKY);
    }
    camera.updateProjectionMatrix();
  }, [viewMode, camera, scene, size]);

  useEffect(() => () => tween.current?.kill(), []);

  // Map mode: the view always stays inside the map. Zooming out stops when the map fills the
  // screen, the allowed tilt shrinks as you pull back, and panning stops at the map's edges.
  const ray = useRef({}).current;
  useFrame(() => {
    const c = controls.current;
    if (!c || !c.enabled) return;
    const mode = useStore.getState().viewMode;
    const t = c.target;
    if (mode === 'map') {
      // The music follows the region in view (checked a few times a second).
      if ((ray.tick = (ray.tick || 0) + 1) % 20 === 0) {
        const ll = unproject(t.x, t.z);
        const lon = Array.isArray(ll) ? ll[0] : ll.lon, lat = Array.isArray(ll) ? ll[1] : ll.lat;
        if (Number.isFinite(lon) && Number.isFinite(lat)) {
          // With most of the map in view the point under its centre means nothing (it is in the Balkans): play the
          // music of Europe at large, and the region's own once you come closer.
          const wide = camera.position.distanceTo(t) > maxMapDistance(size.width / Math.max(1, size.height), camera.fov) * 0.6;
          const r = wide ? 'central' : regionAt(lon, lat);
          if (useStore.getState().musicRegion !== r) useStore.getState().setMusicRegion(r);
        }
      }
      const aspect = size.width / Math.max(1, size.height);
      const dMax = maxMapDistance(aspect, camera.fov);
      c.maxDistance = dMax;
      const dist = camera.position.distanceTo(t);
      c.maxPolarAngle = THREE.MathUtils.lerp(Math.PI * 0.44, Math.PI * 0.07, THREE.MathUtils.smoothstep(dist, 6, dMax * 0.95));
      // Keep the look-at point inside the map, inset by the half-size of the view on the ground.
      // (The old version cast rays through the screen corners; once tilted those rays met the
      // horizon hundreds of units away and the correction threw the camera to the map's southern
      // edge, into the Libyan desert. Distance and field of view give a stable extent instead.)
      const halfH = dist * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const halfW = halfH * aspect;
      const limX = Math.max(0, MAP_W / 2 - halfW), limZ = Math.max(0, MAP_H / 2 - halfH);
      const cx = THREE.MathUtils.clamp(t.x, -limX, limX), cz = THREE.MathUtils.clamp(t.z, -limZ, limZ);
      if (cx !== t.x || cz !== t.z) {
        const dx = cx - t.x, dz = cz - t.z;
        t.x = cx; t.z = cz; camera.position.x += dx; camera.position.z += dz;
      }
    } else {
      const cx = THREE.MathUtils.clamp(t.x, -MAP_W / 2, MAP_W / 2);
      const cz = THREE.MathUtils.clamp(t.z, -MAP_H / 2, MAP_H / 2);
      if (cx !== t.x || cz !== t.z) {
        const dx = cx - t.x, dz = cz - t.z;
        t.x = cx; t.z = cz;
        camera.position.x += dx; camera.position.z += dz;
      }
    }
    // Keep the eye above the relief (mountains included), whatever the controls ask for.
    const floor = heightAtWorld(camera.position.x, camera.position.z) + (mode === 'replay' ? 0.15 : 0.08);
    if (camera.position.y < floor) camera.position.y = floor;
  });

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      screenSpacePanning={false}
      zoomSpeed={0.9}
      zoomToCursor={viewMode === 'map'}
      panSpeed={0.9}
      touches={viewMode === 'ground' ? { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_ROTATE } : { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_ROTATE }}
      mouseButtons={viewMode === 'ground' ? { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE } : { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE }}
    />
  );
}
