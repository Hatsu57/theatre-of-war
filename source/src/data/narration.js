// The commentator's script for a tactical replay: the war and its commanders, the odds, the ground,
// then every phase as it is fought, the moment that decided it, why it ended as it did, the cost and
// what came of it. Everything said comes from the battle's own record (dossier and replay phases);
// where the record gives a range, or no figure, the commentator says a range, or nothing.

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const bare = (s) => (s || '').replace(/\s*\([^)]*\)/g, '').trim();
const pick = (b, salt, list) => { let h = salt * 7919; for (const c of b.id) h = (h * 31 + c.charCodeAt(0)) >>> 0; return list[h % list.length]; };
const end = (s) => { const t = (s || '').trim(); return !t ? '' : /[.!?…”"]$/.test(t) ? t : `${t}.`; };
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
/** Sentences, not cut at "a.m.", "St." or an initial. */
const sentences = (s) => end(s).replace(/([.!?…]["”’]?)\s+(?=["“‘]?[A-ZÀ-Þ])/g, '$1\u0001').split('\u0001').reduce((out, x) => {
  const last = out[out.length - 1];
  if (last && (/(?:^|\s)(?:St|c|ca|Dr|Mt|Gen|No|vs|[A-Z])\.$/.test(last) || /\b[ap]\.m\.$/.test(last) && /^[a-z]/.test(x))) out[out.length - 1] = `${last} ${x}`; else out.push(x);
  return out;
}, []).filter(Boolean);

function dateText(b) {
  const [y, m, d] = b.startDate.split('-').map(Number), [y2, m2, d2] = (b.endDate || b.startDate).split('-').map(Number);
  if (b.datePrecision === 'year' || !m) return `The year ${y}`;
  if (b.datePrecision === 'month' || !d) return `${MONTHS[m - 1]} ${y}`;
  const a = `${d} ${MONTHS[m - 1]}`;
  if (y2 !== y) return `${a} ${y}, to ${d2} ${MONTHS[m2 - 1]} ${y2}`;
  if (m2 !== m) return `${a}, to ${d2} ${MONTHS[m2 - 1]} ${y}`;
  if (d2 !== d) return `${d}–${d2} ${MONTHS[m2 - 1]} ${y}`;
  return `${a} ${y}`;
}

const NO_THE = /(?:ius|us|ine I)$/;
/** Tribes and parties of early Islam, as one says them in a sentence. */
const SAID = { 'Early Muslims of Medina': 'the Muslims', 'Quraysh of Mecca': 'the Quraysh', 'Jews of Khaybar': 'the Jews of Khaybar', Hawazin: 'the Hawazin', 'Thaqif of Ta’if': 'the Thaqif',
  'Caliphate of Ali': 'the army of Ali', 'Army of A’isha, Talha and al-Zubayr': 'the army of A’isha, Talha and al-Zubayr', 'Army of Mu’awiya': 'the army of Mu’awiya', 'Husayn ibn Ali and supporters': 'the companions of Husayn', 'Banu Hanifa': 'the Banu Hanifa', 'Byzantine Exarchate of Africa': 'the Roman province of Africa' };
function side(name) {
  const n = bare(name); if (SAID[n]) return SAID[n];
  if (/\b(?:Empire|Kingdom|Republic|Caliphate|Order|League|Duchy|Union|States|Confederation|Confederacy|Commonwealth|Sultanate|dynasty|Monarchy|Coalition|Alliance|Army|Horde|Khaganate|Ilkhanate|Movement|Crown|House|Tsardom|Eyalet|Principality|party|Hospitaller|principalities|coalition|County|Emirate|Protectorate|Mandate)\b/.test(n) || (/s$/.test(n) && !NO_THE.test(n))) return `the ${n}`;
  return n;
}
/** Sides whose name takes a plural verb ("the Goths fight"). */
const plural = (n) => (/s$|Hospitaller$|^the (?:Quraysh|Hawazin|Thaqif|Banu Hanifa|Jews of|companions of)/.test(n) || / allies$/.test(n)) && !/States$|Flanders$/.test(n) && !NO_THE.test(n);
const leader = (list) => { const n = bare(list?.[0]); return !n || /^(?:-|Unknown|unknown)/.test(n) ? '' : /^(?:Duke|Earl|Count|Comte|Marquis|Bishop|Avar Khagan)\b/.test(n) ? `the ${n}` : n; };
/** "the United States and its allies", when the record names more than one power on a side. */
const COALITION = /Coalition|League|Alliance|Allies|Crusaders|coalition|principalities/;
const withAllies = (list) => { const n = side(list[0]); return list.length < 2 || COALITION.test(n) ? n : `${n} and ${plural(n) ? 'their' : 'its'} allies`; };
const round = (n) => (n < 1000 ? n : n < 20000 ? Math.round(n / 100) * 100 : Math.round(n / 1000) * 1000).toLocaleString('en-US');
const range = (r) => (!r ? '' : !Array.isArray(r) ? `about ${round(r)}` : round(r[0]) === round(r[1]) || r[1] < r[0] * 1.04 ? `about ${round(r[1])}` : `between ${round(r[0])} and ${round(r[1])}`);
const mid = (r) => (!r ? 0 : Array.isArray(r) ? (r[0] + r[1]) / 2 : r);
const ODDS = [[1.4, 'about three to two'], [1.8, 'roughly two to one'], [2.3, 'about five to two'], [2.8, 'about three to one'], [3.6, 'about four to one'], [4.6, 'five to one or more']];

const STOP = new Set('about after again against along among around because before behind between could during every first from have into itself later left right their them then there these they this those through under until were when where which while with would'.split(' '));
const words = (s) => new Set((s || '').toLowerCase().match(/[a-zà-ÿ]{4,}/g)?.filter((w) => !STOP.has(w)).map((w) => w.slice(0, 6)) || []);
const shared = (a, b) => { let n = 0; for (const w of a) if (b.has(w)) n++; return a.size ? n / a.size : 0; };

/** The script: one list of lines per phase of the replay. */
export function narrate(b, replay) {
  const A = withAllies(b.belligerents.sideA), B = withAllies(b.belligerents.sideB), la = leader(b.commanders?.sideA), lb = leader(b.commanders?.sideB);
  const n = replay.phases.length, beats = replay.phases.map(() => []);
  // ---- before the fighting: when, which war, who, how many, on what ground
  const open = beats[0];
  open.push(`${dateText(b)}. ${/^(?:Operation|The)\b/.test(b.name) ? '' : 'The '}${bare(b.name)}.`);
  const war = bare(b.war);
  if (war && !bare(b.name).includes(war)) open.push(/^(?:World War|\d)/.test(war) ? `${war}.` : `Part of the ${war.replace(/^The /, '')}.`);
  const led = (s, l, how) => (l && !bare(s).includes(l) && !l.includes(bare(s)) ? `${s}, ${how} ${l}` : s);
  open.push(pick(b, 1, [
    `On one side stand${plural(A) ? '' : 's'} ${led(A, la, 'under')}. On the other, ${led(B, lb, 'under')}.`,
    `${cap(led(A, la, 'commanded by'))}, against ${led(B, lb, 'commanded by')}.`,
    `Two armies, two commands: ${led(A, la, 'led by')}; and ${led(B, lb, 'led by')}.`,
  ].map((s) => (b.type === 'naval' ? s.replace('Two armies, two commands', 'Two fleets, two commands') : s))));
  const fa = b.forces?.sideA, fb = b.forces?.sideB;
  if (fa && fb) {
    const men = b.forces.unit ? b.forces.unit : b.type === 'naval' ? 'men, soldiers and crews together,' : 'men';
    open.push(`${pick(b, 2, ['The numbers:', 'How strong are they?', 'The strength of each side:'])} ${range(fa)} ${men} for ${A}, and ${range(fb)} for ${B}.`);
    const q = mid(fa) / mid(fb), k = q > 1 ? q : 1 / q; let word = '';
    for (const [lim, w] of ODDS) if (k >= lim) word = w;
    const few = q > 1 ? B : A;
    open.push(word ? `${range(fa).startsWith('about') && range(fb).startsWith('about') ? 'That leaves the balance uneven:' : 'Taking the middle of those estimates,'} ${few} ${plural(few) ? 'are' : 'is'} outnumbered ${word}.` : 'On paper, it is close to an even fight.');
  }
  if (b.terrain) open.push(...sentences(`${pick(b, 3, b.type === 'naval' ? ['Look at the waters.', 'The place matters here.', 'First, the waters.'] : ['Look at the ground.', 'The ground matters here.', 'First, the ground.'])} ${cap(b.terrain)}`));
  if (b.weather && !/^(?:unknown|not recorded|no )/i.test(b.weather)) open.push(...sentences(`${pick(b, 4, ['The weather:', 'And the weather:', 'The conditions:'])} ${b.weather}`));
  // ---- the fighting, phase by phase, with the deciding moment where it falls
  const key = words(b.keyMoment); let best = -1, score = 0.16;
  replay.phases.forEach((p, i) => { const s = shared(key, words(`${p.title} ${p.caption}`)) + (i > 0 ? 0.02 : 0); if (s > score) { score = s; best = i; } });
  if (replay.key != null) { best = replay.key; score = 0.5; } // the phase of the deciding moment, where the words alone would mislead
  replay.phases.forEach((p, i) => {
    const out = beats[i], t = (p.time || '').trim();
    if (i > 0 && t && t !== replay.phases[i - 1].time) out.push(end(cap(t)));
    out.push(...sentences(p.caption));
    if (i === best && b.keyMoment && score < 0.62) out.push(pick(b, 5, ['This is the moment that decides it.', 'And here is the turning point.', 'Watch this closely, because everything turns on it.']), ...sentences(b.keyMoment));
  });
  // ---- afterwards: result, reasons, what the sources disagree about, cost, consequences
  const close = beats[n - 1];
  const won = b.outcome === 'sideA' ? A : b.outcome === 'sideB' ? B : '';
  close.push(won ? `The result: ${b.decisive ? 'a decisive victory' : 'a victory'} for ${won}.` : 'The result: neither side can claim a clear victory.');
  if (b.tactics) close.push(pick(b, 6, ['So how was it decided?', 'Let us look at how it was fought.', 'Why did it end this way?']), ...sentences(b.tactics));
  if (best < 0 && b.keyMoment) close.push(...sentences(`The key moment: ${b.keyMoment.charAt(0).toUpperCase()}${b.keyMoment.slice(1)}`));
  const ca = b.casualties?.sideA, cb = b.casualties?.sideB;
  if (ca || cb) close.push(`The cost. ${[ca && `Losses for ${A} are put at ${range(ca)}`, cb && `${ca ? 'for' : 'Losses for'} ${B}${ca ? ',' : ' are put at'} ${range(cb)}`].filter(Boolean).join('; ')}.`);
  if (b.history?.voice) close.push(...b.history.voice.flatMap(sentences));
  if (b.significance) close.push(...sentences(b.significance));
  if (b.aftermath) close.push(...sentences(b.aftermath));
  return beats;
}

/** A short fingerprint of a script, so that a recording is only ever played with the words it speaks. */
export function scriptKey(beats) { let h = 2166136261; for (const c of beats.flat().join('\n')) h = Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0; return h.toString(36); }

// ---- the same words as they are spoken --------------------------------------------------------
const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' '), TENS = ' ten twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
const two = (n) => (n < 20 ? ONES[n] : TENS[Math.floor(n / 10)] + (n % 10 ? `-${ONES[n % 10]}` : ''));
const yearWords = (y) => { const h = Math.floor(y / 100), r = y % 100; return y < 1000 || y > 1999 ? null : r === 0 ? `${h === 10 ? 'one thousand' : `${two(h)} hundred`}` : y < 1010 ? `one thousand and ${ONES[r]}` : `${two(h)} ${r < 10 ? `oh ${ONES[r]}` : two(r)}`; };
const ORD = { one: 'first', two: 'second', three: 'third', five: 'fifth', eight: 'eighth', nine: 'ninth', twelve: 'twelfth' };
const ordinal = (n) => { if (n >= 100) return `${ONES[Math.floor(n / 100)]} hundred${n % 100 ? ` and ${ordinal(n % 100)}` : 'th'}`; const w = two(n).split('-'), l = w.pop(); return [...w, ORD[l] || (l.endsWith('y') ? `${l.slice(0, -1)}ieth` : `${l}th`)].join('-'); };
const ROMAN = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9, X: 10, XI: 11, XII: 12, XIII: 13, XIV: 14, XV: 15, XVI: 16, XVII: 17, XXX: 30 };
export function spoken(line) {
  const M = MONTHS.join('|');
  return line
    .replace(/the XI and V Corps/g, 'the eleventh and fifth Corps')
    .replace(new RegExp(`(\\d{4})[–-](\\d{1,2} (?:${M}))`, 'g'), '$1 to $2')
    .replace(new RegExp(`(\\d{1,2}) (${M})[–-](\\d{1,2}) (${M})`, 'g'), (m, a, b, c, d) => `the ${ordinal(+a)} of ${b} to the ${ordinal(+c)} of ${d}`)
    .replace(new RegExp(`(${M})[–-](${M})`, 'g'), '$1 to $2')
    .replace(/World War II\b/g, 'the Second World War').replace(/World War I\b/g, 'the First World War')
    .replace(/\b(the |The )?([IVX]+) ((?:\w+ )?(?:Corps|Army|Panzer|Reserve|Guards|SS))/g, (m, a, r, c) => (ROMAN[r] ? `the ${ordinal(ROMAN[r])} ${c}` : m))
    .replace(/’s (XVII|XVI|III|I|X|IX|XI)\b/g, (m, r) => `’s ${ordinal(ROMAN[r])}`)
    .replace(/([\p{L}’]{3,}) (II|III|IV|VI|VII|VIII|IX|XI|XII|XIII|XIV|XV|XVI|XVII|I|V|X)\b(?!\.\w)/gu, (m, a, r) => (/^(?:the|and|but|when|while|for|The|And|But|When|While|For|fight|fight,)$/.test(a) ? m : `${a} the ${ordinal(ROMAN[r])}`))
    .replace(/\bAt (\d)/g, 'At $1')
    .replace(new RegExp(`(?<!\\d)(\\d{1,2})[–-](\\d{1,2}) (${M})`, 'g'), (m, a, b, c) => `the ${ordinal(+a)} to the ${ordinal(+b)} of ${c}`)
    .replace(new RegExp(`(the |The )?\\b(\\d{1,2}) (${M})`, 'g'), (m, t, d, c) => `${t || 'the '}${ordinal(+d)} of ${c}`)
    .replace(/\b(\d{1,3})(?:st|nd|rd|th)\b/g, (m, d) => ordinal(+d))
    .replace(/\b(1\d{3})[–-](\d{2})\b(?!\d)/g, (m, a, b) => `${yearWords(+a)} to ${two(+b)}`)
    .replace(/\b(1\d{3})[–-](1\d{3})\b/g, (m, a, b) => `${yearWords(+a)} to ${yearWords(+b)}`)
    .replace(/(^|[^\d,.])(1\d{3})\b(?![,.]?\d)(?! (?:men|troops|guns|horse|cavalry|infantry|knights|soldiers|ships|tanks|metres|killed|wagons|archers|km|m)\b)/g, (m, p, y) => p + yearWords(+y))
    .replace(/(\d)[–](\d)/g, '$1 to $2').replace(/−(\d+) ?°C/g, 'minus $1 degrees Celsius').replace(/ ?°C/g, ' degrees Celsius').replace(/(\d)-km\b/g, '$1 kilometre').replace(/(\d) ?km\b/g, '$1 kilometres').replace(/(\d) m\b/g, '$1 metres').replace(/(\d)-mm\b|(\d) mm\b/g, '$1$2 millimetre')
    .replace(/(\d)\+/g, '$1 or more').replace(/(\d)\.(\d\d) ?(a|p)\.m\./g, (m, h, q, x) => `${h} ${q === '00' ? '' : q} ${x} m`).replace(/([ap])\.m\.$/, '$1.m..').replace(/([ap])\.m\.(?= [A-Z])/g, '$1.m..').replace(/\b(\d{1,2}) ?a\.m\./g, '$1 a m').replace(/\b(\d{1,2}) ?p\.m\./g, '$1 p m').replace(/\bc\. ?/g, 'about ').replace(/~/g, 'about ')
    .replace(/(\d),(\d{3})/g, '$1$2').replace(/ \/ /g, ' or ').replace(/\s*[—]\s*/g, ', ').replace(/ – /g, ', ').replace(/–/g, ' ').replace(/\b(St)\. /g, 'Saint ');
}
