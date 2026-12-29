// The tactical replay as a living diorama: relief built from the replay's terrain features,
// trees, villages and forts, every unit drawn as a formation of miniature figures, and a small
// combat simulation (ballistic arrows, roundshot that ricochets, shells, musket volleys, melee)
// whose impacts are tested against the figures, so casualties come from the simulated physics.
// Unit positions per phase come only from the replay data; the fighting in between is illustrative.
import { breathe } from '../../utils/breathe.js';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { LabelLayout } from './labels.js';
import { Html, Line } from '@react-three/drei';
import * as THREE from 'three';
import { figuresReady, loadFiguresFor } from './figureParts.js';
import { isElephant, elephantReady, loadElephant, elephantMesh, riders, ELE_S } from './elephant.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import gsap from 'gsap';
import { COLORS } from '../../data/eras.js';
import { audio } from '../../audio/engine.js';
import { criesFor, shout, silence } from '../../audio/warcries.js';
import { ShipSet } from './shipSet.js';
import { fleetOf } from './fleets.js';
import { useStore } from '../../store/useStore.js';
import { recordedWeather, fieldOf } from '../../utils/weather.js';
import { R, bx, bz, makeHeightFn, paintBoard, scatterIn, areaOf, boardClimate, inArea, fleetRiver, waterMap, WATER, landWorks } from './board.js';
import { setTerrainBoard } from '../Terrain.jsx';
import { NOT_TOWN } from './boardTown.js';
import { boardWaterMaterial, navalSeaMaterial } from './water.js';
import { bridgesOf, bridgeGeometry, deckAt } from './bridges.js';
import { CraftSet, PLANES, planeFor, boatFor, dropPhase, transportFor } from './craft.js';
import { beginDrop, flyOver, falling, spill } from './lift.js';
import { fly } from './flight.js';
import { boatsFor, sailBoats, aboard } from './landing.js';
import { stationer, iceOn } from './stations.js';
import {
  eraStyle, infantryGeometry, archerGeometry, cavalryGeometry,
  fortGeometry,
  garrisonGeometry,
} from './figures.js';
import { machineMaterialParams } from './machines.js';
import { Melee, MAN } from './melee.js';
import { batteryOf, detachment, gunModel, GUN_S } from './guns.js';
import { tankModel, tanksOf } from './tanks.js';
import { ParticlePool } from './particles.js';
import { nationOf, kitFor, contingentOf, armsOf } from './kits.js';
import { figureSpec, figureTraits, SoldierSet, figureLevels, LOAD, FIG_SCALE, skinFor, northFor, motleyFor, STYLE } from './soldiers.js';
import { townPlan } from './boardTown.js';
import { solidGround } from './solidGround.js';
import { boardLandmark, fortFor, landmarkMaterial } from '../landmarks/catalog.js';
import { fieldWorkGeometry, wallLines, garrisonWalls, ringPosts, nearestOnLine, boardMasonryMaterial, boardStoneFor } from './siege.js';
import { wallPlan, buildWalls } from './boardWalls.js';
import { boardDetailMaterial, applyBoardDetail, rippleNormalMap, boardGroundFx } from './boardDetail.js';
import { battleLight } from './battleLight.js';
import { BoardTrees, BoardHouses, BoardGrass, BoardSky } from './BoardScenery.jsx';
import { loadPbrSet } from '../../render/pbr.js';
import { gfxNumbers } from '../../render/gfx.js';

const noRaycast = () => null;
const SIDE_COLOR = { A: new THREE.Color(COLORS.sideA), B: new THREE.Color(COLORS.sideB) };
const S = 1.25; // miniature scale factor
// Bodies that take part in the crowd physics: mass (a horse and rider ≈ 3 men) and collision radius.
const MASS = { inf: 1, arch: 1, cav: 3, crew: 1, gun: 30, tank: 40, ele: 16 };
const RANK = { cav: 1, tank: 2, ele: 2 }, HALF = 0.0175; // half the length of a horse's back
const RADIUS = { inf: 0.0062 * S, arch: 0.0062 * S, cav: 0.0105 * S, crew: 0.0055 * S, gun: 0.0125 * S, tank: 0.036 * S, ele: 0.021 * S };
const PHYS = new Set(['inf', 'arch', 'cav', 'crew', 'gun', 'tank', 'ele']);
const K_SLOT = 70; // formation spring stiffness (1/s²)
const D_SLOT = 2 * Math.sqrt(K_SLOT) * 0.9; // just under critical damping
const G = 2.2; // gravity in board units per second squared
const tmpM = new THREE.Matrix4();
const tmpQ = new THREE.Quaternion();
const tmpE = new THREE.Euler();
const tmpV = new THREE.Vector3();
const tmpS = new THREE.Vector3();
const UPV = new THREE.Vector3(0, 1, 0);
const QI = new THREE.Quaternion();
const ZV = new THREE.Vector3(0, 0, 1);

/** Unit states after a phase (positions are cumulative). */
export function unitStates(replay, phase) {
  const st = {};
  for (const un of replay.units) st[un.id] = { at: un.at, broken: false, hidden: false };
  for (let p = 0; p <= phase && p < replay.phases.length; p++) {
    const ph = replay.phases[p];
    for (const [id, at] of Object.entries(ph.move || {})) if (st[id]) st[id] = { ...st[id], at };
    for (const id of ph.broken || []) if (st[id]) st[id] = { ...st[id], broken: true };
    for (const id of ph.hidden || []) if (st[id]) st[id] = { ...st[id], hidden: true };
  }
  for (const un of replay.units) if (un.from > phase || un.until <= phase) st[un.id] = { ...st[un.id], hidden: true }; // not yet come up
  return st;
}

// Words in a phase caption that record hand-to-hand contact. The captions are written from the
// sources, so a clash is only staged where the record has one.
const CONTACT_RX = /\b(charg|attack|assault|storm|clash|fight|fought|melee|hand-to-hand|close[sd]? (on|with)|engag|overr[ua]n|overwhelm|cut (down|through|to pieces)|crash|smash|slaughter|massacre|grappl|board(ed|ing)|(broke|break|breaks|burst|bursts) (into|through)|routed|falls? (on|upon)|fell (on|upon)|(drive|drives|drove) (off|back|in)|strikes?|struck|hurl|led .{0,40}against|leads .{0,40}against|trapped|pinned|destroyed|annihilat)/i;
const NO_CONTACT_RX = /\b(avoid(ing|s|ed)? (close )?(combat|battle|contact)|without (a )?(fight|battle|contact)|never (came|come) to blows|refus(e|es|ed) battle)/i;
const MODERN_CONTACT_RX = /\b(hand-to-hand|bayonet|close[- ]quarters?|close combat|street fighting|house[- ]to[- ]house|cold steel|sabres?|lances?)\b/i;
const DUEL = new Set(['inf', 'cav', 'arch', 'air', 'art']);
const MELEE_KINDS = new Set(['inf', 'cav', 'arch', 'air']);
// Ships come to blows (ramming, grappling, fighting across the decks) only where the record says so.
const BOARD_RX = /\b(board(ed|ing|s)?|rams?|rammed|ramming|grappl|crash(es|ed)? together|across the decks|lash(ed|es)? together|seiz(e|es|ed|ing) the [a-z ]*(flagship|galley|ship))/i;

/**
 * Pairs that come to blows in a phase: an explicit `melee: [[a, b], ...]` on the phase, or units
 * the phase moves to within reach of an enemy when its caption records a fight. Horse archers
 * only close when a phase names them explicitly.
 */
export function contactPairs(replay, phase, st, year = 1000) {
  const ph = replay.phases[phase];
  if (!ph || phase === 0) return [];
  if (ph.melee) return ph.melee.filter(([a, b]) => st[a] && st[b]);
  const cap = `${ph.title || ''} ${ph.caption || ''}`;
  if (ph.noMelee || !CONTACT_RX.test(cap) || NO_CONTACT_RX.test(cap)) return [];
  // Firearms era: lines rarely met; only where the record speaks of close-quarter fighting.
  if (year >= 1860 && !MODERN_CONTACT_RX.test(cap)) return [];
  const byId = Object.fromEntries(replay.units.map((u) => [u.id, u]));
  const boarding = BOARD_RX.test(cap);
  const can = (x) => (MELEE_KINDS.has(x.kind) && !planeFor(x, { year })) || (boarding && x.kind === 'ship');
  const pairs = [];
  for (const id of Object.keys(ph.move || {})) {
    const a = byId[id];
    if (!a || !can(a) || st[id].hidden || (a.kind === 'cav' && /archer/i.test(a.label || ''))) continue;
    let best = null, bd = 0.45;
    for (const b of replay.units) {
      if (b.side === a.side || !can(b) || (a.kind === 'ship') !== (b.kind === 'ship') || st[b.id].hidden) continue;
      const d = Math.hypot(st[b.id].at[0] - st[id].at[0], st[b.id].at[1] - st[id].at[1]);
      if (d < bd) { bd = d; best = b.id; }
    }
    if (best) pairs.push([id, best]);
  }
  return pairs;
}

const KIND_NAME = { inf: 'Infantry', arch: 'Archers', cav: 'Cavalry', art: 'Artillery', ship: 'Warships', armor: 'Armour', air: 'Airborne / light infantry', fort: 'Garrison & fortifications' };
const NOT_A_PERSON = /(berg|hill|ridge|wood|river|landing|regts?\b|regiments?|bridge|ford|’s|'s|landsknecht|guard|corps|division|army|fleet|cavalry|infantry|archers)/i;
const NOT_A_NAME = /^(north|south|east|west|left|right|centre|center|rear|front|reserve|flank(ing)?|arriving|returning|main|camp|van(guard)?|baggage|river side|first|second|third|1st|2nd|3rd|chained|wing|dismounted|mounted|holy lance|from .*|at .*|by .*|towards .*|later|heavy|light|elite|guard)$/i;

/**
 * The unit's commander, only where the record names one: a recorded commander of that side whose
 * name appears in the unit's label, or a personal name the label gives in brackets or before the
 * army word. Returns null when no leader is recorded for the unit.
 */
export function unitLeader(label = '', battle, side) {
  const list = battle?.commanders?.[side === 'A' ? 'sideA' : 'sideB'] || [];
  const low = label.toLowerCase();
  for (const c of list) {
    const toks = c.split(/[\s,()]+/).filter((t) => t.length >= 3 && /^[A-ZÀ-Þ]/.test(t) && !/^(the|von|van|der|den|de|del|of|ibn|bin|and|sir|lord|king|duke|earl|count|prince|emperor|general|admiral|marshal|vice-admiral|pasha|bey|khan|tsar|i|ii|iii|iv|v|vi|vii|viii|ix|x)$/i.test(t));
    if (toks.some((t) => new RegExp(`(^|[^a-zà-ÿ])${t.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^a-zà-ÿ])`).test(low))) return c;
  }
  const par = label.match(/\(([^)]+)\)/);
  if (par && /[A-Z][a-zà-ÿ’']+/.test(par[1]) && !NOT_A_NAME.test(par[1].trim()) && !NOT_A_PERSON.test(par[1])) return par[1].trim();
  return null;
}

/** Figure type and formation for a unit kind. */
function formationFor(kind, year, ele) {
  if (ele) return { type: 'ele', cols: 5, rows: 1, dx: 0.074, dz: 0.09, jitter: 0.008 };
  const style = eraStyle(year);
  switch (kind) {
    case 'inf': return { type: 'inf', cols: 10, rows: style === 'modern' ? 2 : 3, dx: 0.017, dz: 0.017, jitter: style === 'modern' ? 0.008 : 0.002 };
    case 'air': return { type: 'inf', cols: 8, rows: 2, dx: 0.024, dz: 0.03, jitter: 0.012 };
    case 'arch': return { type: year < 1500 ? 'arch' : 'inf', cols: 10, rows: 2, dx: 0.016, dz: 0.02, jitter: 0.004 };
    case 'cav': return { type: 'cav', cols: 7, rows: 2, dx: 0.022, dz: 0.046, jitter: 0.003 };
    case 'art': return { type: 'gun', cols: 4, rows: 1, dx: 0.062, dz: 0.05, jitter: 0 };
    case 'armor': return { type: 'tank', cols: 3, rows: 2, dx: 0.066, dz: 0.114, jitter: 0.006 };
    case 'fort': return { type: 'fort', cols: 1, rows: 1, dx: 0, dz: 0, jitter: 0 };
    default: return { type: 'inf', cols: 8, rows: 2, dx: 0.017, dz: 0.017, jitter: 0.003 };
  }
}

/** Arrow (shaft, head, fletching) or, after 1880, a tracer streak. Length ≈ 1.9 board cm. */
function arrowGeometry(year) {
  if (year > 1880) return new THREE.BoxGeometry(0.0009, 0.0009, 0.02);
  const col = (g, c) => { const n = g.attributes.position.count; g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => c[i % 3]), 3)); return g.toNonIndexed(); };
  const shaft = col(new THREE.BoxGeometry(0.0011, 0.0011, 0.024), [0.42, 0.31, 0.18]);
  const head = col(new THREE.ConeGeometry(0.0016, 0.004, 4).rotateX(Math.PI / 2).translate(0, 0, 0.014), [0.25, 0.25, 0.27]);
  const fl1 = col(new THREE.BoxGeometry(0.0035, 0.0002, 0.005).translate(0, 0, -0.01), [0.85, 0.82, 0.75]);
  const fl2 = col(new THREE.BoxGeometry(0.0002, 0.0035, 0.005).translate(0, 0, -0.01), [0.85, 0.82, 0.75]);
  return mergeGeometries([shaft, head, fl1, fl2]);
}

function seeded(seed0) {
  let seed = seed0 % 2147483647 || 1;
  return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
}

/** Build the per-unit simulation state. */
function buildSim(replay, battle, mobile, guns) {
  const year = battle.year;
  const rnd = seeded(battle.id.length * 977 + year);
  const units = replay.units.map((un) => {
    const fleet = un.kind === 'ship' ? fleetOf(battle, un, mobile) : null;
    const plane = planeFor(un, battle), tied = plane && PLANES[plane].tied;
    const f = fleet ? { type: 'ship', cols: fleet.ships.length, rows: 1, dx: 0.075, dz: 0.1, jitter: 0 } : plane && !tied ? { type: 'plane', cols: PLANES[plane].n, rows: 1, dx: 0.1, dz: 0.1, jitter: 0 } : formationFor(un.kind, year, isElephant(un) && elephantReady());
    const figs = [];
    const add = (type, ox, oz, more) => figs.push({
      type, ox, oz, jx: (rnd() - 0.5) * f.jitter, jz: (rnd() - 0.5) * f.jitter,
      sx: (rnd() - 0.5) * 2, sz: rnd(), yaw: (rnd() - 0.5) * 0.5, ph: rnd() * 6.28,
      alive: true, sink: 0, hp: type === 'ship' ? 6 : type === 'ele' ? 7 : type === 'tank' ? 2 : type === 'fort' ? 1e9 : 1,
      wx: 0, wy: 0, wz: 0,
      // Rigid-body state: px/pz position, vx/vz velocity (formation spring + collisions), rb = ragdoll.
      px: null, pz: null, vx: 0, vz: 0, rb: null,
      mass: MASS[type] || 1, rad: RADIUS[type] || 0.006, ...more,
    });
    if (f.type === 'gun') {
      // A battery: its pieces side by side, each with its own detachment round it.
      const park = guns[un.side], list = park.units[un.id], n = list.length > 1 ? list.length : park.models[list[0]].n, row = Array.from({ length: n }, (_, i) => list[i % list.length]), K = GUN_S * S;
      const at = [0]; for (let i = 1; i < n; i++) at.push(at[i - 1] + ((park.models[row[i - 1]].dx + park.models[row[i]].dx) / 2) * S);
      f.cols = n; const mid = at[n - 1] / 2;
      row.forEach((mi, i) => {
        const g = park.models[mi]; add('gun', at[i] - mid, 0, { g, gi: mi, shotT: -60 - rnd() * 9, dark: rnd() }); const piece = figs[figs.length - 1];
        for (const [x, z, turn, role] of detachment(g)) add('crew', at[i] - mid - x * K, z * K, { piece, turn, role });
      });
    } else for (let r = 0; r < f.rows; r++) for (let c = 0; c < f.cols; c++) {
      add(f.type, (c - (f.cols - 1) / 2) * f.dx * S, -(r * f.dz) * S);
      if (f.type === 'ele') { const mount = figs[figs.length - 1]; for (const m of riders()) add(m.type, mount.ox, mount.oz, { mount, seat: m.at, turn: m.turn, role: m.role }); }
    }
    if (tied) add('plane', 0, 0); // the balloon over its ground party
    return {
      un, side: un.side, kind: plane ? 'plane' : un.kind, f, figs, fleet, plane,
      x: un.at[0], y: un.at[1], px: un.at[0], py: un.at[1],
      broken: 0, hidden: 0, facing: fleet?.head ?? (un.side === 'A' ? 0 : Math.PI), cool: rnd() * 2, meleeT: 0,
      deadCap: 0.5, label: null,
      // Mounted archers (Seljuk, Mongol, Cuman, Hun...) shoot from the saddle instead of closing.
      horseArch: un.kind === 'cav' && /archer/i.test(un.label || ''),
      ele: f.type === 'ele', // the archers in the towers shoot; the beast itself treads and throws
    };
  });
  // Initial facing: towards the enemy centroid.
  for (const u of units) {
    const en = units.filter((o) => o.side !== u.side);
    if (!en.length) continue;
    const cx = en.reduce((s, o) => s + o.x, 0) / en.length, cy = en.reduce((s, o) => s + o.y, 0) / en.length;
    u.facing = Math.atan2(cx - u.x, cy - u.y);
  }
  // Sieges: defenders posted at a wall man the wall-walk (see the figure placement in the frame loop).
  const held = garrisonWalls(replay, units);
  for (const u of units) {
    const w = held.get(u.un.id);
    if (!w) continue;
    u.wall = w;
    const n = nearestOnLine(w, u.x, u.y);
    u.wallSide = Math.sign(n.tx * (u.y - n.py) - n.ty * (u.x - n.px)) || 1;
  }
  for (const u of units) for (const f of u.figs) f.u = u;
  return { units, year, style: eraStyle(year), projectiles: [], audioT: {}, hot: [], melee: new Melee() };
}

function useDisposable(factory, deps) {
  const v = useMemo(factory, deps); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { if (v && v.dispose) v.dispose(); }, [v]);
  return v;
}

