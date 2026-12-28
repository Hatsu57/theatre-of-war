import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { REPLAYS } from '../data/replays.js';
import { BATTLE_BY_ID } from '../data/battles/index.js';
import { COLORS } from '../data/eras.js';
import { useStore } from '../store/useStore.js';
import { project, heightAtWorld } from '../utils/geo.js';
import { exitTacticalReplay } from '../utils/actions.js';
import { audio } from '../audio/engine.js';
import Diorama from './diorama/Diorama.jsx';
import { Icon } from './Overlays.jsx';
import { useCommentary } from './commentary.js';

const R = 1.1; // half-size of the board in world units

export function ReplayBoard() {
  const replayState = useStore((s) => s.replay);
  const viewMode = useStore((s) => s.viewMode);
  const isMobile = useStore((s) => s.isMobile);
  const id = replayState?.battleId;
  const replay = id ? REPLAYS[id] : null;
  const battle = id ? BATTLE_BY_ID[id] : null;
  const phase = replayState?.phase || 0;

  // The diorama sits on a plinth just above the highest relief under its footprint.
  const origin = useMemo(() => {
    if (!battle) return null;
    const [x, z] = project(battle.lon, battle.lat);
    let top = 0;
    for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) {
      top = Math.max(top, heightAtWorld(x + (i / 4) * R * 1.2, z + (j / 4) * R * 1.2));
    }
    return [x, top + 0.08, z];
  }, [battle]);

  if (!replay || !battle || !origin || viewMode !== 'replay') return null;
  return (
    <group position={origin}>
      <Diorama key={id} replay={replay} battle={battle} phase={phase} isMobile={isMobile} />
    </group>
  );
}

const fmt = (r) => (!r ? null : r[0] === r[1] || r[1] < r[0] * 1.04 ? r[1].toLocaleString('en-US') : `${r[0].toLocaleString('en-US')} – ${r[1].toLocaleString('en-US')}`);

/** The two sides at a glance while the commentator introduces them: commander, strength, and the balance between them. */
function Forces({ battle }) {
  const side = (k, color, right) => {
    const f = battle.forces?.[k], c = battle.commanders?.[k]?.[0];
    return (
      <div className={`min-w-0 flex-1 ${right ? 'text-right' : ''}`}>
        <div className="truncate font-display text-[17px] font-semibold" style={{ color }}>{battle.belligerents[k][0].replace(/\s*\([^)]*\)/g, '')}</div>
        {c && !/^(-|unknown)/i.test(c) && <div className="truncate text-[12.5px] text-slate-300">{c}</div>}
        {f && <div className="mt-0.5 text-[13px] tabular-nums text-slate-100">{fmt(f)}{battle.forces.unit ? ` ${battle.forces.unit}` : ''}</div>}
      </div>
    );
  };
  const m = (f) => (f ? (f[0] + f[1]) / 2 : 0), a = m(battle.forces?.sideA), b = m(battle.forces?.sideB);
  return (
    <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="glass fixed left-1/2 top-[var(--below-header)] w-[min(560px,92vw)] px-5 py-3" style={{ x: '-50%' }}>
      <div className="flex items-start gap-6">{side('sideA', COLORS.sideA)}{side('sideB', COLORS.sideB, true)}</div>
      {a > 0 && b > 0 && (
        <div className="mt-2 flex h-1.5 gap-0.5 overflow-hidden rounded-full" title="Balance of strength, taking the middle of the estimates">
          <span style={{ width: `${(a / (a + b)) * 100}%`, background: COLORS.sideA }} /><span className="flex-1" style={{ background: COLORS.sideB }} />
        </div>
      )}
    </motion.div>
  );
}

