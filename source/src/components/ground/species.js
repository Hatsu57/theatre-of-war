// Tree species for the Ground View and the replay board, chosen by region and era.
//
// Broadleaves and conifers are grown with EZ-Tree (Daniel Greenheck, MIT) from its presets, reshaped
// per species (crown form, branch angles, bark and leaf type). The date palm is built here: a ringed,
// slightly leaning trunk and a crown of arching, V-folded fronds whose leaflets are drawn into a
// texture. Every species is returned in tree-local units (height or crown width up to 1), with bark
// and leaf geometry kept apart so they can take their own materials.
import * as THREE from 'three';
import { Tree as EzTree } from '@dgreenheck/ez-tree';

/**
 * base: EZ-Tree preset; tune(o): edits its options; leaf: linear-light foliage colour; size: height
 * range in metres; conifer: evergreen needles (snow sits on them).
 */
export const SPECIES = {
  oak: { base: 'Oak Medium', seed: 4127, leaf: [0.12, 0.2, 0.06], size: [14, 24] },
  ash: { base: 'Ash Medium', seed: 911, leaf: [0.13, 0.21, 0.07], size: [16, 26] },
  beech: {
    base: 'Ash Medium', seed: 2207, leaf: [0.15, 0.23, 0.06], size: [18, 28],
    tune(o) {
      // Smooth grey bark, a dense domed crown of oval leaves on wide-spreading limbs.
      o.bark.type = 'birch'; o.bark.tint = 0x8f8d86; o.bark.textureScale = { x: 1, y: 3 };
      o.leaves.type = 'aspen'; o.leaves.count = 20; o.leaves.size = 2.3;
      o.branch.angle[1] = 58; o.branch.children[0] = 8; o.branch.start[1] = 0.3;
      o.branch.gnarliness[1] = 0.1; o.branch.gnarliness[2] = 0.1;
    },
  },
  birch: {
    base: 'Aspen Medium', seed: 1501, leaf: [0.19, 0.27, 0.08], size: [12, 20],
    tune(o) { o.branch.angle[1] = 52; o.branch.force.strength = -0.01; o.leaves.count = 13; },
  },
  poplar: {
    base: 'Aspen Medium', seed: 6203, leaf: [0.15, 0.23, 0.07], size: [20, 30],
    tune(o) {
      // Lombardy poplar: a tall, narrow column of upswept branches (roadside and riverbank tree).
      o.bark.type = 'oak'; o.bark.tint = 0xb9b2a4;
      o.branch.angle[1] = 21; o.branch.angle[2] = 26; o.branch.children[0] = 34; o.branch.start[1] = 0.09;
      o.branch.length[1] = 12; o.branch.length[2] = 5; o.branch.force.strength = 0.03; o.leaves.count = 12; o.leaves.size = 3.1;
      o.branch.sections[1] = 6; o.branch.sections[2] = 4;
    },
    form: [[0, 0.9], [0.25, 1.15], [0.45, 1.2], [0.7, 0.95], [0.85, 0.68], [1, 0.3]], // full below, drawn out to a point
  },
  pine: { base: 'Pine Medium', seed: 77, leaf: [0.075, 0.13, 0.06], size: [15, 25], conifer: true },
  spruce: {
    base: 'Pine Medium', seed: 5303, leaf: [0.05, 0.1, 0.05], size: [18, 30], conifer: true,
    tune(o) {
      // Narrow spire with drooping limbs all the way down.
      o.branch.children[0] = 96; o.branch.start[1] = 0.08; o.branch.angle[1] = 100;
      o.branch.length[1] = 15; o.branch.force.strength = -0.02; o.leaves.count = 34;
    },
  },
  stonePine: {
    base: 'Oak Medium', seed: 3109, leaf: [0.08, 0.14, 0.06], size: [10, 16], conifer: true,
    tune(o) {
      // Mediterranean umbrella pine: a bare trunk forking into a flat, wide parasol of needles.
      o.type = 'evergreen'; o.bark.type = 'pine'; o.bark.textureScale = { x: 1, y: 2 };
      o.leaves.type = 'pine'; o.leaves.count = 26; o.leaves.size = 1.6; o.leaves.alphaTest = 0.3; o.leaves.start = 0.5;
      o.branch.start[1] = 0.62; o.branch.angle[1] = 38; o.branch.angle[2] = 62; o.branch.children[0] = 5;
      o.branch.length[1] = 16; o.branch.length[2] = 10; o.branch.force.strength = 0.02;
    },
  },
  cypress: { cypress: true, seed: 911, leaf: [0.05, 0.088, 0.036], size: [10, 20], conifer: true },
  olive: {
    base: 'Oak Medium', seed: 8821, leaf: [0.15, 0.18, 0.11], size: [5, 9],
    tune(o) {
      // Short, thick, twisted trunk and a low rounded crown of small grey-green leaves.
      o.bark.type = 'willow'; o.bark.tint = 0xb4ab9c;
      o.branch.length[0] = 18; o.branch.radius[0] = 2.2; o.branch.gnarliness[0] = 0.18; o.branch.twist[0] = 0.6;
      o.branch.start[1] = 0.35; o.branch.angle[1] = 50; o.branch.gnarliness[1] = 0.25; o.branch.gnarliness[2] = 0.25;
      o.leaves.type = 'ash'; o.leaves.size = 1.6; o.leaves.count = 22;
    },
  },
  scrub: { base: 'Bush 1', seed: 1201, leaf: [0.13, 0.16, 0.08], size: [1.6, 3.2] },
  scrub2: { base: 'Bush 2', seed: 77, leaf: [0.15, 0.17, 0.09], size: [1.4, 2.6] },
  palm: { palm: true, seed: 9, leaf: [0.14, 0.2, 0.07], size: [10, 18] },
};

