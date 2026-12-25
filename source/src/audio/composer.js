// Procedural composer: original music generated in the browser in the idiom of each period and
// culture (scales, instruments, rhythms). Nothing here reproduces a specific historical piece; it
// is "in the style of". Instruments are synthesised: Karplus–Strong plucked strings (lyre, oud,
// lute, harpsichord), formant choirs, reeds (aulos, zurna, chanter), breathy flutes (ney, recorder,
// fife), bowed strings, brass, bells and drums, all sent through a generated convolution reverb.

const A4 = 440;
const hz = (semi) => A4 * Math.pow(2, semi / 12); // semitones from A4, fractional = microtones

// Scales in semitones above the tonic (quarter tones allowed).
const SCALES = {
  dorian: [0, 2, 3, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10], // the ancient Greek "Dorian" octave species
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
  aeolian: [0, 2, 3, 5, 7, 8, 10],
  ionian: [0, 2, 4, 5, 7, 9, 11],
  harmonic: [0, 2, 3, 5, 7, 8, 11],
  hijaz: [0, 1, 4, 5, 7, 8, 10],
  rast: [0, 2, 3.5, 5, 7, 9, 10.5],
  bayati: [0, 1.5, 3, 5, 7, 8, 10],
  pentatonic: [0, 2, 4, 7, 9],
  minorPenta: [0, 3, 5, 7, 10],
};

// Style sheets. tonic: semitones from A4. beat: seconds per beat. meter: beats per bar.
// voices: which instruments play; perc: a drum pattern name; harmony: 'drone' | 'fifths' | 'triads'.
// Measured mean levels differ by style; these trims (dB) bring them all to about −24 dB.
const TRIM_DB = { antique: 5.5, chant: 3.3, byzantine: 4.0, norse: 5, estampie: -0.5, maqam: -1.4, mehter: 1.3, steppe: 0.6, renaissance: -0.9, baroque: 1.2, fife: -0.2, orthodox: 2.4, celtic: 1.9, romantic: 1.7, greatWar: 3.1, modernWar: 1.5 };

export const STYLES = {
  antique: { name: 'Ancient Mediterranean', scale: 'phrygian', tonic: -5, beat: 0.62, meter: 3, lead: 'lyre', second: 'aulos', bass: null, harmony: 'drone', drone: 'aulos', perc: 'frame', reverb: 'hall', density: 0.55 },
  chant: { name: 'Latin plainchant', scale: 'dorian', tonic: -7, beat: 0.78, meter: 4, lead: 'choir', second: 'choir', bass: null, harmony: 'fifths', drone: 'choirLow', perc: null, reverb: 'church', density: 0.8, free: true },
  byzantine: { name: 'Byzantine chant', scale: 'hijaz', tonic: -7, beat: 0.72, meter: 4, lead: 'choir', second: null, bass: null, harmony: 'drone', drone: 'choirLow', perc: null, reverb: 'church', density: 0.85, free: true },
  norse: { name: 'Northern drone and lyre', scale: 'aeolian', tonic: -9, beat: 0.7, meter: 4, lead: 'lyre', second: 'horn', bass: null, harmony: 'drone', drone: 'bowedLow', perc: 'frame', reverb: 'hall', density: 0.5 },
  estampie: { name: 'Medieval dance', scale: 'mixolydian', tonic: -2, beat: 0.3, meter: 6, lead: 'recorder', second: 'lute', bass: null, harmony: 'drone', drone: 'hurdy', perc: 'tabor', reverb: 'room', density: 0.75 },
  maqam: { name: 'Maqam (Arabic–Persian)', scale: 'hijaz', tonic: -5, beat: 0.42, meter: 4, lead: 'ney', second: 'oud', bass: null, harmony: 'drone', drone: 'oudLow', perc: 'darbuka', reverb: 'room', density: 0.65, altScales: ['rast', 'bayati', 'hijaz'] },
  mehter: { name: 'Ottoman mehter', scale: 'hijaz', tonic: -3, beat: 0.5, meter: 4, lead: 'zurna', second: 'zurna', bass: null, harmony: 'drone', drone: null, perc: 'mehter', reverb: 'open', density: 0.8, unison: true },
  steppe: { name: 'Steppe', scale: 'minorPenta', tonic: -10, beat: 0.36, meter: 3, lead: 'bowed', second: null, bass: null, harmony: 'drone', drone: 'throat', perc: 'gallop', reverb: 'open', density: 0.55 },
  renaissance: { name: 'Renaissance consort', scale: 'dorian', tonic: -7, beat: 0.55, meter: 4, lead: 'recorder', second: 'viol', bass: 'violLow', harmony: 'triads', drone: null, perc: 'tabor', reverb: 'hall', density: 0.6 },
  baroque: { name: 'Baroque', scale: 'ionian', tonic: -7, beat: 0.42, meter: 4, lead: 'trumpet', second: 'harpsichord', bass: 'cello', harmony: 'triads', drone: null, perc: 'timpani', reverb: 'hall', density: 0.75 },
  fife: { name: 'Fife and drum', scale: 'ionian', tonic: -2, beat: 0.27, meter: 2, lead: 'fife', second: 'fife', bass: null, harmony: 'triads', drone: null, perc: 'snareMarch', reverb: 'open', density: 0.85 },
  orthodox: { name: 'Orthodox choir', scale: 'aeolian', tonic: -9, beat: 0.8, meter: 4, lead: 'choir', second: 'choir', bass: 'choirLow', harmony: 'triads', drone: null, perc: 'bells', reverb: 'church', density: 0.7 },
  celtic: { name: 'Highland pipes', scale: 'mixolydian', tonic: 0, beat: 0.34, meter: 4, lead: 'chanter', second: null, bass: null, harmony: 'drone', drone: 'pipeDrone', perc: 'snareMarch', reverb: 'open', density: 0.8 },
  romantic: { name: 'Romantic', scale: 'harmonic', tonic: -9, beat: 0.62, meter: 4, lead: 'horn', second: 'strings', bass: 'cello', harmony: 'triads', drone: null, perc: 'timpani', reverb: 'hall', density: 0.55 },
  greatWar: { name: 'Great War elegy', scale: 'aeolian', tonic: -11, beat: 0.85, meter: 4, lead: 'trumpetSoft', second: 'strings', bass: 'cello', harmony: 'triads', drone: null, perc: 'distantSnare', reverb: 'hall', density: 0.4 },
  modernWar: { name: 'Twentieth-century war', scale: 'aeolian', tonic: -12, beat: 0.5, meter: 4, lead: 'brass', second: 'strings', bass: 'celloOstinato', harmony: 'triads', drone: null, perc: 'timpani', reverb: 'hall', density: 0.5 },
};

