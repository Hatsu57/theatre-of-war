import { useEffect, useMemo, useRef } from 'react';
import { Line, Html } from '@react-three/drei';
import { FRONTLINES, frontStateAt } from '../data/frontlines.js';
import { useStore } from '../store/useStore.js';
import { drapeLine, resample, depthBiasLine } from '../utils/drape.js';
import { worldPos } from '../utils/geo.js';

const N = 64;

/** drei <Line> kept clear of the relief mesh (see depthBiasLine). */
function DrapedLine(props) {
  const ref = useRef();
  useEffect(() => { if (ref.current) depthBiasLine(ref.current.material); });
  return <Line ref={ref} {...props} />;
}

/** Interpolated frontline for a date: resampled keyframes blended over each interval. */
function lineAt(front, prepared, year) {
  const ks = front.keyframes;
  if (year <= ks[0].date) return { line: prepared[0], label: ks[0].label };
  for (let i = 0; i < ks.length - 1; i++) {
    if (year < ks[i + 1].date) {
      const t = (year - ks[i].date) / (ks[i + 1].date - ks[i].date);
      // Hold the earlier line for the first part of the interval, then move.
      const m = Math.max(0, Math.min(1, (t - 0.35) / 0.65));
      const e = m * m * (3 - 2 * m);
      const a = prepared[i], b = prepared[i + 1];
      return { line: a.map((p, j) => [p[0] + (b[j][0] - p[0]) * e, p[1] + (b[j][1] - p[1]) * e]), label: e < 0.5 ? ks[i].label : ks[i + 1].label };
    }
  }
  return { line: prepared[ks.length - 1], label: ks[ks.length - 1].label };
}

export default function Frontlines() {
  const terrainReady = useStore((s) => s.terrainReady);
  const show = useStore((s) => s.showFrontlines);
  const viewMode = useStore((s) => s.viewMode);
  const isMobile = useStore((s) => s.isMobile);
  // Quantise the year so the lines re-drape at most ~50 times per year of timeline.
  const year = useStore((s) => Math.round(s.year * 50) / 50);

  const prepared = useMemo(() => FRONTLINES.map((f) => f.keyframes.map((k) => resample(k.line, N))), []);

  const active = useMemo(() => {
    if (!terrainReady) return [];
    return FRONTLINES.map((front, i) => {
      const st = frontStateAt(front, year);
      if (!st || st.opacity <= 0.01) return null;
      const { line, label } = lineAt(front, prepared[i], year);
      const pts = drapeLine(line, 0.05, 0.3);
      const mid = line[Math.floor(line.length / 2)];
      return { id: front.id, name: front.name, opacity: st.opacity, pts, label, labelPos: worldPos(mid[0], mid[1], 0.12) };
    }).filter(Boolean);
  }, [year, terrainReady, prepared]);

  if (!show || viewMode !== 'map' || !active.length) return null;
  return (
    <group>
      {active.map((f) => (
        <group key={f.id}>
          <DrapedLine points={f.pts} color="#E63946" lineWidth={6} transparent opacity={0.18 * f.opacity} depthWrite={false} renderOrder={8} />
          <DrapedLine points={f.pts} color="#FF6B6B" lineWidth={2} transparent opacity={0.9 * f.opacity} depthWrite={false} renderOrder={9} />
          {!isMobile && (
            <Html position={f.labelPos} center zIndexRange={[10, 0]} style={{ pointerEvents: 'none', opacity: f.opacity }}>
              <div className="tow-avoid whitespace-nowrap rounded-md border border-crimson/40 bg-slate-950/75 px-2 py-1 text-center">
                <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-crimson">{f.name}</div>
                <div className="text-[10px] text-slate-300">{f.label}</div>
              </div>
            </Html>
          )}
        </group>
      ))}
    </group>
  );
}
