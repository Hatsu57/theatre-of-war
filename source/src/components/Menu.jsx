// Title screen, menu (Esc or ☰) and the farewell screen shown after "Exit".
import { AnimatePresence, motion } from 'framer-motion';
import { Icon, Modal } from './Overlays.jsx';
import { REPLAYS } from '../data/replays.js';
import { useStore } from '../store/useStore.js';
import { audio } from '../audio/engine.js';
import { BATTLES } from '../data/battles/index.js';
import { CATALOG } from '../data/catalog.js';
import { closeBattle, exitGroundView, exitTacticalReplay } from '../utils/actions.js';

function Slider({ label, value, onChange }) {
  return (
    <label className="grid grid-cols-[108px_1fr_36px] items-center gap-3 text-[13px] text-slate-300">
      <span>{label}</span>
      <input type="range" min={0} max={1} step={0.01} value={value} onChange={(e) => onChange(parseFloat(e.target.value))} className="gold-range" aria-label={label} />
      <span className="text-right text-xs tabular-nums text-slate-500">{Math.round(value * 100)}</span>
    </label>
  );
}

function Group({ title, action, children }) {
  return (
    <section className="rounded-xl border border-white/[0.07] bg-white/[0.025] p-4">
      <div className="mb-3 flex min-h-[28px] items-center justify-between gap-3">
        <h3 className="eyebrow">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Settings() {
  const setGfxOpen = useStore((s) => s.setGfxOpen);
  const mapStyle = useStore((s) => s.mapStyle);
  const setMapStyle = useStore((s) => s.setMapStyle);
  const volume = useStore((s) => s.volume);
  const setVolume = useStore((s) => s.setVolume);
  const musicVolume = useStore((s) => s.musicVolume);
  const setMusicVolume = useStore((s) => s.setMusicVolume);
  const sfxVolume = useStore((s) => s.sfxVolume);
  const voiceVolume = useStore((s) => s.voiceVolume);
  const setVoiceVolume = useStore((s) => s.setVoiceVolume);
  const setSfxVolume = useStore((s) => s.setSfxVolume);
  const muted = useStore((s) => s.muted);
  const setMuted = useStore((s) => s.setMuted);
  return (
    <div className="space-y-3">
      <Group title="Map style">
        <div className="grid grid-cols-2 gap-1 rounded-lg border border-white/[0.08] bg-black/25 p-1" role="radiogroup" aria-label="Map style">
          {[['atlas', 'Dark atlas'], ['satellite', 'Satellite']].map(([id, name]) => (
            <button key={id} role="radio" aria-checked={mapStyle === id} onClick={() => setMapStyle(id)}
              className={`min-h-[36px] rounded-md text-[13px] font-medium transition-colors ${mapStyle === id ? 'bg-gold/20 text-gold-soft shadow-[inset_0_0_0_1px_rgba(212,175,55,0.55)]' : 'text-slate-400 hover:text-slate-200'}`}>{name}</button>
          ))}
        </div>
        <p className="mt-2 text-[12px] leading-snug text-slate-500">{mapStyle === 'atlas' ? 'Night-blue atlas when zoomed out; satellite imagery fades in as you come close.' : 'Satellite imagery at every zoom.'}</p>
      </Group>
      <Group title="Graphics">
        <button className="hud-btn w-full justify-between" onClick={() => setGfxOpen(true)}>
          <span className="flex items-center gap-2"><Icon name="sliders" size={16} /> Graphics settings</span>
          <Icon name="next" size={15} className="text-slate-500" />
        </button>
        <p className="mt-2 text-[12px] leading-snug text-slate-500">Resolution, upscaling, anti-aliasing, shadows, ambient occlusion, global illumination, water, trees, grass and more.</p>
      </Group>
      <Group
        title="Sound"
        action={(
          <button className={`hud-btn !min-h-[30px] !px-2.5 !text-[12px] ${muted ? '' : 'hud-btn-active'}`} aria-pressed={!muted} onClick={async () => { if (muted) { await audio.unlock(); setMuted(false); } else setMuted(true); }}>
            <Icon name={muted ? 'mute' : 'volume'} size={14} /> {muted ? 'Sound off' : 'Sound on'}
          </button>
        )}
      >
        <div className="space-y-2.5">
          <Slider label="Master" value={volume} onChange={setVolume} />
          <Slider label="Music" value={musicVolume} onChange={setMusicVolume} />
          <Slider label="Battle sounds" value={sfxVolume} onChange={setSfxVolume} />
          <Slider label="Commentator" value={voiceVolume} onChange={setVoiceVolume} />
        </div>
        <p className="mt-3 text-[12px] leading-snug text-slate-500">On the map you hear music of the period. Battle sounds play in tactical replays and on a battlefield in Ground View.</p>
      </Group>
    </div>
  );
}

/** Leave the site: stop sound, release the GPU, close the tab if the browser allows it. */
function exitSite() {
  const st = useStore.getState();
  audio.music.stopAll();
  st.setMuted(true);
  st.setMenuOpen(false);
  st.setTitleOpen(false);
  st.setExited(true);
  try { window.close(); } catch { /* not allowed for tabs the user opened */ }
}

function LoadBar() {
  const terrainReady = useStore((s) => s.terrainReady);
  const progress = useStore((s) => s.mapProgress);
  const dataError = useStore((s) => s.dataError);
  const pct = Math.round((terrainReady ? 1 : progress) * 100);
  const stage = dataError ? 'The map data could not be loaded' : terrainReady ? 'The atlas is ready' : progress < 0.8 ? 'Unrolling the maps' : 'Raising the relief';
  return (
    <div className="mx-auto w-full max-w-[300px]" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="Loading the map">
      <div className="relative h-[3px] overflow-hidden rounded-full bg-white/10">
        <div className={`absolute inset-y-0 left-0 rounded-full ${dataError ? 'bg-red-400' : 'bg-gradient-to-r from-gold-dim via-gold to-gold-soft'} transition-[width] duration-700 ease-out-soft`} style={{ width: `${Math.max(4, pct)}%` }} />
        {!terrainReady && !dataError && <div className="shimmer absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/40 to-transparent" />}
      </div>
      <div className={`mt-2.5 flex items-center justify-center gap-2 text-[10.5px] font-medium uppercase tracking-[0.2em] ${dataError ? 'text-red-300' : terrainReady ? 'text-gold-soft' : 'text-slate-400'}`}>
        {terrainReady && <Icon name="star" size={10} />}
        <span>{stage}{!terrainReady && !dataError ? ` · ${pct}%` : ''}</span>
      </div>
      {dataError && <button className="hud-btn mt-3" onClick={() => window.location.reload()}><Icon name="restart" size={15} /> Reload</button>}
    </div>
  );
}

const fade = (delay) => ({ initial: { opacity: 0, y: 10 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.8, delay, ease: [0.22, 1, 0.36, 1] } });

export function TitleScreen() {
  const open = useStore((s) => s.titleOpen);
  const setOpen = useStore((s) => s.setTitleOpen);
  const catalogReady = useStore((s) => s.catalogReady);
  const isMobile = useStore((s) => s.isMobile);
  const setMuted = useStore((s) => s.setMuted);
  const setCredits = useStore((s) => s.setCreditsOpen);
  const setMenu = useStore((s) => s.setMenuOpen);
  const enter = async (withSound) => {
    if (withSound) { const ok = await audio.unlock(); if (ok) setMuted(false); }
    setOpen(false);
  };
  const stats = [
    [BATTLES.length.toLocaleString(), 'Full dossiers'],
    [catalogReady ? CATALOG.length.toLocaleString() : '6,000+', 'Catalogued battles'],
    [Object.keys(REPLAYS).length.toLocaleString(), 'Tactical replays'],
  ];
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[70] overflow-y-auto"
          style={{ background: 'radial-gradient(ellipse at 50% 42%, rgba(11,15,23,0.7) 0%, rgba(8,11,17,0.88) 55%, rgba(4,6,10,0.97) 100%)' }}
          initial={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.9 } }}
        >
          <div className="flex min-h-full flex-col items-center justify-center px-6 text-center" style={{ paddingTop: 'calc(var(--safe-t) + 32px)', paddingBottom: 'calc(var(--safe-b) + 32px)' }}>
            <div className="w-full max-w-xl">
              <motion.div {...fade(0)} className="mx-auto mb-5 flex w-fit items-center gap-4 text-gold">
                <span className="divider-gold block w-16 sm:w-24" />
                <Icon name="star" size={isMobile ? 22 : 26} className="drop-shadow-[0_0_14px_rgba(212,175,55,0.7)]" />
                <span className="divider-gold block w-16 sm:w-24" />
              </motion.div>
              <motion.div {...fade(0.1)} className="eyebrow !tracking-[0.32em]">An interactive atlas of war</motion.div>
              <motion.h1 {...fade(0.2)} className="mt-3 font-display text-[54px] font-semibold leading-[0.95] tracking-[0.01em] text-slate-50 drop-shadow-[0_4px_30px_rgba(0,0,0,0.6)] sm:text-[88px]">Theatre of War</motion.h1>
              <motion.p {...fade(0.35)} className="mt-4 font-display text-[19px] italic leading-snug text-gold-soft sm:text-2xl">Europe, North Africa &amp; the Middle East</motion.p>
              <motion.p {...fade(0.45)} className="mt-1 text-[12px] font-medium uppercase tracking-[0.3em] text-slate-400">100 AD — 1945</motion.p>

              <motion.dl {...fade(0.6)} className="mx-auto mt-8 grid max-w-lg grid-cols-3 divide-x divide-white/10 border-y border-white/10 py-3.5">
                {stats.map(([n, l]) => (
                  <div key={l} className="px-2">
                    <dt className="sr-only">{l}</dt>
                    <dd className="font-display text-[26px] font-semibold leading-none tabular-nums text-slate-50 sm:text-[30px]">{n}</dd>
                    <dd className="mt-1.5 text-[9.5px] font-medium uppercase tracking-[0.16em] text-slate-400 sm:text-[10px]">{l}</dd>
                  </div>
                ))}
              </motion.dl>

              <motion.div {...fade(0.75)} className="mt-8"><LoadBar /></motion.div>

              <motion.div {...fade(0.9)} className="mx-auto mt-7 flex max-w-[320px] flex-col gap-2.5">
                <button className="btn-primary min-h-[50px] w-full !text-[15px]" onClick={() => enter(true)} autoFocus>
                  <Icon name="music" size={17} /> Enter with music
                </button>
                <button className="hud-btn min-h-[46px] w-full !text-[14px]" onClick={() => enter(false)}>Enter in silence</button>
                <button className="hud-btn mt-1 min-h-[46px] w-full !text-[14px]" onClick={() => useStore.getState().setSoldiersOpen(true)}><Icon name="flag" size={15} /> Soldiers of every age</button>
                <div className="grid grid-cols-2 gap-2.5">
                  <button className="hud-btn w-full" onClick={() => { setOpen(false); setMenu(true); }}><Icon name="sliders" size={15} /> Settings</button>
                  <button className="hud-btn w-full" onClick={() => setCredits(true)}><Icon name="book" size={15} /> Sources</button>
                </div>
              </motion.div>
              {!isMobile && (
                <motion.p {...fade(1.1)} className="mt-8 text-[11px] text-slate-500">
                  <kbd className="rounded border border-white/15 px-1.5 py-0.5 font-sans text-[10px] text-slate-400">Space</kbd> play the years
                  <span className="mx-2 text-slate-700">·</span>
                  <kbd className="rounded border border-white/15 px-1.5 py-0.5 font-sans text-[10px] text-slate-400">← →</kbd> step a year
                  <span className="mx-2 text-slate-700">·</span>
                  <kbd className="rounded border border-white/15 px-1.5 py-0.5 font-sans text-[10px] text-slate-400">Esc</kbd> menu
                </motion.p>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function MenuButton() {
  const setMenu = useStore((s) => s.setMenuOpen);
  return (
    <button className="icon-btn flex-none" onClick={() => setMenu(true)} aria-label="Open menu" title="Menu (Esc)">
      <Icon name="menu" size={18} />
    </button>
  );
}

export function PauseMenu() {
  const open = useStore((s) => s.menuOpen);
  const setOpen = useStore((s) => s.setMenuOpen);
  const setCredits = useStore((s) => s.setCreditsOpen);
  const close = () => setOpen(false);
  const zoomOut = () => {
    const st = useStore.getState();
    if (st.replay) exitTacticalReplay();
    else if (st.viewMode === 'ground') exitGroundView();
    if (st.selectedId) closeBattle();
    st.requestCamera({ type: 'home' });
    setOpen(false);
  };
  return (
    <Modal
      open={open}
      onClose={close}
      title="Menu"
      z="z-[65]"
      className="max-w-[460px]"
      bodyClassName="p-4 sm:p-5"
      footer={(
        <div className="flex-none border-t border-white/[0.07] p-4 sm:px-5" style={{ paddingBottom: 'calc(16px + var(--safe-b))' }}>
          <button className="btn-danger w-full" onClick={exitSite}><Icon name="power" size={16} /> Exit the website</button>
        </div>
      )}
    >
      <div className="mb-3 grid grid-cols-2 gap-2">
        <button className="btn-primary col-span-2 w-full" onClick={close}><Icon name="play" size={15} /> Resume</button>
        <button className="hud-btn w-full" onClick={zoomOut}><Icon name="expand" size={15} /> Whole map</button>
        <button className="hud-btn w-full" onClick={() => { setOpen(false); useStore.getState().setTitleOpen(true); }}><Icon name="star" size={13} /> Title screen</button>
        <button className="hud-btn col-span-2 w-full" onClick={() => { setOpen(false); useStore.getState().setSoldiersOpen(true); }}><Icon name="flag" size={15} /> Soldiers of every age</button>
        <button className="hud-btn col-span-2 w-full" onClick={() => { setOpen(false); setCredits(true); }}><Icon name="book" size={15} /> Sources &amp; licence</button>
      </div>
      <Settings />
    </Modal>
  );
}

/** Shown after Exit when the browser does not let a page close its own tab. */
export function Farewell() {
  const exited = useStore((s) => s.exited);
  if (!exited) return null;
  const back = () => { if (window.history.length > 1) window.history.back(); };
  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-obsidian p-6 text-center">
      <div className="max-w-md">
        <div className="mx-auto mb-6 flex w-fit items-center gap-4 text-gold">
          <span className="divider-gold block w-20" /><Icon name="star" size={20} /><span className="divider-gold block w-20" />
        </div>
        <h1 className="font-display text-5xl font-semibold text-slate-50">You have left the Theatre</h1>
        <p className="mt-4 text-sm leading-relaxed text-slate-400">Sound and graphics are stopped. Browsers only let a page close a tab it opened itself, so close this tab when you are ready.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-2.5">
          {window.history.length > 1 && <button className="hud-btn" onClick={back}><Icon name="prev" size={15} /> Previous page</button>}
          <button className="btn-primary" onClick={() => { useStore.getState().setExited(false); useStore.getState().setTitleOpen(true); }}>Return to the map</button>
        </div>
      </div>
    </div>
  );
}
