import { useEffect, useMemo } from 'react';
import { BATTLES } from '../data/battles/index.js';
import { CATALOG, loadCatalog } from '../data/catalog.js';
import { useStore } from '../store/useStore.js';
import { BELLIGERENT_GROUPS } from '../data/belligerents.js';

const plain = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘ʿʾ`´]/g, "'");
const hays = new WeakMap(); // the searchable text of each battle, made once

/** How well a battle's name answers the search: 3 the very name, 2 a name that starts with it, 1 a name that holds it, 0 only its words. */
export function nameRank(b, q) {
  const s = plain(q.trim()), bare = (n) => plain(n).replace(/ \(\d+\)$/, ''), N = [b.name, ...b.altNames].map(bare);
  if (N.includes(s) || N.includes(`battle of ${s}`) || N.includes(`siege of ${s}`)) return 3;
  return N.some((n) => n.startsWith(s) || n.startsWith(`battle of ${s}`) || n.startsWith(`siege of ${s}`)) ? 2 : N.some((n) => n.includes(s)) ? 1 : 0;
}

export function matchesQuery(b, q) {
  if (!q) return true;
  const s = plain(q.trim());
  if (!s) return true;
  // Every word must match the name, an alternative name, the war or the year ("vienna 1683").
  let hay = hays.get(b); if (!hay) hays.set(b, hay = plain(`${b.name} | ${b.altNames.join(' | ')} | ${b.war} | ${b.year}`));
  return s.split(/\s+/).every((w) => hay.includes(w));
}

function sidesOf(b) {
  return b.tier === 'catalog' ? b.participants : [...b.belligerents.sideA, ...b.belligerents.sideB];
}

export function filterBattles(filters, includeCatalog) {
  const group = filters.belligerent ? BELLIGERENT_GROUPS.find((g) => g.id === filters.belligerent) : null;
  const pool = includeCatalog && filters.catalog ? BATTLES.concat(CATALOG) : BATTLES;
  return pool.filter((b) => {
    if (filters.war && b.war !== filters.war && !(b.wars && b.wars.includes(filters.war))) return false;
    if (filters.era && b.era !== filters.era) return false;
    if (filters.types.length && !filters.types.includes(b.type)) return false;
    if (filters.decisiveOnly && !b.decisive) return false;
    if (filters.minTroops && b.troops < filters.minTroops) return false;
    if (group && !sidesOf(b).some((n) => group.pattern.test(n))) return false;
    return true;
  });
}

/** Loads the catalogue once and flags the store when it is ready. */
export function useCatalogLoader() {
  useEffect(() => {
    loadCatalog()
      .then(() => useStore.getState().setCatalogReady(true))
      .catch((err) => console.error('[catalog] failed to load', err));
  }, []);
}

/** Battles that pass the sidebar filters (independent of the timeline). */
export function useFilteredBattles() {
  const filters = useStore((s) => s.filters);
  const catalogReady = useStore((s) => s.catalogReady);
  return useMemo(() => filterBattles(filters, catalogReady), [filters, catalogReady]);
}
