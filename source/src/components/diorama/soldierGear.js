// Period headgear, arms, shields and field equipment for the procedural soldiers, modelled to the
// silhouettes of the real pieces: Roman galea and scutum, Norman nasal helm and kite shield, great
// helm, bascinet and sallet, morion and comb, felt hats, tricorne and bicorne, shako, Pickelhaube,
// Stahlhelm, Brodie, Adrian, SSh-40 and M1 helmets; spear, pilum and gladius, swords, pike,
// polearms, longbow, matchlock and flintlock muskets with bayonets, bolt-action rifles, lance and
// sabre. Weapons are built in the hand's frame (grip at the origin, weapon axis +z) and bound to
// the hand bone; helmets to the head bone.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BRACE, B, PIV, HAND_C } from './soldierRig.js';
import { cutMesh } from './figureParts.js';
import { M, col, sweep, ellipsoid, loftY, T, TR, HEAD_C, torsoPt, torsoSkin, torsoLayer, addSkirt } from './soldierBody.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const STEEL = col('#9aa1a8'), IRON = col('#5d6066'), BRASS = col('#b8953e'), WOOD = col('#6a4a2c'), DARKWOOD = col('#3e2a1a'), LEATHER = col('#5e3f26'), BLACK = col('#1f1d1b'), WHITE = col('#e8e4da'), MAIL = col('#7d8187');

/** Lathe from a profile [[radius, y], ...] around the head centre; sx/sz stretch, extra deform fn. */
function lathe0(profile, seg, { sx = 1, sz = 1, dy = 0, dz = 0, deform = null, phiStart = 0, phiLength = Math.PI * 2 } = {}) {
  const g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(Math.max(1e-4, r), y)), seg, phiStart, phiLength);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i) * sx, y = p.getY(i), z = p.getZ(i) * sz;
    if (deform) [x, y, z] = deform(x, y, z);
    p.setXYZ(i, HEAD_C[0] + x, HEAD_C[1] + y + dy, HEAD_C[2] + z + dz);
  }
  g.deleteAttribute('uv');
  const m = mergeVertices(g, 1e-6);
  m.computeVertexNormals();
  return m;
}
const dome = (r, y0, h, n = 7, flare = 0) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, a = t * Math.PI / 2; return [r * Math.cos(a) + flare * (1 - t) ** 3, y0 + h * Math.sin(a)]; });

/** Mail coif / aventail: hood round the head and neck, open at the face, falling onto the shoulders. */
function coif(b, seg, colr = MAIL, faceOpen = true) {
  const [cx, cy, cz] = HEAD_C;
  const g = new THREE.SphereGeometry(1, seg, Math.round(seg * 0.6), 0, Math.PI * 2, 0, 2.3);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, cx + p.getX(i) * 0.06, cy + 0.003 + p.getY(i) * 0.07, cz - 0.003 + p.getZ(i) * 0.066);
  g.deleteAttribute('uv');
  let m = mergeVertices(g, 1e-6);
  if (faceOpen) {
    // an oval opening round the face
    m = cutMesh(m, (x, y, z) => z - cz > 0.02 && ((x / 0.04) ** 2 + ((y - cy + 0.018) / 0.052) ** 2) < 1);
  }
  m.computeVertexNormals();
  b.add(m, { bone: B.head, col: colr, mat: M.mail });
  // the cape over the neck and shoulders
  const cape = loftY([[0.79, 0.135, 0.1, 0], [0.82, 0.11, 0.085, 0.002], [0.86, 0.07, 0.07, 0.004], [0.89, 0.058, 0.062, 0.006]], seg, {});
  b.add(cape, { skin: (v) => [B.chest, B.head, Math.max(0, Math.min(1, (v.y - 0.82) / 0.07)) * 0.8], col: colr, mat: M.mail });
}

