import { AnimatePresence, motion } from 'framer-motion';
import { getBattle } from '../data/catalog.js';
import { ERA_BY_ID, BATTLE_TYPES } from '../data/eras.js';
import { useStore } from '../store/useStore.js';
import { formatRange } from '../utils/format.js';
import { importanceOf, importanceLabel } from '../utils/importance.js';

const GLYPH = Object.fromEntries(BATTLE_TYPES.map((t) => [t.id, t.glyph]));

export default function Tooltip() {
  const hovered = useStore((s) => s.hovered);
  const viewMode = useStore((s) => s.viewMode);
  const b = hovered ? getBattle(hovered.id) : null;
  const show = b && viewMode === 'map';
  const isMobile = useStore((s) => s.isMobile);
  const w = typeof window !== 'undefined' ? window.innerWidth : 1200;
  const h = typeof window !== 'undefined' ? window.innerHeight : 800;
  // Flip to the left of the cursor near the right edge, and keep clear of the bottom edge.
  const left = hovered ? (hovered.x + 312 > w ? Math.max(8, hovered.x - 312) : hovered.x + 18) : 0;
  const top = hovered ? Math.min(Math.max(8, hovered.y - 14), h - 230) : 0;
  const brief = b && b.tier === 'catalog';
  const outcome = b && !brief && (b.outcome === 'inconclusive' ? 'Inconclusive' : `${b.belligerents[b.outcome][0]} victory`);

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          key={b.id}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.12 }}
          className="glass-solid pointer-events-none fixed z-50 w-[296px] !rounded-xl p-3.5"
          style={{ left, top }}
          role="tooltip"
        >
          <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.16em]" style={{ color: ERA_BY_ID[b.era].color }}>
            <span>{GLYPH[b.type]}</span><span>{ERA_BY_ID[b.era].short}</span>
            <span className="ml-auto flex items-center gap-1 text-gold-soft" title="Star brightness: troops, casualties, decisiveness and coverage across Wikipedia language editions">
              ✦ {importanceLabel(importanceOf(b))}
            </span>
          </div>
          <div className="mt-1 font-display text-[21px] font-semibold leading-tight text-slate-50">{b.name}</div>
          <div className="mt-0.5 text-[11.5px] text-slate-300">{formatRange(b.startDate, b.endDate, b.datePrecision)}</div>
          <div className="mt-1 text-[11px] italic text-slate-400">{b.war}</div>
          {brief ? (
            <>
              {b.participants.length > 0 && <div className="mt-1.5 text-xs text-slate-200">{b.participants.slice(0, 4).join(' · ')}</div>}
              {b.desc && <div className="mt-1 line-clamp-3 text-[11.5px] text-slate-400">{b.desc}</div>}
              <div className="mt-2 border-t border-white/[0.07] pt-1.5 text-[10.5px] text-slate-500">Catalogue entry{b.sitelinks ? ` · on ${b.sitelinks} Wikipedia${b.sitelinks === 1 ? '' : 's'}` : ''} · {isMobile ? 'tap' : 'click'} for the brief</div>
            </>
          ) : (
            <>
              <div className="mt-1.5 text-xs text-slate-200">
                <span className="text-[#e9a08f]">{b.belligerents.sideA.join(', ')}</span>
                <span className="mx-1 text-slate-500">vs</span>
                <span className="text-[#9dbbe6]">{b.belligerents.sideB.join(', ')}</span>
              </div>
              <div className="mt-1.5 text-xs font-medium text-gold-soft">⚑ {outcome}{b.decisive ? ' · decisive' : ''}</div>
              <div className="mt-2 border-t border-white/[0.07] pt-1.5 text-[10.5px] text-slate-500">{isMobile ? 'Tap' : 'Click'} for the full dossier</div>
            </>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