/**
 * The trees of a region, as [species, weight] (weights sum to 1). Desert holds palms (oases) and
 * scrub; the Levant and North Africa olive, cypress and palm; the Mediterranean olive, cypress,
 * stone pine and oak; temperate Europe oak, beech, ash, birch, pine and roadside poplars; the
 * steppe birch, poplar and oak in its gullies; the north pine, spruce and birch.
 */
export function speciesFor({ lat, lon, arid = 0 }) {
  if (lat > 34.5 && lat < 37.6 && lon > 37.5 && lon < 48) return [['poplar', 0.45], ['scrub', 0.35], ['scrub2', 0.2]]; // the upper Euphrates and Jazira: too cold for dates
  if (arid > 0.8 || (lat < 31.5 && lon > -12)) return [['palm', 0.35], ['scrub', 0.4], ['scrub2', 0.25]];
  if (lat < 37 && lon > 20) return [['olive', 0.4], ['cypress', 0.15], ['palm', 0.15], ['scrub', 0.3]];
  if (lat < 37) return [['olive', 0.4], ['cypress', 0.15], ['palm', 0.1], ['stonePine', 0.15], ['scrub', 0.2]];
  if (lat < 44) return [['olive', 0.25], ['cypress', 0.2], ['stonePine', 0.2], ['oak', 0.25], ['scrub', 0.1]];
  if (lon > 38 && lat < 56) return [['birch', 0.3], ['poplar', 0.25], ['oak', 0.3], ['scrub', 0.15]];
  if (lat >= 57) return [['pine', 0.35], ['spruce', 0.3], ['birch', 0.3], ['oak', 0.05]];
  return [['oak', 0.3], ['beech', 0.2], ['ash', 0.1], ['birch', 0.1], ['pine', 0.2], ['poplar', 0.1]];
}

/** Trees that drop their leaves in winter. */
const BROADLEAF = new Set(['oak', 'ash', 'beech', 'birch', 'poplar']);

/** Picks a species index from cumulative weights with a uniform random number. */
export function pickSpecies(weights, r) {
  let acc = 0;
  for (let i = 0; i < weights.length; i++) { acc += weights[i][1]; if (r < acc) return i; }
  return weights.length - 1;
}