function rng(seed) {
  let s = seed >>> 0 || 7;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
}

/** Plucked string by Karplus–Strong, rendered once per pitch into an AudioBuffer. */
function pluckBuffer(ctx, freq, { decay = 0.996, bright = 0.5, dur = 2.2 } = {}) {
  const sr = ctx.sampleRate;
  const n = Math.floor(sr * dur);
  const buf = ctx.createBuffer(1, n, sr);
  const d = buf.getChannelData(0);
  const period = sr / freq;
  const len = Math.max(2, Math.floor(period));
  const frac = period - len;
  const ring = new Float32Array(len + 2);
  for (let i = 0; i < ring.length; i++) ring[i] = Math.random() * 2 - 1;
  // Soften the excitation for darker instruments.
  for (let p = 0; p < 3 * (1 - bright); p++) for (let i = 1; i < ring.length; i++) ring[i] = 0.5 * (ring[i] + ring[i - 1]);
  let idx = 0;
  let prev = 0;
  for (let i = 0; i < n; i++) {
    const a = ring[idx], b = ring[(idx + 1) % len];
    const out = a + frac * (b - a);
    d[i] = out;
    const nv = decay * (bright * out + (1 - bright) * 0.5 * (out + prev));
    prev = out;
    ring[idx] = nv;
    idx = (idx + 1) % len;
  }
  // Pluck "thump" fades in nicely: short attack ramp.
  for (let i = 0; i < 64; i++) d[i] *= i / 64;
  return buf;
}

function impulse(ctx, seconds, decay) {
  const sr = ctx.sampleRate;
  const n = Math.floor(sr * seconds);
  const buf = ctx.createBuffer(2, n, sr);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay);
  }
  return buf;
}

