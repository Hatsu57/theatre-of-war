import { getBattle } from '../data/catalog.js';
import { useStore } from '../store/useStore.js';
import { audio } from '../audio/engine.js';

/** Select a battle: open its dossier, move the timeline to it and fly the camera there. */
export function focusBattle(id, { moveTimeline = true } = {}) {
  const b = getBattle(id);
  if (!b) return;
  const st = useStore.getState();
  const wasOpen = st.selectedId === id;
  st.select(id);
  st.setViewMode('map');
  st.setPlaying(false);
  st.setDossierCollapsed(false);
  st.setHovered(null);
  if (moveTimeline) st.setYear(b.startYear);
  st.requestCamera({ type: 'battle', lon: b.lon, lat: b.lat });
  if (!wasOpen) audio.chime();
}

export function closeBattle() {
  const st = useStore.getState();
  if (st.replay) st.stopReplay();
  st.select(null);
  st.setViewMode('map');
  st.requestCamera({ type: 'home' });
}

export function enterGroundView(id) {
  const b = getBattle(id);
  if (!b || !b.pov) return;
  const st = useStore.getState();
  if (st.replay) st.stopReplay();
  st.setViewMode('ground');
  st.setDossierCollapsed(true);
  st.requestCamera({ type: 'ground', pov: b.pov.camera });
  audio.parchment();
}

export function exitGroundView() {
  const st = useStore.getState();
  const b = getBattle(st.selectedId);
  st.setViewMode('map');
  st.setDossierCollapsed(false);
  if (b) st.requestCamera({ type: 'battle', lon: b.lon, lat: b.lat });
  else st.requestCamera({ type: 'home' });
}

export function startTacticalReplay(id) {
  const b = getBattle(id);
  if (!b) return;
  const st = useStore.getState();
  st.startReplay(id);
  st.setDossierCollapsed(true);
  st.requestCamera({ type: 'replay', lon: b.lon, lat: b.lat });
}

export function exitTacticalReplay() {
  const st = useStore.getState();
  const b = getBattle(st.replay?.battleId || st.selectedId);
  st.stopReplay();
  st.setDossierCollapsed(false);
  audio.tension(false);
  if (b) st.requestCamera({ type: 'battle', lon: b.lon, lat: b.lat });
}