// ---------------------------------------------------------------- EZ-Tree growth
function growEz(sp) {
  const t = new EzTree();
  t.loadPreset(sp.base);
  const o = t.options;
  o.seed = sp.seed;
  sp.tune?.(o);
  const conifer = o.type === 'evergreen' && o.branch.levels <= 1;
  // Trimmed for speed: fewer sides and rings per branch, fewer and larger leaf cards.
  const seg = conifer ? { 0: 7, 1: 3, 2: 3, 3: 3 } : { 0: 7, 1: 5, 2: 3, 3: 3 };
  for (const k of Object.keys(o.branch.segments)) o.branch.segments[k] = Math.min(o.branch.segments[k], seg[k] ?? 3);
  for (const k of Object.keys(o.branch.sections)) o.branch.sections[k] = Math.max(k === '0' ? 5 : 2, Math.round(o.branch.sections[k] * (conifer ? 0.5 : 0.7)));
  o.leaves.count = Math.max(4, Math.round(o.leaves.count * 0.8));
  o.leaves.size *= 1.22;
  t.generate();
  const bark = t.branchesMesh.geometry.clone(), leaves = t.leavesMesh.geometry.clone();
  return { bark, leaves, src: { barkMat: t.branchesMesh.material, leafMap: t.leavesMesh.material.map, alphaTest: o.leaves.alphaTest ?? 0.5 }, ez: t };
}

// ---------------------------------------------------------------- date palm
function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

function rngOf(seed) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
}

/** Palm trunk bark: the diamond pattern of old frond bases (u around, v along the trunk). */
function palmBark() {
  return canvasTex(128, 256, (x, w, h) => {
    x.fillStyle = '#6e5f4b'; x.fillRect(0, 0, w, h);
    const r = rngOf(31);
    for (let row = 0; row < 16; row++) {
      for (let k = 0; k < 6; k++) {
        const cx = ((k + (row % 2) * 0.5) / 6) * w, cy = (row + 0.5) * (h / 16);
        const g = x.createLinearGradient(cx, cy - 8, cx, cy + 8);
        const l = 70 + r() * 40;
        g.addColorStop(0, `rgb(${l + 30},${l + 18},${l})`); g.addColorStop(1, `rgb(${l - 25},${l - 32},${l - 40})`);
        x.fillStyle = g;
        x.beginPath(); x.moveTo(cx - w / 12, cy - 4); x.lineTo(cx, cy - 9); x.lineTo(cx + w / 12, cy - 4); x.lineTo(cx, cy + 8); x.closePath(); x.fill();
      }
    }
    for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,240,210'},${0.05 + r() * 0.08})`; x.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 4); }
  });
}

/** Frond: a midrib with dozens of narrow leaflets on each side, alpha-cut (u across, v along). */
function palmFrond() {
  return canvasTex(256, 512, (x, w, h) => {
    x.clearRect(0, 0, w, h);
    const r = rngOf(77);
    for (let i = 0; i < 70; i++) {
      const v = 0.04 + (i / 70) * 0.94;
      const y = v * h;
      const len = w * 0.48 * Math.sin(Math.PI * Math.min(1, v * 1.15)) * (0.85 + r() * 0.2);
      for (const s of [-1, 1]) {
        const tone = 150 + r() * 60;
        x.strokeStyle = `rgb(${tone},${tone},${tone * 0.95})`;
        x.lineWidth = 2.2 + r() * 1.4;
        x.beginPath();
        x.moveTo(w / 2, y);
        x.quadraticCurveTo(w / 2 + s * len * 0.5, y + 6, w / 2 + s * len, y + 26 + r() * 12);
        x.stroke();
      }
    }
    x.strokeStyle = 'rgb(200,196,170)'; x.lineWidth = 5;
    x.beginPath(); x.moveTo(w / 2, 0); x.lineTo(w / 2, h); x.stroke();
  });
}

