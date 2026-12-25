// The commentator of a tactical replay. One clock runs the script: the recording's own position
// while it plays, or plain time when the sound is off, so subtitles and phases keep step either way.
import { useEffect, useMemo, useRef, useState } from 'react';
import { narrate, scriptKey, spoken } from '../data/narration.js';
import { loadAsset } from '../utils/assets.js';
import { useStore } from '../store/useStore.js';
import { audio } from '../audio/engine.js';

const LEAST = 6.5; // seconds a phase stays up at least, so its movement can be seen
const readTime = (l) => 0.9 + l.split(/\s+/).length * 0.37; // spoken pace when there is no recording

/** Lines of the script with the second each starts at, and the first line of every phase. */
function timeline(battle, replay, rec) {
  const beats = narrate(battle, replay), lines = beats.flat(), first = []; let n = 0;
  for (const b of beats) { first.push(n); n += b.length; }
  const good = rec && rec.k === scriptKey(beats) && rec.t.length === lines.length, at = [];
  let t = 0; for (const l of lines) { at.push(t); t += readTime(l); }
  return { lines, first, at: good ? rec.t : at, end: good ? rec.d : t, voiced: !!good };
}

// Where a battle has no recording, the browser's own voice reads the script (a British one if there is one).
const synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
function voiceFor() {
  const v = synth?.getVoices().filter((x) => /^en/i.test(x.lang)) || [];
  return v.find((x) => /en.GB/i.test(x.lang) && /natural|ryan|thomas|google/i.test(x.name)) || v.find((x) => /en.GB/i.test(x.lang)) || v[0] || null;
}

/** Runs the commentary for the open replay; returns the line being spoken and whether there is a voice. */
export function useCommentary(battle, replay) {
  const on = useStore((s) => s.commentator), phase = useStore((s) => s.replay?.phase || 0), playing = useStore((s) => !!s.replay?.playing);
  const id = battle?.id;
  const [rec, setRec] = useState(undefined);
  const [line, setLine] = useState(0);
  const run = useRef({ t: 0, el: null, last: 0, since: 0, phase: 0, said: -1, talking: false, until: 0 });

  useEffect(() => {
    let live = true; setRec(undefined);
    if (id) loadAsset('voice-index').then((v) => { if (live) setRec(v[id] || null); }).catch(() => { if (live) setRec(null); });
    return () => { live = false; };
  }, [id]);
  const tl = useMemo(() => (battle && replay && rec !== undefined ? timeline(battle, replay, rec) : null), [battle, replay, rec]);

  // The recording: a plain audio element, which also plays from a folder on disk.
  useEffect(() => {
    if (!tl) return undefined;
    const r = run.current; r.t = 0; r.phase = 0; r.since = performance.now(); setLine(0);
    if (tl.voiced) {
      const el = new Audio(new URL(`data/voice/${id}.mp3`, document.baseURI).href);
      // The offline copy's voices come in a zip of their own: its folder may lie beside the website's, or in it.
      const spare = location.protocol === 'file:' ? ['../TheatreOfWar-voices/', 'TheatreOfWar-voices/'] : [];
      el.preload = 'auto'; el.onerror = () => { if (r.el !== el) return; const d = spare.shift(); if (d) el.src = new URL(`${d}${id}.mp3`, document.baseURI).href; else r.el = null; };
      r.el = el;
    }
    return () => { if (r.el) { r.el.pause(); r.el.removeAttribute('src'); r.el.load(); r.el = null; } synth?.cancel(); r.said = -1; r.talking = false; audio.setNarrating(false); };
  }, [tl, id]);

  // A phase chosen by hand: the commentary goes to its first line.
  useEffect(() => {
    if (!tl) return; const r = run.current;
    if (phase === r.phase) return;
    r.phase = phase; r.since = performance.now(); r.t = tl.at[tl.first[phase]] || 0; if (r.el) r.el.currentTime = r.t; else { synth?.cancel(); r.said = -1; r.talking = false; }
    setLine(tl.first[phase]);
  }, [phase, tl]);

  useEffect(() => {
    if (!tl || !on) return undefined;
    const r = run.current; r.last = performance.now();
    const lineAt = (c) => { let i = tl.first[c.phase]; const lim = tl.first[c.phase + 1] ?? tl.lines.length; while (i + 1 < lim && tl.at[i + 1] <= c.t + 0.05) i++; return i; };
    const tick = () => {
      const now = performance.now(), dt = Math.min(0.5, (now - r.last) / 1000); r.last = now;
      const st = useStore.getState(), el = r.el;
      const next = tl.first[r.phase + 1], wall = next === undefined ? tl.end : tl.at[next];
      // Hold the last word of a phase until its movement has had time to be seen.
      const hold = r.t >= wall - 0.15 && next !== undefined && now - r.since < LEAST * 1000;
      const go = playing && !hold && !document.hidden;
      if (el) {
        el.muted = st.muted; el.volume = Math.max(0, Math.min(1, st.volume * st.voiceVolume));
        if (go && el.paused && !el.ended) { if (Math.abs(el.currentTime - r.t) > 0.4) el.currentTime = r.t; el.play().catch(() => { /* not allowed before a click: the clock runs on */ }); }
        if (!go && !el.paused) el.pause();
      }
      const speaking = !!el && !el.paused && el.readyState > 2;
      audio.setNarrating(speaking && !st.muted && st.voiceVolume > 0);
      if (!el && synth) {
        const k = lineAt(r), quiet = st.muted || st.voiceVolume * st.volume <= 0, v = go && !quiet && r.said !== k ? voiceFor() : null;
        if ((!playing || quiet || document.hidden) && r.said >= 0) { synth.cancel(); r.said = -1; r.talking = false; }
        if (v) {
          const u = new SpeechSynthesisUtterance(spoken(tl.lines[k])); u.voice = v; u.lang = v.lang; u.rate = 0.98; u.volume = Math.min(1, st.volume * st.voiceVolume);
          const done = () => { if (r.said === k) { r.talking = false; r.t = Math.max(r.t, (tl.at[k + 1] ?? tl.end) - 0.1); } };
          u.onend = done; u.onerror = done; r.said = k; r.talking = true; r.until = now + readTime(tl.lines[k]) * 2200; synth.speak(u);
        }
        if (r.talking && now > r.until) r.talking = false; // some browsers never report the end
        if (r.talking) { audio.setNarrating(true); r.t = Math.min(r.t, (tl.at[k + 1] ?? tl.end) - 0.3 - dt); }
      }
      if (go) { if (speaking) r.t = Math.max(r.t - 0.5, el.currentTime); else r.t += dt; }
      if (r.t >= wall - 0.12 && go) {
        if (next !== undefined) { r.phase += 1; r.since = now; r.t = Math.max(r.t, wall); st.setReplayPhase(r.phase); } else { st.setReplayPlaying(false); r.t = tl.end; }
      }
      setLine(lineAt(r));
    };
    const h = setInterval(tick, 100);
    return () => { clearInterval(h); if (r.el) r.el.pause(); synth?.cancel(); r.said = -1; r.talking = false; audio.setNarrating(false); };
  }, [tl, on, playing]);

  const restart = () => { const r = run.current; r.t = 0; r.phase = 0; r.since = performance.now(); if (r.el) r.el.currentTime = 0; setLine(0); };
  return { on, ready: !!tl, voiced: !!tl?.voiced, text: tl?.lines[line] || '', opening: !!tl && phase === 0, restart };
}
