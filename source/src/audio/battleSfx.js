// Battle sound effects, synthesised in code: nothing is sampled or downloaded.
//
// At start-up every sound is rendered into a few AudioBuffer variants with small DSP routines:
//   steel on steel     modal synthesis (inharmonic partials of a blade, beating pairs) + impact click
//   shields            band-limited noise through wooden body resonances, metal boss ring
//   mail and harness   granular clusters of tiny high-Q metallic ticks
//   arrows             fletching flutter on a Doppler-swept noise band; bowstring by Karplus–Strong
//   muskets / rifles   N-wave crack, muzzle boom and a long field echo; machine-gun bursts
//   cannon and shells  sub-bass thump, roar and rolling rumble; incoming whistle for shells
//   horses             hoof thuds assembled into a gallop; a massed charge rumble
//   voices             war cries and the melee din from formant-filtered glottal sources
//   drums              war drums (skin noise + pitched body)
// Playback adds a stereo position, distance (level, air absorption, more reverb) and an outdoor
// reverb built from a generated impulse response.

const SR = 44100;

function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
}

/** RBJ biquad, processed in place. */
function biquad(x, type, f, q = 0.707, gainDb = 0) {
  const w = (2 * Math.PI * Math.min(f, SR * 0.45)) / SR, cs = Math.cos(w), sn = Math.sin(w), a = sn / (2 * q);
  let b0, b1, b2, a0, a1, a2;
  if (type === 'lp') { b0 = (1 - cs) / 2; b1 = 1 - cs; b2 = b0; a0 = 1 + a; a1 = -2 * cs; a2 = 1 - a; }
  else if (type === 'hp') { b0 = (1 + cs) / 2; b1 = -(1 + cs); b2 = b0; a0 = 1 + a; a1 = -2 * cs; a2 = 1 - a; }
  else if (type === 'bp') { b0 = a; b1 = 0; b2 = -a; a0 = 1 + a; a1 = -2 * cs; a2 = 1 - a; }
  else { // peaking
    const A = Math.pow(10, gainDb / 40);
    b0 = 1 + a * A; b1 = -2 * cs; b2 = 1 - a * A; a0 = 1 + a / A; a1 = -2 * cs; a2 = 1 - a / A;
  }
  b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const xi = x[i];
    const y = b0 * xi + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = xi; y2 = y1; y1 = y;
    x[i] = y;
  }
  return x;
}

const buf = (sec) => new Float32Array(Math.ceil(sec * SR));
function noise(n, r) { const x = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = r() * 2 - 1; return x; }
function env(x, attack, decay, start = 0) {
  const a = attack * SR, s = start * SR;
  for (let i = 0; i < x.length; i++) {
    const t = i - s;
    x[i] *= t < 0 ? 0 : t < a ? t / a : Math.exp(-(t - a) / (decay * SR));
  }
  return x;
}
function mixInto(dst, src, at = 0, g = 1) {
  const o = Math.floor(at * SR);
  for (let i = 0; i < src.length && o + i < dst.length; i++) if (o + i >= 0) dst[o + i] += src[i] * g;
  return dst;
}
function normalize(x, peak = 0.9) {
  let m = 0;
  for (let i = 0; i < x.length; i++) m = Math.max(m, Math.abs(x[i]));
  if (m > 0) for (let i = 0; i < x.length; i++) x[i] *= peak / m;
  // Short fade-out so loops and tails never click.
  const f = Math.min(x.length, 256);
  for (let i = 0; i < f; i++) x[x.length - 1 - i] *= i / f;
  return x;
}

