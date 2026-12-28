// Music director. With nothing selected it plays music of the period under the timeline cursor;
// when a battle is opened it plays music of the cultures that fought it. It alternates two sources:
//   * free-licence recordings (Internet Archive / Wikimedia Commons: public domain, CC0, CC BY, CC BY-SA, each
//     credited in the app), matched by culture and by the years the music belongs to;
//   * original music composed live in the browser in the idiom of that culture (./composer.js).
// Recordings play through a media element routed into the same Web Audio graph, so volume, mute
// and ducking apply to both.
import { Composer, STYLES } from './composer.js';
import { loadAsset } from '../utils/assets.js';
import CREDITS from '../data/generated/music-credits.json';

// Years each recording belongs to (composition or tradition) and the cultures it can represent.
const WINDOWS = {
  seikilos: [-200, 620], 'byzantine-soma': [500, 1460], 'galician-chant': [1500, 1917],
  'handel-fireworks': [1690, 1790], 'handel-rejoicing': [1690, 1790], 'handel-menuet': [1690, 1790],
  'mozart-figaro': [1760, 1800], 'mozart-flute': [1760, 1800], eroica: [1795, 1830], 'eroica-funebre': [1795, 1945],
  egmont: [1795, 1830], coriolan: [1795, 1830], 'borodin-steppes': [1850, 1917], 'rimsky-easter': [1850, 1917],
  vltava: [1848, 1918], 'chopin-heroic': [1830, 1918], marseillaise: [1792, 1945], 'overture-1812': [1805, 1830],
  hohenfriedberger: [1740, 1871], 'rule-britannia': [1740, 1918], radetzky: [1848, 1918], rakoczi: [1700, 1945],
  'boje-tsarya': [1833, 1917], 'wacht-am-rhein': [1840, 1918], garibaldi: [1848, 1945], 'turkish-medley': [1700, 1922],
  tipperary: [1912, 1920], 'over-there': [1917, 1920],
  // Pieces generated for this website with Lyria (vidIQ plugin), each written for one period and region.
  'lyria-byzantine': [450, 1453], 'lyria-maqam': [632, 1500], 'lyria-norse': [700, 1100], 'lyria-steppe': [1200, 1480],
  'lyria-estampie': [1200, 1450], 'lyria-renaissance': [1450, 1650],
  // Pieces composed for this website with ACE-Step 1.5 (scripts/music): these keep to their years exactly.
  'ace-legion': [100, 476], 'ace-crusade': [1095, 1291], 'ace-pike': [1600, 1690], 'ace-highland': [1640, 1760],
  'ace-trenches': [1914, 1918], 'ace-ww2': [1939, 1945],
};
const written = (key) => key.startsWith('ace-');
// Where a battle must lie for a written piece to be played at it, when that differs from the map regions below;
// the Roman march is left out where no Roman army fought (every other battle here up to 476 had one).
const BATTLEFIELDS = { 'ace-crusade': ['levant', 'balkans', 'iberia', 'west'], 'ace-pike': ['central', 'west', 'north', 'east', 'balkans'] };
const NOT_AT = { 'ace-legion': ['avarayr-451', 'nedao-454'] };
const EVERYWHERE = ['west', 'central', 'iberia', 'balkans', 'levant', 'maghreb', 'north', 'east', 'steppe', 'scotland'];
// Where on the map each generated piece belongs (see regionAt).
const REGIONS = {
  'ace-legion': ['west', 'central', 'iberia', 'balkans', 'levant', 'maghreb'], 'ace-crusade': ['levant', 'west', 'central'],
  'ace-pike': ['central', 'west', 'north', 'east'], 'ace-highland': ['scotland'], 'ace-trenches': EVERYWHERE, 'ace-ww2': EVERYWHERE,
  'lyria-byzantine': ['balkans', 'levant'], 'lyria-maqam': ['levant', 'maghreb', 'iberia'], 'lyria-norse': ['north', 'west', 'scotland'],
  'lyria-steppe': ['steppe', 'east'], 'lyria-estampie': ['west', 'central', 'iberia'], 'lyria-renaissance': ['west', 'central', 'iberia', 'east'],
};
function regionalRecordings(region, year) {
  return CREDITS.filter((c) => REGIONS[c.key]?.includes(region) && year >= WINDOWS[c.key][0] && year <= WINDOWS[c.key][1]);
}

