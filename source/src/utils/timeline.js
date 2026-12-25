import { ERAS } from '../data/eras.js';

/** Years between the timeline cursor and a battle (0 while the battle is in progress). */
export function timeDistance(b, year) {
  const s = b.startYear, e = Number.isFinite(b.endYear) ? b.endYear : s;
  if (!Number.isFinite(s)) return Infinity;
  if (year >= s && year <= e + 1) return 0;
  return year < s ? s - year : year - (e + 1);
}

/** Opacity of a marker given its time distance and the ±window. */
export function timeAlpha(d, windowYears) {
  if (d <= 0) return 1;
  if (d >= windowYears) return 0;
  const k = d / windowYears;
  return 0.18 + 0.82 * (1 - k) * (1 - k);
}

/** "Now": the battle falls inside the current calendar year. */
export function isNow(b, year) {
  const y = Math.floor(year);
  const e = Number.isFinite(b.endYear) ? b.endYear : b.startYear;
  return y >= Math.floor(b.startYear) && y <= Math.floor(e);
}

/** Marker scale from troops engaged (logarithmic). */
export function markerSize(troops) {
  const s = 0.08 + 0.09 * Math.log10(Math.max(1, troops / 1000));
  return Math.min(0.42, Math.max(0.07, s));
}

export function eraAt(year) {
  for (let i = ERAS.length - 1; i >= 0; i--) if (year >= ERAS[i].start) return ERAS[i];
  return ERAS[0];
}
