// Historical border lines and territory names, drawn as vectors so they stay crisp at any zoom.
// Lines: screen-space ribbons (three's LineSegments2): a dark core with a thin parchment halo, so
// they read on dark forest and pale desert alike; slightly thicker when zoomed out. Shared borders
// are near-black, edges of unclaimed land a softer umber. Two snapshots
// cross-fade with the timeline. Labels: DOM text sized by territory area and zoom, de-cluttered.
import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { heightAtWorld } from '../utils/geo.js';
import { bordersBlend, getSnapshot, settledYear, mayBuild } from '../utils/borders.js';
import { polityCss } from '../utils/mapPaint.js';
import { depthBiasLine } from '../utils/drape.js';
import { useStore } from '../store/useStore.js';

const LIFT = 0.01;
// Vertex colours carry only the strength of each kind; the material colour sets the theme:
// on the dark atlas, gold lines over a navy halo; on satellite, dark lines over a parchment halo.
const K_SHARED = new THREE.Color(1, 1, 1);
const K_EDGE = new THREE.Color(0.62, 0.62, 0.62);
const THEME = {
  atlas: { core: new THREE.Color('#e3b45c'), halo: new THREE.Color('#03060d'), inner: new THREE.Color('#b89a68'), haloO: 0.55 },
  satellite: { core: new THREE.Color('#1a1008'), halo: new THREE.Color('#e3cc94'), inner: new THREE.Color('#2a1c10'), haloO: 0.3 },
};

// Draping: a segment is split only where the relief bends away from it, so flat country and the
// sea cost one segment per source vertex and mountains get as many as they need.
const DRAPE_TOL = 0.004, DRAPE_MIN = 0.015;
function drape(pos, col, c, ax, ay, az, bx, by, bz, depth) {
  const d = Math.hypot(bx - ax, bz - az);
  if (depth < 7 && d > DRAPE_MIN) {
    const mx = (ax + bx) / 2, mz = (az + bz) / 2, my = heightAtWorld(mx, mz) + LIFT;
    if (Math.abs(my - (ay + by) / 2) > DRAPE_TOL || d > 0.6) {
      drape(pos, col, c, ax, ay, az, mx, my, mz, depth + 1);
      drape(pos, col, c, mx, my, mz, bx, by, bz, depth + 1);
      return;
    }
  }
  pos.push(ax, ay, az, bx, by, bz);
  col.push(c.r, c.g, c.b, c.r, c.g, c.b);
}

// Source vertices closer together than this (world units, 1 = ~75 km) are merged: invisible at any
// zoom the map allows, and it keeps the ribbon count down (phones merge a little more).
let MERGE = 0.004;
function setBorderDetail(isPhone) { MERGE = isPhone ? 0.01 : 0.004; }
function buildLines(snap, pick) {
  const pos = [];
  const colCore = [];
  for (const l of snap.lines) {
    // Kind 3: borders between members of one realm (duchies of the Empire, vassals of one overlord).
    // Kind 4: the outer border of the Holy Roman Empire, drawn in gold.
    if (!pick(l.kind)) continue;
    const p = l.pts;
    const c = l.kind === 2 ? K_EDGE : K_SHARED;
    let px = p[0], pz = p[1], py = heightAtWorld(px, pz) + LIFT;
    for (let i = 2; i < p.length; i += 2) {
      const x = p[i], z = p[i + 1];
      if (i < p.length - 2 && Math.abs(x - px) + Math.abs(z - pz) < MERGE) continue;
      const y = heightAtWorld(x, z) + LIFT;
      drape(pos, colCore, c, px, py, pz, x, y, z, 0);
      px = x; pz = z; py = y;
    }
  }
  if (!pos.length) pos.push(0, -50, 0, 0, -50, 0), colCore.push(0, 0, 0, 0, 0, 0);
  // One geometry for the dark casing and the core: the casing material ignores the colours.
  const core = new LineSegmentsGeometry();
  core.setPositions(pos);
  core.setColors(colCore);
  return { core, casing: core };
}

