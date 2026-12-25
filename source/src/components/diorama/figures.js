// Low-poly miniature figures for the diorama, built from primitives and merged into one
// geometry per figure type. Vertex colour carries shading: 1.0 parts take the side colour
// (instance colour), darker parts read as metal, leather or wood.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

function part(geo, { pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1], shade = 1 } = {}) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  if (g.attributes.uv) g.deleteAttribute('uv');
  if (!g.attributes.normal) g.computeVertexNormals();
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(...pos),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)),
    new THREE.Vector3(...scale),
  );
  g.applyMatrix4(m);
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 3);
  const s = Array.isArray(shade) ? shade : [shade, shade, shade];
  for (let i = 0; i < n; i++) { col[i * 3] = s[0]; col[i * 3 + 1] = s[1]; col[i * 3 + 2] = s[2]; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (rt, rb, h, s = 6) => new THREE.CylinderGeometry(rt, rb, h, s);
const sph = (r) => new THREE.IcosahedronGeometry(r, 0);
const SKIN = [0.85, 0.7, 0.58];
const METAL = [0.55, 0.57, 0.6];
const WOOD = [0.42, 0.3, 0.18];
const DARK = [0.25, 0.22, 0.2];

// Unit scale: a standing figure is about 0.03 world units tall; +z is the facing direction.
export const FIG_H = 0.03;

/** Era bands used to pick equipment. */
export function eraStyle(year) {
  if (year < 1450) return 'ancient';
  if (year < 1700) return 'pike';
  if (year < 1870) return 'musket';
  return 'modern';
}

function soldierBody(style) {
  const parts = [
    part(cyl(0.0042, 0.0055, 0.014, 6), { pos: [0, 0.015, 0] }), // torso
    part(box(0.0035, 0.009, 0.004), { pos: [-0.0022, 0.0045, 0], shade: style === 'modern' ? 0.85 : DARK }), // legs
    part(box(0.0035, 0.009, 0.004), { pos: [0.0022, 0.0045, 0], shade: style === 'modern' ? 0.85 : DARK }),
    part(sph(0.0033), { pos: [0, 0.0255, 0], shade: SKIN }), // head
  ];
  if (style === 'ancient') parts.push(part(cyl(0.0028, 0.0036, 0.0028, 6), { pos: [0, 0.0278, 0], shade: METAL }));
  if (style === 'pike') parts.push(part(cyl(0.0045, 0.0045, 0.0012, 8), { pos: [0, 0.0282, 0], shade: METAL }));
  if (style === 'musket') parts.push(part(cyl(0.003, 0.003, 0.0055, 6), { pos: [0, 0.0300, 0], shade: DARK }));
  if (style === 'modern') parts.push(part(cyl(0.0022, 0.0042, 0.0022, 8), { pos: [0, 0.0282, 0], shade: [0.4, 0.42, 0.36] }));
  return parts;
}

export function infantryGeometry(style) {
  const parts = soldierBody(style);
  if (style === 'ancient') {
    parts.push(part(cyl(0.0006, 0.0006, 0.042, 4), { pos: [0.0048, 0.021, 0.002], shade: WOOD }));
    parts.push(part(cyl(0.0012, 0.0001, 0.004, 4), { pos: [0.0048, 0.044, 0.002], shade: METAL }));
    parts.push(part(box(0.009, 0.012, 0.0012), { pos: [-0.0005, 0.015, 0.0055], shade: 1 }));
  } else if (style === 'pike') {
    parts.push(part(cyl(0.0005, 0.0005, 0.07, 4), { pos: [0.004, 0.026, 0.008], rot: [0.35, 0, 0], shade: WOOD }));
  } else if (style === 'musket') {
    parts.push(part(cyl(0.0006, 0.0006, 0.022, 4), { pos: [0.0045, 0.02, 0.002], rot: [0.15, 0, 0.2], shade: WOOD }));
    parts.push(part(cyl(0.0003, 0.0003, 0.006, 3), { pos: [0.0055, 0.033, 0.004], rot: [0.15, 0, 0.2], shade: METAL }));
    parts.push(part(box(0.009, 0.0015, 0.0015), { pos: [0, 0.019, 0.0045], shade: [0.9, 0.9, 0.85] })); // cross belts
  } else {
    parts.push(part(cyl(0.0005, 0.0005, 0.018, 4), { pos: [0.004, 0.018, 0.004], rot: [0.9, 0, 0], shade: DARK }));
    parts.push(part(box(0.007, 0.006, 0.003), { pos: [0, 0.017, -0.0045], shade: [0.45, 0.42, 0.33] })); // pack
  }
  return mergeGeometries(parts);
}

export function archerGeometry(style) {
  const parts = soldierBody(style === 'ancient' ? 'ancient' : style);
  const bow = new THREE.TorusGeometry(0.009, 0.0006, 3, 10, Math.PI);
  parts.push(part(bow, { pos: [0.0055, 0.019, 0.003], rot: [0, Math.PI / 2, Math.PI / 2], shade: WOOD }));
  parts.push(part(cyl(0.0018, 0.0018, 0.01, 5), { pos: [-0.003, 0.02, -0.004], rot: [0.3, 0, 0], shade: DARK })); // quiver
  return mergeGeometries(parts);
}

export function cavalryGeometry(style) {
  const horse = 0.38; // horse shade before side tint
  const parts = [
    part(box(0.009, 0.009, 0.022), { pos: [0, 0.018, 0], shade: horse }),
    part(box(0.006, 0.011, 0.006), { pos: [0, 0.026, 0.012], rot: [-0.5, 0, 0], shade: horse }),
    part(box(0.0055, 0.005, 0.009), { pos: [0, 0.03, 0.018], shade: horse }),
    part(box(0.0025, 0.014, 0.0025), { pos: [-0.003, 0.007, 0.008], shade: horse }),
    part(box(0.0025, 0.014, 0.0025), { pos: [0.003, 0.007, 0.008], shade: horse }),
    part(box(0.0025, 0.014, 0.0025), { pos: [-0.003, 0.007, -0.008], shade: horse }),
    part(box(0.0025, 0.014, 0.0025), { pos: [0.003, 0.007, -0.008], shade: horse }),
    part(box(0.003, 0.003, 0.009), { pos: [0, 0.02, -0.014], rot: [0.7, 0, 0], shade: DARK }), // tail
    // Rider
    part(cyl(0.0038, 0.005, 0.012, 6), { pos: [0, 0.029, -0.001] }),
    part(sph(0.003), { pos: [0, 0.0385, -0.001], shade: SKIN }),
    part(box(0.012, 0.004, 0.012), { pos: [0, 0.0225, -0.001], shade: 0.9 }), // saddle cloth
  ];
  if (style === 'ancient') {
    parts.push(part(cyl(0.0026, 0.0034, 0.003, 6), { pos: [0, 0.041, -0.001], shade: METAL }));
    parts.push(part(cyl(0.0005, 0.0005, 0.05, 4), { pos: [0.005, 0.034, 0.012], rot: [1.25, 0, 0], shade: WOOD }));
  } else if (style === 'pike' || style === 'musket') {
    parts.push(part(cyl(0.0032, 0.0032, 0.0045, 6), { pos: [0, 0.042, -0.001], shade: style === 'musket' ? METAL : DARK }));
    parts.push(part(box(0.0007, 0.014, 0.0012), { pos: [0.0055, 0.035, 0.003], rot: [0.5, 0, 0], shade: METAL })); // sabre
  } else {
    parts.push(part(cyl(0.0022, 0.004, 0.002, 8), { pos: [0, 0.041, -0.001], shade: [0.4, 0.42, 0.36] }));
  }
  return mergeGeometries(parts);
}

export function gunGeometry(year) {
  const parts = [];
  if (year < 1870) {
    const big = year < 1500; // medieval bombard
    parts.push(part(cyl(big ? 0.0055 : 0.0032, big ? 0.0065 : 0.0042, big ? 0.03 : 0.024, 8), { pos: [0, 0.009, 0.004], rot: [Math.PI / 2 - 0.1, 0, 0], shade: big ? [0.5, 0.42, 0.3] : [0.3, 0.3, 0.3] }));
    if (!big) {
      parts.push(part(box(0.008, 0.004, 0.022), { pos: [0, 0.006, -0.004], shade: WOOD }));
      parts.push(part(cyl(0.0065, 0.0065, 0.0015, 10), { pos: [-0.0055, 0.0065, 0.001], rot: [0, 0, Math.PI / 2], shade: WOOD }));
      parts.push(part(cyl(0.0065, 0.0065, 0.0015, 10), { pos: [0.0055, 0.0065, 0.001], rot: [0, 0, Math.PI / 2], shade: WOOD }));
    } else {
      parts.push(part(box(0.016, 0.004, 0.034), { pos: [0, 0.002, 0], shade: WOOD }));
    }
  } else {
    parts.push(part(cyl(0.0018, 0.0022, 0.03, 8), { pos: [0, 0.011, 0.009], rot: [Math.PI / 2 - 0.25, 0, 0], shade: [0.3, 0.32, 0.28] }));
    parts.push(part(box(0.013, 0.01, 0.0012), { pos: [0, 0.011, 0.003], shade: 0.8 })); // shield
    parts.push(part(cyl(0.006, 0.006, 0.0015, 10), { pos: [-0.006, 0.006, 0], rot: [0, 0, Math.PI / 2], shade: DARK }));
    parts.push(part(cyl(0.006, 0.006, 0.0015, 10), { pos: [0.006, 0.006, 0], rot: [0, 0, Math.PI / 2], shade: DARK }));
    parts.push(part(box(0.003, 0.003, 0.022), { pos: [-0.003, 0.003, -0.012], rot: [-0.1, 0.15, 0], shade: DARK }));
    parts.push(part(box(0.003, 0.003, 0.022), { pos: [0.003, 0.003, -0.012], rot: [-0.1, -0.15, 0], shade: DARK }));
  }
  return mergeGeometries(parts);
}

export function tankGeometry(year) {
  const parts = [];
  if (year < 1920) {
    // Rhomboid WWI tank: hull with tracks running round it and side sponsons.
    const shape = new THREE.Shape();
    shape.moveTo(-0.024, 0); shape.lineTo(0.016, 0); shape.lineTo(0.028, 0.012); shape.lineTo(0.02, 0.02); shape.lineTo(-0.02, 0.02); shape.lineTo(-0.028, 0.008); shape.closePath();
    const ex = new THREE.ExtrudeGeometry(shape, { depth: 0.006, bevelEnabled: false });
    parts.push(part(ex, { pos: [-0.009, 0, 0], rot: [0, -Math.PI / 2, 0], shade: 0.95 }));
    parts.push(part(ex.clone(), { pos: [0.015, 0, 0], rot: [0, -Math.PI / 2, 0], shade: 0.95 }));
    parts.push(part(box(0.018, 0.012, 0.03), { pos: [0, 0.01, 0], shade: 0.8 }));
    parts.push(part(box(0.022, 0.006, 0.01), { pos: [0, 0.01, 0], shade: 0.7 })); // sponsons
  } else {
    parts.push(part(box(0.02, 0.008, 0.032), { pos: [0, 0.007, 0], shade: 0.95 }));
    parts.push(part(box(0.005, 0.007, 0.034), { pos: [-0.0115, 0.0045, 0], shade: DARK }));
    parts.push(part(box(0.005, 0.007, 0.034), { pos: [0.0115, 0.0045, 0], shade: DARK }));
    parts.push(part(cyl(0.0075, 0.0085, 0.0065, 8), { pos: [0, 0.0145, -0.002], shade: 0.9 }));
    parts.push(part(cyl(0.0011, 0.0011, 0.026, 6), { pos: [0, 0.015, 0.014], rot: [Math.PI / 2, 0, 0], shade: 0.7 }));
  }
  return mergeGeometries(parts);
}

export function shipGeometry(year) {
  const parts = [];
  const hullShape = (len, beam) => {
    const s = new THREE.Shape();
    s.moveTo(0, len / 2); s.quadraticCurveTo(beam / 2, len * 0.25, beam / 2, -len * 0.3); s.lineTo(beam * 0.35, -len / 2);
    s.lineTo(-beam * 0.35, -len / 2); s.lineTo(-beam / 2, -len * 0.3); s.quadraticCurveTo(-beam / 2, len * 0.25, 0, len / 2);
    return s;
  };
  if (year < 1600) {
    // Galley: long low hull, one lateen sail, banks of oars.
    const hull = new THREE.ExtrudeGeometry(hullShape(0.11, 0.022), { depth: 0.007, bevelEnabled: false });
    parts.push(part(hull, { rot: [-Math.PI / 2, 0, 0], pos: [0, -0.002, 0], shade: WOOD }));
    parts.push(part(box(0.018, 0.0015, 0.085), { pos: [0, 0.0055, 0], shade: 0.9 }));
    parts.push(part(cyl(0.0008, 0.0008, 0.05, 4), { pos: [0, 0.03, 0.012], shade: WOOD }));
    const sail = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0.05, 0.03), new THREE.Vector3(0, 0.008, -0.025), new THREE.Vector3(0, 0.012, 0.035)]);
    sail.computeVertexNormals();
    parts.push(part(sail, { pos: [0.001, 0.004, 0], shade: 1 }));
    parts.push(part(sail.clone(), { pos: [-0.001, 0.004, 0], rot: [0, Math.PI, 0], scale: [1, 1, -1], shade: 1 }));
    for (let i = 0; i < 12; i++) {
      const z = -0.035 + i * 0.0065;
      parts.push(part(box(0.03, 0.0006, 0.0009), { pos: [-0.022, 0.003, z], rot: [0, 0, 0.25], shade: WOOD }));
      parts.push(part(box(0.03, 0.0006, 0.0009), { pos: [0.022, 0.003, z], rot: [0, 0, -0.25], shade: WOOD }));
    }
  } else if (year < 1870) {
    // Ship of the line: deep hull with gun-deck stripes and three masts of square sails.
    const hull = new THREE.ExtrudeGeometry(hullShape(0.085, 0.026), { depth: 0.014, bevelEnabled: false });
    parts.push(part(hull, { rot: [-Math.PI / 2, 0, 0], pos: [0, -0.004, 0], shade: [0.2, 0.17, 0.13] }));
    parts.push(part(box(0.0262, 0.0022, 0.06), { pos: [0, 0.004, -0.004], shade: [0.85, 0.75, 0.4] }));
    parts.push(part(box(0.0262, 0.0022, 0.06), { pos: [0, 0.0085, -0.004], shade: [0.85, 0.75, 0.4] }));
    for (const [z, h] of [[0.024, 0.06], [0, 0.072], [-0.024, 0.055]]) {
      parts.push(part(cyl(0.0009, 0.0011, h, 4), { pos: [0, 0.01 + h / 2, z], shade: WOOD }));
      for (let k = 0; k < 3; k++) {
        const w = 0.03 - k * 0.006;
        parts.push(part(new THREE.PlaneGeometry(w, h * 0.22, 1, 1), { pos: [0, 0.022 + k * h * 0.27, z + 0.002], shade: [0.95, 0.93, 0.85] }));
        parts.push(part(new THREE.PlaneGeometry(w, h * 0.22, 1, 1), { pos: [0, 0.022 + k * h * 0.27, z + 0.0019], rot: [0, Math.PI, 0], shade: [0.95, 0.93, 0.85] }));
      }
    }
    parts.push(part(box(0.006, 0.0006, 0.002), { pos: [0, 0.088, 0], shade: 1 })); // pennant
  } else {
    const hull = new THREE.ExtrudeGeometry(hullShape(0.12, 0.022), { depth: 0.009, bevelEnabled: false });
    parts.push(part(hull, { rot: [-Math.PI / 2, 0, 0], pos: [0, -0.003, 0], shade: [0.42, 0.44, 0.46] }));
    parts.push(part(box(0.012, 0.01, 0.03), { pos: [0, 0.011, 0.005], shade: 0.75 }));
    parts.push(part(cyl(0.0035, 0.004, 0.016, 8), { pos: [0, 0.02, -0.008], shade: DARK }));
    for (const z of [0.035, -0.03]) {
      parts.push(part(cyl(0.006, 0.006, 0.004, 8), { pos: [0, 0.0085, z], shade: 0.7 }));
      parts.push(part(cyl(0.0008, 0.0008, 0.018, 4), { pos: [0, 0.0095, z + 0.009 * Math.sign(z)], rot: [Math.PI / 2, 0, 0], shade: DARK }));
    }
  }
  return mergeGeometries(parts);
}