function growPalm(sp) {
  const r = rngOf(sp.seed);
  const H = 1;
  // Trunk: a gentle lean and curve, swelling a little at the foot.
  const lean = new THREE.Vector3(0.07, 0, 0.03);
  const axis = (t) => new THREE.Vector3(lean.x * t * t, H * 0.86 * t, lean.z * t * t);
  const pos = [], nrm = [], uv = [], idx = [];
  const RS = 9, LS = 14;
  for (let j = 0; j <= LS; j++) {
    const t = j / LS, c = axis(t);
    const rad = 0.03 * (1 - 0.3 * t) + 0.02 * Math.exp(-t * 14);
    for (let i = 0; i <= RS; i++) {
      const a = (i / RS) * Math.PI * 2;
      const n = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
      pos.push(c.x + n.x * rad, c.y, c.z + n.z * rad); nrm.push(n.x, 0, n.z); uv.push(i / RS, t * 9);
    }
  }
  for (let j = 0; j < LS; j++) for (let i = 0; i < RS; i++) {
    const a = j * (RS + 1) + i, b = a + 1, c = a + RS + 1, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const bark = new THREE.BufferGeometry();
  bark.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  bark.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  bark.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  bark.setIndex(idx);
  // Crown: ~18 fronds in two whorls, each an arching ribbon folded into a shallow V along its midrib.
  const top = axis(1);
  const fp = [], fn = [], fu = [], fi = [];
  const N = 18, SEG = 8;
  for (let k = 0; k < N; k++) {
    const yaw = (k / N) * Math.PI * 2 + r() * 0.3;
    const up = k % 2 ? 0.55 + r() * 0.25 : 0.15 + r() * 0.3; // inner whorl rises, outer droops
    const L = 0.38 + r() * 0.12;
    const dir = new THREE.Vector3(Math.cos(yaw), 0, Math.sin(yaw));
    const side = new THREE.Vector3(-dir.z, 0, dir.x);
    const base = fp.length / 3;
    for (let s = 0; s <= SEG; s++) {
      const t = s / SEG;
      // Arc: rises at the base, droops towards the tip.
      const along = L * t;
      const y = top.y + along * up - along * along * (1.6 + (1 - up) * 1.2);
      const c = new THREE.Vector3(top.x + dir.x * along * Math.cos(up * 0.5), y, top.z + dir.z * along * Math.cos(up * 0.5));
      const wdt = 0.09 * Math.sin(Math.PI * Math.min(1, t * 1.1 + 0.05));
      const fold = wdt * 0.45; // leaflets angle up from the midrib
      for (const sd of [-1, 0, 1]) {
        const p = c.clone().addScaledVector(side, sd * wdt);
        p.y += Math.abs(sd) * fold;
        fp.push(p.x, p.y, p.z);
        fn.push(0, 1, 0);
        fu.push((sd + 1) / 2, t);
      }
    }
    for (let s = 0; s < SEG; s++) {
      const a = base + s * 3;
      fi.push(a, a + 3, a + 1, a + 1, a + 3, a + 4, a + 1, a + 4, a + 2, a + 2, a + 4, a + 5);
    }
  }
  const leaves = new THREE.BufferGeometry();
  leaves.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3));
  leaves.setAttribute('normal', new THREE.Float32BufferAttribute(fn, 3));
  leaves.setAttribute('uv', new THREE.Float32BufferAttribute(fu, 2));
  leaves.setIndex(fi);
  const barkMat = new THREE.MeshStandardMaterial({ map: palmBark(), color: '#ffffff', roughness: 1 });
  return { bark, leaves, src: { barkMat, leafMap: palmFrond(), alphaTest: 0.4 }, ez: null };
}

// ---------------------------------------------------------------- Italian cypress
/** Upright sprays of scale leaves, alpha-cut at the edges, dense in the middle (v up the spray). */
function cypressSpray() {
  return canvasTex(256, 256, (x, w, h) => {
    x.clearRect(0, 0, w, h);
    const r = rngOf(411);
    for (let i = 0; i < 950; i++) {
      const v = r(), u = (r() + r() + r()) / 1.5 - 1, wide = 0.47 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.12 + v * 0.88)), 0.7);
      const px = w * (0.5 + u * wide), py = h * (1 - v * 0.94), len = 16 + r() * 22, lean = u * 0.55 + (r() - 0.5) * 0.5, tone = 95 + r() * 105;
      x.strokeStyle = `rgb(${tone},${tone},${tone * 0.94})`; x.lineWidth = 2.6 + r() * 2.6; x.lineCap = 'round';
      x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + lean * len * 0.3, py - len * 0.55, px + lean * len, Math.max(2, py - len)); x.stroke();
    }
  });
}

