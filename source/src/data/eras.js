// The eleven historical eras used for colour coding, bookmarks and filters.
export const ERAS = [
  { id: 'roman', name: 'Roman Empire & Crisis', short: 'Rome', start: 100, end: 476, color: '#D4AF37' },
  { id: 'early-medieval', name: 'Early Middle Ages', short: 'Early Med.', start: 476, end: 1000, color: '#C07A3E' },
  { id: 'high-medieval', name: 'High Middle Ages & Crusades', short: 'High Med.', start: 1000, end: 1300, color: '#A68AD9' },
  { id: 'late-medieval', name: 'Late Middle Ages', short: 'Late Med.', start: 1300, end: 1500, color: '#4FB3A9' },
  { id: 'gunpowder', name: 'Gunpowder & Religious Wars', short: 'Gunpowder', start: 1500, end: 1648, color: '#E07A5F' },
  { id: 'absolutism', name: 'Age of Absolutism', short: 'Absolutism', start: 1648, end: 1789, color: '#9DBF7E' },
  { id: 'napoleonic', name: 'Revolutionary & Napoleonic', short: 'Napoleonic', start: 1789, end: 1815, color: '#5B8DEF' },
  { id: 'nationalism', name: 'Nationalism & Unification', short: 'Unification', start: 1815, end: 1914, color: '#F2CC8F' },
  { id: 'ww1', name: 'World War I', short: 'WWI', start: 1914, end: 1918, color: '#C9B79C' },
  { id: 'interwar', name: 'Interwar', short: 'Interwar', start: 1918, end: 1939, color: '#E07BA6' },
  { id: 'ww2', name: 'World War II', short: 'WWII', start: 1939, end: 1945, color: '#7FC4CF' },
];
export const ERA_BY_ID = Object.fromEntries(ERAS.map((e) => [e.id, e]));
export const YEAR_MIN = 100;
export const YEAR_MAX = 1945;

export const BATTLE_TYPES = [
  { id: 'land', name: 'Land', glyph: '▲' },
  { id: 'naval', name: 'Naval', glyph: '◆' },
  { id: 'siege', name: 'Siege', glyph: '■' },
  { id: 'amphibious', name: 'Amphibious', glyph: '⬢' },
];
export const COLORS = { obsidian: '#0B0F17', gold: '#D4AF37', crimson: '#E63946', steel: '#6C8EAD', sideA: '#C8553D', sideB: '#4A7BB7' };