export function fortGeometry(year) {
  const stone = [0.75, 0.72, 0.66];
  const parts = [];
  if (year < 1500) {
    for (const [x, z] of [[-0.035, -0.035], [0.035, -0.035], [-0.035, 0.035], [0.035, 0.035]]) {
      parts.push(part(cyl(0.009, 0.01, 0.05, 8), { pos: [x, 0.025, z], shade: stone }));
      parts.push(part(new THREE.ConeGeometry(0.011, 0.016, 8), { pos: [x, 0.058, z], shade: 1 }));
    }
    for (const [x, z, ry] of [[0, -0.035, 0], [0, 0.035, 0], [-0.035, 0, Math.PI / 2], [0.035, 0, Math.PI / 2]]) {
      parts.push(part(box(0.07, 0.034, 0.006), { pos: [x, 0.017, z], rot: [0, ry, 0], shade: stone }));
    }
    parts.push(part(box(0.03, 0.06, 0.03), { pos: [0, 0.03, 0], shade: stone }));
  } else {
    // Bastioned earthwork / redoubt.
    const s = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2, r = i % 2 ? 0.032 : 0.05;
      if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r); else s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    s.closePath();
    parts.push(part(new THREE.ExtrudeGeometry(s, { depth: 0.014, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 1 }), { rot: [-Math.PI / 2, 0, 0], shade: year < 1870 ? [0.6, 0.55, 0.42] : [0.45, 0.42, 0.35] }));
    parts.push(part(box(0.02, 0.012, 0.02), { pos: [0, 0.02, 0], shade: 1 }));
  }
  return mergeGeometries(parts);
}