/** A dark flame-shaped column: a closed core with sprays laid up against it like tiles, a short bare foot. */
function growCypress(sp) {
  const r = rngOf(sp.seed), ph = [r() * 6.28, r() * 6.28, r() * 6.28];
  const rad = (t, a) => 0.088 * Math.pow(Math.min(1, t / 0.24), 0.5) * Math.pow(Math.max(0, 1 - t), 0.62) * 1.16 * (1 + 0.09 * Math.sin(a * 2 + ph[0] + t * 3) + 0.07 * Math.sin(a * 5 + ph[1] - t * 9) + 0.05 * Math.sin(t * 31 + ph[2] + a));
  const Y = (t) => 0.055 + 0.93 * t, pos = [], nrm = [], uv = [], idx = [];
  const RS = 12, LS = 16;
  for (let j = 0; j <= LS; j++) for (let i = 0; i <= RS; i++) { const t = j / LS, a = (i / RS) * Math.PI * 2, q = rad(t, a) * 0.74; pos.push(Math.cos(a) * q, Y(t) * 0.985, Math.sin(a) * q); nrm.push(Math.cos(a), 0.2, Math.sin(a)); uv.push(0.42 + 0.16 * (i % 2), 0.3 + 0.2 * (j % 2)); }
  for (let j = 0; j < LS; j++) for (let i = 0; i < RS; i++) { const a = j * (RS + 1) + i, c = a + RS + 1; idx.push(a, c, a + 1, a + 1, c, c + 1); }
  const N = 560, up = new THREE.Vector3(), side = new THREE.Vector3(), out = new THREE.Vector3(), p = new THREE.Vector3();
  for (let k = 0; k < N; k++) {
    // As many to a square of surface low as high; the golden angle keeps them from lining up.
    const t = 1 - Math.pow(1 - (k + r()) / N, 0.72), a = k * 2.39996 + r() * 0.5, q = rad(t, a), hh = (0.062 + r() * 0.05) * (1 - 0.35 * t), ww = hh * (0.36 + r() * 0.16), tilt = 0.1 + r() * 0.16, roll = (r() - 0.5) * 0.4, turn = a + (r() - 0.5) * 0.7;
    out.set(Math.cos(turn), 0, Math.sin(turn)); side.set(-out.z, 0, out.x); up.set(0, 1, 0).addScaledVector(out, tilt - 0.35 * t * t).addScaledVector(side, roll).normalize(); side.addScaledVector(up, -side.dot(up)).normalize();
    p.set(Math.cos(a) * q * 0.86, Y(t) - hh * 0.35, Math.sin(a) * q * 0.86);
    const b = pos.length / 3; for (const [x, y] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { pos.push(p.x + side.x * x * ww + up.x * y * hh, p.y + side.y * x * ww + up.y * y * hh, p.z + side.z * x * ww + up.z * y * hh); nrm.push(Math.cos(a), 0.25, Math.sin(a)); uv.push((x + 1) / 2, y); }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const geo = (P, n, q, i) => { const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); m.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); m.setAttribute('uv', new THREE.Float32BufferAttribute(q, 2)); m.setIndex(i); return m; };
  const bp = [], bn = [], bu = [], bi = [], BS = 8;
  for (let j = 0; j <= 3; j++) for (let i = 0; i <= BS; i++) { const a = (i / BS) * Math.PI * 2, t = j / 3, q = 0.017 - 0.006 * t + 0.008 * Math.exp(-t * 9); bp.push(Math.cos(a) * q, t * 0.5, Math.sin(a) * q); bn.push(Math.cos(a), 0, Math.sin(a)); bu.push(i / BS, t * 5); }
  for (let j = 0; j < 3; j++) for (let i = 0; i < BS; i++) { const a = j * (BS + 1) + i, c = a + BS + 1; bi.push(a, c, a + 1, a + 1, c, c + 1); }
  const barkTex = canvasTex(64, 128, (x, w, h) => { x.fillStyle = '#75685a'; x.fillRect(0, 0, w, h); const q = rngOf(5); for (let i = 0; i < 260; i++) { const l = 60 + q() * 90; x.fillStyle = `rgba(${l + 12},${l + 2},${l - 10},0.5)`; x.fillRect(q() * w, q() * h, 1 + q() * 2, 8 + q() * 34); } });
  return { bark: geo(bp, bn, bu, bi), leaves: geo(pos, nrm, uv, idx), src: { barkMat: new THREE.MeshStandardMaterial({ map: barkTex, color: '#ffffff', roughness: 1 }), leafMap: cypressSpray(), alphaTest: 0.4 }, ez: null };
}

