// Takes one soldier out of the website, posed and dressed, and bakes everything its shader draws on him (weave, folds,
// stitches, rings of mail, rust, skin) into an atlas in which every triangle has its own place. characters/render.py
// builds him again in Blender from that. Run through bake.cjs (or bake.py).
import * as THREE from 'three';
import { kitFor } from '@site/components/diorama/kits.js';
import * as SO from '@site/components/diorama/soldiers.js';
import { dressed } from '@site/components/diorama/officers.js';
import { loadFiguresFor } from '@site/components/diorama/figureParts.js';

import { col } from '@site/components/diorama/soldierBody.js';
let COAT = null; // the horse's coat: 0.1 bay, 0.5 dark bay, 0.7 chestnut, 0.85 black, 0.95 grey
const QUAD = new THREE.PlaneGeometry(2, 2), CAM = new THREE.Camera();
const b64 = (buf) => { const u = new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };

/** Every vertex where it stands, and its normal: read back from the graphics card, which is where he is posed. */
function readPose(r, obj, geo, mat, n) {
  const W = 1024, H = Math.ceil(n / W), out = [];
  for (const what of ['twPos', 'objectNormal']) {
    const m = patched(mat, (sh) => {
      sh.vertexShader = sh.vertexShader.replace('void main() {', 'attribute vec2 aPix; varying vec3 vOut;\nvoid main() {').replace('#include <fog_vertex>', `#include <fog_vertex>\n vOut = ${what}; gl_Position = vec4(aPix, 0.0, 1.0); gl_PointSize = 1.0;`);
      sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'varying vec3 vOut;\nvoid main() {').replace('#include <opaque_fragment>', 'gl_FragColor = vec4(vOut, 1.0); return;');
    }, what);
    const pix = new Float32Array(n * 2); for (let i = 0; i < n; i++) { pix[i * 2] = ((i % W) + 0.5) / W * 2 - 1; pix[i * 2 + 1] = (Math.floor(i / W) + 0.5) / H * 2 - 1; }
    geo.setAttribute('aPix', new THREE.BufferAttribute(pix, 2));
    const t = new THREE.WebGLRenderTarget(W, H, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    const pts = new THREE.Points(geo, m); pts.frustumCulled = false; draw(r, pts, t, obj);
    const d = new Float32Array(W * H * 4); r.readRenderTargetPixels(t, 0, 0, W, H, d); out.push(d); t.dispose(); m.dispose();
  }
  return out;
}
function patched(mat, more, key) {
  const m = mat.clone(); m.side = THREE.DoubleSide; m.toneMapped = false; m.defines = { ...mat.defines };
  m.onBeforeCompile = (sh, r) => { mat.onBeforeCompile(sh, r); if (COAT != null) sh.vertexShader = sh.vertexShader.replace('h4 = twHash(s * 53.0)', `h4 = ${COAT.toFixed(3)}`); more(sh); }; m.customProgramCacheKey = () => mat.customProgramCacheKey() + key + COAT; return m;
}
function draw(r, o, target) { const s = new THREE.Scene(); s.add(o); r.setRenderTarget(target); r.setClearColor(0, 0); r.clear(); r.render(s, CAM); r.setRenderTarget(null); }

/** A place for every triangle: two to a square, squares of like size together. Returns corner positions in pixels. */
function atlas(size, N, pad) {
  const C = [3, 4, 6, 8, 11, 16, 22, 32, 45, 64, 90, 128, 180, 256], ids = new Uint32Array(size.length).map((_, i) => i).sort((a, b) => size[b] - size[a]);
  const fit = (texel) => {
    const uv = new Float32Array(size.length * 6); let x = 0, y = 0, row = 0, half = -1, hs = 0, hx = 0, hy = 0;
    for (const i of ids) {
      const s = C.find((c) => c >= size[i] / texel) || 256;
      if (half >= 0 && hs === s) { uv.set([hx + s, hy + s, hx + 3, hy + s, hx + s, hy + 3].map((v) => v), i * 6); uv.set([hx + s + 3, hy + s + 3, hx + 3, hy + s + 3, hx + s + 3, hy + 3], i * 6); half = -1; continue; }
      const w = s + 3 + pad; if (x + w > N) { x = 0; y += row; row = 0; } if (y + w > N) return null;
      uv.set([x, y, x + s, y, x, y + s], i * 6); half = i; hs = s; hx = x; hy = y; x += w; row = Math.max(row, w);
    }
    return uv;
  };
  let lo = 1e-6, hi = 0.02, best = null; for (let k = 0; k < 14; k++) { const m = Math.sqrt(lo * hi), u = fit(m); if (u) { hi = m; best = u; } else lo = m; }
  return [best, hi];
}