function BoardGround({ replay, battle, heightFn, isMobile }) {
  const naval = battle.type === 'naval';
  const tex = useDisposable(() => paintBoard(replay, battle, isMobile ? 768 : 1024), [replay, battle, isMobile]);
  const geo = useDisposable(() => {
    const seg = naval ? (isMobile ? 110 : 170) : isMobile ? 150 : 260; // fine enough for river banks
    const g = new THREE.PlaneGeometry(R * 2, R * 2, seg, seg);
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, heightFn(p.getX(i) / R, -p.getZ(i) / R));
    g.computeVertexNormals();
    return g;
  }, [heightFn, isMobile]);
  // The board's cut edge, from the ground (or river bed) down to the plinth.
  const skirt = useDisposable(() => {
    const p = [], n = 220, at = (s, t) => (s === 0 ? [t, 1] : s === 1 ? [1, -t] : s === 2 ? [-t, -1] : [-1, t]);
    for (let s = 0; s < 4; s++) for (let i = 0; i < n; i++) { const [a, b] = [at(s, (i / n) * 2 - 1), at(s, ((i + 1) / n) * 2 - 1)], A = [bx(a[0]), heightFn(...a), bz(a[1])], B = [bx(b[0]), heightFn(...b), bz(b[1])], a0 = [A[0], -0.02, A[2]], b0 = [B[0], -0.02, B[2]]; p.push(...A, ...B, ...a0, ...B, ...b0, ...a0); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g;
  }, [heightFn]);
  const frozen = iceOn(replay, battle); // no ice where fleets sailed
  // Ground material with the photo-scanned aerial detail (texture quality picks the scan size).
  const gfx = useStore((s) => s.gfx);
  const texSize = gfxNumbers(gfx).textureSize;
  const groundMat = useDisposable(() => new THREE.MeshStandardMaterial({ roughness: 0.93, metalness: 0 }), []);
  const detail = useMemo(() => boardDetailMaterial(groundMat), [groundMat]);
  if (import.meta.env.DEV) window.__boardDetail = detail;
  useEffect(() => { groundMat.map = tex; groundMat.needsUpdate = true; }, [groundMat, tex]);
  useEffect(() => {
    let live = true;
    if (naval) { detail.uAOn.value = 0; return undefined; }
    loadPbrSet('aerial', Math.min(texSize, isMobile ? 1024 : 2048), 8).then((set) => {
      if (live) { applyBoardDetail(detail, set, replay.scaleKm || 4, R * 2); const w = recordedWeather(battle); const k = boardClimate(battle); boardGroundFx(detail, battle, { arid: k.steppe ? 0.5 : k.arid, wet: w.wet, snow: w.snow }); }
    }).catch(() => {});
    return () => { live = false; };
  }, [detail, naval, texSize, isMobile, replay.scaleKm, battle]);
  const qn = gfxNumbers(gfx);
  const ripples = useMemo(() => { const t = rippleNormalMap().clone(); t.repeat.set(9, 9); return t; }, []);
  useEffect(() => () => ripples.dispose(), [ripples]);
  const inland = useMemo(() => {
    if (naval || !replay.features.some((f) => f.type === 'water' || (f.type === 'river' && !f.dry))) return null;
    const map = waterMap(replay, heightFn, isMobile ? 320 : 448), m = boardWaterMaterial(battle, map, rippleNormalMap(), { frozen });
    return { m, map, dispose() { m.dispose(); map.dispose(); } };
  }, [naval, replay, battle, heightFn, isMobile, frozen]);
  useEffect(() => () => inland?.dispose(), [inland]);
  const seaMat = useMemo(() => (naval ? navalSeaMaterial(battle) : null), [naval, battle]);
  useEffect(() => () => seaMat?.dispose(), [seaMat]);
  useFrame(({ clock }) => {
    if (inland) {
      const u = inland.m.userData.u, wq = qn.water, rq = qn.reflections;
      if (wq >= 1) u.uWT.value = clock.elapsedTime;
      u.uWAmp.value = [0.12, 0.2, 0.26, 0.3][Math.max(0, wq)]; u.uWGloss.value = [0.55, 0.8, 1, 1, 1][rq + 1];
      inland.m.roughness = [0.5, 0.34, 0.26, 0.2, 0.17][rq + 1];
    }
    if (!seaMat) return;
    const wq = qn.water, u = seaMat.userData.u; if (wq >= 1) u.uWT.value = clock.elapsedTime; u.uWQ.value = wq;
    seaMat.roughness = 0.1 + [0.5, 0.3, 0.2, 0.15, 0.13][qn.reflections + 1];
  });
  return (
    <group>
      <mesh geometry={geo} material={groundMat} receiveShadow raycast={noRaycast} />
      {naval ? <mesh rotation-x={-Math.PI / 2} position-y={-0.002 * R} material={seaMat} raycast={noRaycast} receiveShadow>
        <planeGeometry args={[R * 2, R * 2]} />
      </mesh> : inland && <mesh rotation-x={-Math.PI / 2} position-y={WATER * R} material={inland.m} raycast={noRaycast} receiveShadow>
        <planeGeometry args={[R * 2, R * 2]} />
      </mesh>}
      <mesh geometry={skirt} raycast={noRaycast}><meshStandardMaterial color={naval ? '#0f2b3d' : '#3a2c1d'} roughness={0.95} side={THREE.DoubleSide} /></mesh>
      {/* Plinth with a cut-away soil edge and gilt rim */}
      <mesh position-y={-0.0575} raycast={noRaycast}>
        <boxGeometry args={[R * 2, 0.075, R * 2]} />
        <meshStandardMaterial color={naval ? '#0f2b3d' : '#3a2c1d'} roughness={0.95} />
      </mesh>
      <mesh position-y={-0.1} raycast={noRaycast}>
        <boxGeometry args={[R * 2.12, 0.03, R * 2.12]} />
        <meshStandardMaterial color="#17110b" roughness={0.6} metalness={0.2} />
      </mesh>
      <lineSegments position-y={-0.084} rotation-x={-Math.PI / 2} raycast={noRaycast}>
        <edgesGeometry args={[new THREE.PlaneGeometry(R * 2.12, R * 2.12)]} />
        <lineBasicMaterial color="#D4AF37" />
      </lineSegments>
    </group>
  );
}

// Garrison markers: only the cloth (shade 1) takes the side's colour.
const clothOnly = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <color_vertex>', 'vColor = color;\n#ifdef USE_INSTANCING_COLOR\nif (color.r > 0.99) vColor = instanceColor.rgb;\n#endif'); };
const clothKey = () => 'garrison';

// Landmark buildings stand at this angle on the board, a little off the grid.
const LM_YAW = 1.15;

/** Is this house standing in a landmark? items: [{ f, geo }]. */
function inLandmark(items, h, m = 0.014) {
  const c = Math.cos(LM_YAW), n = Math.sin(LM_YAW);
  return items.some(({ f, geo }) => {
    const dx = (bx(h[0]) - bx(f.at[0])) / S, dz = (bz(h[1]) - bz(f.at[1])) / S, x = dx * c - dz * n, z = dx * n + dz * c, b = geo.boundingBox;
    return x > b.min.x - m && x < b.max.x + m && z > b.min.z - m && z < b.max.z + m;
  });
}

/** How the garrisons of this battle are marked: a camp, a redoubt, or a standard over a town or fort. */
function garrisonKind(replay) {
  const g = replay.units.filter((u) => u.kind === 'fort');
  if (g.some((u) => /camp|laager|wagon|baggage|guard/i.test(u.label))) return 'camp';
  if (g.some((u) => /redoubt garrisons|pillbox/i.test(u.label))) return 'work';
  return 'post';
}

function Scenery({ replay, battle, heightFn, isMobile }) {
  const plan = useMemo(() => townPlan(replay, battle), [replay, battle]);
  const landmarks = useMemo(() => replay.features.filter((f) => f.type === 'fort' || (f.type === 'town' && (!NOT_TOWN.test(f.label || '') || /pyramids/i.test(f.label))))
    .map((f) => ({ f, geo: boardLandmark(f.label, battle.year, battle.lat, battle.lon, f.type === 'fort') })).filter((l) => { if (l.geo && l.f.walled) { l.geo.scale(0.72, 0.72, 0.72); l.geo.computeBoundingBox(); } return l.geo; }), [replay, battle, plan]);
  useEffect(() => () => landmarks.forEach((l) => l.geo.dispose()), [landmarks]);
  plan.marks = landmarks; // they are solid too: see solidGround
  const houseBlocked = useMemo(() => (x, y) => inLandmark(landmarks, [x, y], 0.02), [landmarks]);
  const standing = useMemo(() => wallLines(replay), [replay]), city = useMemo(() => landWorks(replay, battle), [replay, battle]);
  const treeBlocked = useMemo(() => (x, y) => inLandmark(landmarks, [x, y], 0.028) || plan.built.some((c) => Math.hypot(x - c[0], y - c[1]) < c[2]) || standing.some((w) => nearestOnLine(w.points, x, y).d < 0.04) || (city && city.out(x, y) > -8 && city.out(x, y) < 38 && nearestOnLine(city.f.points, x, y).d < 0.14), [landmarks, plan, standing, city]);
  const wallsGeo = useDisposable(() => fieldWorkGeometry(replay, heightFn), [replay, heightFn]);
  const bridgesGeo = useDisposable(() => bridgeGeometry(bridgesOf(replay, battle, heightFn)), [replay, battle, heightFn]);
  const forts = useMemo(() => replay.features.filter((f) => f.type === 'fort' && !fortFor(f.label, battle.year)), [replay, battle.year]);

  const fortGeo = useDisposable(() => fortGeometry(battle.year), [battle.year]);
  // Photo-scanned masonry on walls, towers, forts and landmarks (texture quality picks the scan size).
  const texSize = useStore((st) => gfxNumbers(st.gfx).textureSize);
  const masonry = useDisposable(() => boardMasonryMaterial({ stone: boardStoneFor(replay, battle), textureSize: Math.min(2048, texSize) }), [replay, battle, texSize]);
  const landmarkMat = useDisposable(() => landmarkMaterial({ layer: boardStoneFor(replay, battle), textureSize: Math.min(2048, texSize) }), [replay, battle, texSize]);
  // The town walls, laid from the ground view's pieces and masonry.
  const wp = useMemo(() => wallPlan(replay, battle, heightFn, plan.rings), [replay, battle, heightFn, plan]);
  const wallMat = useDisposable(() => (wp ? landmarkMaterial({ set: 'theo', textureSize: Math.min(2048, texSize) }) : null), [wp, texSize]);
  const walls = useDisposable(() => wp && buildWalls(wp, wallMat, { sun: battleLight(battle).dir, mobile: isMobile }), [wp, wallMat, battle, isMobile]);
  useFrame(({ camera }) => walls?.update(camera));

  return (
    <group>
      <BoardSky battle={battle} isMobile={isMobile} />
      <BoardTrees replay={replay} battle={battle} heightFn={heightFn} isMobile={isMobile} blocked={treeBlocked} />
      <BoardHouses battle={battle} replay={replay} isMobile={isMobile} blocked={houseBlocked} />
      <BoardGrass replay={replay} battle={battle} heightFn={heightFn} isMobile={isMobile} />
      {wallsGeo && <mesh geometry={wallsGeo} material={masonry} castShadow receiveShadow raycast={noRaycast} />}
      {walls && <primitive object={walls.group} />}
      {bridgesGeo && <mesh geometry={bridgesGeo} material={masonry} castShadow receiveShadow raycast={noRaycast} />}
      {landmarks.map(({ f, geo }, i) => <mesh key={`lm${i}`} geometry={geo} material={landmarkMat} position={[bx(f.at[0]), heightFn(f.at[0], f.at[1]), bz(f.at[1])]} rotation-y={LM_YAW} scale={S} castShadow receiveShadow raycast={noRaycast} />)}
      {forts.map((f, i) => (
        <mesh key={i} geometry={fortGeo} material={masonry} position={[bx(f.at[0]), heightFn(f.at[0], f.at[1]), bz(f.at[1])]} scale={S * 1.1} castShadow receiveShadow raycast={noRaycast} />
      ))}
    </group>
  );
}

const wrapA = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
const PER_SIDE = new Set(['inf', 'arch', 'cav', 'crew', 'gun', 'tank', 'ele']); // each army has its own men and machines
// Foot and horse are drawn per side in that army's own kit; machines and forts are shared.
const WRECK_C = new THREE.Color('#1d1a18');
const KIT_TYPES = new Set(['inf', 'arch', 'cav', 'crew']);
const MESHES = ['infA', 'infB', 'archA', 'archB', 'cavA', 'cavB', 'crewA', 'crewB', ...['A', 'B'].flatMap((s) => [0, 1, 2].flatMap((i) => ['', 'm', 'r'].map((k) => `gun${s}${i}${k}`))), 'tankA0', 'tankA1', 'tankA2', 'tankA3', 'tankB0', 'tankB1', 'tankB2', 'tankB3', 'eleA', 'eleB', 'fort']; // up to four models of tank a side
const meshKey = (type, side) => (PER_SIDE.has(type) ? type + side : type);
const MACHINE = machineMaterialParams();
const G1 = new THREE.Matrix4(), G2 = new THREE.Matrix4(), GV = new THREE.Vector3(), GX = new THREE.Vector3(), GY = new THREE.Vector3(), GZ = new THREE.Vector3(), GN = new THREE.Vector3();
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const LOOSE = 0.5; // seconds from the pull to the stone leaving the sling
/** How far a gun is out of battery (0..1), t seconds after its shot. */
const recoil = (kind, t) => (t < 0 ? 0 : kind === 'slide' ? (t < 0.07 ? t / 0.07 : 1 - sm(0.12, 1.0, t)) : (1 - (1 - Math.min(1, t / 0.28)) ** 3) * (1 - sm(1.3, 3.6, t)));
/** The beam of a stone-thrower: up in half a second, a little rebound, then hauled down again. */
const armAngle = (g, t) => (t < 0 ? g.rest : t < LOOSE ? g.rest + (g.end - g.rest) * (t / LOOSE) ** 2 : t < 1.5 ? g.end + 0.22 * Math.sin((t - LOOSE) * 9) * Math.exp(-(t - LOOSE) * 3) : g.end + (g.rest - g.end) * sm(1.5, 4.4, t));
/** The gun models of a side, up to three, and each battery's pieces as places in that list. */
function gunPark(replay, battle, side, nation, sand) {
  const models = [], units = {};
  for (const u of replay.units) if (u.side === side && u.kind === 'art') {
    const { models: list, p } = batteryOf(battle, u.id, nation);
    units[u.id] = list.map((m) => { let i = models.findIndex((x) => x.model === m); if (i < 0 && models.length < 3) { models.push(gunModel(m, p, battle.year, sand)); i = models.length - 1; } return Math.max(0, i); });
  }
  return { models, units };
}
/** The tank models of a side, and each unit's machines as places in that list. */
function tankPark(replay, battle, side, nation) {
  const models = [], units = {};
  for (const u of replay.units) if (u.side === side && u.kind === 'armor') units[u.id] = tanksOf(battle, side, u.id, nation).map((m) => { if (!models.includes(m)) models.push(m); return Math.min(3, models.indexOf(m)); });
  return { models: models.slice(0, 4), units };
}
const WHITE_C = new THREE.Color(1, 1, 1);

/**
 * Gets the two sides ready: the plan of the battle, the guns, and the figures of every troop. This is up to several
 * seconds of work on a slow processor, so it is done piece by piece and the page stays alive in between; they take the
 * field when all is ready. gone(): the replay was closed meanwhile.
 */
async function muster({ replay, battle, isMobile }, gone) {
  const rest = breathe; await rest(); if (gone()) return null;
  const guns = (() => {
    const b = battle.belligerents || {}, sand = battle.lat < 33.5 || (battle.lat < 37.3 && battle.lon < 11.5);
    return { A: gunPark(replay, battle, 'A', armsOf(nationOf(b.sideA)), sand && battle.year >= 1900), B: gunPark(replay, battle, 'B', armsOf(nationOf(b.sideB)), sand && battle.year >= 1900) };
  })();
  const sim = buildSim(replay, battle, isMobile, guns); sim.cries = criesFor(battle); await rest(); if (gone()) return null;
  const geos = (() => {
    const b = battle.belligerents || {};
    const kits = ['A', 'B'].map((side, i) => {
      const names = side === 'A' ? b.sideA : b.sideB;
      return kitFor(nationOf(names), battle.year, i, (names || []).join(' ').toLowerCase(), nationOf(b.sideA) === nationOf(b.sideB), fieldOf(battle));
    });
    const out = {
      fort: garrisonGeometry(garrisonKind(replay)),
      arrow: arrowGeometry(battle.year), ball: new THREE.IcosahedronGeometry(0.0042, 2),
    };
    out.kits = kits;
    ['A', 'B'].forEach((side) => {
      const has = (k) => replay.units.some((u) => u.side === side && u.kind === k), nation = armsOf(nationOf(side === 'A' ? b.sideA : b.sideB));
      if (has('armor')) { const park = tankPark(replay, battle, side, nation), sand = battle.lat < 33.5 || (battle.lat < 37.3 && battle.lon < 11.5); (out.parks ||= {})[side] = park; park.models.forEach((m, i) => { out[`tank${side}${i}`] = tankModel(m, battle.year, nation, sand); }); }
      guns[side].models.forEach((g, i) => { out[`gun${side}${i}`] = g.base; out[`gun${side}${i}m`] = g.move; if (g.rope) out[`gun${side}${i}r`] = g.rope; });
    });
    return out;
  })(); await rest();
  const counts = (() => {
    const c = Object.fromEntries(MESHES.map((t) => [t, 0]));
    const own = { A: nationOf(battle.belligerents?.sideA), B: nationOf(battle.belligerents?.sideB) };
    for (const u of sim.units) for (const [i, f] of u.figs.entries()) { f.mesh = meshKey(f.type, u.side);
      // A contingent of another nation wears its own dress: a set of its own, e.g. 'infA:france'.
      if (f.type === 'inf' || f.type === 'cav' || f.type === 'arch') { if (u.guest === undefined) u.guest = contingentOf(u.un.label, own[u.side], battle.year, f.type); if (u.guest) { f.mesh += `:${u.guest}`; c[f.mesh] ??= 0; } }
      if (f.type === 'tank') { const l = geos.parks[u.side].units[u.un.id]; f.mesh += l[i % l.length]; } if (f.type === 'gun') { f.mesh += f.gi; c[f.mesh + 'm']++; if (f.g.rope) c[f.mesh + 'r']++; } if (f.mesh in c) c[f.mesh]++; }
    return c;
  })();
  // Foot and horse of each side: procedural, GPU-posed soldiers in the side's period kit, with
  // three levels of detail (see soldiers.js). Each man gets his own build, face, hair and wear.
  const sets = await (async () => {
    const b = battle.belligerents || {};
    const out = {};
    for (const [i, side] of ['A', 'B'].entries()) {
      const names = side === 'A' ? b.sideA : b.sideB;
      const nation = nationOf(names);
      const kit = geos.kits[i];
      for (const type of ['inf', 'arch', 'cav', 'crew']) {
        for (const key of Object.keys(counts)) {
          if (!counts[key] || (key !== type + side && !key.startsWith(`${type}${side}:`))) continue;
          const guest = key.split(':')[1] || null, who = guest || nation;
          const cav = sim.units.filter((u) => u.side === side && u.kind === 'cav' && (u.guest || null) === guest);
          const horseArcher = type === 'cav' && cav.length > 0 && cav.every((u) => u.horseArch);
          const field = fieldOf(battle), spec = figureSpec(guest ? kitFor(guest, battle.year, i, '', false, field) : kit, battle.year, type, who, { horseArcher, field });
          const figs = await figureLevels(spec, [0, 1, 2], () => !gone()); if (!figs) return out;
          out[key] = new SoldierSet(spec, counts[key], { figs, capHi: isMobile ? 40 : 100, capMid: isMobile ? 180 : 420, skin: skinFor(armsOf(who)), north: northFor(armsOf(who)), motley: motleyFor(battle.year) * 0.5 });
        }
      }
    }
    const rnd = seeded(battle.id.length * 131 + battle.year * 7);
    for (const u of sim.units) for (const f of u.figs) {
      const set = out[f.mesh];
      if (!set) continue;
      const colI = Math.round(f.ox / (u.f.dx * S || 1) + (u.f.cols - 1) / 2);
      f.tr = figureTraits(rnd, set.spec, { col: colI, cols: u.f.cols });
      if (f.type === 'crew') f.tr.mask = (f.tr.mask & ~192) | (f.role === 'ram' || (f.role === 'shell' && f.tr.seed < 0.6) ? 64 : f.role === 'aid' && f.tr.seed < 0.45 && battle.year < 1890 ? 128 : 0); // his tool: rammer or shell, handspike, or bare hands
    }
    return out;
  })();
  const dispose = () => { Object.values(geos).forEach((g) => g.dispose && g.dispose()); Object.values(sets).forEach((st) => st.dispose()); };
  if (gone()) { dispose(); return null; }
  return { guns, sim, geos, counts, sets, dispose };
}

function Forces(props) {
  const { replay, battle, isMobile } = props, [army, setArmy] = useState(null);
  useEffect(() => {
    let gone = false, mine = null;
    muster({ replay, battle, isMobile }, () => gone).then((a) => { mine = a; if (a && !gone) setArmy(a); }).catch((e) => console.warn('armies', e));
    return () => { gone = true; setArmy(null); mine?.dispose(); };
  }, [replay, battle, isMobile]);
  return army ? <Fielded key={battle.id} {...props} {...army} /> : null;
}

