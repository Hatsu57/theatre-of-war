// Full graphics settings, laid out like a game's video options.
import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useStore } from '../store/useStore.js';
import { GFX_GROUPS, PRESET_NAMES, PRESETS, presetOf, gpuName, isIntegratedGpu } from '../render/gfx.js';
import { GpuSteps } from './PerfOverlay.jsx';
import { CloseButton, useEscape } from './Overlays.jsx';

function Row({ item, value, onChange }) {
  return (
    <div className="grid gap-x-5 gap-y-2 border-b border-white/[0.06] py-3.5 last:border-b-0 sm:grid-cols-[180px_1fr]">
      <div className="pt-1 text-[13px] font-medium text-slate-200">{item.label}</div>
      <div className="min-w-0">
        {item.type === 'range' ? (
          <div className="flex items-center gap-3">
            <input type="range" min={item.min} max={item.max} step={item.step} value={value} onChange={(e) => onChange(+e.target.value)} className="gold-range flex-1" aria-label={item.label} />
            <span className="w-12 text-right text-[12px] tabular-nums text-gold-soft">{value}{item.unit}</span>
          </div>
        ) : (
          <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={item.label}>
            {item.options.map(([v, l]) => (
              <button key={v} role="radio" aria-checked={String(value) === String(v)} onClick={() => onChange(v)} className={`chip !rounded-md ${String(value) === String(v) ? 'chip-on' : ''}`}>{l}</button>
            ))}
          </div>
        )}
        <p className="mt-1.5 text-[11.5px] leading-snug text-slate-500">{item.hint}</p>
      </div>
    </div>
  );
}

