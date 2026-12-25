// Frame-rate counter (optional) and a one-time notice when the browser draws with the integrated GPU.
import { useEffect, useRef, useState } from 'react';
import { useStore } from '../store/useStore.js';
import { gpuName, isIntegratedGpu } from '../render/gfx.js';

export function GpuSteps() {
  return (
    <ol className="ml-4 list-decimal space-y-0.5">
      <li>Windows <b>Settings → System → Display → Graphics</b>.</li>
      <li>Find <b>Google Chrome</b> or <b>Microsoft Edge</b> (or add it with <i>Browse</i>), open <i>Options</i> and choose <b>High performance</b> (your NVIDIA / AMD card).</li>
      <li>NVIDIA: you can also set it in <b>NVIDIA Control Panel → Manage 3D settings → Program settings</b>.</li>
      <li>Keep the laptop plugged in, then close <b>every</b> browser window and open the site again.</li>
      <li>Check <b>chrome://gpu</b> (or edge://gpu): the <i>GL_RENDERER</i> line should name your gaming card.</li>
    </ol>
  );
}

function GpuNotice() {
  const isMobile = useStore((s) => s.isMobile);
  const [gpu, setGpu] = useState('');
  const [hidden, setHidden] = useState(() => { try { return localStorage.getItem('tow.igpu.dismissed') === '1'; } catch { return false; } });
  useEffect(() => { if (!isMobile) setGpu(gpuName()); }, [isMobile]);
  if (hidden || isMobile || !isIntegratedGpu(gpu) || !/windows/i.test(navigator.userAgent)) return null;
  const close = () => { setHidden(true); try { localStorage.setItem('tow.igpu.dismissed', '1'); } catch { /* storage blocked */ } };
  return (
    <div className="glass-solid fixed left-1/2 top-[var(--below-header)] z-[85] w-[min(560px,94vw)] -translate-x-1/2 px-4 py-3.5 text-[12px] leading-snug text-slate-300" role="alert">
      <div className="mb-1.5 flex items-start justify-between gap-3">
        <b className="pt-1 text-[13px] text-gold-soft">The browser is using the integrated graphics chip</b>
        <button className="icon-btn !h-8 !min-h-[32px] !w-8 !min-w-[32px] flex-none" onClick={close} aria-label="Dismiss"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg></button>
      </div>
      <p className="mb-1.5 text-slate-400">It reports <i>{gpu.replace(/^ANGLE \(|\)$/g, '')}</i>. On a gaming laptop Windows often gives browsers the power-saving chip, which runs this site at a fraction of the speed. To use your gaming card:</p>
      <GpuSteps />
    </div>
  );
}

function FpsMeter() {
  const [txt, setTxt] = useState('');
  const raf = useRef(0);
  useEffect(() => {
    let last = performance.now(), frames = 0, acc = 0, worst = 0, t0 = last;
    const loop = (now) => {
      const d = now - last; last = now; frames++; acc += d; worst = Math.max(worst, d);
      if (now - t0 > 500) {
        const r = window.__towRender;
        const res = r ? ` · ${r.w}×${r.h} (${Math.round(r.scale * 100)}%)${r.gpu ? ` · graphics card ${r.gpu.toFixed(1)} ms` : ''}` : '';
        setTxt(`${Math.round((frames * 1000) / acc)} fps · ${(acc / frames).toFixed(1)} ms · worst ${worst.toFixed(0)} ms${res}`);
        frames = 0; acc = 0; worst = 0; t0 = now;
      }
      raf.current = requestAnimationFrame(loop);
    };
    raf.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf.current);
  }, []);
  return <div className="pointer-events-none fixed bottom-[calc(var(--timeline-collapsed)+var(--safe-b)+8px)] left-3 z-[90] rounded-md bg-black/70 px-2 py-1 font-mono text-[11px] text-lime-300">{txt}</div>;
}

export default function PerfOverlay() {
  const fps = useStore((s) => s.gfx.fpsCounter === 'on');
  return (<>{fps && <FpsMeter />}<GpuNotice /></>);
}
