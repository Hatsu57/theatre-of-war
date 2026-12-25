import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { getBattle } from '../data/catalog.js';
import { useStore } from '../store/useStore.js';
import { exitGroundView } from '../utils/actions.js';
import { groundReadout } from './ground/GroundWorld.jsx';
import { siegeFor } from './ground/siegeSite.js';
import { MUSIC_CREDITS } from '../audio/music.js';
import { PRESETS, savedGroundCrash } from '../render/gfx.js';

/* ───────────── Shared UI primitives (icons, Esc handling, modal shell) ───────────── */

const ICONS = {
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  search: <><circle cx="11" cy="11" r="6.5" /><path d="M20 20l-4.2-4.2" /></>,
  gear: <><path d="M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4Z" /><path d="M19.4 13.5a7.7 7.7 0 0 0 0-3l2-1.5-2-3.4-2.3.9a7.6 7.6 0 0 0-2.6-1.5L14 2.6h-4l-.5 2.4a7.6 7.6 0 0 0-2.6 1.5l-2.3-.9-2 3.4 2 1.5a7.7 7.7 0 0 0 0 3l-2 1.5 2 3.4 2.3-.9a7.6 7.6 0 0 0 2.6 1.5l.5 2.4h4l.5-2.4a7.6 7.6 0 0 0 2.6-1.5l2.3.9 2-3.4-2-1.5Z" /></>,
  volume: <><path d="M4 9.5v5h3.5L12 19V5L7.5 9.5H4Z" /><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" /></>,
  mute: <><path d="M4 9.5v5h3.5L12 19V5L7.5 9.5H4Z" /><path d="M16 9.5l5 5M21 9.5l-5 5" /></>,
  play: <path d="M8 5.5v13l10.5-6.5L8 5.5Z" fill="currentColor" />,
  pause: <><rect x="7" y="5.5" width="3.4" height="13" rx="1" fill="currentColor" stroke="none" /><rect x="13.6" y="5.5" width="3.4" height="13" rx="1" fill="currentColor" stroke="none" /></>,
  voice: <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" /></>,
  prev: <path d="M15 5l-7 7 7 7" />,
  next: <path d="M9 5l7 7-7 7" />,
  rewind: <path d="M11.5 6l-6 6 6 6M18.5 6l-6 6 6 6" />,
  forward: <path d="M12.5 6l6 6-6 6M5.5 6l6 6-6 6" />,
  up: <path d="M6 15l6-6 6 6" />,
  down: <path d="M6 9l6 6 6-6" />,
  filter: <path d="M4 5h16l-6.2 7.6V19l-3.6-1.8v-4.6L4 5Z" />,
  eye: <><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" /><circle cx="12" cy="12" r="2.8" /></>,
  replay: <><path d="M4 20h16" /><path d="M7 20v-3h10v3" /><path d="M9 17l1-7h4l1 7" /><path d="M8.5 6.5L12 4l3.5 2.5L14 10h-4L8.5 6.5Z" /></>,
  external: <><path d="M14 4h6v6" /><path d="M20 4l-9 9" /><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" /></>,
  camera: <><path d="M3 8.5A1.5 1.5 0 0 1 4.5 7h9A1.5 1.5 0 0 1 15 8.5v7a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 3 15.5v-7Z" /><path d="M15 10.5l6-3.5v10l-6-3.5" /></>,
  map: <><path d="M9 4L3 6.5v13.5l6-2.5 6 2.5 6-2.5V4l-6 2.5L9 4Z" /><path d="M9 4v13.5M15 6.5V20" /></>,
  restart: <><path d="M4 12a8 8 0 1 0 2.4-5.7" /><path d="M4 4v4.5h4.5" /></>,
  power: <><path d="M12 3v8" /><path d="M6.6 6.6a8 8 0 1 0 10.8 0" /></>,
  expand: <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />,
  music: <><path d="M9 18V6l11-2v12" /><circle cx="6.5" cy="18" r="2.5" /><circle cx="17.5" cy="16" r="2.5" /></>,
  skip: <><path d="M6 5.5v13l9-6.5-9-6.5Z" fill="currentColor" /><path d="M18 5.5v13" /></>,
  book: <><path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5v-13Z" /><path d="M20 5.5A1.5 1.5 0 0 0 18.5 4H13v16h5.5a1.5 1.5 0 0 0 1.5-1.5v-13Z" /></>,
  flag: <><path d="M5 21V4" /><path d="M5 4h11l-2 4 2 4H5" /></>,
  sliders: <path d="M4 7h10M18 7h2M4 17h4M12 17h8M14 4.5v5M8 14.5v5" />,
  star: <path d="M12 2.5l2.6 6.9 6.9 2.6-6.9 2.6L12 21.5l-2.6-6.9L2.5 12l6.9-2.6L12 2.5Z" fill="currentColor" stroke="none" />,
  layers: <><path d="M12 3l9 5-9 5-9-5 9-5Z" /><path d="M3 13l9 5 9-5" /></>,
};

