import { AnimatePresence, motion, useDragControls } from 'framer-motion';
import { Icon, CloseButton } from './Overlays.jsx';
import { getBattle } from '../data/catalog.js';
import { ERA_BY_ID, BATTLE_TYPES, COLORS } from '../data/eras.js';
import { hasReplay } from '../data/replays.js';
import { useStore } from '../store/useStore.js';
import { formatRange, fmtRange, fmtNum } from '../utils/format.js';
import { SoldiersOfBattle, hasSoldiers } from './Soldiers.jsx';
import { focusBattle, closeBattle, enterGroundView, startTacticalReplay } from '../utils/actions.js';

const TYPE_BY_ID = Object.fromEntries(BATTLE_TYPES.map((t) => [t.id, t]));

function Section({ title, children }) {
  return (
    <section className="border-t border-white/[0.07] pt-4">
      <h4 className="eyebrow mb-2.5">{title}</h4>
      {children}
    </section>
  );
}

const FROM = { shia: ['Shia sources', '#5fa37c'], sunni: ['Sunni sources', '#c9a55c'], modern: ['Modern historians', '#8fa9c8'] };

/** Before the battle, and the battle itself step by step (early-islam.js). */
function Course({ h }) {
  return (
    <>
      <Section title="Background">
        <p className="text-[13.5px] leading-relaxed text-slate-200">{h.background}</p>
      </Section>
      <Section title="The battle, step by step">
        <ol className="space-y-2.5 border-l border-gold/30 pl-4">
          {h.course.map(([when, what]) => (
            <li key={when} className="relative">
              <i className="absolute -left-[19.5px] top-[7px] h-[7px] w-[7px] rounded-full bg-gold" />
              <div className="text-[12.5px] font-semibold text-gold-soft">{when}</div>
              <p className="text-[13.5px] leading-relaxed text-slate-200">{what}</p>
            </li>
          ))}
        </ol>
      </Section>
    </>
  );
}

/** What each tradition tells, next to each other and never merged; then the points on which they differ. */
function Accounts({ h }) {
  return (
    <>
      <Section title="What the sources say">
        <div className="space-y-3">
          {h.accounts.map((a) => (
            <div key={a.from} className="border-l-2 pl-3.5" style={{ borderColor: FROM[a.from][1] }}>
              <div className="mb-0.5 text-[12.5px] font-semibold" style={{ color: FROM[a.from][1] }}>{FROM[a.from][0]}</div>
              <p className="text-[13.5px] leading-relaxed text-slate-200">{a.text}</p>
            </div>
          ))}
        </div>
      </Section>
      <Section title="Where they disagree">
        <ul className="list-disc space-y-1.5 pl-4 text-[13.5px] leading-relaxed text-slate-200 marker:text-slate-500">{h.disputed.map((d) => <li key={d}>{d}</li>)}</ul>
      </Section>
    </>
  );
}

function Sources({ h }) {
  return (
    <Section title="Sources">
      {['shia', 'sunni', 'modern'].map((k) => (
        <div key={k} className="mb-2.5">
          <div className="text-[12px] font-semibold" style={{ color: FROM[k][1] }}>{FROM[k][0]}</div>
          <ul className="mt-0.5 space-y-1 text-[12px] leading-snug text-slate-300">
            {h.sources.filter((s) => s.from === k).map((s) => <li key={s.cite}>{s.url ? <a className="underline decoration-white/25 underline-offset-2 hover:decoration-white/70" href={s.url} target="_blank" rel="noreferrer">{s.cite}</a> : s.cite}</li>)}
          </ul>
        </div>
      ))}
      <p className="text-[11.5px] leading-relaxed text-slate-400">Out of respect, no figure in the ground view or the tactical replay stands for the Prophet, his family or the Imams. Their part is told in words.</p>
    </Section>
  );
}

