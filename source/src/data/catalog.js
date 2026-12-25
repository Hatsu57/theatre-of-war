// The wider battle catalogue (Wikidata, CC0): every land and naval battle and siege with
// coordinates and a date between 100 and 1945 inside the map, minus those with a full dossier.
// Entries carry only what Wikidata records — no figures are added or estimated.
import packed from './generated/catalog.pack.js';
import { unpack } from '../utils/packed.js';
import { ERAS } from './eras.js';
import { fracYear } from '../utils/format.js';
import { BATTLE_BY_ID } from './battles/index.js';

export const CATALOG = [];
export const CATALOG_BY_ID = {};
export let CATALOG_WARS = [];

const TYPES = ['land', 'naval', 'siege'];

function eraFor(year) {
  for (const e of ERAS) if (year < e.end) return e.id;
  return ERAS[ERAS.length - 1].id;
}

let promise = null;
export function loadCatalog() {
  if (promise) return promise;
  promise = unpack(packed).then((d) => {
    const T = d.table;
    for (const row of d.items) {
      const [name, lat100, lon100, date, end, type, wars, parts, winners, commanders, desc, wiki, qid, sl] = row;
      let startDate = date;
      let precision = date.length === 4 ? 'year' : date.length === 7 ? 'month' : 'day';
      // Wikidata often stores a bare year as 1 January; do not present that as a known day.
      if (precision === 'day' && startDate.endsWith('-01-01')) { startDate = date.slice(0, 4); precision = 'year'; }
      const endDate = end && end > startDate ? (precision === 'year' ? end.slice(0, 4) : end.slice(0, precision === 'month' ? 7 : 10)) : null;
      const start = fracYear(startDate);
      const stop = fracYear(endDate || startDate);
      const lat = lat100 / 100, lon = lon100 / 100;
      const b = {
        id: `wd-${qid}`,
        tier: 'catalog',
        qid,
        sitelinks: sl || 0,
        name,
        altNames: [],
        war: wars.length ? T[wars[0]] : '',
        wars: wars.map((i) => T[i]),
        participants: parts.map((i) => T[i]),
        winners: winners.map((i) => T[i]),
        commanderList: commanders.map((i) => T[i]),
        desc,
        wiki,
        lat, lon,
        startDate,
        endDate,
        datePrecision: precision,
        type: TYPES[type] || 'land',
        era: eraFor(Math.floor(start)),
        startYear: start,
        endYear: Number.isFinite(stop) ? Math.max(start, stop) : start,
        year: Math.floor(start),
        troops: 0,
        decisive: false,
        relatedBattles: [],
        pov: { camera: { lat, lon, heightMeters: 3, headingDeg: 0, pitchDeg: 0, fovDeg: 60 }, scenePrompt: null, mediaUrl: null, thumbnailUrl: null },
      };
      CATALOG.push(b);
      CATALOG_BY_ID[b.id] = b;
    }
    // Wikipedia links for the full dossiers matched during the build.
    for (const [id, slug] of Object.entries(d.links || {})) if (BATTLE_BY_ID[id]) BATTLE_BY_ID[id].wiki = slug;
    // Wikipedia language editions for the dossiers (matched to their Wikidata item during the build).
    for (const [id, n] of Object.entries(d.dossierSl || {})) if (BATTLE_BY_ID[id]) BATTLE_BY_ID[id].sitelinks = n;
    CATALOG_WARS = [...new Set(CATALOG.map((b) => b.war).filter(Boolean))].sort();
    return CATALOG;
  });
  return promise;
}

/** Look up a battle from either tier. */
export function getBattle(id) {
  return BATTLE_BY_ID[id] || CATALOG_BY_ID[id] || null;
}