// ---------------------------------------------------------------- recipes
function sword(r) {
  const out = buf(1.3);
  const f0 = 1100 + r() * 900;
  const ratios = [1, 1.004, 2.31, 2.33, 4.12, 6.6, 9.3, 12.8];
  ratios.forEach((k, j) => {
    const f = f0 * k * (1 + (r() - 0.5) * 0.01), amp = 0.5 / (1 + j * 0.6), dec = 0.9 / (1 + j * 0.45);
    for (let i = 0; i < out.length; i++) out[i] += Math.sin((2 * Math.PI * f * i) / SR) * amp * Math.exp(-i / (dec * SR));
  });
  // The hit itself: a broadband click and a short grinding scrape.
  const click = env(biquad(noise(Math.floor(0.012 * SR), r), 'hp', 1800), 0.0003, 0.003);
  mixInto(out, click, 0, 1.6);
  const scrape = env(biquad(noise(Math.floor(0.12 * SR), r), 'bp', 3500 + r() * 2000, 3), 0.002, 0.03);
  mixInto(out, scrape, 0.002, 0.8 * r());
  return normalize(out);
}
function shield(r) {
  const out = buf(0.5);
  const n = env(noise(out.length, r), 0.001, 0.05);
  const body = biquad(biquad(Float32Array.from(n), 'bp', 220 + r() * 120, 2.5), 'peak', 650, 2, 6);
  mixInto(out, body, 0, 2.2);
  for (let i = 0; i < out.length; i++) out[i] += Math.sin(2 * Math.PI * (95 - i / SR * 60) * i / SR) * 0.6 * Math.exp(-i / (0.06 * SR));
  if (r() < 0.5) { // iron boss
    for (let i = 0; i < out.length; i++) out[i] += Math.sin(2 * Math.PI * 1650 * i / SR) * 0.12 * Math.exp(-i / (0.18 * SR));
  }
  return normalize(out);
}
function mail(r) {
  const out = buf(0.6);
  const grains = 70;
  for (let g = 0; g < grains; g++) {
    const at = Math.pow(r(), 1.6) * 0.45;
    const tick = env(biquad(noise(Math.floor(0.012 * SR), r), 'bp', 4500 + r() * 5000, 12), 0.0002, 0.004);
    mixInto(out, tick, at, 0.3 + r() * 0.7);
  }
  return normalize(biquad(out, 'hp', 2500));
}
function arrow(r) {
  const out = buf(0.9);
  const n = noise(out.length, r);
  // Swept band-pass (Doppler fall) with fletching flutter.
  const f1 = 3200 + r() * 1200, f2 = 700 + r() * 300, flut = 28 + r() * 20;
  let y1 = 0, y2 = 0, x1 = 0, x2 = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / out.length;
    const f = f1 * Math.pow(f2 / f1, t), w = (2 * Math.PI * f) / SR, a = Math.sin(w) / (2 * 3);
    const b0 = a / (1 + a), b2 = -b0, a1 = (-2 * Math.cos(w)) / (1 + a), a2 = (1 - a) / (1 + a);
    const y = b0 * n[i] + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = n[i]; y2 = y1; y1 = y;
    const amp = Math.sin(Math.PI * t) ** 2 * (0.75 + 0.25 * Math.sin(2 * Math.PI * flut * i / SR));
    out[i] = y * amp;
  }
  return normalize(out);
}
function thunk(r) {
  const out = buf(0.25);
  const n = env(biquad(noise(out.length, r), 'bp', 500 + r() * 400, 1.5), 0.0005, 0.025);
  mixInto(out, n);
  for (let i = 0; i < out.length; i++) out[i] += Math.sin(2 * Math.PI * 140 * i / SR) * 0.4 * Math.exp(-i / (0.03 * SR));
  return normalize(out);
}
function bowstring(r) {
  // Karplus–Strong pluck, damped quickly (a bow is released, not left ringing).
  const out = buf(0.45);
  const f = 95 + r() * 60, N = Math.floor(SR / f);
  const line = noise(N, r);
  let idx = 0;
  for (let i = 0; i < out.length; i++) {
    const a = line[idx], b = line[(idx + 1) % N];
    line[idx] = (a + b) * 0.5 * 0.985;
    out[i] = a * Math.exp(-i / (0.09 * SR));
    idx = (idx + 1) % N;
  }
  return normalize(biquad(out, 'hp', 80));
}
function gunshot(r, modern) {
  const out = buf(modern ? 2.0 : 2.4);
  // N-wave crack (supersonic snap for rifles), then muzzle boom and field echo.
  const crackLen = Math.floor((modern ? 0.0015 : 0.003) * SR);
  for (let i = 0; i < crackLen; i++) out[i] += 1 - (2 * i) / crackLen;
  const crack = env(biquad(noise(Math.floor(0.05 * SR), r), 'hp', modern ? 2500 : 1500), 0.0002, modern ? 0.006 : 0.012);
  mixInto(out, crack, 0, 1.2);
  const boom = env(biquad(biquad(noise(Math.floor(0.6 * SR), r), 'lp', modern ? 400 : 250), 'lp', modern ? 400 : 250), 0.002, modern ? 0.07 : 0.12);
  mixInto(out, boom, 0.001, 3.5);
  const tail = env(biquad(noise(out.length, r), 'lp', 900), 0.05, 0.5, 0.06);
  mixInto(out, tail, 0, 0.12);
  // Late reflection from a treeline.
  mixInto(out, env(biquad(noise(Math.floor(0.3 * SR), r), 'bp', 700, 1), 0.01, 0.08), 0.35 + r() * 0.3, 0.18);
  return normalize(out);
}
function mgBurst(r) {
  const n = 6 + Math.floor(r() * 8), rate = 0.09 + r() * 0.03;
  const out = buf(n * rate + 1.2);
  for (let k = 0; k < n; k++) {
    const shot = env(biquad(noise(Math.floor(0.25 * SR), r), 'lp', 1800), 0.0003, 0.03);
    for (let i = 0; i < 40; i++) shot[i] += 1 - i / 40;
    mixInto(out, shot, k * rate + (r() - 0.5) * 0.006, 0.8 + r() * 0.3);
  }
  mixInto(out, env(biquad(noise(out.length, r), 'lp', 600), 0.05, 0.4, 0.05), 0, 0.12);
  return normalize(out);
}
function cannon(r) {
  const out = buf(4);
  for (let i = 0; i < out.length; i++) out[i] += Math.sin(2 * Math.PI * (58 - 26 * Math.min(1, i / (0.5 * SR))) * i / SR) * Math.exp(-i / (0.45 * SR));
  const roar = env(biquad(biquad(noise(out.length, r), 'lp', 320), 'lp', 320), 0.004, 0.5);
  mixInto(out, roar, 0, 2.6);
  const crack = env(biquad(noise(Math.floor(0.08 * SR), r), 'hp', 900), 0.0003, 0.015);
  mixInto(out, crack, 0, 0.9);
  const rumble = env(biquad(biquad(noise(out.length, r), 'lp', 110), 'lp', 110), 0.25, 1.4, 0.15);
  mixInto(out, rumble, 0, 4);
  return normalize(out);
}
function shell(r) {
  const out = buf(5);
  // Incoming whistle, then the detonation and falling debris.
  const wl = 1.1 + r() * 0.6;
  for (let i = 0; i < wl * SR; i++) {
    const t = i / (wl * SR);
    out[i] += Math.sin(2 * Math.PI * (1300 - 700 * t) * i / SR) * 0.12 * t * t;
  }
  const exp = cannon(r);
  mixInto(out, exp, wl, 1);
  const debris = buf(1.5);
  for (let g = 0; g < 50; g++) mixInto(debris, env(biquad(noise(Math.floor(0.05 * SR), r), 'bp', 300 + r() * 1500, 2), 0.001, 0.01), 0.2 + r() * 1.2, r() * 0.4);
  mixInto(out, debris, wl, 0.6);
  return normalize(out);
}
function hoof(r) {
  const out = buf(0.18);
  mixInto(out, env(biquad(noise(out.length, r), 'lp', 380), 0.001, 0.02));
  for (let i = 0; i < out.length; i++) out[i] += Math.sin(2 * Math.PI * 75 * i / SR) * 0.7 * Math.exp(-i / (0.035 * SR));
  mixInto(out, env(biquad(noise(Math.floor(0.08 * SR), r), 'bp', 1800, 1), 0.001, 0.015), 0.004, 0.15); // grit
  return normalize(out);
}
function charge(r) {
  // Many horses at the gallop (four-beat, ~2.2 strides/s each), loopable.
  const L = 4;
  const out = buf(L);
  const h = [0, 1, 2, 3].map(() => hoof(r));
  for (let horse = 0; horse < 36; horse++) {
    const stride = 0.42 + r() * 0.08, ph = r() * stride, g = 0.2 + r() * 0.8;
    for (let t = ph; t < L; t += stride) {
      [0, 0.09, 0.17, 0.24].forEach((o, j) => {
        const at = (t + o + (r() - 0.5) * 0.01) % L;
        mixInto(out, h[j], at, g * (j === 3 ? 0.7 : 1));
      });
    }
  }
  mixInto(out, biquad(noise(out.length, r), 'lp', 140), 0, 0.5); // ground rumble
  // Harness jingle.
  for (let k = 0; k < 40; k++) mixInto(out, mail(r), r() * (L - 0.6), 0.05);
  return normalize(out, 0.8);
}

