// Historical border snapshots (built by scripts/build-borders.py from Cliopatria, Seshat Global
// History Databank, CC BY 4.0). Each snapshot is loaded on demand and cached. Coordinates are world units.
import { loadAsset, releaseAsset } from './assets.js';

let index = null;
let SCALE = 1e4;
const snaps = new Map();
const loading = new Map();

async function gunzipJson(b64) {
  const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  const stream = new Blob([bin]).stream().pipeThrough(new DecompressionStream('gzip'));
  return JSON.parse(await new Response(stream).text());
}

function decode(arr) {
  const n = arr.length / 2;
  const out = new Float32Array(arr.length);
  let x = 0, z = 0;
  for (let i = 0; i < n; i++) {
    x += arr[i * 2]; z += arr[i * 2 + 1];
    out[i * 2] = x / SCALE; out[i * 2 + 1] = z / SCALE;
  }
  return out;
}

export async function loadBorderIndex() {
  if (index) return index;
  const v = await gunzipJson(await loadAsset('borders-index'));
  releaseAsset('borders-index');
  index = v;
  SCALE = v.scale || 1e4;
  return v;
}

export function borderYears() {
  return index ? index.years : [];
}

// Format 2: every year in which the source records a change has a snapshot. Snapshots reference
// shared border pieces (each stored once for all the years that use it), loaded on demand.
const fileLoads = new Map(); // asset name -> Promise<parsed JSON>
function loadFile(name) {
  if (!fileLoads.has(name)) {
    fileLoads.set(name, loadAsset(name).then(gunzipJson).then((v) => { releaseAsset(name); return v; }).catch((e) => { fileLoads.delete(name); throw e; }));
  }
  return fileLoads.get(name);
}
const decoded = new Map(); // piece id -> Float32Array
async function pieces(ids) {
  const need = new Map();
  for (const id of ids) {
    if (decoded.has(id)) continue;
    const f = index.pieceFiles.find(([a, b]) => id >= a && id < b);
    if (f) { if (!need.has(f)) need.set(f, []); need.get(f).push(id); }
  }
  await Promise.all([...need.entries()].map(async ([f, list]) => {
    const arr = await loadFile(f[2]);
    for (const id of list) decoded.set(id, decode(arr[id - f[0]]));
  }));
}
function ringOf(refs) {
  let n = 0;
  for (const r of refs) n += decoded.get(r < 0 ? ~r : r).length;
  const out = new Float32Array(n);
  let o = 0;
  refs.forEach((r, k) => {
    const a = decoded.get(r < 0 ? ~r : r);
    const m = a.length / 2;
    for (let i = k === 0 ? 0 : 1; i < m; i++) {
      const j = r < 0 ? m - 1 - i : i;
      out[o++] = a[j * 2]; out[o++] = a[j * 2 + 1];
    }
  });
  return out.subarray(0, o);
}
// Holy Roman Empire layer (scripts/build-hre.py, OpenHistoricalMap contributors, CC0): its duchies,
// counties, principalities, prince-bishoprics and free cities in their own colours, and the Empire's
// outer border (line kind 4, drawn in gold). Shown from the 11th century to the end of the Empire.
const HRE_FROM = 1000, HRE_TO = 1806;
const HRE_NAMES = new Set(['Holy Roman Empire', 'Holy Roman Empire Minor States', 'East Franks']);
const KM2 = (1 / 111.195) ** 2;
let hre = null;
function loadHre() {
  if (!hre) {
    hre = loadAsset('hre').then(gunzipJson).then((v) => {
      releaseAsset('hre');
      const dec = (arr) => { const o = new Float32Array(arr.length); let x = 0, z = 0; for (let i = 0; i < arr.length; i += 2) { x += arr[i]; z += arr[i + 1]; o[i] = x / v.scale; o[i + 1] = z / v.scale; } return o; };
      for (const st of v.states) st.polys = st.r.map((poly) => poly.map(dec));
      for (const e of v.empire) e.polys = e.r.map((poly) => poly.map(dec));
      return v;
    }).catch((e) => { console.warn('[hre]', e); return null; });
  }
  return hre;
}
function addHre(snap, h) {
  const inEmpire = (p) => HRE_NAMES.has(p.name) || HRE_NAMES.has(p.subject);
  const base = snap.polities.filter(inEmpire);
  if (!base.length) return; // the Empire is not on the map this year
  // Every state inside the Empire gets a colour of its own; the land no mapped state covers keeps a
  // muted imperial tone, so the gold outline carries the Empire as a whole.
  for (const p of base) { if (HRE_NAMES.has(p.name)) { p.empireBase = true; p.name = 'Holy Roman Empire'; } else p.own = true; }
  const y = snap.year;
  const members = h.states.filter((st) => st.a <= y && y < st.b);
  for (const st of members) {
    snap.polities.push({ name: st.n, subject: 'Holy Roman Empire', own: true, kind: st.k, precision: 1, area: st.area * KM2, lp: st.lp, polys: st.polys });
    for (const poly of st.polys) for (const ring of poly) snap.lines.push({ kind: 3, precision: 1, pts: ring });
  }
  const outline = h.empire.find((e) => e.a <= y && y < e.b);
  const rings = outline ? outline.polys.flat() : base.flatMap((p) => p.polys.flat());
  for (const ring of rings) snap.lines.push({ kind: 4, precision: 1, pts: ring });
}

