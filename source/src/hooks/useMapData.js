import { useEffect, useState } from 'react';
import { loadMapData } from '../data/mapData.js';
import { setHeightField } from '../utils/geo.js';
import { useStore } from '../store/useStore.js';

let loaded = null;

/** The decoded map data, or null while it is still loading. */
export function useMapData() {
  const [data, setData] = useState(loaded);
  useEffect(() => {
    if (loaded) return undefined;
    let alive = true;
    // Downloads count for 80 % of the bar, decoding the elevation grid 5 %, the first relief frame the rest.
    loadMapData((f) => useStore.getState().setMapProgress(f * 0.8))
      .then((d) => {
        setHeightField(d.dem.heights, d.dem.w, d.dem.h, d.dem.elev);
        loaded = d;
        useStore.getState().setMapData(true);
        useStore.getState().setMapProgress(0.85);
        if (alive) setData(d);
      })
      .catch((err) => {
        console.error('[map] data failed to load', err);
        useStore.getState().setDataError(String(err.message || err));
      });
    return () => { alive = false; };
  }, []);
  return data;
}

export function getMapData() {
  return loaded;
}
