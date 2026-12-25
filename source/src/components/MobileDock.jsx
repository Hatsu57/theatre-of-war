import { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ERAS, YEAR_MIN, YEAR_MAX } from '../data/eras.js';
import { useStore } from '../store/useStore.js';
import { useFilteredBattles } from '../hooks/useFilteredBattles.js';
import { eraAt } from '../utils/timeline.js';
import Histogram from './Histogram.jsx';
import { audio } from '../audio/engine.js';
import { Icon, CreditsLink } from './Overlays.jsx';

const SPEEDS = [1, 5, 12, 25, 50];

/**
 * Phone timeline: always on screen, thumb-sized. A thick era-coloured track you can drag
 * anywhere along, big Play and Filters buttons, and a "More" drawer for speed and window.
 */
export default function MobileDock() {
  const year = useStore((s) => Math.floor(s.year));
  const playing = useStore((s) => s.playing);
  const speed = useStore((s) => s.speed);
  const windowYears = useStore((s) => s.windowYears);
  const setYear = useStore((s) => s.setYear);
  const togglePlaying = useStore((s) => s.togglePlaying);
  const setPlaying = useStore((s) => s.setPlaying);
  const setSpeed = useStore((s) => s.setSpeed);
  const setWindowYears = useStore((s) => s.setWindowYears);
  const filtersOpen = useStore((s) => s.filtersOpen);
  const setFiltersOpen = useStore((s) => s.setFiltersOpen);
  const filtered = useFilteredBattles();
  const [more, setMore] = useState(false);
  const lastTick = useRef(0);
  const span = YEAR_MAX - YEAR_MIN;
  const y = Math.floor(year);
  const era = eraAt(y);
  const pct = ((y - YEAR_MIN) / span) * 100;
  const eraGradient = `linear-gradient(90deg, ${ERAS.map((e) => `${e.color} ${(((e.start - YEAR_MIN) / span) * 100).toFixed(2)}%, ${e.color} ${(((Math.min(e.end, YEAR_MAX) - YEAR_MIN) / span) * 100).toFixed(2)}%`).join(', ')})`;

  const scrub = (v) => {
    setPlaying(false);
    setYear(v);
    const now = performance.now();
    if (now - lastTick.current > 45) { audio.scrubTick(); lastTick.current = now; }
  };
  const step = (d) => { setPlaying(false); setYear(Math.min(YEAR_MAX, Math.max(YEAR_MIN, y + d))); audio.scrubTick(); };

  return (
    <motion.section
      initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }}
      className="mobile-dock glass-solid pointer-events-auto w-full px-3 pt-1"
      aria-label="Timeline"
    >
      <AnimatePresence initial={false}>
        {more && (
          <motion.div key="more" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2 }} className="overflow-hidden">
            <div className="pt-3"><Histogram height={30} /></div>
            <div className="no-scrollbar mt-3 flex items-center gap-1.5 overflow-x-auto pb-1" role="group" aria-label="Playback speed">
              <span className="label mr-1 flex-none">Speed</span>
              {SPEEDS.map((s) => (
                <button key={s} className={`chip flex-none tabular-nums ${speed === s ? 'chip-on' : ''}`} onClick={() => setSpeed(s)} aria-pressed={speed === s}>{s} y/s</button>
              ))}
            </div>
            <label className="mt-2 block">
              <span className="label">{windowYears >= 1000 ? 'Show battles: all years' : `Show battles within ±${windowYears} years`}</span>
              <div className="relative mt-1 h-12">
                <div className="pointer-events-none absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-gold/35" />
                <input type="range" min={1} max={101} value={Math.min(101, windowYears)}
                  onChange={(e) => { const v = parseInt(e.target.value, 10); setWindowYears(v > 100 ? 1000 : v); }}
                  className="gold-range gold-range-touch absolute inset-0" aria-label="Time window in years" />
              </div>
            </label>
            <span className="label mt-1 block">Jump to an era</span>
            <div className="no-scrollbar -mx-3 mt-1.5 flex gap-1.5 overflow-x-auto px-3 pb-1">
              {ERAS.map((e) => (
                <button key={e.id} className="chip flex-none gap-1.5 !text-[12px]" onClick={() => { setPlaying(false); setYear(e.start); audio.parchment(); }}>
                  <span className="inline-block h-2 w-2 rounded-full" style={{ background: e.color }} />{e.short} <span className="tabular-nums text-slate-500">{e.start}</span>
                </button>
              ))}
            </div>
            <div className="mt-2 flex justify-center border-t border-white/[0.07] py-2"><CreditsLink /></div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Track: the whole 48px strip takes the touch, the visible bar is 10px. */}
      <div className="relative h-12">
        <div className="pointer-events-none absolute inset-x-0 top-1/2 h-2.5 -translate-y-1/2 rounded-full opacity-80" style={{ background: eraGradient }} />
        <div className="pointer-events-none absolute top-1/2 h-2.5 -translate-y-1/2 rounded-l-full bg-white/25" style={{ left: 0, width: `${pct}%` }} />
        <input
          type="range" min={YEAR_MIN} max={YEAR_MAX} step={1} value={y}
          onChange={(e) => scrub(parseInt(e.target.value, 10))}
          className="gold-range gold-range-touch absolute inset-0 h-12" aria-label="Year"
        />
      </div>
      <div className="-mt-1.5 flex justify-between text-[10.5px] tabular-nums text-slate-500"><span>{YEAR_MIN}</span><span className="truncate px-2 font-medium uppercase tracking-[0.14em]" style={{ color: era.color }}>{era.name}</span><span>{YEAR_MAX}</span></div>

      <div className="mt-2 flex items-center gap-2 pb-3">
        <button className="icon-btn" onClick={() => step(-10)} aria-label="Back ten years"><Icon name="rewind" size={18} /></button>
        <button className={`icon-btn !rounded-full ${playing ? 'hud-btn-active' : '!border-gold/50 !text-gold-soft'}`} onClick={() => { if (!playing && year >= YEAR_MAX) setYear(YEAR_MIN); togglePlaying(); }} aria-label={playing ? 'Pause' : 'Play through the years'}>
          <Icon name={playing ? 'pause' : 'play'} size={17} />
        </button>
        <button className="icon-btn" onClick={() => step(10)} aria-label="Forward ten years"><Icon name="forward" size={18} /></button>
        <button className={`hud-btn flex-1 !px-2 !text-[14px] ${filtersOpen ? 'hud-btn-active' : ''}`} onClick={() => setFiltersOpen(!filtersOpen)} aria-expanded={filtersOpen} aria-controls="filters-panel">
          <Icon name="filter" size={15} />
          Filters <span className="rounded-md bg-black/30 px-1.5 py-0.5 text-[11px] font-normal tabular-nums text-slate-400">{filtered.length.toLocaleString()}</span>
        </button>
        <button className={`icon-btn ${more ? 'hud-btn-active' : ''}`} onClick={() => setMore((m) => !m)} aria-label={more ? 'Fewer timeline controls' : 'More timeline controls'} aria-expanded={more}><Icon name={more ? 'down' : 'up'} size={18} /></button>
      </div>
    </motion.section>
  );
}