// Culture keys detected from belligerent names (and the war) of a battle.
const CULTURES = [
  ['crusade', /crusad|kingdom of jerusalem|outremer|templar/i],
  ['ottoman', /ottoman|turk(?!men)|sublime porte/i],
  ['islamic', /umayyad|abbasid|caliphate|fatimid|ayyubid|mamluk|moor|almohad|almoravid|emirate|granada|saracen|\barab|seljuk|rashidun|sultanate|safavid|persia|sasanian|sassanid|afsharid|qajar|ilkhan|aghlabid|zirid|hafsid|marinid|nasrid|kurd/i],
  ['steppe', /mongol|golden horde|tatar|\bhuns?\b|avar|cuman|kipchak|pecheneg|khazar|timurid|nogai|kalmyk|crimean khanate/i],
  ['byzantine', /byzantine|eastern roman|empire of nicaea|trebizond/i],
  ['roman', /roman empire|western roman|\brome\b|palmyr|sasanian/i],
  ['russia', /russia|muscov|novgorod|kiev|kyiv|\brus\b|vladimir|soviet|cossack/i],
  ['orthodox', /serbia|bulgaria|wallachia|moldavia|georgia|armenia|montenegro|greek/i],
  ['norse', /viking|norse|norway|danes|danish|denmark|sweden|swedish|iceland|great heathen army/i],
  ['celtic', /scot|irish|ireland|jacobite|welsh|wales|picts/i],
  ['britain', /england|english|britain|british|united kingdom|anglo/i],
  ['france', /france|french|franks|frankish|burgund|armagnac|navarre|vichy/i],
  ['prussia', /prussia|brandenburg/i],
  ['germany', /german|holy roman|saxony|bavaria|swabia|habsburg|austria|hesse|hanover|swiss|switzerland/i],
  ['austria', /austria|habsburg|austro/i],
  ['hungary', /hungar|magyar/i],
  ['czech', /bohemia|czech|hussite|moravia/i],
  ['poland', /poland|polish|lithuania|commonwealth/i],
  ['italy', /ital|venice|venetian|genoa|papal|milan|florence|naples|sicily|sardinia|piedmont|lombard/i],
  ['spain', /spain|spanish|castile|aragon|le[oó]n|portugal|catalan|asturias|nationalist|republican spain/i],
  ['low-countries', /dutch|netherlands|holland|flanders|flemish|brabant|belgi/i],
  ['usa', /united states|american/i],
];

export function culturesOf(battle) {
  const names = [battle.belligerents?.sideA, battle.belligerents?.sideB, battle.participants].flat().filter(Boolean).join(' | ');
  const text = `${names} | ${battle.war || ''}`;
  const sides = [battle.belligerents?.sideA?.join(' ') || '', battle.belligerents?.sideB?.join(' ') || ''];
  const found = new Set();
  for (const [k, re] of CULTURES) if (re.test(text)) found.add(k);
  // Order: cultures of side A first, then side B, so the music alternates between the two.
  const order = [];
  for (const s of sides) for (const [k, re] of CULTURES) if (re.test(s) && !order.includes(k)) order.push(k);
  for (const k of found) if (!order.includes(k)) order.push(k);
  return order;
}


// Musical periods: much finer than the historical eras, so a new piece starts as the timeline
// crosses each one (not one piece from 300 to 1070).
export const PERIODS = [
  [100, 'principate', 'Roman Principate'], [284, 'late-roman', 'Late Roman Empire'], [476, 'migration', 'Migration period'],
  [610, 'arab-conquests', 'Age of the Arab conquests'], [750, 'carolingian', 'Carolingian age'], [900, 'viking', 'Viking and Ottonian age'],
  [1070, 'crusades', 'Age of the Crusades'], [1200, 'gothic', 'Gothic and Mongol age'], [1300, 'ars-nova', 'Fourteenth century'],
  [1450, 'renaissance', 'Renaissance'], [1550, 'late-renaissance', 'Late Renaissance'], [1650, 'early-baroque', 'Early Baroque'],
  [1720, 'high-baroque', 'High Baroque and Classical'], [1789, 'revolution', 'Revolution and Napoleon'], [1815, 'romantic', 'Romantic era'],
  [1870, 'late-romantic', 'Late Romantic era'], [1914, 'great-war', 'Great War'], [1918, 'interwar', 'Interwar years'], [1936, 'ww2', 'Second World War'],
];
export function periodAt(year) {
  let cur = PERIODS[0];
  for (const p of PERIODS) if (year >= p[0]) cur = p;
  return { start: cur[0], id: cur[1], name: cur[2] };
}