/** Tree: conifer or broadleaf; canopy green, trunk brown (no side tint: instance colour per tree). */
export function treeGeometry(kind) {
  const parts = [part(cyl(0.0016, 0.0022, 0.014, 5), { pos: [0, 0.007, 0], shade: WOOD })];
  if (kind === 'conifer') {
    parts.push(part(new THREE.ConeGeometry(0.011, 0.024, 6), { pos: [0, 0.02, 0], shade: 1 }));
    parts.push(part(new THREE.ConeGeometry(0.008, 0.018, 6), { pos: [0, 0.031, 0], shade: 1 }));
  } else {
    parts.push(part(new THREE.IcosahedronGeometry(0.012, 0), { pos: [0, 0.023, 0], scale: [1, 0.85, 1], shade: 1 }));
    parts.push(part(new THREE.IcosahedronGeometry(0.008, 0), { pos: [0.006, 0.027, 0.003], shade: 0.9 }));
  }
  return mergeGeometries(parts);
}

export function houseGeometry() {
  const roof = new THREE.CylinderGeometry(0.0001, 0.011, 0.008, 4, 1);
  return mergeGeometries([
    part(box(0.014, 0.01, 0.012), { pos: [0, 0.005, 0], shade: [0.85, 0.8, 0.7] }),
    part(roof, { pos: [0, 0.014, 0], rot: [0, Math.PI / 4, 0], scale: [1.05, 1, 0.92], shade: [0.62, 0.3, 0.2] }),
  ]);
}


