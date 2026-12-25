// Shared helpers for battle data files. Every battle object follows this schema:
// {
//   id, name, altNames[], war, era, startDate, endDate, datePrecision?, lat, lon,
//   type: 'land' | 'naval' | 'siege' | 'air' | 'amphibious',
//   belligerents: { sideA[], sideB[] }, commanders: { sideA[], sideB[] },
//   forces:     { sideA: [min,max] | null, sideB: [min,max] | null, note?, unit? ('ships' where ships are counted, not men) },
//   casualties: { sideA: [min,max] | null, sideB: [min,max] | null, note? },
//   terrain, weather, tactics, keyMoment,
//   outcome: 'sideA' | 'sideB' | 'inconclusive', decisive, significance, aftermath,
//   history?: { background, course: [[when, what]], accounts: [{ from: 'shia'|'sunni'|'modern', text }], disputed[], voice[],
//     sources: [{ from, cite, url? }] },   (early-islam.js: the traditions side by side)
//   relatedBattles[], pov: { camera: { lat, lon, heightMeters, headingDeg, pitchDeg, fovDeg }, scenePrompt, mediaUrl, thumbnailUrl }
// }
// Numbers are people unless the note says otherwise. null means "no reliable figure".

export const EV = 'Estimates vary';

/** Build a POV object. mediaUrl / thumbnailUrl stay null until footage exists. */
export function pov(lat, lon, heightMeters, headingDeg, pitchDeg, fovDeg, scenePrompt, mediaUrl = null, thumbnailUrl = null) {
  return { camera: { lat, lon, heightMeters, headingDeg, pitchDeg, fovDeg }, scenePrompt, mediaUrl, thumbnailUrl };
}

const TYPES = new Set(['land', 'naval', 'siege', 'air', 'amphibious']);
const OUTCOMES = new Set(['sideA', 'sideB', 'inconclusive']);

/** Attach the era id and sanity-check required fields (warnings only, never throws). */
export function defineBattles(era, list) {
  return list.map((b) => {
    const battle = { altNames: [], relatedBattles: [], datePrecision: 'day', ...b, era: b.era || era };
    if (import.meta.env && import.meta.env.DEV) {
      const missing = ['id', 'name', 'war', 'startDate', 'lat', 'lon', 'type', 'belligerents', 'commanders', 'forces', 'casualties', 'terrain', 'weather', 'tactics', 'keyMoment', 'outcome', 'significance', 'aftermath', 'pov'].filter((k) => battle[k] == null);
      if (missing.length) console.warn(`[battles] ${battle.id || battle.name} is missing: ${missing.join(', ')}`);
      if (!TYPES.has(battle.type)) console.warn(`[battles] ${battle.id} has unknown type ${battle.type}`);
      if (!OUTCOMES.has(battle.outcome)) console.warn(`[battles] ${battle.id} has unknown outcome ${battle.outcome}`);
    }
    return battle;
  });
}