// Chord progressions (scale degrees of the roots), four bars each; a period uses two of them.
const PROGRESSIONS = {
  renaissance: [[0, 6, 0, 4], [0, 3, 6, 0], [0, 4, 6, 3]],
  baroque: [[0, 5, 3, 4], [0, 3, 4, 0], [0, 1, 4, 0], [0, 5, 1, 4]],
  fife: [[0, 4, 0, 4], [0, 3, 4, 0]],
  orthodox: [[0, 3, 6, 0], [0, 5, 3, 4], [0, 6, 2, 4]],
  romantic: [[0, 5, 3, 4], [0, 3, 5, 4], [0, 2, 5, 4]],
  greatWar: [[0, 5, 3, 4], [0, 3, 0, 4], [0, 5, 6, 0]],
  modernWar: [[0, 5, 6, 0], [0, 3, 5, 6], [0, 6, 5, 4]],
};
// Rhythm cells (beats) that fill one bar exactly.
const RHYTHMS = {
  2: [[1, 1], [0.5, 0.5, 1], [1, 0.5, 0.5], [0.75, 0.25, 1], [0.5, 0.5, 0.5, 0.5]],
  3: [[2, 1], [1, 1, 1], [1.5, 0.5, 1], [1, 0.5, 0.5, 1], [3]],
  4: [[1, 1, 1, 1], [2, 1, 1], [1, 1, 2], [1.5, 0.5, 1, 1], [1, 0.5, 0.5, 2], [2, 2], [0.5, 0.5, 1, 1, 1], [3, 1]],
  6: [[2, 1, 2, 1], [3, 2, 1], [1, 1, 1, 3], [2, 1, 3], [3, 3]],
};
const BASS = { baroque: 'walking', renaissance: 'rootFifth', romantic: 'rootFifth', greatWar: 'root', modernWar: 'ostinato', orthodox: 'root' };

export class Composer {
  constructor(ctx, out) {
    this.ctx = ctx;
    this.out = ctx.createGain();
    this.out.gain.value = 0;
    this.out.connect(out);
    this.dry = ctx.createGain();
    this.dry.connect(this.out);
    this.verb = ctx.createConvolver();
    this.verbGain = ctx.createGain();
    this.verb.connect(this.verbGain).connect(this.out);
    this.irs = {
      room: impulse(ctx, 1.4, 3.2),
      hall: impulse(ctx, 2.6, 2.6),
      church: impulse(ctx, 4.6, 2.2),
      open: impulse(ctx, 1.8, 4.5),
    };
    this.noise = (() => {
      const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      return b;
    })();
    this.pluckCache = new Map();
    this.timer = null;
    this.style = null;
  }

  send(node, wet = 0.35) {
    node.connect(this.dry);
    const g = this.ctx.createGain();
    g.gain.value = wet;
    node.connect(g).connect(this.verb);
  }

  start(styleId, seed = Date.now()) {
    const st = STYLES[styleId] || STYLES.chant;
    this.styleId = styleId;
    this.style = { ...st };
    if (st.altScales) this.style.scale = st.altScales[seed % st.altScales.length];
    this.rand = rng(seed);
    this.verb.buffer = this.irs[st.reverb] || this.irs.hall;
    this.verbGain.gain.value = st.reverb === 'church' ? 0.9 : 0.55;
    const t = this.ctx.currentTime;
    this.out.gain.cancelScheduledValues(t);
    this.out.gain.setValueAtTime(this.out.gain.value, t);
    this.out.gain.linearRampToValueAtTime(0.6 * Math.pow(10, (TRIM_DB[styleId] || 0) / 20), t + 3);
    this.next = t + 0.2;
    this.periods = 0;
    this.newPiece();
    this.startDrone();
    clearInterval(this.timer);
    this.timer = setInterval(() => this.schedule(), 120);
  }

  stop(fade = 2.5) {
    const t = this.ctx.currentTime;
    this.out.gain.cancelScheduledValues(t);
    this.out.gain.setValueAtTime(this.out.gain.value, t);
    this.out.gain.linearRampToValueAtTime(0, t + fade);
    clearInterval(this.timer);
    this.timer = null;
    const drones = this.drones || [];
    this.drones = [];
    setTimeout(() => drones.forEach((n) => { try { n.stop(); } catch { /* already stopped */ } }), fade * 1000 + 200);
  }