function makeMaterials() {
  const casing = new LineMaterial({ color: THEME.atlas.halo, linewidth: 4.4, transparent: true, opacity: 0, depthWrite: false, worldUnits: false });
  const core = new LineMaterial({ color: 0xffffff, vertexColors: true, linewidth: 2.2, transparent: true, opacity: 0, depthWrite: false, worldUnits: false });
  const inner = new LineMaterial({ color: THEME.atlas.inner, linewidth: 1.1, transparent: true, opacity: 0, depthWrite: false, worldUnits: false, dashed: false });
  const gold = new LineMaterial({ color: new THREE.Color('#ffd257'), linewidth: 5, transparent: true, opacity: 0, depthWrite: false, worldUnits: false });
  const goldCase = new LineMaterial({ color: new THREE.Color('#1a1204'), linewidth: 5, transparent: true, opacity: 0, depthWrite: false, worldUnits: false });
  const mats = { casing, core, inner, gold, goldCase };
  Object.values(mats).forEach((m) => depthBiasLine(m));
  return mats;
}

export default function Borders() {
  const { size, gl } = useThree();
  const group = useRef();
  const slots = useMemo(() => [0, 1].map(() => ({ year: null, mats: makeMaterials(), objs: null })), []);
  const fade = useRef(0);
  const antialiased = useMemo(() => gl.getContextAttributes()?.antialias === true, [gl]);
  setBorderDetail(size.width < 700);

  useEffect(() => () => {
    for (const s of slots) {
      Object.values(s.mats).forEach((m) => m.dispose());
      if (s.objs) new Set(Object.values(s.objs).map((o) => o.geometry)).forEach((g0) => g0.dispose());
    }
  }, [slots]);

  if (import.meta.env.DEV) window.__borders = slots;
  useFrame((state, dt) => {
    const st = useStore.getState();
    const { a, b, t } = bordersBlend(settledYear(st.year, st.playing), st.playing ? st.speed : 0);
    const want = [a, b];
    // Reuse a slot that already holds the year we need in the other position.
    if (slots[0].year === want[1] && slots[1].year === want[0] && want[0] !== want[1]) slots.reverse();
    for (let i = 0; i < 2; i++) {
      const s = slots[i];
      if (want[i] == null || s.year === want[i]) continue;
      const snap = getSnapshot(want[i]);
      if (!snap || !mayBuild(state.clock.elapsedTime)) continue;
      if (s.objs) {
        group.current.remove(...Object.values(s.objs));
        new Set(Object.values(s.objs).map((o) => o.geometry)).forEach((g0) => g0.dispose());
      }
      const g = buildLines(snap, (k) => k === 1 || k === 2);
      const gi = buildLines(snap, (k) => k === 3);
      const gg = buildLines(snap, (k) => k === 4);
      const casing = new LineSegments2(g.casing, s.mats.casing);
      const core = new LineSegments2(g.core, s.mats.core);
      const inner = new LineSegments2(gi.core, s.mats.inner);
      const goldCase = new LineSegments2(gg.casing, s.mats.goldCase);
      const gold = new LineSegments2(gg.core, s.mats.gold);
      inner.renderOrder = 3; casing.renderOrder = 3; core.renderOrder = 4; goldCase.renderOrder = 5; gold.renderOrder = 6;
      s.objs = { casing, core, inner, goldCase, gold };
      for (const o of Object.values(s.objs)) { o.frustumCulled = false; o.raycast = () => null; }
      group.current.add(inner, casing, core, goldCase, gold);
      s.year = want[i];
    }
    const on = st.showFactions && st.viewMode === 'map';
    // Thicker when zoomed out so borders stay legible across the whole map.
    const far = Math.min(1, Math.max(0, (state.camera.position.y - 6) / 30));
    // (camera height: 0 close in, 1 whole map)
    fade.current += ((on ? 1 : 0) - fade.current) * Math.min(1, dt * 4);
    const same = want[0] === want[1];
    const wA = same ? 1 : 1 - t, wB = same ? 0 : t;
    const ws = [wA, wB];
    for (let i = 0; i < 2; i++) {
      const m = slots[i].mats;
      const ok = slots[i].year === want[i];
      const o = ok ? fade.current * ws[i] : 0;
      // Same blend as the terrain: dark atlas from afar, satellite close in (or when chosen).
      const at = st.mapStyle === 'satellite' ? 0 : THREE.MathUtils.smoothstep(state.camera.position.y, 2.2, 7.5);
      const A = THEME.atlas, S = THEME.satellite;
      m.core.color.copy(S.core).lerp(A.core, at); m.casing.color.copy(S.halo).lerp(A.halo, at); m.inner.color.copy(S.inner).lerp(A.inner, at);
      m.casing.opacity = o * THREE.MathUtils.lerp(S.haloO, A.haloO, at);
      m.core.opacity = o * 0.95;
      // Internal (member) borders appear as you zoom in.
      // (On phones the whole continent is ~400 px wide: member borders wait until you zoom in.)
      m.inner.opacity = o * 0.75 * (1 - (size.width < 700 ? 1 : 0.65) * far);
      // Phones show the whole continent in ~400 CSS px, so the same width reads much heavier there.
      const narrow = size.width < 700 ? 0.7 : 1;
      m.core.linewidth = (2.0 + 1.1 * far) * narrow;
      m.casing.linewidth = m.core.linewidth + 1.6 * narrow;
      // With a multisampled canvas (phones, no post stack) the ribbons' edges are smoothed per sample.
      const a2c = antialiased;
      if (m.core.alphaToCoverage !== a2c) { m.core.alphaToCoverage = m.casing.alphaToCoverage = a2c; m.core.needsUpdate = m.casing.needsUpdate = true; }
      m.casing.resolution.set(size.width * gl.getPixelRatio(), size.height * gl.getPixelRatio());
      m.core.resolution.copy(m.casing.resolution);
      m.inner.linewidth = 1.15 * narrow;
      if (m.inner.alphaToCoverage !== a2c) { m.inner.alphaToCoverage = a2c; m.inner.needsUpdate = true; }
      m.inner.resolution.copy(m.casing.resolution);
      // The Empire's outer border: gold over a dark edge, a little bolder than ordinary borders.
      m.gold.opacity = o; m.goldCase.opacity = o * 0.8;
      m.gold.linewidth = (3.0 + 1.3 * far) * narrow; m.goldCase.linewidth = m.gold.linewidth + 2.4 * narrow;
      if (m.gold.alphaToCoverage !== a2c) { m.gold.alphaToCoverage = m.goldCase.alphaToCoverage = a2c; m.gold.needsUpdate = m.goldCase.needsUpdate = true; }
      m.gold.resolution.copy(m.casing.resolution); m.goldCase.resolution.copy(m.casing.resolution);
      if (slots[i].objs) for (const ob of Object.values(slots[i].objs)) ob.visible = o > 0.01 && ob.material.opacity > 0.01;
    }
  });

  return (
    <group ref={group}>
      <BorderLabels />
    </group>
  );
}