export default function GraphicsPanel() {
  const open = useStore((s) => s.gfxOpen);
  const setOpen = useStore((s) => s.setGfxOpen);
  const gfx = useStore((s) => s.gfx);
  const commitGfx = useStore((s) => s.commitGfx);
  // Edits go into a draft; nothing changes on screen until "Apply settings" is pressed.
  const [draft, setDraft] = useState(gfx);
  const [appliedAt, setAppliedAt] = useState(0);
  useEffect(() => { if (open) { setDraft(gfx); setAppliedAt(0); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const [tab, setTab] = useState(GFX_GROUPS[0].id);
  const gpu = useMemo(() => (open ? gpuName() : ''), [open]);
  const preset = presetOf(draft);
  const dirty = Object.keys({ ...gfx, ...draft }).some((k) => String(gfx[k]) !== String(draft[k]));
  const group = GFX_GROUPS.find((g) => g.id === tab) || GFX_GROUPS[0];
  const close = () => setOpen(false);
  const apply = () => { commitGfx(draft); setAppliedAt(Date.now()); };
  const applyAndClose = () => { commitGfx(draft); setOpen(false); };
  useEscape(open, close);
  useEffect(() => { if (!appliedAt) return undefined; const t = setTimeout(() => setAppliedAt(0), 2200); return () => clearTimeout(t); }, [appliedAt]);
  return (
    <AnimatePresence>
      {open && (
        <motion.div key="gfx" className="scrim z-[80]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={close}>
          <motion.div
            className="glass-solid flex h-[min(760px,calc(100dvh-24px))] w-full max-w-[960px] flex-col overflow-hidden"
            initial={{ y: 16, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 16, opacity: 0 }} transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Graphics settings"
          >
            <div className="flex flex-none items-start justify-between gap-4 border-b border-white/[0.07] px-5 pb-4 pt-5 sm:px-6">
              <div className="min-w-0">
                <h2 className="panel-title">Graphics settings</h2>
                <p className="mt-1 text-[12px] leading-snug text-slate-500">
                  Choose your settings, then press Apply. They are saved on this device.
                  <span className="mt-0.5 block truncate text-slate-600" title={gpu}>{gpu ? `GPU: ${gpu}` : 'GPU details hidden by the browser'}</span>
                  {/nvidia|geforce|radeon rx/i.test(gpu) && <span className="block text-emerald-300">Your gaming card is drawing this website.</span>}
                  <span className="block text-slate-600">Version {typeof __TOW_BUILD__ !== 'undefined' ? __TOW_BUILD__ : 'dev'}</span>
                </p>
              </div>
              <CloseButton onClick={close} label="Close graphics settings" />
            </div>
            {isIntegratedGpu(gpu) && (
              <div className="flex-none border-b border-amber-400/25 bg-amber-400/[0.08] px-5 py-3 text-[12px] leading-snug text-amber-100 sm:px-6">
                <b>This is the integrated graphics chip, not a gaming card.</b> If your computer has an NVIDIA or AMD card, the browser is not using it. That alone can cut the frame rate several times over. To switch:
                <div className="mt-1 text-amber-100/90"><GpuSteps /></div>
              </div>
            )}
            <div className="flex flex-none flex-wrap items-center gap-2 border-b border-white/[0.07] px-5 py-3 sm:px-6">
              <span className="label mr-1">Preset</span>
              {PRESET_NAMES.map(([id, name]) => (
                <button key={id} onClick={() => setDraft({ ...PRESETS[id] })} aria-pressed={preset === id} className={`hud-btn !min-h-[34px] ${preset === id ? 'hud-btn-active' : ''}`}>{name}</button>
              ))}
              {preset === 'custom' && <span className="ml-1 flex items-center gap-1.5 text-[12px] text-gold-soft"><i className="h-1.5 w-1.5 rounded-full bg-gold" />Custom</span>}
            </div>
            <div className="flex min-h-0 flex-1 flex-col md:flex-row">
              <nav className="no-scrollbar flex flex-none gap-1 overflow-x-auto border-b border-white/[0.07] px-4 py-2 md:w-56 md:flex-col md:overflow-visible md:border-b-0 md:border-r md:px-3 md:py-3" aria-label="Setting groups">
                {GFX_GROUPS.map((g) => (
                  <button key={g.id} onClick={() => setTab(g.id)} aria-current={tab === g.id ? 'page' : undefined}
                    className={`flex min-h-[38px] flex-none items-center whitespace-nowrap rounded-lg px-3 text-left text-[13px] transition-colors md:w-full ${tab === g.id ? 'bg-gold/[0.12] text-gold-soft shadow-[inset_2px_0_0_#D4AF37]' : 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-200'}`}>
                    {g.title}
                  </button>
                ))}
              </nav>
              <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-1 sm:px-6" style={{ touchAction: 'pan-y' }}>
                {group.items.map((it) => <Row key={it.id} item={it} value={draft[it.id]} onChange={(v) => setDraft((d) => ({ ...d, [it.id]: v }))} />)}
              </div>
            </div>
            <div className="flex flex-none flex-wrap items-center justify-end gap-2 border-t border-white/[0.07] px-5 py-3 sm:px-6" style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }}>
              <span className="mr-auto w-full text-[12px] sm:w-auto" role="status" aria-live="polite">
                {appliedAt ? <span className="text-emerald-300">Settings applied</span>
                  : dirty ? <span className="text-gold-soft">You have changes that are not applied yet</span>
                  : <span className="text-slate-500">No changes</span>}
              </span>
              <button onClick={() => setDraft(gfx)} disabled={!dirty} className="hud-btn !min-h-[38px] disabled:opacity-40"><span className="sm:hidden">Undo</span><span className="hidden sm:inline">Undo changes</span></button>
              <button onClick={close} className="hud-btn !min-h-[38px]">{dirty ? 'Cancel' : 'Close'}</button>
              <button onClick={apply} disabled={!dirty} className="hud-btn !hidden !min-h-[38px] disabled:opacity-40 sm:!inline-flex">Apply</button>
              <button onClick={applyAndClose} className="btn-primary !min-h-[38px] px-4 !text-[13px]">Apply settings</button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