function OutcomeBadge({ b }) {
  if (b.outcome === 'inconclusive') {
    return <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-400/40 bg-slate-400/10 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-300"><Icon name="flag" size={12} />Inconclusive</span>;
  }
  const winner = b.belligerents[b.outcome].join(', ');
  const color = b.outcome === 'sideA' ? COLORS.sideA : COLORS.sideB;
  return (
    <span className="inline-flex max-w-full items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider" style={{ borderColor: `${color}99`, background: `${color}22`, color: '#f1e6cf' }} title={`Victory · ${winner}`}>
      <Icon name="flag" size={12} /><span className="truncate">Victory · {winner}</span>
    </span>
  );
}

function Bar({ range, max, color, faint }) {
  if (!range) return <div className="h-2.5 rounded bg-white/5" title="No reliable figure" />;
  const lo = ((range[0] ?? range[1]) / max) * 100;
  const hi = ((range[1] ?? range[0]) / max) * 100;
  return (
    <div className="relative h-2.5 overflow-hidden rounded bg-white/5">
      <motion.div className="absolute inset-y-0 left-0 rounded" style={{ background: color, opacity: faint ? 0.35 : 0.9 }} initial={{ width: 0 }} animate={{ width: `${Math.max(0.8, lo)}%` }} transition={{ duration: 0.8, ease: 'easeOut' }} />
      {hi > lo && (
        <motion.div className="absolute inset-y-0 rounded-r" style={{ left: `${lo}%`, background: color, opacity: 0.35 }} initial={{ width: 0 }} animate={{ width: `${hi - lo}%` }} transition={{ duration: 0.8, delay: 0.2, ease: 'easeOut' }} />
      )}
    </div>
  );
}

function Comparison({ b }) {
  const vals = [b.forces.sideA, b.forces.sideB, b.casualties.sideA, b.casualties.sideB].filter(Boolean).flat().filter((v) => v != null);
  const max = Math.max(1, ...vals);
  const sides = [
    { key: 'sideA', name: b.belligerents.sideA.join(', '), color: COLORS.sideA },
    { key: 'sideB', name: b.belligerents.sideB.join(', '), color: COLORS.sideB },
  ];
  return (
    <div className="space-y-4">
      {sides.map((s) => (
        <div key={s.key}>
          <div className="mb-1.5 truncate text-[12.5px] font-semibold text-slate-200" style={{ color: s.color === COLORS.sideA ? '#e9a08f' : '#9dbbe6' }}>{s.name}</div>
          <div className="grid grid-cols-[72px_1fr_76px] items-center gap-x-2.5 gap-y-1.5 text-[11.5px]">
            <span className="text-slate-400">Forces</span>
            <Bar range={b.forces[s.key]} max={max} color={s.color} />
            <span className="text-right tabular-nums text-slate-200">{fmtRange(b.forces[s.key])}{b.forces[s.key] && b.forces.unit ? ` ${b.forces.unit}` : ''}</span>
            <span className="text-slate-400">Casualties</span>
            <Bar range={b.casualties[s.key]} max={max} color={COLORS.crimson} />
            <span className="text-right tabular-nums text-slate-200">{fmtRange(b.casualties[s.key])}</span>
          </div>
        </div>
      ))}
      <p className="text-[11px] italic leading-snug text-slate-400">
        {[b.forces.note, b.casualties.note].filter(Boolean).join(' ') || 'Estimates vary.'}
        {b.troopsEstimated && ' Marker size is estimated where force totals are unknown.'}
      </p>
    </div>
  );
}

function SidesTable({ b }) {
  return (
    <div className="grid grid-cols-2 gap-4 text-[12.5px]">
      {['sideA', 'sideB'].map((k) => (
        <div key={k} className="min-w-0">
          <div className="mb-2 h-[3px] w-8 rounded-full" style={{ background: k === 'sideA' ? COLORS.sideA : COLORS.sideB }} />
          <ul className="space-y-0.5 text-slate-100">{b.belligerents[k].map((n) => <li key={n}>{n}</li>)}</ul>
          <div className="label mt-3">Commanders</div>
          <ul className="mt-0.5 space-y-0.5 text-slate-300">{b.commanders[k].length ? b.commanders[k].map((n) => <li key={n}>{n}</li>) : <li className="italic text-slate-500">Not recorded</li>}</ul>
        </div>
      ))}
    </div>
  );
}

