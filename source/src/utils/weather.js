// The weather recorded for the day a battle view shows (its start date). A clause of the record that
// names another month ("a blizzard in November" for a campaign that opened in April) is left out, so
// views never show weather that was not recorded for that day.
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];

export function recordedWeather(battle) {
  const month = parseInt(String(battle.startDate).slice(5, 7), 10) || 6;
  const text = `${battle.weather || ''}`.toLowerCase().split(/[;.]/).filter((clause) => {
    if (/all seasons|extremes of/.test(clause)) return false; // the range over a long campaign, not the day it opened
    const named = MONTHS.findIndex((m) => clause.includes(m));
    return named < 0 || named + 1 === month;
  }).join(';');
  // Clauses about another time (the night before, after the battle, later in the campaign) set the
  // ground and sky, but not what was falling while the battle was fought.
  const OTHER_TIME = /nights? before|overnight|before the battle|day before|previous (day|night)|after the battle|afterwards|later|delayed|wrecked|on the retreat|retreating/;
  const clauses = text.split(';');
  const during = clauses.filter((c) => !OTHER_TIME.test(c)).join(';');
  // Ground can be wet from rain before the fight, never from rain that came after it.
  const AFTER = /after the battle|afterwards|later|wrecked|on the retreat|retreating/;
  const upTo = clauses.filter((c) => !AFTER.test(c)).join(';');
  // Dust and sand storms are dry; a snowstorm is snow, not rain.
  const strip = (t) => t.replace(/(dust|sand)[ -]?storms?|\bstorms? of (dust|sand)( and wind)?/g, ' dust ').replace(/\bbefore the nile flood/g, '').replace(/snow[ -]?storms?|blizzards?/g, ' snow ');
  const t = strip(text), d = strip(during), w = strip(upTo);
  const NOT = (w) => new RegExp(`\\b(no|not|without|little|never)\\b[^;,]{0,20}${w}`);
  const snow = /\bsnow|frozen|\bice\b|icy|frost/.test(t) && !NOT('snow').test(t);
  const fog = /\bfog|mist|haze|smoke/.test(d) && !NOT('(fog|mist)').test(d);
  const rain = /\b(rain|downpour|drizzle|showers|thunderstorm|storm|sleet)/.test(d) && !NOT('rain').test(d);
  const wet = rain || (!/firmed the sand/.test(w) && /\b(rain|downpour|thunderstorm|storm|mud|muddy|wet|soaked|flood|swollen|marsh|bog)/.test(w)); // rain sinks into sand and leaves no puddles
  const dust = /\bdust|sand\b|sirocco|khamsin/.test(t);
  const overcast = rain || /overcast|cloud|grey|gray|gloom|dull|low ceiling/.test(d);
  // Wind, 0..1, only as strong as the record says: a gale or storm is full strength, "wind" or
  // "gusty" strong, a breeze light; with no wind recorded, only the faint movement of still air.
  const wind = /\bgale|storm|hurricane|tempest/.test(d) ? 1 : /\bwind|gust|dust/.test(d) ? 0.7 : /breez/.test(d) ? 0.4 : 0.12;
  return { month, text, snow, fog, rain, wet, dust, overcast, wind };
}

/** What the army on this field had to dress for: snow on the ground, or the desert theatres (Africa, the Levant, Gallipoli and the islands of the south). */
export const fieldOf = (battle) => {
  const { lat, lon, year } = battle;
  return { winter: recordedWeather(battle).snow, hot: year >= 1840 && (lat < 37.9 && !(lon < 0 && lat > 35.95) || (year === 1915 && lon > 25.9 && lon < 27 && lat < 41)) };
};

/** Dormant grass and stubble in the cold months of the temperate north: 0 in summer, 1 in midwinter. */
export const dormancy = (battle, month) => (battle.lat < 43 ? 0 : { 11: 0.6, 12: 1, 1: 1, 2: 1, 3: 0.55 }[month] || 0);

/** Leaf fall in the temperate north, by the month: autumn colour (0..1), then bare broadleaves. */
export const treeSeason = (battle, month) => { const north = battle.lat > 44; return { bare: north && (month === 12 || month <= 3), autumn: !north ? 0 : month === 10 ? 0.75 : month === 11 ? 1 : 0 }; };
const GOLD = [[0.42, 0.27, 0.06], [0.4, 0.17, 0.05], [0.3, 0.2, 0.09]];
/** An autumn tree's leaf colour (linear), each tree further on than the next. */
export const autumnTint = (tint, autumn, rnd, k = 1) => { const a = autumn * (0.45 + rnd() * 0.55), gold = GOLD[Math.floor(rnd() * 3)]; return tint.map((c, i) => c * (1 - a) + gold[i] * a * k); };
