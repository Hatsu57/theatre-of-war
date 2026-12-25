import { useMemo } from 'react';
import { AnimatePresence, motion, useDragControls } from 'framer-motion';
import { Icon } from './Overlays.jsx';
import { WARS, BATTLES } from '../data/battles/index.js';
import { CATALOG, CATALOG_WARS } from '../data/catalog.js';
import { ERAS, BATTLE_TYPES } from '../data/eras.js';
import { BELLIGERENT_GROUPS } from '../data/belligerents.js';
import { useStore, DEFAULT_FILTERS } from '../store/useStore.js';
import { useFilteredBattles } from '../hooks/useFilteredBattles.js';
import { campaignsForWar, useActiveWar } from './CampaignArcs.jsx';
import { fmtNum } from '../utils/format.js';

const TROOP_STEPS = [0, 5000, 10000, 25000, 50000, 100000, 250000, 500000, 1000000];

function Select({ label, value, onChange, children }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="field mt-1.5">
        {children}
      </select>
    </label>
  );
}

function Toggle({ on, onClick, children, hint }) {
  return (
    <button onClick={onClick} role="switch" aria-checked={on} className="group flex min-h-[40px] w-full items-center justify-between gap-3 rounded-lg py-1 text-left text-[13px] text-slate-200 transition-colors hover:text-white">
      <span className="min-w-0">
        <span className="block">{children}</span>
        {hint && <span className="mt-0.5 block text-[11px] leading-snug text-slate-500">{hint}</span>}
      </span>
      <span className={`relative h-[22px] w-[38px] flex-none rounded-full border transition-colors duration-200 ${on ? 'border-gold/70 bg-gold/80' : 'border-white/15 bg-white/10 group-hover:bg-white/15'}`}>
        <span className={`absolute top-[2px] h-4 w-4 rounded-full shadow transition-all duration-200 ${on ? 'left-[18px] bg-obsidian' : 'left-[2px] bg-slate-300'}`} />
      </span>
    </button>
  );
}

function SectionTitle({ children, right }) {
  return (
    <div className="flex items-center justify-between gap-2 pt-1">
      <h3 className="eyebrow">{children}</h3>
      {right}
    </div>
  );
}

