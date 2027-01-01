// The soldiers' gallery: every people and era, each man built and photographed in Blender.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Icon, Modal } from './Overlays.jsx';
import { useStore } from '../store/useStore.js';
import { ERAS, ERA_BY_ID } from '../data/eras.js';
import { SOLDIERS, SOLDIER_BY_ID, PEOPLES, TYPES, portrait, fullPicture, soldiersOf, othersOf } from '../data/soldiers.js';

const when = (y) => (y < 1700 ? `about ${y}` : `${y}`);

function Card({ s, onClick, small = false }) {
  const era = ERA_BY_ID[s.era];
  return (
    <button onClick={onClick} className="group relative overflow-hidden rounded-xl border border-white/[0.08] bg-black/40 text-left transition-colors hover:border-gold/60 focus-visible:border-gold" aria-label={`${s.name}, ${when(s.year)}`}>
      <img src={portrait(s)} alt="" loading="lazy" decoding="async" width="800" height="888" className="aspect-[9/10] w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]" />
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/70 to-transparent px-3 pb-2.5 pt-10">
        <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-300"><i className="inline-block h-1.5 w-1.5 rounded-full" style={{ background: era.color }} />{when(s.year)}</div>
        <div className={`mt-0.5 font-display font-semibold leading-tight text-slate-50 ${small ? 'text-[15px]' : 'text-[17px]'}`}>{s.name}</div>
      </div>
    </button>
  );
}

function One({ s, list, show }) {
  const [face, setFace] = useState(false), i = list.findIndex((x) => x.id === s.id), step = (d) => show(list[(i + d + list.length) % list.length].id), era = ERA_BY_ID[s.era];
  useEffect(() => {
    const key = (e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.stopPropagation(); e.preventDefault(); step(e.key === 'ArrowRight' ? 1 : -1); } };
    window.addEventListener('keydown', key, true); return () => window.removeEventListener('keydown', key, true);
  });
  return (
    <div className="grid gap-5 sm:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      <div className="relative overflow-hidden rounded-xl border border-white/[0.08] bg-black">
        <img key={s.id + face} src={face ? portrait(s) : fullPicture(s)} alt={`${s.name}, ${when(s.year)}`} className={`mx-auto max-h-[68vh] w-full ${face ? 'aspect-[9/10] object-contain' : s.type === 'horse' ? 'aspect-[43/50] object-contain' : 'aspect-[2/3] object-contain'}`} />
        <button className="icon-btn absolute left-2 top-1/2 -translate-y-1/2" onClick={() => step(-1)} aria-label="Previous soldier"><Icon name="prev" size={18} /></button>
        <button className="icon-btn absolute right-2 top-1/2 -translate-y-1/2" onClick={() => step(1)} aria-label="Next soldier"><Icon name="next" size={18} /></button>
      </div>
      <div className="flex flex-col">
        <div className="text-[11px] font-semibold uppercase tracking-[0.16em]" style={{ color: era.color }}>{era.name}</div>
        <h3 className="mt-1.5 font-display text-[30px] font-semibold leading-[1.05] text-slate-50">{s.name}</h3>
        <div className="mt-1.5 text-[13px] text-slate-400">{s.people} · {when(s.year)}</div>
        <p className="mt-4 text-[14.5px] leading-relaxed text-slate-200">{s.text}</p>
        <div className="mt-5 flex flex-wrap gap-2">
          <button className="hud-btn" onClick={() => setFace(!face)}><Icon name="eye" size={15} /> {face ? 'Whole figure' : 'Close up'}</button>
          <button className="hud-btn" onClick={() => show(true)}><Icon name="layers" size={15} /> All soldiers</button>
        </div>
        <p className="mt-auto pt-5 text-[11.5px] leading-relaxed text-slate-500">A typical soldier, not a portrait of a real person. Dress and arms differed from man to man. Modelled and rendered in Blender.</p>
      </div>
    </div>
  );
}

