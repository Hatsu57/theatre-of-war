import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ERAS, YEAR_MIN, YEAR_MAX } from '../data/eras.js';
import { useStore } from '../store/useStore.js';
import Histogram from './Histogram.jsx';
import { audio } from '../audio/engine.js';
import MobileDock from './MobileDock.jsx';
import { Icon, CreditsLink } from './Overlays.jsx';

const SPEEDS = [1, 5, 12, 25, 50];

export default function Timeline() {
  const mobile = useStore((s) => s.isMobile);
  return mobile ? <MobileDock /> : <DesktopTimeline />;
}

function DesktopTimeline() {
  const year = useStore((s) => Math.floor(s.year));
  const playing = useStore((s) => s.playing);
  const speed = useStore((s) => s.speed);
  const windowYears = useStore((s) => s.windowYears);
  const setYear = useStore((s) => s.setYear);
  const togglePlaying = useStore((s) => s.togglePlaying);
  const setPlaying = useStore((s) => s.setPlaying);
  const setSpeed = useStore((s) => s.setSpeed);
  const setWindowYears = useStore((s) => s.setWindowYears);
  const lastTick = useRef(0);

  const scrub = (v) => {
    setPlaying(false);
    setYear(v);
    const now = performance.now();
    if (now - lastTick.current > 45) { audio.scrubTick(); lastTick.current = now; }
  };
  const span = YEAR_MAX - YEAR_MIN;
  // Collapsed it is a thin strip at the very bottom, so the southern map stays visible; hovering
  // (or tapping on touch screens) opens the full controls. It closes again shortly after you leave.
  const [open, setOpen] = useState(false);
  const closeT = useRef(0);
  const enter = () => { clearTimeout(closeT.current); setOpen(true); };
  const leave = () => { clearTimeout(closeT.current); closeT.current = setTimeout(() => setOpen(false), 650); };
  useEffect(() => () => clearTimeout(closeT.current), []);
  const eraGradient = `linear-gradient(90deg, ${ERAS.map((e) => `${e.color} ${(((e.start - YEAR_MIN) / span) * 100).toFixed(2)}%, ${e.color} ${(((Math.min(e.end, YEAR_MAX) - YEAR_MIN) / span) * 100).toFixed(2)}%`).join(', ')})`;

  const playToggle = () => { if (!playing && year >= YEAR_MAX) setYear(YEAR_MIN); togglePlaying(); };

  return (
    <motion.section
      initial={{ y: 30, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: 30, opacity: 0 }}
      onMouseEnter={enter}
      onMouseLeave={leave}
      onFocusCapture={enter}
      onBlurCapture={leave}
      className={`glass pointer-events-auto w-full ${open ? 'px-4 pb-3 pt-3' : 'px-2'}`}
      aria-label="Timeline"
    >
      {!open && (
        <div className="flex h-[44px] items-center gap-3">
          <button className={`icon-btn !h-8 !min-h-[32px] !w-8 !min-w-[32px] !rounded-full ${playing ? 'hud-btn-active' : ''}`} onClick={playToggle} aria-label={playing ? 'Pause' : 'Play through the years'}>
            <Icon name={playing ? 'pause' : 'play'} size={13} />
          </button>
          <span className="w-9 flex-none text-right text-[11px] tabular-nums text-slate-500">{YEAR_MIN}</span>
          <div className="relative flex-1">
            <div className="pointer-events-none absolute inset-x-0 top-1/2 h-[3px] -translate-y-1/2 rounded-full opacity-75" style={{ background: eraGradient }} />
            <input
              type="range" min={YEAR_MIN} max={YEAR_MAX} step={1} value={Math.floor(year)}
              onChange={(e) => scrub(parseInt(e.target.value, 10))}
              className="gold-range gold-range-thin relative block" aria-label="Year"
            />
          </div>
          <span className="w-9 flex-none text-[11px] tabular-nums text-slate-500">{YEAR_MAX}</span>
          <button className={`chip whitespace-nowrap ${windowYears >= 1000 ? 'chip-on' : ''}`} onClick={() => setWindowYears(windowYears >= 1000 ? 25 : 1000)} aria-pressed={windowYears >= 1000} title="Show the battles around this year, or every battle at once">
            {windowYears >= 1000 ? 'All years' : `Battles ±${windowYears} y`}
          </button>
          <CreditsLink className="hidden !text-[10px] xl:inline-flex" />
          <button className="icon-btn !h-8 !min-h-[32px] !w-8 !min-w-[32px]" onClick={() => setOpen(true)} aria-label="Show timeline controls" title="Timeline controls">
            <Icon name="up" size={15} />
          </button>
        </div>
      )}
      <AnimatePresence initial={false}>
      {open && (
      <motion.div key="full" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }} className="overflow-hidden">
      <Histogram height={34} />
      <div className="relative mt-1.5">
        <input
          type="range"
          min={YEAR_MIN}
          max={YEAR_MAX}
          step={1}
          value={Math.floor(year)}
          onChange={(e) => scrub(parseInt(e.target.value, 10))}
          className="gold-range block"
          aria-label="Year"
        />
        <div className="relative mt-1.5 h-5">
          {ERAS.map((e, i) => {
            const next = ERAS[i + 1];
            const last = !next;
            const roomy = last || next.start - e.start >= 90;
            return (
            <button
              key={e.id}
              onClick={() => { setPlaying(false); setYear(e.start); audio.parchment(); }}
              className={`absolute flex h-5 items-center whitespace-nowrap rounded px-1 text-[10px] font-medium uppercase tracking-wider text-slate-400 transition-colors hover:text-gold-soft ${last ? '-translate-x-full' : i === 0 ? '-ml-1' : '-translate-x-1/2'}`}
              style={{ left: last ? '100%' : `${((e.start - YEAR_MIN) / span) * 100}%` }}
              title={`${e.name} (${e.start}–${e.end})`}
              aria-label={`Jump to ${e.name}, ${e.start}`}
            >
              <span className="mr-1 inline-block h-1.5 w-1.5 rounded-full" style={{ background: e.color }} />
              {roomy ? e.short : ''}
            </button>
            );
          })}
        </div>
      </div>
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-x-5 gap-y-2 border-t border-white/[0.07] pt-2.5">
        <div className="flex items-center gap-1.5">
          <button className="icon-btn" onClick={() => { setPlaying(false); setYear(Math.floor(year) - 1); audio.scrubTick(); }} aria-label="Previous year" title="Previous year (←)"><Icon name="prev" size={16} /></button>
          <button className={`hud-btn min-w-[96px] ${playing ? 'hud-btn-active' : ''}`} onClick={playToggle} aria-label={playing ? 'Pause' : 'Play through the years'}>
            <Icon name={playing ? 'pause' : 'play'} size={14} /> {playing ? 'Pause' : 'Play'}
          </button>
          <button className="icon-btn" onClick={() => { setPlaying(false); setYear(Math.floor(year) + 1); audio.scrubTick(); }} aria-label="Next year" title="Next year (→)"><Icon name="next" size={16} /></button>
        </div>
        <div className="flex items-center gap-1.5" role="group" aria-label="Playback speed">
          <span className="label mr-1">Speed</span>
          {SPEEDS.map((s) => (
            <button key={s} className={`chip tabular-nums ${speed === s ? 'chip-on' : ''}`} onClick={() => setSpeed(s)} aria-pressed={speed === s}>{s} y/s</button>
          ))}
        </div>
        <label className="flex items-center gap-3">
          <span className="label w-[118px] whitespace-nowrap text-right">{windowYears >= 1000 ? 'Window · all years' : `Window · ±${windowYears} y`}</span>
          <input type="range" min={1} max={101} value={Math.min(101, windowYears)} onChange={(e) => { const v = parseInt(e.target.value, 10); setWindowYears(v > 100 ? 1000 : v); }} className="gold-range w-28 lg:w-36" aria-label="Time window in years" />
        </label>
        <div className="flex items-center gap-4">
          <span className="hidden text-[11px] text-slate-500 2xl:inline">Space play · ←/→ year · Shift ×10 · Esc close</span>
          <CreditsLink className="!text-[10px]" />
          <button className="icon-btn !h-8 !min-h-[32px] !w-8 !min-w-[32px]" onClick={() => setOpen(false)} aria-label="Hide timeline controls"><Icon name="down" size={15} /></button>
        </div>
      </div>
      </motion.div>
      )}
      </AnimatePresence>
    </motion.section>
  );
}
