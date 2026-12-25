import { MenuButton } from './Menu.jsx';
import { Icon, LoadingStatus } from './Overlays.jsx';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { BATTLES } from '../data/battles/index.js';
import { CATALOG } from '../data/catalog.js';
import { ERA_BY_ID, BATTLE_TYPES } from '../data/eras.js';
import { useStore } from '../store/useStore.js';
import { matchesQuery, nameRank } from '../hooks/useFilteredBattles.js';
import { eraAt } from '../utils/timeline.js';
import { focusBattle } from '../utils/actions.js';
import { audio } from '../audio/engine.js';

const GLYPH = Object.fromEntries(BATTLE_TYPES.map((t) => [t.id, t.glyph]));

function YearDisplay() {
  const year = useStore((s) => Math.floor(s.year));
  const era = eraAt(year);
  return (
    <div className="flex flex-col items-center leading-none">
      <motion.div
        key={year}
        initial={{ opacity: 0.6, y: -2 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.15 }}
        className="font-display text-[34px] font-semibold tabular-nums text-gold drop-shadow-[0_0_18px_rgba(212,175,55,0.35)] sm:text-[42px]"
        aria-live="off"
      >
        {year}
        <span className="ml-1 align-top text-[12px] font-medium tracking-wider text-gold/60 sm:text-sm">AD</span>
      </motion.div>
      {/* Phones show the short era name here; the dock under the map spells it out. */}
      <div className="mt-0.5 truncate text-[9.5px] font-medium uppercase tracking-[0.2em] sm:text-[10px]" style={{ color: era.color }} title={era.name}>
        <span className="md:hidden">{era.short}</span><span className="hidden md:inline">{era.name}</span>
      </div>
    </div>
  );
}