const wikiUrl = (slug) => `https://en.wikipedia.org/wiki/${encodeURIComponent(slug).replace(/%2F/g, '/')}`;

/** Ground View, Tactical Replay and outside links for a battle. */
function Actions({ b }) {
  const replay = b.tier !== 'catalog' && hasReplay(b.id);
  return (
    <div className="flex flex-wrap gap-2">
      {replay && (
        <button className="btn-primary !min-h-[40px] !px-3.5 !text-[13px]" onClick={() => startTacticalReplay(b.id)} title="Watch the battle unfold phase by phase on a 3D board">
          <Icon name="replay" size={16} /> Tactical replay
        </button>
      )}
      {b.pov && (
        <button className="hud-btn !min-h-[40px]" onClick={() => enterGroundView(b.id)} title="Fly down to the point of view on the battlefield">
          <Icon name="eye" size={16} /> Ground view
        </button>
      )}
      {b.wiki && (
        <a className="hud-btn !min-h-[40px]" href={wikiUrl(b.wiki)} target="_blank" rel="noopener noreferrer">
          Wikipedia <Icon name="external" size={13} className="text-slate-500" />
        </a>
      )}
      {b.tier === 'catalog' && b.qid && (
        <a className="hud-btn !min-h-[40px]" href={`https://www.wikidata.org/wiki/${b.qid}`} target="_blank" rel="noopener noreferrer">
          Wikidata <Icon name="external" size={13} className="text-slate-500" />
        </a>
      )}
    </div>
  );
}

function DossierBody({ b }) {
  const era = ERA_BY_ID[b.era];
  const type = TYPE_BY_ID[b.type];
  return (
    <div className="space-y-4 [&>section:first-child]:border-t-0">
      <Section title="Belligerents">
        <SidesTable b={b} />
      </Section>

      <Section title="Forces vs casualties">
        <Comparison b={b} />
      </Section>

      {hasSoldiers(b) && <Section title="Soldiers of the time"><SoldiersOfBattle b={b} /></Section>}

      {b.history && <Course h={b.history} />}

      <Section title="Battlefield">
        <dl className="grid grid-cols-[84px_1fr] gap-x-3 gap-y-1.5 text-[12.5px]">
          <dt className="text-slate-400">Terrain</dt><dd className="text-slate-200">{b.terrain}</dd>
          <dt className="text-slate-400">Weather</dt><dd className="text-slate-200">{b.weather}</dd>
          <dt className="text-slate-400">Location</dt><dd className="tabular-nums text-slate-200">{b.lat.toFixed(2)}° N, {Math.abs(b.lon).toFixed(2)}° {b.lon < 0 ? 'W' : 'E'}</dd>
          <dt className="text-slate-400">Type</dt><dd className="text-slate-200">{type?.glyph} {type?.name}</dd>
        </dl>
      </Section>

      <Section title="Tactics">
        <p className="text-[13.5px] leading-relaxed text-slate-200">{b.tactics}</p>
      </Section>

      <Section title="Key moment">
        <blockquote className="border-l-2 border-gold/60 pl-4 font-display text-[19px] italic leading-snug text-gold-soft">{b.keyMoment}</blockquote>
      </Section>

      {b.history && <Accounts h={b.history} />}

      <Section title="Why it mattered">
        <p className="text-[13.5px] leading-relaxed text-slate-100">{b.significance}</p>
      </Section>

      <Section title="Aftermath">
        <p className="text-[13.5px] leading-relaxed text-slate-300">{b.aftermath}</p>
      </Section>

      {b.history && <Sources h={b.history} />}

      {b.relatedBattles.length > 0 && (
        <Section title="Related battles">
          <div className="flex flex-wrap gap-1.5">
            {b.relatedBattles.map((id) => {
              const r = getBattle(id);
              if (!r) return null;
              return (
                <button key={id} className="chip gap-1.5 text-left" onClick={() => focusBattle(id)}>
                  <i className="inline-block h-1.5 w-1.5 flex-none rounded-full" style={{ background: ERA_BY_ID[r.era].color }} />{r.name.replace(/^(Battle|Siege) of (the )?/, '')} <span className="tabular-nums text-slate-500">{r.year}</span>
                </button>
              );
            })}
          </div>
        </Section>
      )}

      <p className="border-t border-white/[0.07] pt-3 text-[11px] leading-relaxed text-slate-500">
        {era.name} · figures are given as ranges where sources disagree. Total engaged ≈ {fmtNum(Math.round(b.troops))}{b.troopsEstimated ? ' (estimated)' : ''}.
      </p>
    </div>
  );
}