/** Region of the map under the view centre (lon, lat in degrees). */
export function regionAt(lon, lat) {
  if (lat < 37.5 && lon > 25) return 'levant';
  if (lat < 37 && lon <= 25) return 'maghreb';
  if (lon < -1 && lat < 43.8) return 'iberia';
  if (lat > 54.8 && lon < -1.8) return 'scotland';
  if (lat > 55.5 && lon < 32) return 'north';
  if (lon > 33 && lat >= 44) return 'steppe';
  if (lon >= 18 && lon <= 34 && lat < 46) return 'balkans';
  if (lon > 21 && lat >= 46) return 'east';
  if (lon < 4) return 'west';
  return 'central';
}

/** The composed style for a period and region, in the idiom of who ruled or lived there. */
function regionalStyle(year, region) {
  const base = (() => {
    if (year < 476) return 'antique';
    if (year < 1200) return 'chant';
    if (year < 1450) return 'estampie';
    if (year < 1650) return 'renaissance';
    if (year < 1789) return 'baroque';
    if (year < 1815) return 'fife';
    if (year < 1914) return 'romantic';
    if (year < 1936) return 'greatWar';
    return 'modernWar';
  })();
  if (year >= 1914) return base;
  switch (region) {
    case 'levant': return year < 330 ? 'antique' : year < 634 ? 'byzantine' : year < 1517 ? 'maqam' : 'mehter';
    case 'maghreb': return year < 430 ? 'antique' : year < 650 ? 'chant' : 'maqam';
    case 'iberia': return year >= 711 && year < 1250 ? 'maqam' : year >= 1250 && year < 1492 ? (year % 2 ? 'estampie' : 'maqam') : base;
    case 'balkans': return year < 330 ? 'antique' : year < 1453 ? 'byzantine' : year < 1830 ? 'mehter' : 'orthodox';
    case 'steppe': return year < 900 ? 'steppe' : year < 1237 ? 'orthodox' : year < 1480 ? 'steppe' : year < 1815 ? 'orthodox' : base;
    case 'north': case 'scotland': return year < 1100 ? 'norse' : base;
    case 'east': return year >= 900 && year < 1700 ? 'orthodox' : base;
    default: return base;
  }
}
// A second composed style that suits the period, so the programme alternates.
function secondStyle(year, region, first) {
  const alt = regionalStyle(year, 'central');
  if (alt !== first) return alt;
  if (year < 476) return 'chant';
  if (year < 1100) return region === 'north' || region === 'scotland' ? 'chant' : 'norse';
  if (year < 1450) return 'chant';
  if (year >= 1690 && year < 1900 && (region === 'west' || region === 'north' || region === 'scotland')) return 'celtic';
  return null;
}

const ERA_STYLE = {
  roman: 'antique', 'early-medieval': 'chant', 'high-medieval': 'chant', 'late-medieval': 'estampie',
  gunpowder: 'renaissance', absolutism: 'baroque', napoleonic: 'fife', nationalism: 'romantic',
  ww1: 'greatWar', interwar: 'greatWar', ww2: 'modernWar',
};
const ERA_TAGS = {
  roman: ['roman', 'greek'], 'early-medieval': ['early-medieval', 'byzantine'], 'high-medieval': ['high-medieval'],
  'late-medieval': ['late-medieval'], gunpowder: ['gunpowder'], absolutism: ['absolutism'], napoleonic: ['napoleonic'],
  nationalism: ['nationalism'], ww1: ['ww1', 'lament'], interwar: ['interwar', 'lament'], ww2: ['ww2', 'lament'],
};

function styleFor(culture, year, era) {
  switch (culture) {
    case 'ottoman': return year >= 1300 ? 'mehter' : 'maqam';
    case 'islamic': return 'maqam';
    case 'steppe': return 'steppe';
    case 'byzantine': return 'byzantine';
    case 'roman': return year < 500 ? 'antique' : null;
    case 'russia': case 'orthodox': return year < 1700 ? 'orthodox' : year < 1917 ? (era === 'napoleonic' ? 'fife' : 'orthodox') : null;
    case 'norse': return year < 1250 ? 'norse' : null;
    case 'celtic': return year >= 1500 && year < 1900 ? 'celtic' : null;
    default: return null;
  }
}