function Fielded({ replay, battle, phase, heightFn, isMobile, labels, guns, sim, geos, counts, sets }) {
  const { size } = useThree();
  useEffect(() => () => silence(), []);
  if (import.meta.env.DEV) window.__sim = sim;
  const naval = battle.type === 'naval';
  const waterY = (naval ? -0.002 : WATER) * R;
  const herds = useMemo(() => Object.fromEntries(['A', 'B'].filter((s) => counts['ele' + s]).map((s) => ['ele' + s, elephantMesh(counts['ele' + s], { level: isMobile ? 1 : 0, dye: (battle.id.length + (s === 'B')) % 4 })])), [counts, battle, isMobile]);
  useEffect(() => { Object.assign(meshRefs.current, herds); return () => Object.values(herds).forEach((m) => m.userData.dispose()); }, [herds]);
  // The fleets: each ship of its own class, livery and flag (shipyard.js, fleets.js), in its formation.
  const fine = useStore((st) => gfxNumbers(st.gfx).effects > 0) && !isMobile; // Low draws lighter hulls
  const ships = useMemo(() => {
    const list = [];
    for (const u of sim.units) if (u.fleet) u.figs.forEach((f, i) => list.push({ f, cls: u.fleet.ships[i], flag: u.fleet.flag, paint: u.fleet.paint, siphon: u.fleet.siphon }));
    if (!list.length) return null;
    const set = new ShipSet(list, { detail: fine });
    for (const u of sim.units) if (u.fleet) {
      const river = fleetRiver(replay, u.un)?.points || null, n = u.figs.length, K = S * u.fleet.scale * (river ? 0.72 : 1), step = u.figs.map((f) => (u.fleet.line ? f.ship.len * 1.24 : f.ship.span * 1.12 * u.fleet.gap) * K);
      let at = 0; const pos = step.map((w) => { at += w; return at - w / 2; });
      u.figs.forEach((f, i) => { const p = pos[i] - at / 2; f.ox = u.fleet.line ? 0 : p; f.oz = u.fleet.line ? -p : -Math.abs(i - (n - 1) / 2) * 0.012; f.K = K; f.hd = null; f.slotIn = i; f.river = river; });
    }
    return set;
  }, [sim, fine, replay]);
  useEffect(() => () => ships?.dispose(), [ships]);
  // Where the units stand clear of the water; aircraft, and boats for those whose place is at sea.
  const post = useMemo(() => stationer(replay, battle, heightFn), [replay, battle, heightFn]);
  const craft = useMemo(() => {
    const n = {}, set = new CraftSet(); let boats = 0, chutes = 0, german = false;
    for (const u of sim.units) {
      if (u.plane) n[u.plane] = (n[u.plane] || 0) + u.figs.filter((f) => f.type === 'plane').length;
      u.boats = replay.phases.some((p, i) => post.afloat(u.un, unitStates(replay, i)[u.un.id].at)) || (dropPhase(u.un, battle) < 0 && post.afloat(u.un, u.un.at) && !unitStates(replay, 0)[u.un.id].hidden) ? boatsFor(u, battle.year) : null; if (u.boats) boats += u.boats.list.length;
      u.dropIn = dropPhase(u.un, battle); u.dropped = false; u.lift = null; if (u.dropIn >= 0) { const t = transportFor(u.un, battle); n[t] = (n[t] || 0) + 3; chutes += u.figs.length; german ||= t === 'ju52'; }
      for (const f of u.figs) { f.abd = 0; f.drop = f.canopy = null; }
    }
    if (chutes) set.chutes(chutes, german);
    for (const [t, k] of Object.entries(n)) set.plane(t, k, battle.year); if (boats) set.boat(boatFor(battle.year), boats, battle.year);
    return set.objects.length ? set : null;
  }, [sim, replay, battle, post]);
  useEffect(() => () => craft?.dispose(), [craft]);
  const setsRef = useRef(sets);
  setsRef.current = sets;
  if (import.meta.env.DEV) window.__sets = sets;
  const meshRefs = useRef({});
  const arrowRef = useRef();
  const ballRef = useRef();
  const labelRefs = useRef({});
  const rootRef = useRef();
  // Hover a formation for its details: picked by screen distance to the unit's centre.
  const [hover, setHover] = useState(null);
  const hoverRef = useRef(null);
  const pointerIn = useRef(false);
  const [, setTick] = useState(0);
  useEffect(() => { if (!hover) return undefined; const iv = setInterval(() => setTick((t) => t + 1), 500); return () => clearInterval(iv); }, [hover]);
  if (import.meta.env.DEV) { window.__sim = sim; window.__droot = rootRef; }
  const director = useRef({ start: performance.now(), focus: new THREE.Vector3(), clock: 0, shot: 'wide', az: 0.6, n: 0, cut: false, blend: 1 });
  const { gl, camera, get } = useThree();
  try { if (localStorage.getItem('tow.debug')) window.__towBoard = { load: LOAD, sim, sets, ships, rootRef, camera, three: get, replay, town: townPlan(replay, battle), solid: () => solidRef.current?.map, heightFn: (x, y) => heightFn(x, y), waterY }; } catch { /* storage blocked */ }
  // Any touch of the view hands the camera back to the user.
  useEffect(() => {
    const el = gl.domElement;
    const inn = () => { pointerIn.current = true; }, out = () => { pointerIn.current = false; };
    el.addEventListener('pointermove', inn); el.addEventListener('pointerleave', out);
    const take = () => { if (useStore.getState().cinematic) useStore.getState().setCinematic(false); };
    el.addEventListener('pointerdown', take);
    el.addEventListener('wheel', take, { passive: true });
    return () => { el.removeEventListener('pointermove', inn); el.removeEventListener('pointerleave', out); el.removeEventListener('pointerdown', take); el.removeEventListener('wheel', take); };
  }, [gl]);
  // Graphics settings: effects (particle budget and density), physics (collision passes, falling
  // bodies), water effects (splashes).
  const gfxS = useStore((s) => s.gfx);
  const q = useMemo(() => gfxNumbers(gfxS), [gfxS]);
  const qRef = useRef(q); qRef.current = q;
  for (const s of Object.values(sets)) s.setPhysics(q.physics);
  const fxK = [0.35, 0.6, 1, 1.6][Math.max(0, q.effects)];
  const smoke = useDisposable(() => new ParticlePool(Math.round((isMobile ? 900 : 3000) * fxK), false), [isMobile, fxK]);
  const glow = useDisposable(() => new ParticlePool(Math.round((isMobile ? 300 : 700) * fxK), true), [isMobile, fxK]);
  smoke.material.uniforms.uLit.value.set(battleLight(battle).night ? '#5f6a80' : '#ffffff');
  smoke.wind = [0.016, 0.006];
  smoke.density = glow.density = [0.45, 0.7, 1, 1][Math.max(0, q.effects)];

  // Set instance colours once.
  useEffect(() => {
    const idx = Object.fromEntries(MESHES.map((t) => [t, 0]));
    for (const u of sim.units) for (const f of u.figs) {
      const m = meshRefs.current[f.mesh];
      if (!m) continue;
      f.index = idx[f.mesh]++;
      // Kit figures carry their real colours; machines take the side colour.
      m.setColorAt(f.index, PER_SIDE.has(f.type) ? WHITE_C : SIDE_COLOR[u.side]);
    }
    for (const t of MESHES) { const m = meshRefs.current[t]; if (m?.instanceColor) m.instanceColor.needsUpdate = true; }
  }, [sim]);

  // Phase changes: tween unit positions and states; going backwards revives everyone.
  const lastPhase = useRef(phase);
  useEffect(() => {
    const states = unitStates(replay, phase), before = phase > 0 ? unitStates(replay, phase - 1) : states;
    for (const un of replay.units) states[un.id] = { ...states[un.id], at: onBoard(un, post.settle(un, states[un.id].at, before[un.id].at)) };
    const back = phase < lastPhase.current, onward = phase === lastPhase.current + 1;
    lastPhase.current = phase;
    if (back) {
      for (const u of sim.units) for (const f of u.figs) { f.alive = true; f.foe = f.blow = null; f.sw0 = f.stagT = f.guardT = f.rearT = -99; f.charged = false; f.turnH = 0; f.sink = 0; f.burn = 0; f.hd = null; f.rb = null; f.px = null; f.vx = 0; f.vz = 0; f.abd = 0; f.shy = f.drop = f.canopy = null; f.hp = f.type === 'ship' ? 6 : f.type === 'tank' ? 2 : f.type === 'fort' ? 1e9 : 1; }
      for (const u of sim.units) { u.dropped = false; u.lift = null; }
      for (const u of sim.units) if (u.boats) { for (const b of u.boats.list) b.mode = null; u.boats.hx = null; }
      sim.hot.length = 0;
      for (const u of sim.units) for (const f of u.figs) if (f.type === 'gun') { f.wreck = f.left = null; f.shotT = -60 - Math.random() * 9; f.loose = null; } else if (f.type === 'tank' && meshRefs.current[f.mesh]) { const tm = meshRefs.current[f.mesh]; f.wreck = null; tm.setColorAt(f.index, WHITE_C); tm.instanceColor.needsUpdate = true; }
      sim.projectiles.length = 0;
      smoke.clear(); glow.clear();
    }
    sim.boarding = !!replay.phases[phase] && (BOARD_RX.test(`${replay.phases[phase].caption || ''}`) || !!replay.phases[phase].melee?.some(([a]) => replay.units.find((x) => x.id === a)?.kind === 'ship'));
    // Units that came to blows in this phase advance into contact (just inside melee reach).
    const contact = {};
    for (const [a, b] of contactPairs(replay, phase, states, sim.year)) {
      if (contact[a]) continue;
      const pa = states[a].at, pb = contact[b] || states[b].at;
      const dx = pa[0] - pb[0], dy = pa[1] - pb[1], d = Math.hypot(dx, dy) || 1;
      if (d <= 0.1) continue;
      // They close from the side they come from, or from the nearest side with dry ground.
      let at = null, w = 9; const from = Math.atan2(dy, dx);
      for (const t of [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.4, -1.4]) { const p = [pb[0] + Math.cos(from + t) * 0.09, pb[1] + Math.sin(from + t) * 0.09], s = post.share(p[0], p[1]) + Math.abs(t) * 0.04; if (s < w - 0.03) { w = s; at = p; } if (s < 0.06) break; }
      contact[a] = at;
    }
    const tweens = [], walls = wallLines(replay);
    for (const u of sim.units) {
      let s = contact[u.un.id] ? { ...states[u.un.id], at: contact[u.un.id] } : states[u.un.id];
      // Besiegers' batteries stand off from the wall they batter.
      if (u.kind === 'art' && !u.wall) for (const w of walls) { const [x, y] = s.at, n = nearestOnLine(w.points, x, y); if (n.d < 0.24 && n.d > 0.02) s = { ...s, at: [n.px + ((x - n.px) / n.d) * 0.24, n.py + ((y - n.py) / n.d) * 0.24] }; }
      // The scene opens with everyone in his place; the airborne come down on theirs.
      if (phase === 0 || (u.dropIn === phase && !u.dropped)) { u.x = s.at[0]; u.y = s.at[1]; if (phase === 0) u.hidden = s.hidden ? 1 : 0; }
      // A battle that opens with a landing: they come in from the sea.
      u.landing = phase === 0 && !!u.boats && u.dropIn < 0 && post.afloat(u.un, u.un.at) && !post.afloat(u.un, s.at);
      if (u.landing) { [u.x, u.y] = onBoard(u.un, u.un.at); u.boats.hx = null; for (const b of u.boats.list) b.mode = null; for (const f of u.figs) { f.px = f.pz = null; f.abd = 0; } }
      if (u.dropIn === phase && !u.dropped && craft) { u.dropped = true; const [fx, fy] = Math.hypot(u.un.at[0] - s.at[0], u.un.at[1] - s.at[1]) > 0.05 ? u.un.at : [s.at[0] * 2, s.at[1] * 2]; beginDrop(u, transportFor(u.un, battle), bx(s.at[0]), bz(s.at[1]), bx(fx), bz(fy)); }
      u.toSea = !!u.boats && post.afloat(u.un, s.at);
      const via = onward && replay.phases[phase]?.via?.[u.un.id]; // the way round a lake or bay
      if (via) tweens.push(gsap.to(u, { keyframes: { x: [u.x, ...via.map((p) => p[0]), s.at[0]], y: [u.y, ...via.map((p) => p[1]), s.at[1]], easeEach: 'none' }, duration: 5, ease: 'power1.inOut' }));
      else tweens.push(gsap.to(u, { x: s.at[0], y: s.at[1], duration: u.landing ? 5.2 : phase === 0 ? 0.01 : u.boats && post.afloat(u.un, before[u.un.id].at) ? 5.2 : 2.6, ease: 'power1.inOut' }));
      tweens.push(gsap.to(u, { broken: s.broken ? 1 : 0, duration: s.broken ? 2.2 : 0.6, delay: s.broken ? 0.4 : 0 }));
      tweens.push(gsap.to(u, { hidden: s.hidden ? 1 : 0, duration: phase === 0 ? 0.01 : 1.0 }));
      u.deadCap = s.broken ? 0.62 : 0.42;
    }
    return () => tweens.forEach((t) => t.kill());
  }, [phase, replay, sim, smoke, glow, post, craft, battle]);

  useEffect(() => { smoke.material.uniforms.uScale.value = size.height * 0.9; glow.material.uniforms.uScale.value = size.height * 0.9; }, [size, smoke, glow]);

  // Troops use the bridges, and wade knee-deep elsewhere.
  const icy = useMemo(() => iceOn(replay, battle), [replay, battle]);
  const bridges = useMemo(() => bridgesOf(replay, battle, heightFn), [replay, battle, heightFn]), wade = waterY - (naval ? 0 : icy ? -0.0004 : 0.0045); // on ice they walk over it
  // Men posted in an earthwork stand on its terreplein: the ten-pointed redoubt of fortGeometry().
  const works = useMemo(() => (battle.year < 1500 ? [] : replay.features.filter((f) => f.type === 'fort' && !fortFor(f.label, battle.year)).map((f) => [bx(f.at[0]), bz(f.at[1]), heightFn(f.at[0], f.at[1])])), [replay, battle, heightFn]);
  const onWork = (wx, wz, h) => {
    const s = S * 1.1; for (const [x, z, y] of works) {
      const dx = (wx - x) / s, dz = (wz - z) / s, r = Math.hypot(dx, dz); if (r > 0.056) continue;
      const a = Math.abs(((Math.atan2(-dz, dx) / Math.PI) * 5 + 11) % 2 - 1) * (Math.PI / 5), t = 0.032 * Math.sin(Math.PI / 5), u = 0.05 - 0.032 * Math.cos(Math.PI / 5), edge = (0.05 * t) / (t * Math.cos(a) + u * Math.sin(a)); // a: angle from the nearest point
      h = Math.max(h, y + 0.018 * s * Math.max(0, Math.min(1, 1 - (r - edge) / 0.004)));
    }
    return h;
  };
  const wp = useMemo(() => wallPlan(replay, battle, heightFn, townPlan(replay, battle).rings), [replay, battle, heightFn]), stood = useMemo(() => ({ x: 0, y: 0, z: 0 }), []); const solidRef = useRef(null);
  const groundAt = (wx, wz) => { const h = onWork(wx, wz, Math.max(heightFn(wx / R, -wz / R), wade)), d = bridges.length ? deckAt(bridges, wx / R, -wz / R) : null; const o = wp?.over ? h + wp.over(wx, wz) : h; return d === null ? o : Math.max(o, d); };

  // --- combat helpers ---
  // Positional battle sound: stereo position from the screen, distance from the camera.
  const sndV = useMemo(() => new THREE.Vector3(), []);
  const sfx = (kind, x, y, z, n = 1) => {
    try {
      // Figure positions are in the board's own space; the camera is in world space.
      sndV.set(x, y, z);
      if (rootRef.current) rootRef.current.localToWorld(sndV);
      const d = camera.position.distanceTo(sndV);
      sndV.project(camera);
      const behind = sndV.z > 1;
      const dist = THREE.MathUtils.clamp((d - 0.12) / 3.2, 0, 1);
      if (kind === 'shout') {
        // A cry in the side's own language (n = side), over the coded crowd roar.
        const st = useStore.getState();
        if (st.commentator) return; // nothing speaks over the commentator
        if (!st.muted) shout(sim.cries?.[n], { dist, volume: st.volume });
        audio.emit('cry', { pan: THREE.MathUtils.clamp(behind ? -sndV.x : sndV.x, -1, 1) * 0.85, dist, n: 1 });
        return;
      }
      audio.emit(kind, { pan: THREE.MathUtils.clamp(behind ? -sndV.x : sndV.x, -1, 1) * 0.85, dist, n });
    } catch { /* audio is optional */ }
  };
  const liveFigs = (u) => u.figs.filter((f) => f.alive);
  // Mark a hot spot for the director camera.
  const heat = (x, y, z, w) => { sim.hot.push({ x, y, z, w, t: performance.now() }); if (sim.hot.length > 200) sim.hot.splice(0, 100); };
  const kill = (u, f, imp) => {
    if (!f.alive) return;
    const dead = u.figs.length - liveFigs(u).length;
    if (dead + 1 > u.figs.length * u.deadCap && u.f.type !== 'ship') return;
    if (f.type === 'ship') { f.alive = false; f.sink = 0.001; return; }
    if (f.type === 'fort' || f.type === 'plane') return;
    if (f.type === 'ele' && (f.hp -= 1) > 0) { // it takes many wounds to bring one down; meanwhile its riders fall
      f.angry = sim.time; const men = u.figs.filter((m) => m.mount === f && m.alive); if (men.length && Math.random() < 0.45) kill(u, men[Math.floor(Math.random() * men.length)], imp); return;
    }
    f.abd = 0; if (f.drop) { if (f.drop.gone) f.canopy = { x: f.wx, y: f.wy, z: f.wz, t: sim.time, yaw: f.drop.yaw }; f.drop = null; }
    if (f.type === 'gun' && !(imp?.y > 0.1)) { const men = liveFigs(u).filter((m) => m.type === 'crew'); if (men.length) kill(u, men[Math.floor(Math.random() * men.length)], imp); return; } // bullets and blades take the gunners, not the gun
    f.alive = false;
    if (f.type === 'gun') { // dismounted: down on a broken wheel where it stood
      f.wreck = { x: f.wx, z: f.wz, yaw: (Math.random() - 0.5) * 0.5, roll: f.g.kind === 'swing' ? 0 : (Math.random() < 0.5 ? -1 : 1) * (0.1 + Math.random() * 0.08), facing: u.facing };
      for (let k = 0; k < 10; k++) smoke.spawn(f.wx, f.wy + 0.01, f.wz, { vx: (Math.random() - 0.5) * 0.2, vy: 0.12 + Math.random() * 0.2, vz: (Math.random() - 0.5) * 0.2, color: [0.32, 0.23, 0.14], size: 0.005, life: 1.2, alpha: 0.95, gravity: G, drag: 0.2 });
      heat(f.wx, f.wy, f.wz, 0.8); return;
    }
    if (f.tr && f.type !== 'cav') {
      // A man on foot: his own joints fall (soldierSim.js). Here only where he stood, which way he
      // faced, the slope under him, and the blow in his own frame and scale.
      const vx = f.vx + (imp?.x || 0) / f.mass, vz = f.vz + (imp?.z || 0) / f.mass, vy = (imp?.y || 0) / f.mass, a = f.yawW || 0, sn = Math.sin(a), cs = Math.cos(a), K = 0.49 / (FIG_SCALE * S), e = 0.012;
      f.tr.hit = [(vx * cs - vz * sn) * K, Math.max(0, vy) * K, (vx * sn + vz * cs) * K];
      const sx = (groundAt(f.wx + e, f.wz) - groundAt(f.wx - e, f.wz)) / (2 * e), sz = (groundAt(f.wx, f.wz + e) - groundAt(f.wx, f.wz - e)) / (2 * e);
      f.tr.gx = THREE.MathUtils.clamp(sx * cs - sz * sn, -1, 1); f.tr.gz = THREE.MathUtils.clamp(sx * sn + sz * cs, -1, 1);
      f.rb = { man: true, x: f.wx, y: f.wy, z: f.wz, vy: 0, yaw: a, tilt: 1.2 };
      heat(f.wx, f.wy, f.wz, 0.6);
      return;
    }
    if (PHYS.has(f.type)) {
      // Ragdoll: the body inherits the hit's impulse, topples about its feet and slides to rest.
      const ix = imp?.x || 0, iz = imp?.z || 0, iy = imp?.y || 0;
      const vx = f.vx + ix / f.mass, vz = f.vz + iz / f.mass;
      const sp = Math.hypot(vx, vz);
      f.rb = {
        x: f.wx, y: f.wy, z: f.wz, vx, vy: iy / f.mass, vz,
        dir: sp > 1e-4 ? Math.atan2(vx, vz) : Math.random() * 6.283,
        tilt: 0.05, tv: 2 + sp * 40 + Math.random() * 2, roll: (Math.random() - 0.5) * 0.6, spin: (Math.random() - 0.5) * (iy > 0.05 ? 12 : 2), yaw: 0, rest: false,
      };
      heat(f.wx, f.wy, f.wz, 0.6);
      if (f.type === 'ele') { // over on his side, tower and men with him
        Object.assign(f.rb, { vx: f.vx, vz: f.vz, vy: 0, tv: 0.9, roll: Math.random() < 0.5 ? -1 : 1, spin: 0, yaw: 0, dir: f.yawW || 0 }); sfx('elephant', f.wx, f.wy, f.wz);
        const sx = Math.cos(f.yawW || 0) * -f.rb.roll, sz = -Math.sin(f.yawW || 0) * -f.rb.roll;
        for (const m of u.figs) if (m.mount === f && m.alive) { m.alive = false; const cs = Math.cos(m.yawW || 0), sn = Math.sin(m.yawW || 0), k = 2.2 + Math.random(); m.tr.hit = [(sx * cs - sz * sn) * k, 0.6, (sx * sn + sz * cs) * k]; m.tr.gx = m.tr.gz = 0; m.rb = { man: true, x: m.wx + sx * 0.03, y: m.wy, z: m.wz + sz * 0.03, vy: 0, yaw: m.yawW || 0, tilt: 1.2 }; }
      }
      return;
    }
    if (f.type === 'tank') {
      // the wreck stays where it was hit: burnt black, slewed and down on one track
      f.wreck = { x: f.wx, z: f.wz, yaw: (Math.random() - 0.5) * 0.7, roll: (Math.random() < 0.5 ? -1 : 1) * (0.05 + Math.random() * 0.07), facing: u.facing };
      const tm = meshRefs.current[f.mesh]; if (tm) { tm.setColorAt(f.index, WRECK_C); tm.instanceColor.needsUpdate = true; }
      for (let k = 0; k < 6; k++) smoke.spawn(f.wx, f.wy + 0.01, f.wz, { vy: 0.03 + Math.random() * 0.02, color: [0.12, 0.11, 0.1], size: 0.02, grow: 0.05, life: 6 + Math.random() * 3, alpha: 0.7 });
      glow.spawn(f.wx, f.wy + 0.012, f.wz, { color: [1, 0.5, 0.15], size: 0.03, life: 1.5, alpha: 0.9 });
    }
  };
  const impactKill = (x, y, z, radius, prob, exceptSide, push = 0.15, lift = 0, dir = null) => {
    heat(x, y, z, 1 + lift * 4);
    for (const u of sim.units) {
      if (u.side === exceptSide || u.hidden > 0.5) continue;
      for (const f of u.figs) {
        if (!f.alive) continue;
        const d = Math.hypot(f.wx - x, f.wz - z);
        if (d < radius * (f.type === 'ship' ? 2.5 : f.type === 'tank' ? 1.6 : 1) && Math.random() < prob) {
          if (f.type === 'ship' || f.type === 'tank') { f.hp -= 1; if (f.hp <= 0) kill(u, f); else glow.spawn(f.wx, f.wy + 0.02, f.wz, { color: [1, 0.55, 0.2], size: 0.02, life: 0.5, alpha: 0.9 }); }
          else {
            const nx = dir ? dir[0] : (f.wx - x) / (d || 1e-3), nz = dir ? dir[1] : (f.wz - z) / (d || 1e-3);
            const k = push * (1 - d / (radius * 1.5));
            kill(u, f, { x: nx * k, z: nz * k, y: lift * (1 - d / (radius * 1.5)) * (0.6 + Math.random() * 0.8) });
          }
        } else if (d < radius * 2.2 && PHYS.has(f.type) && f.alive) {
          // Survivors near the blast are shoved away from it.
          const k = push * 0.6 * (1 - d / (radius * 2.2)) / f.mass;
          f.vx += ((f.wx - x) / (d || 1e-3)) * k; f.vz += ((f.wz - z) / (d || 1e-3)) * k;
        }
      }
    }
  };
  const fire = (u, target, weapon) => {
    const src = u.ele ? liveFigs(u).filter((f) => f.type === 'arch') : liveFigs(u);
    if (!src.length) return;
    const tFigs = liveFigs(target);
    const aim = tFigs.length ? tFigs[Math.floor(Math.random() * tFigs.length)] : null;
    const tx = aim ? aim.wx : bx(target.x), tz = aim ? aim.wz : bz(target.y);
    const ty = aim ? aim.wy : groundAt(tx, tz);
    const fleet = u.fleet, big = fleet?.weapon === 'shell';
    const shots = weapon === 'arrow' ? (fleet ? 10 : Math.min(14, src.length)) : weapon === 'broadside' ? (big ? 4 : fleet?.line ? 9 : 4) : 1;
    for (let s = 0; s < shots; s++) {
      const f = src[Math.floor(Math.random() * src.length)];
      if (weapon === 'arrow') f.relT = sim.time; // the archer looses: string forward, then he draws again
      const from = fleet && f.hd != null ? gunAt(f, tx, tz, fleet.line) : null;
      const sx = from ? from[0] : f.wx, sy = from ? from[1] + (weapon === 'arrow' ? 0.006 : 0) : f.wy + 0.02, sz = from ? from[2] : f.wz;
      const spread = weapon === 'arrow' ? 0.05 : weapon === 'broadside' ? 0.03 : weapon === 'shell' ? 0.06 : 0.025;
      const ex = tx + (Math.random() - 0.5) * spread, ez = tz + (Math.random() - 0.5) * spread;
      const ey = (weapon === 'broadside' ? ty + 0.008 : groundAt(ex, ez));
      const dist = Math.hypot(ex - sx, ez - sz);
      const t = weapon === 'arrow' ? Math.max(0.3, Math.min(1.1 + dist * 0.5, Math.sqrt((1.7 * dist) / G))) : weapon === 'shell' ? 1.6 + dist * 0.6 : weapon === 'tank' ? 0.18 + dist * 0.25 : weapon === 'broadside' ? (big ? 0.8 + dist * 0.6 : 0.35 + dist * 0.4) : 0.55 + dist * 0.55;
      const vx = (ex - sx) / t, vz = (ez - sz) / t, vy = (ey - sy + 0.5 * G * t * t) / t;
      sim.projectiles.push({ kind: weapon, x: sx, y: sy, z: sz, vx, vy, vz, side: u.side, bounces: 0, stuck: 0, age: 0 });
      if (from && weapon !== 'arrow') {
        // Powder smoke jets from the port and rolls downwind; cordite leaves a thin brown haze.
        const l = Math.hypot(vx, vz) || 1, nx = vx / l, nz = vz / l, tone = big ? [0.5, 0.43, 0.34] : [0.76, 0.75, 0.72];
        // A broadside is many guns: the neighbouring ports fire with this one, and their smoke joins into a bank.
        const ports = [[sx, sy, sz]]; if (fleet.line && !big) for (let g = 0; g < 4; g++) ports.push(gunAt(f, tx, tz, true));
        for (const [X, Y, Z] of ports) {
          glow.spawn(X + nx * 0.004, Y, Z + nz * 0.004, { color: [1, 0.7, 0.32], size: big ? 0.03 : 0.011, life: 0.09 + Math.random() * 0.07, alpha: 1 });
          const N = big ? 6 : ports.length > 1 ? 5 : 9;
          for (let k = 0; k < N; k++) { const j = (0.03 + (k / N) * (big ? 0.14 : 0.2)) * (0.8 + Math.random() * 0.4); smoke.spawn(X + nx * 0.002 * k, Y + 0.001, Z + nz * 0.002 * k, { vx: nx * j + (Math.random() - 0.5) * 0.02, vy: 0.003 + Math.random() * 0.009, vz: nz * j + (Math.random() - 0.5) * 0.02, color: tone, size: 0.007 + Math.random() * 0.006, grow: (big ? 0.024 : 0.03) + Math.random() * 0.03, life: (big ? 1.4 : 3) + Math.random() * (big ? 1.4 : 4), alpha: (big ? 0.34 : 0.27) * (0.6 + Math.random() * 0.6), drag: 2.6 }); }
        }
      } else if (weapon !== 'arrow') {
        const fx = Math.sign(vx) * 0.004, fz = Math.sign(vz) * 0.004;
        glow.spawn(sx + fx, sy, sz + fz, { color: [1, 0.75, 0.35], size: weapon === 'shell' ? 0.05 : 0.035, life: 0.12, alpha: 1 });
        const dark = sim.year > 1880 ? 0.35 : 0.85;
        const l = Math.hypot(vx, vz) || 1, nx = vx / l, nz = vz / l; // a tongue of smoke along the barrel that slows, swells and drifts off
        for (let k = 0; k < 9; k++) { const j = 0.03 + (k / 9) * 0.17; smoke.spawn(sx + fx + nx * 0.002 * k, sy, sz + fz + nz * 0.002 * k, { vx: nx * j + (Math.random() - 0.5) * 0.03, vy: 0.004 + Math.random() * 0.014, vz: nz * j + (Math.random() - 0.5) * 0.03, color: [dark, dark, dark * 0.97], size: 0.011 + Math.random() * 0.008, grow: 0.026 + Math.random() * 0.024, life: 2.4 + Math.random() * 3, alpha: 0.42 * (0.6 + Math.random() * 0.6), drag: 2.6 }); }
      }
    }
    const f0 = src[0];
    if (weapon === 'arrow') sfx('arrows', f0.wx, f0.wy, f0.wz, shots);
    else if (weapon === 'tank') sfx('tank', f0.wx, f0.wy, f0.wz);
    else sfx('cannon', f0.wx, f0.wy, f0.wz);
  };
  // A battery fires piece by piece, always the one that has been ready longest; the shot, the flash
  // and the smoke leave from its own muzzle (or, half a second after the pull, from the sling).
  const local = (f, x, y, z) => GV.set(x * GUN_S, y * GUN_S, z * GUN_S).applyMatrix4(f.M4);
  const fireGun = (u, target) => {
    let f = null; for (const c of u.figs) if (c.type === 'gun' && c.alive && c.M4 && !c.left && !u.moving && (!f || c.shotT < f.shotT)) f = c;
    if (!f || sim.time - f.shotT < (f.g.kind === 'swing' ? 5.2 : f.g.kind === 'slide' ? 1.3 : 4)) return false;
    f.shotT = sim.time;
    if (f.g.kind === 'swing') f.loose = target; else shoot(u, f, target);
    return true;
  };
  const shoot = (u, f, target) => {
    const tFigs = liveFigs(target), aim = tFigs.length ? tFigs[Math.floor(Math.random() * tFigs.length)] : null, g = f.g, year = sim.year, stone = g.kind === 'swing', late = year > 1880;
    const m = stone ? local(f, 0, g.pivot[1] + g.tip * 1.12, g.pivot[2] + g.tip * 0.2) : local(f, ...g.muzzle), sx = m.x, sy = m.y, sz = m.z;
    const kind = stone ? 'stone' : late || g.high ? 'shell' : 'ball', sp = kind === 'shell' ? 0.06 : stone ? 0.07 : 0.025;
    const ex = (aim ? aim.wx : bx(target.x)) + (Math.random() - 0.5) * sp, ez = (aim ? aim.wz : bz(target.y)) + (Math.random() - 0.5) * sp, ey = groundAt(ex, ez), dist = Math.hypot(ex - sx, ez - sz), t = stone ? 1.5 + dist * 0.7 : kind === 'shell' ? 1.6 + dist * 0.6 : 0.55 + dist * 0.55;
    const vx = (ex - sx) / t, vz = (ez - sz) / t, vy = (ey - sy + 0.5 * G * t * t) / t;
    sim.projectiles.push({ kind, x: sx, y: sy, z: sz, vx, vy, vz, side: u.side, bounces: 0, stuck: 0, age: 0 });
    if (stone) { sfx('arrows', sx, sy, sz, 2); return; }
    const a = local(f, 0, g.muzzle[1] - 0.4 * Math.sin(g.e || 0.05), g.muzzle[2] - 0.4), l = Math.hypot(sx - a.x, sy - a.y, sz - a.z) || 1, nx = (sx - a.x) / l, ny = g.high ? 0.7 : Math.sin(g.e || 0.05), nz = (sz - a.z) / l, big = Math.min(1.7, Math.max(0.8, g.w / 0.75));
    glow.spawn(sx + nx * 0.004, sy + ny * 0.004, sz + nz * 0.004, { color: [1, 0.76, 0.38], size: (late ? 0.034 : 0.028) * big, life: 0.1, alpha: 1 });
    glow.spawn(sx + nx * 0.013, sy + ny * 0.013, sz + nz * 0.013, { color: [1, 0.55, 0.2], size: 0.018 * big, life: 0.08, alpha: 1 });
    // Black powder: a dense white tongue that slows and swells into a bank. Smokeless: a thin brown puff, and the dust the blast lifts.
    const powder = year < 1890, N = powder ? 13 : 5;
    for (let k = 0; k < N; k++) { const j = (0.03 + (k / N) * 0.24) * (0.8 + Math.random() * 0.4), c = powder ? 0.86 + Math.random() * 0.08 : 0.6; smoke.spawn(sx + nx * 0.003 * k, sy + ny * 0.003 * k, sz + nz * 0.003 * k, { vx: nx * j + (Math.random() - 0.5) * 0.03, vy: ny * j + 0.004 + Math.random() * 0.012, vz: nz * j + (Math.random() - 0.5) * 0.03, color: powder ? [c, c, c * 0.97] : [c, c * 0.94, c * 0.85], size: (0.01 + Math.random() * 0.006) * big, grow: powder ? 0.03 : 0.022, life: powder ? 4 + Math.random() * 2.5 : 1.3 + Math.random(), alpha: powder ? 0.62 : 0.28, drag: 1.7 }); }
    if (powder && !g.high) { const v = local(f, 0, g.muzzle[1] + 0.1, -0.6); for (let k = 0; k < 2; k++) smoke.spawn(v.x, v.y, v.z, { vy: 0.05 + 0.03 * k, color: [0.88, 0.88, 0.85], size: 0.005, grow: 0.018, life: 1.4, alpha: 0.5 }); } // the vent
    const gy = groundAt(sx, sz) + 0.002; for (let k = 0; k < 5; k++) smoke.spawn(sx + nx * 0.01 + (Math.random() - 0.5) * 0.02, gy, sz + nz * 0.01 + (Math.random() - 0.5) * 0.02, { vx: nx * 0.04 + (Math.random() - 0.5) * 0.07, vy: 0.008, vz: nz * 0.04 + (Math.random() - 0.5) * 0.07, color: [0.55, 0.47, 0.36], size: 0.009, grow: 0.026, life: 1.6, alpha: 0.3, drag: 1.5 });
    heat(sx, sy, sz, 0.8);
    sfx('cannon', sx, sy, sz);
  };
  if (window.__towBoard) window.__towBoard.fireGun = fireGun; // debugging only
  /** Set a gun down on the slope, its barrel or beam where the last shot has left it. */
  const placeGun = (m, f, u, s) => {
    const g = f.g, e = 0.02, t = sim.time - f.shotT, K = GUN_S;
    GN.set(groundAt(f.wx - e, f.wz) - groundAt(f.wx + e, f.wz), 2 * e, groundAt(f.wx, f.wz - e) - groundAt(f.wx, f.wz + e)).normalize(); if (g.kind === 'swing') GN.lerp(UPV, 0.75).normalize();
    alignQ.setFromUnitVectors(UPV, GN); tmpQ.premultiply(alignQ);
    tmpM.compose(tmpV.set(f.wx, f.wy, f.wz), tmpQ, tmpS.setScalar(s)); (f.M4 ||= new THREE.Matrix4()).copy(tmpM);
    m.setMatrixAt(f.index, tmpM);
    const mv = meshRefs.current[f.mesh + 'm']; if (!mv) return;
    if (g.kind === 'swing') {
      const a = f.alive ? armAngle(g, t) : g.rest * 0.4; G1.makeRotationX(a).setPosition(0, g.pivot[1] * K, 0);
      const rope = meshRefs.current[f.mesh + 'r'];
      if (rope) { // from the end of the beam down to the haulers' hands
        const [hy, hz] = g.hands, ty = g.pivot[1] - Math.sin(a) * g.short, tz = Math.cos(a) * g.short, dy = hy - (t >= 0 && t < 1.5 ? 0.45 * sm(0, LOOSE, t) : 0) - ty;
        G2.makeBasis(GX.set(1, 0, 0), GY.set(0, Math.min(-0.15, dy), hz - tz), GZ.set(0, 0, 1)).setPosition(0, ty * K, tz * K); rope.setMatrixAt(f.index, G2.premultiply(f.M4)); rope.instanceMatrix.needsUpdate = true;
      }
    } else { const d = f.alive ? recoil(g.kind, t) * g.run * K : 0, el = g.kind === 'slide' ? g.e : 0, hop = g.kind === 'roll' && t >= 0 && t < 0.3 ? Math.sin((t / 0.3) * Math.PI) * 0.0012 * g.run : 0; G1.makeTranslation(0, hop - Math.sin(el) * d, -Math.cos(el) * d); }
    mv.setMatrixAt(f.index, G1.premultiply(f.M4)); mv.instanceMatrix.needsUpdate = true;
    if (f.loose && t >= LOOSE) { const target = f.loose; f.loose = null; if (f.alive && u.hidden < 0.5) shoot(u, f, target); }
  };
  // A shot leaves the muzzle: flash, a cloud of powder smoke (white black-powder smoke before
  // smokeless powder), the tracer for rifles, and the man's recoil.
  const muzzle = (u, f) => {
    const fx = Math.sin(u.facing), fz = -Math.cos(u.facing), rx = Math.cos(u.facing), rz = Math.sin(u.facing);
    const k = 0.0305 * S * (f.tr ? f.tr.height : 1);
    const mx = f.wx + fx * k * 0.86 + rx * k * 0.07, my = f.wy + k * 0.8, mz = f.wz + fz * k * 0.86 + rz * k * 0.07;
    const modern = sim.year > 1880;
    glow.spawn(mx, my, mz, { color: [1, 0.8, 0.42], size: modern ? 0.009 : 0.014, life: 0.07, alpha: 1 });
    if (!modern || Math.random() < 0.35) {
      smoke.spawn(mx, my, mz, { vx: fx * 0.05, vy: 0.008, vz: fz * 0.05, color: modern ? [0.62, 0.62, 0.6] : [0.94, 0.94, 0.91], size: 0.012, grow: 0.04, life: 3.8, alpha: modern ? 0.22 : 0.62, drag: 1.6 });
      if (!modern) smoke.spawn(f.wx + rx * k * 0.15, my + k * 0.05, f.wz + rz * k * 0.15, { vy: 0.012, color: [0.9, 0.9, 0.87], size: 0.006, grow: 0.02, life: 1.5, alpha: 0.4 });
    }
    if (modern && f.fireTarget) sim.projectiles.push({ kind: 'bullet', x: mx, y: my, z: mz, vx: 0, vy: 0, vz: 0, side: u.side, bounces: 0, stuck: 0, age: 0, aimAt: f.fireTarget });
    f.fireT = sim.time;
  };
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const animBuf = useMemo(() => new Float32Array(4), []);
  const actBuf = useMemo(() => new Float32Array(4), []);
  const camLocal = useMemo(() => new THREE.Vector3(), []);
  const upN = useMemo(() => new THREE.Vector3(), []);
  const alignQ = useMemo(() => new THREE.Quaternion(), []);
  /**
   * Hand a figure to its renderer: machines to their instanced mesh, men and horses to their
   * soldier set with this frame's animation state (gait phase and speed, fighting, aiming, time
   * since his last shot, how far he has fallen).
   */
  const place = (set, m, f, u, M4, dt, visible = true) => {
    if (f.type === 'ele') {
      // his gait from the way he goes; trunk up and ears out when he fights or is hurt
      const v = f.rb ? 0 : Math.hypot(f.vx || 0, f.vz || 0), pace = f.alive ? Math.min(1.6, v / 0.05) : 0, T = sim.time, wild = f.alive && (u.meleeT > 0 || u.broken > 0.5 || T - (f.angry ?? -99) < 3) ? 1 : 0, { gait, mood } = m.userData;
      f.loc = (f.loc || 0) + ((pace < 0.12 ? 0 : pace) - (f.loc || 0)) * Math.min(1, dt * 3); f.gp = (f.gp ?? f.ph) + ((dt * Math.max(v, f.loc > 0.05 ? 0.02 : 0)) / (2.5 * ELE_S * S)) * 6.2832;
      f.wild = (f.wild || 0) + (wild - (f.wild || 0)) * Math.min(1, dt * 2); const throws = f.wild * (0.55 + 0.45 * Math.sin(T * 2.3 + f.ph * 3));
      gait.setXYZW(f.index, f.gp, f.loc, T, f.ph / 6.28); mood.setXYZW(f.index, throws, f.rb ? Math.min(1, f.rb.tilt / 1.4) : 0, f.wild, 0); gait.needsUpdate = mood.needsUpdate = true;
      if (wild && u.hidden < 0.5 && Math.random() < dt * 0.16) sfx('elephant', f.wx, f.wy, f.wz);
      m.setMatrixAt(f.index, visible ? M4 : G1.makeScale(0, 0, 0)); (f.M4 ||= new THREE.Matrix4()).copy(M4); return;
    }
    if (!set) { m.setMatrixAt(f.index, M4); return; }
    if (!visible || !f.tr) return;
    const time = sim.time;
    const mounted = f.type === 'cav';
    const spd = f.rb ? 0 : Math.hypot(f.vx || 0, f.vz || 0);
    let locT = f.alive ? Math.min(2, spd / (mounted ? 0.028 : 0.032)) : 0;
    if (locT < 0.12) locT = 0;
    if (u.broken > 0.5 && locT > 0.3) locT = Math.max(locT, 1.7);
    f.loc = (f.loc || 0) + (locT - (f.loc || 0)) * Math.min(1, dt * 3);
    const stride = (mounted ? 0.075 : 0.05) * (1 + 0.6 * Math.max(0, f.loc - 1));
    f.gp = (f.gp ?? f.ph) + (dt * Math.max(spd, f.loc > 0.05 ? 0.012 : 0) / stride) * 6.2832;
    const front = f.oz > -(u.f.dz * S * 1.6) || u.f.rows <= 2;
    const melT = f.alive && (f.foe ? !mounted || f.charged || f.tr.style !== STYLE.lance : f.role ? f.work && f.role === 'ram' : u.meleeT > 0 && !u.duel && (front || mounted)) ? 1 : 0;
    f.mel = (f.mel || 0) + (melT - (f.mel || 0)) * Math.min(1, dt * 5);
    const st = f.tr.style === STYLE.lance && f.mel > 0.5 ? STYLE.sabre : f.tr.style, d = u.enemyDist; // the lance is dropped for the sword
    f.tr.duel = !!f.foe || f.tr.stag < 0.6;
    let aimT = 0;
    if (f.role) aimT = f.work ? 1 : 0;
    else if (f.alive && u.duel && !f.foe && st !== STYLE.bow) aimT = front && f.hold ? 1 : 0; // the next rank, weapons ready
    else if (phaseRef.current > 0 && f.alive && !f.abd && u.enemy && u.hidden < 0.5 && u.broken < 0.5) {
      if (st === STYLE.bow) aimT = d < 0.7 && (!u.moving || f.mount) ? (time - (f.relT || -9) < 0.45 ? 0 : 1) : 0;
      else if (st === STYLE.musket || st === STYLE.rifle) aimT = d < (st === STYLE.rifle ? 0.45 : 0.36) && !u.moving && front ? 1 : 0;
      else if (st === STYLE.pike) aimT = (d < 0.3 || u.meleeT > 0) && front ? 1 : 0;
      else if (st === STYLE.lance || st === STYLE.sabre) aimT = u.moving && d < 0.55 ? 1 : 0;
      else aimT = d < 0.25 ? 1 : 0;
    }
    f.aim = (f.aim || 0) + (aimT - (f.aim || 0)) * Math.min(1, dt * (1.2 + 2.5 * f.tr.seed));
    animBuf[0] = f.gp; animBuf[1] = f.loc; animBuf[2] = f.mel; animBuf[3] = f.rb ? Math.min(1, f.rb.tilt / 1.2) : 0;
    actBuf[0] = f.aim; actBuf[1] = time - (f.fireT ?? -99); actBuf[2] = st; actBuf[3] = f.tr.seed;
    const dx = f.wx - camLocal.x, dy = f.wy - camLocal.y, dz = f.wz - camLocal.z;
    const d2 = dx * dx + dy * dy + dz * dz;
    if (f.alive && !mounted && d2 < 0.7 && (d2 < 0.12 || (Math.floor(f.ph * 97) + sim.tick) % 6 === 0)) {
      // the slope under his feet, in his own frame, so that both soles stand on the ground
      const a = f.yawW || 0, sn = Math.sin(a), cs = Math.cos(a), e = 0.01, on = f.wallH > 0;
      const sx = on ? 0 : (groundAt(f.wx + e, f.wz) - groundAt(f.wx - e, f.wz)) / (2 * e), sz = on ? 0 : (groundAt(f.wx, f.wz + e) - groundAt(f.wx, f.wz - e)) / (2 * e);
      f.tr.gx = THREE.MathUtils.clamp(sx * cs - sz * sn, -0.8, 0.8); f.tr.gz = THREE.MathUtils.clamp(sx * sn + sz * cs, -0.8, 0.8);
    }
    // the men whose shields and backs his weapon must keep clear of
    if (f.alive && !mounted && d2 < 0.8 && (f.aim > 0.02 || f.mel > 0.02)) {
      if ((Math.floor(f.ph * 89) + sim.tick) % 5 === 0 || !f.tr.mates) {
        const L = f.tr.mates || (f.tr.mates = []); L.length = 0;
        for (const o of u.figs) if (o !== f && o.alive && o.tr && !o.rb && (o.wx - f.wx) ** 2 + (o.wz - f.wz) ** 2 < 0.0062) L.push(o.tr);
      }
      const e = f.foe?.alive && f.foe.type !== 'cav' ? f.foe.tr : null;
      if (e !== f.tr.foe) { const L = f.tr.mates, i = L.indexOf(f.tr.foe); if (i >= 0) L.splice(i, 1); f.tr.foe = e; }
      if (e && !f.tr.mates.includes(e)) f.tr.mates.push(e);
    } else if (f.tr.mates) f.tr.mates = null;
    set.put(M4, d2, animBuf, actBuf, f.tr);
  };
  const volley = (u, target) => {
    // Musket or rifle fire: flashes and white smoke along the front rank; hits resolved per shot.
    // Men with firelocks or rifles in the front ranks; pikemen in a mixed block do not fire.
    const front = liveFigs(u).filter((f) => (f.type === 'inf' || f.type === 'arch') && !f.foe && !f.abd && (!f.tr || f.tr.ranged)).slice(0, 10);
    const modern = sim.year > 1880;
    // Each man fires on his own beat: a ragged volley for muskets, aimed shots for rifles. The
    // flash, smoke and recoil come from the muzzle when he pulls the trigger (see the frame loop).
    for (const f of front) { f.fireAt = sim.time + (modern ? Math.random() * 1.1 : 0.03 + Math.random() * 0.22); f.fireTarget = target; }
    const t = liveFigs(target);
    const dx = Math.sin(u.facing), dz = -Math.cos(u.facing);
    for (let k = 0; k < front.length; k++) if (t.length && Math.random() < 0.07) kill(target, t[Math.floor(Math.random() * t.length)], { x: dx * 0.06, z: dz * 0.06, y: 0 });
    if (front.length) heat(front[0].wx, front[0].wy, front[0].wz, 0.5);
    if (front.length) sfx('volley', front[0].wx, front[0].wy, front[0].wz, front.length);
  };

  // ---- Ships ----
  // Where a hull floats: a chart of the board, 160 cells across.
  const chart = useMemo(() => { if (!ships) return null; const n = 160, a = new Uint8Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) a[j * n + i] = heightFn(((i + 0.5) / n) * 2 - 1, -(((j + 0.5) / n) * 2 - 1)) <= waterY + 0.0005 ? 1 : 0; return a; }, [ships, heightFn, waterY]);
  const inSea = (x, z) => { const i = Math.floor((x / R + 1) * 80), j = Math.floor((z / R + 1) * 80); return i >= 0 && j >= 0 && i < 160 && j < 160 && chart[j * 160 + i] === 1; };
  // The nearest berth to a station with water all round the hull.
  const berth = (f, x, z) => {
    const l = f.ship.len * f.K * 0.55, b = Math.max(f.ship.span * f.K * 0.5, l * 0.45), s = Math.sin(f.hd), c = -Math.cos(f.hd), P = [[s * l, c * l], [-s * l, -c * l], [c * b, -s * b], [-c * b, s * b], [0, 0]];
    for (let k = 0; k < 14; k++) { let mx = 0, mz = 0, n = 0; for (const [ex, ez] of P) if (!inSea(x + ex, z + ez)) { mx -= ex; mz -= ez; n++; } if (!n) break; const m = Math.hypot(mx, mz); if (m < 1e-6) break; x += (mx / m) * 0.016; z += (mz / m) * 0.016; }
    return [x, z];
  };
  // A place on a river a given way along it from the point nearest (x, y): [x, y, heading downstream].
  const along = (pts, x, y, by) => {
    let bd = 9, at = 0, run = 0; const seg = [];
    for (let i = 0; i < pts.length - 1; i++) { const [ax, ay] = pts[i], dx = pts[i + 1][0] - ax, dy = pts[i + 1][1] - ay, L = Math.hypot(dx, dy) || 1e-6, t = THREE.MathUtils.clamp(((x - ax) * dx + (y - ay) * dy) / (L * L), 0, 1), d = Math.hypot(ax + dx * t - x, ay + dy * t - y); if (d < bd) { bd = d; at = run + t * L; } seg.push([ax, ay, dx / L, dy / L, run, L]); run += L; }
    const s = THREE.MathUtils.clamp(at + by, 0.03, run - 0.03), q = seg.find((g) => s <= g[4] + g[5]) || seg[seg.length - 1], w = s - q[4]; return [q[0] + q[2] * w, q[1] + q[3] * w, Math.atan2(q[2], q[3])];
  };
  // Hulls do not pass through one another: each is a row of three circles pushed apart; shores push too.
  const keepClear = (dt) => {
    const all = [];
    for (const u of sim.units) if (u.fleet && u.hidden < 0.5) for (const f of u.figs) if (f.hd != null && f.sink < 0.4) all.push([f, f.ship.len * f.K * 0.36, (u.fleet.line ? f.ship.beam * 0.85 : f.ship.span * 0.4) * f.K, Math.sin(f.hd), -Math.cos(f.hd)]);
    for (let i = 0; i < all.length; i++) {
      const [a, la, ra, ax, az] = all[i];
      for (let j = i + 1; j < all.length; j++) {
        const [b, lb, rb, bX, bZ] = all[j], reach = la + lb + ra + rb;
        if (Math.abs(a.px - b.px) > reach || Math.abs(a.pz - b.pz) > reach) continue;
        for (let p = -1; p <= 1; p++) for (let q = -1; q <= 1; q++) {
          let dx = b.px + bX * lb * q - a.px - ax * la * p, dz = b.pz + bZ * lb * q - a.pz - az * la * p; const d = Math.hypot(dx, dz), o = ra + rb - d;
          if (o <= 0) continue;
          if (d < 1e-5) { dx = az; dz = -ax; } else { dx /= d; dz /= d; }
          const w = o * Math.min(0.4, dt * 9); a.px -= dx * w; a.pz -= dz * w; b.px += dx * w; b.pz += dz * w;
        }
      }
      if (!all[i][0].river) for (const [ex, ez] of [[ax * la * 1.3, az * la * 1.3], [-ax * la * 1.3, -az * la * 1.3], [az * ra, -ax * ra], [-az * ra, ax * ra]]) if (!inSea(a.px + ex, a.pz + ez)) { const l = Math.hypot(ex, ez) || 1; a.px -= (ex / l) * dt * 0.16; a.pz -= (ez / l) * dt * 0.16; }
    }
  };
  // One ship: keeps station, steers where she goes, heels and pitches, works her oars and sails.
  const sail = (u, f, ux, uz, cs, sn, dt, time) => {
    const F = u.fleet, br = u.broken, ox = f.ox + f.sx * 0.07 * br, oz = f.oz - f.sz * 0.1 * br;
    let gx = ux + ox * cs + oz * sn, gz = uz - (oz * cs - ox * sn), stand = u.facing;
    if (f.river) { // a flotilla keeps the river, one behind another, heading for its enemy
      const i = f.slotIn - (u.figs.length - 1) / 2, p = along(f.river, u.x, u.y, i * f.ship.len * f.K * 1.25 / R), e = Math.cos(p[2] - u.facing) < 0 ? Math.PI : 0;
      gx = bx(p[0]); gz = bz(p[1]); stand = p[2] + e;
      if (f.hd == null) u.facing = stand;
    }
    if (f.hd == null) { f.px = gx; f.pz = gz; f.hd = stand; f.sp = 0; f.oar = 0; f.sail = F.anchor ? 0 : 1; f.aim = 0; f.lx = gx; f.lz = gz; }
    if (!f.river && !(naval && Math.hypot(gx - f.bgx, gz - f.bgz) < 0.002)) { f.bgx = gx; f.bgz = gz; f.berth = berth(f, gx, gz); }
    if (!f.river) { const m = R - Math.min(0.16, f.ship.len * f.K * 0.5) - 0.01; gx = Math.max(-m, Math.min(m, f.berth[0])); gz = Math.max(-m, Math.min(m, f.berth[1])); } // hulls wholly on the board
    const live = f.sink < 0.02, k = live ? Math.min(1, dt * 1.7) : 0;
    f.px += (gx - f.px) * k; f.pz += (gz - f.pz) * k;
    const vx = (f.px - f.lx) / Math.max(dt, 1e-3), vz = (f.pz - f.lz) / Math.max(dt, 1e-3), v = Math.hypot(vx, vz); f.lx = f.px; f.lz = f.pz;
    const way = Math.max(0, vx * Math.sin(f.hd) - vz * Math.cos(f.hd)); // headway: a hull swinging or drifting leaves no wake
    f.sp += (Math.min(1, way / 0.16) * (live ? 1 : 0) - f.sp) * Math.min(1, dt * 1.6);
    const course = v > 0.03 && u.moving ? Math.atan2(vx, -vz) : v > 0.02 || (phase > 0 && !(u.enemy && u.enemyDist < 0.8)) ? f.hd : stand + f.yaw * 0.12; // no enemy near: she holds her course
    if (live) f.hd = wrapA(f.hd + THREE.MathUtils.clamp(wrapA(course - f.hd), -1, 1) * Math.min(1, dt * 1.3));
    const near = u.enemy && u.enemyDist < 0.8;
    const wantSail = f.ship.oared ? (near || phase > 0 && !u.moving ? 0 : 1) : F.anchor && !u.moving ? 0 : 1;
    f.sail += (wantSail - f.sail) * Math.min(1, dt * 1.2); f.oar += ((f.sp > 0.12 && live ? 1 : 0) - f.oar) * Math.min(1, dt * 2);
    const yaw = Math.PI - f.hd; f.yawW = yaw;
    let aim = 0;
    if (f.ship.steel && u.enemy && u.enemyDist < 1.3) { const e = u.enemy, dx = (e.cx ?? bx(e.x)) - f.px, dz = (e.cz ?? bz(e.y)) - f.pz, c = Math.cos(yaw), s = Math.sin(yaw); aim = Math.atan2(dx * c - dz * s, dx * s + dz * c); }
    f.aim += THREE.MathUtils.clamp(aim - f.aim, -1, 1) * Math.min(1, dt * 0.9);
    if (f.sink > 0 && f.sink < 1) f.sink = Math.min(1, f.sink + dt * 0.085);
    const size = f.K * (1 - u.hidden) * (f.sink >= 1 ? 0 : 1), q = f.sink * f.sink, small = f.ship.steel ? 0.4 : 1;
    const wy = waterY + Math.sin(time * 1.3 + f.ph) * 0.0011 * small - q * f.ship.top * f.K * 1.1;
    f.wx = f.px; f.wz = f.pz; f.wy = wy;
    tmpE.set(Math.sin(time * 0.9 + f.ph * 2) * 0.012 * small + (f.sz > 0.5 ? 1 : -1) * q * 0.55, yaw, Math.sin(time * 1.1 + f.ph) * 0.028 * small + f.sx * q * 0.6, 'YXZ');
    tmpM.compose(tmpV.set(f.px, wy, f.pz), tmpQ.setFromEuler(tmpE), tmpS.setScalar(Math.max(1e-5, size)));
    ships.place(f, tmpM, size, { oar: f.oar, sail: f.sail, aim: f.aim, speed: f.sp, sunk: Math.min(1, f.sink * 1.4), yaw, x: f.px, z: f.pz, waterY });
    if (size < 1e-4) return;
    // Funnel smoke under way; flames and black smoke from fireships and burning hulls.
    const s = Math.sin(f.hd), c = -Math.cos(f.hd), L = f.ship.len * f.K, H = f.ship.top * f.K;
    if (f.ship.steel && live && L > 0.12 && Math.random() < dt * (3 + f.sp * 7)) smoke.spawn(f.px + s * L * 0.06, wy + H * 0.46, f.pz + c * L * 0.06, { vx: -s * 0.02 * f.sp + 0.008, vy: 0.022, vz: -c * 0.02 * f.sp, color: [0.16, 0.15, 0.14], size: 0.009, grow: 0.022, life: 3.4, alpha: 0.42 });
    if ((F.fire && phase > 0) || f.burn > 0 || (f.sink > 0 && f.sink < 0.8)) {
      const n = F.fire || f.burn ? 26 : 9;
      if (Math.random() < dt * n) { const a = (Math.random() - 0.5) * 0.8 * L, h = wy + H * (0.1 + Math.random() * (F.fire || f.burn ? 0.55 : 0.12)); glow.spawn(f.px + s * a, h, f.pz + c * a, { vy: 0.05 + Math.random() * 0.04, vx: 0.012, color: [1, 0.42 + Math.random() * 0.2, 0.1], size: 0.012 + Math.random() * 0.014, grow: -0.012, life: 0.7, alpha: 0.85 }); }
      if (Math.random() < dt * n * 0.4) smoke.spawn(f.px + s * (Math.random() - 0.5) * L * 0.6, wy + H * 0.4, f.pz + c * (Math.random() - 0.5) * L * 0.6, { vy: 0.045, vx: 0.018, color: [0.15, 0.13, 0.12], size: 0.02, grow: 0.045, life: 4.5, alpha: 0.5 });
    }
  };
  // Where a ship's guns are: the bow of a galley, the engaged side of a sailing ship, a turret.
  const gunAt = (f, tx, tz, line) => {
    const s = Math.sin(f.hd), c = -Math.cos(f.hd), L = f.ship.len * f.K, B = f.ship.beam * f.K, side = Math.sign((tx - f.px) * -c + (tz - f.pz) * s) || 1;
    if (!line) return [f.px + s * L * 0.46 + -c * (Math.random() - 0.5) * B, f.wy + f.ship.gunY * f.K, f.pz + c * L * 0.46 + s * (Math.random() - 0.5) * B];
    const a = (Math.random() - 0.5) * L * 0.72; return [f.px + s * a - c * side * B * 0.62, f.wy + f.ship.gunY * f.K * (0.7 + Math.random() * 0.8), f.pz + c * a + s * side * B * 0.62];
  };

  useFrame((state, rawDt) => {
    const dt = Math.min(0.05, rawDt);
    const time = state.clock.elapsedTime;
    const units = sim.units;
    const fighting = phase > 0;
    sim.time = time; sim.tick = (sim.tick || 0) + 1;
    if (rootRef.current) { rootRef.current.updateWorldMatrix(true, false); rootRef.current.worldToLocal(camLocal.copy(state.camera.position)); }
    for (const st of Object.values(setsRef.current)) st.begin(time);
    if (craft) craft.begin();
    const rings = townPlan(replay, battle).rings;
    const liftEnv = { dt, time, ground: groundAt, R, sound: sfx };
    const afloatNow = []; if (craft) for (const u of sim.units) { if (u.boats) afloatNow.push(...u.boats.list); if (u.fleet && u.hidden < 0.5) for (const f of u.figs) if (f.alive && f.wx != null) afloatNow.push({ ship: true, x: f.wx, z: f.wz }); }

    if (ships) keepClear(dt);
    // --- units: facing, figure transforms ---
    const towns = townPlan(replay, battle); if (!solidRef.current || solidRef.current.of !== towns.marks) solidRef.current = { of: towns.marks, map: solidGround(towns, towns.marks, { yaw: LM_YAW, scale: S, wet: (x, z) => heightFn(x / R, -z / R) < waterY + 0.0006 }) };
    const solid = solidRef.current.map;
    for (const u of units) {
      const mx = u.x - u.px, my = u.y - u.py;
      const speed = Math.hypot(mx, my) / Math.max(dt, 1e-3);
      u.px = u.x; u.py = u.y;
      let want = u.facing;
      let nearest = null, nd = Infinity;
      for (const o of units) {
        if (o.side === u.side || o.plane || o.hidden > 0.5 || !o.figs.some((f) => f.alive)) continue;
        // A struck fleet (broken) is no longer fired on while another target remains.
        if (u.kind === 'ship' && o.kind === 'ship' && o.broken > 0.5 && units.some((q) => q.side === o.side && q.kind === 'ship' && q.broken <= 0.5 && q.hidden <= 0.5 && q.figs.some((f) => f.alive))) continue;
        const d = Math.hypot(o.x - u.x, o.y - u.y);
        if (d < nd) { nd = d; nearest = o; }
      }
      u.enemy = nearest; u.enemyDist = nd;
      if (speed > 0.02) want = Math.atan2(mx, my);
      else if (nearest) want = Math.atan2(nearest.x - u.x, nearest.y - u.y);
      if (u.broken > 0.5 && speed > 0.02) want = Math.atan2(mx, my);
      if (u.fleet) {
        // Fleets hold their course at anchor; lines of battle turn to bring their broadsides to bear.
        const home = u.fleet.head != null && Math.hypot(u.x - u.un.at[0], u.y - u.un.at[1]) < 0.05;
        if (speed > 0.02) want = Math.atan2(mx, my);
        else if (home) want = u.fleet.head;
        else if (nearest && u.fleet.line && nd < 0.95) { const e = Math.atan2(nearest.x - u.x, nearest.y - u.y), a = e + Math.PI / 2, b = e - Math.PI / 2; want = Math.abs(wrapA(a - u.facing)) < Math.abs(wrapA(b - u.facing)) ? a : b; }
        else if (u.fleet.line && phase > 0) want = u.facing;
      }
      let da = want - u.facing;
      while (da > Math.PI) da -= Math.PI * 2;
      while (da < -Math.PI) da += Math.PI * 2;
      u.facing += da * Math.min(1, dt * (u.fleet ? 0.9 : 2.5));
      u.moving = speed > 0.02;
      // Melee lunge: when two bodies of foot or horse close, their fronts surge into contact in waves.
      u.surge = null;
      u.grip = u.kind === 'cav' ? 1.6 : 1;
      if (fighting && nearest && nd < 0.2 && ['inf', 'cav', 'arch', 'air'].includes(u.kind) && ['inf', 'cav', 'arch', 'air', 'art'].includes(nearest.kind) && u.hidden < 0.5 && nearest.hidden < 0.5) {
        const dxw = bx(nearest.x) - bx(u.x), dzw = bz(nearest.y) - bz(u.y), dw = Math.hypot(dxw, dzw) || 1;
        const depth = (u.f.rows * u.f.dz + nearest.f.rows * nearest.f.dz) * S * 0.5;
        const gap = Math.max(0, dw - depth - 0.012);
        const wave = 0.65 + 0.35 * Math.sin(time * 2.1 + u.un.id.length);
        const amt = Math.min(0.09, gap * 0.5) * wave * (u.broken > 0.5 ? 0 : 1);
        u.surge = u.duel ? null : [(dxw / dw) * amt, (dzw / dw) * amt];
      }
      // A garrison at its wall stands along the wall-walk (front rank) and close behind it (the rest),
      // facing out, instead of in a field formation. It leaves the wall when its unit moves away.
      let onWall = null; u.manned = false;
      if (u.wall) {
        const n = nearestOnLine(u.wall, u.x, u.y);
        if (n.d < 0.2) {
          const ix = -n.ty * u.wallSide, iy = n.tx * u.wallSide; // board: towards the town
          u.manned = true;
          onWall = { px: bx(n.px), pz: bz(n.py), tx: n.tx, tz: -n.ty, ix, iz: -iy };
          u.facing = Math.atan2(-ix, -iy);
        }
      }
      // Foot soldiers inside a walled town man its wall.
      const ring = rings.length && (u.un.kind === 'inf' || u.un.kind === 'arch') && rings.find((g) => Math.hypot(u.x - g.at[0], u.y - g.at[1]) < 0.105);
      if (ring) { u.manned = true; if (u.posts?.ring !== ring) { u.posts = ringPosts(ring, u.figs.length, (sim.units.indexOf(u) * 0.37 + 0.5 / u.figs.length) % 1); u.posts.ring = ring; } }
      const cs = Math.cos(u.facing), sn = Math.sin(u.facing);
      const ux = bx(u.x), uz = bz(u.y);
      // Through a town they march on a narrower front.
      u.file = THREE.MathUtils.clamp((u.file || 0) + (u.moving && solid?.near(ux, uz, 0.1) ? dt : -dt) * 1.4, 0, 1); const front = 1 - 0.28 * u.file; u.onDry = !icy && groundAt(ux, uz) > waterY + 0.0006;
      const scale = S * (1 - u.hidden);
      if (u.plane && craft) fly(craft, u, { sound: sfx, dt, time, ux, uz, size: 1 - u.hidden, gravity: G, ground: (x, z) => (Math.abs(x) < R && Math.abs(z) < R ? groundAt(x, z) : 0), target: phase > 0 && u.enemy && u.enemyDist < 1.5 ? { x: u.enemy.cx ?? bx(u.enemy.x), z: u.enemy.cz ?? bz(u.enemy.y) } : null,
        bomb: (x, y, z, vx, vy, vz) => sim.projectiles.push({ kind: 'shell', bomb: true, x, y, z, vx, vy, vz, side: u.side, bounces: 0, stuck: 0, age: 0 }) });
      if (u.lift && craft) flyOver(craft, u, liftEnv);
      if (u.boats && craft) sailBoats(craft, u, ux, uz, { sound: sfx, others: afloatNow, dt, time, waterY, size: 1 - u.hidden, wet: (x, z) => Math.abs(x) < R * 0.985 && Math.abs(z) < R * 0.985 && heightFn(x / R, -z / R) < waterY - 0.0008, foam: (x, y, z, vx, vz) => smoke.spawn(x, y, z, { vx, vy: 0.004, vz, color: [0.88, 0.93, 0.96], size: 0.006, grow: 0.018, life: 1.3, alpha: 0.4 }) });
      for (const f of u.figs) {
        if (f.type === 'ship') { sail(u, f, ux, uz, cs, sn, dt, time); continue; }
        if (f.type === 'plane') continue;
        const set = setsRef.current[f.mesh];
        const m = set ? null : meshRefs.current[f.mesh];
        if (!set && (!m || f.index === undefined)) continue;
        // In the tower or on the neck: he goes where the beast goes. Placed before him in the list, it has moved already.
        if (f.mount && !f.rb) {
          if (!f.mount.M4) continue;
          const b = f.mount; GV.set(f.seat[0] * ELE_S, f.seat[1] * ELE_S, f.seat[2] * ELE_S).applyMatrix4(b.M4); f.wx = GV.x; f.wy = GV.y; f.wz = GV.z; f.wallH = 1; f.vx = f.vz = 0; f.px = null;
          f.yawW = (b.yawW || 0) - f.turn; tmpM.compose(GV, tmpQ.setFromAxisAngle(UPV, f.yawW), tmpS.setScalar(scale)); place(set, m, f, u, tmpM, dt, scale > 0 && f.alive); continue;
        }
        // A man who has pulled the trigger this frame: muzzle flash, smoke, recoil.
        if (f.fireAt && time >= f.fireAt) { f.fireAt = 0; if (f.alive && u.hidden < 0.5) muzzle(u, f); }
        // Formation offset in the unit's frame (+z forward), rotated to the world.
        let ox = (f.ox + f.jx) * (f.type === 'gun' || f.type === 'crew' ? 1 : front), oz = f.oz + f.jz;
        if (u.broken > 0) { ox += f.sx * 0.09 * u.broken; oz -= f.sz * 0.12 * u.broken; }
        // Facing angle a: local +z maps to world (sin a, -cos a) in x/z because board y is −z.
        let wx = ux + ox * cs + oz * sn;
        let wz = uz - (oz * cs - ox * sn);
        f.wallH = 0;
        let turn = f.turn || 0, stay = f.type === 'gun' || f.type === 'crew';
        if (f.type === 'gun') { // guns are not carried off in a rout: they stay where they were served
          if (u.broken > 0.3) { f.left ||= { x: f.px ?? wx, z: f.pz ?? wz, facing: u.facing }; wx = f.left.x; wz = f.left.z; } else { f.left = null; wx = ux + f.ox * cs; wz = uz + f.ox * sn; }
        } else if (f.piece) {
          // Serving the piece: after a shot the man with the rammer steps to the muzzle, sponges and rams.
          const p = f.piece, t = time - p.shotT; f.work = 0;
          if (f.role === 'ram' && p.alive && u.broken < 0.3 && t > 1.1 && t < 3.9 && !u.moving) {
            const K = GUN_S * S, out = p.g.muzzle[2] - p.g.run + 0.75, k = sm(1.1, 1.6, t) * (1 - sm(3.3, 3.9, t)), x = p.ox + 0.5 * K, z = out * K;
            wx += (ux + x * cs + z * sn - wx) * k; wz += (uz + x * sn - z * cs - wz) * k; turn += (2.75 - turn) * k; f.work = t > 1.7 && t < 3.3 ? 1 : 0;
          } else if (f.role === 'haul') f.work = t >= 0 && t < 0.9 ? 1 : 0;
        }
        if (onWall && !stay) {
          const van = f.oz > -0.005;
          const along = (f.ox + f.jx) * 1.7;
          const inset = van ? 0.004 : 0.03 - f.oz * 0.8;
          wx = onWall.px + onWall.tx * along + onWall.ix * inset;
          wz = onWall.pz + onWall.tz * along + onWall.iz * inset;
          if (wp) { const up = wp.stand(wx, wz, van, stood); wx = stood.x; wz = stood.z; if (up) f.wallH = Math.max(1e-4, stood.y - groundAt(wx, wz)); }
        }
        if (ring || f.pk > 0) {
          f.pk = Math.max(0, Math.min(1, (f.pk ?? 1) + (ring ? dt : -dt) * 0.8)); const q = u.posts?.[u.figs.indexOf(f)];
          if (q) { const k = f.pk * f.pk * (3 - 2 * f.pk); wx += (bx(q[0]) - wx) * k; wz += (bz(q[1]) - wz) * k; turn += wrapA(u.facing - q[2] - turn) * k; if (wp?.stand(wx, wz, true, stood)) { wx += (stood.x - wx) * k; wz += (stood.z - wz) * k; f.wallH = Math.max(0, stood.y - groundAt(wx, wz)) * k; } }
        } else f.pk = 0;
        if (u.surge && f.alive) { wx += u.surge[0] * (f.oz > -0.03 ? 1 : 0.6); wz += u.surge[1] * (f.oz > -0.03 ? 1 : 0.6); }

        // At blows: he goes where his fight is; the ranks behind keep up with the line.
        f.slx = wx; f.slz = wz;
        if (f.foe && f.alive) { if (f.tx != null) { wx = f.tx; wz = f.tz; } } else if (u.adv && f.type !== 'gun' && !f.wallH) { wx += u.adv[0]; wz += u.adv[1]; }
        if (f.type !== 'ship') { const L = R * 0.984; wx = wx > L ? L : wx < -L ? -L : wx; wz = wz > L ? L : wz < -L ? -L : wz; } // nobody beyond the board's rim
        // A halted formation astride a bank closes up on the dry side; on the march men wade across.
        if ((f.type === 'inf' || f.type === 'arch' || f.type === 'cav' || f.type === 'tank' || f.type === 'ele') && f.alive && !u.boats && !f.wallH && !f.foe) {
          const dry = (k) => groundAt(wx + (ux - wx) * k, wz + (uz - wz) * k) > waterY + 0.0006, top = f.type === 'tank' ? 0.4 : f.type === 'cav' ? 0.7 : 0.92;
          if (f.shy == null) { f.shy = 0; if (u.onDry) while (f.shy < top && !dry(f.shy)) f.shy = Math.min(top, f.shy + 0.1); } // the scene opens with him in place
          const k0 = f.shy;
          if (u.moving || !u.onDry) f.shy = Math.max(0, k0 - dt * 0.8);
          else if (!dry(k0)) f.shy = Math.min(top, k0 + dt * 1.1);
          else if (k0 > 0 && dry(Math.max(0, k0 - 0.12))) f.shy = Math.max(0, k0 - dt * 0.4);
          if (f.shy > 0) { wx += (ux - wx) * f.shy; wz += (uz - wz) * f.shy; }
        }
        if (f.tr) { const w = f.foe && f.face != null ? wrapA(f.face - u.facing + turn) : 0; f.turnH = (f.turnH || 0) + wrapA(w - (f.turnH || 0)) * Math.min(1, dt * (f.type === 'cav' ? 4 : 8)); turn -= f.turnH; }

        // ---- Ragdoll: integrate the fall, render the figure lying where physics leaves it ----
        if (f.rb) {
          const rb = f.rb;
          if (rb.man) {
            // men on a wall drop to the ground below it; the limbs are posed by the ragdoll
            const gy = groundAt(rb.x, rb.z);
            if (rb.y > gy) { rb.vy -= G * dt; rb.y = Math.max(gy, rb.y + rb.vy * dt); }
            f.wx = rb.x; f.wy = rb.y; f.wz = rb.z;
            tmpM.compose(tmpV.set(rb.x, rb.y, rb.z), tmpQ.setFromAxisAngle(UPV, rb.yaw), tmpS.setScalar(S));
            place(set, m, f, u, tmpM, dt);
            continue;
          }
          if (!rb.rest) {
            rb.vy -= G * dt;
            rb.x += rb.vx * dt; rb.y += rb.vy * dt; rb.z += rb.vz * dt;
            if (Math.abs(rb.x) > R * 0.99) { rb.x = Math.sign(rb.x) * R * 0.99; rb.vx = 0; } if (Math.abs(rb.z) > R * 0.99) { rb.z = Math.sign(rb.z) * R * 0.99; rb.vz = 0; }
            const gy = groundAt(rb.x, rb.z);
            if (rb.y <= gy) {
              rb.y = gy;
              rb.vy = rb.vy < -0.08 ? -rb.vy * 0.28 : 0;
              const fr = Math.max(0, 1 - dt * 7);
              rb.vx *= fr; rb.vz *= fr;
            }
            // Inverted pendulum about the feet: gravity accelerates the topple, the ground stops it.
            const big = f.type === 'ele', lie = big ? 1.36 : 1.5; rb.tv += (big ? 14 : 110) * Math.sin(rb.tilt) * dt;
            rb.tilt += rb.tv * dt;
            if (rb.tilt >= lie) { rb.tilt = lie; rb.tv = Math.abs(rb.tv) > 1.5 && !big ? -rb.tv * 0.22 : 0; }
            rb.yaw += rb.spin * dt; rb.spin *= Math.max(0, 1 - dt * 3);
            if (rb.vy === 0 && Math.hypot(rb.vx, rb.vz) < 0.002 && rb.tilt >= lie - 0.01 && Math.abs(rb.tv) < 0.05) rb.rest = true;
          }
          f.wx = rb.x; f.wy = rb.y; f.wz = rb.z;
          // A horse goes down on its side; a man pitches over about his feet.
          if (f.type === 'cav' || f.type === 'ele') tmpE.set(0, rb.dir + rb.yaw, (rb.roll >= 0 ? 1 : -1) * rb.tilt, 'YXZ');
          else tmpE.set(rb.tilt, rb.dir + rb.yaw, rb.roll * Math.min(1, rb.tilt), 'YXZ');
          tmpQ.setFromEuler(tmpE);
          if ((set || f.type === 'ele') && rb.tilt > 0.6) {
            // Lying bodies settle onto the slope of the ground under them.
            const e = 0.006, k = Math.min(1, (rb.tilt - 0.6) / 0.9);
            upN.set(groundAt(rb.x - e, rb.z) - groundAt(rb.x + e, rb.z), 2 * e, groundAt(rb.x, rb.z - e) - groundAt(rb.x, rb.z + e)).normalize();
            alignQ.setFromUnitVectors(UPV, upN);
            tmpQ.premultiply(alignQ.slerp(QI, 1 - k));
          }
          tmpM.compose(tmpV.set(rb.x, rb.y + (f.type === 'ele' ? Math.sin(rb.tilt) * 0.62 * ELE_S * S : 0.0008), rb.z), tmpQ, tmpS.setScalar(S));
          place(set, m, f, u, tmpM, dt);
          continue;
        }

        // Troops taken by sea: riding in their boat, or on their way out of it or to it.
        if (f.canopy && craft) spill(craft, f, liftEnv);
        const sea = !f.alive || !craft ? null : f.drop ? falling(craft, u, f, liftEnv) : u.boats ? aboard(u, u.figs.indexOf(f), f, time) : null, ride = sea?.sit ? sea.y : null;
        if (f.drop && !f.drop.gone) { f.wx = ux; f.wz = uz; f.wy = groundAt(ux, uz); continue; } // still in the aircraft
        if (sea?.hold) { wx += u.boats.hx - ux; wz += u.boats.hz - uz; } else if (sea) { wx = sea.x; wz = sea.z; }
        if (ride !== null) { f.px = wx; f.pz = wz; f.vx = f.vz = 0; }
        // ---- Living bodies: sprung to their formation slot, pushed about by collisions ----
        if (PHYS.has(f.type) && f.alive && ride === null) {
          const afoot = solid && !f.wallH && !(f.wallE > 0.004); let q = afoot && solid.out(wx, wz); if (q) { wx = q.x; wz = q.z; } // his place is in the street, not in the house
          if (f.px == null) { f.px = wx; f.pz = wz; }
          const k = K_SLOT * (u.broken > 0.5 ? 0.3 : 1) * (u.grip || 1);
          f.vx += ((wx - f.px) * k - f.vx * D_SLOT) * dt;
          f.vz += ((wz - f.pz) * k - f.vz * D_SLOT) * dt;
          f.px += f.vx * dt; f.pz += f.vz * dt;
          const rim = R * 0.99; if (f.px > rim || f.px < -rim) { f.px = Math.sign(f.px) * rim; f.vx = 0; } if (f.pz > rim || f.pz < -rim) { f.pz = Math.sign(f.pz) * rim; f.vz = 0; }
          // A building stops him: he goes along it. Only one who is held up for good is let through, by the door.
          q = afoot && solid.out(f.px, f.pz);
          if (!q) f.held = 0;
          else if ((f.held || 0) < 1.2 || Math.hypot(wx - f.px, wz - f.pz) < 0.02) {
            const nx = q.x - f.px, nz = q.z - f.pz, l = Math.hypot(nx, nz) || 1, into = Math.min(0, (f.vx * nx + f.vz * nz) / l), e = Math.min(1, dt * 14);
            f.vx -= (into * nx) / l; f.vz -= (into * nz) / l; f.px += nx * e; f.pz += nz * e; f.held = (f.held || 0) + dt;
          }
          wx = f.px; wz = f.pz;
        }
        let wy;
        if (f.type === 'ship') wy = waterY + Math.sin(time * 1.6 + f.ph) * 0.0015 - f.sink * 0.03;
        else wy = ride ?? groundAt(wx, wz) + (f.alive ? (f.wallE = f.wallE == null ? f.wallH || 0 : f.wallE + ((f.wallH || 0) - f.wallE) * Math.min(1, dt * 6)) : 0); // up and down the stairs, not in a jump
        const wreck = !f.alive && f.wreck;
        if (wreck) { wx = wreck.x; wz = wreck.z; wy = groundAt(wx, wz) - 0.0012; }
        f.wx = wx; f.wy = wy; f.wz = wz;
        let s = f.alive || wreck || f.sink > 0 ? scale : 0;
        if (f.sink > 0 && f.sink < 1) f.sink = Math.min(1, f.sink + dt * 0.15);
        if (f.sink >= 1) s = 0;
        const bob = u.moving && f.type !== 'ship' && f.type !== 'fort' && f.type !== 'gun' && f.type !== 'ele' ? Math.abs(Math.sin(time * (f.type === 'cav' ? 14 : 9) + f.ph)) * (f.type === 'cav' ? 0.003 : 0.0018) : 0;
        const yaw = ride !== null ? sea.yaw + f.yaw * 0.4 : wreck ? wreck.facing + wreck.yaw : f.left ? f.left.facing : u.facing - (u.broken > 0.3 ? 0 : turn) + (f.type === 'gun' ? 0 : f.yaw * (u.broken > 0 ? 3 * u.broken : 0.15));
        // Lean into the push: bodies shoved backwards tilt, chargers lean forward.
        const lean = f.type === 'gun' ? 0 : f.type === 'tank' || f.type === 'ele' ? THREE.MathUtils.clamp((f.vx * Math.sin(u.facing) - f.vz * Math.cos(u.facing)) * 0.25, -0.035, 0.035) : PHYS.has(f.type) ? THREE.MathUtils.clamp((f.vx * Math.sin(u.facing) - f.vz * Math.cos(u.facing)) * 2.2, -0.35, 0.35) : 0;
        const rr = f.type === 'cav' && f.alive ? time - (f.rearT ?? -99) : 9; if (f.tr) f.tr.rear = rr < 1.3 ? sm(0, 0.3, rr) * (1 - sm(0.75, 1.3, rr)) : 0;
        if (rr < 1.3) wy += Math.sin(0.62 * f.tr.rear) * 0.55 * MAN; // up on his hind legs
        tmpE.set(f.sink * 0.5 + lean - (rr < 1.3 ? 0.62 * f.tr.rear : 0), Math.PI - yaw, f.type === 'ship' ? Math.sin(time * 1.1 + f.ph) * 0.03 + f.sink * 0.6 : wreck ? wreck.roll : 0, 'YXZ');
        tmpQ.setFromEuler(tmpE);
        f.yawW = Math.PI - yaw;
        tmpM.compose(tmpV.set(wx, wy + (set || wreck ? 0 : bob), wz), tmpQ, tmpS.setScalar(s));
        if (f.type === 'gun') placeGun(m, f, u, s); else place(set, m, f, u, tmpM, dt, s > 0);
        if (f.sink > 0 && f.sink < 1 && Math.random() < dt * 8) smoke.spawn(wx, wy + 0.02, wz, { vy: 0.02, color: [0.2, 0.18, 0.16], size: 0.02, grow: 0.04, life: 4, alpha: 0.5 });
      }
      const lab = labelRefs.current[u.un.id];
      // The label belongs to the men or ships themselves: their middle, a little above the tallest.
      let midX = 0, midZ = 0, topY = -9, live = 0;
      for (const f of u.figs) { if (!f.alive || f.wx == null) continue; const X = f.ship ? f.px ?? f.wx : f.wx, Z = f.ship ? f.pz ?? f.wz : f.wz; midX += X; midZ += Z; live++; topY = Math.max(topY, f.wy + (f.ship ? f.ship.top * f.K * (f.ship.steel ? 0.9 : 0.72) : 0.05)); }
      if (live) { midX /= live; midZ /= live; } else { midX = u.cx ?? ux; midZ = u.cz ?? uz; topY = groundAt(midX, midZ) + 0.05; }
      if (u.plane && u.air) { midX = u.air.cx; midZ = u.air.cz; topY = groundAt(midX, midZ) + PLANES[u.plane].alt + (PLANES[u.plane].tied ? 0.2 : 0.07); }
      if (lab) { lab.position.set(midX, topY, midZ); const it = labels.items.get(u.un.id); if (it) { it.at.copy(lab.position); it.off = u.hidden > 0.5; it.dim = live ? 1 : 0.45; } }
      u.cx = midX; u.cy = groundAt(midX, midZ) + 0.01; u.cz = midZ;
    }
    // Hover pick: the formation whose centre is nearest the pointer on screen (within ~60 px).
    {
      let best = null, bd = 60 * 60;
      if (pointerIn.current && rootRef.current) {
        const w = state.size.width / 2, h = state.size.height / 2;
        for (const u of units) {
          if (u.hidden > 0.5 || u.cx == null) continue;
          tmpV.set(u.cx, u.cy, u.cz); rootRef.current.localToWorld(tmpV); tmpV.project(state.camera);
          if (tmpV.z > 1) continue;
          const dx = (tmpV.x - state.pointer.x) * w, dy = (tmpV.y - state.pointer.y) * h, d = dx * dx + dy * dy;
          if (d < bd) { bd = d; best = u.un.id; }
        }
      }
      if (best !== hoverRef.current) { hoverRef.current = best; setHover(best); }
      labels.update(rootRef.current, state.camera, state.size, best, Math.min(0.3, rawDt));
    }
    for (const st of Object.values(setsRef.current)) st.end();
    if (craft) craft.end();
    if (ships) ships.end(time, state.size.height * state.viewport.dpr * 0.5 * state.camera.projectionMatrix.elements[5]);
    for (const t of MESHES) { const m = meshRefs.current[t]; if (m) m.instanceMatrix.needsUpdate = true; }

    // --- crowd collisions: every living body against its neighbours (spatial hash) ---
    {
      const CELL = 0.026;
      const grid = new Map();
      const bodies = [];
      for (const u of units) {
        if (u.hidden > 0.5) continue;
        for (const f of u.figs) if (f.alive && !f.rb && f.px != null && f.abd !== 2) { f.side = u.side; f.bid = bodies.length; bodies.push(f); const key = (Math.floor(f.px / CELL) + 4096) * 8192 + Math.floor(f.pz / CELL) + 4096; (grid.get(key) || grid.set(key, []).get(key)).push(f); }
      }
      let contacts = 0;
      const passes = [1, 1, 2, 3][Math.max(0, qRef.current.physics)];
      for (let pass = 0; pass < passes; pass++) for (const a of bodies) {
        const cx = Math.floor(a.px / CELL), cz = Math.floor(a.pz / CELL);
        const rank = RANK[a.type] || 0, reach = rank === 2 ? 4 : rank ? 2 : 1; // a tank reaches over several cells, a horse over two
        const hc = rank === 1 ? Math.sin(a.yawW ?? 0) * HALF : 0, hs = rank === 1 ? Math.cos(a.yawW ?? 0) * HALF : 0;
        for (let i = -reach; i <= reach; i++) for (let j = -reach; j <= reach; j++) {
          const cellList = grid.get((cx + i + 4096) * 8192 + cz + j + 4096);
          if (!cellList) continue;
          for (const b of cellList) {
            const rb = RANK[b.type] || 0; if (b === a || rb > rank || (rb === rank && b.bid < a.bid)) continue; // each pair once, the bigger body first
            let dx = b.px - a.px, dz = b.pz - a.pz;
            if (rank === 1) { // a horse is long: measure from the nearest point of his back
              const t = Math.max(-1, Math.min(1, (dx * hc + dz * hs) / (HALF * HALF))); dx -= hc * t; dz -= hs * t;
              if (rb === 1) { const bx = Math.sin(b.yawW ?? 0) * HALF, bz = Math.cos(b.yawW ?? 0) * HALF, q = Math.max(-1, Math.min(1, -(dx * bx + dz * bz) / (HALF * HALF))); dx += bx * q; dz += bz * q; }
            }
            const r = a.rad + b.rad;
            const d2 = dx * dx + dz * dz;
            if (d2 >= r * r || d2 < 1e-12) continue;
            const d = Math.sqrt(d2), nx = dx / d, nz = dz / d;
            const wa = 1 / a.mass, wb = 1 / b.mass;
            const corr = ((r - d) / (wa + wb)) * 0.7;
            a.px -= nx * corr * wa; a.pz -= nz * corr * wa;
            b.px += nx * corr * wb; b.pz += nz * corr * wb;
            const vn = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz;
            if (vn < 0) {
              const jn = (-(1.2) * vn) / (wa + wb);
              a.vx -= jn * wa * nx; a.vz -= jn * wa * nz;
              b.vx += jn * wb * nx; b.vz += jn * wb * nz;
            }
            if (a.side !== b.side && pass === 0) contacts++;
          }
        }
      }
      sim.contacts = contacts;
    }

    // --- combat ---
    const blows = [];
    if (!fighting) for (const u of sim.units) u.meleeT = 0; // the armies stand deployed: nobody is at blows yet
    if (fighting) {
      for (const u of units) {
        if (u.hidden > 0.3 || u.broken > 0.3 || !u.enemy) continue;
        const d = u.enemyDist, en = u.enemy;
        u.cool -= dt;
        const style = sim.style;
        const k = u.kind;
        const enemyShips = en.kind === 'ship';
        if (u.cool <= 0) {
          if (k === 'ship' && u.fleet.fire) u.cool = 1; // fireships carry no fight but their fire
          else if (k === 'ship' && u.fleet.weapon === 'arrow') { if (d < 0.5) { fire(u, en, 'arrow'); u.cool = 1.3 + Math.random() * 0.6; } else u.cool = 0.4; }
          else if (k === 'ship' && d < (u.fleet.weapon === 'shell' ? 1.15 : 0.7)) { fire(u, en, 'broadside'); u.cool = (u.fleet.weapon === 'shell' ? 1.1 : 1.6) + Math.random(); }
          else if (k === 'art' && d < 1.4 && !enemyShips) { u.cool = fireGun(u, en) ? (sim.year > 1880 ? 0.7 : 1.3) + Math.random() * 0.9 : 0.3; }
          else if (k === 'armor' && d < 0.8) { fire(u, en, 'tank'); u.cool = 1.1 + Math.random() * 0.8; }
          else if (k === 'fort' && d < 0.7) { fire(u, en, sim.year >= 1450 ? 'ball' : 'arrow'); u.cool = 2 + Math.random(); }
          else if (k === 'cav' && (u.ele ? u.f.type === 'ele' : u.horseArch) && d < 0.65 && d >= (u.ele ? 0 : 0.13) && !enemyShips && en.kind !== 'fort') { fire(u, en, 'arrow'); u.cool = 1.2 + Math.random() * 0.6; }
          else if (k === 'arch' && d < 0.65) {
            if (sim.year < 1500) { fire(u, en, 'arrow'); u.cool = 1.4 + Math.random() * 0.6; } else { volley(u, en); u.cool = 2 + Math.random(); }
          } else if ((k === 'inf' || k === 'air') && style !== 'ancient' && d < 0.32 && !enemyShips) { volley(u, en); u.cool = (style === 'modern' ? 0.8 : 2.4) + Math.random(); }
          else u.cool = 0.4;
        }
        // Fire at sea: a fireship among the enemy, or the dromon's siphon, sets hulls alight.
        if (u.fleet && (u.fleet.fire || u.fleet.siphon) && enemyShips) for (const f of u.figs) {
          if (!f.alive || f.hd == null) continue;
          let t = null, bd = u.fleet.fire ? 0.16 : 0.34; for (const e of en.figs) if (e.alive && e.px != null) { const q = Math.hypot(e.px - f.px, e.pz - f.pz); if (q < bd) { bd = q; t = e; } }
          if (!t) continue;
          if (u.fleet.siphon) { const p = gunAt(f, t.px, t.pz, false), l = Math.hypot(t.px - p[0], t.pz - p[2]) || 1, vx = ((t.px - p[0]) / l) * 0.3, vz = ((t.pz - p[2]) / l) * 0.3; if (Math.sin(time * 0.9 + f.ph) > 0.1) for (let i = 0; i < 2; i++) glow.spawn(p[0], p[1], p[2], { vx: vx + (Math.random() - 0.5) * 0.05, vy: 0.02 + (Math.random() - 0.5) * 0.03, vz: vz + (Math.random() - 0.5) * 0.05, color: [1, 0.5, 0.12], size: 0.009, grow: 0.03, life: 0.45 + Math.random() * 0.3, alpha: 0.8, drag: 0.9 }); }
          if (Math.random() < dt * 0.22) { t.burn = 1; t.hp -= 2; heat(t.px, waterY, t.pz, 2); if (t.hp <= 0) kill(en, t); }
        }
        // Hooves: the drumming of a cavalry charge as it closes, before the lines meet.
        if (k === 'cav' && !u.ele && u.moving && d < 0.75 && d >= 0.13 && en.kind !== 'ship') {
          u.hoofT = (u.hoofT || 0) - dt;
          if (u.hoofT <= 0) { const lf = liveFigs(u); if (lf.length) sfx('hooves', lf[0].wx, lf[0].wy, lf[0].wz, Math.min(6, lf.length)); u.hoofT = 0.85; }
        } else if (k !== 'cav' || d >= 0.75) u.hoofT = 0;
        if (d >= 0.13) u.meleeT = 0;
        // Boarding: hulls locked together, men fighting across the decks (swords, pikes, arquebuses).
        if (k === 'ship' && !(enemyShips && d < 0.13 && sim.boarding)) u.meleeT = 0;
        if (k === 'ship' && enemyShips && d < 0.13 && sim.boarding) {
          u.meleeT += dt;
          const mx = (bx(u.x) + bx(en.x)) / 2, mz = (bz(u.y) + bz(en.y)) / 2, my = waterY + 0.02;
          if (sim.year < 1700 && Math.random() < dt * 5) glow.spawn(mx + (Math.random() - 0.5) * 0.08, my, mz + (Math.random() - 0.5) * 0.08, { vy: 0.05, color: [1, 0.9, 0.6], size: 0.006, life: 0.15, alpha: 1 });
          heat(mx, my, mz, dt * 6);
          if (Math.random() < dt * 0.35) { const t = liveFigs(en); if (t.length) { const f = t[Math.floor(Math.random() * t.length)]; f.hp -= 1; if (f.hp <= 0) kill(en, f); } }
          if (u.meleeT < dt * 1.5) sfx('shout', mx, my, mz, u.side);
          sfx('melee', mx, my, mz, 3);
          if (sim.year >= 1500 && Math.random() < dt * 0.8) sfx('volley', mx, my, mz, 3);
        }
        // Melee when formations touch.
        if ((k === 'inf' || k === 'cav' || k === 'arch' || k === 'air') && d < 0.13 && en.kind !== 'ship' && en.kind !== 'fort') {
          u.meleeT += dt;
          const duel = DUEL.has(en.kind) && !u.ele && !en.ele && !u.manned && !en.manned && en.hidden < 0.3; if (duel && !blows.some(([a, b]) => a === en && b === u)) blows.push([u, en]);
          const mx = (bx(u.x) + bx(en.x)) / 2, mz = (bz(u.y) + bz(en.y)) / 2;
          if (Math.random() < dt * (duel ? 6 : 14)) {
            const jx = mx + (Math.random() - 0.5) * 0.1, jz = mz + (Math.random() - 0.5) * 0.1;
            smoke.spawn(jx, groundAt(jx, jz) + 0.005, jz, { vx: (Math.random() - 0.5) * 0.03, vy: 0.012, vz: (Math.random() - 0.5) * 0.03, color: [0.55, 0.47, 0.36], size: 0.02, grow: 0.03, life: 2.5, alpha: 0.35 });
          }
          if (!duel && sim.year < 1700 && Math.random() < dt * 6) glow.spawn(mx + (Math.random() - 0.5) * 0.08, groundAt(mx, mz) + 0.02, mz + (Math.random() - 0.5) * 0.08, { vy: 0.05, color: [1, 0.9, 0.6], size: 0.006, life: 0.15, alpha: 1 });
          heat(mx, groundAt(mx, mz), mz, dt * 6);
          if (!duel && Math.random() < dt * (k === 'cav' ? 1.6 : 1.0)) {
            const t = liveFigs(en);
            if (t.length) { const dxm = bx(en.x) - bx(u.x), dzm = bz(en.y) - bz(u.y), dm = Math.hypot(dxm, dzm) || 1; kill(en, t[Math.floor(Math.random() * t.length)], { x: (dxm / dm) * (k === 'cav' ? 0.22 : 0.08), z: (dzm / dm) * (k === 'cav' ? 0.22 : 0.08), y: u.ele ? 0.22 : k === 'cav' ? 0.05 : 0 }); }
          }
          if (u.meleeT < dt * 1.5 && k === 'cav') sfx(u.ele ? 'elephant' : 'charge', mx, groundAt(mx, mz), mz);
          if (u.meleeT < dt * 1.5) sfx('shout', bx(u.x), groundAt(bx(u.x), bz(u.y)), bz(u.y), u.side);
          if (!duel) sfx('melee', mx, groundAt(mx, mz), mz, k === 'cav' ? 3 : 2);
        }
      }
    }
    sim.melee.step(dt, time, units, blows, {
      kill: (u, f, imp) => { kill(u, f, imp); return !f.alive; },
      clash: (x, y, z, kind) => {
        const steel = sim.year < 1900;
        if (kind === 'block' && steel && Math.random() < 0.6) for (let k = 0; k < 3; k++) glow.spawn(x, y, z, { vx: (Math.random() - 0.5) * 0.12, vy: 0.03 + Math.random() * 0.08, vz: (Math.random() - 0.5) * 0.12, color: [1, 0.82, 0.5], size: 0.0008, life: 0.16, alpha: 1 });
        if (kind === 'crash' || kind === 'hit') { const gy = groundAt(x, z); for (let k = 0; k < (kind === 'crash' ? 6 : 1); k++) smoke.spawn(x + (Math.random() - 0.5) * 0.02, gy + 0.003, z + (Math.random() - 0.5) * 0.02, { vx: (Math.random() - 0.5) * 0.06, vy: 0.012 + Math.random() * 0.015, vz: (Math.random() - 0.5) * 0.06, color: [0.55, 0.47, 0.36], size: 0.01, grow: 0.028, life: 1.6, alpha: 0.32, drag: 1.4 }); }
        heat(x, y, z, kind === 'crash' ? 1 : 0.25);
        sfx(kind === 'block' ? 'clang' : kind === 'crash' ? 'crash' : 'hit', x, y, z);
      },
    });

    // --- projectiles (ballistics with gravity, ricochet, impacts) ---
    const ps = sim.projectiles;
    let ai = 0, bi = 0;
    for (let i = ps.length - 1; i >= 0; i--) {
      const p = ps[i];
      p.age += dt;
      if (p.kind === 'bullet') {
        // Rifle and machine-gun fire: a fast tracer to a figure of the target unit.
        const t = p.aimAt && liveFigs(p.aimAt);
        if (!t || !t.length || p.age > 0.25) { ps.splice(i, 1); continue; }
        const f = t[Math.floor((p.x * 1e4) % t.length + t.length) % t.length];
        const k2 = p.age / 0.25;
        const x = p.x + (f.wx - p.x) * k2, y = p.y + (f.wy + 0.015 - p.y) * k2, z = p.z + (f.wz - p.z) * k2;
        if (arrowRef.current && ai < 400) {
          tmpQ.setFromUnitVectors(ZV, tmpV.set(f.wx - p.x, f.wy - p.y, f.wz - p.z).normalize());
          tmpM.compose(tmpV.set(x, y, z), tmpQ, tmpS.set(1.4, 1.4, 2.6));
          arrowRef.current.setMatrixAt(ai++, tmpM);
        }
        continue;
      }
      if (p.stuck > 0) {
        p.stuck -= dt;
        if (p.stuck <= 0) { ps.splice(i, 1); continue; }
      } else {
        p.vy -= G * dt;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        if (Math.abs(p.x) > R * 1.2 || Math.abs(p.z) > R * 1.2 || p.age > 8) { ps.splice(i, 1); continue; }
        const gy = groundAt(p.x, p.z);
        const onWater = gy <= waterY + 1e-4;
        if (p.y <= gy) {
          p.y = gy;
          if (p.kind === 'arrow') {
            const sp = Math.hypot(p.vx, p.vz) || 1;
            impactKill(p.x, p.y, p.z, 0.009, 0.45, p.side, 0.08, 0, [p.vx / sp, p.vz / sp]);
            p.stuck = 2.5;
          } else if (p.kind === 'shell' || p.kind === 'tank') {
            const big = p.kind === 'shell';
            if (big) sfx('impact', p.x, p.y, p.z);
            glow.spawn(p.x, p.y + 0.008, p.z, { color: [1, 0.65, 0.25], size: big ? 0.09 : 0.05, life: 0.2, alpha: 1 });
            for (let k = 0; k < (big ? 10 : 5); k++) smoke.spawn(p.x, p.y + 0.005, p.z, { vx: (Math.random() - 0.5) * 0.05, vy: 0.03 + Math.random() * 0.05, vz: (Math.random() - 0.5) * 0.05, color: onWater ? [0.85, 0.9, 0.95] : [0.3, 0.26, 0.22], size: big ? 0.035 : 0.022, grow: 0.06, life: 2.5 + Math.random() * 2, alpha: 0.6 });
            for (let k = 0; k < (big ? 14 : 6); k++) smoke.spawn(p.x, p.y + 0.004, p.z, { vx: (Math.random() - 0.5) * 0.25, vy: 0.2 + Math.random() * 0.35, vz: (Math.random() - 0.5) * 0.25, color: onWater ? [0.9, 0.95, 1] : [0.22, 0.17, 0.12], size: 0.006, life: 1.4, alpha: 0.9, gravity: G, drag: 0.2 });
            impactKill(p.x, p.y, p.z, big ? 0.035 : 0.018, 0.75, p.side, big ? 0.35 : 0.2, big ? 0.9 : 0.45);
            ps.splice(i, 1);
            continue;
          } else {
            // Roundshot: first graze, then ricochet along the ground losing energy.
            for (let k = 0; k < 4; k++) smoke.spawn(p.x, p.y + 0.003, p.z, { vx: (Math.random() - 0.5) * 0.04, vy: 0.02 + Math.random() * 0.03, vz: (Math.random() - 0.5) * 0.04, color: onWater ? [0.92, 0.95, 1] : [0.5, 0.42, 0.32], size: 0.016, grow: 0.03, life: 1.8, alpha: 0.5 });
            if (onWater) {
              const nSplash = Math.round(8 * [0, 0.5, 1, 1.6, 2.4][qRef.current.waterFx + 1]);
              for (let k = 0; k < nSplash; k++) smoke.spawn(p.x, p.y, p.z, { vx: (Math.random() - 0.5) * 0.06, vy: 0.25 + Math.random() * 0.2, vz: (Math.random() - 0.5) * 0.06, color: [0.9, 0.95, 1], size: 0.006, life: 1, alpha: 0.9, gravity: G, drag: 0.1 });
              impactKill(p.x, p.y, p.z, 0.012, 0.5, p.side);
              ps.splice(i, 1);
              continue;
            }
            { const sp = Math.hypot(p.vx, p.vz) || 1; impactKill(p.x, p.y, p.z, 0.014, 0.7, p.side, 0.3, 0.2, [p.vx / sp, p.vz / sp]); }
            p.bounces++;
            if (p.bounces > 2) { ps.splice(i, 1); continue; }
            p.vy = Math.abs(p.vy) * 0.32; p.vx *= 0.62; p.vz *= 0.62;
            p.y = gy + 0.0005;
          }
        } else if (p.kind === 'broadside') {
          // Shot at ships: test hulls in flight.
          for (const u of sim.units) {
            if (u.side === p.side || u.kind !== 'ship') continue;
            for (const f of u.figs) {
              if (!f.alive) continue;
              const hx = p.x - f.wx, hz = p.z - f.wz, hs = Math.sin(f.hd || 0), hc = -Math.cos(f.hd || 0);
              if (f.ship && Math.abs(hx * hs + hz * hc) < f.ship.len * f.K * 0.5 && Math.abs(hx * hc - hz * hs) < f.ship.beam * f.K * 0.6 && p.y < f.wy + f.ship.top * f.K * 0.45) {
                glow.spawn(p.x, p.y, p.z, { color: [1, 0.7, 0.3], size: 0.02, life: 0.15, alpha: 1 });
                for (let k = 0; k < 3; k++) smoke.spawn(p.x, p.y, p.z, { vy: 0.02, color: [0.5, 0.48, 0.45], size: 0.015, grow: 0.03, life: 2.5, alpha: 0.5 });
                for (let k = 0; k < 4; k++) smoke.spawn(p.x, p.y, p.z, { vx: (Math.random() - 0.5) * 0.2, vy: 0.15 + Math.random() * 0.2, vz: (Math.random() - 0.5) * 0.2, color: [0.35, 0.25, 0.15], size: 0.004, life: 1, alpha: 1, gravity: G, drag: 0.1 });
                if (Math.random() < 0.18) { f.hp -= 1; if (f.hp <= 0) kill(u, f); }
                p.age = 99;
              }
            }
          }
          if (p.age > 50) { ps.splice(i, 1); continue; }
        }
      }
      // Draw.
      if (p.kind === 'arrow') {
        if (arrowRef.current && ai < 400) {
          tmpQ.setFromUnitVectors(ZV, tmpV.set(p.vx, p.vy, p.vz).normalize());
          tmpM.compose(tmpV.set(p.x, p.y, p.z), tmpQ, tmpS.set(1, 1, 1));
          arrowRef.current.setMatrixAt(ai++, tmpM);
        }
      } else if (ballRef.current && bi < 300) {
        tmpM.compose(tmpV.set(p.x, p.y, p.z), tmpQ.identity(), tmpS.setScalar(p.kind === 'tank' ? 0.7 : p.kind === 'broadside' ? 0.2 : p.kind === 'ball' ? 0.55 : p.kind === 'stone' ? 0.9 : 1));
        ballRef.current.setMatrixAt(bi++, tmpM);
        if (p.kind === 'shell' || p.kind === 'tank') smoke.spawn(p.x, p.y, p.z, { color: [0.7, 0.7, 0.7], size: 0.008, grow: 0.012, life: 0.5, alpha: 0.3 });
        else if (p.kind === 'ball') smoke.spawn(p.x, p.y, p.z, { color: [0.55, 0.52, 0.48], size: 0.005, grow: 0.01, life: 0.35, alpha: 0.22 });
      }
    }
    if (arrowRef.current) { arrowRef.current.count = ai; arrowRef.current.instanceMatrix.needsUpdate = true; }
    if (ballRef.current) { ballRef.current.count = bi; ballRef.current.instanceMatrix.needsUpdate = true; }

    // Burning wrecks keep smoking.
    if (Math.random() < dt * 3) {
      for (const u of units) for (const f of u.figs) if (!f.alive && (f.type === 'tank' || (f.type === 'ship' && f.sink < 1)) && Math.random() < 0.15) {
        smoke.spawn(f.wx, f.wy + 0.012, f.wz, { vy: 0.03, vx: 0.005, color: [0.13, 0.12, 0.11], size: 0.02, grow: 0.05, life: 5, alpha: 0.55 });
      }
    }

    smoke.update(dt, groundAt);
    glow.update(dt, groundAt);

    // --- director camera: follows where the fighting is hottest, cutting between shots ---
    const st = useStore.getState();
    const ctl = state.controls;
    if (st.cinematic && ctl && rootRef.current && st.viewMode === 'replay' && performance.now() - director.current.start > 2600) {
      const now = performance.now();
      const dt = Math.min(0.3, rawDt); // camera runs on wall-clock time, even on slow devices
      let wsum = 0, hx = 0, hy = 0, hz = 0;
      for (const h of sim.hot) {
        const age = (now - h.t) / 1000;
        if (age > 5) continue;
        const w = h.w * Math.exp(-age * 0.8);
        wsum += w; hx += h.x * w; hy += h.y * w; hz += h.z * w;
      }
      const dir = director.current;
      if (wsum > 0.05) dir.focus.lerp(tmpV.set(hx / wsum, hy / wsum, hz / wsum), Math.min(1, dt * 0.9));
      else {
        // No fighting yet: both armies, or, while the commentator introduces them, one after the other.
        let n = 0; const c = new THREE.Vector3(), only = dir.shot === 'sideA' ? 'A' : dir.shot === 'sideB' ? 'B' : null;
        for (const u of units) if (u.hidden < 0.5 && (!only || u.side === only)) { c.add(tmpV.set(bx(u.x), groundAt(bx(u.x), bz(u.y)), bz(u.y))); n++; }
        if (n) dir.focus.lerp(c.multiplyScalar(1 / n), Math.min(1, dt * 0.6));
      }
      dir.clock -= dt;
      if (dir.clock <= 0) {
        // New shot: wide establishing, low across the line, along the flank, or high overhead.
        const intro = st.replay?.phase === 0 && wsum <= 0.5;
        const shots = wsum > 0.5 ? ['low', 'flank', 'wide', 'low', 'overhead'] : intro ? ['wide', 'sideA', 'sideB', 'overhead', 'wide'] : ['wide', 'overhead', 'flank'];
        dir.shot = shots[(dir.n++) % shots.length];
        dir.az = Math.random() * Math.PI * 2;
        if (intro && units.length > 1) { // seen from the enemy's side, a little off the line, so that they face the camera
          const m = { A: [0, 0, 0], B: [0, 0, 0] }; for (const u of units) if (u.hidden < 0.5) { const q = m[u.side]; q[0] += bx(u.x); q[1] += bz(u.y); q[2]++; }
          if (m.A[2] && m.B[2]) {
            const dx = m.B[0] / m.B[2] - m.A[0] / m.A[2], dz = m.B[1] / m.B[2] - m.A[1] / m.A[2], ab = Math.atan2(dx, dz);
            dir.az = dir.shot === 'sideA' ? ab + 0.5 : dir.shot === 'sideB' ? ab + Math.PI + 0.5 : ab + Math.PI / 2 - 0.35;
            const q = dir.shot === 'sideA' ? m.A : dir.shot === 'sideB' ? m.B : null;
            if (q) dir.focus.set(q[0] / q[2], dir.focus.y, q[1] / q[2]);
          }
        }
        dir.clock = intro ? 8.5 : dir.shot === 'wide' ? 9 : 6.5;
        dir.cut = true;
      }
      const SH = { sideA: [0.62, 1.2], sideB: [0.62, 1.2], wide: [1.55, 0.95], low: [0.42, 1.28], flank: [0.75, 1.12], overhead: [1.15, 0.45] }[dir.shot];
      dir.az += dt * (dir.shot === 'low' ? 0.12 : 0.06);
      const focusW = rootRef.current.localToWorld(tmpV.copy(dir.focus));
      const dist = SH[0], pol = SH[1];
      const want = new THREE.Vector3(focusW.x + Math.sin(dir.az) * Math.sin(pol) * dist, focusW.y + Math.cos(pol) * dist + 0.05, focusW.z + Math.cos(dir.az) * Math.sin(pol) * dist);
      const k = dir.cut ? 1 : Math.min(1, dt * 1.1);
      if (dir.cut) { dir.cut = false; dir.blend = 0; }
      dir.blend = Math.min(1, dir.blend + dt * 0.8);
      const kk = dir.blend < 1 ? Math.min(1, dt * (0.6 + dir.blend * 1.2)) : k;
      state.camera.position.lerp(want, kk);
      ctl.target.lerp(focusW, Math.min(1, dt * 2));
      state.camera.lookAt(ctl.target);
      ctl.enabled = false;
    } else if (ctl && !ctl.enabled && st.viewMode === 'replay' && !st.cinematic) {
      ctl.enabled = true;
    }
  });

  return (
    <group ref={rootRef} name="board">
      {MESHES.map((t) => counts[t] > 0 && !sets[t] && !herds[t] && (
        <instancedMesh key={t} ref={(m) => { if (m) meshRefs.current[t] = m; }} args={[geos[t], null, counts[t]]} castShadow frustumCulled={false} raycast={noRaycast}>
          <meshStandardMaterial vertexColors roughness={/^(tank|gun)/.test(t) ? 0.62 : 0.75} metalness={/^(tank|gun)/.test(t) ? 0.25 : 0.05} {...(t === 'fort' ? { onBeforeCompile: clothOnly, customProgramCacheKey: clothKey } : /^(tank|gun)/.test(t) ? MACHINE : {})} />
        </instancedMesh>
      ))}
      {Object.entries(herds).map(([k, m]) => <primitive key={k} object={m} />)}
      {craft && craft.objects.map((o, i) => <primitive key={`craft-${i}`} object={o} />)}
      {ships && ships.objects.map((o, i) => <primitive key={`ship-${i}`} object={o} />)}
      {Object.entries(sets).map(([t, st]) => st.objects.map((o, i) => <primitive key={`soldiers-${t}-${i}`} object={o} />))}
      <instancedMesh ref={arrowRef} args={[geos.arrow, null, 400]} frustumCulled={false} raycast={noRaycast}>
        {sim.year > 1880 ? <meshBasicMaterial color="#ffe3a0" toneMapped={false} /> : <meshStandardMaterial vertexColors roughness={0.7} />}
      </instancedMesh>
      <instancedMesh ref={ballRef} args={[geos.ball, null, 300]} frustumCulled={false} raycast={noRaycast}>
        <meshStandardMaterial color="#1b1b1b" roughness={0.4} metalness={0.6} />
      </instancedMesh>
      <primitive object={smoke.points} />
      <primitive object={glow.points} />
      {sim.units.map((u) => (
        <group key={u.un.id} ref={(g) => { if (g) labelRefs.current[u.un.id] = g; }}>
          <Html center zIndexRange={hover === u.un.id ? [60, 50] : [20, 0]} style={{ pointerEvents: 'none' }}>
            <div data-unit-label ref={(el) => labels.set(u.un.id, el, 'unit')} className="relative w-max max-w-[168px] whitespace-normal rounded-[3px] bg-[#0b0f17]/60 px-1.5 py-0.5 text-center text-[11px] font-semibold leading-[1.15] text-white" style={{ opacity: 0, textWrap: 'balance', textShadow: '0 1px 2px #000', borderBottom: `2px solid ${COLORS[u.side === 'A' ? 'sideA' : 'sideB']}` }}>
              {u.un.label}
              <span data-stem aria-hidden="true" className="absolute left-1/2 top-full w-px" style={{ background: `linear-gradient(${COLORS[u.side === 'A' ? 'sideA' : 'sideB']}, transparent)` }} />
              {hover === u.un.id && <UnitCard u={u} battle={battle} />}
            </div>
          </Html>
        </group>
      ))}
    </group>
  );
}

