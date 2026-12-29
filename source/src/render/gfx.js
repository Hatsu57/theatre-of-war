// Graphics settings: the options, the presets and the device defaults.
//
// Every option here changes what is drawn; the render pipeline (Pipeline.jsx) and the scene
// builders read them from the store. Settings are kept in localStorage.

/** Height in pixels of the picture now being drawn (set by RenderPipeline.js), for shaders that must know how large a pixel is. */
export const frameHeight = { value: 1080 };

/**
 * lite, from the settings: leaves out of the shaders what shows only from a step or two away. far: how much farther off
 * things count as being when their level of detail is chosen: more than 1 when the picture is small, so that no model is
 * finer than the pixels can show, and more still while this computer cannot keep up (RenderPipeline.js).
 */
export const detail = { lite: false, far: 1 };

export const LEVELS4 = [['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['ultra', 'Ultra']];
export const LEVELS5 = [['off', 'Off'], ...LEVELS4];

/**
 * type: 'select' (options [value, label]) or 'range' (min, max, step, unit).
 * hint: one line shown under the control.
 */
export const GFX_GROUPS = [
  {
    id: 'display', title: 'Display & resolution', items: [
      { id: 'gpu', label: 'Graphics API / GPU', type: 'select', options: [['high-performance', 'WebGL 2 · dedicated GPU'], ['default', 'WebGL 2 · browser default'], ['low-power', 'WebGL 2 · power saving']], hint: 'The browser runs WebGL 2 on Direct3D 11/12, Vulkan or Metal. This picks which GPU it uses. A change rebuilds the 3D view.' },
      { id: 'dynRes', label: 'Dynamic resolution', type: 'select', options: [['off', 'Off'], ['30', '30 fps'], ['45', '45 fps'], ['60', '60 fps'], ['90', '90 fps'], ['120', '120 fps'], ['144', '144 fps']], hint: 'Holds the frame rate you pick: when the GPU falls behind, the render resolution drops (down to half) and climbs back when there is headroom. Upscaling and sharpening hide most of the difference.' },
      { id: 'fpsCounter', label: 'Frame-rate counter', type: 'select', options: [['off', 'Off'], ['on', 'On']], hint: 'Shows frames per second, frame time and the current render resolution in the corner.' },
      { id: 'renderScale', label: 'Render resolution', type: 'range', min: 50, max: 200, step: 5, unit: '%', hint: 'Below 100% renders fewer pixels and upscales. Above 100% supersamples for a cleaner image.' },
      { id: 'upscaler', label: 'Upscaling mode', type: 'select', options: [['bilinear', 'Bilinear'], ['bicubic', 'Bicubic (Catmull-Rom)'], ['lanczos', 'Edge-adaptive Lanczos (FSR 1-style)']], hint: 'How the image is enlarged when render resolution is below 100%.' },
      { id: 'sharpen', label: 'Image sharpening', type: 'range', min: 0, max: 100, step: 5, unit: '%', hint: 'Contrast-adaptive sharpening (CAS-style). It restores detail after upscaling or anti-aliasing.' },
      { id: 'aa', label: 'Anti-aliasing method', type: 'select', options: [['off', 'Off'], ['fxaa', 'FXAA'], ['smaa', 'SMAA'], ['msaa4', 'MSAA 4×'], ['msaa8', 'MSAA 8×'], ['taa', 'TAA (temporal)']], hint: 'TAA gathers jittered samples over several frames and gives a near-perfect image while the view is still.' },
      { id: 'ssaa', label: 'SSAA', type: 'select', options: [['off', 'Off'], ['2', '2×'], ['4', '4×'], ['8', '8×'], ['16', '16×']], hint: 'Supersampling: renders the scene several times with sub-pixel offsets. Very sharp edges, high GPU cost.' },
      { id: 'anisotropy', label: 'Anisotropic filtering', type: 'select', options: [['1', 'Off'], ['2', '2×'], ['4', '4×'], ['8', '8×'], ['16', '16×']], hint: 'Keeps ground textures sharp at glancing angles.' },
    ],
  },
  {
    id: 'textures', title: 'Textures & terrain', items: [
      { id: 'texture', label: 'Texture quality', type: 'select', options: LEVELS4, hint: 'Photo-scanned materials at 512 px, 1K or 2K. High and Ultra both use 2K: 4K scans need over 1 GB of video memory and can crash the graphics driver.' },
      { id: 'terrain', label: 'Terrain quality', type: 'select', options: LEVELS4, hint: 'Mesh density of the relief around you and the size of the detailed area.' },
      { id: 'displacement', label: 'Terrain displacement quality', type: 'select', options: LEVELS5, hint: 'Height detail from the scanned materials: Medium offsets the texture by its height (parallax), High and Ultra trace it with parallax occlusion (10 and 20 steps).' },
      { id: 'shores', label: 'Shores quality', type: 'select', options: LEVELS5, hint: 'Wet, darker ground along the waterline (wider on High and above) and a foam line where water meets land (Medium and above).' },
    ],
  },
  {
    id: 'lighting', title: 'Lighting & shadows', items: [
      { id: 'shadows', label: 'Shadow quality', type: 'select', options: LEVELS5, hint: 'Shadow map resolution (1K to 4K), softness and cascades.' },
      { id: 'smallShadows', label: 'Small object shadows', type: 'select', options: [['off', 'Off'], ['on', 'On']], hint: 'Soldiers, tents, props and grass cast their own shadows.' },
      { id: 'ssao', label: 'SSAO quality', type: 'select', options: LEVELS5, hint: 'Ambient occlusion (GTAO): contact shadows in folds, under eaves and between soldiers.' },
      { id: 'gi', label: 'Global illumination quality', type: 'select', options: LEVELS5, hint: 'Sky light from a real HDR sky capture on soldiers, ships and buildings (stronger at each level); High adds multi-bounce ambient occlusion, Ultra colour bleeding between surfaces.' },
      { id: 'reflections', label: 'Reflection quality', type: 'select', options: LEVELS5, hint: 'Low: sky colour reflected in water. Medium: plus sun highlights. High: the sky reflected along each wave (horizon to zenith, glow towards the sun). Ultra: plus a stronger sun path.' },
    ],
  },
  {
    id: 'environment', title: 'Water, vegetation & range', items: [
      { id: 'water', label: 'Water quality', type: 'select', options: LEVELS4, hint: 'Number of wave layers (swell, chop, ripples), drifting ripples on replay water, and on Ultra light scattered through wave crests.' },
      { id: 'waterFx', label: 'Water effects', type: 'select', options: LEVELS5, hint: 'Foam, whitecaps on the open sea (High and above), sun glitter, and the size of splashes where shot strikes the water.' },
      { id: 'trees', label: 'Tree quality', type: 'select', options: LEVELS4, hint: 'How far trees are drawn as full 3D models (110 to 340 m; beyond that each tree is a baked image of the same model) and how far the forest reaches (1.8 to 6.5 km).' },
      { id: 'grassRange', label: 'Grass range', type: 'select', options: [['off', 'Off'], ['low', '40 m'], ['medium', '70 m'], ['high', '100 m'], ['ultra', '140 m']], hint: 'How far individual grass blades are drawn. Beyond it the ground is the photo-scanned turf texture.' },
      { id: 'objectRange', label: 'Object range', type: 'select', options: LEVELS4, hint: 'Draw distance for houses, walls, tents and soldiers at siege sites (about 1.1 to 3.8 km).' },
    ],
  },
  {
    id: 'effects', title: 'Effects & physics', items: [
      { id: 'effects', label: 'Effects quality', type: 'select', options: LEVELS4, hint: 'Amount of smoke, dust, muzzle flash and sparks in replays, and depth of field in Ground View (Medium and above).' },
      { id: 'bloom', label: 'Bloom quality', type: 'select', options: LEVELS5, hint: 'Glow around bright light: sun on water, fire, muzzle flashes.' },
      { id: 'physics', label: 'Physics quality', type: 'select', options: LEVELS4, hint: 'How many men near you have simulated cloth (none, 24, 70 or 130 on each side), and how often the crowd is resolved per frame. Falling bodies and weapons that stay clear of the body are always on.' },
    ],
  },
];

const P = (o) => o;
export const PRESETS = {
  low: P({ gpu: 'high-performance', dynRes: '45', renderScale: 75, upscaler: 'lanczos', sharpen: 40, aa: 'fxaa', ssaa: 'off', anisotropy: '4', texture: 'low', terrain: 'low', displacement: 'off', shores: 'low', shadows: 'low', smallShadows: 'off', ssao: 'off', gi: 'low', reflections: 'low', water: 'low', waterFx: 'low', trees: 'low', grassRange: 'low', objectRange: 'low', effects: 'low', bloom: 'off', physics: 'low' }),
  medium: P({ gpu: 'high-performance', dynRes: '45', renderScale: 100, upscaler: 'lanczos', sharpen: 25, aa: 'smaa', ssaa: 'off', anisotropy: '8', texture: 'medium', terrain: 'medium', displacement: 'low', shores: 'medium', shadows: 'medium', smallShadows: 'off', ssao: 'low', gi: 'medium', reflections: 'medium', water: 'medium', waterFx: 'medium', trees: 'medium', grassRange: 'medium', objectRange: 'medium', effects: 'medium', bloom: 'low', physics: 'medium' }),
  high: P({ gpu: 'high-performance', dynRes: '60', renderScale: 100, upscaler: 'lanczos', sharpen: 20, aa: 'smaa', ssaa: 'off', anisotropy: '16', texture: 'high', terrain: 'high', displacement: 'medium', shores: 'high', shadows: 'high', smallShadows: 'on', ssao: 'high', gi: 'high', reflections: 'high', water: 'high', waterFx: 'high', trees: 'high', grassRange: 'high', objectRange: 'high', effects: 'high', bloom: 'medium', physics: 'high' }),
  ultra: P({ gpu: 'high-performance', dynRes: '60', renderScale: 100, upscaler: 'lanczos', sharpen: 15, aa: 'taa', ssaa: 'off', anisotropy: '16', texture: 'ultra', terrain: 'ultra', displacement: 'ultra', shores: 'ultra', shadows: 'ultra', smallShadows: 'on', ssao: 'ultra', gi: 'ultra', reflections: 'ultra', water: 'ultra', waterFx: 'ultra', trees: 'ultra', grassRange: 'ultra', objectRange: 'ultra', effects: 'ultra', bloom: 'high', physics: 'ultra' }),
};
export const PRESET_NAMES = [['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['ultra', 'Ultra']];

/** Which preset the current values match, or 'custom'. */
export function presetOf(gfx) {
  for (const [id] of PRESET_NAMES) {
    const p = PRESETS[id];
    if (Object.keys(p).every((k) => String(p[k]) === String(gfx[k]))) return id;
  }
  return 'custom';
}

/** GPU name from the WebGL debug extension, if the browser exposes it. */
export function gpuName() {
  try {
    const c = document.createElement('canvas');
    // Ask for the same GPU the 3D view asks for: on a laptop with two GPUs a plain context is often
    // given the integrated chip, which would make a gaming laptop start on a low preset.
    const opts = { powerPreference: 'high-performance', failIfMajorPerformanceCaveat: false };
    const gl = c.getContext('webgl2', opts) || c.getContext('webgl', opts);
    if (!gl) return '';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const s = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return String(s || '');
  } catch { return ''; }
}

let gpuMemo = null;
/** gpuName(), looked up once. */
export const gpuCached = () => (gpuMemo ??= gpuName());

/**
 * True when the renderer string names an integrated GPU. On a laptop with a gaming card this means
 * the browser was given the power-saving chip (Windows decides that per app, and Chrome and Edge do
 * not always honour WebGL's request for the dedicated GPU).
 */
export function isIntegratedGpu(name) {
  const g = String(name || '').toLowerCase();
  if (!g) return false;
  if (/nvidia|geforce|rtx|gtx|quadro|radeon rx|radeon pro|arc a|arc\(tm\) a/.test(g)) return false;
  return /intel\(r\)? (u?hd|iris)|intel.*graphics|uhd graphics|iris|amd radeon\(tm\) graphics|radeon\(tm\) graphics|radeon graphics|vega \d|radeon 7\d0m|radeon 8\d0m/.test(g);
}

/** Starting preset for this device: Ultra on desktops with a dedicated GPU, Low on phones and on ordinary integrated graphics. */
export function defaultPreset(isMobile) {
  if (isMobile) return 'low';
  const g = gpuCached().toLowerCase();
  if (/swiftshader|llvmpipe|software/.test(g)) return 'low';
  if (/nvidia|geforce|rtx|gtx|quadro|radeon rx|radeon pro|amd radeon(?! graphics)|arc a|apple m[1-9] (pro|max|ultra)/.test(g)) return 'ultra';
  // Few processor cores or little memory go with a weak graphics chip: start light, whatever its name says.
  const weak = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4;
  if (/apple m[1-9]/.test(g)) return 'high';
  if (/iris xe|radeon (7|8|9)\d0m|arc/.test(g)) return weak ? 'low' : 'medium';
  return weak || !g || isIntegratedGpu(g) ? 'low' : 'medium';
}

const KEY = 'tow.gfx.v1';
export function loadGfx(isMobile) {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (s && typeof s === 'object') return { ...PRESETS[defaultPreset(isMobile)], ...s };
  } catch { /* first visit or storage blocked */ }
  return { ...PRESETS[defaultPreset(isMobile)] };
}
export function saveGfx(gfx) {
  try { localStorage.setItem(KEY, JSON.stringify(gfx)); } catch { /* storage blocked */ }
}

// ---------------------------------------------------------------- derived numbers
const L = { off: -1, low: 0, medium: 1, high: 2, ultra: 3 };
export const lvl = (v) => L[v] ?? 1;

/** Numbers the scene builders use, derived from the settings. */
export function gfxNumbers(g) {
  detail.lite = lvl(g.texture) <= 0;
  const pick = (v, arr) => arr[Math.max(0, lvl(v) + 1)] ?? arr[arr.length - 1];
  return {
    // A host may cap texture size (the online phone version ships scans up to 1024 px only).
    // 4K scans need over 1 GB of video memory in the ground view and crashed graphics drivers: 2K is the ceiling.
    // On an integrated GPU, Windows caps the size of any one texture low: 2K arrays can exceed it.
    textureSize: Math.min((typeof window !== 'undefined' && window.__TOW_MAXTEX) || (isIntegratedGpu(gpuCached()) ? 1024 : 2048), [512, 1024, 2048, 2048][Math.max(0, lvl(g.texture))]),
    textureLevel: Math.max(0, lvl(g.texture)),
    anisotropy: +g.anisotropy || 1,
    shadowMap: pick(g.shadows, [0, 1024, 2048, 4096, 4096]),
    shadowCascades: pick(g.shadows, [0, 1, 2, 3, 4]),
    shadowSoft: pick(g.shadows, [0, 1, 2, 3, 4]),
    smallShadows: g.smallShadows === 'on',
    ssao: lvl(g.ssao), // -1 off .. 3
    gi: lvl(g.gi),
    reflections: lvl(g.reflections),
    water: lvl(g.water),
    waterFx: lvl(g.waterFx),
    shores: lvl(g.shores),
    trees: lvl(g.trees),
    treeRange: [1800, 3000, 4500, 6500][Math.max(0, lvl(g.trees))],
    tree3d: [110, 170, 250, 340][Math.max(0, lvl(g.trees))],
    grass: pick(g.grassRange, [0, 0.45, 0.7, 1, 1.35]),
    grassRange: pick(g.grassRange, [0, 40, 70, 100, 140]),
    objectRange: [0.45, 0.7, 1, 1.5][Math.max(0, lvl(g.objectRange))],
    effects: lvl(g.effects),
    dof: lvl(g.effects) >= 1,
    bloom: lvl(g.bloom),
    physics: lvl(g.physics),
    terrain: lvl(g.terrain),
    displacement: lvl(g.displacement),
    renderScale: (+g.renderScale || 100) / 100,
    ssaa: g.ssaa === 'off' ? 0 : +g.ssaa,
    dynRes: g.dynRes === 'off' || !g.dynRes ? 0 : +g.dynRes,
  };
}

// ---------------------------------------------------------------- crash memory
// The ground view writes a marker before it loads and clears it once it is on screen. A marker still there
// on the next visit means the last ground view never finished (the graphics driver or the tab crashed).
const PENDING = 'tow.groundPending';
let pendingInfo = {};
/** Records how far the ground view got (stage), so a crash report can say where it stopped. */
export function markGroundPending(stage = 'opening', extra = {}) {
  pendingInfo = { ...pendingInfo, ...extra, stage, t: Date.now() };
  try { localStorage.setItem(PENDING, JSON.stringify(pendingInfo)); } catch { /* storage blocked */ }
}
/** Heavy ground-view features, switched on one at a time after the view appears. */
export const GROUND_RAMP = ['groundTextures', 'wallTextures', 'shadows', 'ao', 'resolution'];
export const RAMP_NAMES = { groundTextures: 'the ground textures', wallTextures: 'the wall and camp textures', shadows: 'full-quality shadows', ao: 'ambient occlusion', resolution: 'full resolution' };
const OFF_KEY = 'tow.groundOff';
// The castle-wall shader failed on Windows until 22 Dec 2026, so features blamed for those crashes get one fresh try.
try { if (localStorage.getItem('tow.wallFix') !== '1') { localStorage.removeItem(OFF_KEY); localStorage.setItem('tow.wallFix', '1'); } } catch { /* storage blocked */ }
const LAST = 'tow.lastGroundCrash';
/** The last recorded ground-view crash, kept across restarts for the "3D is turned off" screen. */
export function savedGroundCrash() { try { return JSON.parse(localStorage.getItem(LAST) || 'null'); } catch { return null; } }
/** Ground-view features switched off after they crashed the graphics card on this device. */
export function groundOff() { try { const v = JSON.parse(localStorage.getItem(OFF_KEY) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } }
export function setGroundOff(list) { try { if (list.length) localStorage.setItem(OFF_KEY, JSON.stringify(list)); else localStorage.removeItem(OFF_KEY); } catch { /* storage blocked */ } }
let lastCrash = null;
/** What the last crashed ground view was doing: { stage, battle, gpu }, or null. */
export const lastGroundCrash = () => lastCrash;
export function clearGroundPending() { pendingInfo = {}; try { localStorage.removeItem(PENDING); } catch { /* storage blocked */ } }
const DOWN = { ultra: 'high', high: 'medium', medium: 'low', low: 'low' };
/** If the last ground view crashed, lowers the heaviest settings one step. Returns the new settings, or null. */
export function recoverFromGroundCrash(gfx) {
  let pending = null;
  try { pending = localStorage.getItem(PENDING); } catch { /* storage blocked */ }
  if (!pending) return null;
  try { lastCrash = JSON.parse(pending); } catch { lastCrash = {}; }
  if (!lastCrash || typeof lastCrash !== 'object') lastCrash = {};
  try { localStorage.setItem(LAST, JSON.stringify(lastCrash)); } catch { /* storage blocked */ }
  clearGroundPending();
  // A crash while one heavy feature was being switched on: keep just that feature off from now on.
  if (GROUND_RAMP.includes(lastCrash.stage)) {
    const off = groundOff();
    if (!off.includes(lastCrash.stage)) setGroundOff([...off, lastCrash.stage]);
    return { ...gfx };
  }
  const next = { ...gfx };
  for (const k of ['texture', 'shadows', 'grassRange', 'trees', 'terrain', 'objectRange', 'gi', 'ssao', 'reflections']) {
    if (next[k] in DOWN && next[k] !== 'off') next[k] = DOWN[next[k]];
  }
  if (+next.renderScale > 100) next.renderScale = 100;
  return next;
}
