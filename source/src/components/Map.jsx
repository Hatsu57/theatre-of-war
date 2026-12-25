import { Suspense, useCallback } from 'react';
import * as THREE from 'three';
import { Canvas, useThree } from '@react-three/fiber';
import Pipeline from '../render/Pipeline.jsx';
import FrameLoop from '../render/FrameLoop.jsx';
import Terrain from './Terrain.jsx';
import Borders from './Borders.jsx';
import Stars from './Stars.jsx';
import CampaignArcs from './CampaignArcs.jsx';
import Frontlines from './Frontlines.jsx';
import CameraRig, { HOME } from './CameraRig.jsx';
import { ReplayBoard } from './TacticalReplay.jsx';
import { useStore } from '../store/useStore.js';
/** Per-view numbers for the render pipeline (world units differ: the map is ~60 units wide,
 *  a replay board ~2.2 units for 3-160 km). */
const MAP_VIEW = { aoRadius: 0.35, aoIntensity: 0.6, bloomScale: 1.1, bloomThreshold: 0.8, toneMapping: THREE.ACESFilmicToneMapping };
const REPLAY_VIEW = { aoRadius: 0.05, aoThickness: 0.06, aoIntensity: 0.9, bloomScale: 0.6, bloomThreshold: 1.05, exposure: 1.5, toneMapping: THREE.NeutralToneMapping };

function DevHook() {
  const st = useThree();
  if (import.meta.env.DEV) window.__r3f = st;
  return null;
}

// The replay board brings its own sun (diorama/battleLight.js); the relief is lit in its own shader.
function Lights({ isMobile, replay }) {
  if (replay) return null;
  return (
    <>
      <ambientLight intensity={0.55} color="#b9c4d8" />
      <hemisphereLight args={['#c9d6ff', '#1a120a', 0.45]} />
      <directionalLight position={[-18, 26, -12]} intensity={1.5} color="#ffe2b0" />
      {!isMobile && <directionalLight position={[20, 10, 18]} intensity={0.35} color="#7f9cc9" />}
      {!isMobile && <pointLight position={[0, 14, 6]} intensity={40} distance={60} color="#D4AF37" decay={2} />}
    </>
  );
}

export default function Map() {
  const isMobile = useStore((s) => s.isMobile);
  const canvasKey = useStore((s) => s.canvasKey);
  const setGlLost = useStore((s) => s.setGlLost);
  // Overlays sit on the real relief, so they wait until the elevation grid is decoded.
  const mapData = useStore((s) => s.mapData);
  const groundActive = useStore((s) => s.groundActive);
  const viewMode = useStore((s) => s.viewMode);
  const gpu = useStore((s) => s.gfx.gpu);
  const mapReleased = useStore((s) => s.mapReleased);
  // The pipeline renders at 'Render resolution' x this; it supersamples or upscales from there.
  const native = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  // Phones: 1.75 device pixels per CSS pixel at most (the preset's render scale applies on top),
  // which keeps a full-screen relief shader within a mid-range phone's fill rate.
  const dpr = Math.min(native, isMobile ? 1.75 : 2);

  const onCreated = useCallback(({ gl }) => {
    gl.setClearColor('#03060d');
    const el = gl.domElement;
    // Unmounting releases the context on purpose (R3F calls forceContextLoss): only a canvas that is
    // still on the page has really lost its GPU context.
    const lost = (e) => { e.preventDefault(); setTimeout(() => { if (el.isConnected) setGlLost(true); }, 0); };
    const restored = () => useStore.getState().remountCanvas();
    el.addEventListener('webglcontextlost', lost, false);
    el.addEventListener('webglcontextrestored', restored, false);
  }, [setGlLost]);

  const onPointerMissed = useCallback(() => {
    useStore.getState().setHovered(null);
  }, []);

  if (mapReleased) return <div className="absolute inset-0 bg-[#03060d]" />;
  return (
    <Canvas
      key={`${canvasKey}-${gpu}`}
      frameloop="never"
      shadows
      className="!absolute inset-0"
      dpr={dpr}
      gl={{ antialias: false, powerPreference: gpu, alpha: false, preserveDrawingBuffer: false, stencil: false }}
      camera={{ position: HOME.position.toArray(), fov: HOME.fov, near: 0.05, far: 400 }}
      onCreated={onCreated}
      onPointerMissed={onPointerMissed}
    >
      <color attach="background" args={['#03060d']} />
      <fog attach="fog" args={['#03060d', 90, 260]} />
      <Lights isMobile={isMobile} replay={viewMode === 'replay'} />
      {import.meta.env.DEV && <DevHook />}
      <Suspense fallback={null}>
        <Terrain />
        {mapData && (
          <>
            <Borders />
            <Stars />
            <CampaignArcs />
            <Frontlines />
            <ReplayBoard />
          </>
        )}
      </Suspense>
      <FrameLoop paused={groundActive} />
      <CameraRig />
      <Pipeline mode={viewMode === 'replay' ? 'replay' : 'map'} view={viewMode === 'replay' ? REPLAY_VIEW : MAP_VIEW} />
    </Canvas>
  );
}
