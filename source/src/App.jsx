import { Component, useMemo } from 'react';
import { AnimatePresence } from 'framer-motion';
import Map from './components/Map.jsx';
import GroundWorld from './components/ground/GroundWorld.jsx';
import HUD from './components/HUD.jsx';
import Timeline from './components/Timeline.jsx';
import GraphicsPanel from './components/GraphicsPanel.jsx';
import Soldiers from './components/Soldiers.jsx';
import PerfOverlay from './components/PerfOverlay.jsx';
import Filters from './components/Filters.jsx';
import Dossier from './components/Dossier.jsx';
import Tooltip from './components/Tooltip.jsx';
import { ReplayHUD } from './components/TacticalReplay.jsx';
import { GroundViewBar, ContextLost, WebGLUnsupported, Credits, Icon, Notice } from './components/Overlays.jsx';
import { TitleScreen, PauseMenu, Farewell } from './components/Menu.jsx';
import { useStore } from './store/useStore.js';
import { useCatalogLoader } from './hooks/useFilteredBattles.js';
import { useResponsive, usePlayLoop, useKeyboard, useAudioSync } from './hooks/useAppEffects.js';

function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return Boolean(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch {
    return false;
  }
}

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  componentDidCatch(error, info) {
    console.error('[app] render error', error, info);
  }
  render() {
    if (this.state.error) {
      // A 3D context the browser refused to create: show the steps to get 3D back, not a raw error.
      if (/webgl|context/i.test(String(this.state.error.message || this.state.error))) return <WebGLUnsupported />;
      return (
        <div className="fixed inset-0 flex items-center justify-center bg-obsidian p-6 text-center">
          <div className="glass-solid max-w-md p-7">
            <div className="eyebrow">Theatre of War</div>
            <h2 className="panel-title mt-2">Something went wrong</h2>
            <p className="mt-3 break-words text-sm leading-relaxed text-slate-300">{String(this.state.error.message || this.state.error)}</p>
            <button className="btn-primary mt-5 w-full" onClick={() => window.location.reload()}><Icon name="restart" size={16} /> Reload</button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function BottomBar() {
  const viewMode = useStore((s) => s.viewMode);
  const isMobile = useStore((s) => s.isMobile);
  const selectedId = useStore((s) => s.selectedId);
  // On phones the dossier sheet takes the bottom of the screen while a battle is open.
  const showTimeline = viewMode === 'map' && !(isMobile && selectedId);
  // On desktop the timeline stops short of the open dossier instead of running under it.
  const right = selectedId ? 'calc(var(--gap) * 2 + var(--safe-r) + var(--dossier-w))' : 'calc(var(--gap) + var(--safe-r))';
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 transition-[padding] duration-300" style={isMobile ? undefined : { padding: `0 ${right} calc(var(--gap) + var(--safe-b)) calc(var(--gap) + var(--safe-l))` }}>
      <AnimatePresence>{showTimeline && <Timeline key="timeline" />}</AnimatePresence>
    </div>
  );
}

export default function App() {
  useResponsive();
  usePlayLoop();
  useKeyboard();
  useAudioSync();
  useCatalogLoader();
  const webgl = useMemo(hasWebGL, []);
  const viewMode = useStore((s) => s.viewMode);
  const exited = useStore((s) => s.exited);

  if (!webgl) return <WebGLUnsupported />;
  // After "Exit the website" nothing is rendered, so the GPU and audio are released.
  if (exited) return <Farewell />;
  return (
    <ErrorBoundary>
      <main className="relative h-full w-full overflow-hidden bg-obsidian font-sans text-slate-200">
        <div className="absolute inset-0">
          <Map />
        </div>
        <AnimatePresence>
          <GroundWorld />
        </AnimatePresence>
        {viewMode !== 'replay' && <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_55%,rgba(5,7,12,0.7)_100%)]" />}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-[rgba(5,7,12,0.55)] to-transparent" />
        <HUD />
        {viewMode === 'map' && <Filters />}
        <Dossier />
        <BottomBar />
        <AnimatePresence>{viewMode === 'replay' && <ReplayHUD key="replay" />}</AnimatePresence>
        <GroundViewBar />
        <Notice />
        <Credits />
        <Tooltip />
        <ContextLost />
        <TitleScreen />
        <PauseMenu />
        <GraphicsPanel />
        <Soldiers />
        <PerfOverlay />
      </main>
    </ErrorBoundary>
  );
}