function UnitCard({ u, battle }) {
  const side = u.side === 'A' ? 'sideA' : 'sideB';
  const army = battle?.belligerents?.[side]?.join(', ');
  const leader = unitLeader(u.un.label, battle, u.side);
  const chiefs = battle?.commanders?.[side] || [];
  const total = u.figs.length, alive = u.figs.filter((f) => f.alive).length;
  const kind = u.plane ? (u.plane === 'balloon' ? 'Observation balloon' : 'Aircraft') : u.ele ? 'War elephants with archers in towers' : u.kind === 'cav' && u.horseArch ? 'Horse archers' : KIND_NAME[u.kind] || u.kind;
  const status = u.hidden > 0.5 ? 'Off the field' : u.broken > 0.5 ? 'Broken — falling back' : u.meleeT > 0 ? 'In hand-to-hand fighting' : u.moving ? 'On the move' : u.cool < 0.5 && u.enemyDist < 0.7 ? 'Engaging at range' : 'Holding position';
  const force = battle?.forces?.[side];
  const fmt = (r) => (Array.isArray(r) ? (r[0] === r[1] ? r[0].toLocaleString() : `${r[0].toLocaleString()}–${r[1].toLocaleString()}`) : null);
  return (
    <div className="pointer-events-none absolute left-1/2 top-5 w-[230px] -translate-x-1/2 rounded-md border border-white/15 bg-black/80 p-2.5 text-left text-[11px] font-normal leading-snug text-white/90 shadow-xl" style={{ textShadow: 'none', borderTop: `3px solid ${COLORS[side]}` }}>
      <div className="mb-1 text-[12px] font-semibold text-white">{u.un.label}</div>
      {army && <div><span className="text-white/50">Army: </span>{army}</div>}
      <div><span className="text-white/50">Type: </span>{kind}</div>
      <div><span className="text-white/50">Leader: </span>{leader || <span className="text-white/60">not recorded for this unit</span>}</div>
      {chiefs.length > 0 && <div><span className="text-white/50">Army command: </span>{chiefs.join(', ')}</div>}
      <div><span className="text-white/50">Status: </span>{status}</div>
      <div className="mt-1 flex items-center gap-2"><span className="text-white/50">Strength in replay</span>
        <div className="h-1.5 flex-1 rounded bg-white/15"><div className="h-full rounded" style={{ width: `${Math.round((alive / total) * 100)}%`, background: COLORS[side] }} /></div>
        <span>{Math.round((alive / total) * 100)}%</span></div>
      {fmt(force) && <div className="mt-1 text-[10px] text-white/55">Whole army (sources): {fmt(force)} {battle.forces.unit || 'men'}</div>}
    </div>
  );
}

