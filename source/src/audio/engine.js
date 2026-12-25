// Web Audio: the music director (./music.js) everywhere, and battle sound effects (./battleSfx.js)
// only while you are in a battle (a tactical replay, or standing on a battlefield in Ground View).
// On the map there is music and nothing else.
import { MusicDirector } from './music.js';
import { BattleSfx } from './battleSfx.js';
// The engine is created lazily and only starts after a user gesture (autoplay policy).

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.started = false;
    this.muted = true;
    this.volume = 0.7;
    this.musicVol = 0.8;
    this.sfxVol = 0.8;
    this.duck = 1;
    this.battle = null; // { active, distant, ... }
    this.music = new MusicDirector(this);
  }

  /** Must be called from a user gesture. Safe to call repeatedly. */
  async unlock() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        this.ctx = new AC();
        this.build();
      }
      if (this.ctx.state === 'suspended') await this.ctx.resume();
      if (!this.started) {
        this.started = true;
        this.music.start();
        if (this.battle) this.setBattle(this.battle);
      }
      this.applyGain();
      return true;
    } catch (err) {
      console.warn('[audio] unlock failed', err);
      return false;
    }
  }

  build() {
    const ctx = this.ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 8;
    comp.ratio.value = 3;
    comp.attack.value = 0.005;
    comp.release.value = 0.25;
    this.master.connect(comp).connect(ctx.destination);
    // Music sits on its own bus (the director connects to `this.master`, so wrap it).
    this.musicBus = ctx.createGain();
    this.musicBus.connect(this.master);
    this.sfxBus = ctx.createGain();
    this.sfxBus.connect(this.master);
    this.sfx = new BattleSfx(ctx, this.sfxBus);
    // Pre-render the battle sounds in the background so the first battle is instant.
    setTimeout(() => this.sfx.build(), 1500);
  }

  /** The music director asks for its output node here. */
  get musicOut() { return this.musicBus || this.master; }

  applyGain() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const target = this.muted ? 0 : this.volume * this.duck;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setTargetAtTime(target, t, 0.25);
    // No music in a battle (replay or Ground View on a battlefield): only the battle is heard.
    const b = this.battle?.active;
    const musicLevel = b ? 0 : this.musicVol;
    this.musicBus.gain.setTargetAtTime(musicLevel, t, 1.2);
    // Under the commentator's voice the battle steps back, and comes forward again in the pauses.
    this.sfxBus.gain.setTargetAtTime(this.sfxVol * (this.narrating ? 0.34 : 1.1), t, this.narrating ? 0.2 : 0.7);
  }

  setMuted(m) { this.muted = m; this.applyGain(); }
  setVolume(v) { this.volume = v; this.applyGain(); }
  setMusicVolume(v) { this.musicVol = v; this.applyGain(); }
  setSfxVolume(v) { this.sfxVol = v; this.applyGain(); }

  setNarrating(on) { if (this.narrating === on) return; this.narrating = on; this.applyGain(); }

  /** Lower everything while a battle film plays. */
  setDucked(d) { this.duck = d ? 0.15 : 1; this.applyGain(); }

  /** Kept for callers; the music director carries the period colour now. */
  setEra() {}

  /**
   * Enter or leave a battle. { active, year, era, intensity 0..1, distant } — distant is used in
   * Ground View, where the fighting is heard across the field rather than around you.
   */
  setBattle(state) {
    this.battle = state;
    if (!this.ctx) return;
    this.sfx.setBattle(state);
    this.applyGain();
  }

  /** A sound event from the battle simulation (see BattleSfx.emit). */
  emit(kind, opts) {
    if (!this.ready() || !this.battle?.active) return;
    this.sfx.emit(kind, opts);
  }

  // Replay hooks -----------------------------------------------------------
  /** Battle state follows the view mode (see useAppEffects), so this is only kept for callers. */
  tension() {}

  phaseHit() {
    if (!this.ready() || !this.battle?.active) return;
    const y = this.battle.year || 1000;
    if (y < 1870) this.sfx.emit('cry', { pan: (Math.random() - 0.5) * 0.6, dist: 0.35 });
    else this.sfx.emit('shell', { pan: (Math.random() - 0.5) * 0.6, dist: 0.45 });
  }

  // Interface sounds were removed on request: the map is music only. No-ops keep old callers safe.
  scrubTick() {}
  parchment() {}
  chime() {}
  hover() {}

  ready() {
    return this.ctx && this.ctx.state === 'running' && !this.muted;
  }
}

export const audio = new SoundEngine();
if (import.meta.env.DEV) window.__audio = audio;
