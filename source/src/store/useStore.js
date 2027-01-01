import { create } from 'zustand';
import { YEAR_MIN, YEAR_MAX } from '../data/eras.js';
import { loadGfx, saveGfx, PRESETS, recoverFromGroundCrash, lastGroundCrash, setGroundOff, RAMP_NAMES } from '../render/gfx.js';

const MOBILE0 = typeof window !== 'undefined' && window.matchMedia?.('(max-width: 767px), (pointer: coarse) and (max-width: 1024px)').matches;

export const DEFAULT_FILTERS = {
  query: '',
  war: '',
  era: '',
  types: [],
  belligerent: '',
  decisiveOnly: false,
  minTroops: 0,
  catalog: true, // include the Wikidata catalogue alongside the full dossiers
};

// Set while the store is created when the last ground view crashed (see recoverFromGroundCrash).
let crashRecovered = false;
const STAGES = { opening: 'opening the view', landscape: 'building the landscape', scenery: 'building the city and camp', compiling: 'preparing the shaders', showing: 'drawing the first frames', running: 'running' };
function crashNotice() {
  const c = lastGroundCrash() || {};
  if (RAMP_NAMES[c.stage]) {
    const where = [c.battle, c.gpu && `on ${c.gpu}`].filter(Boolean).join(' ');
    return `The graphics card stopped while the ground view was turning on ${RAMP_NAMES[c.stage]}${where ? ` (${where})` : ''}. Ground views now open without it, so you can go straight back in. Pressing Apply in Graphics settings tries it again.`;
  }
  const where = [c.battle, STAGES[c.stage] && `while ${STAGES[c.stage]}`, c.gpu && `on ${c.gpu}`].filter(Boolean).join(' ');
  return `The ground view stopped${where ? ` (${where})` : ''}, so the heaviest graphics settings were lowered one step. You can go straight back in, or raise them again in Graphics settings.`;
}