/** Short record for catalogue entries: only what Wikidata holds, nothing added. */
function BriefBody({ b }) {
  const type = TYPE_BY_ID[b.type];
  return (
    <div className="space-y-4 pt-3 [&>section:first-child]:border-t-0">
      {b.desc && <p className="text-[13.5px] leading-relaxed text-slate-200">{b.desc}</p>}
      <Section title="Participants">
        {b.participants.length ? (
          <ul className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-[12.5px] text-slate-100">{b.participants.map((n) => <li key={n}>{n}</li>)}</ul>
        ) : <p className="text-xs italic text-slate-500">Not recorded in the catalogue.</p>}
      </Section>
      <Section title="Commanders">
        {b.commanderList.length ? (
          <ul className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-[12.5px] text-slate-300">{b.commanderList.map((n) => <li key={n}>{n}</li>)}</ul>
        ) : <p className="text-xs italic text-slate-500">Not recorded in the catalogue.</p>}
      </Section>
      <Section title="Record">
        <dl className="grid grid-cols-[84px_1fr] gap-x-3 gap-y-1.5 text-[12.5px]">
          <dt className="text-slate-400">Outcome</dt><dd className="text-slate-200">{b.winners.length ? `${b.winners.join(', ')} victory` : <span className="italic text-slate-500">Not recorded in the catalogue</span>}</dd>
          {b.wars.length > 1 && <><dt className="text-slate-400">Part of</dt><dd className="text-slate-200">{b.wars.join(' · ')}</dd></>}
          <dt className="text-slate-400">Location</dt><dd className="tabular-nums text-slate-200">{b.lat.toFixed(2)}° N, {Math.abs(b.lon).toFixed(2)}° {b.lon < 0 ? 'W' : 'E'}</dd>
          <dt className="text-slate-400">Type</dt><dd className="text-slate-200">{type?.glyph} {type?.name}</dd>
        </dl>
      </Section>
      <p className="border-t border-white/[0.07] pt-3 text-[11px] leading-relaxed text-slate-500">
        Catalogue entry from Wikidata (CC0). Forces, casualties and analysis are not shown because no checked figures are bundled for this battle; follow the links for sources.
      </p>
    </div>
  );
}

function DossierHeader({ b, isMobile, collapsed, onToggle, dragControls }) {
  const era = ERA_BY_ID[b.era];
  const type = TYPE_BY_ID[b.type];
  return (
    <div>
      <div className="flex items-start gap-3">
        <div
          className={`min-w-0 flex-1 ${isMobile ? 'touch-none' : ''}`}
          onClick={isMobile ? onToggle : undefined}
          onPointerDown={isMobile && dragControls ? (e) => dragControls.start(e) : undefined}
        >
          <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.16em]">
            <span className="rounded px-1.5 py-[3px] text-slate-950" style={{ background: era.color }} title={era.name}>{era.short}</span>
            <span className="px-1 text-slate-400">{type?.glyph} {type?.name}</span>
            {b.decisive && <span className="rounded border border-gold/50 px-1.5 py-[2px] text-gold">Decisive</span>}
            {b.tier === 'catalog' && <span className="rounded border border-white/20 px-1.5 py-[2px] text-slate-400">Catalogue</span>}
          </div>
          <h2 className="mt-2 font-display text-[28px] font-semibold leading-[1.05] text-slate-50 sm:text-[32px]">{b.name}</h2>
          {b.altNames.length > 0 && <div className="mt-1 truncate font-display text-[15px] italic text-slate-400">{b.altNames.join(' · ')}</div>}
          <div className="mt-1.5 text-[12.5px] text-slate-300">{formatRange(b.startDate, b.endDate, b.datePrecision)}{b.war && <> · <span className="text-slate-400">{b.war}</span></>}</div>
          {b.tier !== 'catalog' && <div className="mt-2.5"><OutcomeBadge b={b} /></div>}
        </div>
        <div className="flex shrink-0 flex-col gap-1.5">
          <CloseButton onClick={closeBattle} label="Close dossier" />
          {isMobile && (
            <button className="icon-btn" onClick={onToggle} aria-label={collapsed ? 'Expand dossier' : 'Collapse dossier'} aria-expanded={!collapsed}>
              <Icon name={collapsed ? 'up' : 'down'} size={17} />
            </button>
          )}
        </div>
      </div>
      <div className="mt-3.5"><Actions b={b} /></div>
    </div>
  );
}

