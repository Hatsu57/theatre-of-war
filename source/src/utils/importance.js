// How major a battle was, as a number from 0 to 1. It sets the brightness and size of its star.
//
// Full dossiers combine what the dossier records (troops engaged, casualties, whether the outcome
// was decisive) with how widely the battle is written about: the number of Wikipedia language
// editions with an article on it (Wikidata sitelinks). Catalogue entries carry no figures, so their
// score comes from sitelinks alone and is capped below the dossiers'. Ranges use their midpoint.
// The score is a reading aid, not a historical verdict.
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const mid = (r) => (r ? (r[0] + r[1]) / 2 : 0);
const slScore = (n) => clamp01(Math.log1p(n || 0) / Math.log1p(90));

export function importanceOf(b) {
  if (b.tier === 'catalog') return 0.04 + 0.56 * Math.pow(slScore(b.sitelinks), 1.15);
  const parts = [];
  if (b.troops > 0) parts.push([0.3, clamp01((Math.log10(b.troops) - 3.3) / 3.0)]); // 2,000 → 0, 2,000,000 → 1
  const cas = mid(b.casualties?.sideA) + mid(b.casualties?.sideB);
  if (cas > 0) parts.push([0.22, clamp01((Math.log10(cas) - 2.7) / 3.3)]); // 500 → 0, 1,000,000 → 1
  parts.push([0.2, b.decisive ? 1 : 0.25]);
  if (b.sitelinks != null) parts.push([0.28, slScore(b.sitelinks)]);
  const w = parts.reduce((s, [k]) => s + k, 0);
  const score = parts.reduce((s, [k, v]) => s + k * v, 0) / w;
  return 0.32 + 0.68 * score;
}

/** Plain-language label for the tooltip and dossier. */
export function importanceLabel(v) {
  if (v >= 0.82) return 'Major turning point';
  if (v >= 0.66) return 'Major battle';
  if (v >= 0.45) return 'Significant battle';
  if (v >= 0.25) return 'Notable engagement';
  return 'Minor engagement';
}