  // ---- Composition --------------------------------------------------------------------------
  // Pieces are built in bars. An 8-bar period is a question (bars 1–4, ending on a half cadence)
  // and an answer (bars 5–8, reusing the opening rhythm and closing on the tonic). Strong beats take
  // tones of the bar's chord, weak beats move by step towards the next one, phrases rise and fall
  // in loudness. Modal styles (drone harmony) treat the tonic triad as the "chord" and ornament more.
  newPiece() {
    const r = this.rand;
    const st = this.style;
    const prog = PROGRESSIONS[this.styleId] || (st.harmony === 'triads' ? [[0, 3, 4, 0], [0, 5, 3, 4]] : [[0, 0, 0, 0]]);
    const pa = prog[Math.floor(r() * prog.length)], pb = prog[Math.floor(r() * prog.length)];
    const half = st.harmony === 'triads' ? 4 : 0;
    // Chord roots (scale degrees) per bar: question ends on V, answer on I.
    this.chords = [pa[0], pa[1], pa[2], half, pb[0], pb[1], pb[2] === 0 ? 3 : pb[2], 0].map((c) => (st.harmony === 'triads' ? c : 0));
    const cells = (RHYTHMS[st.meter] || RHYTHMS[4]).filter((c) => (st.free ? c.every((d) => d >= 1) : true));
    const pick = () => cells[Math.floor(r() * cells.length)];
    const bar0 = pick(), bar1 = pick(), bar2 = pick();
    const rhythm = [bar0, bar1, bar2, [st.meter], bar0, bar1, pick(), [st.meter]];
    const scaleLen = SCALES[st.scale].length;
    const tones = (root) => [root, root + 2, root + 4].flatMap((d) => [d - scaleLen, d, d + scaleLen]);
    let cur = Math.floor(r() * 3);
    const bars = [];
    rhythm.forEach((cell, bi) => {
      const notes = [];
      let beat = 0;
      const ct = tones(this.chords[bi]);
      cell.forEach((dur, ni) => {
        const strong = ni === 0 || Number.isInteger(beat) && beat % (st.meter === 6 ? 3 : 2) === 0;
        let d;
        if (bi === 7 || (bi === 3 && ni === cell.length - 1)) {
          // Cadence: land on the chord's root, nearest octave to where we are.
          const root = this.chords[bi];
          d = [root - scaleLen, root, root + scaleLen].reduce((a, c) => (Math.abs(c - cur) < Math.abs(a - cur) ? c : a));
        } else if (strong) {
          // Nearest chord tone, sometimes leaping to the next one up or down for shape.
          const sorted = ct.slice().sort((x, y) => Math.abs(x - cur) - Math.abs(y - cur));
          d = sorted[r() < 0.7 ? 0 : Math.min(sorted.length - 1, 1 + Math.floor(r() * 2))];
        } else {
          d = cur + (r() < 0.5 ? 1 : -1) * (r() < 0.85 ? 1 : 2);
        }
        d = Math.max(-3, Math.min(scaleLen + 4, d));
        notes.push({ beat, dur, d, strong });
        cur = d;
        beat += dur;
      });
      bars.push(notes);
    });
    // The answer repeats the opening contour (a sequence), adjusted to its chords.
    for (const [src, dst] of [[0, 4], [1, 5]]) {
      const ct = tones(this.chords[dst]);
      bars[dst] = bars[src].map((n) => {
        const nearest = ct.reduce((a, c) => (Math.abs(c - n.d) < Math.abs(a - n.d) ? c : a));
        return { ...n, d: n.strong ? nearest : n.d };
      });
    }
    // Ornament modal lines: turns and passing notes on longer values.
    if (st.harmony !== 'triads' && !st.free) {
      for (const notes of bars) {
        for (let i = notes.length - 1; i >= 0; i--) {
          const n = notes[i];
          if (n.dur >= 1 && r() < st.density * 0.45) notes.splice(i, 1, { ...n, dur: n.dur / 2 }, { beat: n.beat + n.dur / 2, dur: n.dur / 2, d: n.d + (r() < 0.5 ? 1 : -1), strong: false });
        }
      }
    }
    this.bars = bars;
    this.barIdx = 0;
    this.counter = st.harmony === 'triads' ? (r() < 0.6 ? 'thirds' : 'pads') : st.harmony === 'fifths' ? 'fifths' : st.unison ? 'unison' : 'sparse';
  }

  degToSemi(d) {
    const sc = SCALES[this.style.scale];
    const n = sc.length;
    const o = Math.floor(d / n);
    return sc[((d % n) + n) % n] + 12 * o;
  }

  /** Offline rendering (tests, previews): schedule everything up to `until` seconds at once. */
  renderAhead(until) {
    clearInterval(this.timer);
    this.schedule(until);
  }

