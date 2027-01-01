import { useEffect } from 'react';
import { useStore } from '../store/useStore.js';
import { YEAR_MAX } from '../data/eras.js';
import { REPLAYS } from '../data/replays.js';
import { audio } from '../audio/engine.js';
import { getBattle } from '../data/catalog.js';
import { eraAt } from '../utils/timeline.js';
import { closeBattle, exitGroundView, exitTacticalReplay } from '../utils/actions.js';

/** Tracks the mobile / coarse-pointer layout. */
export function useResponsive() {
  const setIsMobile = useStore((s) => s.setIsMobile);
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px), (pointer: coarse) and (max-width: 1024px)');
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener ? mq.addEventListener('change', update) : mq.addListener(update);
    return () => (mq.removeEventListener ? mq.removeEventListener('change', update) : mq.removeListener(update));
  }, [setIsMobile]);
}

/** Advances the year while playing. */
export function usePlayLoop() {
  const playing = useStore((s) => s.playing);
  useEffect(() => {
    if (!playing) return undefined;
    let raf;
    let last = performance.now();
    let lastWhole = Math.floor(useStore.getState().year);
    const tick = (now) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const st = useStore.getState();
      const next = st.year + st.speed * dt;
      if (next >= YEAR_MAX) {
        st.setYear(YEAR_MAX);
        st.setPlaying(false);
        return;
      }
      st.setYear(next);
      const whole = Math.floor(next);
      if (whole !== lastWhole && whole % 10 === 0) audio.scrubTick();
      lastWhole = whole;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing]);
}

/** Space / arrows / Esc. Ignored while typing in an input. */
export function useKeyboard() {
  useEffect(() => {
    const onKey = (e) => {
      const tag = (e.target && e.target.tagName) || '';
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag) && e.target.type !== 'range') return;
      const st = useStore.getState();
      if (e.key === ' ' || e.code === 'Space') {
        if (tag === 'BUTTON' || tag === 'A') return; // Space activates the focused control instead
        if (st.titleOpen || st.menuOpen || st.gfxOpen || st.creditsOpen || st.soldiersOpen) return;
        e.preventDefault();
        if (st.replay) st.setReplayPlaying(!st.replay.playing);
        else {
          if (!st.playing && st.year >= YEAR_MAX) st.setYear(100);
          st.togglePlaying();
        }
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        if (tag === 'INPUT') return; // native range handling
        e.preventDefault();
        const dir = e.key === 'ArrowLeft' ? -1 : 1;
        if (st.replay) {
          st.setReplayPlaying(false);
          const n = REPLAYS[st.replay.battleId]?.phases.length || 1;
          st.setReplayPhase(Math.min(n - 1, Math.max(0, st.replay.phase + dir)));
          return;
        }
        st.setPlaying(false);
        st.setYear(Math.floor(st.year) + dir * (e.shiftKey ? 10 : 1));
        audio.scrubTick();
      } else if (e.key === 'Escape') {
        if (st.soldiersOpen) return; // (its window closes itself)
        if (st.gfxOpen) st.setGfxOpen(false);
        else if (st.filtersOpen && st.isMobile) st.setFiltersOpen(false);
        else if (st.replay) exitTacticalReplay();
        else if (st.viewMode === 'ground') exitGroundView();
        else if (st.selectedId) closeBattle();
        else if (!st.titleOpen && !st.creditsOpen) st.setMenuOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}

/** Unlocks Web Audio on the first gesture and keeps the engine in sync with the store. */
export function useAudioSync() {
  const muted = useStore((s) => s.muted);
  const volume = useStore((s) => s.volume);
  useEffect(() => {
    const unlock = () => { audio.unlock(); };
    window.addEventListener('pointerdown', unlock, { passive: true, once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);
  useEffect(() => { audio.setMuted(muted); }, [muted]);
  useEffect(() => { audio.setVolume(volume); }, [volume]);

  const musicVolume = useStore((s) => s.musicVolume);
  const sfxVolume = useStore((s) => s.sfxVolume);
  useEffect(() => { audio.setMusicVolume(musicVolume); }, [musicVolume]);
  useEffect(() => { audio.setSfxVolume(sfxVolume); }, [sfxVolume]);

  // Battle sound: only in a tactical replay (around you) or on a battlefield in Ground View (across
  // the field). Everywhere else there is music only.
  const wholeYear = useStore((s) => Math.floor(s.year));
  const viewMode = useStore((s) => s.viewMode);
  const replayId = useStore((s) => s.replay?.battleId);
  const groundActive = useStore((s) => s.groundActive);
  const selected = useStore((s) => s.selectedId);
  const commentator = useStore((s) => s.commentator);
  useEffect(() => {
    const id = viewMode === 'replay' ? replayId : viewMode === 'ground' && groundActive ? selected : null;
    const b = id ? getBattle(id) : null;
    if (b) audio.setBattle({ active: true, year: Math.floor(b.startYear), era: b.era, intensity: viewMode === 'replay' ? 0.9 : 0.55, distant: viewMode !== 'replay', voiceOnly: viewMode === 'replay' && commentator });
    else audio.setBattle({ active: false });
  }, [viewMode, replayId, groundActive, selected, commentator]);
  // No music in a replay or in the ground view, from the click that opens it (also while it loads).
  useEffect(() => { audio.setMusicHeld(viewMode === 'replay' || viewMode === 'ground'); }, [viewMode]);

  // Music: the period under the cursor, or the cultures of the battle that is open.
  const selectedId = useStore((s) => s.selectedId);
  const musicRegion = useStore((s) => s.musicRegion);
  useEffect(() => {
    const b = selectedId ? getBattle(selectedId) : null;
    if (b) audio.music.setContext({ era: b.era, year: Math.floor(b.startYear), battle: b });
    else audio.music.setContext({ era: eraAt(wholeYear).id, year: wholeYear, battle: null, region: musicRegion });
  }, [selectedId, wholeYear, musicRegion]);
}