export const useStore = create((set, get) => ({
  // Timeline
  year: 1066,
  playing: false,
  speed: 12, // years per second
  windowYears: 25, // the battles shown: ± years around the timeline (1–100), or 1000 = every battle
  setYear: (y) => set({ year: Math.min(YEAR_MAX, Math.max(YEAR_MIN, y)) }),
  setPlaying: (playing) => set({ playing }),
  togglePlaying: () => set((s) => ({ playing: !s.playing })),
  setSpeed: (speed) => set({ speed }),
  setWindowYears: (windowYears) => set({ windowYears }),

  // Selection
  selectedId: null,
  hovered: null, // { id, x, y }
  select: (id) => set({ selectedId: id, viewMode: id ? get().viewMode : 'map', replay: null }),
  setHovered: (hovered) => set({ hovered }),

  // Filters
  filters: { ...DEFAULT_FILTERS },
  setFilter: (key, value) => set((s) => ({ filters: { ...s.filters, [key]: value } })),
  resetFilters: () => set({ filters: { ...DEFAULT_FILTERS } }),
  filtersOpen: typeof window !== 'undefined' ? window.innerWidth >= 1024 : true,
  setFiltersOpen: (filtersOpen) => set({ filtersOpen }),

  // Layers
  showFactions: true,
  showFrontlines: true,
  showArcs: true,
  toggleLayer: (key) => set((s) => ({ [key]: !s[key] })),

  // Audio
  musicRegion: 'central', // region under the map view centre, for the music (audio/music.js regionAt)
  setMusicRegion: (musicRegion) => set({ musicRegion }),
  muted: true,
  volume: 0.7,
  setMuted: (muted) => set({ muted }),
  setVolume: (volume) => set({ volume }),
  musicVolume: 0.8,
  sfxVolume: 0.8,
  setMusicVolume: (musicVolume) => set({ musicVolume }),
  setSfxVolume: (sfxVolume) => set({ sfxVolume }),

  // Graphics settings (see render/gfx.js). 'graphics' is kept as the preset name for older code.
  graphics: 'custom',
  gfx: typeof window !== 'undefined' ? (() => {
    const g = loadGfx(MOBILE0);
    const safer = recoverFromGroundCrash(g);
    if (!safer) return g;
    saveGfx(safer);
    crashRecovered = true;
    return safer;
  })() : { ...PRESETS.medium },
  // A short message shown at the bottom of the screen; null when none.
  notice: crashRecovered ? crashNotice() : null,
  setNotice: (notice) => set({ notice }),
  gfxOpen: false,
  setGfxOpen: (gfxOpen) => set({ gfxOpen }),
  setGfx: (key, value) => set((s) => { const gfx = { ...s.gfx, [key]: value }; saveGfx(gfx); return { gfx }; }),
  applyGfxPreset: (id) => set(() => { const gfx = { ...PRESETS[id] }; saveGfx(gfx); return { gfx }; }),
  commitGfx: (next) => set(() => { const gfx = { ...next }; saveGfx(gfx); setGroundOff([]); return { gfx }; }),
  /** Right after the graphics card failed in a ground view: make the next one safer at once, no reload needed. */
  recoverGroundCrash: () => set((s) => {
    const safer = recoverFromGroundCrash(s.gfx);
    if (!safer) return {};
    saveGfx(safer);
    return { gfx: safer, notice: crashNotice() };
  }),
  mapStyle: 'atlas', // 'atlas' (dark, satellite fades in close up) or 'satellite'
  setGraphics: (graphics) => set({ graphics }),
  setMapStyle: (mapStyle) => set({ mapStyle }),
  // Title / pause menu
  menuOpen: false,
  setMenuOpen: (menuOpen) => set({ menuOpen }),
  soldiersOpen: null, // the soldiers' gallery: null, true (all of them) or one soldier's id
  setSoldiersOpen: (soldiersOpen) => set({ soldiersOpen }),
  // The title screen shows once per visit; 'exited' is the farewell screen after Exit.
  titleOpen: true,
  setTitleOpen: (titleOpen) => set({ titleOpen }),
  exited: false,
  setExited: (exited) => set({ exited }),
  creditsOpen: false,
  setCreditsOpen: (creditsOpen) => set({ creditsOpen }),

  // Views: 'map' | 'ground' | 'replay'
  viewMode: 'map',
  setViewMode: (viewMode) => set({ viewMode }),
  // True while the real-scale Ground View landscape covers the screen (the map canvas then sleeps).
  groundActive: false,
  setGroundActive: (groundActive) => set({ groundActive }),
  // True while a ground view holds the graphics card: the map's 3D canvas is taken down so only one
  // WebGL context (and one set of GPU memory) exists at a time, then rebuilt when the ground view closes.
  mapReleased: false,
  setMapReleased: (mapReleased) => set(mapReleased ? { mapReleased } : { mapReleased, terrainReady: false }),
  replay: null, // { battleId, phase, playing }
  startReplay: (battleId) => set({ replay: { battleId, phase: 0, playing: true }, viewMode: 'replay', playing: false, cinematic: true }),
  // The commentator of the replays (voice and subtitles).
  commentator: (() => { try { return localStorage.getItem('tow.commentator') !== '0'; } catch { return true; } })(),
  setCommentator: (commentator) => { try { localStorage.setItem('tow.commentator', commentator ? '1' : '0'); } catch { /* storage blocked */ } set({ commentator }); },
  voiceVolume: 1,
  setVoiceVolume: (voiceVolume) => set({ voiceVolume }),
  // Director camera for replays: follows the action until the user takes the controls.
  cinematic: true,
  setCinematic: (cinematic) => set({ cinematic }),
  setReplayPhase: (phase) => set((s) => (s.replay ? { replay: { ...s.replay, phase } } : {})),
  setReplayPlaying: (playing) => set((s) => (s.replay ? { replay: { ...s.replay, playing } } : {})),
  stopReplay: () => set({ replay: null, viewMode: 'map' }),

  // Camera requests are consumed by the CameraRig inside the canvas.
  cameraRequest: null,
  requestCamera: (req) => set({ cameraRequest: { ...req, nonce: Math.random() } }),

  // Environment
  isMobile: false,
  setIsMobile: (isMobile) => set({ isMobile }),
  dossierCollapsed: false,
  setDossierCollapsed: (dossierCollapsed) => set({ dossierCollapsed }),
  glLost: false,
  setGlLost: (glLost) => set({ glLost }),
  catalogReady: false,
  setCatalogReady: (catalogReady) => set({ catalogReady }),
  mapData: false,
  setMapData: (mapData) => set({ mapData }),
  mapProgress: 0, // 0..1 while the map data and relief load (title screen and loading pill)
  setMapProgress: (mapProgress) => set((s) => ({ mapProgress: Math.max(s.mapProgress, mapProgress) })),
  dataError: null,
  setDataError: (dataError) => set({ dataError }),
  terrainReady: false,
  setTerrainReady: (terrainReady) => set(terrainReady ? { terrainReady, mapProgress: 1 } : { terrainReady }),
  canvasKey: 0,
  remountCanvas: () => set((s) => ({ canvasKey: s.canvasKey + 1, glLost: false, terrainReady: false })),
}));

if (import.meta.env.DEV) window.__store = useStore;