  schedule(until) {
    const ctx = this.ctx;
    if (!this.style) return;
    const st = this.style;
    const horizon = until ?? ctx.currentTime + 0.8;
    while (this.next < horizon) {
      const bi = this.barIdx;
      const t0 = this.next;
      const b = st.beat;
      const barLen = st.meter * b;
      if (bi >= this.bars.length) {
        // A breath between periods; every third period is newly composed.
        this.periods = (this.periods || 0) + 1;
        if (this.periods % 3 === 0) this.newPiece(); else this.barIdx = 0;
        if (this.periods % 3 === 0) this.next += barLen;
        continue;
      }
      const chord = this.chords[bi];
      const rootSemi = st.tonic + this.degToSemi(chord);
      // Loudness arc over each four-bar phrase, accent on downbeats.
      const arc = 0.72 + 0.28 * Math.sin((Math.PI * ((bi % 4) + 0.5)) / 4);
      const swing = st.free ? () => (this.rand() - 0.5) * 0.06 * b : () => 0;
      for (const n of this.bars[bi]) {
        const t = t0 + n.beat * b + swing();
        const dur = n.dur * b * (st.free ? 0.98 : 0.92);
        const semi = st.tonic + this.degToSemi(n.d);
        const vel = arc * (n.strong ? 1 : 0.82);
        this.play(st.lead, hz(semi + 12), t, dur, vel);
        if (!st.second) continue;
        if (this.counter === 'unison') this.play(st.second, hz(semi), t, dur * 0.95, 0.55 * vel);
        else if (this.counter === 'thirds') this.play(st.second, hz(st.tonic + this.degToSemi(n.d - 2) + 12), t, dur * 0.95, 0.5 * vel);
        else if (this.counter === 'fifths') this.play(st.second, hz(st.tonic + this.degToSemi(n.d - 4) + 12), t, dur * 0.95, 0.55 * vel);
        else if (this.counter === 'sparse' && n.strong && this.rand() < 0.5) this.play(st.second, hz(semi), t, dur * 1.5, 0.45 * vel);
      }
      // Harmony on the bar: bass line and chord.
      if (st.bass) {
        const pat = BASS[this.styleId] || 'root';
        const fifth = st.tonic + this.degToSemi(chord + 4) - 12;
        const third = st.tonic + this.degToSemi(chord + 2) - 12;
        if (pat === 'root') this.play(st.bass, hz(rootSemi - 12), t0, barLen * 0.95, 0.7 * arc);
        else if (pat === 'rootFifth') { this.play(st.bass, hz(rootSemi - 12), t0, barLen * 0.48, 0.7 * arc); this.play(st.bass, hz(fifth), t0 + barLen / 2, barLen * 0.45, 0.6 * arc); }
        else if (pat === 'walking') [rootSemi - 12, third, fifth, rootSemi].slice(0, st.meter).forEach((sm, i) => this.play(st.bass, hz(sm), t0 + i * b, b * 0.9, 0.62 * arc));
        else if (pat === 'ostinato') for (let i = 0; i < st.meter * 2; i++) this.play(st.bass, hz((i % 4 === 3 ? fifth : rootSemi - 12)), t0 + i * b / 2, b * 0.45, (i % 2 ? 0.45 : 0.6) * arc);
      }
      if (st.harmony === 'triads' && st.second && (this.counter === 'pads' || bi % 2 === 0)) {
        const chordTones = [0, 2, 4].map((k) => st.tonic + this.degToSemi(chord + k));
        if (st.second === 'harpsichord') chordTones.concat([chordTones[0] + 12]).forEach((sm, i) => this.play('harpsichord', hz(sm), t0 + i * b * 0.5, b * 1.5, 0.3 * arc));
        else chordTones.forEach((sm) => this.play('strings', hz(sm), t0, barLen, 0.18 * arc));
      }
      if (st.perc) this.drums(st.perc, t0, barLen);
      this.barIdx++;
      this.next += barLen;
    }
  }

