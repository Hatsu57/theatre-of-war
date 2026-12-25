// Battle cries in the languages of the fighting sides, spoken by the browser's own speech voices
// (Web Speech API: free, offline on most phones and desktops, no keys). Layered over the coded
// crowd roar in battleSfx, so the words come out of a shout rather than a lone narrator.
// Only cries recorded in the sources for that army and period are used; where none is known, a plain
// command in the side's language ("Forward!"). Where a device has no voice for the language
// (Mongolian, Old Norse, Latin…), the crowd roar plays alone.

// [test on the side's belligerent names (lower case), year range, BCP-47 language, cries]
const TABLE = [
  // Byzantine army: "Kyrie eleison" and the Latin "Nobiscum Deus" are both given as battle cries in the Strategikon.
  [/byzant|eastern roman|nicaea|trebizond|epirus/, 395, 1461, 'el-GR', ['Κύριε ελέησον!']],
  [/byzant|eastern roman|western roman|roman empire/, 380, 700, 'it-IT', ['Nobiscum Deus!']],
  // Crusaders: "Deus vult" (Latin, reported at Clermont, 1095); read by an Italian voice.
  [/crusad|kingdom of jerusalem|knights templar|hospitaller|county of edessa|principality of antioch|county of tripoli/, 1095, 1300, 'it-IT', ['Deus vult!']],
  // France: "Montjoie! Saint-Denis!" (royal host, medieval); revolution and empire cries.
  [/fran|frank|burgund|norman|armagnac|vichy/, 1100, 1500, 'fr-FR', ['Montjoie! Saint-Denis!']],
  [/fran/, 1792, 1803, 'fr-FR', ['Vive la Nation!', 'Vive la République!']],
  [/fran/, 1804, 1815, 'fr-FR', ["Vive l'Empereur!"]],
  [/fran|vichy/, 1500, 1945, 'fr-FR', ['En avant!']],
  // England / Britain: "Saint George!" (medieval English host); later the cheer "Huzzah!" and "Hurrah!".
  [/england|english|plantagenet|lancaster|york/, 1300, 1600, 'en-GB', ['Saint George!', 'Saint George for England!']],
  [/brit|england|english|united kingdom|scotland|hanover/, 1600, 1945, 'en-GB', ['Huzzah!', 'Hurrah!']],
  // Spain: "¡Santiago y cierra, España!" (Reconquista and the tercios).
  [/castil|león|leon|aragon|spain|spanish|habsburg spain|navarre/, 900, 1800, 'es-ES', ['¡Santiago y cierra, España!', '¡Santiago!']],
  [/spain|spanish/, 1800, 1945, 'es-ES', ['¡Adelante!']],
  [/portug/, 1100, 1945, 'pt-PT', ['São Jorge!', 'Avante!']],
  // Swedish army of Gustavus Adolphus: field word "Gott mit uns" (Breitenfeld 1631, Lützen 1632).
  [/swed/, 1611, 1660, 'de-DE', ['Gott mit uns!']],
  [/swed/, 1660, 1945, 'sv-SE', ['Framåt!']],
  // German lands: "Hurra!" from the 18th century on.
  [/prussia|german|austria|habsburg|holy roman|bavaria|saxony|hanover|brandenburg|nazi|weimar|wehrmacht/, 1700, 1945, 'de-DE', ['Hurra!']],
  [/holy roman|german|habsburg|austria|bavaria|saxony|swabia|teutonic|brandenburg/, 900, 1700, 'de-DE', ['Vorwärts!']],
  // Russia: "Urá!" (recorded from the 18th century; used to 1945).
  [/russia|muscov|soviet|ussr|novgorod|kiev|rus\b|vladimir/, 1700, 1945, 'ru-RU', ['Ура!']],
  [/russia|muscov|novgorod|kiev|rus\b|vladimir/, 900, 1700, 'ru-RU', ['Вперёд!']],
  // Ottoman army: "Allah Allah!" is the recorded Ottoman cry.
  [/ottoman|turk/, 1300, 1945, 'tr-TR', ['Allah Allah!']],
  // Arab and other Muslim armies: "Allāhu akbar".
  [/caliphate|rashidun|umayyad|abbasid|fatimid|ayyubid|mamluk|emirate|almohad|almoravid|nasrid|moor|saracen|arab|seljuk|ghaznavid|saffarid|tulunid|ikhshidid|aghlabid|hamdanid/, 630, 1600, 'ar-SA', ['الله أكبر!']],
  // Poland: medieval knights sang "Bogurodzica"; later "Naprzód!".
  [/poland|polish|lithuan/, 1000, 1945, 'pl-PL', ['Naprzód!']],
  // Hungary: "Huj, huj, hajrá!" (Hungarian cavalry cry).
  [/hungar|magyar/, 900, 1945, 'hu-HU', ['Huj, huj, hajrá!']],
  // Italy: "Savoia!" (cry of the Sardinian and royal Italian army); Italian states otherwise "Avanti!".
  [/kingdom of italy|sardinia|savoy|piedmont/, 1700, 1945, 'it-IT', ['Savoia!']],
  [/venice|venetian|genoa|milan|florence|papal|naples|sicily|lombard league|italian/, 1000, 1945, 'it-IT', ['Avanti!']],
  // Greece in the Greek-Italian War, 1940: "Aéra!".
  [/greece|greek|hellenic/, 1821, 1945, 'el-GR', ['Αέρα!']],
  [/dutch|netherlands|holland|united provinces/, 1560, 1945, 'nl-NL', ['Voorwaarts!']],
  [/denmark|danish/, 1000, 1945, 'da-DK', ['Fremad!']],
  [/norway|norwegian/, 1100, 1945, 'nb-NO', ['Fremover!']],
  [/serbia|serbian|yugoslav/, 1100, 1945, 'sr-RS', ['Јуриш!']],
  [/bulgar/, 1878, 1945, 'bg-BG', ['Ура!']],
  [/romania|wallachia|moldavia/, 1400, 1945, 'ro-RO', ['Înainte!']],
  [/czech|bohemia|hussite/, 1400, 1945, 'cs-CZ', ['Vpřed!']],
  [/finland|finnish/, 1917, 1945, 'fi-FI', ['Eteenpäin!']],
  [/united states|american/, 1917, 1945, 'en-US', ['Charge!']],
];