export default function Soldiers() {
  const open = useStore((s) => s.soldiersOpen), setOpen = useStore((s) => s.setSoldiersOpen);
  const [era, setEra] = useState(null), [people, setPeople] = useState(''), [type, setType] = useState(null), top = useRef(null);
  const list = useMemo(() => SOLDIERS.filter((s) => (!era || s.era === era) && (!people || s.people === people) && (!type || s.type === type)), [era, people, type]);
  const s = typeof open === 'string' ? SOLDIER_BY_ID[open] : null;
  const eras = ERAS.filter((e) => SOLDIERS.some((x) => x.era === e.id));
  useEffect(() => { if (top.current?.parentElement) top.current.parentElement.scrollTop = 0; }, [open]);
  return (
    <Modal open={Boolean(open)} onClose={() => setOpen(s && !useStore.getState().selectedId ? true : null)} title="Soldiers of every age" subtitle={s ? null : `${SOLDIERS.length} soldiers, horsemen and officers from 120 AD to 1944`} z="z-[72]" className="max-w-5xl">
      <div ref={top} className="hidden" />
      {s ? <One s={s} list={list.some((x) => x.id === s.id) ? list : SOLDIERS} show={setOpen} /> : (
        <>
          <div className="mb-2 flex flex-wrap items-center gap-1.5">
            <button className={`chip ${!type ? '!border-gold/70 !text-gold-soft' : ''}`} onClick={() => setType(null)} aria-pressed={!type}>Everyone</button>
            {TYPES.map(([k, name]) => <button key={k} className={`chip gap-1.5 ${type === k ? '!border-gold/70 !text-gold-soft' : ''}`} aria-pressed={type === k} onClick={() => setType(type === k ? null : k)}>{name}<span className="text-slate-500">{SOLDIERS.filter((x) => x.type === k).length}</span></button>)}
          </div>
          <div className="mb-4 flex flex-wrap items-center gap-1.5">
            <button className={`chip ${!era ? '!border-gold/70 !text-gold-soft' : ''}`} onClick={() => setEra(null)} aria-pressed={!era}>All eras</button>
            {eras.map((e) => <button key={e.id} className={`chip gap-1.5 ${era === e.id ? '!border-gold/70 !text-gold-soft' : ''}`} aria-pressed={era === e.id} onClick={() => setEra(era === e.id ? null : e.id)}><i className="inline-block h-1.5 w-1.5 rounded-full" style={{ background: e.color }} />{e.short}</button>)}
            <select value={people} onChange={(e) => setPeople(e.target.value)} aria-label="People" className="ml-auto min-h-[34px] rounded-lg border border-white/15 bg-[#0d131d] px-2.5 text-[13px] text-slate-200">
              <option value="">All peoples</option>{PEOPLES.map((p) => <option key={p}>{p}</option>)}
            </select>
          </div>
          {list.length ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{list.map((x) => <Card key={x.id} s={x} onClick={() => setOpen(x.id)} />)}</div>
            : <p className="py-10 text-center text-sm text-slate-400">Nobody of this kind in this era. <button className="text-gold-soft underline" onClick={() => { setEra(null); setPeople(''); setType(null); }}>Show all</button></p>}
        </>
      )}
    </Modal>
  );
}

/** In a battle's dossier: a soldier like those of each side. */
export function SoldiersOfBattle({ b }) {
  const setOpen = useStore((s) => s.setSoldiersOpen), pair = useMemo(() => (b.type === 'naval' ? [] : soldiersOf(b)), [b]), men = pair.filter((s, i) => s && pair.indexOf(s) === i), others = useMemo(() => (b.type === 'naval' ? [] : othersOf(b)), [b]);
  if (!men.length && !others.length) return null;
  return (
    <>
      {men.length > 0 && <div className="grid grid-cols-2 gap-2.5">{men.map((s) => <Card key={s.id} s={s} small onClick={() => setOpen(s.id)} />)}</div>}
      {others.length > 0 && <div className={`grid grid-cols-2 gap-2.5 ${men.length ? 'mt-2.5' : ''}`}>{others.map((s) => <Card key={s.id} s={s} small onClick={() => setOpen(s.id)} />)}</div>}
      <button className="mt-2.5 text-[12px] text-gold-soft hover:underline" onClick={() => setOpen(true)}>See soldiers of every age</button>
    </>
  );
}
export const hasSoldiers = (b) => b.type !== 'naval' && (soldiersOf(b).some(Boolean) || othersOf(b).length > 0);