  // ---- Instruments ---------------------------------------------------------------------------
  env(g, t, a, peak, d, sus, rel, dur) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.linearRampToValueAtTime(peak * sus, t + a + d);
    g.gain.setValueAtTime(peak * sus, t + Math.max(a + d, dur));
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(a + d, dur) + rel);
    return t + Math.max(a + d, dur) + rel;
  }

  osc(type, freq, t, end, vib = 0, vibRate = 5) {
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (vib) {
      const l = this.ctx.createOscillator();
      l.frequency.value = vibRate;
      const lg = this.ctx.createGain();
      lg.gain.setValueAtTime(0, t);
      lg.gain.linearRampToValueAtTime(freq * vib, t + 0.35);
      l.connect(lg).connect(o.frequency);
      l.start(t); l.stop(end);
    }
    o.start(t); o.stop(end);
    return o;
  }

  breath(t, end, freq, q, gain) {
    const s = this.ctx.createBufferSource();
    s.buffer = this.noise;
    s.loop = true;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = freq; bp.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.value = gain;
    s.connect(bp).connect(g);
    s.start(t, Math.random()); s.stop(end);
    return g;
  }

  pluck(freq, t, vel, opts) {
    const key = `${Math.round(freq * 10)}-${opts.bright}-${opts.decay}`;
    let buf = this.pluckCache.get(key);
    if (!buf) { buf = pluckBuffer(this.ctx, freq, opts); this.pluckCache.set(key, buf); if (this.pluckCache.size > 160) this.pluckCache.delete(this.pluckCache.keys().next().value); }
    const s = this.ctx.createBufferSource();
    s.buffer = buf;
    const g = this.ctx.createGain();
    g.gain.value = vel;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = opts.lp || 5000;
    s.connect(f).connect(g);
    this.send(g, opts.wet ?? 0.3);
    s.start(t);
  }

  play(inst, freq, t, dur, vel = 1) {
    const ctx = this.ctx;
    const v = vel * 0.22;
    const voice = (type, filt, a, d, s, r, vib, peak = v, wet = 0.35) => {
      const g = ctx.createGain();
      const end = this.env(g, t, a, peak, d, s, r, dur);
      const o = this.osc(type, freq, t, end + 0.05, vib);
      if (filt) o.connect(filt).connect(g); else o.connect(g);
      this.send(g, wet);
      return { g, end };
    };
    const lp = (f, q = 0.7) => { const b = ctx.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = f; b.Q.value = q; return b; };
    const bp = (f, q) => { const b = ctx.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; return b; };
    switch (inst) {
      case 'lyre': return this.pluck(freq, t, v * 2.4, { bright: 0.35, decay: 0.997, lp: 3200 });
      case 'oud': return this.pluck(freq, t, v * 2.6, { bright: 0.45, decay: 0.995, lp: 2600 });
      case 'oudLow': return this.pluck(freq / 2, t, v * 2, { bright: 0.3, decay: 0.996, lp: 1400 });
      case 'lute': return this.pluck(freq, t, v * 2, { bright: 0.55, decay: 0.995, lp: 3800 });
      case 'harpsichord': return this.pluck(freq, t, v * 1.6, { bright: 0.9, decay: 0.994, lp: 7000, wet: 0.25 });
      case 'aulos': case 'zurna': case 'chanter': {
        // Double reed: bright saw through a nasal formant, a little breath.
        const nasal = inst === 'zurna' ? 1900 : inst === 'chanter' ? 1500 : 1100;
        const { g, end } = voice('sawtooth', bp(nasal, 1.1), 0.03, 0.05, 0.85, 0.08, inst === 'zurna' ? 0.012 : 0.006, v * (inst === 'zurna' ? 1.2 : 0.9));
        this.breath(t, end, freq * 2, 6, 0.02).connect(g);
        if (inst === 'chanter') { const o2 = this.osc('square', freq, t, end); const q = ctx.createGain(); q.gain.value = 0.25; o2.connect(lp(2500)).connect(q).connect(g); }
        return;
      }
      case 'ney': case 'recorder': case 'fife': {
        const { g, end } = voice(inst === 'ney' ? 'sine' : 'triangle', null, inst === 'ney' ? 0.12 : 0.03, 0.05, 0.9, 0.12, inst === 'fife' ? 0.004 : 0.012, v * (inst === 'fife' ? 0.9 : 1.1), inst === 'ney' ? 0.5 : 0.35);
        this.breath(t, end, freq, inst === 'ney' ? 3 : 8, inst === 'ney' ? 0.08 : 0.03).connect(g);
        return;
      }
      case 'choir': case 'choirLow': {
        // "Ah" vowel: two detuned saws through three formant bands, slow swell and vibrato.
        const g = ctx.createGain();
        const end = this.env(g, t, 0.18, v * (inst === 'choirLow' ? 0.8 : 0.9), 0.1, 0.9, 0.5, dur);
        const f = inst === 'choirLow' ? freq / 2 : freq;
        const mix = ctx.createGain(); mix.gain.value = 0.5;
        [0.997, 1.003].forEach((k) => { const o = this.osc('sawtooth', f * k, t, end + 0.1, 0.008, 4.8 + Math.random()); o.connect(mix); });
        [[800, 6, 1], [1150, 8, 0.5], [2900, 10, 0.25]].forEach(([fr, q, a]) => { const b = bp(fr, q); const ga = ctx.createGain(); ga.gain.value = a * 2.2; mix.connect(b).connect(ga).connect(g); });
        this.send(g, 0.7);
        return;
      }
      case 'horn': return voice('sawtooth', lp(900, 1), 0.08, 0.1, 0.8, 0.3, 0.004, v * 0.9);
      case 'brass': return voice('sawtooth', lp(1400, 1.5), 0.05, 0.1, 0.75, 0.25, 0.005, v);
      case 'trumpet': return voice('sawtooth', lp(2600, 1.2), 0.02, 0.06, 0.8, 0.12, 0.005, v * 0.85);
      case 'trumpetSoft': return voice('sawtooth', lp(1600, 1), 0.06, 0.1, 0.8, 0.4, 0.006, v * 0.8, 0.6);
      case 'bowed': case 'viol': case 'strings': {
        const g = ctx.createGain();
        const end = this.env(g, t, inst === 'strings' ? 0.35 : 0.12, v * (inst === 'strings' ? 0.55 : 0.8), 0.1, 0.9, 0.4, dur);
        const f = lp(inst === 'bowed' ? 1700 : 2400);
        [0.996, 1, 1.004].forEach((k) => this.osc('sawtooth', freq * k, t, end + 0.1, 0.007, 5.5).connect(f));
        f.connect(g); this.send(g, 0.45);
        return;
      }
      case 'violLow': case 'cello': case 'celloOstinato': {
        if (inst === 'celloOstinato') {
          // Repeated eighths on the root: the pulse of twentieth-century war scores.
          for (let i = 0; i < Math.round(dur / (this.style.beat / 2)); i++) {
            const tt = t + i * (this.style.beat / 2);
            const g = ctx.createGain();
            const end = this.env(g, tt, 0.01, v * 0.7, 0.08, 0.4, 0.08, this.style.beat / 2.2);
            this.osc('sawtooth', freq, tt, end).connect(lp(700)).connect(g);
            this.send(g, 0.3);
          }
          return;
        }
        return voice('sawtooth', lp(inst === 'cello' ? 900 : 1200), 0.12, 0.1, 0.85, 0.3, 0.005, v * 0.8);
      }
      case 'bowedLow': case 'hurdy': case 'pipeDrone': case 'throat':
        return; // continuous drones are started separately
      default: return voice('triangle', null, 0.02, 0.1, 0.7, 0.2, 0, v);
    }
  }

  startDrone() {
    const ctx = this.ctx;
    const st = this.style;
    this.drones = [];
    if (!st.drone) return;
    const root = hz(st.tonic - 12);
    const g = ctx.createGain();
    g.gain.value = 0;
    g.gain.linearRampToValueAtTime(st.drone === 'pipeDrone' ? 0.05 : 0.04, ctx.currentTime + 4);
    const add = (type, f, filt) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.connect(filt); o.start(); this.drones.push(o); };
    let filt;
    if (st.drone === 'throat') {
      // Overtone singing: a low saw with a narrow resonance gliding across the harmonics.
      filt = ctx.createBiquadFilter(); filt.type = 'bandpass'; filt.Q.value = 18; filt.frequency.value = root * 6;
      const l = ctx.createOscillator(); l.frequency.value = 0.09; const lg = ctx.createGain(); lg.gain.value = root * 3;
      l.connect(lg).connect(filt.frequency); l.start(); this.drones.push(l);
      const body = ctx.createBiquadFilter(); body.type = 'lowpass'; body.frequency.value = 500;
      add('sawtooth', root / 2, body); body.connect(g);
      add('sawtooth', root / 2 * 1.002, filt);
      const boost = ctx.createGain(); boost.gain.value = 4; filt.connect(boost).connect(g);
    } else {
      filt = ctx.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = st.drone === 'pipeDrone' ? 1400 : 700;
      add('sawtooth', root, filt); add('sawtooth', root * 1.003, filt);
      if (st.drone !== 'bowedLow') add('sawtooth', root * 1.5, filt);
      if (st.drone === 'pipeDrone') add('sawtooth', root / 2, filt);
      filt.connect(g);
    }
    this.send(g, 0.5);
  }

  // ---- Percussion ----------------------------------------------------------------------------
  hit(t, { freq = 80, drop = 40, dur = 0.4, gain = 0.4, noise = 0.2, nf = 1200, nq = 0.8, ntype = 'bandpass' }) {
    const ctx = this.ctx;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(freq + drop, t);
    o.frequency.exponentialRampToValueAtTime(freq, t + 0.06);
    o.connect(g); o.start(t); o.stop(t + dur + 0.05);
    if (noise) {
      const s = ctx.createBufferSource(); s.buffer = this.noise;
      const f = ctx.createBiquadFilter(); f.type = ntype; f.frequency.value = nf; f.Q.value = nq;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(noise, t); ng.gain.exponentialRampToValueAtTime(0.0001, t + dur * 0.6);
      s.connect(f).connect(ng).connect(g); s.start(t, Math.random()); s.stop(t + dur);
    }
    this.send(g, 0.25);
  }

  drums(kind, t, span) {
    const b = this.style.beat;
    const r = this.rand;
    const steps = Math.max(1, Math.round(span / b));
    for (let i = 0; i < steps; i++) {
      const tt = t + i * b;
      this.pc = (this.pc || 0) + 1;
      const pos = this.pc % (this.style.meter * 2);
      switch (kind) {
        case 'frame': if (pos % this.style.meter === 0) this.hit(tt, { freq: 70, drop: 30, dur: 0.6, gain: 0.35, noise: 0.08, nf: 300 }); else if (r() < 0.3) this.hit(tt, { freq: 180, drop: 20, dur: 0.15, gain: 0.12, noise: 0.15, nf: 2000 }); break;
        case 'tabor': if (pos % 3 === 0) this.hit(tt, { freq: 150, drop: 40, dur: 0.18, gain: 0.25, noise: 0.25, nf: 2500, nq: 1.5 }); else if (r() < 0.4) this.hit(tt, { freq: 200, drop: 10, dur: 0.08, gain: 0.1, noise: 0.2, nf: 3000 }); break;
        case 'darbuka': {
          // Maqsum: DUM tek - tek DUM - tek -
          const pat = ['D', 't', '-', 't', 'D', '-', 't', '-'][pos % 8];
          if (pat === 'D') this.hit(tt, { freq: 90, drop: 50, dur: 0.35, gain: 0.35, noise: 0.05, nf: 400 });
          if (pat === 't') this.hit(tt, { freq: 400, drop: 0, dur: 0.07, gain: 0.08, noise: 0.35, nf: 4000, nq: 2 });
          if (r() < 0.25) this.hit(tt + b / 2, { freq: 400, drop: 0, dur: 0.05, gain: 0.05, noise: 0.25, nf: 4500, nq: 2 });
          break;
        }
        case 'mehter':
          // Davul on the beats, kös on the downbeat, zil (cymbals) on the offbeats.
          if (pos % 4 === 0) this.hit(tt, { freq: 48, drop: 30, dur: 0.9, gain: 0.4, noise: 0.12, nf: 200 });
          else this.hit(tt, { freq: 85, drop: 20, dur: 0.35, gain: 0.24, noise: 0.1, nf: 500 });
          this.hit(tt + b / 2, { freq: 3000, drop: 0, dur: 0.5, gain: 0.02, noise: 0.25, nf: 7000, nq: 0.5, ntype: 'highpass' });
          break;
        case 'gallop': this.hit(tt, { freq: 110, drop: 30, dur: 0.2, gain: 0.25, noise: 0.1, nf: 800 }); this.hit(tt + b * 0.33, { freq: 120, drop: 20, dur: 0.15, gain: 0.15, noise: 0.08, nf: 800 }); break;
        case 'snareMarch':
          this.hit(tt, { freq: 190, drop: 20, dur: 0.18, gain: 0.12, noise: 0.45, nf: 3500, nq: 0.6, ntype: 'highpass' });
          if (r() < 0.5) this.hit(tt + b / 2, { freq: 190, drop: 10, dur: 0.1, gain: 0.06, noise: 0.3, nf: 3500, nq: 0.6, ntype: 'highpass' });
          if (pos % 4 === 0) this.hit(tt, { freq: 55, drop: 25, dur: 0.5, gain: 0.35, noise: 0.05, nf: 200 });
          break;
        case 'distantSnare': if (r() < 0.35) this.hit(tt, { freq: 190, drop: 10, dur: 0.12, gain: 0.04, noise: 0.2, nf: 2500, ntype: 'highpass' }); break;
        case 'timpani': if (pos % (this.style.meter * 2) === 0 || r() < 0.12) this.hit(tt, { freq: hz(this.style.tonic - 24), drop: 8, dur: 1.4, gain: 0.35, noise: 0.06, nf: 250 }); break;
        case 'bells': if (pos === 0 && r() < 0.5) this.bell(tt, hz(this.style.tonic)); break;
        default: break;
      }
    }
  }

  bell(t, f) {
    [[1, 0.25, 3.5], [2.76, 0.12, 2.2], [5.4, 0.08, 1.4], [8.93, 0.04, 0.8], [0.5, 0.1, 4]].forEach(([k, a, d]) => {
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(a * 0.5, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      this.osc('sine', f * k, t, t + d + 0.05).connect(g);
      this.send(g, 0.6);
    });
  }
}
