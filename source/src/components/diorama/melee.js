// Hand-to-hand fighting, man against man.
//
// When two bodies of troops meet, each man of the fronts takes the nearest foe, closes to the reach
// of his weapon and turns to him. Blows are struck one at a time: a wind-up, the stroke, a recovery.
// What becomes of each is settled as it lands: parried on shield or weapon, a stagger that gives
// ground, or a kill. Men behind follow the line forward and step into the gaps. Horses go in at the
// charge, ride down whom they catch and fight on side by side; before levelled points they rear.
//
// Works in board units on the replay's figures; the caller moves the bodies and draws them.
import { STYLE } from './soldierRig.js';

export const MAN = 0.0375; // a man's height on the board
export const STRIKE = 0.4; // seconds from the start of a blow to its landing
const REACH = { [STYLE.spear]: 1.25, [STYLE.roman]: 0.82, [STYLE.pike]: 2.1, [STYLE.musket]: 1.2, [STYLE.rifle]: 1.1, [STYLE.bow]: 0.85, [STYLE.polearm]: 1.2, [STYLE.lance]: 0.95, [STYLE.sabre]: 0.95 };
const POINTS = new Set([STYLE.spear, STYLE.pike, STYLE.musket, STYLE.rifle, STYLE.polearm]); // what a horse will not run on to
const FIGHTS = new Set(['inf', 'arch', 'cav', 'crew']);
const wrap = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
const heading = (dx, dz) => Math.atan2(dx, -dz); // the replay's facing: 0 looks to −z