function trumpet(r) {
  // An elephant's scream: a brassy, breaking tone that leaps up and sinks away, with breath in it.
  const L = 1.3 + r() * 0.5, out = buf(L), top = 380 + r() * 120; let ph = 0, p2 = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SR, x = t / L, f = top * (0.55 + 0.75 * Math.min(1, x * 9) - 0.42 * x * x) * (1 + 0.025 * Math.sin(2 * Math.PI * 27 * t) + 0.012 * (r() - 0.5));
    ph += f / SR; p2 += (f * 0.502) / SR; const saw = 2 * (ph % 1) - 1, sub = 2 * (p2 % 1) - 1, a = Math.min(1, x * 14) * Math.min(1, (1 - x) * 5);
    out[i] = a * (Math.tanh(saw * 2.2) * 0.6 + sub * 0.35 * (0.5 + 0.5 * Math.sin(t * 63)) + (r() * 2 - 1) * 0.16);
  }
  const body = biquad(out.slice(), 'bp', 950, 1.1), high = biquad(out.slice(), 'bp', 2300, 1.6); for (let i = 0; i < out.length; i++) out[i] = out[i] * 0.18 + body[i] * 0.9 + high[i] * 0.55;
  return normalize(out, 0.8);
}
/** Glottal pulse train through vowel formants: one voice. */
function voice(r, len, { f0, glide = 0, vowel = 'a', vib = 5, rough = 0.3 }) {
  const F = { a: [[750, 1], [1200, 0.6], [2600, 0.25]], o: [[500, 1], [900, 0.5], [2400, 0.15]], e: [[550, 1], [1800, 0.5], [2500, 0.3]], u: [[350, 1], [800, 0.4], [2300, 0.1]] }[vowel];
  const src = new Float32Array(Math.floor(len * SR));
  let ph = 0;
  for (let i = 0; i < src.length; i++) {
    const t = i / src.length;
    const f = f0 * (1 + glide * t) * (1 + 0.012 * Math.sin(2 * Math.PI * vib * i / SR)) * (1 + (r() - 0.5) * 0.02 * rough);
    ph += f / SR;
    if (ph >= 1) ph -= 1;
    src[i] = (ph < 0.4 ? Math.sin((Math.PI * ph) / 0.4) : 0) + (r() - 0.5) * 0.25 * rough; // pulse + breath
  }
  const out = new Float32Array(src.length);
  for (const [f, g] of F) mixInto(out, biquad(Float32Array.from(src), 'bp', f * (0.95 + r() * 0.1), 6), 0, g);
  return out;
}
function warcry(r) {
  const L = 3.2;
  const out = buf(L);
  for (let v = 0; v < 26; v++) {
    const len = 1.4 + r() * 1.4;
    const vo = voice(r, len, { f0: 120 + r() * 120, glide: 0.15 + r() * 0.25, vowel: r() < 0.6 ? 'a' : r() < 0.5 ? 'o' : 'e', rough: 0.5 });
    env(vo, 0.12 + r() * 0.2, len * 0.5);
    mixInto(out, vo, r() * (L - len), 0.4 + r() * 0.6);
  }
  return normalize(biquad(out, 'hp', 90), 0.85);
}
function din(r) {
  // A loopable melee bed: grunts and shouts, blows and clatter at varying distances.
  const L = 6;
  const out = buf(L);
  for (let k = 0; k < 70; k++) {
    const len = 0.15 + r() * 0.35;
    const vo = voice(r, len, { f0: 100 + r() * 140, glide: (r() - 0.6) * 0.4, vowel: ['a', 'o', 'e', 'u'][Math.floor(r() * 4)], rough: 0.8 });
    env(vo, 0.02, len * 0.35);
    mixInto(out, vo, r() * (L - len), (0.2 + r() * 0.5) * 0.6);
  }
  const blows = [sword(r), sword(r), shield(r), shield(r), mail(r)];
  for (let k = 0; k < 90; k++) mixInto(out, blows[Math.floor(r() * blows.length)], r() * (L - 1.3), 0.05 + r() * 0.2);
  mixInto(out, biquad(noise(out.length, r), 'lp', 500), 0, 0.12); // shuffling, breath of the crowd
  return normalize(biquad(out, 'lp', 7000), 0.8);
}
function drum(r) {
  const out = buf(0.9);
  for (let i = 0; i < out.length; i++) out[i] += Math.sin(2 * Math.PI * (82 - 30 * Math.min(1, i / (0.15 * SR))) * i / SR) * Math.exp(-i / (0.22 * SR));
  mixInto(out, env(biquad(noise(Math.floor(0.2 * SR), r), 'bp', 900, 0.8), 0.001, 0.03), 0, 0.5);
  return normalize(out);
}
function engine(r) {
  const L = 3;
  const out = buf(L);
  const f = 32 + r() * 10;
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    let s = 0;
    for (let h = 1; h < 9; h++) s += Math.sin(2 * Math.PI * f * h * t + h) / h;
    out[i] = s * (0.7 + 0.3 * Math.sin(2 * Math.PI * (f / 4) * t));
  }
  mixInto(out, biquad(noise(out.length, r), 'lp', 300), 0, 0.4);
  // Track clatter.
  for (let t = 0; t < L; t += 0.11) mixInto(out, env(biquad(noise(Math.floor(0.03 * SR), r), 'bp', 2200, 4), 0.001, 0.006), t, 0.25);
  return normalize(biquad(out, 'lp', 2500), 0.7);
}

