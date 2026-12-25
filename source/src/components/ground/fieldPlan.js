// Order of battle for the ground view: which bodies of men stand where on an open field, and what they are doing.
//
// The arms of each side, their order from wing to wing and the direction in which the armies face come from the
// battle's own replay; a battle without one gets the arms its dossier names, drawn up in the usual way of its
// century. The strength of the two sides follows the dossier's figures. What is shown is a part of each line,
// at true size and true spacing: a whole army would reach for kilometres.
//
// Field measure, in metres: u to the right and v forward as army A sees it; the armies meet at v = 0.

const KINDS = new Set(['inf', 'arch', 'cav', 'art', 'armor']);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const mid = (r) => (Array.isArray(r) && r[0] > 0 ? (r[0] + (r[1] || r[0])) / 2 : null);

/** How the two armies fight: hand to hand, by volleys in line, or in open order under shellfire. */
export const fieldMode = (battle) => (battle.type === 'siege' || battle.type === 'naval' ? 'stand' : battle.year < 1500 ? 'shock' : battle.year < 1890 ? 'volley' : 'modern');

/** The bodies of each side, in order from its left to its right as army A looks at the field. */
function arms(battle, replay) {
  const out = { A: [], B: [] };
  let axis = null;
  if (replay) {
    const land = replay.units.filter((u) => KINDS.has(u.kind) && !/\belephants?\b/i.test(u.label || ''));
    const c = (s) => { const l = land.filter((u) => u.side === s); return l.length ? [l.reduce((a, u) => a + u.at[0], 0) / l.length, l.reduce((a, u) => a + u.at[1], 0) / l.length] : null; };
    const a = c('A'), b = c('B');
    if (a && b) {
      const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy);
      if (l > 0.05) {
        axis = [dx / l, -dy / l]; // east, south
        const right = [dy / l, -dx / l]; // of army A, on the board (east, north)
        for (const u of land) {
          const own = u.side === 'A' ? a : b, rx = u.at[0] - own[0], ry = u.at[1] - own[1];
          out[u.side].push({ kind: u.kind, label: u.label || '', id: u.id, u: rx * right[0] + ry * right[1], back: (rx * dx + ry * dy) / l * (u.side === 'A' ? -1 : 1) });
        }
      }
    }
  }
  const text = [battle.tactics, battle.keyMoment, battle.pov?.text, battle.pov?.description, battle.forces?.note].filter(Boolean).join(' ').toLowerCase(), y = battle.year;
  const told = `${text} ${(replay?.phases || []).map((p) => p.caption).join(' ')}`.toLowerCase();
  for (const s of ['A', 'B']) {
    // the replay may show only a side's horse and bowmen, though the account has its foot in the fight
    if (out[s].length && y < 1500 && !out[s].some((u) => u.kind === 'inf') && /\b(infantry|foot|spearmen|shield wall)\b/.test(told) && !/steppe|mongol|\bhuns?\b|tatar|cuman/i.test([...(battle.belligerents?.[`side${s}`] || [])].join(' '))) { out[s].push({ kind: 'inf', label: '', id: `${s}foot`, u: 0, back: 0 }, { kind: 'inf', label: '', id: `${s}foot2`, u: 0.2, back: 0 }); }
    if (out[s].length) continue;
    const add = (kind, u, back = 0) => out[s].push({ kind, label: '', id: `${s}${out[s].length}`, u, back });
    add('inf', -0.3); add('inf', 0); add('inf', 0.3); add('inf', 0.1, 0.4);
    if (y < 1500 && /archer|bowm|arrow|longbow|crossbow/.test(text)) add('arch', 0.05, 0.2);
    if (y < 1916 && /cavalry|horse|knight|cuirassier|dragoon|hussar|lancer|cataphract|camel/.test(text)) { add('cav', -0.8); add('cav', 0.8); }
    if (y >= 1470 && /artiller|cannon|gun|batter|bombard/.test(text)) add('art', 0.15, 0.1);
    if (y >= 1916 && /tank|panzer|armou?red/.test(text)) add('armor', 0.4);
  }
  return { ...out, axis };
}