let voices = [];
function loadVoices() {
  try { voices = window.speechSynthesis?.getVoices() || []; } catch { voices = []; }
}
if (typeof window !== 'undefined' && window.speechSynthesis) {
  loadVoices();
  window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
}

/** Work out each side's cry for a battle: { A: {lang, cries} | null, B: … }. */
export function criesFor(battle) {
  const y = battle?.year ?? 1500;
  const pick = (names) => {
    const s = (names || []).join(' | ').toLowerCase();
    for (const [re, y0, y1, lang, cries] of TABLE) if (y >= y0 && y <= y1 && re.test(s)) return { lang, cries };
    return null;
  };
  const b = battle?.belligerents || {};
  return { A: pick(b.sideA), B: pick(b.sideB) };
}

function voiceFor(lang) {
  if (!voices.length) loadVoices();
  const base = lang.slice(0, 2);
  return voices.find((v) => v.lang === lang) || voices.find((v) => v.lang?.replace('_', '-').startsWith(base)) || null;
}

let last = 0;
/** Shout one cry for a side, unless one was spoken in the last few seconds. Volume follows distance. */
export function shout(entry, { dist = 0.3, muted = false, volume = 1 } = {}) {
  if (!entry || muted || typeof window === 'undefined' || !window.speechSynthesis) return false;
  const now = performance.now();
  if (now - last < 5500) return false;
  const v = voiceFor(entry.lang);
  if (!v) return false;
  last = now;
  const u = new SpeechSynthesisUtterance(entry.cries[Math.floor(Math.random() * entry.cries.length)]);
  u.voice = v; u.lang = v.lang;
  u.rate = 0.92 + Math.random() * 0.12;
  u.pitch = 0.55 + Math.random() * 0.25; // a hoarse, lower shout
  u.volume = Math.max(0.05, Math.min(1, (1 - dist * 0.8) * volume * 0.75));
  try { window.speechSynthesis.cancel(); window.speechSynthesis.speak(u); } catch { return false; }
  return true;
}

export function silence() {
  try { window.speechSynthesis?.cancel(); } catch { /* none */ }
}