export function SearchBox({ compact = false }) {
  const query = useStore((s) => s.filters.query);
  const setFilter = useStore((s) => s.setFilter);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const boxRef = useRef(null);

  const catalogReady = useStore((s) => s.catalogReady);
  const results = useMemo(() => {
    if (!query.trim()) return [];
    // Full dossiers first, the best match of the name at the top, then catalogue entries.
    const out = BATTLES.filter((b) => matchesQuery(b, query)).map((b) => [nameRank(b, query), b]).sort((a, b) => b[0] - a[0]).slice(0, 8).map((r) => r[1]);
    if (out.length < 8) for (const b of CATALOG) { if (matchesQuery(b, query)) { out.push(b); if (out.length >= 8) break; } }
    return out;
  }, [query, catalogReady]);

  useEffect(() => {
    const close = (e) => { if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false); };
    window.addEventListener('pointerdown', close, { passive: true });
    return () => window.removeEventListener('pointerdown', close);
  }, []);

  const choose = (b) => { focusBattle(b.id); setOpen(false); };

  return (
    <div ref={boxRef} className={`relative ${compact ? 'w-full' : 'w-44 lg:w-64 xl:w-80'}`}>
      <div className="flex min-h-[38px] items-center gap-2 rounded-lg border border-white/[0.14] bg-black/30 px-3 transition-colors focus-within:border-gold/70 hover:border-white/25">
        <Icon name="search" size={15} className="text-slate-400" />
        <input
          autoFocus={compact}
          type="search"
          enterKeyHint="search"
          value={query}
          onChange={(e) => { setFilter('query', e.target.value); setOpen(true); setActive(0); }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(results.length - 1, a + 1)); }
            else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
            else if (e.key === 'Enter' && results[active]) choose(results[active]);
            else if (e.key === 'Escape') { setOpen(false); e.currentTarget.blur(); }
            e.stopPropagation();
          }}
          placeholder="Search 6,000+ battles, wars, years…"
          className="w-full min-w-0 bg-transparent py-1.5 text-[13px] text-slate-100 placeholder:text-slate-500 focus:outline-none focus-visible:outline-none [&::-webkit-search-cancel-button]:hidden"
          role="combobox"
          aria-expanded={open && results.length > 0}
          aria-controls="search-results"
          aria-autocomplete="list"
          aria-label="Search battles"
        />
        {query && <button className="-mr-1.5 flex h-7 w-7 flex-none items-center justify-center rounded-md text-slate-400 hover:bg-white/10 hover:text-gold-soft" onClick={() => setFilter('query', '')} aria-label="Clear search"><Icon name="close" size={14} /></button>}
      </div>
      <AnimatePresence>
        {open && results.length > 0 && (
          <motion.ul
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            id="search-results"
            role="listbox"
            className={`glass-solid scrollbar-thin absolute right-0 top-full z-50 mt-2 max-h-[min(420px,60vh)] overflow-auto !rounded-xl p-1.5 ${compact ? 'left-0' : 'w-[360px]'}`}
          >
            {results.map((b, i) => (
              <li key={b.id}>
                <button
                  onMouseEnter={() => setActive(i)}
                  onClick={() => choose(b)}
                  role="option"
                  aria-selected={i === active}
                  className={`flex min-h-[44px] w-full items-center gap-3 rounded-lg px-2.5 py-1.5 text-left transition-colors ${i === active ? 'bg-gold/[0.14]' : 'hover:bg-white/5'}`}
                >
                  <span className="w-4 flex-none text-center text-[13px]" style={{ color: ERA_BY_ID[b.era].color }}>{GLYPH[b.type]}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px] font-medium text-slate-100">{b.name}</span>
                    <span className="block truncate text-[11.5px] text-slate-400">{b.war || (b.tier === 'catalog' ? 'Catalogue entry' : '')}</span>
                  </span>
                  <span className="flex-none font-display text-[17px] font-semibold tabular-nums text-gold/90">{b.year}</span>
                </button>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}

export function AudioControls() {
  const muted = useStore((s) => s.muted);
  const volume = useStore((s) => s.volume);
  const setMuted = useStore((s) => s.setMuted);
  const setVolume = useStore((s) => s.setVolume);
  const isMobile = useStore((s) => s.isMobile);
  const setGfxOpen = useStore((s) => s.setGfxOpen);
  const toggle = async () => {
    await audio.unlock();
    setMuted(!muted);
  };
  return (
    <div className="flex items-center gap-1.5 sm:gap-2">
      {!isMobile && (
        <button className="icon-btn" onClick={() => setGfxOpen(true)} aria-label="Graphics settings" title="Graphics settings">
          <Icon name="gear" size={17} />
        </button>
      )}
      <button className={`${isMobile ? 'icon-btn' : 'icon-btn lg:!w-auto lg:!px-3 lg:gap-2 lg:shrink-0 lg:whitespace-nowrap'} ${muted ? '' : 'hud-btn-active'}`} onClick={toggle} aria-label={muted ? 'Turn sound on' : 'Turn sound off'} aria-pressed={!muted} title={muted ? 'Sound on' : 'Sound off'}>
        <Icon name={muted ? 'mute' : 'volume'} size={17} />
        {!isMobile && <span className="hidden lg:inline">{muted ? 'Sound off' : 'Sound on'}</span>}
      </button>
      {!isMobile && (
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={volume}
          onChange={(e) => { setVolume(parseFloat(e.target.value)); if (muted) { audio.unlock(); setMuted(false); } }}
          className="gold-range hidden w-20 lg:block"
          aria-label="Volume"
          title={`Volume ${Math.round(volume * 100)}%`}
        />
      )}
    </div>
  );
}

/** Small "now playing" line under the header: recording title and credit, or the composed style. */
function NowPlaying() {
  const muted = useStore((s) => s.muted);
  const isMobile = useStore((s) => s.isMobile);
  const [now, setNow] = useState(audio.music.now);
  useEffect(() => audio.music.onChange(setNow), []);
  const inReplay = useStore((s) => s.viewMode === 'replay'); // a replay has the battle and the commentator, no music
  if (muted || !now || inReplay) return null;
  return (
    <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="pointer-events-none mt-2 flex justify-center">
      <div className="glass pointer-events-auto flex h-8 max-w-[min(560px,calc(100vw-24px))] items-center gap-2 !rounded-full pl-3 pr-1 text-[11.5px] text-slate-300">
        <Icon name="music" size={13} className="text-gold" />
        <span className="truncate font-medium text-slate-100">{now.title}</span>
        {!isMobile && <span className="truncate text-slate-400">· {now.artist}{now.licence !== 'original' ? ` · ${now.licence}` : ''}</span>}
        {now.url && <a className="flex-none text-gold-soft underline-offset-2 hover:underline" href={now.url} target="_blank" rel="noreferrer">Source</a>}
        <button className="flex h-7 w-7 flex-none items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-white/10 hover:text-gold-soft" onClick={() => audio.music.advance(true)} title="Next piece" aria-label="Next piece"><Icon name="skip" size={13} /></button>
      </div>
    </motion.div>
  );
}

export default function HUD() {
  const isMobile = useStore((s) => s.isMobile);
  const [searchOpen, setSearchOpen] = useState(false);
  const selectedId = useStore((s) => s.selectedId);
  useEffect(() => { if (selectedId) setSearchOpen(false); }, [selectedId]);

  return (
    <header className={`pointer-events-none absolute inset-x-0 top-0 ${isMobile && searchOpen ? 'z-50' : 'z-30'}`} style={{ padding: 'calc(var(--safe-t) + var(--gap)) calc(var(--safe-r) + var(--gap)) 0 calc(var(--safe-l) + var(--gap))' }}>
      <div className="glass pointer-events-auto grid h-[var(--header-h)] grid-cols-[1fr_auto_1fr] items-center gap-2 px-2 sm:gap-4 sm:px-3">
        <div className="flex min-w-0 items-center gap-3">
          <MenuButton />
          <div className="hidden min-w-0 md:block">
            <div className="truncate font-display text-[22px] font-semibold leading-none tracking-wide text-slate-50">Theatre of War</div>
            <div className="mt-1 truncate text-[10px] font-medium uppercase tracking-[0.22em] text-slate-400">Battles of Europe · 100 – 1945</div>
          </div>
        </div>
        <YearDisplay />
        <div className="flex min-w-0 items-center justify-end gap-1.5 sm:gap-2">
          {!isMobile && <SearchBox />}
          {isMobile && (
            <button className={`icon-btn ${searchOpen ? 'hud-btn-active' : ''}`} onClick={() => { if (!searchOpen) useStore.getState().setDossierCollapsed(true); setSearchOpen(!searchOpen); }} aria-label={searchOpen ? 'Close search' : 'Search battles'} aria-expanded={searchOpen}>
              <Icon name={searchOpen ? 'close' : 'search'} size={17} />
            </button>
          )}
          <AudioControls />
        </div>
      </div>
      <AnimatePresence>
        {isMobile && searchOpen && (
          <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="glass pointer-events-auto mt-2 p-2">
            <SearchBox compact />
          </motion.div>
        )}
      </AnimatePresence>
      <NowPlaying />
      <LoadingStatus />
    </header>
  );
}