/**
 * Grows a species: { bark, leaves, src: { barkMat, leafMap, alphaTest }, ez }, scaled so its
 * height (or crown width / 1.25) is 1, with 32-bit indices and crown normals bent outwards.
 */
/** Draws the crown in or out by height (form: [share of the height, factor] pairs); leaves keep their size. */
function shapeCrown(bark, leaves, form) {
  const top = Math.max(...[bark, leaves].map((g) => { g.computeBoundingBox(); return g.boundingBox.max.y; }));
  const at = (y) => { const t = Math.max(0, Math.min(1, y / top)); let i = 1; while (i < form.length - 1 && form[i][0] < t) i++; const [a, fa] = form[i - 1], [b, fb] = form[i]; return fa + (fb - fa) * (t - a) / (b - a); };
  const b = bark.attributes.position, l = leaves.attributes.position;
  for (let i = 0; i < b.count; i++) { const f = at(b.getY(i)); b.setX(i, b.getX(i) * f); b.setZ(i, b.getZ(i) * f); }
  for (let i = 0; i + 3 < l.count; i += 4) {
    let x = 0, y = 0, z = 0; for (let k = i; k < i + 4; k++) { x += l.getX(k) / 4; y += l.getY(k) / 4; z += l.getZ(k) / 4; }
    const f = at(y) - 1; for (let k = i; k < i + 4; k++) { l.setX(k, l.getX(k) + x * f); l.setZ(k, l.getZ(k) + z * f); }
  }
}

export function growSpecies(key) {
  const sp = SPECIES[key] || SPECIES.oak;
  const g = sp.palm ? growPalm(sp) : sp.cypress ? growCypress(sp) : growEz(sp);
  const { bark, leaves } = g;
  if (sp.form) shapeCrown(bark, leaves, sp.form);
  bark.computeBoundingBox(); leaves.computeBoundingBox();
  const box = bark.boundingBox.clone().union(leaves.boundingBox);
  const half = Math.max(-box.min.x, box.max.x, -box.min.z, box.max.z);
  const sc = 1 / Math.max(box.max.y, (half * 2) / 1.25);
  for (const geo of [bark, leaves]) {
    geo.scale(sc, sc, sc);
    if (!geo.index) continue;
    if (!(geo.index.array instanceof Uint32Array)) geo.setIndex(new THREE.BufferAttribute(new Uint32Array(geo.index.array), 1));
  }
  // Crown normals bent outwards from the crown centre, so foliage shades as a volume.
  leaves.computeBoundingBox();
  const c = leaves.boundingBox.getCenter(new THREE.Vector3());
  const ext = leaves.boundingBox.getSize(new THREE.Vector3()).multiplyScalar(0.5), lo = leaves.boundingBox.min.y;
  const shade = new Float32Array(leaves.attributes.position.count * 3);
  const pa = leaves.attributes.position, na = leaves.attributes.normal, v = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i < pa.count; i++) {
    v.fromBufferAttribute(pa, i).sub(c);
    // Light falls off into the crown and towards its underside.
    const d = Math.min(1, Math.hypot(v.x / ext.x, v.y / ext.y, v.z / ext.z)), k = Math.max(0, Math.min(1, (d - 0.25) / 0.6));
    const up = (pa.getY(i) - lo) / (2 * ext.y), s = sp.palm ? 1 : (0.42 + 0.66 * k * k * (3 - 2 * k)) * (0.74 + 0.34 * up);
    shade[i * 3] = s * (0.94 + 0.08 * up); shade[i * 3 + 1] = s; shade[i * 3 + 2] = s * (1.05 - 0.1 * up);
    v.normalize();
    n.fromBufferAttribute(na, i);
    if (n.dot(v) < 0) n.negate();
    n.lerp(v, sp.palm ? 0.45 : 0.7).normalize();
    na.setXYZ(i, n.x, n.y, n.z);
  }
  leaves.setAttribute('color', new THREE.BufferAttribute(shade, 3));
  if (import.meta.env?.DEV) (window.__ezTris ||= {})[key] = [bark.index.count / 3, leaves.index.count / 3];
  return { ...g, key, conifer: !!sp.conifer, deciduous: BROADLEAF.has(key), leaf: sp.leaf, size: sp.size };
}