const tmpA = new THREE.Vector3();
/** A line of advance, painted on the ground as on a staff map: it draws itself out along the way the
 * troops take, lies over every fold of the land, and stops short of the men it points at. */
/** A formation keeps clear of the board's rim, so that no man of it stands beyond. */
const onBoard = (un, [x, y]) => { if (un.kind === 'ship' || un.kind === 'fort') return [x, y]; const m = 0.9; return [Math.max(-m, Math.min(m, x)), Math.max(-m, Math.min(m, y))]; };

function PhaseArrow({ a, heightFn }) {
  const [x1, y1, x2, y2, side] = a;
  const color = side === 'A' ? '#ff8a6b' : '#7fb0ff';
  const { geo, count, end } = useMemo(() => {
    const len = Math.hypot(x2 - x1, y2 - y1) || 1e-3, ux = (x2 - x1) / len, uy = (y2 - y1) / len, L = Math.max(len * 0.55, len - 0.09), bow = len * 0.07;
    const N = Math.max(12, Math.round(L * 46)), head = Math.min(0.085, L * 0.4), pos = [], idx = [];
    const row = (t, w) => { // one cross-section, w its half width
      const d = L * t, o = Math.sin(Math.PI * t) * bow, so = Math.cos(Math.PI * t) * bow * Math.PI / L, tl = Math.hypot(1, so), tx = (ux - uy * so) / tl, ty = (uy + ux * so) / tl;
      const cx = x1 + ux * d - uy * o, cy = y1 + uy * d + ux * o;
      for (const k of [-1, 0, 1]) { const x = cx - ty * w * k, y = cy + tx * w * k; const h = heightFn(x, y); pos.push(bx(x), h < WATER * R ? WATER * R + 0.0005 : h + 0.007, bz(y)); } // over water it lies on the surface, under the boats
    };
    const t1 = 1 - head / L; let rows = 0;
    for (let n = 0; n <= N; n++) { row((n / N) * t1, 0.006 + 0.009 * (n / N)); rows++; }
    for (let n = 0; n <= 8; n++) { row(t1 + (n / 8) * (1 - t1), 0.036 * (1 - n / 8)); rows++; }
    for (let n = 0; n < rows - 1; n++) for (const k of [0, 1]) { const p = n * 3 + k; idx.push(p, p + 3, p + 1, p + 1, p + 3, p + 4); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeBoundingSphere();
    return { geo: g, count: idx.length, end: new THREE.Vector3(...pos.slice(-6, -3)) };
  }, [x1, y1, x2, y2, heightFn]);
  useEffect(() => () => geo.dispose(), [geo]);
  const ref = useRef();
  const drawn = useRef({ k: 0 });
  useEffect(() => {
    const tw = gsap.fromTo(drawn.current, { k: 0 }, { k: 1, duration: 1.8, delay: 0.4, ease: 'power1.inOut' });
    return () => tw.kill();
  }, []);
  // Fades when the camera comes down among the men.
  useFrame(({ camera }) => {
    const m = ref.current; if (!m) return;
    m.parent.localToWorld(tmpA.copy(end));
    const near = THREE.MathUtils.clamp((camera.position.distanceTo(tmpA) - 0.4) / 0.5, 0, 1);
    geo.setDrawRange(0, Math.floor((count / 12) * drawn.current.k) * 12);
    m.material.opacity = 0.62 * near; m.visible = near > 0.01;
  });
  return (
    <mesh ref={ref} geometry={geo} renderOrder={3} raycast={noRaycast}>
      <meshBasicMaterial color={color} transparent opacity={0} depthWrite={false} side={THREE.DoubleSide} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} />
    </mesh>
  );
}