/**
 * What marks a garrison unit on the board: a standard on a tall staff in the side's colour (shade 1),
 * with ridge tents and pavilions round it for a camp or laager, or a low bastioned earthwork for a
 * redoubt that has no fort of its own on the board. Parts darker than 1 keep their own colour.
 */
export function garrisonGeometry(kind) {
  const EARTH = [0.36, 0.3, 0.2], CANVAS = [0.86, 0.82, 0.72], top = kind === 'post' ? 0.1 : 0.07;
  const parts = [part(cyl(0.0007, 0.001, top, 6), { pos: [0, top / 2, 0], shade: WOOD }), part(new THREE.IcosahedronGeometry(0.0017, 1), { pos: [0, top + 0.001, 0], shade: [0.8, 0.62, 0.25] })];
  // The cloth, with a slack wave in it, both faces.
  const cloth = new THREE.BoxGeometry(0.034, 0.02, 0.0004, 12, 1, 1); const cp = cloth.attributes.position;
  for (let i = 0; i < cp.count; i++) { const t = cp.getX(i) / 0.034 + 0.5; cp.setZ(i, cp.getZ(i) + Math.sin(t * 7) * 0.0026 * t); cp.setY(i, cp.getY(i) - t * t * 0.003); }
  cloth.computeVertexNormals(); parts.push(part(cloth, { pos: [0.0175, top - 0.0125, 0] }));
  if (kind === 'camp') {
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4, r = 0.018 + 0.0125 * Math.sqrt(i) , pos = [Math.cos(a) * r, 0, Math.sin(a) * r];
      if (i % 4 === 0) { parts.push(part(cyl(0.0062, 0.0066, 0.006, 12), { pos: [pos[0], 0.003, pos[2]], shade: CANVAS }), part(new THREE.ConeGeometry(0.0076, 0.0075, 12), { pos: [pos[0], 0.0097, pos[2]], shade: CANVAS })); }
      else parts.push(part(cyl(0.0052, 0.0052, 0.0135, 3), { pos: [pos[0], 0.0026, pos[2]], rot: [0, a, Math.PI / 2], shade: CANVAS }));
    }
  } else if (kind === 'work') {
    const ring = (r) => Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2, q = i % 2 ? r * 0.68 : r; return new THREE.Vector2(Math.cos(a) * q, Math.sin(a) * q); });
    const s = new THREE.Shape(ring(0.05)); s.holes.push(new THREE.Path(ring(0.037)));
    parts.push(part(new THREE.ExtrudeGeometry(s, { depth: 0.005, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 1 }), { rot: [-Math.PI / 2, 0, 0], shade: EARTH }));
  }
  return mergeGeometries(parts);
}