/** Captions and step / play controls for the replay. */
export function ReplayHUD() {
  const replayState = useStore((s) => s.replay);
  const setPhase = useStore((s) => s.setReplayPhase);
  const setPlaying = useStore((s) => s.setReplayPlaying);
  const isMobile = useStore((s) => s.isMobile);
  const cinematic = useStore((s) => s.cinematic);
  const setCinematic = useStore((s) => s.setCinematic);
  const id = replayState?.battleId;
  const replay = id ? REPLAYS[id] : null;
  const battle = id ? BATTLE_BY_ID[id] : null;
  const phase = replayState?.phase || 0;
  const playing = replayState?.playing;
  const n = replay?.phases.length || 0;
  const commentator = useStore((s) => s.commentator);
  const setCommentator = useStore((s) => s.setCommentator);
  const talk = useCommentary(battle, replay);

  useEffect(() => {
    if (!replay) return undefined;
    audio.tension(true);
    return () => audio.tension(false);
  }, [replay]);

  useEffect(() => {
    if (replay) audio.phaseHit();
  }, [phase, replay]);

  useEffect(() => {
    if (!replay || !playing || commentator) return undefined; // the commentator turns the pages
    const t = setTimeout(() => {
      if (phase < n - 1) setPhase(phase + 1);
      else setPlaying(false);
    }, phase === 0 ? 5200 : 7000);
    return () => clearTimeout(t);
  }, [replay, playing, phase, n, setPhase, setPlaying, commentator]);

  // The full caption opens on demand and folds away when the phase changes.
  const [more, setMore] = useState(false);
  useEffect(() => setMore(false), [phase]);

  if (!replay || !battle) return null;
  const ph = replay.phases[phase];
  const go = (p) => { setPlaying(false); setPhase(Math.max(0, Math.min(n - 1, p))); };
  const playToggle = () => { if (!playing && phase === n - 1) { setPhase(0); talk.restart(); setPlaying(true); } else setPlaying(!playing); };
  const last = phase === n - 1;

  const transport = (
    <div className="flex flex-none items-center gap-1.5">
      <button className="icon-btn" onClick={() => go(phase - 1)} disabled={phase === 0} aria-label="Previous phase" title="Previous phase (←)"><Icon name="prev" size={17} /></button>
      <button className={`icon-btn !rounded-full ${playing ? 'hud-btn-active' : '!border-gold/50 !text-gold-soft'}`} onClick={playToggle} aria-label={playing ? 'Pause' : last ? 'Replay from the start' : 'Play'} title="Play / pause (Space)">
        <Icon name={playing ? 'pause' : last ? 'restart' : 'play'} size={16} />
      </button>
      <button className="icon-btn" onClick={() => go(phase + 1)} disabled={last} aria-label="Next phase" title="Next phase (→)"><Icon name="next" size={17} /></button>
    </div>
  );
  const camBtn = (
    <button className={`hud-btn ${isMobile ? '!px-3' : ''} ${cinematic ? 'hud-btn-active' : ''}`} onClick={() => setCinematic(!cinematic)} aria-pressed={cinematic} title="Director camera: follows the fighting. Drag or scroll to take over.">
      <Icon name="camera" size={16} /><span>{cinematic ? 'Director' : 'Free cam'}</span>
    </button>
  );
  const voiceBtn = (
    <button className={`hud-btn ${isMobile ? '!px-3' : ''} ${commentator ? 'hud-btn-active' : ''}`} onClick={() => setCommentator(!commentator)} aria-pressed={commentator} aria-label={commentator ? 'Commentator on' : 'Commentator off'} title={commentator ? 'Commentator on: only the voice is heard. Switch off to hear the battle.' : 'Commentator: explains the battle as it is fought'}>
      <Icon name="voice" size={16} />{!isMobile && <span>Commentator</span>}
    </button>
  );
  const said = commentator && talk.ready ? talk.text : ph.caption;
  const moreBtn = (
    <button className={`hud-btn ${more ? 'hud-btn-active' : ''}`} onClick={() => setMore(!more)} aria-expanded={more} data-more>{more ? 'Less' : 'More'}</button>
  );
  const dots = (
    <div className="flex items-center gap-1" role="group" aria-label="Phases">
      {replay.phases.map((p, i) => (
        <button key={i} title={p.title} onClick={() => go(i)} aria-label={`Phase ${i + 1}: ${p.title}`} aria-current={i === phase ? 'step' : undefined} className="group flex h-6 flex-1 items-center">
          <span className={`block h-1 w-full rounded-full transition-colors duration-300 ${i === phase ? 'bg-gold' : i < phase ? 'bg-gold/45' : 'bg-white/15 group-hover:bg-white/30'}`} />
        </button>
      ))}
    </div>
  );
  const legend = (
    <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[11px] text-slate-400">
      <span>Tactical replay · {battle.name} · scale ≈ {replay.scaleKm} km across</span>
      <span className="flex items-center gap-3 text-slate-300">
        <span className="flex items-center gap-1.5"><i className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: COLORS.sideA }} />{battle.belligerents.sideA[0]}</span>
        <span className="flex items-center gap-1.5"><i className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: COLORS.sideB }} />{battle.belligerents.sideB[0]}</span>
      </span>
    </div>
  );
  const heading = (
    <div className="flex items-baseline gap-2">
      <span className="flex-none text-[11px] font-semibold tabular-nums text-gold/70">{phase + 1}/{n}</span>
      <span className={`font-display text-[19px] font-semibold leading-tight text-gold-soft ${isMobile ? 'line-clamp-2' : 'truncate'}`}>{ph.title}</span>
      {!isMobile && ph.time && <span className="flex-none text-[10.5px] uppercase tracking-wider text-slate-400">{ph.time}</span>}
    </div>
  );

  if (isMobile) {
    return (
      <motion.div
        initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 30, opacity: 0 }}
        className="glass-solid sheet pointer-events-auto absolute inset-x-0 bottom-0 z-30 px-4 pt-3"
        aria-label="Tactical replay controls"
      >
        <div className="flex items-start gap-3">
          <AnimatePresence mode="wait">
            <motion.div key={phase} className="min-w-0 flex-1" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
              {heading}
              {ph.time && <div className="mt-0.5 text-[10.5px] uppercase tracking-wider text-slate-400">{ph.time}</div>}
            </motion.div>
          </AnimatePresence>
          <button className="icon-btn flex-none" onClick={exitTacticalReplay} aria-label="Exit replay"><Icon name="close" size={17} /></button>
        </div>
        <p className={`mt-1.5 text-[13.5px] leading-snug text-slate-200 ${more ? 'scrollbar-thin max-h-[30vh] overflow-y-auto' : 'line-clamp-4 min-h-[2.6em]'}`} onClick={() => setMore(!more)} style={{ touchAction: 'pan-y' }} aria-live="off">{more ? ph.caption : said}</p>
        {more && legend}
        <div className="mt-1">{dots}</div>
        <div className="flex items-center justify-between gap-2 pb-3 pt-1">
          {transport}
          <div className="flex items-center gap-1.5">{moreBtn}{voiceBtn}{camBtn}</div>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ y: 30, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: 30, opacity: 0 }}
      className="pointer-events-none absolute inset-x-0 bottom-0 z-30 flex justify-center px-3"
      style={{ paddingBottom: 'calc(var(--gap) + var(--safe-b))' }}
    >
      {commentator && talk.opening && playing && <Forces battle={battle} />}
      <div className="glass pointer-events-auto w-full max-w-[940px] px-4 pb-2 pt-3" aria-label="Tactical replay controls">
        <div className="flex items-center gap-4">
          {transport}
          <div className="min-w-0 flex-1">
            <AnimatePresence mode="wait">
              <motion.div key={phase} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
                {heading}
              </motion.div>
            </AnimatePresence>
          </div>
          <div className="flex flex-none items-center gap-1.5">
            {moreBtn}
            {voiceBtn}
            {camBtn}
            <button className="hud-btn" onClick={exitTacticalReplay} aria-label="Exit replay" title="Exit replay (Esc)"><Icon name="close" size={15} /> Exit</button>
          </div>
        </div>
        {!more && <p className="mt-1.5 line-clamp-3 min-h-[2.8em] text-[14.5px] leading-snug text-slate-100">{said}</p>}
        <AnimatePresence initial={false}>
          {more && (
            <motion.div key="more" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2 }} className="overflow-hidden">
              <p className="mt-2 text-[14px] leading-relaxed text-slate-200">{ph.caption}</p>
              {legend}
            </motion.div>
          )}
        </AnimatePresence>
        <div className="mt-1.5">{dots}</div>
      </div>
    </motion.div>
  );
}
