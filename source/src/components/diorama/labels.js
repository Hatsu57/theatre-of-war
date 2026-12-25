// Name labels in the replays: each stands on a short stem above its own troops or ships and steps up
// when another label is in its place. Labels that still find no room fade out; place names give way to units.
// The website's own panels (top bar, forces, controls) are kept clear too: a label that would slide under one
// goes below its troops instead, and troops hidden behind a panel show none.
import * as THREE from 'three';

const GAP = 3, STEM = 9, MAX_LIFT = 96, v = new THREE.Vector3();

export class LabelLayout {
  constructor() { this.items = new Map(); this.boxes = []; this.panels = []; this.looked = -1e9; this.ro = null; }

  /** Where the panels lie over the picture, looked up a few times a second. */
  look(size) {
    const now = performance.now(); if (now - this.looked < 350) return; this.looked = now; this.panels.length = 0;
    const c = document.querySelector('canvas')?.getBoundingClientRect(); if (!c) return;
    for (const e of document.querySelectorAll('header, footer, .glass, .glass-solid')) {
      const r = e.getBoundingClientRect(); if (r.width < 60 || r.height < 16 || r.height > size.height * 0.8 || e.closest('[data-unit-label]')) continue;
      this.panels.push([r.left - c.left - 4, r.right - c.left + 4, r.top - c.top - 4, r.bottom - c.top + 4]);
    }
    this.panels.push([-1e5, 1e5, -1e5, 0]); // and the picture's upper edge
  }

  /** el: the label's own element, centred by its parent on the anchor point. kind: 'unit' or 'place'. */
  set(id, el, kind, at = null) {
    const old = this.items.get(id);
    if (!el) { if (old) this.ro?.unobserve(old.el); this.items.delete(id); return; }
    if (old && old.el === el) { if (at) old.at.set(...at); return; }
    // Sizes are read when they change (a font arriving, a new width), never by forcing a layout every frame.
    if (!this.ro) this.ro = new ResizeObserver((es) => { for (const e of es) for (const it of this.items.values()) if (it.el === e.target) { it.w = e.target.offsetWidth; it.h = e.target.offsetHeight; } });
    this.ro.observe(el);
    this.items.set(id, { id, el, stem: el.querySelector('[data-stem]'), kind, at: new THREE.Vector3(...(at || [0, 0, 0])), w: 0, h: 0, lift: 0, goal: 0, alpha: 0, show: 0, on: false, rank: 0, off: false, dim: 1 });
  }

  update(root, camera, size, hover, dt) {
    if (!root) return;
    this.look(size);
    const list = [], P = this.panels, under = (l, r, t, b) => P.some((p) => l < p[1] && r > p[0] && t < p[3] && b > p[2]);
    for (const it of this.items.values()) {
      if (!it.w) { it.w = it.el.offsetWidth; it.h = it.el.offsetHeight; }
      v.copy(it.at); root.localToWorld(v).project(camera);
      const ox = it.px, oy = it.py;
      it.x = (v.x * 0.5 + 0.5) * size.width; it.y = (0.5 - v.y * 0.5) * size.height; it.z = v.z;
      it.px = it.x; it.py = it.y; it.cut = Math.hypot(it.x - ox, it.y - oy) > 70; // the camera cut to another shot: no gliding
      if (it.off || v.z > 1 || !it.w || it.x < -20 || it.x > size.width + 20 || it.y < 0 || it.y > size.height + 60 || under(it.x, it.x, it.y, it.y)) { it.goal = 0; it.show = 0; it.on = false; continue; }
      // Units before places, the pointed-at one first, then the nearest; one already shown keeps its turn.
      it.rank = (it.id === hover ? -1e6 : 0) + (it.kind === 'unit' ? 0 : 1e5) - it.y - (it.on ? 14 : 0);
      list.push(it);
    }
    list.sort((a, b) => a.rank - b.rank);
    const B = this.boxes; B.length = 0;
    for (const it of list) {
      // Near the picture's edge a label slides sideways to stay readable; its stem still points at the troops.
      const half = it.w / 2 + 6, ax = it.x;
      it.side = it.kind === 'unit' ? Math.max(half - ax, Math.min(size.width - half - ax, 0)) : 0;
      it.x += it.side;
      const base = it.kind === 'unit' ? STEM : 0, hw = it.w / 2 + GAP;
      let lift = 0, bottom = it.kind === 'unit' ? it.y - base : it.y + it.h / 2, ok = false;
      for (let n = 0; n < 12; n++) {
        const hit = B.find((b) => it.x - hw < b[1] && it.x + hw > b[0] && bottom - it.h - GAP < b[3] && bottom + GAP > b[2]);
        if (!hit) { ok = true; break; }
        const up = bottom - (hit[2] - GAP - 0.5); lift += up; bottom -= up;
        if (lift > (it.kind === 'unit' ? MAX_LIFT : 0)) break;
      }
      const L = it.x - it.w / 2, Rr = it.x + it.w / 2;
      if (ok && under(L, Rr, bottom - it.h, bottom)) {
        ok = false;
        if (it.kind === 'unit') for (let n = 0; n < 4 && !ok; n++) { lift = -(base + it.h + 6 + n * (it.h + GAP + 1)); bottom = it.y - base - lift; ok = !under(L, Rr, bottom - it.h, bottom) && !B.some((b) => it.x - hw < b[1] && it.x + hw > b[0] && bottom - it.h - GAP < b[3] && bottom + GAP > b[2]); }
      }
      it.on = ok; it.show = ok ? 1 : 0;
      if (ok) { it.goal = lift; B.push([it.x - it.w / 2, it.x + it.w / 2, bottom - it.h, bottom]); }
    }
    const k = 1 - Math.exp(-dt * 9);
    for (const it of this.items.values()) {
      if (it.alpha < 0.02 || it.cut) it.lift = it.goal; else it.lift += (it.goal - it.lift) * k;
      if (it.cut && !it.show) it.alpha = 0;
      it.alpha += (it.show * it.dim - it.alpha) * k;
    }
    // Two labels changing places never cross: the lesser one goes straight to its own.
    const shown = this.shown || (this.shown = []); shown.length = 0;
    const box = (it) => { const bot = it.kind === 'unit' ? it.y - STEM - it.lift : it.y + it.h / 2; return [it.x - it.w / 2, it.x + it.w / 2, bot - it.h, bot]; };
    const meets = (q) => shown.some((b) => q[0] < b[1] && q[1] > b[0] && q[2] < b[3] && q[3] > b[2]);
    for (const it of list) {
      if (it.alpha < 0.05) continue;
      let q = box(it); if (meets(q)) { it.lift = it.goal; q = box(it); if (!it.show || meets(q)) { it.alpha = 0; continue; } }
      if (!it.show && under(...q)) { it.alpha = 0; continue; }
      shown.push(q);
    }
    for (const it of this.items.values()) {
      const dy = it.kind === 'unit' ? -(it.h / 2 + STEM + it.lift) : 0;
      it.el.style.transform = `translate3d(${(it.side || 0).toFixed(1)}px,${dy.toFixed(1)}px,0)`;
      it.el.style.opacity = it.alpha < 0.02 ? '0' : it.alpha.toFixed(2);
      if (it.stem) it.stem.style.left = `calc(50% - ${(it.side || 0).toFixed(1)}px)`;
      if (it.stem) it.stem.style.height = `${Math.max(0, STEM + it.lift).toFixed(1)}px`;
    }
  }
}
