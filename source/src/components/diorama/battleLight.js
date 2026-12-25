// The light over a replay board: one real sun (or moon) for the battle's date, latitude and recorded
// hour, sky light from above and light thrown back by the ground from below, in the recorded weather.
import * as THREE from 'three';
import { recordedWeather } from '../../utils/weather.js';
import { battleClimate } from '../../utils/battleClimate.js';

const D = Math.PI / 180;

/** Local solar hour of the fighting: from the record where it names a time of day, else mid-morning. */
export function battleHour(text, rise, set) {
  // A night before, a march since dawn or a fight that ran on into the dark do not set the hour.
  const t = text.replace(/nights? before|overnight|since dawn|before dawn|cold nights|night march[^;.]*|(in)?to (the )?(night|dusk|darkness)[^;]*|through the night|worsening at dusk|night rain|night of the landing|late in the morning/g, ' ');
  if (/\bnights?\b|moonlit|full moon/.test(t) && !/morning/.test(t)) return { hour: 22, night: true, moon: /moon/.test(t) };
  if (/\bdawn|sunrise|daybreak/.test(t)) return { hour: rise + 1.2 };
  if (/evening|dusk|sunset/.test(t)) return { hour: set - 1 };
  if (/afternoon/.test(t)) return { hour: Math.min(15.2, set - 1.5) };
  return { hour: Math.max(9.3, rise + 1.5) };
}

/** Direction to the sun: x east, y up, z south. The height is held above `min` so the field stays readable. */
export function battleSun(battle, text) {
  const [, m = 6, d = 15] = String(battle.startDate).split('-').map(Number);
  const day = ((m || 6) - 1) * 30.4 + (d || 15);
  const dec = 23.44 * D * Math.sin(2 * Math.PI * (284 + day) / 365), lat = battle.lat * D;
  const half = Math.acos(THREE.MathUtils.clamp(-Math.tan(lat) * Math.tan(dec), -1, 1)) / D / 15;
  const when = battleHour(text, 12 - half, 12 + half);
  if (when.night) return { ...when, dir: new THREE.Vector3(-0.5, 0.75, 0.55).normalize(), low: 0 };
  const h = (when.hour - 12) * 15 * D;
  const sinA = Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(h);
  const real = Math.asin(THREE.MathUtils.clamp(sinA, -1, 1)), alt = Math.max(real, 24 * D);
  // Horizontal direction: east is minus the hour angle.
  const e = -Math.cos(dec) * Math.sin(h), s = Math.sin(lat) * Math.cos(dec) * Math.cos(h) - Math.cos(lat) * Math.sin(dec), l = Math.hypot(e, s) || 1;
  return { ...when, dir: new THREE.Vector3((e / l) * Math.cos(alt), Math.sin(alt), (s / l) * Math.cos(alt)), low: 1 - THREE.MathUtils.smoothstep(real / D, 6, 32) };
}

const cache = new WeakMap();
/** Everything the board, its sky, trees and grass need to agree on the light. */
export function battleLight(battle) {
  if (cache.has(battle)) return cache.get(battle);
  const w = recordedWeather(battle), { dir, night = false, low } = battleSun(battle, w.text), { arid } = battleClimate(battle);
  const dull = night ? 0 : w.fog ? 0.75 : w.rain ? 0.7 : w.overcast ? 0.6 : w.dust ? 0.35 : w.snow ? 0.3 : 0, snow = w.snow && !night ? 0.62 : 1; // the eye stops down on a white field
  const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t);
  const L = {
    dir, night, low, dull,
    sun: night ? new THREE.Color('#9fb8e6') : mix('#fff3e0', '#ffc27d', low * 0.8).lerp(new THREE.Color('#e4e8ee'), dull),
    sunI: night ? 2.1 : 3.5 * (1 - dull * 0.62) * (1 - low * 0.1) * snow,
    sky: night ? new THREE.Color('#5f7db8') : mix('#bcd2f2', '#d3d8de', dull),
    skyI: night ? 1.15 : (1.05 + dull * 1.2) * snow,
    ground: night ? new THREE.Color('#26304a') : new THREE.Color(w.snow ? '#c3cedb' : battle.type === 'naval' ? '#4d6675' : arid > 0.5 ? '#a68b62' : '#6d6a48'),
    env: night ? 0.25 : 1,
    // Distance: the land beyond the board fades into the sky's horizon.
    horizon: night ? '#141d30' : w.fog ? '#b9bec4' : w.dust ? '#c9b693' : w.overcast ? '#a3acb5' : w.snow ? '#cbd6e1' : low > 0.7 ? '#cdbfb4' : '#b1c4da',
    fog: w.fog ? [0.9, 5] : w.dust ? [1.4, 8] : w.rain ? [2.6, 11] : [3.3, 17],
  };
  // One number for things with baked light (distant trees): brightness against a clear day.
  L.level = night ? 0.42 : 1 - dull * 0.2;
  // The land around the board: its tint and how far the satellite's greens are muted.
  L.snowy = !!w.snow; // the country around lies under the same snow
  L.land = night ? new THREE.Color(0.2, 0.27, 0.42) : new THREE.Color(1.25, 1.22, 1.18).multiplyScalar(1 - dull * 0.25);
  cache.set(battle, L);
  return L;
}