/**
 * The plan: { mode, axis, blocks, guns, tanks, flags, width, depth, clash, eye }.
 * A block is one body of men: { side, kind, label, men: [{ x, z, ... }], u, v, turn, ... }; x to its right, z forward.
 */
export function planField(battle, replay, { men = 2400, rand = Math.random } = {}) {
  const year = battle.year, mode = fieldMode(battle), A = arms(battle, replay), blocks = [], guns = [], tanks = [], flags = [], fallen = [];
  const fa = mid(battle.forces?.sideA), fb = mid(battle.forces?.sideB);
  const share = fa && fb ? clamp(fa / (fa + fb), 0.16, 0.84) : 0.5;
  const N = { A: Math.round(Math.min(men * share, fa || 1e9)), B: Math.round(Math.min(men * (1 - share), fb || 1e9)) };
  const strength = {};
  for (const s of ['A', 'B']) {
    const w = { inf: 1, arch: 0.7, cav: 0.42 }, l = A[s].filter((u) => w[u.kind]), sum = l.reduce((q, u) => q + w[u.kind], 0) || 1;
    for (const u of l) strength[s + u.id] = Math.round((N[s] * w[u.kind]) / sum);
  }
  const sideOf = (s) => (s === 'A' ? -1 : 1); // which side of the meeting line
  const block = (s, un, kind, list, u, v, more = {}) => { const b = { side: s, kind, label: un.label, unit: un.id, u, v: v * sideOf(s), turn: s === 'A' ? 0 : Math.PI, men: list, state: 'stand', ...more }; blocks.push(b); return b; };
  /** Men in ranks and files, the middle of the front rank at (0, 0). */
  const ranks = (n, files, dx, dz, j) => { const out = [], rows = Math.ceil(n / files); for (let r = 0; r < rows; r++) { const k = r === rows - 1 ? n - files * r : files; for (let c = 0; c < k; c++) out.push({ x: (c - (k - 1) / 2) * dx + (rand() - 0.5) * 2 * j, z: -r * dz + (rand() - 0.5) * 2 * j, row: r, col: c, cols: k, r: (rand() - 0.5) * (j > 0.08 ? 0.35 : 0.08) }); } return out; };
  /** Splits a body into companies side by side. */
  const cut = (n, most) => { const k = Math.max(1, Math.ceil(n / most)), out = []; for (let i = 0; i < k; i++) out.push(Math.round((n * (i + 1)) / k) - Math.round((n * i) / k)); return out.filter((x) => x > 0); };
  const wide = (l) => l.reduce((m, p) => Math.max(m, Math.abs(p.x)), 0) * 2 + 1;
  /** Places companies abreast, centred on u0. */
  const abreast = (list, u0, gap) => { const W = list.map((l) => (l.space || wide(l.men)) + gap), tot = W.reduce((a, b) => a + b, 0); let at = u0 - tot / 2; list.forEach((l, i) => { l.at = at + W[i] / 2; at += W[i]; }); return tot; };
  const byU = (l) => [...l].sort((a, b) => a.u - b.u);
  let width = 60, clash = null;

  const cavalry = (s, half, v0) => {
    // Horse on the wings: the first body of each wing rides at the enemy and back again, the rest wait behind.
    const list = byU(A[s].filter((u) => u.kind === 'cav')), wings = { '-1': [], 1: [] };
    list.forEach((u, i) => wings[list.length === 1 ? (u.u < 0 ? -1 : 1) : i < list.length / 2 ? -1 : 1].push(u));
    for (const w of [-1, 1]) wings[w].forEach((un, i) => {
      let n = strength[s + un.id] || 0; if (n < 4) return;
      const loose = /archer|tatar|cossack|hussar|bedouin/i.test(un.label), dx = loose ? 2.4 : 1.45;
      if (!i) {
        const k = Math.min(n, 48), files = 4, R = 15 + (s === 'B' ? 3 : 0), L = mode === 'shock' ? 42 : 34; n -= k;
        block(s, un, 'cav', ranks(k, files, dx, 3.6, 0.35), w * (half + 34 + R + (s === 'B' ? 46 : 0)), 0, { state: 'ride', path: { u: w * (half + 34 + R + (s === 'B' ? 46 : 0)), v: -sideOf(s) * -(v0 + 12), L, R, along: 'v', dir: w * (s === 'A' ? 1 : -1) }, speed: loose ? 7.5 : 6.4 });
      }
      let off = 0; for (const k of cut(n, 54)) { const m = ranks(k, Math.max(4, Math.ceil(k / 3)), dx, 3.5, year < 1700 ? 0.25 : 0.1); block(s, un, 'cav', m, w * (half + 12 + wide(m) / 2 + off), v0 + 46 + i * 22, {}); off += wide(m) + 8; }
    });
  };

  const inf = { A: byU(A.A.filter((u) => u.kind === 'inf')), B: byU(A.B.filter((u) => u.kind === 'inf')) }, arch = { A: byU(A.A.filter((u) => u.kind === 'arch')), B: byU(A.B.filter((u) => u.kind === 'arch')) };
  const count = (s, l) => l.reduce((q, u) => q + strength[s + u.id], 0);
  if (mode === 'shock') {
    // ---- the foot are hand to hand in the middle ----
    const nA = count('A', inf.A), nB = count('B', inf.B), meet = nA >= 24 && nB >= 24, ROW = 1.22, DX = 1.16;
    const files = meet ? Math.round(clamp(Math.min(nA, nB) / 5, 10, 124)) : 0, half = meet ? (files * DX) / 2 : 40;
    const wob = [rand() * 6, rand() * 6, rand() * 6], line = (u) => 1.9 * Math.sin(u * 0.11 + wob[0]) + 1.1 * Math.sin(u * 0.27 + wob[1]) + 2.6 * Math.sin(u * 0.035 + wob[2]);
    if (meet) {
      clash = { half, line };
      const duel = []; // one pair to each file, shared by the two men
      for (let i = 0; i < files; i++) duel.push({ seed: rand(), gap: 1.5 + rand() * 0.35, sway: rand() * 6, u: (i - (files - 1) / 2) * DX + (rand() - 0.5) * 0.3 });
      for (const s of ['A', 'B']) {
        const k = sideOf(s), n = count(s, inf[s]), deep = clamp(Math.floor((n * 0.72) / files), 3, 8); let from = 0, left = 0;
        inf[s].forEach((un, i) => {
          const to = i === inf[s].length - 1 ? files : Math.round((files * (inf[s].slice(0, i + 1).reduce((q, x) => q + strength[s + x.id], 0))) / n), rest = strength[s + un.id] - (to - from) * deep;
          for (let a = from; a < to; a += 24) {
            const b = Math.min(to, a + 24), c = duel[(a + b) >> 1].u, list = [];
            for (let f = a; f < b; f++) for (let r = 0; r < deep; r++) {
              const d = duel[f], w = line(d.u), z = k * w * (s === 'A' ? -1 : 1);
              // z is forward for each side: towards v = 0
              list.push({ x: (d.u - c) * (s === 'A' ? 1 : -1) + (r ? (rand() - 0.5) * 0.42 : 0), z: (s === 'A' ? w : -w) - (r ? 0.95 + r * ROW + (rand() - 0.5) * 0.4 : 0), row: r, col: f - a, cols: b - a, r: (rand() - 0.5) * 0.3, duel: r ? null : d, z0: z });
            }
            block(s, un, 'inf', list, c, 0, { state: 'fight' });
            if ((a - from) % 48 === 0) flags.push({ side: s, u: c, v: k * (deep * ROW * 0.55) + line(c), label: un.label });
          }
          from = to; if (rest > 8) left += rest;
        });
        // the second line stands behind, one body marches across behind it
        if (left > 12) { const l = cut(Math.min(left, 420), 84).map((q) => ({ men: ranks(q, 14, 0.98, 1.3, 0.16) })); abreast(l, 0, 7); l.forEach((q, i) => { block(s, inf[s][i % inf[s].length], 'inf', q.men, q.at, deep * ROW + 32, {}); flags.push({ side: s, u: q.at, v: k * (deep * ROW + 32 - 1.2), label: '' }); }); }
        // archers shoot over the heads of the foot
        const bows = arch[s].flatMap((un) => cut(strength[s + un.id], 60).map((q) => ({ un, men: ranks(q, Math.ceil(q / 3), 1.25, 1.7, 0.22) }))); abreast(bows, 0, 5);
        bows.forEach((q) => block(s, q.un, 'arch', q.men, q.at, deep * ROW + 11, { state: 'shoot', period: 8.5, aimAt: 22 }));
      }
      for (let i = 0; i < Math.round((files * 0.62)); i++) { const u = (rand() - 0.5) * half * 2.05, s = rand() < 0.5 ? 'A' : 'B'; fallen.push({ side: s, u, v: line(u) + (rand() - 0.5) * 2 * (rand() < 0.4 ? 1.2 : 7), r: rand() * 6.28 }); }
      width = half * 2;
    } else {
      // no foot on one side: the lines stand off, and arrows and horsemen go between them
      for (const s of ['A', 'B']) { const l = [...inf[s], ...arch[s]].flatMap((un) => cut(strength[s + un.id], 96).map((q) => ({ un, kind: un.kind, men: ranks(q, un.kind === 'arch' ? Math.ceil(q / 3) : 18, 1.02, 1.3, 0.18) }))); const w = abreast(l, 0, 6); width = Math.max(width, Math.min(w, 220)); l.forEach((q, i) => { block(s, q.un, q.kind, q.men, q.at, 24, q.kind === 'arch' ? { state: 'shoot', period: 8.5, aimAt: 60 } : { state: 'guard' }); if (i % 2 === 0) flags.push({ side: s, u: q.at, v: sideOf(s) * 25.5, label: q.un.label }); }); }
    }
    for (const s of ['A', 'B']) cavalry(s, width / 2, 14);
  } else {
    // ---- lines that shoot ----
    const gap = mode === 'stand' ? 130 : mode === 'modern' ? 150 : year < 1650 ? 74 : year < 1850 ? 82 : 110, open = mode === 'modern', deep = year < 1600 ? 8 : year < 1700 ? 6 : 3;
    for (const s of ['A', 'B']) {
      const k = sideOf(s), foot = [...inf[s], ...arch[s]].sort((a, b) => a.u - b.u), first = foot.filter((u) => u.back < 0.18), front = first.length ? first : foot.slice(0, 1), back = foot.filter((u) => !front.includes(u));
      const files = open ? 14 : deep > 3 ? 20 : 34, form = (q, un) => (open ? ranks(q, files, 3.3, 7.5, 1.35) : ranks(q, Math.min(files, Math.ceil(q / deep)), deep > 3 ? 0.98 : 0.72, deep > 3 ? 1.2 : 0.92, year < 1700 ? 0.1 : 0.03));
      const all = front.flatMap((un) => cut(strength[s + un.id], open ? 28 : files * deep).map((men) => ({ un, men: form(men, un) })));
      // so much of the line as the field holds; what is over stands in the lines behind
      const most = open ? 5 : deep > 3 ? 8 : 9, l = all.length <= most ? all : Array.from({ length: most }, (_, i) => all[Math.floor(((i + 0.5) * all.length) / most)]), over = all.filter((q) => !l.includes(q));
      // the guns stand in the intervals
      const art = A[s].filter((u) => u.kind === 'art'); art.forEach((un, i) => { const at = Math.round(((i + 1) * l.length) / (art.length + 1)); l.splice(at + i, 0, { un, gun: true, men: [], space: open ? 26 : 22 }); });
      const w = abreast(l, 0, open ? 5 : deep > 3 ? 9 : 6); width = Math.max(width, w);
      l.forEach((q, i) => {
        if (q.gun) { const n = open ? 2 : 3; for (let j = 0; j < n; j++) guns.push({ side: s, unit: q.un.id, u: q.at + (j - (n - 1) / 2) * (open ? 11 : 6.8), v: k * (gap / 2 + (open ? 26 : -4)), i: j }); return; }
        block(s, q.un, 'inf', q.men, q.at, gap / 2, { state: year < 1500 && q.un.kind !== 'arch' ? 'guard' : open ? 'snipe' : 'volley', period: year < 1700 ? 30 : year < 1850 ? 22 : 13, phase: (i * 0.37) % 1 });
        if (year < 1914) flags.push({ side: s, u: q.at, v: k * (gap / 2 + 1.6), label: q.un.label });
      });
      const r = back.flatMap((un) => cut(strength[s + un.id], open ? 40 : 110).map((men) => ({ un, men: open ? ranks(men, 10, 3, 5, 1.1) : ranks(men, 12, 0.85, 1.05, 0.06) }))); r.push(...over);
      // reserves: the first marches along behind the line, the others stand
      r.forEach((q, i) => { if (!i) { q.march = true; q.men = open ? ranks(q.men.length, 2, 2.6, 4.2, 0.7) : ranks(q.men.length, 4, 0.8, 1.15, 0.05); } }); const st = r.filter((q) => !q.march), per = open ? 5 : 8;
      for (let i = 0; i < Math.min(st.length, per * 3); i += per) { const row = st.slice(i, i + per), v = gap / 2 + 44 + (i / per) * (open ? 34 : 30); abreast(row, 0, open ? 9 : 13); row.forEach((q) => { block(s, q.un, 'inf', q.men, q.at, v, {}); if (year < 1914) flags.push({ side: s, u: q.at, v: k * (v + 1), label: '' }); }); }
      for (const q of r) if (q.march) { const L = Math.min(110, w * 0.42); block(s, q.un, 'inf', q.men, 0, 0, { state: 'march', path: { u: 0, v: k * (gap / 2 + 27), L, R: 7, along: 'u', dir: 1 }, speed: 1.35 }); }
      A[s].filter((u) => u.kind === 'armor').forEach((un, i, all) => { for (let j = 0; j < 3; j++) tanks.push({ side: s, unit: un.id, i: j, path: { u: ((i + 0.5) / all.length - 0.5) * w * 0.8 + (j - 1) * 17, v: k * (gap / 2 + 8 - j * 7), L: 26 + j * 6, R: 7.5, along: 'v', dir: j % 2 ? 1 : -1 }, speed: 2.6 + j * 0.3 }); });
      if (mode !== 'stand') cavalry(s, Math.max(width, w) / 2, gap / 2);
      const dead = open ? 14 : 22; for (let i = 0; i < dead; i++) { const f = l[Math.floor(rand() * l.length)]; if (f?.gun) continue; fallen.push({ side: s, u: (f?.at || 0) + (rand() - 0.5) * 24, v: k * (gap / 2 + (rand() - 0.75) * (open ? 60 : 9)), r: rand() * 6.28 }); }
    }
  }
  if (mode === 'shock') for (const s of ['A', 'B']) A[s].filter((u) => u.kind === 'art').forEach((un, i, all) => { for (let j = 0; j < 2; j++) guns.push({ side: s, unit: un.id, u: ((i + 0.5) / all.length - 0.5) * width * 0.7 + (j - 0.5) * 11, v: sideOf(s) * 58, i: j }); });
  const depth = Math.max(40, ...blocks.map((b) => Math.abs(b.v) + 10));
  return { mode, axis: A.axis, blocks, guns, tanks, flags, fallen, width: Math.min(width, 340), depth, clash, strength: N };
}

/** Place on a closed track of two straights and two half circles: { u, v, turn } at s metres along. */
export function along(p, s, out) {
  const { L, R, dir } = p, C = 4 * L + 2 * Math.PI * R; let t = ((s % C) + C) % C, a, b, h; // a along the straight, b across it, h heading from a towards b
  if (t < 2 * L) { a = -L + t; b = -R; h = 0; } else if ((t -= 2 * L) < Math.PI * R) { const q = t / R; a = L + Math.sin(q) * R; b = -Math.cos(q) * R; h = q; }
  else if ((t -= Math.PI * R) < 2 * L) { a = L - t; b = R; h = Math.PI; } else { const q = (t - 2 * L) / R; a = -L - Math.sin(q) * R; b = Math.cos(q) * R; h = Math.PI + q; }
  // the way round: dir mirrors it
  b *= dir; h *= dir;
  if (p.along === 'v') { out.u = p.u + b; out.v = p.v + a; out.turn = h; } else { out.u = p.u + a; out.v = p.v - b; out.turn = Math.PI / 2 + h; }
  return out;
}