/** Territory names as DOM text: big empires in large letter-spaced capitals, small ones only when zoomed in. */
function BorderLabels() {
  const { gl, camera, size } = useThree();
  const host = useRef(null);
  const state = useRef({ year: null, items: [], tick: 0, opacity: 0, hud: [] });

  useEffect(() => {
    const parent = gl.domElement.parentElement;
    const div = document.createElement('div');
    div.className = 'pointer-events-none absolute inset-0 overflow-hidden';
    div.style.zIndex = '1';
    parent.appendChild(div);
    host.current = div;
    return () => { div.remove(); host.current = null; };
  }, [gl]);

  const v = useMemo(() => new THREE.Vector3(), []);
  const v2 = useMemo(() => new THREE.Vector3(), []);
  useFrame((_, dt) => {
    const div = host.current;
    if (!div) return;
    const st = useStore.getState();
    const s = state.current;
    const { a, b, t } = bordersBlend(settledYear(st.year, st.playing), st.playing ? st.speed : 0);
    const year = t < 0.5 ? a : b;
    const snap = year != null ? getSnapshot(year) : null;
    if (snap && s.year !== year) {
      div.replaceChildren();
      s.items = snap.polities.filter((p) => p.area > 0.02).sort((p, q) => q.area - p.area).map((p) => {
        const el = document.createElement('div');
        const name = p.name.toUpperCase();
        el.textContent = name;
        el.style.cssText = `position:absolute;left:0;top:0;white-space:nowrap;font-family:"Cormorant Garamond",Georgia,"Times New Roman",serif;font-weight:700;letter-spacing:0.18em;color:#fff7e2;text-shadow:0 0 3px rgba(0,0,0,.95),0 0 8px rgba(0,0,0,.7),0 0 1px ${polityCss(p, 1)};will-change:transform;display:none;`;
        div.appendChild(el);
        return { p, el, name, x: p.lp[0], z: p.lp[1], y: heightAtWorld(p.lp[0], p.lp[1]) + 0.02 };
      });
      s.year = year;
    }
    const on = st.showFactions && st.viewMode === 'map';
    s.opacity += ((on ? 1 : 0) - s.opacity) * Math.min(1, dt * 4);
    div.style.opacity = String(s.opacity);
    if (s.opacity < 0.02) return;
    s.tick += 1;
    if (s.tick % 2) return; // every other frame is plenty for labels
    // Keep names off the HUD: panels (.glass) and buttons are re-measured twice a second.
    const nowMs = performance.now();
    if (!s.hudAt || nowMs - s.hudAt > 500) {
      s.hudAt = nowMs;
      const r0 = gl.domElement.getBoundingClientRect();
      s.hud = [...document.querySelectorAll('.glass, .hud-btn, .tow-avoid')].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0)
        .map((r) => [r.left - r0.left - 8, r.top - r0.top - 8, r.right - r0.left + 8, r.bottom - r0.top + 8]);
    }
    const placed = [...s.hud];
    const W = size.width, H = size.height;
    for (const it of s.items) {
      v.set(it.x, it.y, it.z).project(camera);
      if (v.z > 1 || v.x < -1.2 || v.x > 1.2 || v.y < -1.2 || v.y > 1.2) { it.el.style.display = 'none'; continue; }
      v2.set(it.x + Math.sqrt(it.p.area) * 0.5, it.y, it.z).project(camera);
      const sx = (v.x * 0.5 + 0.5) * W, sy = (-v.y * 0.5 + 0.5) * H;
      const span = Math.hypot((v2.x - v.x) * 0.5 * W, (v2.y - v.y) * 0.5 * H) * 2; // ~territory width in px
      let fs = Math.min(30, span / (it.name.length * 0.9 + 2));
      if (fs < 8.5) { it.el.style.display = 'none'; continue; }
      const wpx = it.name.length * fs * 0.86, hpx = fs * 1.3;
      const box = [sx - wpx / 2, sy - hpx / 2, sx + wpx / 2, sy + hpx / 2];
      if (box[0] < 0 || box[2] > W || box[1] < 0 || box[3] > H || placed.some((q) => box[0] < q[2] && box[2] > q[0] && box[1] < q[3] && box[3] > q[1])) { it.el.style.display = 'none'; continue; }
      placed.push(box);
      it.el.style.display = 'block';
      it.el.style.fontSize = `${fs.toFixed(1)}px`;
      it.el.style.transform = `translate(${(sx - wpx / 2).toFixed(1)}px, ${(sy - hpx / 2).toFixed(1)}px)`;
    }
  });
  return null;
}