function featureLabelPos(f, heightFn) {
  let p;
  if (f.at) p = f.at;
  else { const pts = f.points || f.poly; p = pts[Math.floor(pts.length / 2)]; }
  return [bx(p[0]), heightFn(p[0], p[1]) + 0.05, bz(p[1])];
}

/** The full diorama, positioned by the parent at the battle's place on the map. */
export default function Diorama(props) {
  // The soldiers' and horses' models come first; the board opens once they are in (or known missing).
  const herd = props.replay.units.some(isElephant);
  const [ready, setReady] = useState(() => figuresReady(props.battle.year) && (!herd || elephantReady()));
  useEffect(() => { let on = true; if (!ready) Promise.all([loadFiguresFor(props.battle.year), herd ? loadElephant() : true]).then(() => on && setReady(true)); return () => { on = false; }; }, [ready, herd, props.battle.year]);
  return ready ? <DioramaBoard {...props} /> : null;
}

/**
 * The sun over the board (see battleLight.js) with sky and ground light. It is the only light that
 * casts, so shade is real shade. The shadow map closes in on what the camera looks at, in three steps.
 */
const REACH = [0.5, 0.92, 1.62];
const lv = { f: new THREE.Vector3(), d: new THREE.Vector3(), r: new THREE.Vector3(), u: new THREE.Vector3() };
function BattleLight({ battle, isMobile }) {
  const L = useMemo(() => battleLight(battle), [battle]);
  const gfx = useStore((s) => s.gfx), n = gfxNumbers(gfx), env = [0.12, 0.18, 0.25, 0.3][n.gi] ?? 0;
  const { scene } = useThree();
  const light = useRef(), root = useRef(), step = useRef(-1);
  useEffect(() => {
    const l = light.current, f = scene.fog, was = f && [f.near, f.far, f.color.getHex()];
    root.current.add(l.target);
    if (f) { [f.near, f.far] = L.fog; f.color.set(L.horizon); }
    return () => { setTerrainBoard(0, 0, 0, 0.04); l.target.removeFromParent(); if (f) { [f.near, f.far] = was; f.color.setHex(was[2]); } };
  }, [scene, L]);
  useFrame(({ camera }) => {
    const l = light.current, g = root.current;
    if (!l || !g) return;
    if (scene.environment) scene.environmentIntensity = env * L.env;
    // Where the view meets the ground, and how far that is.
    g.updateWorldMatrix(true, false); const E = g.matrixWorld.elements, sc = Math.hypot(E[0], E[1], E[2]); setTerrainBoard(E[12], E[14], R * sc * 0.998, E[13] - 0.09 * sc); g.worldToLocal(lv.f.copy(camera.position));
    camera.getWorldDirection(lv.d);
    const dist = Math.min(3, lv.d.y < -0.05 ? Math.max(0, lv.f.y) / -lv.d.y : 3);
    let k = REACH.findIndex((r) => r >= dist * 1.25);
    if (k < 0) k = 2;
    if (k < step.current && REACH[k] < dist * 1.4) k = step.current; // no flicker between two steps
    const r = REACH[k], cam = l.shadow.camera;
    if (k !== step.current) {
      step.current = k;
      cam.left = cam.bottom = -r; cam.right = cam.top = r; cam.near = 0.4; cam.far = 6.5; cam.updateProjectionMatrix();
      l.shadow.normalBias = 0.0011 * r; l.shadow.bias = -0.00012 * r;
    }
    if (k === 2) lv.f.set(0, 0, 0);
    else { lv.f.addScaledVector(lv.d, dist); const m = R * 1.05; lv.f.set(THREE.MathUtils.clamp(lv.f.x, -m, m), 0, THREE.MathUtils.clamp(lv.f.z, -m, m)); }
    // Moved in whole shadow texels, so edges do not crawl as the camera glides.
    const px = (2 * r) / l.shadow.mapSize.x;
    lv.r.set(L.dir.z, 0, -L.dir.x).normalize(); lv.u.crossVectors(L.dir, lv.r);
    const a = lv.f.dot(lv.r), b = lv.f.dot(lv.u);
    lv.f.addScaledVector(lv.r, Math.round(a / px) * px - a).addScaledVector(lv.u, Math.round(b / px) * px - b);
    l.target.position.copy(lv.f); l.position.copy(lv.f).addScaledVector(L.dir, 3.2);
    l.target.updateMatrixWorld();
  });
  return (
    <group ref={root}>
      <directionalLight ref={light} position={L.dir.toArray()} intensity={L.sunI} color={L.sun} castShadow shadow-mapSize={isMobile ? [1024, 1024] : n.shadowSoft >= 3 ? [4096, 4096] : [2048, 2048]} />
      <hemisphereLight args={[L.sky, L.ground, L.skyI]} />
    </group>
  );
}