/** Lifts a helmet's rim clear of the eyes; it stays low over ears and neck. */
const brow = (k) => (x, y, z) => [x, y < 0.02 ? y + Math.max(0, z - 0.01) * k * Math.min(1, (0.02 - y) / 0.03) : y, z];
// ---------- headgear ----------
const C_CREST = col('#1d1b1a');
export function addHeadgear(b, kit) {
  const lo = b.lod > 0, seg = [32, 16, 6][b.lod];
  const hc = kit.headCol || IRON;
  const metal = (c) => (c === BRASS || (c[0] > 0.6 && c[2] < c[0] * 0.55) ? M.brass : M.steel);
  const add = (g, c = hc, mat = metal(hc), opt = 0) => b.add(g, { bone: B.head, col: c, mat, opt, tag: { hat: true } });
  // peaked caps sit with the peak above the brows
  const lift = ['shako', 'kepi', 'pickel', 'cap', 'kaskett', 'raupe', 'budenovka'].includes(kit.head) ? 0.012 : 0;
  const [cx, cy, cz] = [HEAD_C[0], HEAD_C[1] + lift, HEAD_C[2]], lathe = (pr, sg, o = {}) => lathe0(pr, sg, { ...o, dy: (o.dy || 0) + lift });
  const at = (x, y, z) => T(cx + x, cy + y, cz + z);
  switch (kit.head) {
    case 'galea': {
      // Imperial Gallic type: bowl with brow ridge, deep flared neck guard, hinged cheek pieces.
      add(lathe(dome(0.06, 0.004, 0.066, 7), seg, { sz: 1.08 }));
      add(new THREE.TorusGeometry(0.06, 0.004, 4, seg).rotateX(Math.PI / 2).scale(1, 1, 1.08).applyMatrix4(at(0, 0.012, 0)));
      add(lathe([[0.062, 0.006], [0.072, -0.012], [0.086, -0.03]], seg, { sz: 1.06, phiStart: Math.PI * 0.6, phiLength: Math.PI * 0.8 }));
      for (const s of [1, -1]) add(cheek(s, seg));
      if (!lo) add(new THREE.BoxGeometry(0.004, 0.012, 0.05).applyMatrix4(at(0, 0.071, -0.004)), BRASS, M.brass);
      break;
    }
    case 'ridge': case 'spangen': {
      // Ridge helmet / spangenhelm: two-piece or segmented conical bowl, cheek pieces.
      add(lathe([[0.062, 0.0], [0.061, 0.02], [0.055, 0.045], [0.04, 0.066], [0.018, 0.078], [0.004, 0.082]], seg));
      add(new THREE.TorusGeometry(0.062, 0.0035, 4, seg).rotateX(Math.PI / 2).applyMatrix4(at(0, 0.004, 0)));
      if (!lo) for (let k = 0; k < 4; k++) { // the bands the plates are riveted to
        const a = (k * Math.PI) / 2, P = [[0.0625, 0.006], [0.062, 0.022], [0.0565, 0.046], [0.0415, 0.0675], [0.02, 0.0795], [0.004, 0.0835]].map(([r, y]) => V3(cx + Math.sin(a) * r, cy + y, cz + Math.cos(a) * r));
        add(sweep(P, P.map(() => 0.0052), 6, { flat: 0.32 }), BRASS, M.brass);
      }
      for (const s of [1, -1]) add(cheek(s, seg, 0.05));
      break;
    }
    case 'nasal': {
      // Conical nasal helm over a mail coif (11th–12th c.).
      coif(b, seg);
      add(lathe([[0.066, 0.002], [0.064, 0.022], [0.05, 0.05], [0.028, 0.074], [0.006, 0.094], [0.001, 0.098]], seg, { sz: 1.06, dz: -0.002 }));
      add(new THREE.BoxGeometry(0.009, 0.044, 0.006).applyMatrix4(at(0, -0.014, 0.066)));
      break;
    }
    case 'greathelm': {
      coif(b, seg);
      add(lathe([[0.07, -0.072], [0.071, -0.02], [0.07, 0.03], [0.064, 0.058], [0.04, 0.072], [0.0, 0.074]], seg, { sz: 1.08, dz: 0.002 }));
      add(lathe([[0.0722, 0.0035], [0.0724, 0.0085]], seg, { sz: 1.08, dz: 0.002, phiStart: -Math.PI * 0.3, phiLength: Math.PI * 0.6 }), BLACK, M.iron);
      add(new THREE.BoxGeometry(0.006, 0.07, 0.008).applyMatrix4(at(0, -0.026, 0.076)));
      if (!lo) for (let k = 0; k < 5; k++) add(new THREE.BoxGeometry(0.004, 0.003, 0.006).applyMatrix4(at(0.018 + k * 0.006, -0.03 - k * 0.004, 0.072)), BLACK, M.iron);
      break;
    }
    case 'bascinet': {
      // Pointed bascinet with mail aventail and a visor (c. 1350–1420).
      coif(b, seg, MAIL, true);
      add(lathe([[0.064, -0.035], [0.065, 0.0], [0.06, 0.035], [0.045, 0.07], [0.02, 0.095], [0.002, 0.108]], seg, { sz: 1.13, dz: -0.0035 }));
      if (!lo) {
        const visor = lathe([[0.001, 0.0], [0.032, 0.028], [0.05, 0.06], [0.058, 0.09]], seg, {});
        visor.applyMatrix4(new THREE.Matrix4().makeTranslation(-HEAD_C[0], -HEAD_C[1], -HEAD_C[2])).applyMatrix4(TR(cx, cy - 0.01, cz + 0.115, -Math.PI / 2, 0, 0, [1, 1, 0.8]));
        add(visor);
        // the sights: a slot across the upper face of the visor's cone, and breaths below
        const face = (x, y) => { const r = Math.hypot(x, y), p = [[0.001, 0], [0.032, 0.028], [0.05, 0.06], [0.058, 0.09]]; let i = 1; while (i < 3 && r > p[i][0]) i++; const h = p[i - 1][1] + ((r - p[i - 1][0]) / (p[i][0] - p[i - 1][0])) * (p[i][1] - p[i - 1][1]); return V3(cx + x, cy - 0.01 + y, cz + 0.115 - h * 0.8); };
        for (const s of [1, -1]) { const P = [0.005, 0.012, 0.019, 0.026, 0.033].map((x) => face(s * x, 0.027)); add(sweep(P, P.map(() => 0.0021), 6), BLACK, M.iron); }
        for (let k = 0; k < 6; k++) { const q = face(0.012 + (k % 3) * 0.006, -0.012 - Math.floor(k / 3) * 0.007); add(new THREE.SphereGeometry(0.0014, 6, 4).translate(q.x, q.y, q.z), BLACK, M.iron); }
      }
      break;
    }
    case 'sallet': {
      // Sallet with a long tail and a sight slit, bevor at the chin.
      add(lathe([[0.072, -0.04], [0.07, -0.01], [0.064, 0.03], [0.045, 0.062], [0.018, 0.076], [0.0, 0.078]], seg, {
        sz: 1.06, dz: -0.004,
        deform: (x, y, z) => (z < 0 ? [x, y + (y < 0 ? z * 0.6 : 0), z * (1 + Math.max(0, -y) * 6)] : [x, y, z]),
      }));
      add(lathe([[0.0703, -0.0028], [0.0698, 0.0028]], seg, { sz: 1.06, dz: -0.004, phiStart: -Math.PI * 0.27, phiLength: Math.PI * 0.54 }), BLACK, M.iron); // the sight, cut round the curve of the skull
      add(lathe([[0.06, -0.08], [0.064, -0.05], [0.062, -0.025]], seg, { sz: 1.12, dz: 0.008, phiStart: -Math.PI * 0.35, phiLength: Math.PI * 0.7 }));
      break;
    }
    case 'kettle': {
      add(lathe([[0.072, -0.004], [0.112, -0.02], [0.114, -0.016], [0.092, -0.002], [0.074, 0.008], [0.07, 0.016], [0.068, 0.04], [0.054, 0.068], [0.024, 0.082], [0.0, 0.085]], seg, { dy: 0.014 }));
      break;
    }
    case 'turbanhelm': {
      coif(b, seg, MAIL, true);
      add(lathe([[0.062, 0.012], [0.06, 0.04], [0.045, 0.07], [0.022, 0.092], [0.003, 0.108]], seg, { dz: -0.004 }), kit.headCol || STEEL);
      add(new THREE.TorusGeometry(0.064, 0.016, 6, seg).rotateX(Math.PI / 2).scale(1, 0.8, 1.05).applyMatrix4(at(0, 0.014, -0.003)), WHITE, M.cloth2);
      break;
    }
    case 'turban': {
      add(ellipsoid(0.07, 0.05, 0.072, seg, 10).applyMatrix4(at(0, 0.035, -0.004)), hc, M.cloth2);
      if (!lo) for (let k = 0; k < 3; k++) add(new THREE.TorusGeometry(0.066 - k * 0.008, 0.008, 5, seg).rotateX(Math.PI / 2 + 0.15 * (k - 1)).applyMatrix4(at(0, 0.012 + k * 0.018, -0.004)), hc, M.cloth2);
      break;
    }
    case 'bork': {
      // Janissary börk: tall white felt cap with a flap falling behind, brass spoon-holder at the front.
      add(lathe([[0.064, 0.0], [0.066, 0.03], [0.064, 0.09], [0.058, 0.12], [0.0, 0.124]], seg, { dz: -0.004 }), hc, M.felt);
      add(new THREE.BoxGeometry(0.075, 0.13, 0.008).applyMatrix4(TR(cx, cy + 0.04, cz - 0.075, -0.3, 0, 0)), hc, M.felt);
      add(new THREE.CylinderGeometry(0.006, 0.008, 0.05, 6).applyMatrix4(at(0, 0.04, 0.066)), BRASS, M.brass);
      break;
    }
    case 'furhat': case 'kalpak': {
      // fur round a cloth crown: a thick uneven roll of tufts
      const wild = (x, y, z) => { const a = Math.atan2(x, z), r = 1 + (lo ? 0 : 0.035 * Math.sin(a * 9 + y * 160) + 0.03 * Math.sin(a * 17 - y * 230) + 0.02 * Math.sin(a * 31 + y * 90)); return [x * r, y, z * r]; };
      add(lathe([[0.054, -0.006], [0.066, -0.006], [0.074, 0.004], [0.0765, 0.018], [0.0755, 0.034], [0.071, 0.047], [0.062, 0.053], [0.052, 0.05]], lo ? seg : 40, { dz: -0.004, deform: wild }), hc, M.felt);
      const crown = kit.crown || (kit.head === 'kalpak' ? col('#7a2a20') : hc);
      add(lathe([[0.06, 0.044], [0.056, 0.062], [0.045, 0.082], [0.028, 0.094], [0.0, 0.099]], seg, { dz: -0.004 }), crown, M.felt);
      break;
    }
    case 'morion': {
      // Comb morion: high comb, brim turned up to points front and back.
      add(lathe([[0.112, 0.0], [0.09, 0.004], [0.066, 0.012], [0.066, 0.036], [0.055, 0.062], [0.026, 0.078], [0.0, 0.08]], seg, {
        sx: 0.88, sz: 1.12,
        deform: (x, y, z) => (y < 0.014 ? [x, y + 0.5 * Math.abs(z) * Math.max(0, (Math.hypot(x, z) - 0.066) / 0.05), z] : [x, y, z]),
      }));
      add(new THREE.SphereGeometry(1, seg, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.0045, 0.07, 0.07).applyMatrix4(at(0, 0.042, -0.002)));
      break;
    }
    case 'brimhat': {
      // Broad-brimmed felt hat of the Thirty Years' War, one side cocked up, plume.
      add(lathe([[0.125, -0.002], [0.12, 0.004], [0.066, 0.01], [0.064, 0.04], [0.058, 0.074], [0.0, 0.08]], seg, {
        deform: (x, y, z) => (Math.hypot(x, z) > 0.07 ? [x, y + Math.max(0, x) * 0.5, z] : [x, y, z]),
      }), hc, M.felt);
      if (!lo) add(ellipsoid(0.02, 0.012, 0.07, 8, 6).applyMatrix4(TR(cx + 0.05, cy + 0.07, cz - 0.02, 0.3, 0, -0.5)), col('#d8d2c2'), M.felt);
      break;
    }
    case 'tricorne': {
      // Felt hat with the brim turned up on three sides, a point at the front.
      const cock = (th, up) => { // brim: th round the head, up 0 at the crown … 1 at the edge
        const k = (0.5 + 0.5 * Math.cos(3 * th)) ** 2.2;
        const r = 0.063 + up * (0.012 + 0.052 * k);
        return [Math.sin(th) * r, 0.008 + up * (0.05 - 0.03 * k) + 0.004 * Math.sin(up * 3.1), Math.cos(th) * r * 1.04];
      };
      const nb = lo ? 12 : 48, rows = lo ? 2 : 5, bp = [], bi = [];
      for (let q = 0; q <= rows; q++) for (let k = 0; k < nb; k++) bp.push(...cock((k / nb) * Math.PI * 2, q / rows).map((v, c) => v + HEAD_C[c]));
      for (let q = 0; q < rows; q++) for (let k = 0; k < nb; k++) { const a = q * nb + k, d = q * nb + ((k + 1) % nb); bi.push(a, a + nb, d, d, a + nb, d + nb); }
      const m0 = bp.length / 3; bp.push(...bp); for (let k = 0, l = bi.length; k < l; k += 3) bi.push(bi[k] + m0, bi[k + 2] + m0, bi[k + 1] + m0); // both faces
      const brim = new THREE.BufferGeometry(); brim.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); brim.setIndex(bi); brim.computeVertexNormals();
      add(brim, hc, M.felt);
      add(lathe([[0.063, 0.004], [0.0625, 0.03], [0.057, 0.052], [0.04, 0.066], [0.0, 0.071]], seg, { sz: 1.04 }), hc, M.felt);
      if (!lo) add(sweep(Array.from({ length: 49 }, (_, k) => V3(...cock((k / 48) * Math.PI * 2, 1).map((v, c) => v + HEAD_C[c]))), Array(49).fill(0.0026), 4), kit.lace || col('#d8d2c2'), M.cloth2);
      break;
    }
    case 'bicorne': {
      // Two brims turned up against the crown: a tall arch before and behind, level below, with
      // drooping points over the shoulders.
      for (const f of [1, -1]) {
        const g = ellipsoid(0.128, 0.1, 0.013, seg, 12), p = g.attributes.position;
        for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), t = Math.abs(x) / 0.128; p.setXYZ(i, x, (y > 0 ? y * (1 - 0.35 * t * t) * (f > 0 ? 0.92 : 1.05) : y * 0.12) + 0.012 - 0.016 * t * t * t, p.getZ(i) + f * (0.066 * (1 - t * t) - Math.max(0, y) * 0.42 * (1 - t))); }
        g.computeVertexNormals(); add(g.applyMatrix4(TR(cx, cy, cz, 0, 0, 0)), hc, M.felt);
      }
      add(lathe([[0.062, 0.0], [0.06, 0.04], [0.0, 0.05]], seg, {}), hc, M.felt);
      add(new THREE.CylinderGeometry(0.014, 0.014, 0.004, 10).rotateX(Math.PI / 2).applyMatrix4(at(0.045, 0.055, 0.062)), col('#b3241f'), M.cloth2);
      break;
    }
    case 'shako': {
      // Shako: tall felt body, leather peak, brass plate, cockade and plume or pompom.
      add(lathe([[0.062, 0.0], [0.064, 0.02], [0.068, 0.07], [0.07, 0.115], [0.0, 0.118]], seg, { dz: -0.004 }), hc, M.felt);
      add(new THREE.CylinderGeometry(0.066, 0.066, 0.004, seg, 1, false, -Math.PI * 0.45, Math.PI * 0.9).scale(1, 1, 1.25).applyMatrix4(TR(cx, cy + 0.004, cz + 0.02, 0.2, 0, 0)), BLACK, M.leather);
      add(new THREE.BoxGeometry(0.034, 0.04, 0.004).applyMatrix4(at(0, 0.055, 0.066)), BRASS, M.brass);
      if (!lo) add(new THREE.CylinderGeometry(0.012, 0.012, 0.004, 10).rotateX(Math.PI / 2).applyMatrix4(at(0, 0.098, 0.068)), kit.cockade || col('#b3241f'), M.cloth2);
      if (kit.plume) add(ellipsoid(0.012, 0.045, 0.012, 8, 6).applyMatrix4(at(0, 0.15, 0.04)), kit.plume, M.felt);
      else add(ellipsoid(0.014, 0.012, 0.012, 8, 6).applyMatrix4(at(0, 0.128, 0.06)), kit.pompom || WHITE, M.felt);
      break;
    }
    case 'kaskett': {
      add(lathe([[0.064, 0.0], [0.066, 0.06], [0.06, 0.09], [0.0, 0.094]], seg, { dz: -0.004 }), hc, M.leather);
      add(new THREE.BoxGeometry(0.07, 0.07, 0.004).applyMatrix4(at(0, 0.06, 0.066)), BRASS, M.brass);
      break;
    }
    case 'kepi': {
      add(lathe([[0.062, 0.0], [0.06, 0.04], [0.054, 0.072], [0.0, 0.074]], seg, { dz: -0.006, deform: (x, y, z) => [x, y + (y > 0.02 ? -z * 0.3 : 0), z] }), hc, M.felt);
      add(new THREE.CylinderGeometry(0.06, 0.06, 0.003, seg, 1, false, -Math.PI * 0.42, Math.PI * 0.84).scale(1, 1, 1.25).applyMatrix4(TR(cx, cy + 0.006, cz + 0.016, 0.25, 0, 0)), BLACK, M.leather);
      if (!lo) add(new THREE.CylinderGeometry(0.063, 0.063, 0.012, seg).applyMatrix4(at(0, 0.012, -0.006)), kit.band || hc, M.cloth2);
      break;
    }
    case 'pickel': {
      const cov = kit.covered; // in the field from 1892: a cloth cover over helmet and spike
      add(lathe(dome(0.066, 0.0, 0.07, 7), seg, { sz: 1.1, dz: -0.004 }), hc, cov ? M.cloth2 : M.leather);
      add(new THREE.ConeGeometry(cov ? 0.0105 : 0.008, 0.045, 8).applyMatrix4(at(0, 0.09, -0.002)), cov ? hc : BRASS, cov ? M.cloth2 : M.brass);
      if (!cov) add(new THREE.BoxGeometry(0.036, 0.04, 0.004).applyMatrix4(at(0, 0.036, 0.068)), BRASS, M.brass);
      add(new THREE.CylinderGeometry(0.066, 0.066, 0.004, seg, 1, false, -Math.PI * 0.4, Math.PI * 0.8).scale(1, 1, 1.25).applyMatrix4(TR(cx, cy + 0.004, cz + 0.02, 0.2, 0, 0)), BLACK, M.leather);
      break;
    }
    case 'stahl16': case 'stahl35': {
      // Stahlhelm: deep skull, flared skirt over the ears and neck, short visor; M1916 lugs.
      const m35 = kit.head === 'stahl35';
      add(lathe([[0.084, -0.052], [0.078, -0.04], [0.071, -0.022], [0.07, 0.0], [0.068, 0.03], [0.058, 0.06], [0.034, 0.08], [0.0, 0.086]], seg, {
        sz: 1.1, dz: -0.006,
        deform: (x, y, z) => { const t = Math.max(0, Math.min(1, (z - 0.012) / 0.034)), k = t * t * (3 - 2 * t); return [x, y < 0 ? y + (Math.max(0, z - 0.02) * 0.55 + (m35 ? 0.012 : 0.017)) * k * Math.min(1, -y / 0.03) : y, z]; },
      }), hc, M.iron);
      if (kit.head === 'stahl16' && !lo) for (const s of [1, -1]) add(new THREE.CylinderGeometry(0.006, 0.006, 0.008, 6).rotateZ(Math.PI / 2).applyMatrix4(at(s * 0.072, 0.01, 0.0)), hc, M.iron);
      break;
    }
    case 'brodie': {
      add(lathe([[0.11, -0.004], [0.108, 0.002], [0.064, 0.012], [0.06, 0.04], [0.045, 0.058], [0.0, 0.062]], seg, { sz: 1.06, dy: 0.012 }), hc, M.iron);
      break;
    }
    case 'adrian': {
      // Adrian helmet: four-piece skull, crest, peaks front and back.
      add(lathe(dome(0.064, 0.012, 0.064, 7), seg, { sz: 1.08, dz: -0.004 }), hc, M.iron);
      add(lathe([[0.096, -0.004], [0.09, 0.0], [0.066, 0.012]], seg, { sx: 0.82, sz: 1.2, dz: -0.002 }), hc, M.iron);
      add(new THREE.BoxGeometry(0.008, 0.016, 0.1).applyMatrix4(at(0, 0.078, -0.004)), hc, M.iron);
      if (!lo) add(new THREE.CylinderGeometry(0.01, 0.01, 0.003, 10).rotateX(Math.PI / 2).applyMatrix4(at(0, 0.045, 0.07)), hc, M.iron);
      break;
    }
    case 'ssh40': {
      add(lathe([[0.0745, -0.03], [0.0755, -0.0275], [0.071, -0.014], [0.069, 0.008], [0.0655, 0.034], [0.057, 0.056], [0.043, 0.072], [0.022, 0.082], [0.0, 0.085]], seg, { sz: 1.08, dy: 0.006, dz: -0.004, deform: brow(0.5) }), hc, M.iron);
      break;
    }
    case 'm1': {
      add(lathe([[0.084, -0.024], [0.08, -0.02], [0.072, -0.016], [0.07, 0.01], [0.066, 0.04], [0.05, 0.068], [0.024, 0.082], [0.0, 0.085]], seg, { sz: 1.1, dy: 0.006, dz: -0.004, deform: brow(0.4) }), hc, M.iron);
      break;
    }
    case 'kabalak': {
      add(ellipsoid(0.07, 0.055, 0.072, seg, 10).applyMatrix4(at(0, 0.03, -0.004)), hc, M.cloth2);
      if (!lo) for (let k = 0; k < 4; k++) add(new THREE.TorusGeometry(0.066 - k * 0.006, 0.005, 4, seg).rotateX(Math.PI / 2 + 0.3).applyMatrix4(at(0, 0.0 + k * 0.016, 0.0)), hc, M.cloth2);
      break;
    }
    case 'fez': {
      add(lathe([[0.062, -0.002], [0.058, 0.06], [0.0, 0.064]], seg, { dz: -0.004 }), hc, M.felt);
      if (!lo) add(sweep([V3(cx, cy + 0.064, cz), V3(cx, cy + 0.05, cz - 0.04), V3(cx, cy + 0.02, cz - 0.06)], [0.003, 0.003, 0.006], 4), BLACK, M.cloth2);
      break;
    }
    case 'cap': {
      add(lathe([[0.064, 0.0], [0.066, 0.022], [0.075, 0.04], [0.074, 0.05], [0.0, 0.052]], seg, { dz: -0.004 }), hc, M.cloth2);
      if (kit.band) add(lathe([[0.0648, 0.001], [0.0668, 0.021]], seg, { dz: -0.004 }), kit.band, M.cloth2);
      add(new THREE.CylinderGeometry(0.06, 0.06, 0.003, seg, 1, false, -Math.PI * 0.42, Math.PI * 0.84).scale(1, 1, 1.2).applyMatrix4(TR(cx, cy + 0.006, cz + 0.016, 0.3, 0, 0)), BLACK, M.leather);
      break;
    }
    case 'raupe': {
      // Leather helmet with a woollen crest from brow to nape (Austria 1798, Bavaria 1800–86).
      add(lathe([[0.064, 0.0], [0.066, 0.03], [0.063, 0.062], [0.05, 0.084], [0.026, 0.096], [0.0, 0.099]], seg, { sz: 1.08, dz: -0.004 }), hc, M.leather);
      add(new THREE.CylinderGeometry(0.066, 0.066, 0.004, seg, 1, false, -Math.PI * 0.42, Math.PI * 0.84).scale(1, 1, 1.25).applyMatrix4(TR(cx, cy + 0.004, cz + 0.02, 0.2, 0, 0)), BLACK, M.leather);
      const arc = (k) => { const a = -1.15 + k * 2.75; return V3(cx, cy + 0.03 + Math.cos(a) * 0.082, cz - 0.004 + Math.sin(-a) * 0.079); }, m = lo ? 6 : 16, P = Array.from({ length: m + 1 }, (_, k) => arc(k / m));
      add(sweep(P, P.map((_, k) => 0.0175 * Math.min(1, 0.45 + 4 * Math.min(k, m - k) / m) * (lo ? 1 : 1 + 0.06 * Math.sin(k * 2.7))), lo ? 5 : 10, { flat: 0.8 }), kit.crest || C_CREST, M.felt);
      add(new THREE.BoxGeometry(0.03, 0.034, 0.004).applyMatrix4(TR(cx, cy + 0.046, cz + 0.0655, -0.22, 0, 0)), BRASS, M.brass);
      break;
    }
    case 'sunhelm': {
      // Cork sun helmet under a cloth cover: a deep brim, lower behind, and a pugaree wound round it.
      add(lathe([[0.108, -0.016], [0.106, -0.011], [0.084, 0.006], [0.0705, 0.014], [0.0695, 0.036], [0.061, 0.066], [0.041, 0.088], [0.016, 0.098], [0.0, 0.1]], seg, { sz: 1.14, dz: -0.004, deform: (x, y, z) => [x, y - (y < 0.01 ? Math.max(0, Math.abs(z) - 0.05) * 0.24 : 0), z] }), hc, M.cloth2);
      add(lathe([[0.0712, 0.012], [0.0722, 0.018], [0.0722, 0.028], [0.0705, 0.033]], seg, { sz: 1.13, dz: -0.004 }), hc.map((v) => v * 0.82), M.cloth2);
      if (!lo) add(new THREE.CylinderGeometry(0.007, 0.009, 0.005, 10).applyMatrix4(at(0, 0.102, -0.004)), hc, M.cloth2);
      break;
    }
    case 'budenovka': {
      // The Red Army's pointed cloth helmet of 1919: six wedges sewn to a peak, the flaps buttoned up, a star in front.
      add(lathe([[0.063, 0.0], [0.066, 0.02], [0.064, 0.042], [0.053, 0.066], [0.036, 0.088], [0.017, 0.108], [0.007, 0.128], [0.0, 0.136]], seg, { dz: -0.004 }), hc, M.cloth2);
      add(lathe([[0.0655, 0.0], [0.0695, 0.004], [0.0695, 0.036], [0.0665, 0.041]], seg, { dz: -0.004, phiStart: Math.PI * 0.42, phiLength: Math.PI * 1.16 }), hc.map((v) => v * 0.93), M.cloth2);
      add(new THREE.CylinderGeometry(0.062, 0.062, 0.004, seg, 1, false, -Math.PI * 0.34, Math.PI * 0.68).scale(1, 1, 1.18).applyMatrix4(TR(cx, cy + 0.007, cz + 0.016, 0.32, 0, 0)), hc, M.cloth2);
      if (!lo) { const star = new THREE.Shape(); for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5, r = k % 2 ? 0.0075 : 0.0185; star[k ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r); } add(new THREE.ExtrudeGeometry(star, { depth: 0.0015, bevelEnabled: false }).applyMatrix4(TR(cx, cy + 0.052, cz + 0.0565, -0.42, 0, 0)), col('#8f2320'), M.cloth2); }
      break;
    }
    case 'bearskin': {
      add(lathe([[0.066, 0.0], [0.075, 0.06], [0.074, 0.13], [0.05, 0.17], [0.0, 0.18]], seg, { dz: -0.004 }), hc, M.felt);
      break;
    }
    case 'takke': { // a felt cap
      const slump = (x, y, z) => [x + Math.max(0, y - 0.04) * 0.1, y, z - Math.max(0, y - 0.03) * 0.3];
      add(lathe([[0.057, 0.0], [0.0625, 0.004], [0.064, 0.016], [0.0625, 0.023], [0.0595, 0.026], [0.057, 0.045], [0.05, 0.068], [0.039, 0.088], [0.024, 0.102], [0.009, 0.109], [0.0, 0.11]], seg, { dz: -0.004, deform: slump }), hc, M.felt);
      break;
    }
    case 'hood': {
      coif(b, seg, hc, true);
      break;
    }
    default: break;
  }
}