export default function Dossier() {
  const selectedId = useStore((s) => s.selectedId);
  const viewMode = useStore((s) => s.viewMode);
  const isMobile = useStore((s) => s.isMobile);
  const collapsed = useStore((s) => s.dossierCollapsed);
  const setCollapsed = useStore((s) => s.setDossierCollapsed);
  const dragControls = useDragControls();
  const b = selectedId ? getBattle(selectedId) : null;
  const visible = Boolean(b) && viewMode === 'map';

  if (isMobile) {
    return (
      <AnimatePresence>
        {visible && (
          <motion.aside
            key="sheet"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', stiffness: 300, damping: 34 }}
            drag="y"
            dragListener={false}
            dragControls={dragControls}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={0.2}
            onDragEnd={(_, info) => {
              if (info.offset.y > 60) setCollapsed(true);
              else if (info.offset.y < -60) setCollapsed(false);
            }}
            className="glass-solid sheet pointer-events-auto absolute inset-x-0 bottom-0 z-40 flex flex-col"
            style={{ maxHeight: 'calc(100% - var(--safe-t) - var(--header-h) - var(--gap) - 12px)' }}
            aria-label="Battle dossier"
          >
            <div className="flex-none touch-none" onPointerDown={(e) => dragControls.start(e)} onClick={() => setCollapsed(!collapsed)}>
              <div className="sheet-handle" />
            </div>
            <div className="flex-none px-4 pb-4 pt-2">
              <DossierHeader b={b} isMobile collapsed={collapsed} onToggle={() => setCollapsed(!collapsed)} dragControls={dragControls} />
            </div>
            <motion.div
              initial={false}
              animate={{ height: collapsed ? 0 : 'auto' }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="scrollbar-thin min-h-0 overflow-y-auto overscroll-contain"
              style={{ touchAction: 'pan-y' }}
              onPointerDownCapture={(e) => e.stopPropagation()}
            >
              <div className="px-4 pb-8">
                {b.tier === 'catalog' ? <BriefBody b={b} /> : <DossierBody b={b} />}
              </div>
            </motion.div>
          </motion.aside>
        )}
      </AnimatePresence>
    );
  }

  return (
    <AnimatePresence>
      {visible && (
        <motion.aside
          key={b.id}
          initial={{ x: 40, opacity: 0 }}
          animate={{ x: 0, opacity: collapsed && viewMode === 'ground' ? 0.0 : 1 }}
          exit={{ x: 40, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 280, damping: 30 }}
          className={`glass pointer-events-auto absolute z-30 flex flex-col overflow-hidden ${collapsed && viewMode === 'ground' ? 'pointer-events-none' : ''}`}
          style={{ top: 'var(--below-header)', right: 'calc(var(--gap) + var(--safe-r))', maxHeight: 'calc(100dvh - var(--below-header) - var(--gap) - var(--safe-b))', width: 'var(--dossier-w)' }}
          aria-label="Battle dossier"
        >
          <div className="flex-none border-b border-white/[0.07] p-5 pb-4">
            <DossierHeader b={b} />
          </div>
          <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-6 pt-1">
            {b.tier === 'catalog' ? <BriefBody b={b} /> : <DossierBody b={b} />}
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