export class Melee {
  constructor(rnd = Math.random) { this.rnd = rnd; this.pairT = 0; }
  fit(f) { return f.alive && !f.rb && f.tr && f.px != null && !(f.wallH > 0) && FIGHTS.has(f.type); }
  release(f) { const e = f.foe; f.foe = null; if (e?.foe === f) e.foe = null; }
  /**
   * One step. pairs: units at blows, [a, b] each once. on: { kill(unit, fig, impulse) → bool,
   * clash(x, y, z, kind) with kind 'block' | 'hit' | 'crash' }.
   */
  step(dt, time, units, pairs, on) {
    const { rnd } = this, busy = new Map();
    for (const [a, b] of pairs) { (busy.get(a) || busy.set(a, new Set()).get(a)).add(b); (busy.get(b) || busy.set(b, new Set()).get(b)).add(a); }
    // ---- who is still fighting whom ----
    for (const u of units) {
      const foes = busy.get(u);
      if (!foes) { if (u.duel) { u.duel = 0; u.adv = null; for (const f of u.figs) { if (f.foe) this.release(f); f.charged = false; } } continue; }
      u.duel = (u.duel || 0) + dt;
      for (const f of u.figs) { f.on = 0; const e = f.foe; if (e && (!this.fit(f) || !this.fit(e) || !foes.has(e.u) || (e.px - f.px) ** 2 + (e.pz - f.pz) ** 2 > 0.03)) this.release(f); }
    }
    for (const u of busy.keys()) for (const f of u.figs) if (f.foe) f.foe.on += 1;
    this.pairT -= dt;
    if (this.pairT <= 0) { this.pairT = 0.2; for (const [a, b] of pairs) this.match(a, b); }
    // ---- places, turning, blows ----
    for (const u of busy.keys()) {
      let ax = 0, az = 0, n = 0;
      for (const f of u.figs) {
        const e = f.foe; if (!f.tr) continue;
        const t = f.tr; t.sw = time - (f.sw0 ?? -99); t.stag = time - (f.stagT ?? -99);
        t.gd = (t.gd || 0) + ((time < (f.guardT ?? -99) ? 1 : 0) - (t.gd || 0)) * Math.min(1, dt * 11);
        if (!e) continue;
        const cav = f.type === 'cav', dx = e.px - f.px, dz = e.pz - f.pz, d = Math.hypot(dx, dz) || 1e-4, nx = dx / d, nz = dz / d, mine = REACH[t.style] ?? 1;
        const striking = t.sw < 0.55, close = Math.min(mine, 1.5) * 0.94;
        // How far to stand: the longer weapon sets the distance, a man strikes from his own.
        let D = cav ? 0.8 : e.type === 'cav' ? Math.max(0.8, close) : striking ? close : Math.min(1.7, Math.max(mine, REACH[e.tr.style] ?? 1));
        if (!striking && !cav && e.type !== 'cav' && e.blow?.e === f) D = Math.min(D, d / MAN); // he stands to the blow, not backs away from it
        if (t.stag < 0.5) D += 0.3;
        let h = heading(nx, nz);
        if (cav) { // the horse goes by the foe's side, to bring the sword arm over him
          const beside = f.charged ? Math.min(1, Math.max(0, (2.2 - d / MAN) / 1.2)) : 0; h -= beside * (e.type === 'cav' ? 1.15 : 0.7); t.tw = -beside * (e.type === 'cav' ? 0.95 : 0.6);
        }
        f.face = h; f.tx = e.px - nx * D * MAN; f.tz = e.pz - nz * D * MAN;
        // no one is drawn far from his own colours
        const sx = f.tx - f.slx, sz = f.tz - f.slz, l = Math.hypot(sx, sz), lim = 0.1; if (l > lim) { f.tx = f.slx + (sx / l) * lim; f.tz = f.slz + (sz / l) * lim; }
        ax += f.px - f.slx; az += f.pz - f.slz; n++;
        if (cav && !f.charged && d < 1.25 * MAN) this.charge(u, f, e, nx, nz, time, on);
        if (f.blow && t.sw >= STRIKE) { const b = f.blow; f.blow = null; this.land(u, f, b, time, on); }
        else if (!f.blow && time > (f.nextA ?? 0) && t.stag > 0.5 && d < (cav ? 1.25 : 2.2) * MAN && !(e.blow?.e === f) && time > (f.guardT ?? -99)) {
          // about one blow in twenty tells; from the side or against a beaten unit more
          const aside = Math.abs(wrap(heading(-nx, -nz) - (e.face ?? h + Math.PI))) > 1 && e.foe !== f ? 1.7 : 1, r = rnd(), pk = 0.045 * aside * (e.u.deadCap > 0.5 ? 1.5 : 1) * (e.type === 'cav' ? 0.7 : 1);
          f.blow = { e, res: r < pk ? 'kill' : r < pk + 0.27 ? 'hit' : 'block' }; f.sw0 = time + (d > mine * 1.3 * MAN ? 0.3 : 0); t.sw = time - f.sw0; // from beyond his reach he first steps in
          t.sv = rnd() < 0.45 ? 1 : 0;
          if (f.blow.res === 'block' && !e.blow) { e.guardT = time + 0.62; e.nextA = Math.max(e.nextA ?? 0, time + 0.66 + rnd() * 0.5); }
          f.nextA = time + 1.15 + rnd() * 1.7;
        }
      }
      const k = Math.min(1, dt * 2.5), A = u.adv || (u.adv = [0, 0]);
      if (n) { const l = Math.hypot(ax, az) / n || 1e-6, m = Math.min(1, 0.05 / l); A[0] += ((ax / n) * m - A[0]) * k; A[1] += ((az / n) * m - A[1]) * k; }
    }
  }
  /** Nearest against nearest, along the edge where two units touch; spare men come in on a foe's flank. */
  match(a, b) {
    const A = a.figs.filter((f) => this.fit(f) && f.slx != null), B = b.figs.filter((f) => this.fit(f) && f.slx != null), L = []; let min = 9;
    for (const f of A) for (const e of B) { const d = Math.hypot(f.px - e.px, f.pz - e.pz); if (d < min) min = d; if (d < 0.17 && (!f.foe || !e.foe)) L.push([d, f, e]); }
    const lim = Math.min(0.17, Math.max(1.9 * MAN, min + 0.75 * MAN)); L.sort((x, y) => x[0] - y[0]);
    for (const [d, f, e] of L) if (d < lim && !f.foe && !e.foe) { f.foe = e; e.foe = f; f.on++; e.on++; for (const q of [f, e]) q.nextA = Math.max(q.nextA ?? 0, 0); }
    for (const [d, f, e] of L) if (d < 2.6 * MAN) { if (!f.foe && e.on < 2) { f.foe = e; e.on++; } else if (!e.foe && f.on < 2) { e.foe = f; f.on++; } }
  }
  /** Horse meets man: ridden down, thrown aside, or the horse refuses the points. */
  charge(u, f, e, nx, nz, time, on) {
    f.charged = true;
    const v = Math.hypot(f.vx, f.vz), firm = POINTS.has(e.tr.style) && e.type !== 'cav' && e.u.deadCap <= 0.5, r = this.rnd();
    if (firm && r < 0.6) { f.rearT = time; f.vx -= nx * 0.12; f.vz -= nz * 0.12; f.nextA = time + 1.1; e.guardT = time + 0.7; }
    else if (r < (e.type === 'cav' ? 0.12 : 0.42)) on.kill(e.u, e, { x: nx * (0.16 + v * 0.6), z: nz * (0.16 + v * 0.6), y: 0.1 });
    else { e.stagT = time; e.vx += (nx * 0.3) / Math.max(1, e.mass * 0.7); e.vz += (nz * 0.3) / Math.max(1, e.mass * 0.7); }
    on.clash((f.px + e.px) / 2, f.wy + 0.02, (f.pz + e.pz) / 2, 'crash');
  }
  land(u, f, { e, res }, time, on) {
    if (!this.fit(e) || e.u.hidden > 0.5) return;
    const dx = e.px - f.px, dz = e.pz - f.pz, d = Math.hypot(dx, dz) || 1e-4, nx = dx / d, nz = dz / d, cav = f.type === 'cav';
    if (d > (REACH[f.tr.style] ?? 1) * 1.45 * MAN) return; // he sprang back: a miss
    const x = f.px + dx * 0.7, z = f.pz + dz * 0.7, y = f.wy + (cav || e.type === 'cav' ? 1.05 : 0.68) * MAN;
    if (res === 'kill') { const p = cav ? 0.16 : 0.09; if (on.kill(e.u, e, { x: nx * p, z: nz * p, y: cav ? 0.05 : 0.02 })) { on.clash(x, y, z, 'kill'); return; } res = 'hit'; }
    if (res === 'hit') { e.stagT = time; e.blow = null; const p = 0.16 / Math.max(1, e.mass * 0.8); e.vx += nx * p; e.vz += nz * p; e.nextA = Math.max(e.nextA ?? 0, time + 0.7); }
    on.clash(x, y, z, res);
  }
}