/** Consistent line icons (24 px grid) used across the interface instead of text glyphs. */
export function Icon({ name, size = 18, className = '', strokeWidth = 1.8 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={`flex-none ${className}`} aria-hidden="true" focusable="false">
      {ICONS[name]}
    </svg>
  );
}

/** Closes a panel on Escape before the global shortcuts see the key. */
export function useEscape(active, onEscape) {
  useEffect(() => {
    if (!active) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); onEscape(); } };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [active, onEscape]);
}

export function CloseButton({ onClick, label = 'Close', className = '' }) {
  return (
    <button className={`icon-btn ${className}`} onClick={onClick} aria-label={label} title={`${label} (Esc)`}>
      <Icon name="close" size={16} />
    </button>
  );
}

/** Centred modal dialog with scrim, gold-edged panel, title row, Esc and click-outside to close. */
export function Modal({ open, onClose, title, subtitle, children, className = 'max-w-lg', z = 'z-[60]', bodyClassName = 'p-5 sm:p-6', footer = null }) {
  useEscape(open, onClose);
  return (
    <AnimatePresence>
      {open && (
        <motion.div className={`scrim ${z}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} onClick={onClose}>
          <motion.div
            className={`glass-solid flex max-h-[min(88vh,calc(100dvh-24px))] w-full flex-col ${className}`}
            initial={{ y: 14, scale: 0.985, opacity: 0 }} animate={{ y: 0, scale: 1, opacity: 1 }} exit={{ y: 10, opacity: 0 }}
            transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={title}
          >
            <div className="flex flex-none items-start justify-between gap-4 border-b border-white/[0.07] px-5 pb-4 pt-5 sm:px-6">
              <div className="min-w-0">
                <h2 className="panel-title">{title}</h2>
                {subtitle && <p className="mt-1 text-[12px] leading-snug text-slate-400">{subtitle}</p>}
              </div>
              <CloseButton onClick={onClose} />
            </div>
            <div className={`scrollbar-thin min-h-0 flex-1 overflow-y-auto overscroll-contain ${bodyClassName}`} style={{ touchAction: 'pan-y' }}>{children}</div>
            {footer}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Small text link that opens the Sources & licence overlay. */
export function CreditsLink({ className = '' }) {
  const setOpen = useStore((s) => s.setCreditsOpen);
  return (
    <button className={`inline-flex items-center gap-1.5 whitespace-nowrap text-[11px] uppercase tracking-[0.14em] text-slate-400 transition-colors hover:text-gold-soft ${className}`} onClick={() => setOpen(true)}>
      <Icon name="book" size={13} /> Sources &amp; licence
    </button>
  );
}

/* ───────────── Ground view ───────────── */

export function GroundViewBar() {
  const viewMode = useStore((s) => s.viewMode);
  const selectedId = useStore((s) => s.selectedId);
  const isMobile = useStore((s) => s.isMobile);
  const b = selectedId ? getBattle(selectedId) : null;
  // Live compass and altitude from the first-person camera, written straight to the DOM.
  useEffect(() => {
    if (viewMode !== 'ground') return undefined;
    const id = setInterval(() => {
      const el = document.getElementById('ground-readout');
      const r = groundReadout();
      if (!el || r.alt == null) return;
      const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
      const card = dirs[Math.round(r.heading / 45) % 8];
      el.textContent = `Facing ${card} ${Math.round(r.heading)}° · ground ${r.alt} m · eye ${r.eye < 10 ? r.eye.toFixed(1) : Math.round(r.eye)} m · ${(r.dist / 1000).toFixed(1)} km from site`;
    }, 200);
    return () => clearInterval(id);
  }, [viewMode]);
  return (
    <AnimatePresence>
      {viewMode === 'ground' && b && (
        <motion.div
          initial={{ y: 30, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 30, opacity: 0 }}
          className="pointer-events-none absolute inset-x-0 bottom-0 z-30 flex justify-center px-2 sm:px-3"
          style={{ paddingBottom: 'calc(var(--safe-b) + var(--gap))' }}
        >
          <div className="glass pointer-events-auto w-full max-w-[680px] p-3.5 sm:p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="eyebrow">Ground view</div>
                <div className="mt-0.5 truncate font-display text-[22px] font-semibold leading-tight text-slate-50">{b.name}</div>
                <div id="ground-readout" className="mt-0.5 truncate text-[11px] tabular-nums text-slate-400">Heading {b.pov.camera.headingDeg}°</div>
              </div>
              <button className="btn-primary flex-none !min-h-[40px] !px-3.5 !text-[13px]" onClick={exitGroundView}>
                <Icon name="map" size={16} /> Back to map
              </button>
            </div>
            <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-white/[0.07] pt-2.5 text-[11px] leading-snug text-slate-400">
              <span className="text-slate-300">{isMobile ? 'Drag to look · pinch to rise or descend' : 'Drag to look · WASD to walk (Shift runs) · scroll or Q/E to rise and descend'}</span>
              <span>Sentinel-2 2016 imagery · ~94 m elevation model, 1.5× vertical · modern land cover.{siegeFor(b) ? ' Walls, town, camp and armies are a reconstruction from the historical accounts, not a survey.' : ''}</span>
              <CreditsLink className="!text-[10px]" />
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Shown if the browser drops the WebGL context (GPU reset, too many tabs, etc.). */
export function ContextLost() {
  const glLost = useStore((s) => s.glLost);
  const remount = useStore((s) => s.remountCanvas);
  if (!glLost) return null;
  return (
    <div className="scrim z-[65]">
      <div className="glass-solid max-w-sm p-6 text-center" role="alertdialog" aria-label="Graphics context lost">
        <h2 className="panel-title">The map table went dark</h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-300">The graphics context was lost. It usually comes back on its own; if not, rebuild the view.</p>
        <button className="btn-primary mt-5 w-full" onClick={remount}><Icon name="restart" size={16} /> Rebuild the map</button>
      </div>
    </div>
  );
}

export function WebGLUnsupported() {
  const crash = savedGroundCrash();
  const startLow = () => {
    try {
      localStorage.setItem('tow.gfx.v1', JSON.stringify({ ...PRESETS.low }));
      localStorage.removeItem('tow.groundPending');
    } catch { /* storage blocked */ }
    window.location.reload();
  };
  return (
    <div className="fixed inset-0 flex items-center justify-center overflow-y-auto bg-obsidian p-6 text-center">
      <div className="glass-solid max-w-lg p-7">
        <div className="eyebrow">Theatre of War</div>
        <h2 className="panel-title mt-2">3D is turned off in this browser</h2>
        <p className="mt-3 text-sm leading-relaxed text-slate-300">
          The browser would not start 3D graphics for this page. This usually happens after the graphics driver crashed:
          Chrome and Edge then block 3D for the site until the browser is restarted.
        </p>
        <ol className="mx-auto mt-4 max-w-sm list-decimal space-y-1.5 pl-5 text-left text-sm leading-relaxed text-slate-300">
          <li>Close <b>every</b> browser window (on Windows, check the tray for a browser still running), then open the browser again.</li>
          <li>Press the button below to start on <b>Low</b> graphics, and raise the settings step by step.</li>
          <li>If it still fails, check that hardware acceleration is on (Chrome: Settings → System → “Use graphics acceleration when available”).</li>
          <li>On a laptop with NVIDIA graphics, let the browser use it: Windows Settings → System → Display → Graphics → choose your browser → Options → <b>High performance</b>. Then update the graphics driver from nvidia.com (old drivers crash more often).</li>
        </ol>
        {crash?.stage && <p className="mt-4 text-xs text-slate-400">Last stop: {crash.battle || 'ground view'} · step “{crash.stage}”{crash.gpu ? ` · ${crash.gpu}` : ''} · version {__TOW_BUILD__}</p>}
        <button className="btn-primary mt-6 w-full" onClick={startLow}><Icon name="restart" size={16} /> Start on Low graphics</button>
      </div>
    </div>
  );
}

/** Small status pill while the relief is still loading after the title screen closed, or if data failed. */
export function LoadingStatus() {
  const titleOpen = useStore((s) => s.titleOpen);
  const terrainReady = useStore((s) => s.terrainReady);
  const progress = useStore((s) => s.mapProgress);
  const dataError = useStore((s) => s.dataError);
  const mapReleased = useStore((s) => s.mapReleased);
  const show = !titleOpen && !mapReleased && (dataError || !terrainReady);
  return (
    <AnimatePresence>
      {show && (
        <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="pointer-events-none mt-2 flex justify-center" role="status" aria-live="polite">
          <div className={`glass pointer-events-auto flex max-w-md items-center gap-3 px-4 py-2.5 text-[12px] ${dataError ? 'border-red-400/40 text-red-100' : 'text-slate-300'}`}>
            {dataError ? (
              <>
                <span>The map data could not be loaded ({dataError}).</span>
                <button className="hud-btn !min-h-[32px] flex-none" onClick={() => window.location.reload()}>Reload</button>
              </>
            ) : (
              <>
                <span className="relative h-1 w-24 overflow-hidden rounded-full bg-white/10"><span className="absolute inset-y-0 left-0 rounded-full bg-gold transition-[width] duration-500" style={{ width: `${Math.round(progress * 100)}%` }} /></span>
                <span>Raising the relief map… {Math.round(progress * 100)}%</span>
              </>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

const SOURCES = [
  ['Holy Roman Empire states and outline', 'OpenHistoricalMap contributors (CC0). From 1000 to 1806, every territory tagged as part of the Empire (375 duchies, counties, principalities, electorates, prince-bishoprics, imperial abbeys and free cities, each with its recorded start and end year) is drawn in its own colour, with the Empire’s dated outer border in gold. Changes made: polygons assembled from the map’s ways, simplified to about 0.6 km, dates reduced to years. Where OpenHistoricalMap has no member mapped, the land keeps a muted imperial tone; Cliopatria’s own Empire members also take colours of their own. For 1201–1512, which has no outline on OpenHistoricalMap, the outline follows Cliopatria.', 'https://www.openhistoricalmap.org'],
  ['Historical borders', 'Cliopatria, Seshat Global History Databank (Bennett et al., CC BY 4.0). Changes made: polities only (no alliance layers), overlaps resolved in favour of the smaller polity, borders snapped to rivers and mountain crests, smoothed, and fills masked to the real coastline. A snapshot is built for every year in which the dataset records a change (382 between 100 and 1945), and the latest one on or before the chosen year is shown. Members, vassals and dependencies take shades of their overlord’s colour and are separated by thin inner borders (the Holy Roman Empire is drawn from OpenHistoricalMap instead, below); overlords come from the dataset’s membership field and its subject relations. Pre-1815 land borders, recorded in the dataset as straight approximations, are drawn with a small deterministic meander (at most 9 km) so they do not read as surveyed straight lines: this is cosmetic, not more precise data.', 'https://github.com/Seshat-Global-History-Databank/cliopatria'],
  ['Satellite basemap', 'NASA Blue Marble Next Generation (public domain), true-colour composite of 2004 imagery. Land cover is modern, not period.', 'https://visibleearth.nasa.gov/collection/1484/blue-marble'],
  ['Ground view imagery', 'Sentinel-2 cloudless 2016 by EOX IT Services GmbH (contains modified Copernicus Sentinel data 2016), CC BY 4.0. Terrain is shown at 1.5× vertical exaggeration. Close-up ground surfaces are photo-scanned materials (see below) chosen to match the imagery; they are typical, not surveyed.', 'https://s2maps.eu'],
  ['Coastlines, rivers, lakes', 'Natural Earth (public domain).', 'https://www.naturalearthdata.com/'],
  ['Soldiers and horses', 'Modelled in Blender (blender.org) for this website: bodies, faces and skins from MakeHuman / MPFB (CC0); horse by LD Ranchers, “Realtime Ranchers” pack, OpenGameArt (CC0); clothing, armour and harness made here. Each man wears the kit of his side and period and is posed by a skeleton as he marches, fights and falls. Numbers and exact dress are illustrative', null],
  ['Commentator', 'Commentary written for this website from the same dossiers as the battle pages. Spoken by a computer voice, Kokoro-82M by hexgrad (Apache-2.0), run with kokoro-onnx (MIT); battles without a recording use the voice built into your browser.', 'https://huggingface.co/hexgrad/Kokoro-82M'],
  ['Houses and churches', 'Modelled and baked in Blender for this website with Poly Haven scans (CC0): Clay Roof Tiles 02 and 03, Stone Wall 04 (Amal Kumar); Roof Slates 02, Rough Plaster 03, Plastered Wall 04, Old Planks 02, Cobblestone Floor 08 (Rob Tuytel); Thatch Roof Angled (Rob Tuytel, Dimitrios Savva); Rustic Stone Wall (Dimitrios Savva); Weathered Brown Planks (Dimitrios Savva, Rico Cilliers); Brick Wall 09 (Rob Tuytel, Matterfield). The great streets, walls and landmarks follow the record; the lanes and houses between them are a reconstruction, since no plan of them survives', null],
  ['Photo-scanned materials and sky', "Poly Haven (CC0): Grass Ground (Charlotte Baglioni); Farm Soil (Amal Kumar); Forest Leaves 02 (Rob Tuytel); Aerial Rocks 02 (Rob Tuytel); Sand 01 (Rob Tuytel); Muddy Tracks (Amal Kumar); Aerial Grass Rock (Rob Tuytel); Aerial Ground Rock (Rob Tuytel); Dirt Aerial 03 (Rob Tuytel); Aerial Beach 02 (Rob Tuytel); Aerial Rocks 04 (Rob Tuytel); Kloofendal 48d Partly Cloudy (Pure Sky) (Greg Zaal, Jarod Guest); Castle Wall Variation, Large Sandstone Blocks, Castle Brick 02 Red and Medieval Blocks 02 (all Rob Tuytel). Used for the ground, ramparts and replay-board surfaces and the masonry of walls and bastions at their real-world size, and the sky capture for image-based lighting.", 'https://polyhaven.com/'],
  ['Trees', 'EZ-Tree by Daniel Greenheck (MIT licence): oak, beech, ash, birch, poplar, pine, spruce, stone pine, cypress, olive and scrub grown in your browser from its presets (reshaped per species), with the bark and leaf textures bundled with it, in the Ground View and on the replay boards. Changes made: fewer branches and leaves for speed; the leaf photos are made neutral so each tree takes its own shade of green. The date palm, its bark and its fronds are drawn by this site’s own code.', 'https://github.com/dgreenheck/ez-tree'],
  ['Elevation', 'Terrain Tiles on AWS, from Mapzen (SRTM, GMTED2010, ETOPO1 and other public sources).', 'https://registry.opendata.aws/terrain-tiles/'],
  ['Battle catalogue', 'Wikidata (CC0). Names, dates, places, wars and participants as recorded there; no figures are added.', 'https://www.wikidata.org/'],
  ['Full dossiers', 'Written for this atlas from standard secondary literature. Where sources disagree, ranges are given.', null],
  ['Typefaces', 'Cormorant Garamond by Christian Thalmann and Inter by Rasmus Andersson, both under the SIL Open Font License 1.1, bundled with the app.', 'https://openfontlicense.org'],
  ['Composed music', 'Original music generated live in your browser in the style of each period and culture. It is an evocation, not a reconstruction of historical pieces.', null],
];

/** Sources and licence, opened from the menu, the title screen and the small links on the map. */
export function Credits() {
  const open = useStore((s) => s.creditsOpen);
  const setOpen = useStore((s) => s.setCreditsOpen);
  return (
    <Modal open={open} onClose={() => setOpen(false)} title="Sources & licence" subtitle="Every data set, image and recording used, with its licence and the changes made." className="max-w-2xl" z="z-[75]">
      <ul className="grid gap-4">
        {SOURCES.map(([k, v, url]) => (
          <li key={k} className="border-l-2 border-gold/25 pl-3.5">
            <div className="eyebrow">{k}</div>
            <p className="mt-1 text-[13px] leading-relaxed text-slate-300">
              {v}
              {url && <> <a className="link whitespace-nowrap" href={url} target="_blank" rel="noreferrer">Source <Icon name="external" size={11} className="inline -mt-0.5" /></a></>}
            </p>
          </li>
        ))}
      </ul>
      {MUSIC_CREDITS.length > 0 && (
        <div className="mt-6 border-l-2 border-gold/25 pl-3.5">
          <div className="eyebrow">Music</div>
          <ul className="mt-1.5 space-y-1.5 text-[12.5px] leading-snug text-slate-400">
            {MUSIC_CREDITS.map((c) => (
              <li key={c.key}>
                <span className="text-slate-200">{c.title}</span> · {c.artist} · {c.licence}{' '}
                {c.url && <a className="link" href={c.url} target="_blank" rel="noreferrer">Source</a>}
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="mt-6 rounded-lg border border-white/[0.07] bg-white/[0.03] p-3.5 text-[12px] leading-relaxed text-slate-400">
        This website is distributed under the GNU General Public License v3.0; the data sets keep their own licences, listed above.
        Graphics are stylised and the relief is vertically exaggerated. Tactical replays show unit positions from the dossier for each phase;
        positions are schematic and the fighting animated between phases is illustrative.
      </p>
    </Modal>
  );
}

/** A short message at the bottom of the screen, such as settings lowered after a crash. */
export function Notice() {
  const notice = useStore((s) => s.notice);
  const setNotice = useStore((s) => s.setNotice);
  const titleOpen = useStore((s) => s.titleOpen);
  // Waits for the title screen to close, so the message is not missed behind it.
  const shown = Boolean(notice) && !titleOpen;
  useEffect(() => {
    if (!shown) return undefined;
    const t = setTimeout(() => setNotice(null), 14000);
    return () => clearTimeout(t);
  }, [shown, notice, setNotice]);
  return (
    <AnimatePresence>
      {shown && (
        <motion.div key={notice} role="status" aria-live="polite"
          initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
          className="pointer-events-none fixed inset-x-0 top-[calc(var(--safe-t)+var(--header-h)+var(--gap)+10px)] z-[90] flex justify-center px-3">
          <div className="glass-solid pointer-events-auto flex w-full max-w-[560px] items-start gap-3 p-3.5 text-left text-[13px] leading-snug text-slate-200">
          <span className="mt-1 h-2 w-2 flex-none rounded-full bg-gold" />
          <span className="min-w-0 flex-1">{notice}</span>
          <button className="-m-1 flex h-8 w-8 flex-none items-center justify-center rounded-md text-slate-400 hover:bg-white/10 hover:text-gold-soft" onClick={() => setNotice(null)} aria-label="Dismiss"><Icon name="close" size={14} /></button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
