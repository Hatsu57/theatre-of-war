import { useEffect, useMemo } from 'react';
import { BATTLES } from '../data/battles/index.js';
import { CATALOG, loadCatalog } from '../data/catalog.js';
import { useStore } from '../store/useStore.js';
import { BELLIGERENT_GROUPS } from '../data/belligerents.js';

export function matchesQuery(b, q) {
  if (!q) return true;
  const s = q.trim().toLowerCase();
  if (!s) return true;
  // Every word must match the name, an alternative name, the war or the year ("vienna 1683").
  const hay = `${b.name} | ${b.altNames.join(' | ')} | ${b.war} | ${b.year}`.toLowerCase();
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