/** Propellers: the blade beat of two engines slightly out of step, and the rush of air; faded at both ends so that takes overlap into a drone. */
function propeller(r) {
  const L = 2.6, out = buf(L), f = 78 + r() * 6, g = f * (1.012 + r() * 0.008);
  const N = 2048, wave = (k) => { const w = new Float32Array(N); for (let i = 0; i < N; i++) for (let h = 1; h < 12; h++) w[i] += Math.sin((2 * Math.PI * h * i) / N + h * k) / (h ** 0.9); return w; }, A = wave(1.7), B = wave(0.6); // one beat, played over and over
  for (let i = 0; i < out.length; i++) {
    const t = i / SR; out[i] = (A[(((f * t) % 1) * N) | 0] + 0.8 * B[(((g * t) % 1) * N) | 0]) * (0.82 + 0.18 * Math.sin(2 * Math.PI * (f / 6) * t));
  }
  mixInto(out, biquad(noise(out.length, r), 'bp', 700, 0.6), 0, 0.9);
  const w = biquad(biquad(out, 'lp', 1500), 'hp', 55); for (let i = 0; i < w.length; i++) w[i] *= Math.sin((Math.PI * i) / w.length) ** 0.8;
  return normalize(w, 0.7);
}
/** The wind-driven siren on a Stuka's undercarriage: it climbs with the speed of the dive. */
function siren(r) {
  const L = 2.7, out = buf(L); let ph = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SR, u = t / L, f = 330 + 520 * Math.min(1, u / 0.78) ** 1.3 - 260 * Math.max(0, (u - 0.82) / 0.18); ph += (2 * Math.PI * f) / SR;
    out[i] = (Math.sin(ph) + 0.5 * Math.sin(2 * ph + 0.4) + 0.33 * Math.sin(3 * ph) + 0.16 * Math.sin(5 * ph)) * Math.min(1, u / 0.25) * Math.min(1, (1 - u) / 0.14);
  }
  mixInto(out, biquad(noise(out.length, r), 'bp', 1300, 0.7), 0, 0.15);
  return normalize(biquad(out, 'lp', 3200), 0.6);
}
/** One stroke of a boat's oars: the looms knock in the crutches, the blades take the water. */
function oar(r) {
  const out = buf(0.9);
  for (let k = 0; k < 4; k++) mixInto(out, env(biquad(noise(Math.floor(0.05 * SR), r), 'bp', 420 + r() * 260, 7), 0.002, 0.014), r() * 0.07, 1.6);
  const w = noise(Math.floor(0.6 * SR), r); mixInto(out, env(biquad(biquad(w, 'hp', 500), 'lp', 3600), 0.06, 0.13), 0.12, 0.8);
  return normalize(out, 0.7);
}