function recordingsFor(tags, year) {
  return CREDITS.filter((c) => {
    const w = WINDOWS[c.key];
    const slack = written(c.key) ? 0 : 1;
    if (w && (year < w[0] - 40 * slack || year > w[1] + 10 * slack)) return false;
    return c.tags.some((t) => tags.includes(t));
  });
}

function hashKey(k) { let h = 2166136261; for (let i = 0; i < k.length; i++) { h ^= k.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

export class MusicDirector {
  constructor(engine) {
    this.engine = engine;
    this.listeners = new Set();
    this.now = null;
    this.context = null;
    this.timer = null;
    this.played = [];
  }

  attach() {
    if (this.ctx || !this.engine.ctx) return;
    const ctx = this.engine.ctx;
    this.ctx = ctx;
    this.bus = ctx.createGain();
    this.bus.gain.value = 0.9;
    this.bus.connect(this.engine.musicOut);
    this.composer = new Composer(ctx, this.bus);
    this.el = new Audio();
    this.el.preload = 'auto';
    this.recGain = ctx.createGain();
    this.recGain.gain.value = 0;
    try {
      ctx.createMediaElementSource(this.el).connect(this.recGain).connect(this.bus);
    } catch (e) {
      console.warn('[music] media element routing unavailable', e);
    }
    this.el.addEventListener('ended', () => this.advance());
  }

  onChange(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  emit() { this.listeners.forEach((fn) => fn(this.now)); }

  /** { era, year, battle } — battle may be null. Restarts the programme only when it changes. */
  setContext(ctxInfo) {
    // Battles: the cultures that fought. Map: the musical period and the region in view.
    // A written piece can begin or end inside a period (Pike and Shot in 1600): that starts a new programme too.
    const region = ctxInfo.region || 'central';
    const own = ctxInfo.battle ? '' : regionalRecordings(region, ctxInfo.year).filter((c) => written(c.key)).map((c) => `:${c.key}`).join('');
    const key = ctxInfo.battle ? `b:${ctxInfo.battle.id}` : `p:${periodAt(ctxInfo.year).id}:${region}${own}`;
    if (this.context?.key === key) { this.context = { ...ctxInfo, key }; return; }
    this.context = { ...ctxInfo, key };
    this.queue = this.programme();
    this.qi = 0;
    // The piece this programme opens with is already on: let it play on instead of starting it again.
    const lead = this.queue[0];
    if (lead?.kind === 'rec' && lead.credit.key === this.playing) { this.qi = 1; return; }
    if (this.ctx && this.engine.started) this.advance(true);
  }

  programme() {
    const { era, year, battle } = this.context;
    const items = [];
    const seen = new Set();
    const where = battle ? regionAt(battle.lon, battle.lat) : this.context.region || 'central';
    // A piece written for one people and place is only played there (never the Highland air in Ireland).
    const fits = (k) => !written(k) || (((battle && BATTLEFIELDS[k]) || REGIONS[k]).includes(where) && !(battle && NOT_AT[k]?.includes(battle.id)));
    const addRec = (c) => { if (!seen.has(c.key) && fits(c.key)) { seen.add(c.key); items.push({ kind: 'rec', credit: c, lead: written(c.key) }); } };
    const addSyn = (style, why) => { if (style && STYLES[style] && !seen.has(`s:${style}`)) { seen.add(`s:${style}`); items.push({ kind: 'syn', style, why }); } };
    if (battle) {
      const cultures = culturesOf(battle);
      for (const c of cultures) {
        recordingsFor([c], year).slice(0, 2).forEach(addRec);
        addSyn(styleFor(c, year, era), c);
      }
      recordingsFor(ERA_TAGS[era] || [], year).slice(0, 2).forEach(addRec);
      addSyn(ERA_STYLE[era], era);
    } else {
      // A composed piece in the idiom of the region and period first (it starts at once), then the
      // period's recordings alternating with a second composed style.
      const region = this.context.region || 'central';
      const first = regionalStyle(year, region);
      // A piece written for this region and period leads, when there is one; then composed music.
      regionalRecordings(region, year).forEach((c) => items.push({ kind: 'rec', credit: c, lead: true }) && seen.add(c.key));
      addSyn(first, region);
      recordingsFor(ERA_TAGS[era] || [], year).forEach(addRec);
      addSyn(secondStyle(year, region, first), era);
    }
    if (!items.length) addSyn('chant', era);
    // Interleave recordings and composed pieces so neither dominates.
    const leads = items.filter((i) => i.lead);
    const recs = items.filter((i) => i.kind === 'rec' && !i.lead), syns = items.filter((i) => i.kind === 'syn');
    const out = [...leads];
    const synFirst = !battle;
    while (recs.length || syns.length) {
      if (synFirst && syns.length) out.push(syns.shift());
      if (recs.length) out.push(recs.shift());
      if (!synFirst && syns.length) out.push(syns.shift());
    }
    return out;
  }

  start() {
    this.attach();
    if (this.context && !this.now) { this.queue = this.queue || this.programme(); this.advance(true); }
  }

  fadeRecording(to, secs) {
    const t = this.ctx.currentTime;
    this.recGain.gain.cancelScheduledValues(t);
    this.recGain.gain.setValueAtTime(this.recGain.gain.value, t);
    this.recGain.gain.linearRampToValueAtTime(to, t + secs);
  }

  async advance(immediate = false) {
    if (this.held || !this.ctx || !this.queue?.length) return;
    clearTimeout(this.timer);
    const item = this.queue[this.qi % this.queue.length];
    this.qi++;
    const token = (this.token = Symbol('track'));
    this.playing = item.kind === 'rec' ? item.credit.key : null;
    // Fade out whatever is playing.
    this.composer.stop(immediate ? 1.2 : 2.5);
    if (!this.el.paused) { this.fadeRecording(0, immediate ? 1.0 : 2.5); }
    await new Promise((r) => setTimeout(r, immediate ? 900 : 2200));
    if (token !== this.token) return;
    this.el.pause();
    if (item.kind === 'rec') {
      try {
        const url = await loadAsset(`audio-${item.credit.key}`);
        if (token !== this.token) return;
        this.el.src = url;
        this.el.currentTime = 0;
        await this.el.play();
        if (token !== this.token) { if (this.held) this.el.pause(); return; }
        this.fadeRecording(0.62, 1.5); // recordings are normalised to −18 LUFS; sit them level with composed pieces
        this.now = { kind: 'rec', title: item.credit.title, artist: item.credit.artist, licence: item.credit.licence, url: item.credit.url };
        this.emit();
        return; // 'ended' advances
      } catch {
        // Recording not packed in this build (or blocked): fall through to a composed piece.
        if (token !== this.token) return;
        this.queue.splice((this.qi - 1) % this.queue.length, 1);
        this.qi = Math.max(0, this.qi - 1);
        if (!this.queue.length) this.queue = [{ kind: 'syn', style: ERA_STYLE[this.context.era] || 'chant' }];
        return this.advance(true);
      }
    }
    this.composer.start(item.style, (hashKey(this.context.key) + this.qi * 7919) % 1e9);
    this.now = { kind: 'syn', title: `Composed live · ${STYLES[item.style].name}`, artist: 'Generated in your browser in the idiom of the period', licence: 'original' };
    this.emit();
    // Composed pieces run ~100 s, then the programme moves on.
    this.timer = setTimeout(() => { if (token === this.token) this.advance(); }, 100000);
  }

  /** Stops the music while a battle is open, and takes it up again afterwards. */
  hold(on) {
    if (!!this.held === on) return;
    this.held = on;
    if (!this.ctx) return;
    if (!on) { if (this.context && this.engine.started) { this.queue = this.queue?.length ? this.queue : this.programme(); this.advance(true); } return; }
    this.stopAll(0.25);
  }

  stopAll(secs = 1) {
    clearTimeout(this.timer);
    this.token = Symbol('stopped');
    this.playing = null;
    this.composer?.stop(secs);
    const token = this.token;
    if (this.el && !this.el.paused) { this.fadeRecording(0, secs); setTimeout(() => { if (token === this.token) this.el.pause(); }, secs * 1000 + 100); }
    this.now = null;
    this.emit();
  }
}

export const MUSIC_CREDITS = CREDITS;
