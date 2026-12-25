// Every battle as a star, in the manner of the Battles of Europe atlas: an amber halo, a gold glow
// and a white-hot core. The more major the battle (utils/importance.js), the larger and brighter
// the star. Stars stay put: no flashes or bursts. Major battles are always visible; minor ones are
// small and dim and fade in smoothly as you zoom in. Stars grow a little as you come closer. The
// selected and hovered battles carry a thin gold ring; battles in the current year a faint ring.
// Picking is done in screen space so small stars stay easy to hit.
import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { BATTLES } from '../data/battles/index.js';
import { CATALOG } from '../data/catalog.js';
import { ERA_BY_ID, COLORS } from '../data/eras.js';
import { useStore } from '../store/useStore.js';
import { useFilteredBattles } from '../hooks/useFilteredBattles.js';
import { worldPos } from '../utils/geo.js';
import { timeDistance, timeAlpha, isNow } from '../utils/timeline.js';
import { importanceOf } from '../utils/importance.js';
import { focusBattle } from '../utils/actions.js';
import { audio } from '../audio/engine.js';
import { renderStats } from '../render/RenderPipeline.js';

const vert = /* glsl */ `
  attribute float aImp;
  attribute float aAlpha;
  attribute float aState;   // 0 normal · 1 in the current year · 2 selected · 3 hovered
  attribute float aSeed;
  uniform float uScale;
  uniform float uTime;
  uniform float uPx;
  varying float vImp;
  varying float vAlpha;
  varying float vState;
  varying float vBreath;
  #include <common>
  #include <logdepthbuf_pars_vertex>
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    #include <logdepthbuf_vertex>
    // Slow breathing of the halo on the most major battles only (no flashing).
    vBreath = aImp > 0.72 ? 0.86 + 0.14 * sin(uTime * 1.1 + aSeed * 6.28) : 1.0;
    float size = (3.5 + 52.0 * pow(max(aImp - 0.3, 0.0) / 0.7, 1.8)) * uScale;
    if (aState > 1.5) size = max(size * 1.15, 26.0 * uScale);
    else if (aState > 0.5) size = max(size * 1.2, 24.0 * uScale); // fought this very year
    gl_PointSize = size * uPx * step(0.004, aAlpha);
    vImp = aImp; vAlpha = aAlpha; vState = aState;
  }
`;

const frag = /* glsl */ `
  varying float vImp;
  varying float vAlpha;
  varying float vState;
  varying float vBreath;
  #include <common>
  #include <logdepthbuf_pars_fragment>
  void main() {
    #include <logdepthbuf_fragment>
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float r = length(p);
    if (r > 1.0) discard;
    float big = max(smoothstep(0.55, 0.92, vImp), vState > 0.5 ? 0.55 : 0.0);
    // Battles of Europe palette: amber halo, gold glow, white-hot core; minor ones a dim tan point.
    vec3 halo = vec3(0.96, 0.62, 0.04) * exp(-r * r * 3.2) * 0.42 * big * vBreath;
    vec3 glow = vec3(1.0, 0.82, 0.48) * exp(-r * r * 14.0) * (0.12 + 0.68 * big);
    float coreR = mix(0.6, 0.13, big);
    vec3 coreCol = mix(vec3(0.79, 0.66, 0.42), vec3(1.0, 0.98, 0.94), smoothstep(0.15, 0.6, vImp));
    vec3 core = coreCol * (1.0 - smoothstep(coreR * 0.55, coreR, r)) * (0.55 + 0.45 * smoothstep(0.1, 0.5, vImp));
    vec3 col = halo + glow + core;
    // Rings: selected / hovered (gold), current year (faint warm ring).
    if (vState > 1.5) col += vec3(1.0, 0.82, 0.48) * smoothstep(0.07, 0.0, abs(r - 0.8)) * 1.2;
    else if (vState > 0.5) col += vec3(0.95, 0.55, 0.3) * smoothstep(0.06, 0.0, abs(r - 0.72)) * 0.55;
    gl_FragColor = vec4(col * vAlpha, 1.0);
  }
`;

const tmpV = new THREE.Vector3();
const starPx = (imp, scale) => (3.5 + 52 * Math.pow(Math.max(imp - 0.3, 0) / 0.7, 1.8)) * scale;

/**
 * Screen-space thinning, most major battle first: each accepted star marks the grid cells its glow
 * covers; a later (lesser) star whose centre falls in a marked cell is hidden. The selected and
 * hovered battles are always kept.
 */
