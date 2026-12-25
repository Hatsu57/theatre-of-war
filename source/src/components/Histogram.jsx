import { useMemo } from 'react';
import { YEAR_MIN, YEAR_MAX } from '../data/eras.js';
import { useStore } from '../store/useStore.js';
import { useFilteredBattles } from '../hooks/useFilteredBattles.js';
import { eraAt } from '../utils/timeline.js';
import { audio } from '../audio/engine.js';

const FIRST = Math.floor(YEAR_MIN / 10) * 10;
const LAST = Math.floor(YEAR_MAX / 10) * 10;
const DECADES = Array.from({ length: (LAST - FIRST) / 10 + 1 }, (_, i) => FIRST + i * 10);

/** Battle density per decade (square-root scale so sparse centuries stay readable); clicking a bar jumps the timeline to that decade. */
export default function Histogram({ height = 44 }) {
  const filtered = useFilteredBattles();
  const year = useStore((s) => Math.floor(s.year));
  const windowYears = useStore((s) => s.windowYears);
  const setYear = useStore((s) => s.setYear);
  const setPlaying = useStore((s) => s.setPlaying);

  const counts = useMemo(() => {
    const c = new Map(DECADES.map((d) => [d, 0]));
    for (const b of filtered) {
      const d = Math.floor(b.year / 10) * 10;
      if (c.has(d)) c.set(d, c.get(d) + 1);
    }
    return c;
  }, [filtered]);
  const max = Math.max(1, ...counts.values());
  const span = YEAR_MAX - YEAR_MIN;
  const winLeft = ((Math.max(YEAR_MIN, year - windowYears) - YEAR_MIN) / span) * 100;
  const winRight = ((Math.min(YEAR_MAX, year + windowYears + 1) - YEAR_MIN) / span) * 100;
  const cursor = ((year - YEAR_MIN) / span) * 100;

  return (
    <div className="relative w-full" style={{ height }} role="group" aria-label="Battles per decade">
      <div className="absolute inset-y-0 rounded bg-gold/10" style={{ left: `${winLeft}%`, width: `${Math.max(0.3, winRight - winLeft)}%` }} />
      <div className="absolute inset-0 flex items-end gap-px">
        {DECADES.map((d) => {
          const n = counts.get(d);
          const active = year >= d && year < d + 10;
          const color = eraAt(d).color;
          return (
            <button
              key={d}
              title={`${d}s — ${n} battle${n === 1 ? '' : 's'}`}
              aria-label={`${d}s, ${n} battles`}
              onClick={() => { setPlaying(false); setYear(d + 5); audio.parchment(); }}
              className="group relative h-full flex-1 focus:outline-none"
            >
              <span
                className="absolute inset-x-0 bottom-0 rounded-t-[1px] transition-all duration-300 group-hover:opacity-100"
                style={{
                  height: n ? `${Math.max(10, Math.sqrt(n / max) * 100)}%` : "2px",
                  background: active ? '#E63946' : color,
                  opacity: active ? 1 : n ? 0.55 : 0.15,
                  boxShadow: active ? '0 0 10px rgba(230,57,70,0.8)' : 'none',
                }}
              />
            </button>
          );
        })}
      </div>
      <div className="pointer-events-none absolute inset-y-0 w-px bg-crimson/80" style={{ left: `${cursor}%` }} />
    </div>
  );
}
