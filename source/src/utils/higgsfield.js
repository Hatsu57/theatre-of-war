// Film briefs for generating battle footage with a text-to-video tool such as Higgsfield
// (https://higgsfield.ai). Everything in a brief is taken from the battle's dossier and, where
// one exists, its tactical replay — nothing is invented here. The text is written to be pasted
// straight into a video prompt box: scene first, then camera, light, period detail and exclusions.
import { REPLAYS } from '../data/replays.js';

const COMPASS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
const compass = (deg) => COMPASS[Math.round((((deg % 360) + 360) % 360) / 45) % 8];

/** Horizontal field of view → equivalent full-frame focal length, rounded to a common lens. */
export function lensFor(fovDeg) {
  const mm = 36 / (2 * Math.tan((Math.max(10, Math.min(120, fovDeg)) * Math.PI) / 360));
  const lenses = [14, 18, 24, 28, 35, 40, 50, 65, 85, 100, 135, 200];
  return lenses.reduce((a, b) => (Math.abs(b - mm) < Math.abs(a - mm) ? b : a));
}

const yearOf = (b) => parseInt(String(b.startDate).slice(0, 4), 10);
const sides = (b) => [b.belligerents.sideA.slice(0, 3).join(', '), b.belligerents.sideB.slice(0, 3).join(', ')];

function periodNote(b) {
  const y = yearOf(b);
  const [a, c] = sides(b);
  const kit = y < 500 ? 'late Roman and contemporary arms and armour'
    : y < 1100 ? 'early medieval mail, spears, swords and round or kite shields'
    : y < 1350 ? 'high medieval mail, surcoats, great helms and lances'
    : y < 1500 ? 'late medieval plate and mail, polearms and bows'
    : y < 1650 ? 'pike-and-shot era armour, matchlocks and pikes'
    : y < 1790 ? 'tricorne-era uniforms, flintlock muskets and bayonets'
    : y < 1850 ? 'Napoleonic-era uniforms, shakos, smoothbore muskets and cannon'
    : y < 1914 ? 'mid-to-late 19th-century uniforms, rifles and breech-loading artillery'
    : y < 1919 ? 'First World War uniforms, steel helmets, rifles and machine guns'
    : 'uniforms, weapons and vehicles exactly of the year';
  return `Period: ${y}. ${a} against ${c}. Show ${kit}; flags, colours and equipment must match ${y}.`;
}

function cameraMove(b) {
  if (b.type === 'naval') return 'Slow lateral tracking shot low over the water.';
  if (b.type === 'siege') return 'Slow crane up revealing the walls and the attackers.';
  if (b.type === 'air') return 'Smooth aerial tracking shot.';
  return 'Slow push-in at head height, slight handheld sway.';
}

function cameraLine(b) {
  const c = b.pov.camera;
  const tilt = c.pitchDeg > 4 ? 'tilted slightly up' : c.pitchDeg < -4 ? 'looking down' : 'level';
  const height = c.heightMeters <= 4 ? 'eye level' : `${c.heightMeters} m above the ground`;
  return `Camera: ${height}, facing ${compass(c.headingDeg)}, ${tilt}, ${lensFor(c.fovDeg)} mm lens. ${cameraMove(b)}`;
}

const STYLE = 'Photoreal, natural light, documentary realism, subtle film grain, 24 fps, 16:9.';
const AVOID = 'No modern buildings, roads, power lines, vehicles or clothing; no text, captions, logos or watermarks; no fantasy armour or anachronistic weapons.';

const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();
const sentence = (s) => { const t = clean(s); return t && !/[.!?…”"]$/.test(t) ? `${t}.` : t; };

/** The main prompt for one battle, or null if the battle has no dossier scene. */
export function higgsfieldPrompt(b) {
  if (!b?.pov?.scenePrompt) return null;
  return [
    `${b.name}, ${clean(b.startDate)}${b.endDate && b.endDate !== b.startDate ? ` to ${clean(b.endDate)}` : ''}.`,
    sentence(b.pov.scenePrompt),
    `Setting: ${sentence(b.terrain)} Weather and light: ${sentence(b.weather)}`,
    cameraLine(b),
    periodNote(b),
    STYLE,
    AVOID,
  ].join('\n');
}

/** One clip prompt per phase of the battle's tactical replay (empty if it has none). */
export function higgsfieldShotList(b) {
  const r = REPLAYS[b?.id];
  if (!r || !b?.pov?.scenePrompt) return [];
  const n = r.phases.length;
  return r.phases.map((p, i) => {
    const shot = i === 0 ? 'Wide establishing aerial shot of both armies and the ground between them.'
      : i === n - 1 ? 'Slow crane up from the aftermath to a wide view of the field.'
      : 'Low tracking shot at the point of contact, moving with the attackers.';
    return {
      title: `Shot ${i + 1} · ${p.title}`,
      time: p.time,
      prompt: [
        `${b.name} — ${clean(p.time)}. ${sentence(p.caption)}`,
        `Camera: ${shot}`,
        `Setting: ${sentence(b.terrain)} Weather: ${sentence(b.weather)}`,
        periodNote(b),
        STYLE,
        AVOID,
      ].join('\n'),
    };
  });
}

/** Paths, relative to the app's index.html, where a film for this battle is picked up automatically. */
export const folderVideoPaths = (id) => [`media/videos/${id}.mp4`, `media/videos/${id}.webm`];