function declutter(data, camera, size, cell, scale) {
  const W = size.width, H = size.height;
  const gw = Math.ceil(W / cell) + 2, gh = Math.ceil(H / cell) + 2;
  if (!data.grid || data.grid.length < gw * gh) data.grid = new Uint8Array(gw * gh);
  const grid = data.grid;
  grid.fill(0, 0, gw * gh);
  const st = useStore.getState();
  const sel = st.selectedId, hov = st.hovered?.id;
  for (const it of data.byImp) {
    if (it.want < 0.02 && it.b.id !== sel && it.b.id !== hov) { it.keep = 1; continue; }
    tmpV.copy(it.p).project(camera);
    if (tmpV.z > 1 || tmpV.x < -1.1 || tmpV.x > 1.1 || tmpV.y < -1.1 || tmpV.y > 1.1) { it.keep = 1; continue; }
    const sx = (tmpV.x * 0.5 + 0.5) * W, sy = (-tmpV.y * 0.5 + 0.5) * H;
    const cx = Math.floor(sx / cell) + 1, cy = Math.floor(sy / cell) + 1;
    const forced = it.b.id === sel || it.b.id === hov;
    if (!forced && grid[cy * gw + cx]) { it.keep = 0; continue; }
    it.keep = 1;
    // Claim the cells under the star's visible glow (at least the cell itself and its neighbours).
    const r = Math.max(cell * 0.75, starPx(it.imp, scale) * 0.3);
    const rc = Math.ceil(r / cell);
    for (let y = Math.max(0, cy - rc); y <= Math.min(gh - 1, cy + rc); y++) {
      for (let x = Math.max(0, cx - rc); x <= Math.min(gw - 1, cx + rc); x++) {
        const dx = (x - 0.5) * cell - sx, dy = (y - 0.5) * cell - sy;
        if (dx * dx + dy * dy <= (r + cell * 0.5) * (r + cell * 0.5)) grid[y * gw + x] = 1;
      }
    }
  }
}