// ---------- weapons (hand frame: grip at origin, axis +z, back of the hand +y) ----------
export function handXf(side) {
  const w = PIV[side === 'L' ? B.handL : B.handR];
  return T(w[0] + HAND_C[0] * (side === 'L' ? 1 : -1), w[1] + HAND_C[1], w[2] + HAND_C[2]);
}
export function handRest(side) {
  const w = PIV[side === 'L' ? B.handL : B.handR];
  return [w[0] + HAND_C[0] * (side === 'L' ? 1 : -1), w[1] + HAND_C[1], w[2] + HAND_C[2]];
}
const shaft = (z0, z1, r, seg = 6, r1 = r) => new THREE.CylinderGeometry(r1, r, z1 - z0, seg).rotateX(Math.PI / 2).translate(0, 0, (z0 + z1) / 2);
/** A gunstock or fore-end: rounded sections [z, top, bottom, half width] joined into one smooth body. */
function stock(sec, n) {
  const P = [], I = [];
  for (const [z, top, bot, w] of sec) for (let k = 0; k < n; k++) { const a = ((k + 0.5) / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), q = 0.62; P.push(Math.sign(c) * Math.abs(c) ** q * w, (top + bot) / 2 + Math.sign(s) * Math.abs(s) ** q * (top - bot) / 2, z); }
  for (let i = 0; i < sec.length - 1; i++) for (let k = 0; k < n; k++) { const a = i * n + k, b = i * n + ((k + 1) % n); I.push(a, b, a + n, b, b + n, a + n); }
  const m = P.length / 3, L = (sec.length - 1) * n; // ends, with their own vertices for a crisp edge
  for (const at of [0, L]) for (let k = 0; k < n; k++) P.push(...P.slice((at + k) * 3, (at + k) * 3 + 3));
  for (let k = 1; k < n - 1; k++) { I.push(m, m + k + 1, m + k); I.push(m + n, m + n + k, m + n + k + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
/** Hinged cheek pieces of late antique helmets: curved plates narrowing towards the jaw. */
const cheek = (s, seg, len = 0.058) => lathe0([[0.052, -len], [0.0575, -len * 0.75], [0.0612, -len * 0.4], [0.0618, 0.006]], Math.max(3, Math.round(seg / 4)), { sz: 1.08, phiStart: s > 0 ? Math.PI * 0.27 : Math.PI * 1.51, phiLength: Math.PI * 0.22, deform: (x, y, z) => { const k = Math.max(0, -y / len), a = Math.atan2(x, z), m = s * Math.PI * (0.38 - 0.05 * k), r = Math.hypot(x, z), b = m + (a - m) * (1 - 0.45 * k * k); return [Math.sin(b) * r, y, Math.cos(b) * r]; } });
function leafBlade(z0, len, w, th = 0.004) {
  const s = new THREE.Shape();
  s.moveTo(0, 0); s.quadraticCurveTo(w, len * 0.35, 0, len); s.quadraticCurveTo(-w, len * 0.35, 0, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: th, bevelEnabled: false, curveSegments: 6 });
  return g.translate(0, 0, -th / 2).rotateX(Math.PI / 2).translate(0, 0, z0);
}
/** A two-edged or single-edged blade: thin at the edges, with a ridge along the middle, narrowing towards the point. */
function blade(z0, len, w, th = 0.003, curve = 0, tip = 0.25) {
  // rows along the length: [z, middle of the blade, half width, half thickness]
  const rows = [[0, 0, w / 2, th * 0.75], [len * (1 - tip), curve * 0.45, (w / 2) * 0.76, th * 0.6], [len, curve, 0.0004, 0.0003]], pos = [], uv = [];
  const quad = (p, q, r, s) => { for (const v of [p, q, r, p, r, s]) { pos.push(...v); uv.push(0, 0); } };
  for (let i = 0; i < 2; i++) for (const k of [1, -1]) {
    const [z, m, h, t] = rows[i], [Z, M, H, T] = rows[i + 1], a = (e) => [0, m + e * h, z], A = (e) => [0, M + e * H, Z], c = [k * t, m, z], C = [k * T, M, Z];
    if (k > 0) { quad(c, a(1), A(1), C); quad(a(-1), c, C, A(-1)); } else { quad(a(1), c, C, A(1)); quad(c, a(-1), A(-1), C); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
  return g.translate(0, 0, z0);
}

/**
 * Add the weapon for a style to the right hand (bow to the left). opt: option group for the set
 * (pike vs shot in the same block), melee: weapon drawn only in hand-to-hand fighting.
 */
export function addWeapon(b, kind, { year = 1500, opt = 0, side = 'R', noDraw = false } = {}) {
  const lo = b.lod > 0;
  const bone = side === 'L' ? B.handL : B.handR;
  const xf = handXf(side);
  const tag = { held: side };
  const add = (g, c, mat, o = opt) => b.add(g, { bone, xf, col: c, mat, opt: o, tag });
  switch (kind) {
    case 'spear':
      add(shaft(-0.55, 0.72, 0.0085, lo ? 4 : 6), WOOD, M.wood);
      add(leafBlade(0.71, 0.11, 0.022, 0.004), STEEL, M.steel);
      if (!lo) add(shaft(-0.6, -0.55, 0.007, 5, 0.009), IRON, M.iron);
      break;
    // The gunners' tools: sponge and rammer, handspike, and a shell carried upright.
    case 'rammer':
      add(shaft(-0.62, 0.86, 0.008, lo ? 4 : 6), WOOD, M.wood);
      add(shaft(0.8, 0.93, 0.026, lo ? 6 : 10), col('#8a7a62'), M.cloth);
      add(shaft(-0.68, -0.6, 0.022, lo ? 6 : 10), WOOD, M.wood);
      break;
    case 'handspike':
      add(shaft(-0.42, 0.5, 0.012, lo ? 4 : 6, 0.018), WOOD, M.wood);
      break;
    case 'shell':
      add(shaft(-0.1, 0.1, 0.026, lo ? 6 : 10), col('#a98a45'), M.steel);
      add(new THREE.ConeGeometry(0.025, 0.1, lo ? 6 : 10).rotateX(Math.PI / 2).translate(0, 0, 0.15), IRON, M.iron);
      break;
    case 'pilum':
      add(shaft(-0.36, 0.26, 0.01, lo ? 4 : 6), WOOD, M.wood, 5);
      add(shaft(0.26, 0.6, 0.0035, 4), IRON, M.iron, 5);
      add(new THREE.ConeGeometry(0.008, 0.035, 4).rotateX(Math.PI / 2).translate(0, 0, 0.615), IRON, M.iron, 5);
      add(new THREE.BoxGeometry(0.022, 0.022, 0.04).translate(0, 0, 0.25), IRON, M.iron, 5);
      // gladius drawn in hand-to-hand fighting
      add(blade(0.04, 0.3, 0.032, 0.004, 0, 0.2), STEEL, M.steel, 4);
      add(shaft(-0.06, 0.03, 0.009, 6), col('#d8c8a8'), M.wood, 4);
      add(new THREE.BoxGeometry(0.05, 0.012, 0.016).translate(0, 0, 0.034), col('#d8c8a8'), M.wood, 4);
      add(ellipsoid(0.014, 0.014, 0.012, 6, 5).translate(0, 0, -0.068), col('#d8c8a8'), M.wood, 4);
      break;
    case 'sword':
      add(blade(0.045, 0.46, 0.03, 0.004, 0, 0.18), STEEL, M.steel);
      add(new THREE.BoxGeometry(0.11, 0.012, 0.012).translate(0, 0, 0.04), IRON, M.iron);
      add(shaft(-0.05, 0.035, 0.008, 6), LEATHER, M.leather);
      add(ellipsoid(0.014, 0.014, 0.014, 6, 5).translate(0, 0, -0.058), IRON, M.iron);
      break;
    case 'sidearm': // the horseman's sword, drawn when the lance is spent
      add(blade(0.045, 0.44, 0.03, 0.004, year > 1450 ? 0.01 : 0, 0.18), STEEL, M.steel, 4);
      add(new THREE.BoxGeometry(0.1, 0.012, 0.012).translate(0, 0, 0.04), IRON, M.iron, 4);
      add(shaft(-0.05, 0.035, 0.008, 6), LEATHER, M.leather, 4);
      add(ellipsoid(0.014, 0.014, 0.014, 6, 5).translate(0, 0, -0.058), IRON, M.iron, 4);
      break;
    case 'falchion':
      add(blade(0.04, 0.34, 0.04, 0.004, 0.012, 0.3), STEEL, M.steel, 4);
      add(new THREE.BoxGeometry(0.07, 0.01, 0.01).translate(0, 0, 0.036), IRON, M.iron, 4);
      add(shaft(-0.05, 0.03, 0.008, 6), LEATHER, M.leather, 4);
      break;
    case 'pike':
      add(shaft(-0.38, 2.6, 0.0075, lo ? 4 : 6), col('#7a5a36'), M.wood);
      add(new THREE.ConeGeometry(0.01, 0.08, 4).rotateX(Math.PI / 2).translate(0, 0, 2.64), STEEL, M.steel);
      if (!lo) add(shaft(2.45, 2.6, 0.006, 4), STEEL, M.steel);
      break;
    case 'polearm': {
      // Bill / poleaxe: shaft, axe blade, top spike and back fluke.
      add(shaft(-0.48, 0.78, 0.0085, lo ? 4 : 6), WOOD, M.wood);
      add(new THREE.BoxGeometry(0.004, 0.09, 0.07).translate(0, 0.04, 0.72), STEEL, M.steel);
      add(new THREE.ConeGeometry(0.01, 0.1, 4).rotateX(Math.PI / 2).translate(0, 0, 0.83), STEEL, M.steel);
      if (!lo) add(new THREE.ConeGeometry(0.008, 0.05, 4).rotateX(Math.PI).translate(0, -0.03, 0.72), STEEL, M.steel);
      break;
    }
    case 'musket': case 'matchlock': {
      // Stock (butt to the fore-end), barrel, lock, ramrod; socket bayonet from the 1690s.
      add(stock([[-0.165, -0.002, -0.058, 0.0115], [-0.16, 0.0, -0.06, 0.012], [-0.1, 0.0, -0.046, 0.0125], [-0.055, -0.001, -0.03, 0.0115], [-0.03, 0.001, -0.02, 0.01], [0.005, 0.003, -0.017, 0.0095], [0.035, 0.004, -0.02, 0.0115], [0.1, 0.004, -0.018, 0.011], [0.13, 0.003, -0.014, 0.0095], [0.3, 0.002, -0.012, 0.0085], [0.56, 0.001, -0.009, 0.0075]].filter((_, k) => !lo || k % 2 === 0), lo ? 5 : 10), WOOD, M.wood);
      if (!lo) { add(stock([[-0.169, -0.001, -0.059, 0.0122], [-0.163, 0.001, -0.061, 0.0126]], 10), BRASS, M.brass); for (const z of [0.2, 0.36, 0.53]) add(stock([[z, 0.0085, -0.0135, 0.0098], [z + 0.012, 0.0085, -0.0135, 0.0096]], 10), year >= 1700 ? BRASS : IRON, year >= 1700 ? M.brass : M.steel); }
      add(shaft(0.02, 0.66, 0.0065, lo ? 4 : 7), IRON, M.steel);
      if (!lo) {
        add(new THREE.BoxGeometry(0.004, 0.014, 0.04).translate(0.011, 0.004, 0.06), IRON, M.steel);
        add(shaft(0.1, 0.62, 0.0022, 4).translate(0, -0.012, 0), IRON, M.steel);
        add(new THREE.TorusGeometry(0.012, 0.0025, 3, 8, Math.PI).rotateY(Math.PI / 2).translate(0, -0.016, 0.03), BRASS, M.brass);
        if (kind === 'matchlock') add(shaft(0.04, 0.08, 0.003, 4).rotateZ(0.6).translate(0.012, 0.012, 0.0), col('#3a2a1c'), M.leather);
      }
      if (kind === 'musket' && year >= 1690) {
        add(new THREE.ConeGeometry(0.004, 0.25, 4).rotateX(Math.PI / 2).translate(0, -0.014, 0.8), STEEL, M.steel);
        add(shaft(0.64, 0.68, 0.009, 6).translate(0, -0.006, 0), STEEL, M.steel);
      }
      break;
    }
    case 'rifle': {
      // Bolt-action service rifle; bayonet fixed in the Great War, in close combat later.
      add(stock([[-0.155, -0.004, -0.06, 0.0105], [-0.15, -0.002, -0.062, 0.011], [-0.09, 0.0, -0.045, 0.0115], [-0.05, 0.001, -0.029, 0.0105], [-0.028, 0.002, -0.02, 0.0095], [0.01, 0.003, -0.018, 0.0095], [0.04, 0.004, -0.022, 0.0115], [0.12, 0.005, -0.017, 0.0105], [0.3, 0.005, -0.013, 0.009], [0.46, 0.004, -0.01, 0.008]].filter((_, k) => !lo || k % 2 === 0), lo ? 5 : 10), WOOD, M.wood);
      if (!lo) { add(stock([[-0.158, -0.003, -0.061, 0.0112], [-0.153, -0.001, -0.063, 0.0116]], 10), IRON, M.iron); for (const z of [0.27, 0.43]) add(stock([[z, 0.0095, -0.0145, 0.0098], [z + 0.01, 0.0095, -0.0145, 0.0096]], 10), IRON, M.iron); }
      add(shaft(0.02, 0.56, 0.0055, lo ? 4 : 6), IRON, M.iron);
      if (!lo) {
        add(shaft(0.0, 0.05, 0.006, 5).rotateZ(0).translate(0.01, 0.012, 0.02), IRON, M.iron);
        add(new THREE.BoxGeometry(0.014, 0.03, 0.03).translate(0, -0.024, 0.07), IRON, M.iron);
        add(new THREE.BoxGeometry(0.002, 0.008, 0.36).translate(0, 0.012, 0.2), col('#3a2a1c'), M.leather);
      }
      const bay = year < 1919 ? 0 : 4;
      add(blade(0.55, 0.24, 0.014, 0.002, 0, 0.15).translate(0, -0.012, 0), STEEL, M.steel, bay || opt);
      break;
    }
    case 'bow': {
      // Longbow held in the left hand: stave bowing towards the target (+y), string to the right hand.
      const n = lo ? 6 : 14, L = 0.52, pts = [], rad = [];
      for (let i = 0; i <= n; i++) { const t = i / n - 0.5; pts.push(V3(0, BRACE * (Math.cos(t * Math.PI) - 1), t * 2 * L)); rad.push(0.0075 * (1 - Math.abs(t) * 1.2) + 0.0025); }
      add(sweep(pts, rad, lo ? 4 : 6), col('#8a6a3c'), M.wood);
      if (!lo) add(shaft(-0.03, 0.03, 0.0095, 6), LEATHER, M.leather);
      const tipA = pts[0], tipB = pts[n], mid = V3(0, -BRACE, 0);
      const strand = (a, c) => { const d = c.clone().sub(a), l = d.length(); return shaft(0, l, 0.0012, 3).applyMatrix4(new THREE.Matrix4().lookAt(d, V3(0, 0, 0), V3(0, 1, 0))).translate(a.x, a.y, a.z); };
      // string: tips on the bow, middle drawn by the right hand (bone 25)
      const gs = [strand(tipA, mid), strand(mid, tipB)];
      for (const g of gs) b.add(g, { xf, tag: { held: side, string: !noDraw }, col: col('#d8d0b8'), mat: M.cloth2, opt, skin: (v) => (!noDraw && Math.abs(v.z - xf.elements[14]) < 0.12 ? [B.string, B.string, 0] : [bone, bone, 0]) });
      if (!noDraw) arrow().forEach(([g, c, m]) => b.add(g, { bone, xf, col: c, mat: m, opt, tag: { held: side, arrow: true } })); // nocked, or in the quiver
      break;
    }
    case 'hornbow': {
      // The composite bow of horn and sinew: short, set back at the grip, its stiff tips turned forward.
      const n = lo ? 10 : 22, L = 0.35, pts = [], rad = [], at = (u) => { const a = Math.abs(u); return a < 0.16 ? -0.004 * (1 - a / 0.16) : a < 0.72 ? 0.02 * Math.sin(((a - 0.16) / 0.56) * 2.1) - (BRACE - 0.004) * ((a - 0.16) / 0.56) ** 2.4 : -(BRACE - 0.004) + 0.017 + ((a - 0.72) / 0.28) * 0.02; };
      for (let i = 0; i <= n; i++) { const u = (i / n) * 2 - 1, a = Math.abs(u); pts.push(V3(0, at(u), u * L)); rad.push(a < 0.14 ? 0.0085 : a < 0.7 ? 0.0098 - a * 0.004 : 0.0055 - (a - 0.7) * 0.006); }
      add(sweep(pts, rad, lo ? 4 : 7, { flat: 0.62 }), col('#5a2f1c'), M.leather);
      if (!lo) for (const s of [1, -1]) add(shaft(-0.012, 0.012, 0.0065, 6).translate(0, at(0.72), s * 0.72 * L), col('#c9a24a'), M.brass);
      const e = 0.8, tA = V3(0, -BRACE + 0.012, -e * L), tB = V3(0, -BRACE + 0.012, e * L), mid = V3(0, -BRACE, 0);
      const strand = (a, c) => { const d = c.clone().sub(a), l = d.length(); return shaft(0, l, 0.0013, 3).applyMatrix4(new THREE.Matrix4().lookAt(d, V3(0, 0, 0), V3(0, 1, 0))).translate(a.x, a.y, a.z); };
      for (const g of [strand(tA, mid), strand(mid, tB)]) b.add(g, { xf, tag: { held: side, string: !noDraw }, col: col('#d8d0b8'), mat: M.cloth2, opt, skin: (v) => (!noDraw && Math.abs(v.z - xf.elements[14]) < 0.12 ? [B.string, B.string, 0] : [bone, bone, 0]) });
      if (!noDraw) arrow(0.36).forEach(([g, c, m]) => b.add(g, { bone, xf, col: c, mat: m, opt, tag: { held: side, arrow: true } }));
      break;
    }
    case 'handgun': {
      // The hand cannon of the mid-15th century: a short wrought-iron tube with a touch-hole, bedded in a plain stick of a stock.
      add(stock([[-0.2, -0.004, -0.032, 0.0105], [-0.12, 0.0, -0.03, 0.0115], [-0.02, 0.002, -0.022, 0.0115], [0.12, 0.003, -0.022, 0.0135], [0.26, 0.002, -0.02, 0.0125], [0.275, 0.0, -0.018, 0.0115]], lo ? 6 : 10), col('#6b4a2b'), M.wood);
      add(shaft(0.09, 0.5, 0.0118, lo ? 5 : 8, 0.0105).translate(0, 0.004, 0), IRON, M.iron);
      if (!lo) { for (const z of [0.16, 0.25]) add(new THREE.TorusGeometry(0.0155, 0.0022, 4, 12).scale(1, 1.05, 1).translate(0, -0.004, z), IRON, M.iron); add(shaft(0.485, 0.505, 0.0135, 8).translate(0, 0.004, 0), IRON, M.iron); add(new THREE.BoxGeometry(0.006, 0.032, 0.02).translate(0, -0.022, 0.3), IRON, M.iron); }
      break;
    }
    case 'crossbow': {
      // Stirrup, steel bow lashed to the tiller, nut, long lever; the bolt lies in its groove.
      add(stock([[-0.2, -0.002, -0.026, 0.0095], [-0.1, 0.0, -0.022, 0.0105], [0.0, 0.004, -0.02, 0.0115], [0.12, 0.006, -0.024, 0.0135], [0.3, 0.006, -0.022, 0.012], [0.33, 0.004, -0.018, 0.0105]], lo ? 6 : 10), col('#6b4526'), M.wood);
      const n = lo ? 6 : 14, P = [], R = [], st = V3(0, 0.008, 0.115); for (let i = 0; i <= n; i++) { const u = (i / n) * 2 - 1; P.push(V3(u * 0.17, 0, 0.312 - 0.06 * u * u)); R.push(0.0085 - 0.004 * Math.abs(u)); }
      add(sweep(P, R, lo ? 4 : 6), IRON, M.steel);
      const strand = (a, c) => { const d = c.clone().sub(a), l = d.length(); return shaft(0, l, 0.0016, 3).applyMatrix4(new THREE.Matrix4().lookAt(d, V3(0, 0, 0), V3(0, 1, 0))).translate(a.x, a.y, a.z); };
      for (const s of [1, -1]) add(strand(V3(s * 0.166, 0.003, 0.254), st), col('#d8d0b8'), M.cloth2);
      add(shaft(0.115, 0.335, 0.0028, 4).translate(0, 0.0105, 0), col('#b08d58'), M.wood); add(new THREE.ConeGeometry(0.005, 0.022, 4).rotateX(Math.PI / 2).translate(0, 0.0105, 0.345), STEEL, M.steel);
      if (!lo) { add(new THREE.TorusGeometry(0.024, 0.0026, 5, 14).rotateX(Math.PI / 2).scale(1, 1, 1.2).translate(0, -0.004, 0.352), IRON, M.steel); add(shaft(-0.12, 0.1, 0.0026, 5).rotateX(0.10).translate(0, -0.034, 0), IRON, M.steel); }
      break;
    }
    case 'kilij': {
      // Curved sabre, widening towards the point; canted grip and long quillons.
      const n = lo ? 6 : 14, P = [], R = []; for (let i = 0; i <= n; i++) { const t = i / n; P.push(V3(0, 0.004 + t * t * 0.075, 0.03 + t * 0.46)); R.push(t > 0.97 ? 0.001 : 0.0125 - 0.003 * t + 0.0045 * Math.exp(-(((t - 0.76) / 0.12) ** 2))); }
      const o4 = opt; add(sweep(P, R, lo ? 4 : 6, { flat: 0.17 }), STEEL, M.steel, o4);
      add(new THREE.CylinderGeometry(0.0036, 0.0036, 0.086, 6).translate(0, 0, 0.032), col('#b98f3a'), M.brass, o4);
      add(shaft(-0.05, 0.034, 0.0078, 6), BLACK, M.leather, o4); add(ellipsoid(0.009, 0.013, 0.013, 7, 5).translate(0, 0.008, -0.055), BLACK, M.leather, o4);
      break;
    }
    case 'lance':
      add(shaft(-0.62, 1.6, 0.011, lo ? 4 : 7, 0.007), col('#8a6a3c'), M.wood);
      if (b.vamplate) add(new THREE.ConeGeometry(0.03, 0.06, 8).rotateX(-Math.PI / 2).translate(0, 0, 0.06), IRON, M.iron);
      add(leafBlade(1.6, 0.09, 0.014, 0.004), STEEL, M.steel);
      break;
    case 'sabre':
      add(blade(0.045, 0.5, 0.024, 0.003, 0.05, 0.12), STEEL, M.steel);
      add(new THREE.TorusGeometry(0.03, 0.003, 3, 8, Math.PI).rotateY(Math.PI / 2).translate(0, -0.02, 0.0), BRASS, M.brass);
      add(shaft(-0.05, 0.035, 0.008, 6), BLACK, M.leather);
      break;
    case 'broadsword':
      add(blade(0.045, 0.52, 0.034, 0.004, 0, 0.16), STEEL, M.steel);
      add(new THREE.BoxGeometry(0.12, 0.012, 0.012).translate(0, 0, 0.04), IRON, M.iron);
      add(shaft(-0.06, 0.035, 0.009, 6), LEATHER, M.leather);
      break;
    default: break;
  }
}

// ---------- equipment on the body ----------
export function strap(b, pts, w, c, loop, over = 4, opt = 0, tag = {}) {
  b.add(sweep(pts, pts.map(() => w), b.lod > 0 ? 3 : 4, { flat: 0.3 }), { skin: torsoSkin, col: c, mat: M.leather, opt, tag: { ...tag, over, strap: true, gap: 0.001, half: w * 0.3, loop: { half: w, th: 0.0028, gap: 0.0018, n: [72, 24, 10, 8][b.lod], ...loop } } });
}
/** Cross belts over the chest and back (18th–19th c. line infantry). */
export function addCrossBelts(b, c, single = false) {
  const n = b.lod > 0 ? 4 : 8;
  for (const s of single ? [1] : [1, -1]) {
    const pts = [];
    for (let i = 0; i <= n; i++) { const t = i / n; pts.push(torsoPt(0.815 - t * 0.24, s * (0.75 - t * 1.5), 0.006)); }
    // from one shoulder to the other hip; the second belt lies on the first
    strap(b, pts, 0.0125, c, { o: [-s * 0.025, 0.72, 0], u: [0, 0, 1], v: [s * 0.16, 0.26, 0] });
  }
}
/** The musketeer's belt with its row of little wooden bottles, one charge of powder in each, and the bullet bag at the hip (to about 1690). */
export function addBandolier(b, opt) {
  const n = b.lod > 0 ? 4 : 8, pts = [], buff = col('#a5875a'), wood = col('#4a3826');
  for (let i = 0; i <= n; i++) { const t = i / n; pts.push(torsoPt(0.815 - t * 0.24, 0.75 - t * 1.5, 0.006)); }
  strap(b, pts, 0.0115, buff, { o: [-0.025, 0.72, 0], u: [0, 0, 1], v: [0.16, 0.26, 0] }, 4, opt, { name: 'bandolier' });
  if (b.lod > 1) return;
  const lo = b.lod > 0, P = lo ? [[0.0001, -0.052], [0.0064, -0.050], [0.0064, -0.022], [0.0001, -0.020]] : [[0.0001, -0.0535], [0.0046, -0.0530], [0.0062, -0.0510], [0.0062, -0.0300], [0.0069, -0.0294], [0.0069, -0.0225], [0.0052, -0.0200], [0.0001, -0.0195]];
  for (const [front, ys] of [[true, [0.802, 0.774, 0.746, 0.718, 0.690, 0.662, 0.634]], [false, [0.780, 0.738, 0.696, 0.654]]]) ys.forEach((y, i) => {
    if (lo && i % 2) return; const tag = { hung: { on: 'bandolier', y, front } };
    b.add(new THREE.LatheGeometry(P.map(([r, h]) => new THREE.Vector2(r, h)), lo ? 5 : 9), { bone: B.chest, tag, col: wood, mat: M.wood, opt });
    if (!lo) for (const s of [1, -1]) b.add(new THREE.CylinderGeometry(0.0009, 0.0009, 0.028, 3).translate(s * 0.0066, -0.014, 0), { bone: B.chest, tag, col: col('#cbbf9f'), mat: M.cloth2, opt });
  });
  b.add(new THREE.SphereGeometry(1, lo ? 7 : 12, lo ? 5 : 8).scale(0.022, 0.027, 0.013).applyMatrix4(TR(-0.078, 0.560, 0.045, 0, -0.9, 0)), { tag: { gear: 'R' }, bone: B.pelvis, col: col('#7a5a38'), mat: M.leather, opt });
}
/** A box with softened edges (leather and canvas have no knife edges). */
export const soft = (b, w, h, d, r = 0.006, n = 2) => { if (b.lod > 0) return new THREE.BoxGeometry(w, h, d); const g = new RoundedBoxGeometry(w, h, d, n, Math.min(r, w / 3, h / 3, d / 3)); return g.index ? g : mergeVertices(g, 1e-6); };
const RIGID = { rigid: true };
/** Two cartridge pouches on the front of the waist belt (from the 1840s). */
export function addPouches(b, c = BLACK) {
  for (const s of [1, -1]) b.add(soft(b, 0.044, 0.036, 0.02).applyMatrix4(T(s * 0.048, 0.596, 0.068)), { tag: RIGID, bone: B.pelvis, col: c, mat: M.leather });
}
export function addKnapsack(b, c = col('#5a4a36'), blanket = col('#7a6f62')) {
  const lo = b.lod > 0;
  b.add(soft(b, 0.15, 0.13, 0.05).applyMatrix4(T(0, 0.73, -0.088)), { tag: RIGID, bone: B.chest, col: c, mat: M.leather });
  if (blanket) b.add(new THREE.CylinderGeometry(0.024, 0.024, 0.17, lo ? 6 : 10).rotateZ(Math.PI / 2).applyMatrix4(T(0, 0.815, -0.085)), { tag: RIGID, bone: B.chest, col: blanket, mat: M.cloth2 });
}
export function addCartridgeBox(b, c = BLACK) {
  b.add(soft(b, 0.07, 0.05, 0.03).applyMatrix4(TR(-0.05, 0.575, -0.085, 0, 0.4, 0)), { tag: { gear: 'R' }, bone: B.pelvis, col: c, mat: M.leather });
}
export function addScabbard(b, sideX, c = LEATHER, len = 0.3, hilt = null, opt = 0) {
  const x = sideX * 0.1, lo = b.lod > 0, tag = { gear: sideX > 0 ? 'L' : 'R' }, d = new THREE.Vector3(0, -0.8, -0.6), o = new THREE.Vector3(x, 0.602, 0.058), at = (t) => o.clone().addScaledVector(d, t), seg = lo ? 4 : 7;
  const put = (g, k, m, q = 0) => b.add(g, { tag, bone: B.pelvis, col: k, mat: m, opt: q });
  put(sweep([0, 0.25, 0.6, 0.94, 1].map((t) => at(t * len)), [0.0155, 0.015, 0.0135, 0.011, 0.004], seg, { flat: 0.4 }), c, M.leather);
  if (!lo) { put(sweep([at(0), at(0.022)], [0.0168, 0.0166], seg, { flat: 0.45 }), IRON, M.iron); put(sweep([at(len * 0.93), at(len * 1.005)], [0.0125, 0.005], seg, { flat: 0.5 }), IRON, M.iron); }
  if (hilt) { // cross-guard, grip and pommel
    put(sweep([-1, 0, 1].map((k) => at(-0.006).add(new THREE.Vector3(0, 0.6 * k * 0.044, -0.8 * k * 0.044))), [0.004, 0.0048, 0.004], seg), IRON, M.steel, opt);
    put(sweep([at(-0.006), at(-0.034), at(-0.062)], [0.0064, 0.0074, 0.0062], seg), hilt, M.leather, opt);
    if (!lo) put(new THREE.SphereGeometry(0.0115, 10, 7).scale(0.55, 1, 1).translate(...at(-0.07).toArray()), IRON, M.steel, opt);
  }
}
export function addWWKit(b, { pouches = col('#4a4030'), canister = false, pack = true } = {}) {
  const lo = b.lod > 0;
  for (const s of [1, -1]) b.add(soft(b, 0.04, 0.035, 0.022).applyMatrix4(T(s * 0.045, 0.6, 0.068)), { tag: RIGID, bone: B.pelvis, col: pouches, mat: M.leather });
  b.add(ellipsoid(0.03, 0.04, 0.02, lo ? 5 : 8, lo ? 4 : 6).applyMatrix4(T(0.105, 0.55, -0.03)), { tag: { gear: 'L' }, bone: B.pelvis, col: col('#4a4a3a'), mat: M.cloth2 });
  if (canister) b.add(new THREE.CylinderGeometry(0.025, 0.025, 0.1, lo ? 6 : 10).applyMatrix4(TR(0.03, 0.6, -0.085, 0, 0, 0.2)), { tag: RIGID, bone: B.pelvis, col: col('#5a6050'), mat: M.iron });
  if (pack) b.add(soft(b, 0.12, 0.09, 0.04).applyMatrix4(T(0, 0.75, -0.082)), { tag: RIGID, bone: B.chest, col: pouches, mat: M.cloth2 });
  // shoulder braces
  for (const s of [1, -1]) strap(b, [torsoPt(0.81, s * 0.5, 0.005), torsoPt(0.72, s * 0.45, 0.006), torsoPt(0.62, s * 0.42, 0.006)], 0.0085, pouches, { o: [s * 0.052, 0.7, 0], u: [0, 0, 1], v: [0, 1, 0], low: -0.1 });
}
/** An arrow lying along +z, nock at 0; short: only what shows above the quiver. */
function arrow(len = 0.42, k = 0) {
  const w = [WHITE, col('#d9cfb8'), col('#8f8574')][k % 3], out = [[shaft(-0.002, len, 0.0027, 4), col('#b08d58'), M.wood]];
  for (let i = 0; i < 3; i++) out.push([new THREE.BoxGeometry(0.0012, 0.0085, 0.05).translate(0, 0.0062, 0.032).applyMatrix4(new THREE.Matrix4().makeRotationZ(i * 2.0944)), w, M.cloth2]);
  if (len > 0.3) out.push([new THREE.ConeGeometry(0.0058, 0.032, 4).rotateX(Math.PI / 2).translate(0, 0, len + 0.012), STEEL, M.steel]);
  return out;
}
const QUIVER_IN = new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, 0.09, 0); // nock up, point down
/** The sabre's curved scabbard, slung at the left hip; with its hilt unless the blade is in the hand. */
export function addSabreHip(b, empty = false) {
  const lo = b.lod > 0, tag = { gear: 'L' }, n = lo ? 5 : 12, P = [], R = [];
  for (let i = 0; i <= n; i++) { const t = i / n; P.push(new THREE.Vector3(0.114 + t * 0.026, 0.592 - t * 0.17 - Math.sin(t * Math.PI) * 0.016, 0.052 - t * 0.2)); R.push(t === 1 ? 0.004 : 0.0125 - 0.0015 * t); }
  b.add(sweep(P, R, lo ? 4 : 7, { flat: 0.45 }), { tag, bone: B.pelvis, col: col('#241a16'), mat: M.leather });
  if (lo) return;
  for (const t of [0.04, 0.3, 0.97]) { const k = Math.min(n - 1, Math.floor(t * n)); b.add(sweep([P[k], P[k].clone().lerp(P[k + 1], 0.75)], [0.0142, 0.0142], 7, { flat: 0.48 }), { tag, bone: B.pelvis, col: col('#b98f3a'), mat: M.brass }); }
  if (empty) return;
  b.add(new THREE.CylinderGeometry(0.0034, 0.0034, 0.075, 6).rotateX(0.86).translate(0.114, 0.597, 0.058), { tag, bone: B.pelvis, col: col('#b98f3a'), mat: M.brass });
  b.add(sweep([new THREE.Vector3(0.114, 0.597, 0.058), new THREE.Vector3(0.113, 0.622, 0.09), new THREE.Vector3(0.112, 0.632, 0.118)], [0.007, 0.008, 0.0095], 7), { tag, bone: B.pelvis, col: BLACK, mat: M.leather });
}
/** Powder horn on the right hip. */
export function addHorn(b) {
  const P = [0, 0.25, 0.5, 0.75, 1].map((t) => new THREE.Vector3(-0.1 - 0.006 * Math.sin(t * 3), 0.575 - t * 0.05 - 0.02 * Math.sin(t * Math.PI), -0.045 + t * 0.105));
  b.add(sweep(P, [0.019, 0.018, 0.0145, 0.01, 0.006], b.lod > 0 ? 5 : 9), { tag: { gear: 'R' }, bone: B.pelvis, col: col('#5e4a34'), mat: M.wood });
}
export function addQuiver(b, flat = false) {
  const lo = b.lod > 0;
  if (flat) { // the Turkish quiver: a flat leather case, arrows fanned in its mouth
    const m = TR(-0.082, 0.56, -0.112, 0.2, 0, -0.35), q = (g, c, mat) => b.add(g.applyMatrix4(m), { tag: { gear: 'R' }, bone: B.pelvis, col: c, mat });
    q(sweep([-0.15, -0.08, 0.02, 0.09, 0.115].map((y) => new THREE.Vector3(0, y, 0)), [0.021, 0.029, 0.037, 0.045, 0.047], lo ? 5 : 10, { flat: 0.42 }), col('#7a2a20'), M.leather);
    if (!lo) { q(sweep([0.098, 0.114].map((y) => new THREE.Vector3(0, y, 0)), [0.0475, 0.0485], 10, { flat: 0.44 }), col('#b98f3a'), M.brass); for (let k = 0; k < 9; k++) for (const [g, c, mat] of arrow(0.1, k)) q(g.applyMatrix4(QUIVER_IN).applyMatrix4(TR(-0.032 + k * 0.008, 0.125 + 0.006 * Math.sin(k * 2.2), (k % 2) * 0.008 - 0.004, 0, 0, (4 - k) * 0.03)), c, mat); }
    return;
  }
  b.add(new THREE.CylinderGeometry(0.027, 0.022, 0.29, lo ? 5 : 10).applyMatrix4(TR(-0.082, 0.56, -0.112, 0.2, 0, -0.35)), { tag: { gear: 'R' }, bone: B.pelvis, col: LEATHER, mat: M.leather });
  if (!lo) for (let k = 0; k < 7; k++) { const a = k * 2.4, r = 0.006 * Math.sqrt(k), m = TR(-0.075 + 0.0515 + r * Math.cos(a), 0.56 + 0.141, -0.093 + 0.018 + r * Math.sin(a), 0.12, 0, -0.35); // shafts and feathers above the rim
    for (const [g, c, mat] of arrow(0.1, k)) b.add(g.applyMatrix4(QUIVER_IN).applyMatrix4(m), { tag: { gear: 'R' }, bone: B.pelvis, col: c, mat }); }
}

/** Armour layers over the torso and skirt. */
export function addArmour(b, kit, seg) {
  const a = kit.armour, c = kit.armourCol || MAIL;
  if (!a) return;
  if (a === 'segmentata') {
    for (let k = 0; k < 6; k++) { const y = 0.6 + k * 0.03; b.add(torsoLayer(y, y + 0.028, 0.012, seg), { skin: torsoSkin, col: c, mat: M.steel }); }
    for (const s of [1, -1]) for (let k = 0; k < 3; k++) {
      const pv = PIV[s > 0 ? B.armL : B.armR];
      b.add(new THREE.SphereGeometry(0.05 - k * 0.003, b.lod > 0 ? 6 : 10, 4, 0, Math.PI * 2, 0, 1.1).applyMatrix4(TR(pv[0] * (1 + k * 0.08), pv[1] - k * 0.022, 0, 0, 0, s * (0.35 + k * 0.2))), { skin: () => [s > 0 ? B.armL : B.armR, B.chest, 0.5], col: c, mat: M.steel });
    }
  } else if (a === 'mail' || a === 'lamellar') {
    b.add(torsoLayer(0.56, 0.835, 0.008, seg), { skin: torsoSkin, col: c, mat: a === 'mail' ? M.mail : M.steel });
    if (!kit.surcoat) addSkirt(b, { hem: a === 'mail' ? 0.4 : 0.44, col: c, mat: a === 'mail' ? M.mail : M.steel, top: 0.6, out: 0.012, flare: 0.8 }, seg);
  } else if (a === 'plate') {
    b.add(torsoLayer(0.57, 0.83, 0.014, seg), { skin: torsoSkin, col: c, mat: M.steel });
    addSkirt(b, { hem: 0.47, col: c, mat: M.steel, top: 0.6, out: 0.018, flare: 0.6 }, seg);
  } else if (a === 'breast') {
    b.add(torsoLayer(0.585, 0.81, 0.012, seg), { skin: torsoSkin, col: c, mat: M.steel });
    addSkirt(b, { hem: 0.5, col: c, mat: M.steel, top: 0.6, out: 0.018, flare: 0.4 }, seg);
  }
}