export default function Filters() {
  const open = useStore((s) => s.filtersOpen);
  const setOpen = useStore((s) => s.setFiltersOpen);
  const filters = useStore((s) => s.filters);
  const setFilter = useStore((s) => s.setFilter);
  const resetFilters = useStore((s) => s.resetFilters);
  const showFactions = useStore((s) => s.showFactions);
  const showFrontlines = useStore((s) => s.showFrontlines);
  const showArcs = useStore((s) => s.showArcs);
  const toggleLayer = useStore((s) => s.toggleLayer);
  const isMobile = useStore((s) => s.isMobile);
  const filtered = useFilteredBattles();
  const catalogReady = useStore((s) => s.catalogReady);
  const total = BATTLES.length + (filters.catalog ? CATALOG.length : 0);
  const warList = useMemo(() => [...new Set([...WARS, ...(catalogReady ? CATALOG_WARS : [])])].sort((a, b) => a.localeCompare(b)), [catalogReady]);
  const activeWar = useActiveWar();
  const routes = campaignsForWar(activeWar);
  const troopIdx = Math.max(0, TROOP_STEPS.indexOf(filters.minTroops));
  const dragControls = useDragControls();
  const dirty = JSON.stringify({ ...filters, query: '' }) !== JSON.stringify({ ...DEFAULT_FILTERS, query: '' });

  const toggleType = (t) => setFilter('types', filters.types.includes(t) ? filters.types.filter((x) => x !== t) : [...filters.types, t]);
  const count = <span className="tabular-nums"><span className="text-slate-100">{filtered.length.toLocaleString()}</span> / {total.toLocaleString()}</span>;
  const reset = <button className={`text-[12px] font-medium transition-colors ${dirty ? 'text-gold-soft hover:text-gold' : 'pointer-events-none text-slate-600'}`} onClick={resetFilters} disabled={!dirty}>Reset all</button>;

  const body = (
    <>
      <SectionTitle right={reset}>Filter battles</SectionTitle>
      <Select label="War" value={filters.war} onChange={(v) => setFilter('war', v)}>
        <option value="">All wars</option>
        {warList.map((w) => <option key={w} value={w}>{w}</option>)}
      </Select>
      <Select label="Era" value={filters.era} onChange={(v) => setFilter('era', v)}>
        <option value="">All eras</option>
        {ERAS.map((e) => <option key={e.id} value={e.id}>{e.name} ({e.start}–{e.end})</option>)}
      </Select>
      <div>
        <span className="label">Type</span>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {BATTLE_TYPES.map((t) => (
            <button key={t.id} className={`chip ${filters.types.includes(t.id) ? 'chip-on' : ''}`} onClick={() => toggleType(t.id)} aria-pressed={filters.types.includes(t.id)}>
              <span className="mr-1.5 text-[11px]">{t.glyph}</span>{t.name}
            </button>
          ))}
        </div>
      </div>
      <Select label="Belligerent" value={filters.belligerent} onChange={(v) => setFilter('belligerent', v)}>
        <option value="">Any belligerent</option>
        {BELLIGERENT_GROUPS.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
      </Select>
      <label className="block">
        <span className="flex items-baseline justify-between gap-2">
          <span className="label">Minimum troops engaged</span>
          <span className="text-[12px] tabular-nums text-gold-soft">{filters.minTroops ? `≥ ${fmtNum(filters.minTroops)}` : 'Any'}</span>
        </span>
        <input type="range" min={0} max={TROOP_STEPS.length - 1} step={1} value={troopIdx}
          onChange={(e) => setFilter('minTroops', TROOP_STEPS[parseInt(e.target.value, 10)])} className="gold-range mt-3 block" aria-label="Minimum troops engaged" />
      </label>
      <div className="-my-1">
        <Toggle on={filters.decisiveOnly} onClick={() => setFilter('decisiveOnly', !filters.decisiveOnly)}>Decisive battles only</Toggle>
        <Toggle on={filters.catalog} onClick={() => setFilter('catalog', !filters.catalog)} hint="Catalogue entries have no troop figures, so the troop slider and “decisive” switch hide them.">
          Wikidata catalogue <span className="text-slate-500">({CATALOG.length.toLocaleString()})</span>
        </Toggle>
      </div>

      <div className="h-px bg-white/[0.07]" />
      <SectionTitle>Map layers</SectionTitle>
      <div className="-my-1">
        <Toggle on={showFactions} onClick={() => toggleLayer('showFactions')}>Empires &amp; borders</Toggle>
        <Toggle on={showFrontlines} onClick={() => toggleLayer('showFrontlines')}>World War frontlines</Toggle>
        <Toggle on={showArcs} onClick={() => toggleLayer('showArcs')}>Campaign arcs</Toggle>
      </div>

      {activeWar && showArcs && (
        <div className="rounded-lg border border-gold/20 bg-gold/[0.05] p-3 text-[12px] text-slate-300">
          <div className="eyebrow mb-1.5">Campaign · {activeWar}</div>
          <div className="flex items-center gap-2"><i className="inline-block h-0.5 w-5 border-t-2 border-dashed border-gold" />Battles in date order</div>
          {routes.map((c) => (
            <div key={c.id} className="mt-1.5">
              <div className="text-slate-200">{c.name}</div>
              {c.legs.map((l) => (
                <div key={l.label} className="flex items-center gap-2"><i className="inline-block h-0.5 w-5" style={{ background: l.color }} />{l.label}</div>
              ))}
            </div>
          ))}
        </div>
      )}

      <div className="h-px bg-white/[0.07]" />
      <Legend />
    </>
  );

  if (isMobile) {
    return (
      <AnimatePresence>
        {open && (
          <>
            <motion.div key="scrim" className="absolute inset-0 z-40 bg-black/50" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} />
            <motion.aside
              key="sheet"
              id="filters-panel"
              role="dialog"
              aria-label="Filters and map layers"
              initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
              transition={{ type: 'spring', stiffness: 340, damping: 36 }}
              drag="y" dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: 0.6 }} dragListener={false} dragControls={dragControls}
              onDragEnd={(_, i) => { if (i.offset.y > 90 || i.velocity.y > 500) setOpen(false); }}
              className="glass-solid sheet absolute inset-x-0 bottom-0 z-50 flex flex-col"
              style={{ maxHeight: 'calc(100% - var(--safe-t) - 24px)' }}
            >
              <div className="flex-none touch-none px-4" onPointerDown={(e) => dragControls.start(e)}>
                <div className="sheet-handle" />
                <div className="flex items-center justify-between gap-3 pb-3 pt-2">
                  <div>
                    <div className="font-display text-[22px] font-semibold leading-tight text-slate-50">Filters &amp; layers</div>
                    <div className="text-[12px] text-slate-400">{count} battles shown</div>
                  </div>
                  <button className="btn-primary !min-h-[44px] !px-5" onClick={() => setOpen(false)}>Done</button>
                </div>
              </div>
              <div className="scrollbar-thin flex-1 space-y-4 overflow-y-auto overscroll-contain border-t border-white/[0.07] px-4 pb-6 pt-4" style={{ touchAction: 'pan-y' }} onPointerDown={(e) => e.stopPropagation()}>
                {body}
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    );
  }

  return (
    <div className="pointer-events-none absolute z-20" style={{ top: 'var(--below-header)', left: 'calc(var(--gap) + var(--safe-l))' }}>
      <button
        className={`hud-btn pointer-events-auto shadow-lg ${open ? 'hud-btn-active' : ''}`}
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-controls="filters-panel"
      >
        <Icon name="filter" size={15} />
        Filters &amp; layers
        <span className="ml-1 rounded-md bg-black/30 px-1.5 py-0.5 text-[11px] font-normal text-slate-400">{count}</span>
        <Icon name={open ? 'up' : 'down'} size={14} className="-mr-1 text-slate-500" />
      </button>
      <AnimatePresence>
        {open && (
          <motion.aside
            id="filters-panel"
            aria-label="Filters and map layers"
            initial={{ y: -8, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -8, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="glass scrollbar-thin pointer-events-auto mt-2 w-[296px] space-y-4 overflow-y-auto overscroll-contain p-4"
            style={{ maxHeight: 'calc(100dvh - var(--below-header) - 46px - var(--timeline-collapsed) - var(--safe-b) - 8px)' }}
          >
            {body}
          </motion.aside>
        )}
      </AnimatePresence>
    </div>
  );
}

function Legend() {
  return (
    <div className="text-[12px] text-slate-400">
      <h3 className="eyebrow">Legend</h3>
      <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1">
        {BATTLE_TYPES.map((t) => <div key={t.id} className="flex items-center gap-2"><span className="w-3 text-center text-slate-200">{t.glyph}</span>{t.name}</div>)}
      </div>
      <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1">
        {ERAS.map((e) => <span key={e.id} className="flex items-center gap-1.5" title={`${e.name} (${e.start}–${e.end})`}><i className="inline-block h-2 w-2 rounded-full" style={{ background: e.color }} />{e.short}</span>)}
      </div>
      <p className="mt-2.5 leading-relaxed text-slate-500">Marker size ∝ troops engaged (log scale). <span className="text-crimson">Crimson pulse</span> = fighting in the current year. Steel-blue ring = naval.</p>
    </div>
  );
}