export async function bake(f, N) {
  const r = window.R || (window.R = new THREE.WebGLRenderer({ antialias: false })); r.autoClear = false; r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace;
  await loadFiguresFor(f.year);
  const kit = kitFor(f.nation, f.year, f.alt || 0, f.names || ''), spec = dressed(f, kit); COAT = f.coat ?? null; spec.shut = f.shut; if (f.cloth) spec.tack = { cloth: col(f.cloth), caparison: null, roll: f.roll ? col(f.roll) : null };
  const set = new SO.SoldierSet(spec, 1, { capHi: 1, capMid: 1, skin: SO.skinFor(f.nation), north: SO.northFor(f.nation) });
  let q = 7 + Math.round((f.seed || 0.3) * 1000) * 13; const rnd = () => { q = (q * 16807) % 2147483647; return q / 2147483647; }; rnd(); rnd();
  const tr = SO.figureTraits(rnd, spec); if (f.seed != null) tr.seed = f.seed; if (f.wear != null) tr.wear = f.wear; if (f.style != null) tr.style = f.style; tr.mask = (tr.mask | (f.mask || 0)) & ~(f.hide || 0);
  const m = new THREE.Matrix4(), an = f.anim || [0, 0, 0, 0];
  for (let k = 0; k <= 50; k++) { set.begin((f.t || 3.3) - (50 - k) / 60); set.put(m, 0.01, an, [f.aim || 0, 99, tr.style, tr.seed], tr); set.end(); }
  const o = set.objects.find((x) => x.isMesh && x.count > 0 && x.geometry.index), g0 = o.geometry, idx = g0.index.array, nt = idx.length / 3;
  // one vertex to each corner
  const loose = (tris) => { const g = new THREE.InstancedBufferGeometry(); g.instanceCount = 1;
    for (const [k, a] of Object.entries(g0.attributes)) { if (a.isInstancedBufferAttribute || a.data?.isInstancedInterleavedBuffer) { g.setAttribute(k, a); continue; }
      const A = new Float32Array(tris.length * 3 * a.itemSize); let p = 0; for (const t of tris) for (let c = 0; c < 3; c++) for (let j = 0; j < a.itemSize; j++) A[p++] = a.getComponent(idx[t * 3 + c], j); g.setAttribute(k, new THREE.BufferAttribute(A, a.itemSize)); }
    return g; };
  const all = Array.from({ length: nt }, (_, i) => i), g1 = loose(all), [P, Nn] = readPose(r, o, g1, o.material, nt * 3);
  const size = [], keep = [], mo = g1.attributes.aMO, rest = g1.attributes.position;
  for (let i = 0; i < nt; i++) {
    const v = (c, k) => P[(i * 3 + c) * 4 + k], e = (a, b) => Math.hypot(v(a, 0) - v(b, 0), v(a, 1) - v(b, 1), v(a, 2) - v(b, 2)), L = Math.max(e(0, 1), e(1, 2), e(2, 0)); if (L < 1e-6) continue;
    const ar = Math.hypot(...[0, 1, 2].map((k) => { const a = (k + 1) % 3, b = (k + 2) % 3; return (v(1, a) - v(0, a)) * (v(2, b) - v(0, b)) - (v(1, b) - v(0, b)) * (v(2, a) - v(0, a)); })); if (ar < 1e-11) continue;
    const head = rest.getY(i * 3) > 0.83 && Math.abs(rest.getX(i * 3)) < 0.09; keep.push(i); size.push(Math.sqrt(ar * L) ** 0.5 * L ** 0.5 * (head ? 2.2 : 1)); // (slivers need fewer dots than they are long)
  }
  const [uv, texel] = atlas(size, N, 2), g = loose(keep), at = new Float32Array(uv.length); for (let i = 0; i < uv.length; i++) at[i] = uv[i] / N * 2 - 1;
  g.setAttribute('aAtlas', new THREE.BufferAttribute(at, 2));
  const n = keep.length * 3, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), mat = new Uint8Array(keep.length), opt = new Uint8Array(keep.length), rs = new Float32Array(n * 3), cl = new Uint8Array(keep.length);
  keep.forEach((t, i) => { mat[i] = Math.round(mo.getX(t * 3)); opt[i] = Math.round(mo.getY(t * 3)); for (let c = 0; c < 3; c++) for (let k = 0; k < 3; k++) { pos[(i * 3 + c) * 3 + k] = P[(t * 3 + c) * 4 + k]; nor[(i * 3 + c) * 3 + k] = Nn[(t * 3 + c) * 4 + k]; rs[(i * 3 + c) * 3 + k] = rest.getComponent(t * 3 + c, k); } });
  const inst = new THREE.InstancedMesh(g, o.material, 1); inst.setMatrixAt(0, m); inst.frustumCulled = false;
  const maps = {}, OUT = { colour: 'vec4(pow(clamp(diffuseColor.rgb, 0.0, 1.0), vec3(1.0 / 2.2)), 1.0)', relief: 'vec4(clamp((normal - twFlat) * 0.5 + 0.5, 0.0, 1.0), 1.0)', gloss: 'vec4(roughnessFactor, metalnessFactor, twM == 14 ? twWet : twM == 22 ? twMetal : twM == 18 ? twRiv : twPat, 1.0)' };
  const t0 = new THREE.WebGLRenderTarget(N, N, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false }), t1 = t0.clone();
  const grow = new THREE.ShaderMaterial({ uniforms: { t: { value: null } }, vertexShader: 'void main() { gl_Position = vec4(position, 1.0); }', fragmentShader: 'uniform sampler2D t; void main() { ivec2 p = ivec2(gl_FragCoord.xy); vec4 c = texelFetch(t, p, 0); if (c.a < 0.5) { vec4 s = vec4(0.0); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec4 q = texelFetch(t, clamp(p + ivec2(x, y), ivec2(0), textureSize(t, 0) - 1), 0); if (q.a > 0.5) s += vec4(q.rgb, 1.0); } c = s.a > 0.0 ? vec4(s.rgb / s.a, 1.0) : vec4(0.0); } gl_FragColor = c; }', depthTest: false });
  for (const [name, expr] of Object.entries(OUT)) {
    inst.material = patched(o.material, (sh) => {
      sh.vertexShader = sh.vertexShader.replace('void main() {', 'attribute vec2 aAtlas;\nvoid main() {').replace('#include <fog_vertex>', '#include <fog_vertex>\n vNormal = normalize(objectNormal); vViewPosition = -twPos; gl_Position = vec4(aAtlas, 0.0, 1.0);');
      sh.fragmentShader = sh.fragmentShader.replace(/normalize\(dFd([xy])\(surf_pos\.xyz\)\)/g, 'dFd$1(surf_pos.xyz) / 0.00055') // (relief as strong as it is drawn a good pace away)
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nvec3 twFlat = normal;')
        .replace(/twAo = int\(vMat \+ 0\.5\) == 22 \? 1\.0 : vTex\.z/, 'twAo = int(vMat + 0.5) == 22 ? 1.0 : mix(1.0, vTex.z, 0.35)')
        .replace('#include <opaque_fragment>', `gl_FragColor = ${expr}; return;`);
    }, name);
    inst.material.depthTest = false; draw(r, inst, t0);
    let a = t0, b = t1; for (let k = 0; k < 2; k++) { grow.uniforms.t.value = a.texture; draw(r, new THREE.Mesh(QUAD, grow), b); [a, b] = [b, a]; }
    const px = new Uint8Array(N * N * 4); r.readRenderTargetPixels(a, 0, 0, N, N, px);
    const cv = new OffscreenCanvas(N, N), cx = cv.getContext('2d'); for (let i = 3; i < px.length; i += 4) px[i] = 255; cx.putImageData(new ImageData(new Uint8ClampedArray(px.buffer), N, N), 0, 0);
    maps[name] = b64(new Uint8Array(await (await cv.convertToBlob({ type: 'image/png' })).arrayBuffer())); inst.material.dispose();
  }
  const uvf = new Float32Array(uv.length); for (let i = 0; i < uv.length; i++) uvf[i] = uv[i] / N;
  const hair = window.HAIR = []; const bind = o.material.userData.uniforms; if (f.dress && bind.uTailor) bind.uTailor.value.z = 0; // (no mended clothes on an officer)
  t0.dispose(); t1.dispose(); set.dispose?.();
  return { n: keep.length, texel, N, seed: tr.seed, mesh: { pos: b64(pos), nor: b64(nor), rest: b64(rs), uv: b64(uvf), mat: b64(mat), opt: b64(opt) }, maps };
}
window.bake = bake;