async function buildSnapshot(year) {
  const f = index.snapFiles.find(([a, b]) => year >= a && year <= b);
  const grp = await loadFile(f[2]);
  const s = grp.find((x) => x.y === year);
  const ids = new Set();
  for (const p of s.p) for (const poly of p.r) for (const ring of poly) for (const r of ring) ids.add(r < 0 ? ~r : r);
  for (const l of s.l) ids.add(l[2]);
  await pieces(ids);
  const snap = {
    year,
    polities: s.p.map((p) => ({ name: p.n, subject: p.s, nominal: !!p.nom, precision: p.b, area: p.area, lp: p.lp, polys: p.r.map((poly) => poly.map(ringOf)) })),
    lines: s.l.map(([k, b, id]) => ({ kind: k, precision: b, pts: decoded.get(id) })),
  };
  if (year >= HRE_FROM && year <= HRE_TO) { const h = await loadHre(); if (h) addHre(snap, h); }
  return snap;
}

/** Snapshot if already decoded, otherwise null (and starts loading it). */
export function getSnapshot(year) {
  if (snaps.has(year)) return snaps.get(year);
  if (!loading.has(year) && index) {
    loading.set(year, buildSnapshot(year).then((snap) => {
      snaps.set(year, snap);
      // Keep memory bounded: forget decoded snapshots far from the one just built.
      if (snaps.size > 24) for (const y of snaps.keys()) { if (Math.abs(y - year) > 60) { snaps.delete(y); loading.delete(y); } if (snaps.size <= 16) break; }
      return snap;
    }).catch((e) => { console.error('[borders]', e); loading.delete(year); }));
  }
  return null;
}

export function whenSnapshot(year) {
  const s = getSnapshot(year);
  return s ? Promise.resolve(s) : loading.get(year);
}

/**
 * The year the map draws. While the timeline is dragged the borders follow a few times a second and
 * settle when it stops, instead of decoding and building every single year it passes.
 */
let shown = null, asked = null, movedAt = 0, drawnAt = 0;
export function settledYear(year, playing) {
  const now = performance.now();
  if (year !== asked) { asked = year; movedAt = now; }
  if (shown !== year && (shown === null || playing || now - movedAt > 60 || now - drawnAt > 200)) { shown = year; drawnAt = now; }
  return shown;
}
/** In fast play the borders step in strides (about three changes a second), each decoded ahead of time. */
let strideYears = { k: 0, n: 0, ys: [] };
function yearsFor(speed) {
  const ys = borderYears(), k = speed > 3 ? speed / 3 : 0;
  if (!k) return ys;
  if (strideYears.k !== k || strideYears.n !== ys.length) { const out = []; for (const y of ys) if (!out.length || y - out[out.length - 1] >= k) out.push(y); strideYears = { k, n: ys.length, ys: out }; }
  return strideYears.ys;
}
/** Only one heavy piece of map work (a set of fills, a set of lines) in any one frame. */
let busyAt = -1;
export function mayBuild(frame) { if (busyAt === frame) return false; busyAt = frame; return true; }

/** Which two snapshots surround a year, and the cross-fade between them. speed: years a second while playing, else 0. */
export function bordersBlend(year, speed = 0) {
  const ys = yearsFor(speed);
  const n = ys.length;
  if (!n) return { a: null, b: null, t: 0 };
  if (year <= ys[0]) return { a: ys[0], b: ys[0], t: 0 };
  if (year >= ys[n - 1]) return { a: ys[n - 1], b: ys[n - 1], t: 0 };
  for (let i = 0; i < n - 1; i++) {
    const y0 = ys[i], y1 = ys[i + 1];
    if (year >= y0 && year < y1) {
      if (speed && ys[i + 2] !== undefined) getSnapshot(ys[i + 2]);
      const fadeStart = Math.max(y0, y1 - (speed > 3 ? (y1 - y0) * 0.5 : Math.min(0.6, (y1 - y0) * 0.5)));
      const t = year <= fadeStart ? 0 : (year - fadeStart) / (y1 - fadeStart);
      return { a: y0, b: y1, t: Math.min(1, Math.max(0, t)) };
    }
  }
  return { a: ys[0], b: ys[0], t: 0 };
}

/** Polity containing a world point in a snapshot (ray casting), or null. */
export function polityAt(snap, x, z) {
  if (!snap) return null;
  // Topmost first: member states drawn over their realm (the duchies over the Empire) win.
  for (let k = snap.polities.length - 1; k >= 0; k--) {
    const p = snap.polities[k];
    for (const poly of p.polys) {
      let inside = false;
      for (const ring of poly) {
        for (let i = 0, j = ring.length / 2 - 1; i < ring.length / 2; j = i++) {
          const xi = ring[i * 2], zi = ring[i * 2 + 1], xj = ring[j * 2], zj = ring[j * 2 + 1];
          if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
        }
      }
      if (inside) return p;
    }
  }
  return null;
}
