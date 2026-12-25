import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Line, Html } from '@react-three/drei';
import { BATTLES, BATTLE_BY_ID } from '../data/battles/index.js';
import { CAMPAIGNS } from '../data/campaigns.js';
import { useStore } from '../store/useStore.js';
import { arcLine, drapeLine, depthBiasLine } from '../utils/drape.js';
import { worldPos } from '../utils/geo.js';

/** The war whose campaign should be drawn: the war filter, else the selected battle's war. */
export function useActiveWar() {
  const war = useStore((s) => s.filters.war);
  const selectedId = useStore((s) => s.selectedId);
  return war || (selectedId ? BATTLE_BY_ID[selectedId]?.war : '') || '';
}

export function campaignsForWar(war) {
  if (!war) return [];
  return CAMPAIGNS.filter((c) => c.war === war || (c.alsoFor || []).includes(war));
}

function AnimatedLine({ points, color, width = 2, opacity = 0.9, speed = 0.5, dash = 0.18 }) {
  const ref = useRef();
  useFrame((_, dt) => {
    if (ref.current?.material) { depthBiasLine(ref.current.material); ref.current.material.dashOffset -= dt * speed; }
  });
  return (
    <Line
      ref={ref}
      points={points}
      color={color}
      lineWidth={width}
      dashed
      dashSize={dash}
      gapSize={dash * 0.6}
      transparent
      opacity={opacity}
      depthWrite={false}
      renderOrder={7}
    />
  );
}

export default function CampaignArcs() {
  const terrainReady = useStore((s) => s.terrainReady);
  const show = useStore((s) => s.showArcs);
  const viewMode = useStore((s) => s.viewMode);
  const isMobile = useStore((s) => s.isMobile);
  const war = useActiveWar();

  // Date-ordered arcs linking every battle of the war.
  const warArcs = useMemo(() => {
    if (!terrainReady || !war) return [];
    const list = BATTLES.filter((b) => b.war === war).sort((a, b) => a.startYear - b.startYear);
    const arcs = [];
    for (let i = 0; i < list.length - 1; i++) {
      const a = list[i], b = list[i + 1];
      if (Math.hypot(a.lon - b.lon, a.lat - b.lat) < 0.05) continue;
      arcs.push({ key: `${a.id}>${b.id}`, points: arcLine([a.lon, a.lat], [b.lon, b.lat], 40, 0.12) });
    }
    return arcs;
  }, [war, terrainReady]);

  const routes = useMemo(() => {
    if (!terrainReady) return [];
    return campaignsForWar(war).map((c) => ({
      ...c,
      legs: c.legs.map((leg) => ({
        ...leg,
        line: drapeLine(leg.points.map(([lon, lat]) => [lon, lat]), 0.05, 0.2),
        stops: leg.points.filter((p) => p[2]).map(([lon, lat, label]) => ({ label, pos: worldPos(lon, lat, 0.06) })),
      })),
    }));
  }, [war, terrainReady]);

  if (!show || viewMode !== 'map' || !war) return null;
  return (
    <group>
      {warArcs.map((a) => (
        <AnimatedLine key={a.key} points={a.points} color="#D4AF37" width={1.6} opacity={0.75} speed={0.35} dash={0.25} />
      ))}
      {routes.map((c) => c.legs.map((leg, li) => (
        <group key={`${c.id}-${li}`}>
          <AnimatedLine points={leg.line} color={leg.color} width={3} opacity={0.95} speed={0.6} dash={0.14} />
          {!isMobile && leg.stops.map((s, si) => (
            <Html key={si} position={s.pos} center zIndexRange={[10, 0]} style={{ pointerEvents: 'none' }}>
              <div className="tow-avoid whitespace-nowrap rounded bg-slate-950/70 px-1.5 py-0.5 text-[10px] text-slate-200 ring-1 ring-white/10" style={{ borderLeft: `2px solid ${leg.color}` }}>
                {s.label}
              </div>
            </Html>
          ))}
        </group>
      )))}
    </group>
  );
}