function DioramaBoard({ replay, battle, phase, isMobile }) {
  const heightFn = useMemo(() => makeHeightFn(replay, battle), [replay, battle]);
  const ph = replay.phases[Math.min(phase, replay.phases.length - 1)];
  const labels = useMemo(() => new LabelLayout(), [replay]);
  return (
    <group>
      <BattleLight battle={battle} isMobile={isMobile} />
      <BoardGround replay={replay} battle={battle} heightFn={heightFn} isMobile={isMobile} />
      <Scenery replay={replay} battle={battle} heightFn={heightFn} isMobile={isMobile} />
      {replay.features.filter((f) => f.type === 'front' && !f.ditch).map((f, i) => (
        <Line key={`f${i}`} points={f.points.map(([x, y]) => [bx(x), heightFn(x, y) + 0.012, bz(y)])} color="#E63946" lineWidth={2.5} dashed dashSize={0.05} gapSize={0.03} renderOrder={10} />
      ))}
      <Html position={[R * 0.93, 0.06, -R * 0.93]} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
        <div className="font-display text-sm font-bold text-gold">N ↑</div>
      </Html>
      {replay.features.filter((f) => f.label).map((f, i) => (
        <Html key={`fl${i}`} position={featureLabelPos(f, heightFn)} center zIndexRange={[15, 0]} style={{ pointerEvents: 'none' }}>
          <div ref={(el) => labels.set(`place-${i}`, el, 'place', featureLabelPos(f, heightFn))} className="whitespace-nowrap font-display text-[11px] italic text-amber-100/80" style={{ textShadow: '0 1px 2px #000' }}>{f.label}</div>
        </Html>
      ))}
      <Forces replay={replay} battle={battle} phase={phase} heightFn={heightFn} isMobile={isMobile} labels={labels} />
      <group key={`arrows-${phase}`}>
        {(ph.arrows || []).map((a, i) => <PhaseArrow key={i} a={a} heightFn={heightFn} />)}
      </group>
    </group>
  );
}