export default function Stars() {
  const terrainReady = useStore((s) => s.terrainReady);
  const catalogReady = useStore((s) => s.catalogReady);
  const filtered = useFilteredBattles();
  const visible = useMemo(() => new Set(filtered.map((b) => b.id)), [filtered]);
  const { gl, camera, size } = useThree();

  const data = useMemo(() => {
    if (!terrainReady) return null;
    const list = [...BATTLES, ...(catalogReady ? CATALOG : [])];
    const n = list.length;
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), imp = new Float32Array(n), seed = new Float32Array(n);
    const c = new THREE.Color();
    const items = list.map((b, i) => {
      const p = worldPos(b.lon, b.lat, 0.03);
      pos.set(p, i * 3);
      c.set(ERA_BY_ID[b.era]?.color || COLORS.gold);
      if (b.tier === 'catalog') c.lerp(new THREE.Color('#e9e4d6'), 0.25);
      col.set([c.r, c.g, c.b], i * 3);
      imp[i] = importanceOf(b);
      seed[i] = ((i * 2654435761) % 1000) / 1000;
      return { b, i, alpha: 0, want: 0, keep: 1, p: new THREE.Vector3(...p), imp: imp[i], hidden: false };
    });
    // Brightest last, so they draw over the faint ones.
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('aImp', new THREE.BufferAttribute(imp, 1));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(new Float32Array(n), 1));
    geo.setAttribute('aState', new THREE.BufferAttribute(new Float32Array(n), 1));
    const order = [...items.keys()].sort((a, b) => imp[a] - imp[b]);
    geo.setIndex(order);
    geo.computeBoundingSphere();
    const mat = new THREE.ShaderMaterial({
      vertexShader: vert, fragmentShader: frag, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
      uniforms: { uScale: { value: 1 }, uTime: { value: 0 }, uPx: { value: 1 } },
    });
    const byImp = [...items].sort((p, q) => q.imp - p.imp);
    return { items, geo, mat, imp, byImp, tick: 0, grid: null };
  }, [terrainReady, catalogReady]);
  useEffect(() => () => { data?.geo.dispose(); data?.mat.dispose(); }, [data]);
  if (import.meta.env.DEV || (() => { try { return localStorage.getItem('tow.debug'); } catch { return null; } })()) { window.__stars = data; window.__store = useStore; }

  // ---- Screen-space picking ----
  const hoverId = useRef(null);
  useEffect(() => {
    if (!data) return undefined;
    const el = gl.domElement;
    let downAt = null;
    const pick = (e) => {
      const st = useStore.getState();
      if (st.viewMode !== 'map') return null;
      const rect = el.getBoundingClientRect();
      const mx = e.clientX - rect.left, my = e.clientY - rect.top;
      const scale = data.mat.uniforms.uScale.value;
      let best = null, bestD = Infinity;
      for (const it of data.items) {
        if (it.alpha < 0.08) continue;
        tmpV.copy(it.p).project(camera);
        if (tmpV.z > 1) continue;
        const sx = (tmpV.x * 0.5 + 0.5) * rect.width, sy = (-tmpV.y * 0.5 + 0.5) * rect.height;
        const d = Math.hypot(sx - mx, sy - my);
        const imp = it.imp;
        const reach = Math.max(8, (3.5 + 52 * Math.pow(Math.max(imp - 0.3, 0) / 0.7, 1.8)) * scale * 0.3);
        // Prefer the brighter star when several are within reach.
        const score = d / reach - imp * 0.3;
        if (d < reach && score < bestD) { bestD = score; best = it; }
      }
      return best;
    };
    const move = (e) => {
      if (e.buttons) return;
      const it = pick(e);
      const st = useStore.getState();
      if (it) {
        if (hoverId.current !== it.b.id) { hoverId.current = it.b.id; audio.hover(); }
        st.setHovered({ id: it.b.id, x: e.clientX, y: e.clientY });
        el.style.cursor = 'pointer';
      } else if (hoverId.current) {
        hoverId.current = null;
        st.setHovered(null);
        el.style.cursor = '';
      }
    };
    const down = (e) => { downAt = [e.clientX, e.clientY]; };
    const up = (e) => {
      if (!downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 6) return;
      const it = pick(e);
      if (it) focusBattle(it.b.id, { moveTimeline: false });
    };
    const leave = () => { hoverId.current = null; useStore.getState().setHovered(null); el.style.cursor = ''; };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointerleave', leave);
    return () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointerleave', leave);
    };
  }, [data, gl, camera]);

  useFrame((state, dt) => {
    if (!data) return;
    const st = useStore.getState();
    const { year, windowYears, viewMode, hovered, selectedId } = st;
    const k = Math.min(1, dt * 8);
    // Zoom reveal: how far out we are (0 close, 1 whole map). Minor battles need a closer look.
    const camDist = state.controls?.target ? state.camera.position.distanceTo(state.controls.target) : 40;
    const zoomT = THREE.MathUtils.clamp((camDist - 2.5) / 55, 0, 1);
    // At the whole-map view about the top 7% (the major battles) show; all of them by close-up.
    // A phone screen is a fifth of the area, so it keeps only the more important ones until you zoom in.
    const impMin = size.width < 700 ? 0.68 * Math.pow(zoomT, 0.4) : 0.46 * Math.pow(zoomT, 0.9);
    const all = windowYears >= 1000;
    // Around a year only that time's battles compete for the map, so the bar drops until about a
    // hundred and fifty of them stand on it: a quiet decade still shows what was fought in it.
    const key = `${Math.floor(year)}|${windowYears}|${size.width < 700}`;
    if (data.key !== key || data.vis !== visible) {
      data.key = key; data.vis = visible; data.bar = 9;
      if (!all) { let n = size.width < 700 ? 60 : 150; data.bar = 0; for (const it of data.byImp) if (visible.has(it.b.id) && timeDistance(it.b, year) < windowYears && --n <= 0) { data.bar = it.imp; break; } }
    }
    const aA = data.geo.attributes.aAlpha, aS = data.geo.attributes.aState;
    const narrow = size.width < 700;
    const uScale = THREE.MathUtils.lerp(1.9, 0.85, Math.sqrt(zoomT)) * (narrow ? 0.55 : 1);
    const bar = Math.min(impMin, data.bar);
    for (let i = 0; i < data.items.length; i++) {
      const it = data.items[i];
      const b = it.b;
      let target = visible.has(b.id) ? (all ? 1 : timeAlpha(timeDistance(b, year), windowYears)) : 0;
      target *= THREE.MathUtils.smoothstep(it.imp, bar - 0.07, bar + 0.03);
      if (target > 0 || (!all && isNow(b, year))) target = isNow(b, year) && visible.has(b.id) && !all ? 1 : target;
      if (viewMode !== 'map') target = 0;
      if (!(target >= 0)) target = 0;
      it.want = target;
    }
    // ---- Declutter: in screen space, a star only shows where no more major star already stands.
    // Majors claim the ground their glow covers, so a crowd of minor battles never piles up into
    // one white blot; zooming in spreads them apart and they come back. Re-run every few frames.
    if ((data.tick = (data.tick + 1) % 4) === 0) declutter(data, state.camera, size, narrow ? 30 : 20, uScale);
    for (let i = 0; i < data.items.length; i++) {
      const it = data.items[i];
      const b = it.b;
      let target = it.want * it.keep;
      if (viewMode === 'map' && (b.id === selectedId || (hovered && hovered.id === b.id))) target = 1;
      it.alpha += (target - it.alpha) * k;
      if (!Number.isFinite(it.alpha)) it.alpha = 0;
      aA.setX(i, it.alpha);
      let s = 0;
      if (it.alpha > 0.05 && !all && isNow(b, year)) s = 1;
      if (hovered && hovered.id === b.id) s = 3;
      if (b.id === selectedId) s = 2;
      aS.setX(i, s);
    }
    aA.needsUpdate = true;
    aS.needsUpdate = true;
    // Stars grow as you come closer (about twice the size from the whole map to a region).
    data.mat.uniforms.uScale.value = uScale;
    // Point sizes are in render-target pixels: follow the pipeline's render scale too.
    data.mat.uniforms.uPx.value = state.gl.getPixelRatio() * (renderStats.scale || 1);
    data.mat.uniforms.uTime.value = state.clock.elapsedTime;
  });

  if (!data) return null;
  return <><StarNames data={data} /><points geometry={data.geo} material={data.mat} frustumCulled={false} renderOrder={8} raycast={() => null} /></>;
}