const RECIPES = {
  sword: [sword, 6], shield: [shield, 4], mail: [mail, 3], arrow: [arrow, 4], thunk: [thunk, 3], bow: [bowstring, 3],
  musket: [(r) => gunshot(r, false), 4], rifle: [(r) => gunshot(r, true), 4], mg: [mgBurst, 3], cannon: [cannon, 3], shell: [shell, 3],
  hoof: [hoof, 4], charge: [charge, 1], warcry: [warcry, 2], din: [din, 2], drum: [drum, 2], engine: [engine, 1],
  trumpet: [trumpet, 3], propeller: [propeller, 2], siren: [siren, 1], oar: [oar, 3],
};

function impulse(ctx, sec, decay) {
  const len = Math.floor(sec * ctx.sampleRate);
  const ir = ctx.createBuffer(2, len, ctx.sampleRate);
  const r = rng(4242);
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c);
    for (let i = 0; i < len; i++) d[i] = (r() * 2 - 1) * Math.pow(1 - i / len, decay) * (i < 400 ? i / 400 : 1);
  }
  return ir;
}

// ---------------------------------------------------------------- engine
export class BattleSfx {
  constructor(ctx, out) {
    this.ctx = ctx;
    this.bank = null;
    this.bus = ctx.createGain();
    this.bus.gain.value = 0;
    this.bus.connect(out);
    this.dry = ctx.createGain();
    this.dry.connect(this.bus);
    this.verb = ctx.createConvolver();
    this.verb.buffer = impulse(ctx, 2.8, 3.2);
    this.verbIn = ctx.createGain();
    this.verbIn.gain.value = 0.5;
    this.verbIn.connect(this.verb).connect(this.bus);
    this.state = { active: false, era: 'roman', year: 1000, intensity: 0, distant: false };
    this.beds = {};
    this.last = {};
    this.timer = null;
  }

  /** Renders the sound bank in slices so the page never stalls. */
  async build() {
    if (this.bank || this.building) return this.building;
    this.building = (async () => {
      const bank = {};
      let seed = 1000;
      for (const [name, [fn, n]] of Object.entries(RECIPES)) {
        bank[name] = [];
        for (let v = 0; v < n; v++) {
          const data = fn(rng(seed++ * 7919));
          const b = this.ctx.createBuffer(1, data.length, SR);
          b.copyToChannel(data, 0);
          bank[name].push(b);
          await new Promise((res) => setTimeout(res, 0));
        }
      }
      this.bank = bank;
    })();
    return this.building;
  }

  /** One-shot. pan −1..1, dist 0 (at you) .. 1 (far). */
  play(name, { pan = 0, dist = 0.3, gain = 1, when = 0, rate = 1 } = {}) {
    if (!this.bank || !this.bank[name]) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + when;
    const list = this.bank[name];
    const src = ctx.createBufferSource();
    src.buffer = list[Math.floor(Math.random() * list.length)];
    src.playbackRate.value = rate * (0.94 + Math.random() * 0.12);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 18000 * Math.pow(0.07, dist); // air absorption
    const g = ctx.createGain();
    g.gain.value = gain * Math.pow(1 - dist * 0.85, 1.6);
    const p = ctx.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, pan));
    src.connect(lp).connect(g).connect(p);
    p.connect(this.dry);
    const send = ctx.createGain();
    send.gain.value = 0.25 + dist * 0.9;
    p.connect(send).connect(this.verbIn);
    src.start(t);
    src.onended = () => { src.disconnect(); lp.disconnect(); g.disconnect(); p.disconnect(); send.disconnect(); };
  }

  /** Rate-limited event from the battle simulation. */
  emit(kind, { pan = 0, dist = 0.4, n = 1 } = {}) {
    if (!this.bank || !this.state.active) return;
    const now = this.ctx.currentTime;
    const minGap = { arrows: 0.25, volley: 0.12, cannon: 0.18, shell: 0.25, impact: 0.08, melee: 0.05, clang: 0.09, hit: 0.09, crash: 0.15, charge: 1.5, elephant: 1.9, cry: 4, tank: 0.3, plane: 0.4, siren: 2.2, oar: 0.25, launch: 0.6 }[kind] ?? 0.1;
    if (now - (this.last[kind] || 0) < minGap) return;
    this.last[kind] = now;
    const y = this.state.year;
    switch (kind) {
      case 'arrows': {
        const k = Math.min(10, 3 + n);
        for (let i = 0; i < 3; i++) this.play('bow', { pan: pan + (Math.random() - 0.5) * 0.3, dist, gain: 0.35, when: i * 0.04 });
        for (let i = 0; i < k; i++) this.play('arrow', { pan: pan + (Math.random() - 0.5) * 0.5, dist: Math.max(0, dist - 0.1), gain: 0.45, when: 0.15 + Math.random() * 0.5 });
        for (let i = 0; i < k / 2; i++) this.play('thunk', { pan: -pan * 0.3 + (Math.random() - 0.5) * 0.6, dist, gain: 0.3, when: 0.9 + Math.random() * 0.6 });
        break;
      }
      case 'volley': {
        const name = y > 1880 ? (Math.random() < 0.35 ? 'mg' : 'rifle') : 'musket';
        const k = Math.min(12, 2 + n);
        for (let i = 0; i < k; i++) this.play(name, { pan: pan + (Math.random() - 0.5) * 0.35, dist, gain: name === 'mg' ? 0.5 : 0.55, when: Math.random() * (name === 'musket' ? 0.6 : 0.3) });
        break;
      }
      case 'cannon': this.play('cannon', { pan, dist, gain: 0.9 }); break;
      case 'shell': this.play('shell', { pan, dist, gain: 0.9 }); break;
      case 'tank': this.play('cannon', { pan, dist, gain: 0.7, rate: 1.2 }); break;
      case 'plane': this.play('propeller', { pan, dist: dist * 0.8, gain: 0.5, rate: n }); break;
      case 'launch': this.play('propeller', { pan, dist, gain: 0.3, rate: 0.55 }); break;
      case 'siren': this.play('siren', { pan, dist: dist * 0.8, gain: 0.42 }); break;
      case 'oar': this.play('oar', { pan, dist, gain: 0.45 }); break;
      case 'impact': this.play('cannon', { pan, dist, gain: 0.75, rate: 0.85 }); break;
      case 'melee': {
        const k = Math.min(4, n);
        for (let i = 0; i < k; i++) {
          const w = y < 1700 ? (Math.random() < 0.55 ? 'sword' : Math.random() < 0.6 ? 'shield' : 'mail') : (Math.random() < 0.3 ? 'sword' : 'thunk');
          this.play(w, { pan: pan + (Math.random() - 0.5) * 0.4, dist, gain: 0.4, when: Math.random() * 0.25 });
        }
        break;
      }
      // Single blows of the hand-to-hand fight: steel or shield, a body struck, a horse going in.
      case 'clang': this.play(Math.random() < (y < 1500 ? 0.45 : 0.75) ? 'sword' : y < 1500 ? 'shield' : 'thunk', { pan, dist, gain: 0.36, rate: 0.9 + Math.random() * 0.25 }); break;
      case 'hit': this.play(y < 1500 && Math.random() < 0.6 ? 'mail' : 'thunk', { pan, dist, gain: 0.4, rate: 0.85 + Math.random() * 0.2 }); break;
      case 'crash': this.play('shield', { pan, dist, gain: 0.55, rate: 0.75 }); this.play('hoof', { pan, dist, gain: 0.5, when: 0.05 }); break;
      case 'charge': this.play('charge', { pan, dist, gain: 0.7 }); this.play('warcry', { pan, dist: dist + 0.1, gain: 0.5, when: 0.3 }); break;
      case 'elephant': this.play('trumpet', { pan, dist, gain: 0.5, rate: 0.82 + Math.random() * 0.3 }); break;
      case 'cry': this.play('warcry', { pan, dist, gain: 0.55 }); break;
      case 'hooves': {
        // A galloping squadron: overlapping four-beat hoof strikes across the next second.
        const k = Math.min(10, 3 + n);
        for (let i = 0; i < k; i++) this.play('hoof', { pan: pan + (Math.random() - 0.5) * 0.5, dist, gain: 0.45, when: Math.random() * 0.85, rate: 0.9 + Math.random() * 0.25 });
        break;
      }
      default: break;
    }
  }

  /** Continuous battle state: drives the melee bed and background fire. */
  setBattle({ active, era, year, intensity = 0.6, distant = false }) {
    Object.assign(this.state, { active, era, year: year ?? this.state.year, intensity, distant });
    const t = this.ctx.currentTime;
    this.bus.gain.setTargetAtTime(active ? (distant ? 0.55 : 1) : 0, t, active ? 0.8 : 0.5);
    if (active) this.build().then(() => this.startBeds());
    else this.stopBeds();
  }

  startBeds() {
    if (!this.state.active || this.timer) return;
    const ctx = this.ctx;
    // Melee din: two offset loops crossfaded for an endless, non-repeating bed.
    const y = this.state.year;
    if (!this.beds.din) {
      const g = ctx.createGain();
      g.gain.value = 0;
      g.connect(this.dry); g.connect(this.verbIn);
      const srcs = this.bank.din.map((b, i) => {
        const s = ctx.createBufferSource();
        s.buffer = b; s.loop = true; s.playbackRate.value = 0.97 + i * 0.05;
        const p = ctx.createStereoPanner(); p.pan.value = i ? 0.35 : -0.35;
        s.connect(p).connect(g);
        s.start(ctx.currentTime, i * 2.7);
        return s;
      });
      this.beds.din = { g, srcs };
    }
    if (y >= 1916 && !this.beds.engine) {
      const g = ctx.createGain(); g.gain.value = 0; g.connect(this.dry);
      const s = ctx.createBufferSource(); s.buffer = this.bank.engine[0]; s.loop = true; s.connect(g); s.start();
      this.beds.engine = { g, srcs: [s] };
    }
    const tick = () => {
      this.timer = setTimeout(tick, 400 + Math.random() * 500);
      const st = this.state;
      if (!st.active || ctx.state !== 'running') return;
      const near = st.distant ? 0.65 : 0.25;
      const k = st.intensity;
      const tt = ctx.currentTime;
      const meleeEra = st.year < 1870;
      this.beds.din.g.gain.setTargetAtTime((meleeEra ? 0.55 : 0.18) * k * (st.distant ? 0.6 : 1), tt, 1.2);
      if (this.beds.engine) this.beds.engine.g.gain.setTargetAtTime(0.12 * k, tt, 1.5);
      // No random background shots: every shot, volley, charge and cry is triggered by the scene
      // itself (see Diorama: fire / volley / melee / charge), so a sunk fleet falls silent.
    };
    tick();
  }

  stopBeds() {
    clearTimeout(this.timer);
    this.timer = null;
    const t = this.ctx.currentTime;
    for (const [key, b] of Object.entries(this.beds)) {
      b.g.gain.setTargetAtTime(0, t, 0.4);
      setTimeout(() => { b.srcs.forEach((s) => { try { s.stop(); } catch { /* already stopped */ } }); b.g.disconnect(); }, 2500);
      delete this.beds[key];
    }
  }

  setVolume(v) { this.dry.gain.value = v; this.verbIn.gain.value = 0.5 * v; }
}