/** Names beside the battles of the year on the timeline (most important first, never over one another or the panels). */
function StarNames({ data }) {
  const { gl, camera, size } = useThree();
  const ref = useRef({ div: null, els: [], tick: 0, hud: [], hudAt: 0 });
  useEffect(() => {
    const div = document.createElement('div'); div.className = 'pointer-events-none absolute inset-0 overflow-hidden'; div.style.zIndex = '2';
    gl.domElement.parentElement.appendChild(div);
    const s = ref.current; s.div = div;
    s.els = Array.from({ length: 10 }, () => { const e = document.createElement('div'); e.style.cssText = 'position:absolute;left:0;top:0;display:none;white-space:nowrap;font:600 12px Inter,system-ui,sans-serif;color:#ffe9b8;text-shadow:0 0 3px #03060d,0 0 6px #03060d,0 1px 2px #000'; div.appendChild(e); return e; });
    return () => { div.remove(); s.div = null; };
  }, [gl]);
  useFrame(() => {
    const s = ref.current; if (!s.div || (s.tick = (s.tick + 1) % 2)) return;
    const st = useStore.getState(); let n = 0;
    if (st.viewMode === 'map' && st.windowYears < 1000) {
      const now = performance.now();
      if (now - s.hudAt > 500) { s.hudAt = now; const r0 = gl.domElement.getBoundingClientRect(); s.hud = [...document.querySelectorAll('.glass, .glass-solid, .hud-btn, .tow-avoid')].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0).map((r) => [r.left - r0.left, r.top - r0.top, r.right - r0.left, r.bottom - r0.top]); }
      const placed = [...s.hud], max = size.width < 700 ? 4 : s.els.length;
      for (const it of data.byImp) {
        if (n >= max) break;
        if (it.alpha < 0.3 || !isNow(it.b, st.year)) continue;
        tmpV.copy(it.p).project(camera); if (tmpV.z > 1) continue;
        const x = (tmpV.x * 0.5 + 0.5) * size.width + 11, y = (-tmpV.y * 0.5 + 0.5) * size.height - 8, w = it.b.name.length * 6.7 + 6, box = [x, y, x + w, y + 16];
        if (x < 0 || box[2] > size.width || y < 0 || box[3] > size.height || placed.some((q) => box[0] < q[2] && box[2] > q[0] && box[1] < q[3] && box[3] > q[1])) continue;
        placed.push(box); const e = s.els[n++]; if (e.textContent !== it.b.name) e.textContent = it.b.name; e.style.display = 'block'; e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
      }
    }
    for (; n < s.els.length; n++) if (s.els[n].style.display !== 'none') s.els[n].style.display = 'none';
  });
  return null;
}

